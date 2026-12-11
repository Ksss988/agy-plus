// Multi-Account Vault UI: Quick Switcher Popover & AGY+ Accounts Control Center
const ACCOUNT_POPOVER_EXT = 'account-popover';
const SHARED_BROWSER_PARTITION = 'persist:hub-browser-shared';

function shouldUseSharedBrowserPartition() {
  const cur = window.__AGYPLUS_CTX__;
  if (!cur || cur.hostMode === 'web') return false;
  if (cur.state && cur.state.nativePreviewMode) return false;
  return !cur.state || cur.state.sharedBrowserSessionEnabled !== false;
}

function wrapNativeWcvBridge(bridge) {
  if (!bridge || typeof bridge !== 'object' || typeof bridge.acquire !== 'function') {
    return bridge;
  }
  if (bridge.__agyplusWcvWrapped) return bridge;
  if (!window.__AGYPLUS_WCV_WRAP_MAP__) {
    window.__AGYPLUS_WCV_WRAP_MAP__ = new WeakMap();
  }
  const cached = window.__AGYPLUS_WCV_WRAP_MAP__.get(bridge);
  if (cached) return cached;

  const origAcquireFn = bridge.acquire;
  const wrappedAcquireMethod = function agyplusWcvAcquire(req) {
    let nextReq = req;
    if (
      shouldUseSharedBrowserPartition() &&
      req &&
      typeof req === 'object' &&
      typeof req.partition === 'string' &&
      req.partition.startsWith('persist:hub-browser-') &&
      req.partition !== SHARED_BROWSER_PARTITION
    ) {
      nextReq = { ...req, partition: SHARED_BROWSER_PARTITION };
    }
    return origAcquireFn.call(bridge, nextReq);
  };

  // Transparent Proxy preserves prototype getters (e.g. Y9a Reflect.get(bridge, 'isThreeLayerStack')) and dynamic methods
  const wrapper = new Proxy(bridge, {
    get(target, prop) {
      if (prop === '__agyplusWcvWrapped') return true;
      if (prop === 'acquire') return wrappedAcquireMethod;
      const val = Reflect.get(target, prop, target);
      return typeof val === 'function' ? val.bind(target) : val;
    },
    has(target, prop) {
      if (prop === '__agyplusWcvWrapped') return true;
      return Reflect.has(target, prop);
    }
  });
  window.__AGYPLUS_WCV_WRAP_MAP__.set(bridge, wrapper);
  return wrapper;
}

async function seedSharedBrowserHistoryOnce() {
  if (window.__AGYPLUS_SHARED_BROWSER_HISTORY_SEEDED__) return;
  window.__AGYPLUS_SHARED_BROWSER_HISTORY_SEEDED__ = true;
  try {
    const ns = window.nativeStorage;
    if (!ns || typeof ns.updateItems !== 'function') return;
    let items = null;
    if (typeof ns.getAllItems === 'function') {
      items = await ns.getAllItems();
    } else if (typeof ns.getItems === 'function') {
      items = await ns.getItems();
    }
    if (!items || typeof items !== 'object') return;
    const sharedKey = `jetski.browser.history.${SHARED_BROWSER_PARTITION}`;
    if (items[sharedKey]) {
      try {
        const existingArr = JSON.parse(items[sharedKey]);
        if (Array.isArray(existingArr) && existingArr.length > 0) return;
      } catch {}
    }
    const byUrl = new Map();
    for (const [k, rawVal] of Object.entries(items)) {
      if (!k.startsWith('jetski.browser.history.persist:hub-browser-') || k === sharedKey) {
        continue;
      }
      if (typeof rawVal !== 'string' || !rawVal) continue;
      let arr = null;
      try {
        arr = JSON.parse(rawVal);
      } catch {
        continue;
      }
      if (!Array.isArray(arr)) continue;
      for (const entry of arr) {
        if (!entry || typeof entry.url !== 'string' || !entry.url) continue;
        const prev = byUrl.get(entry.url);
        if (!prev) {
          byUrl.set(entry.url, { ...entry });
        } else {
          byUrl.set(entry.url, {
            ...prev,
            ...entry,
            visitCount: Math.max(Number(prev.visitCount) || 0, Number(entry.visitCount) || 0),
            typedCount: Math.max(Number(prev.typedCount) || 0, Number(entry.typedCount) || 0),
            lastVisitTime: Math.max(
              Number(prev.lastVisitTime) || 0,
              Number(entry.lastVisitTime) || 0
            ),
            faviconDataUrl: entry.faviconDataUrl || prev.faviconDataUrl
          });
        }
      }
    }
    if (byUrl.size > 0) {
      const merged = Array.from(byUrl.values())
        .sort((a, b) => (Number(b.lastVisitTime) || 0) - (Number(a.lastVisitTime) || 0))
        .slice(0, 500);
      await ns.updateItems({ [sharedKey]: JSON.stringify(merged) });
    }
  } catch {}
}

function getHostBrowserPoolInstance() {
  let getterFn = window.__AGYPLUS_BROWSER_POOL_GETTER__;
  if (!getterFn) {
    if (typeof window.sF === 'function') {
      try {
        const s = Function.prototype.toString.call(window.sF);
        if (s.length < 120 && s.includes('new ')) {
          getterFn = window.sF;
        }
      } catch {}
    }
    if (!getterFn) {
      for (const k of Object.getOwnPropertyNames(window)) {
        if (/^\d+$/.test(k)) continue;
        try {
          const fn = window[k];
          if (typeof fn !== 'function' || fn.length !== 0) continue;
          const s = Function.prototype.toString.call(fn);
          if (s.length < 100 && /\|\|=\s*new\s+[a-zA-Z0-9_$]+/.test(s)) {
            const probe = fn();
            if (
              probe &&
              probe.entries instanceof Map &&
              typeof probe.acquire === 'function' &&
              typeof probe.dispose === 'function'
            ) {
              getterFn = fn;
              break;
            }
          }
        } catch {}
      }
    }
    if (getterFn) {
      window.__AGYPLUS_BROWSER_POOL_GETTER__ = getterFn;
    }
  }
  try {
    return typeof getterFn === 'function' ? getterFn() : null;
  } catch {
    return null;
  }
}

ctx.ensureSharedBrowserPartitionHook = function ensureSharedBrowserPartitionHook() {
  if (ctx.hostMode === 'web') return false;

  // 1. Hook partition resolver function (e.g. window.TB(email) -> 'persist:hub-browser-shared')
  const isLegacyName = (n) => typeof n === 'string' && n.length > 0 && !n.includes(':');
  let resolverName = isLegacyName(window.__AGYPLUS_PARTITION_RESOLVER_NAME__)
    ? window.__AGYPLUS_PARTITION_RESOLVER_NAME__
    : null;
  let origResolver = window.__AGYPLUS_ORIG_PARTITION_RESOLVER__;
  if (!resolverName || !origResolver) {
    const isPartitionResolverFn = (fn) => {
      if (typeof fn !== 'function' || fn.__agyplusPartitionWrapped) return false;
      const s = Function.prototype.toString.call(fn);
      return (
        s.length < 600 &&
        s.includes('persist:hub-browser-') &&
        s.includes('persist:hub-browser-anonymous') &&
        !s.includes('jetski.browser.history.')
      );
    };
    if (isPartitionResolverFn(window.TB)) {
      resolverName = 'TB';
      origResolver = window.TB;
    } else {
      for (const k of Object.getOwnPropertyNames(window)) {
        if (/^\d+$/.test(k)) continue;
        try {
          if (isPartitionResolverFn(window[k])) {
            resolverName = k;
            origResolver = window[k];
            break;
          }
        } catch {}
      }
    }
    if (resolverName && origResolver) {
      window.__AGYPLUS_PARTITION_RESOLVER_NAME__ = resolverName;
      window.__AGYPLUS_ORIG_PARTITION_RESOLVER__ = origResolver;
    }
  }

  let resolverReady = false;
  if (resolverName && origResolver) {
    if (!window[resolverName]?.__agyplusPartitionWrapped) {
      try {
        const wrappedResolver = function agyplusSharedPartitionResolver() {
          if (shouldUseSharedBrowserPartition()) {
            return SHARED_BROWSER_PARTITION;
          }
          return origResolver.apply(this, arguments);
        };
        wrappedResolver.__agyplusPartitionWrapped = true;
        window[resolverName] = wrappedResolver;
      } catch {}
    }
    resolverReady = Boolean(window[resolverName]?.__agyplusPartitionWrapped);
  }

  // 2. Hook WCV bridge getter (e.g. window.Qeb -> wraps wcvBrowser.acquire)
  let wcvGetterName = isLegacyName(window.__AGYPLUS_WCV_GETTER_NAME__)
    ? window.__AGYPLUS_WCV_GETTER_NAME__
    : null;
  let origWcvGetter = window.__AGYPLUS_ORIG_WCV_GETTER__;
  if (!wcvGetterName || !origWcvGetter) {
    const isWcvGetterFn = (fn) => {
      if (typeof fn !== 'function' || fn.__agyplusWcvGetterWrapped) return false;
      const s = Function.prototype.toString.call(fn);
      return (
        s.length < 320 &&
        s.includes('electronNative') &&
        s.includes('wcvBrowser') &&
        s.includes('acquire')
      );
    };
    if (isWcvGetterFn(window.Qeb)) {
      wcvGetterName = 'Qeb';
      origWcvGetter = window.Qeb;
    } else {
      for (const k of Object.getOwnPropertyNames(window)) {
        if (/^\d+$/.test(k)) continue;
        try {
          if (isWcvGetterFn(window[k])) {
            wcvGetterName = k;
            origWcvGetter = window[k];
            break;
          }
        } catch {}
      }
    }
    if (wcvGetterName && origWcvGetter) {
      window.__AGYPLUS_WCV_GETTER_NAME__ = wcvGetterName;
      window.__AGYPLUS_ORIG_WCV_GETTER__ = origWcvGetter;
    }
  }
  if (wcvGetterName && origWcvGetter && !window[wcvGetterName]?.__agyplusWcvGetterWrapped) {
    try {
      const wrappedWcvGetter = function agyplusWcvGetterWrapper() {
        const rawBridge = origWcvGetter.apply(this, arguments);
        return wrapNativeWcvBridge(rawBridge);
      };
      wrappedWcvGetter.__agyplusWcvGetterWrapped = true;
      window[wcvGetterName] = wrappedWcvGetter;
    } catch {}
  }

  // 3. Hook built-in browser pool prototype acquire (e.g. egb.prototype.acquire)
  let poolProto = null;
  const poolInst = getHostBrowserPoolInstance();
  if (poolInst) {
    poolProto = Object.getPrototypeOf(poolInst);
    if (poolInst.defaultWcvBridge) {
      try {
        poolInst.defaultWcvBridge = wrapNativeWcvBridge(poolInst.defaultWcvBridge);
      } catch {}
    }
  } else if (typeof window.egb === 'function' && window.egb.prototype?.acquire) {
    poolProto = window.egb.prototype;
  } else {
    for (const k of Object.getOwnPropertyNames(window)) {
      if (/^\d+$/.test(k)) continue;
      try {
        const fn = window[k];
        if (typeof fn === 'function' && fn.prototype && typeof fn.prototype.acquire === 'function') {
          const s = Function.prototype.toString.call(fn);
          if (s.includes('builtin-browser-overlay-host')) {
            poolProto = fn.prototype;
            break;
          }
        }
      } catch {}
    }
  }

  let poolReady = false;
  if (poolProto && typeof poolProto.acquire === 'function') {
    if (!poolProto.acquire.__agyplusPoolAcquireWrapped) {
      const origAcquire = window.__AGYPLUS_ORIG_POOL_ACQUIRE__ || poolProto.acquire;
      window.__AGYPLUS_ORIG_POOL_ACQUIRE__ = origAcquire;
      const wrappedAcquire = function agyplusSharedPoolAcquire(tabKey, opts) {
        let nextOpts = opts;
        if (
          shouldUseSharedBrowserPartition() &&
          opts &&
          typeof opts === 'object' &&
          typeof opts.partition === 'string' &&
          opts.partition.startsWith('persist:hub-browser-') &&
          opts.partition !== SHARED_BROWSER_PARTITION
        ) {
          nextOpts = { ...opts, partition: SHARED_BROWSER_PARTITION };
        }
        if (this && this.defaultWcvBridge && !this.defaultWcvBridge.__agyplusWcvWrapped) {
          try {
            this.defaultWcvBridge = wrapNativeWcvBridge(this.defaultWcvBridge);
          } catch {}
        }
        const res = origAcquire.call(this, tabKey, nextOpts);
        try {
          const wv = res && res.webview;
          if (
            wv &&
            !wv.__agyplusCrashHealAttached &&
            typeof wv.addEventListener === 'function'
          ) {
            wv.__agyplusCrashHealAttached = true;
            const onGuestCrash = () => {
              try {
                const now = Date.now();
                if (now - (wv.__agyplusLastCrashReloadAt || 0) <= 10000) return;
                if ((wv.__agyplusCrashReloadCount || 0) >= 2) return;
                if (!res.placeholder || !res.placeholder.isConnected) return;
                wv.__agyplusLastCrashReloadAt = now;
                wv.__agyplusCrashReloadCount = (wv.__agyplusCrashReloadCount || 0) + 1;
                if (typeof ctx.reconcileWcvBrowserHoles === 'function') {
                  ctx.reconcileWcvBrowserHoles(0);
                }
                setTimeout(() => {
                  try {
                    if (res.placeholder && res.placeholder.isConnected && typeof wv.reload === 'function') {
                      wv.reload();
                    }
                  } catch {}
                }, 350);
              } catch {}
            };
            wv.addEventListener('render-process-gone', onGuestCrash);
            wv.addEventListener('crashed', onGuestCrash);
          }
        } catch {}
        return res;
      };
      wrappedAcquire.__agyplusPoolAcquireWrapped = true;
      poolProto.acquire = wrappedAcquire;
    }
    poolReady = Boolean(poolProto.acquire.__agyplusPoolAcquireWrapped);
  }

  // 4. IIFE-safe runtime hooks (Antigravity 2.39+ wraps /main.js in an IIFE with no window.* globals)
  if (!wcvGetterName) {
    try {
      const nativeWcv = window.electronNative && window.electronNative.wcvBrowser;
      if (nativeWcv && typeof nativeWcv.acquire === 'function') {
        const curHost = window.builtinBrowserHost;
        if (curHost === undefined || (curHost && curHost.__agyplusWcvWrapped)) {
          const wrappedWcv = wrapNativeWcvBridge(nativeWcv);
          window.builtinBrowserHost = wrappedWcv;
          if (window.builtinBrowserHost && window.builtinBrowserHost.__agyplusWcvWrapped) {
            window.__AGYPLUS_WCV_GETTER_NAME__ = 'window:builtinBrowserHost';
          }
        }
      }
    } catch {}
  }

  if (!resolverReady || !poolReady) {
    try {
      const attachWebviewPartitionAndHeal = function agyplusWebviewPartitionHook(el) {
        if (!el || el.__agyplusWebviewHooked) return el;
        el.__agyplusWebviewHooked = true;
        try {
          const origSetAttr = el.setAttribute;
          if (typeof origSetAttr === 'function') {
            el.setAttribute = function agyplusWebviewSetAttribute(name, value) {
              if (
                String(name || '').toLowerCase() === 'partition' &&
                shouldUseSharedBrowserPartition() &&
                typeof value === 'string' &&
                value.startsWith('persist:hub-browser-') &&
                value !== SHARED_BROWSER_PARTITION
              ) {
                return origSetAttr.call(this, name, SHARED_BROWSER_PARTITION);
              }
              return origSetAttr.call(this, name, value);
            };
          }
          const partDesc =
            Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'partition') ||
            Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'partition');
          if (partDesc && typeof partDesc.set === 'function' && typeof partDesc.get === 'function') {
            Object.defineProperty(el, 'partition', {
              configurable: true,
              enumerable: true,
              get() {
                return partDesc.get.call(this);
              },
              set(val) {
                const nextVal =
                  shouldUseSharedBrowserPartition() &&
                  typeof val === 'string' &&
                  val.startsWith('persist:hub-browser-') &&
                  val !== SHARED_BROWSER_PARTITION
                    ? SHARED_BROWSER_PARTITION
                    : val;
                return partDesc.set.call(this, nextVal);
              }
            });
          }
        } catch {}
        try {
          if (!el.__agyplusCrashHealAttached && typeof el.addEventListener === 'function') {
            el.__agyplusCrashHealAttached = true;
            const onGuestCrash = () => {
              try {
                const now = Date.now();
                if (now - (el.__agyplusLastCrashReloadAt || 0) <= 10000) return;
                if ((el.__agyplusCrashReloadCount || 0) >= 2) return;
                if (!el.isConnected) return;
                el.__agyplusLastCrashReloadAt = now;
                el.__agyplusCrashReloadCount = (el.__agyplusCrashReloadCount || 0) + 1;
                if (typeof ctx.reconcileWcvBrowserHoles === 'function') {
                  ctx.reconcileWcvBrowserHoles(0);
                }
                setTimeout(() => {
                  try {
                    if (el.isConnected && typeof el.reload === 'function') {
                      el.reload();
                    }
                  } catch {}
                }, 350);
              } catch {}
            };
            el.addEventListener('render-process-gone', onGuestCrash);
            el.addEventListener('crashed', onGuestCrash);
          }
        } catch {}
        return el;
      };
      window.__AGYPLUS_WEBVIEW_PARTITION_HOOK__ = attachWebviewPartitionAndHeal;

      if (typeof Document !== 'undefined' && Document.prototype && typeof Document.prototype.createElement === 'function') {
        if (!window.__AGYPLUS_ORIG_DOC_CREATE_ELEMENT__) {
          window.__AGYPLUS_ORIG_DOC_CREATE_ELEMENT__ = Document.prototype.createElement;
        }
        const origDocCreateElement = window.__AGYPLUS_ORIG_DOC_CREATE_ELEMENT__;
        if (!Document.prototype.createElement.__agyplusWebviewWrapped) {
          const wrappedDocCreateElement = function agyplusDocCreateElement(tagName, options) {
            const el = origDocCreateElement.call(this, tagName, options);
            if (typeof tagName === 'string' && tagName.toLowerCase() === 'webview') {
              const hook = window.__AGYPLUS_WEBVIEW_PARTITION_HOOK__;
              if (typeof hook === 'function') {
                try {
                  hook(el);
                } catch {}
              }
            }
            return el;
          };
          wrappedDocCreateElement.__agyplusWebviewWrapped = true;
          Document.prototype.createElement = wrappedDocCreateElement;
        }
        if (Document.prototype.createElement.__agyplusWebviewWrapped) {
          if (!resolverReady) {
            window.__AGYPLUS_PARTITION_RESOLVER_NAME__ = 'dom:webview:partition';
            resolverReady = true;
          }
          if (!poolReady) {
            window.__AGYPLUS_ORIG_POOL_ACQUIRE__ = window.__AGYPLUS_WEBVIEW_PARTITION_HOOK__;
            poolReady = true;
          }
        }
      }
    } catch {}
  }

  if (resolverReady && poolReady) {
    window.__AGYPLUS_BROWSER_PARTITION_HOOKED__ = true;
    if (shouldUseSharedBrowserPartition()) {
      seedSharedBrowserHistoryOnce();
    }
  }
  return Boolean(window.__AGYPLUS_BROWSER_PARTITION_HOOKED__);
};

ctx.syncSharedBrowserPartition = function syncSharedBrowserPartition() {
  ctx.ensureSharedBrowserPartitionHook();
  const useShared = shouldUseSharedBrowserPartition();
  if (useShared) {
    seedSharedBrowserHistoryOnce();
  }
  const poolInst = getHostBrowserPoolInstance();
  if (!poolInst || !(poolInst.entries instanceof Map)) return;

  for (const [key, entry] of [...poolInst.entries.entries()]) {
    if (!entry || entry.pinned || entry.placeholder !== null) continue;
    if (useShared && entry.partition !== SHARED_BROWSER_PARTITION) {
      try {
        poolInst.dispose(key);
      } catch {}
    } else if (!useShared && entry.partition === SHARED_BROWSER_PARTITION) {
      try {
        poolInst.dispose(key);
      } catch {}
    }
  }
};

const vaultState = window.__AGYPLUS_VAULT_STATE__ || {
  accounts: [],
  runningCliProcesses: [],
  recommendedAccountId: '',
  switchCandidateId: '',
  dualPoolRecommendation: null,
  weeklyCatchupDue: [],
  loaded: false,
  loading: false,
  refreshingAll: false,
  refreshingId: '',
  switchingId: '',
  clearingTosId: '',
  launchingIsolatedId: '',
  switchScope: 'both',
  pendingSwitch: null,
  lastIntendedDesktopEmail: '',
  cliHijackAlert: null,
  addDrawerOpen: false,
  confirmExportSensitiveUntil: 0,
  confirmDeleteId: '',
  confirmDeleteUntil: 0,
  editingLabelId: '',
  lastAutoQuotaPollAt: 0,
  oauthSession: null,
  banner: null,
  bridgeError: ''
};
if (!Array.isArray(vaultState.runningCliProcesses)) vaultState.runningCliProcesses = [];
if (typeof vaultState.lastIntendedDesktopEmail !== 'string') vaultState.lastIntendedDesktopEmail = '';
if (!('cliHijackAlert' in vaultState)) vaultState.cliHijackAlert = null;
if (!('dualPoolRecommendation' in vaultState)) vaultState.dualPoolRecommendation = null;
if (!Array.isArray(vaultState.weeklyCatchupDue)) vaultState.weeklyCatchupDue = [];
if (typeof vaultState.bridgeError !== 'string') vaultState.bridgeError = '';
vaultState.clearingTosId = '';
vaultState.launchingIsolatedId = '';
// Expire orphaned in-flight locks left behind by hot-reloads or aborted bridge requests
vaultState.loading = false;
if (!vaultState.switchingStartedAt || Date.now() - vaultState.switchingStartedAt > 35000) {
  vaultState.switchingId = '';
  vaultState.switchingStartedAt = 0;
}
if (!vaultState.refreshingStartedAt || Date.now() - vaultState.refreshingStartedAt > 40000) {
  vaultState.refreshingAll = false;
  vaultState.refreshingId = '';
  vaultState.refreshingStartedAt = 0;
}
window.__AGYPLUS_VAULT_STATE__ = vaultState;
ctx.vaultState = vaultState;

function aIsZh() {
  return ctx.state.language !== 'en-US';
}

function aT(zh, en) {
  return aIsZh() ? zh : en;
}

function esc(val) {
  if (typeof ctx.escapeHtml === 'function') return ctx.escapeHtml(val);
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toAvatarObj(acc) {
  if (!acc) return null;
  return {
    name: acc.name || acc.email || 'Account',
    email: acc.email || '',
    profilePictureUrl: acc.picture || acc.profilePictureUrl || ''
  };
}

function getDistinctAccountDisplayName(acc) {
  if (!acc) return 'Account';
  if (acc.label) return acc.label;
  const list = vaultState.accounts || [];
  const rawName = String(acc.name || '').trim();
  const emailPrefix = acc.email ? String(acc.email).split('@')[0] : '';
  if (rawName && list.length >= 2) {
    const duplicateName = list.some(
      (other) =>
        other.id !== acc.id &&
        String(other.name || '').trim().toLowerCase() === rawName.toLowerCase()
    );
    if (duplicateName && emailPrefix) {
      return emailPrefix;
    }
  }
  return rawName || emailPrefix || 'Account';
}

function resolveActiveAccountContext() {
  const { user, authState, store, authService } =
    typeof ctx.getUserAccountInfo === 'function'
      ? ctx.getUserAccountInfo()
      : { user: null, authState: 'signedOut', store: null, authService: null };
  const list = vaultState.accounts || [];
  const userEmail = String(user?.email || '').trim().toLowerCase();
  const hostExplicitlySignedOut = Boolean(
    store && authState !== 'signedIn' && authState !== 'uninitialized' && !userEmail
  );
  const activeVaultAcc = hostExplicitlySignedOut
    ? null
    : (userEmail
        ? list.find((a) => String(a.email || '').trim().toLowerCase() === userEmail)
        : null) ||
      list.find((a) => a.activeInDesktop) ||
      null;
  const vaultEmail = String(activeVaultAcc?.email || '').trim().toLowerCase();
  const activeEmail = hostExplicitlySignedOut ? '' : user?.email || activeVaultAcc?.email || '';
  const isSignedIn =
    !hostExplicitlySignedOut &&
    (Boolean(activeEmail || user?.name || activeVaultAcc?.name) || authState === 'signedIn');
  const userMatchesVault = !userEmail || !vaultEmail || userEmail === vaultEmail;
  const avatarSource = hostExplicitlySignedOut
    ? null
    : user && user.profilePictureUrl && userMatchesVault
    ? user
    : activeVaultAcc && activeVaultAcc.picture
    ? activeVaultAcc
    : user || activeVaultAcc;

  return {
    user,
    authState,
    store,
    authService,
    userEmail,
    hostExplicitlySignedOut,
    activeVaultAcc,
    activeEmail,
    isSignedIn,
    avatarSource
  };
}

function getHostLiveEmailHint() {
  const { userEmail, hostExplicitlySignedOut } = resolveActiveAccountContext();
  if (hostExplicitlySignedOut) return '__signed_out__';
  return userEmail || '';
}

ctx.formatActiveSidebarAccountLabel = function formatActiveSidebarAccountLabel(user, isSignedIn) {
  if (!isSignedIn) return aT('未登录', 'Sign In');
  const list = vaultState.accounts || [];
  const userEmail = String(user?.email || '').trim().toLowerCase();
  const matched =
    (userEmail
      ? list.find((a) => String(a.email || '').trim().toLowerCase() === userEmail)
      : null) || list.find((a) => a.activeInDesktop);
  if (matched) {
    return getDistinctAccountDisplayName(matched);
  }
  return user?.name || (user?.email ? user.email.split('@')[0] : 'User');
};

function renderAccAvatar(acc, sizePx = 28) {
  if (typeof ctx.renderAvatarHtml === 'function') {
    return ctx.renderAvatarHtml(toAvatarObj(acc), sizePx);
  }
  const ch = esc(String(acc?.name || acc?.email || 'U').trim().charAt(0).toUpperCase() || 'U');
  return `<span style="width:${sizePx}px;height:${sizePx}px;border-radius:9999px;background:#3186ff;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:${Math.round(
    sizePx * 0.5
  )}px;font-weight:600;">${ch}</span>`;
}

const ACC_TONE = {
  accentFg: 'color-mix(in srgb, var(--primary, #2563eb) 80%, var(--foreground))',
  accentBg: 'color-mix(in srgb, var(--primary, #2563eb) 12%, transparent)',
  accentBorder: '1px solid color-mix(in srgb, var(--primary, #2563eb) 36%, var(--border))',
  accentBorderColor: 'color-mix(in srgb, var(--primary, #2563eb) 36%, var(--border))',
  accentCardBg: 'color-mix(in srgb, var(--primary, #2563eb) 5%, transparent)',
  successFg: 'color-mix(in srgb, #10b981 78%, var(--foreground))',
  successBg: 'rgba(16, 185, 129, 0.12)',
  successBorderColor: 'rgba(16, 185, 129, 0.32)',
  infoFg: 'color-mix(in srgb, #0284c7 80%, var(--foreground))',
  infoBg: 'rgba(2, 132, 199, 0.12)',
  warnFg: 'color-mix(in srgb, #d97706 82%, var(--foreground))',
  warnBg: 'rgba(217, 119, 6, 0.10)',
  warnBorderColor: 'rgba(217, 119, 6, 0.34)',
  dangerFg: 'color-mix(in srgb, #ef4444 82%, var(--foreground))',
  dangerBg: 'rgba(239, 68, 68, 0.10)',
  dangerBorderColor: 'rgba(239, 68, 68, 0.34)'
};

const ACC_ICON_REFRESH_SVG =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>';
const ACC_ICON_PLUS_SVG =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
const ACC_ICON_CHEVRON_UP_SVG =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><polyline points="18 15 12 9 6 15"/></svg>';
const ACC_ICON_EDIT_SVG =
  '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>';
const ACC_ICON_WARN_SVG =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
const ACC_ICON_CLOSE_SVG =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
const ACC_ICON_LINK_SVG =
  '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';
const ACC_ICON_LAUNCH_SVG =
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>';
const ACC_ICON_TERMINAL_SVG =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>';
const ACC_ICON_WINDOW_SVG =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/></svg>';
const ACC_ICON_RESET_SVG =
  '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>';
const DEFAULT_TOS_APPEAL_URL = 'https://forms.gle/hGzM9MEUv2azZsrb9';
const ISOLATED_LAUNCH_MENU_EXT = 'isolated-launch-menu';

function isAccColorfulMode() {
  return (ctx.state && ctx.state.colorMode ? ctx.state.colorMode : 'off') !== 'off';
}

function bindAccTooltip(el, text) {
  if (!el || !text) return;
  const tipText = String(text);
  if (ctx.panelUi && typeof ctx.panelUi.attachTooltip === 'function') {
    if (typeof el.removeAttribute === 'function') el.removeAttribute('title');
    ctx.panelUi.attachTooltip(el, tipText);
  } else {
    el.title = tipText;
  }
}

function clearAccountSwitchToast() {
  if (window.__AGYPLUS_ACCOUNT_TOAST_TIMER__) {
    clearTimeout(window.__AGYPLUS_ACCOUNT_TOAST_TIMER__);
    delete window.__AGYPLUS_ACCOUNT_TOAST_TIMER__;
  }
  document
    .querySelectorAll('[data-agyplus-ext="account-switch-toast"]')
    .forEach((el) => el.remove());
}

function showAccountSwitchToast(tone, text, ttlMs = 4200) {
  const msg = String(text || '').trim();
  clearAccountSwitchToast();
  if (!msg || !document.body) return;
  const hasVisibleAccountSurface = Boolean(
    document.querySelector('[data-agyplus-ext="account-popover"]') ||
      document.querySelector('[data-agyplus-role="accounts-tab-root"]')
  );
  if (hasVisibleAccountSurface) return;

  const isErr = tone === 'err';
  const isWarn = tone === 'warn';
  const isInfo = tone === 'info';
  const accent = isErr
    ? ACC_TONE.dangerFg
    : isWarn
    ? ACC_TONE.warnFg
    : isInfo
    ? ACC_TONE.infoFg
    : ACC_TONE.successFg;
  const borderCol = isErr
    ? ACC_TONE.dangerBorderColor
    : isWarn
    ? ACC_TONE.warnBorderColor
    : isInfo
    ? ACC_TONE.accentBorderColor
    : ACC_TONE.successBorderColor;

  const toast = document.createElement('div');
  toast.setAttribute('data-agyplus-ext', 'account-switch-toast');
  toast.setAttribute('data-agyplus-ignore', '1');
  toast.setAttribute('translate', 'no');
  toast.style.cssText = `position:fixed;left:16px;bottom:48px;z-index:2147483646;max-width:360px;padding:8px 12px;border-radius:10px;background-color:var(--background);color:var(--foreground);border:1px solid ${borderCol};box-shadow:0 10px 28px rgba(0,0,0,0.18);display:flex;align-items:center;gap:8px;font-size:12px;line-height:17px;pointer-events:auto;-webkit-app-region:no-drag;`;
  toast.innerHTML = `<span style="width:7px;height:7px;border-radius:9999px;background:${accent};flex-shrink:0;"></span><span style="flex:1;min-width:0;word-break:break-word;">${esc(
    msg
  )}</span>`;
  toast.addEventListener('click', clearAccountSwitchToast);
  document.body.appendChild(toast);

  const duration = isErr ? Math.max(6000, ttlMs) : Math.max(3200, Math.min(ttlMs || 4200, 5000));
  window.__AGYPLUS_ACCOUNT_TOAST_TIMER__ = setTimeout(clearAccountSwitchToast, duration);
}

function setBanner(tone, text, ttlMs = 6000) {
  vaultState.banner = text
    ? {
        tone,
        text: String(text),
        expiresAt: ttlMs > 0 ? Date.now() + ttlMs : 0
      }
    : null;
  notifyAccountViewsUpdated();
  if (text) {
    showAccountSwitchToast(tone, text, ttlMs);
  } else {
    clearAccountSwitchToast();
  }
}

function getActiveBanner() {
  const b = vaultState.banner;
  if (!b) return null;
  if (b.expiresAt && Date.now() > b.expiresAt) {
    vaultState.banner = null;
    return null;
  }
  return b;
}

function getPctColor(pct) {
  if (typeof pct !== 'number' || Number.isNaN(pct)) return 'var(--muted-foreground)';
  if (pct >= 50) return ACC_TONE.successFg;
  if (pct >= 20) return ACC_TONE.warnFg;
  return ACC_TONE.dangerFg;
}

function formatCompactResetAbbrev(resetMs) {
  const ts = Number(resetMs);
  if (!ts || ts <= 0 || Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((ts - Date.now()) / 1000));
  if (diffSec <= 0) return '0m';
  const d = Math.floor(diffSec / 86400);
  const h = Math.floor((diffSec % 86400) / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${Math.max(1, m)}m`;
}

ctx.formatCompactResetAbbrev = formatCompactResetAbbrev;

function formatShortReset(resetMs) {
  return formatCompactResetAbbrev(resetMs);
}

function formatCompactUptime(uptimeMs) {
  const ms = Number(uptimeMs);
  if (!ms || ms <= 0 || Number.isNaN(ms)) return '';
  const diffSec = Math.floor(ms / 1000);
  if (diffSec < 60) return '<1m';
  const d = Math.floor(diffSec / 86400);
  const h = Math.floor((diffSec % 86400) / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${Math.max(1, m)}m`;
}

function normalizeTierTag(rawTier, rawTierName) {
  const s = String(rawTier || rawTierName || '').trim().toUpperCase();
  if (!s) return '';
  if (s.includes('ULTRA')) return 'ULTRA';
  if (s.includes('PAYGO') || s.includes('PAY-AS-YOU-GO') || s.includes('PAY AS YOU GO')) return 'PAYGO';
  if (s.includes('ENTERPRISE') || s.includes('TEAM')) return 'ENTERPRISE';
  if (s.includes('PLUS') || s.includes('G1-PLUS')) return 'PLUS';
  if (s.includes('PRO') || s.includes('STANDARD')) return 'PRO';
  if (s.includes('FREE') || s.includes('INDIVIDUAL') || s.includes('LEGACY')) return 'FREE';
  return s.replace(/^GOOGLE\s+AI\s+/i, '').slice(0, 12);
}

function renderTierBadgeHtml(tierRaw, tierNameRaw) {
  const tag = normalizeTierTag(tierRaw, tierNameRaw);
  if (!tag) return '';
  let bg = 'rgba(148, 163, 184, 0.14)';
  let fg = 'var(--muted-foreground)';
  let bd = 'rgba(148, 163, 184, 0.22)';
  let tip = String(tierNameRaw || '').trim();
  if (tag === 'ULTRA') {
    bg = 'linear-gradient(135deg, rgba(147, 51, 234, 0.16) 0%, rgba(217, 119, 6, 0.14) 100%)';
    fg = 'color-mix(in srgb, #9333ea 76%, var(--foreground))';
    bd = 'rgba(147, 51, 234, 0.30)';
  } else if (tag === 'PRO') {
    bg = 'rgba(37, 99, 235, 0.14)';
    fg = ACC_TONE.accentFg;
    bd = 'rgba(37, 99, 235, 0.28)';
  } else if (tag === 'PLUS') {
    bg = 'rgba(8, 145, 178, 0.14)';
    fg = 'color-mix(in srgb, #0891b2 78%, var(--foreground))';
    bd = 'rgba(8, 145, 178, 0.30)';
    if (!tip) tip = 'Google AI Plus';
  } else if (tag === 'PAYGO') {
    bg = 'rgba(217, 119, 6, 0.13)';
    fg = ACC_TONE.warnFg;
    bd = 'rgba(217, 119, 6, 0.30)';
    if (!tip) tip = 'Pay-as-you-go';
  } else if (tag === 'ENTERPRISE') {
    bg = 'rgba(79, 70, 229, 0.14)';
    fg = 'color-mix(in srgb, #4f46e5 78%, var(--foreground))';
    bd = 'rgba(79, 70, 229, 0.28)';
  }
  const titleAttr = tip ? ` title="${esc(tip)}"` : '';
  return `<span${titleAttr} style="display:inline-flex;align-items:center;padding:1px 5px;border-radius:4px;font-size:10px;line-height:14px;font-weight:600;letter-spacing:0.02em;background:${bg};color:${fg};border:1px solid ${bd};flex-shrink:0;">${esc(
    tag
  )}</span>`;
}

function buildInfoIconHtml(tooltipText) {
  if (!tooltipText) return '';
  return `<span title="${esc(
    tooltipText
  )}" style="display:inline-flex;align-items:center;color:var(--muted-foreground);cursor:help;flex-shrink:0;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg></span>`;
}

function createInfoIconNode(tooltipText) {
  if (!tooltipText) return null;
  if (ctx.panelUi && typeof ctx.panelUi.createInfoIcon === 'function') {
    try {
      const node = ctx.panelUi.createInfoIcon(tooltipText);
      if (node) return node;
    } catch {}
  }
  const wrap = document.createElement('span');
  wrap.style.display = 'inline-flex';
  wrap.innerHTML = buildInfoIconHtml(tooltipText);
  return wrap.firstElementChild || wrap;
}

function isAccountLocationIneligible(acc) {
  if (!acc || typeof acc !== 'object') return false;
  return (
    acc.healthStatus === 'location_ineligible' ||
    acc.quota?.status === 'location_ineligible' ||
    acc.quota?.reason === 'UNSUPPORTED_LOCATION'
  );
}

function isAccountSecurityPolicyViolated(acc) {
  if (!acc || typeof acc !== 'object') return false;
  return (
    acc.healthStatus === 'security_policy_violated' ||
    acc.quota?.status === 'security_policy_violated' ||
    acc.quota?.reason === 'SECURITY_POLICY_VIOLATED'
  );
}

function isAccountTosRestricted(acc) {
  if (!acc || typeof acc !== 'object') return false;
  if (isAccountLocationIneligible(acc) || isAccountSecurityPolicyViolated(acc)) return false;
  return acc.healthStatus === 'tos_disabled' || acc.quota?.status === 'tos_disabled';
}

function resolveAccountAppealUrl(acc) {
  const raw = String(acc?.appealUrl || acc?.quota?.appealUrl || '').trim();
  if (/^https:\/\/[^\s"'<>]+$/i.test(raw)) return raw;
  if (isAccountTosRestricted(acc)) return DEFAULT_TOS_APPEAL_URL;
  return '';
}

function getAccountSharedPoolInfo(acc, accountsList = vaultState.accounts) {
  const hash = String(acc?.sharedProjectHash || '').trim();
  if (!hash) return null;
  const list = Array.isArray(accountsList) ? accountsList : [];
  const matching = list.filter((a) => a && String(a.sharedProjectHash || '').trim() === hash);
  const count = Math.max(Number(acc.sharedProjectCount) || 0, matching.length);
  if (count <= 1) return null;
  const peerNames = (
    Array.isArray(acc.sharedProjectPeers) && acc.sharedProjectPeers.length > 0
      ? acc.sharedProjectPeers
      : matching
          .filter((a) => a.id !== acc.id)
          .map((a) => a.email || getDistinctAccountDisplayName(a))
  ).filter(Boolean);
  return { hash, count, peerNames };
}

function renderSharedPoolBadgeHtml(acc, accountsList = vaultState.accounts) {
  const info = getAccountSharedPoolInfo(acc, accountsList);
  if (!info) return '';
  const peerDesc = info.peerNames.length > 0 ? info.peerNames.slice(0, 4).join(aT('、', ', ')) : '';
  const tip = peerDesc
    ? aT(
        `与 ${peerDesc} 等共 ${info.count} 个账号共用同一订阅额度池，在这些账号间切换不会增加可用配额`,
        `Shares the same subscription quota pool across ${info.count} accounts (${peerDesc}); switching between them does not add extra quota`
      )
    : aT(
        `与另外 ${info.count - 1} 个账号共用同一订阅额度池`,
        `Shares the same subscription quota pool with ${info.count - 1} other account(s)`
      );
  return `<span data-agyplus-role="account-shared-pool-badge" title="${esc(
    tip
  )}" style="display:inline-flex;align-items:center;gap:3px;padding:1px 5px;border-radius:4px;font-size:10px;line-height:14px;font-weight:500;background:rgba(148,163,184,0.14);color:var(--muted-foreground);border:1px solid var(--border);flex-shrink:0;white-space:nowrap;">${ACC_ICON_LINK_SVG}<span>${esc(
    aT(`共用额度池 ×${info.count}`, `Shared Pool ×${info.count}`)
  )}</span></span>`;
}

function buildAccountQuotaTooltip(acc) {
  if (isAccountLocationIneligible(acc)) {
    return aT(
      '当前代理出口地区不受支持，请更换代理节点后重试（非账号封禁）',
      'Current proxy region is unsupported; switch proxy exit and retry (not banned)'
    );
  }
  if (isAccountSecurityPolicyViolated(acc)) {
    return aT(
      '受组织安全策略限制，请联系组织管理员确认权限',
      'Restricted by organization security policy; contact your workspace admin'
    );
  }
  if (isAccountTosRestricted(acc)) {
    const msg = acc?.statusMessage || acc?.quota?.statusMessage || '403';
    return aT(`风控受限 (${msg})`, `Restricted (${msg})`);
  }
  const q = acc && acc.quota;
  if (!q) return aT('点击刷新获取双池配额', 'Click Refresh to fetch quota');
  if (q.status === 'validation_blocked' || q.status === 'forbidden') {
    return aT(
      `访问受限 (${q.statusMessage || '403'})`,
      `Access restricted (${q.statusMessage || '403'})`
    );
  }
  if (q.status === 'expired') {
    return aT('授权已失效，请重新登录', 'Token expired; re-authorize');
  }
  const parts = [];
  if (typeof q.gemini5hPct === 'number' || typeof q.geminiWeekPct === 'number') {
    const w = typeof q.geminiWeekPct === 'number' ? `${Math.round(q.geminiWeekPct)}%` : '--';
    const h =
      q.gemini5hDisabled || q.geminiFiveHourDisabled
        ? aT('停用', 'Off')
        : typeof q.gemini5hPct === 'number'
        ? `${Math.round(q.gemini5hPct)}%`
        : '--';
    parts.push(`G ${w}/${h}`);
  }
  if (typeof q.claude5hPct === 'number' || typeof q.claudeWeekPct === 'number') {
    const w = typeof q.claudeWeekPct === 'number' ? `${Math.round(q.claudeWeekPct)}%` : '--';
    const h =
      q.claude5hDisabled || q.claudeFiveHourDisabled
        ? aT('停用', 'Off')
        : typeof q.claude5hPct === 'number'
        ? `${Math.round(q.claude5hPct)}%`
        : '--';
    parts.push(`C ${w}/${h}`);
  }
  return parts.join(' · ') || aT('配额正常', 'Quota healthy');
}

function applyClientQuotaRollover(rawQuota, nowMs = Date.now()) {
  if (!rawQuota || typeof rawQuota !== 'object') return rawQuota;
  const out = { ...rawQuota };
  const pairs = [
    ['gemini5hPct', 'gemini5hResetMs', Boolean(out.gemini5hDisabled || out.geminiFiveHourDisabled)],
    ['geminiWeekPct', 'geminiWeekResetMs', false],
    ['claude5hPct', 'claude5hResetMs', Boolean(out.claude5hDisabled || out.claudeFiveHourDisabled)],
    ['claudeWeekPct', 'claudeWeekResetMs', false]
  ];
  for (const [pctKey, resetKey, isDisabled] of pairs) {
    if (isDisabled) continue;
    const pct = out[pctKey];
    const r = Number(out[resetKey]) || 0;
    if (r > 0 && nowMs >= r) {
      out[pctKey] = 100;
      out[resetKey] = 0;
      out.expiredWindowRolledOver = true;
    } else if (typeof pct === 'number' && pct >= 100 && r > 0) {
      out[resetKey] = 0;
    }
  }
  return out;
}

function renderSingleRingSvgHtml(pct, labelText, resetMs, tipText, dimmed = false, disabled = false) {
  const hasVal = !disabled && typeof pct === 'number' && !Number.isNaN(pct);
  const clamped = hasVal ? Math.max(0, Math.min(100, pct)) : 0;
  const color = hasVal ? getPctColor(clamped) : 'rgba(148,163,184,0.45)';
  const r = 5.6;
  const circ = 2 * Math.PI * r;
  const dash = (clamped / 100) * circ;
  const disp = disabled ? '--' : hasVal ? `${Math.round(clamped)}%` : '--';
  const resetStr = disabled ? aT('停用', 'Off') : formatCompactResetAbbrev(resetMs) || '--';
  const dimStyle = disabled ? 'opacity:0.46;' : dimmed ? 'opacity:0.52;' : '';
  return `<span data-agyplus-role="quota-ring-unit" title="${esc(
    tipText || `${labelText}: ${disp}`
  )}" style="display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:48px;flex-shrink:0;font-variant-numeric:tabular-nums;${dimStyle}">
    <span data-agyplus-role="quota-ring-top" style="display:inline-flex;align-items:center;justify-content:center;gap:2.5px;font-size:10px;line-height:14px;white-space:nowrap;">
      <svg width="14" height="14" viewBox="0 0 14 14" style="transform:rotate(-90deg);flex-shrink:0;">
        <circle cx="7" cy="7" r="${r}" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="2"/>
        <circle cx="7" cy="7" r="${r}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-dasharray="${dash.toFixed(
    2
  )} ${circ.toFixed(2)}"/>
      </svg>
      <span style="color:var(--muted-foreground);">${esc(labelText)}</span>
      <strong style="color:${color};font-weight:600;">${disp}</strong>
    </span>
    <span data-agyplus-role="quota-ring-reset" style="font-size:9.5px;line-height:12px;color:var(--muted-foreground);opacity:0.8;white-space:nowrap;">${esc(
    resetStr
  )}</span>
  </span>`;
}

function formatRingWindowTooltip(poolName, windowLabel, pct, resetMs) {
  const hasVal = typeof pct === 'number' && !Number.isNaN(pct);
  const disp = hasVal ? `${Math.round(Math.max(0, Math.min(100, pct)))}%` : '--';
  const resetStr = formatCompactResetAbbrev(resetMs);
  return resetStr
    ? `${poolName} ${windowLabel} ${disp} (${aT(`${resetStr} 后重置`, `resets in ${resetStr}`)})`
    : `${poolName} ${windowLabel} ${disp}`;
}

function renderCompactDualPillsHtml(acc) {
  const q = applyClientQuotaRollover(acc && (acc.quota || acc));
  if (isAccountLocationIneligible(acc) || q?.status === 'location_ineligible' || q?.reason === 'UNSUPPORTED_LOCATION') {
    return `<span title="${esc(
      aT('当前代理出口地区不受支持，请检查代理节点（非账号封禁）', 'Proxy exit region unsupported; check proxy location (account not banned)')
    )}" style="font-size:10px;padding:0 5px;border-radius:4px;background:${ACC_TONE.warnBg};color:${ACC_TONE.warnFg};border:1px solid ${ACC_TONE.warnBorderColor};font-weight:600;">${aT(
      '代理地区受限',
      'Region Restricted'
    )}</span>`;
  }
  if (isAccountSecurityPolicyViolated(acc) || q?.status === 'security_policy_violated' || q?.reason === 'SECURITY_POLICY_VIOLATED') {
    return `<span title="${esc(
      aT('受组织安全策略限制', 'Restricted by organization security policy')
    )}" style="font-size:10px;padding:0 5px;border-radius:4px;background:${ACC_TONE.warnBg};color:${ACC_TONE.warnFg};border:1px solid ${ACC_TONE.warnBorderColor};font-weight:600;">${aT(
      '组织策略受限',
      'Org Policy'
    )}</span>`;
  }
  if (isAccountTosRestricted(acc) || q?.status === 'tos_disabled') {
    return `<span style="font-size:10px;padding:0 5px;border-radius:4px;background:${ACC_TONE.dangerBg};color:${ACC_TONE.dangerFg};border:1px solid ${ACC_TONE.dangerBorderColor};font-weight:600;">${aT(
      '风控受限',
      'Restricted'
    )}</span>`;
  }
  if (!q || (!('gemini5hPct' in q) && !('claude5hPct' in q) && !('status' in q))) {
    return `<span style="font-size:10px;color:var(--muted-foreground);">--</span>`;
  }
  if (q.status === 'validation_blocked') {
    return `<span style="font-size:10px;padding:0 5px;border-radius:4px;background:${ACC_TONE.dangerBg};color:${ACC_TONE.dangerFg};font-weight:500;">${aT(
      '403 需验证',
      '403 Verify'
    )}</span>`;
  }
  if (q.status === 'expired') {
    return `<span style="font-size:10px;padding:0 5px;border-radius:4px;background:${ACC_TONE.dangerBg};color:${ACC_TONE.dangerFg};font-weight:500;">${aT(
      '凭证失效',
      'Expired'
    )}</span>`;
  }
  if (q.status === 'forbidden') {
    const label =
      q.reason === 'SUBSCRIPTION_REQUIRED'
        ? aT('需检查授权', 'License check')
        : aT('访问受限', 'Forbidden');
    return `<span title="${esc(q.statusMessage || 'HTTP 403')}" style="font-size:10px;padding:0 5px;border-radius:4px;background:${ACC_TONE.warnBg};color:${ACC_TONE.warnFg};border:1px solid ${ACC_TONE.warnBorderColor};font-weight:500;">${label}</span>`;
  }
  if (q.status === 'error') {
    return `<span title="${esc(q.statusMessage || 'Error')}" style="font-size:10px;padding:0 5px;border-radius:4px;background:${ACC_TONE.warnBg};color:${ACC_TONE.warnFg};font-weight:500;">${aT(
      '刷新失败',
      'Refresh failed'
    )}</span>`;
  }

  const wkLabel = aT('周', 'W');
  const blockedSuffix = ` · ${aT('受周额度 0% 限制', 'Blocked by 0% weekly limit')}`;
  const g5Disabled = Boolean(q.gemini5hDisabled || q.geminiFiveHourDisabled);
  const c5Disabled = Boolean(q.claude5hDisabled || q.claudeFiveHourDisabled);
  const gBlocked =
    !g5Disabled &&
    typeof q.geminiWeekPct === 'number' &&
    q.geminiWeekPct <= 0 &&
    typeof q.gemini5hPct === 'number' &&
    q.gemini5hPct > 0;
  const cBlocked =
    !c5Disabled &&
    typeof q.claudeWeekPct === 'number' &&
    q.claudeWeekPct <= 0 &&
    typeof q.claude5hPct === 'number' &&
    q.claude5hPct > 0;
  const g5Tip = g5Disabled
    ? aT('Gemini 5h 窗口当前停用，以周额度为准', 'Gemini 5h window disabled; weekly limit applies')
    : formatRingWindowTooltip('Gemini', '5h', q.gemini5hPct, q.gemini5hResetMs) +
      (gBlocked ? blockedSuffix : '');
  const gwTip = formatRingWindowTooltip(
    'Gemini',
    aT('周额度', 'Weekly'),
    q.geminiWeekPct,
    q.geminiWeekResetMs
  );
  const c5Tip = c5Disabled
    ? aT('Claude 5h 窗口当前停用，以周额度为准', 'Claude 5h window disabled; weekly limit applies')
    : formatRingWindowTooltip('Claude', '5h', q.claude5hPct, q.claude5hResetMs) +
      (cBlocked ? blockedSuffix : '');
  const cwTip = formatRingWindowTooltip(
    'Claude',
    aT('周额度', 'Weekly'),
    q.claudeWeekPct,
    q.claudeWeekResetMs
  );

  return `<div data-agyplus-role="quota-rings-row" style="display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:7px;width:100%;min-width:0;">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;min-width:0;">
      <span style="font-size:10.5px;font-weight:600;color:var(--foreground);white-space:nowrap;flex-shrink:0;">Gemini</span>
      <span style="display:inline-flex;align-items:center;gap:5px;flex-shrink:0;">${renderSingleRingSvgHtml(
        q.geminiWeekPct,
        wkLabel,
        q.geminiWeekResetMs,
        gwTip
      )}${renderSingleRingSvgHtml(q.gemini5hPct, '5h', q.gemini5hResetMs, g5Tip, gBlocked, g5Disabled)}</span>
    </div>
    <span style="width:1px;height:22px;background:var(--border);flex-shrink:0;"></span>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;min-width:0;">
      <span style="font-size:10.5px;font-weight:600;color:var(--foreground);white-space:nowrap;flex-shrink:0;">Claude</span>
      <span style="display:inline-flex;align-items:center;gap:5px;flex-shrink:0;">${renderSingleRingSvgHtml(
        q.claudeWeekPct,
        wkLabel,
        q.claudeWeekResetMs,
        cwTip
      )}${renderSingleRingSvgHtml(q.claude5hPct, '5h', q.claude5hResetMs, c5Tip, cBlocked, c5Disabled)}</span>
    </div>
  </div>`;
}

function convertLiveGroupsToQuotaShape(liveData, fallbackQuota, expectedEmail = '') {
  const rolledFallback = applyClientQuotaRollover(fallbackQuota) || null;
  const expLower = String(expectedEmail || '').trim().toLowerCase();
  const liveLower = String(liveData?.accountEmail || '').trim().toLowerCase();
  if (expLower && liveLower && expLower !== liveLower) {
    return rolledFallback;
  }
  if (expLower && !liveLower && liveData) {
    const curEmail = String(ctx.getUserAccountInfo?.()?.user?.email || '')
      .trim()
      .toLowerCase();
    if (curEmail && curEmail !== expLower) {
      return rolledFallback;
    }
  }
  if (liveData && Array.isArray(liveData.groups) && liveData.groups.length > 0) {
    const gem = liveData.groups.find(
      (g) => g.id === 'gemini' || /gemini/i.test(g.zhTitle || g.enTitle || '')
    );
    const cld = liveData.groups.find(
      (g) => g.id === 'third-party' || /claude|gpt/i.test(g.zhTitle || g.enTitle || '')
    );
    const pick = (grp) => {
      if (!grp || !Array.isArray(grp.buckets)) {
        return { p5: null, r5: 0, d5: false, pw: null, rw: 0 };
      }
      const b5 = grp.buckets.find((b) => b.isFiveHour) || null;
      const bw = grp.buckets.find((b) => !b.isFiveHour) || null;
      return {
        p5: b5 && typeof b5.pct === 'number' ? b5.pct : null,
        r5: b5 ? Number(b5.resetMs) || 0 : 0,
        d5: Boolean(b5 && b5.disabled),
        pw: bw && typeof bw.pct === 'number' ? bw.pct : null,
        rw: bw ? Number(bw.resetMs) || 0 : 0
      };
    };
    const g = pick(gem);
    const c = pick(cld);
    return applyClientQuotaRollover({
      ...(rolledFallback || {}),
      status: 'ok',
      gemini5hPct: g.p5 !== null ? g.p5 : (rolledFallback?.gemini5hPct ?? null),
      gemini5hResetMs: g.p5 !== null ? g.r5 : (rolledFallback?.gemini5hResetMs || 0),
      gemini5hDisabled: g.p5 !== null ? g.d5 : Boolean(rolledFallback?.gemini5hDisabled || rolledFallback?.geminiFiveHourDisabled),
      geminiFiveHourDisabled: g.p5 !== null ? g.d5 : Boolean(rolledFallback?.geminiFiveHourDisabled || rolledFallback?.gemini5hDisabled),
      geminiWeekPct: g.pw !== null ? g.pw : (rolledFallback?.geminiWeekPct ?? null),
      geminiWeekResetMs: g.pw !== null ? g.rw : (rolledFallback?.geminiWeekResetMs || 0),
      claude5hPct: c.p5 !== null ? c.p5 : (rolledFallback?.claude5hPct ?? null),
      claude5hResetMs: c.p5 !== null ? c.r5 : (rolledFallback?.claude5hResetMs || 0),
      claude5hDisabled: c.p5 !== null ? c.d5 : Boolean(rolledFallback?.claude5hDisabled || rolledFallback?.claudeFiveHourDisabled),
      claudeFiveHourDisabled: c.p5 !== null ? c.d5 : Boolean(rolledFallback?.claudeFiveHourDisabled || rolledFallback?.claude5hDisabled),
      claudeWeekPct: c.pw !== null ? c.pw : (rolledFallback?.claudeWeekPct ?? null),
      claudeWeekResetMs: c.pw !== null ? c.rw : (rolledFallback?.claudeWeekResetMs || 0)
    });
  }
  return rolledFallback;
}

async function copyTextSafe(text) {
  const str = String(text || '');
  if (!str) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(str);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = str;
    ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return Boolean(ok);
  } catch {
    return false;
  }
}

async function callAccountApi(route, method = 'GET', bodyObj = null, timeoutMs = 40000) {
  if (ctx.hostMode === 'web' || !ctx.state || !ctx.state.bridgePort) {
    throw new Error(aT('当前会话未连接本地桥接服务', 'Local bridge unavailable in web mode'));
  }
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ac ? setTimeout(() => ac.abort(), Math.max(3000, timeoutMs)) : null;
  const opts = { method, headers: {}, ...(ac ? { signal: ac.signal } : {}) };
  if (bodyObj !== null) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(bodyObj);
  }
  let resp;
  try {
    resp = await ctx.bridgeFetch(route, opts);
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new Error(aT('本地桥接请求超时，请重试', 'Local bridge request timed out; please retry'));
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
  let data = null;
  try {
    data = await resp.json();
  } catch {}
  if (!resp.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || `HTTP ${resp.status}`);
  }
  return data || { ok: true };
}

function applyVaultPayload(data) {
  if (!data || typeof data !== 'object') return;
  vaultState.bridgeError = '';
  if (Array.isArray(data.accounts)) {
    vaultState.accounts = data.accounts;
    vaultState.loaded = true;
    if (!vaultState.lastIntendedDesktopEmail && !vaultState.switchingId) {
      const hint = typeof getHostLiveEmailHint === 'function' ? getHostLiveEmailHint() : '';
      if (hint && hint.includes('@')) {
        vaultState.lastIntendedDesktopEmail = hint;
      } else {
        const initActive = data.accounts.find((a) => a.activeInDesktop && a.email);
        if (initActive) {
          vaultState.lastIntendedDesktopEmail = String(initActive.email).trim().toLowerCase();
        }
      }
    }
  }
  if (Array.isArray(data.runningCliProcesses)) {
    vaultState.runningCliProcesses = data.runningCliProcesses;
    if (data.runningCliProcesses.length === 0) {
      vaultState.cliHijackAlert = null;
    }
  }
  if ('recommendedAccountId' in data) {
    vaultState.recommendedAccountId = data.recommendedAccountId || '';
  }
  if ('switchCandidateId' in data) {
    vaultState.switchCandidateId = data.switchCandidateId || '';
  }
  if ('dualPoolRecommendation' in data) {
    vaultState.dualPoolRecommendation = data.dualPoolRecommendation || null;
  } else if ('recommendedByPool' in data) {
    vaultState.dualPoolRecommendation = data.recommendedByPool || null;
  }
  if (Array.isArray(data.weeklyCatchupDue)) {
    vaultState.weeklyCatchupDue = data.weeklyCatchupDue;
  }
}

function notifyAccountViewsUpdated() {
  if (typeof ctx.syncAccountTriggerPill === 'function') {
    ctx.syncAccountTriggerPill();
  } else if (typeof ctx.refreshEntryButton === 'function') {
    ctx.refreshEntryButton();
  }

  const profileHeader = document.querySelector('[data-agyplus-role="popover-profile-header"]');
  if (profileHeader && typeof renderPopoverProfileHeader === 'function') {
    renderPopoverProfileHeader(profileHeader);
  }

  if (typeof syncPopoverActiveQuotaSlot === 'function') {
    syncPopoverActiveQuotaSlot();
  }

  const popoverSlot = document.querySelector('[data-agyplus-role="popover-vault-slot"]');
  const activeEl = document.activeElement;
  const keepPopoverFocus = Boolean(
    popoverSlot &&
      activeEl &&
      popoverSlot.contains(activeEl) &&
      activeEl.getAttribute('data-agyplus-role') === 'oauth-inline-paste-input'
  );
  if (popoverSlot && typeof renderPopoverVaultSlot === 'function' && !keepPopoverFocus) {
    renderPopoverVaultSlot(popoverSlot);
  }

  const tabRoot = document.querySelector('[data-agyplus-role="accounts-tab-root"]');
  if (tabRoot) {
    if (
      activeEl &&
      tabRoot.contains(activeEl) &&
      (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')
    ) {
      return;
    }
    const scrollHost = tabRoot.closest('[data-agyplus-role="body"]');
    const prevScroll = scrollHost ? scrollHost.scrollTop : 0;
    const hostParent = tabRoot.parentElement;
    if (hostParent && typeof ctx.renderAccountsTab === 'function') {
      hostParent.innerHTML = '';
      ctx.renderAccountsTab(hostParent);
      if (scrollHost) scrollHost.scrollTop = prevScroll;
    }
  }
  if (typeof ctx.syncAllComposerQuotaPills === 'function') {
    ctx.syncAllComposerQuotaPills();
  }
  if (typeof ctx.syncSafeAutoApproveAndRetry === 'function') {
    ctx.syncSafeAutoApproveAndRetry();
  }
}
ctx.notifyAccountViewsUpdated = notifyAccountViewsUpdated;

const TIER_WEIGHT_MAP = {
  ULTRA: 5,
  ENTERPRISE: 4,
  PRO: 3,
  PLUS: 2.5,
  PAYGO: 2,
  FREE: 1
};

function computeAccountPoolEffectivePct(acc, pool = 'gemini') {
  const q = applyClientQuotaRollover(acc && acc.quota);
  if (!q) return null;
  if (
    ['tos_disabled', 'validation_blocked', 'forbidden', 'expired', 'security_policy_violated'].includes(
      q.status
    )
  ) {
    return null;
  }
  if (pool === 'gemini') {
    const w = typeof q.geminiWeekPct === 'number' ? q.geminiWeekPct : null;
    const h =
      q.gemini5hDisabled || q.geminiFiveHourDisabled
        ? null
        : typeof q.gemini5hPct === 'number'
        ? q.gemini5hPct
        : null;
    if (w !== null && h !== null) return Math.min(w, h);
    if (w !== null) return w;
    if (h !== null) return h;
    return typeof q.geminiEffectivePct === 'number' ? q.geminiEffectivePct : null;
  }
  const w = typeof q.claudeWeekPct === 'number' ? q.claudeWeekPct : null;
  const h =
    q.claude5hDisabled || q.claudeFiveHourDisabled
      ? null
      : typeof q.claude5hPct === 'number'
      ? q.claude5hPct
      : null;
  if (w !== null && h !== null) return Math.min(w, h);
  if (w !== null) return w;
  if (h !== null) return h;
  return typeof q.claudeEffectivePct === 'number' ? q.claudeEffectivePct : null;
}

function resolveDualPoolRecommendations(accountsList = vaultState.accounts) {
  const list = Array.isArray(accountsList) ? accountsList : [];
  if (list.length === 0) return { gemini: null, claude: null };
  const byId = new Map(list.map((a) => [a.id, a]));

  const isEligible = (acc) => {
    if (!acc || acc.disabled || isAccountTosRestricted(acc) || isAccountSecurityPolicyViolated(acc)) {
      return false;
    }
    const st = acc.quota?.status;
    if (st && ['tos_disabled', 'validation_blocked', 'forbidden', 'expired', 'security_policy_violated'].includes(st)) {
      return false;
    }
    return true;
  };

  const resolveFromBackendEntry = (rawEntry, pool) => {
    if (!rawEntry) return null;
    const id =
      typeof rawEntry === 'string'
        ? rawEntry
        : String(rawEntry.accountId || rawEntry.id || rawEntry.account?.id || '').trim();
    if (!id) return null;
    const acc = byId.get(id);
    if (!acc || !isEligible(acc)) return null;
    const pct =
      typeof rawEntry === 'object' && typeof rawEntry.effectivePct === 'number'
        ? Math.round(rawEntry.effectivePct)
        : typeof rawEntry === 'object' && typeof rawEntry.poolPct === 'number'
        ? Math.round(rawEntry.poolPct)
        : computeAccountPoolEffectivePct(acc, pool);
    return {
      account: acc,
      poolPct: typeof pct === 'number' && !Number.isNaN(pct) ? Math.round(pct) : null,
      source: 'backend'
    };
  };

  const backendRaw = vaultState.dualPoolRecommendation;
  let geminiRec =
    resolveFromBackendEntry(backendRaw?.gemini || backendRaw?.geminiAccountId, 'gemini') || null;
  let claudeRec =
    resolveFromBackendEntry(
      backendRaw?.claude || backendRaw?.thirdParty || backendRaw?.claudeAccountId,
      'claude'
    ) || null;

  if (geminiRec && claudeRec) {
    return { gemini: geminiRec, claude: claudeRec };
  }

  // Local dual-pool anti-collision fallback
  const rankPool = (pool) => {
    const scored = [];
    for (const acc of list) {
      if (!isEligible(acc)) continue;
      const pct = computeAccountPoolEffectivePct(acc, pool);
      const tierTag = normalizeTierTag(acc.tier, acc.tierName);
      const tierW = TIER_WEIGHT_MAP[tierTag] || 1;
      const effVal = typeof pct === 'number' && !Number.isNaN(pct) ? pct : -1;
      scored.push({
        account: acc,
        poolPct: effVal >= 0 ? Math.round(effVal) : null,
        score: effVal >= 0 ? effVal * 10 + tierW : tierW - 10,
        source: 'local'
      });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored;
  };

  const gRanked = rankPool('gemini');
  const cRanked = rankPool('claude');
  if (!geminiRec && gRanked.length > 0) geminiRec = gRanked[0];
  if (!claudeRec && cRanked.length > 0) claudeRec = cRanked[0];

  const sharesSamePool = (a, b) => {
    if (!a || !b) return false;
    if (a.id === b.id) return true;
    const ha = String(a.sharedProjectHash || '').trim();
    const hb = String(b.sharedProjectHash || '').trim();
    return Boolean(ha && hb && ha === hb);
  };

  if (
    geminiRec &&
    claudeRec &&
    geminiRec.source === 'local' &&
    claudeRec.source === 'local' &&
    sharesSamePool(geminiRec.account, claudeRec.account)
  ) {
    const altGemini = gRanked.find(
      (item) => !sharesSamePool(item.account, claudeRec.account) && (item.poolPct === null || item.poolPct >= 20)
    );
    const altClaude = cRanked.find(
      (item) => !sharesSamePool(item.account, geminiRec.account) && (item.poolPct === null || item.poolPct >= 20)
    );
    if (altGemini && altClaude) {
      const keepGScore = geminiRec.score + altClaude.score;
      const keepCScore = altGemini.score + claudeRec.score;
      if (keepCScore > keepGScore) geminiRec = altGemini;
      else claudeRec = altClaude;
    } else if (altClaude) {
      claudeRec = altClaude;
    } else if (altGemini) {
      geminiRec = altGemini;
    }
  }

  return { gemini: geminiRec, claude: claudeRec };
}

ctx.getDualPoolRecommendations = function getDualPoolRecommendations() {
  return resolveDualPoolRecommendations(vaultState.accounts || []);
};

function decodeAccFileUriToPath(uri) {
  const s = String(uri || '').trim();
  if (!s) return '';
  if (!/^file:\/\//i.test(s)) return s;
  let p = s.replace(/^file:\/\//i, '');
  try {
    p = decodeURIComponent(p);
  } catch {}
  if (/^\/[A-Za-z]:/.test(p)) p = p.slice(1);
  return p;
}

function resolveCurrentWorkspacePath() {
  try {
    const svc = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : null;
    const st = svc?.store?.getState?.() || ctx._cachedStore?.getState?.() || null;
    if (st && typeof st === 'object') {
      const m = String(location.pathname || '').match(/\/(?:conversation|chat)\/([a-zA-Z0-9_-]{8,})/);
      const activeCid = m ? m[1] : '';
      const projects = Array.isArray(st.sidebarProjects?.projects) ? st.sidebarProjects.projects : [];
      if (activeCid) {
        const summary = st.trajectorySummaries?.summaries?.[activeCid];
        const summaryPath =
          summary?.workspacePath ||
          summary?.cwd ||
          (Array.isArray(summary?.workspaces) && summary.workspaces[0]?.workspaceFolderAbsoluteUri);
        if (summaryPath) {
          const decoded = decodeAccFileUriToPath(summaryPath);
          if (decoded) return decoded;
        }
        const byProject = st.trajectorySummaries?.indexes?.byProject || {};
        for (const [pid, bucket] of Object.entries(byProject)) {
          if (bucket && typeof bucket === 'object' && activeCid in bucket) {
            const proj = projects.find((p) => p && String(p.id) === String(pid));
            if (proj && Array.isArray(proj.folderUris) && proj.folderUris[0]) {
              const decoded = decodeAccFileUriToPath(proj.folderUris[0]);
              if (decoded) return decoded;
            }
          }
        }
      }
      for (const proj of projects) {
        if (proj && Array.isArray(proj.folderUris) && proj.folderUris[0]) {
          const decoded = decodeAccFileUriToPath(proj.folderUris[0]);
          if (decoded) return decoded;
        }
      }
    }
  } catch {}
  try {
    if (typeof ctx.getKnownSidebarProjects === 'function') {
      const known = ctx.getKnownSidebarProjects();
      const firstWithPath = Array.isArray(known) ? known.find((p) => p && p.folderPath) : null;
      if (firstWithPath && firstWithPath.folderPath) {
        return decodeAccFileUriToPath(firstWithPath.folderPath);
      }
    }
  } catch {}
  return '';
}

ctx.clearAccountTosStatus = async function clearAccountTosStatus(accountId) {
  if (!accountId || vaultState.clearingTosId) return false;
  vaultState.clearingTosId = accountId;
  notifyAccountViewsUpdated();
  try {
    const res = await callAccountApi(
      '/api/accounts/clear-tos',
      'POST',
      { id: accountId, accountId, activeEmail: getHostLiveEmailHint() },
      20000
    );
    applyVaultPayload(res);
    setBanner(
      'ok',
      aT('已手动复位风控状态，请点击刷新重新查询配额', 'Restriction status reset; click Refresh to verify quota')
    );
    showAccountSwitchToast('ok', aT('已手动复位风控状态', 'Restriction status cleared'));
    return true;
  } catch (err) {
    setBanner('err', `${aT('复位失败: ', 'Reset failed: ')}${err.message || err}`);
    return false;
  } finally {
    vaultState.clearingTosId = '';
    notifyAccountViewsUpdated();
  }
};

let isolatedLaunchMenuCloser = null;
function closeIsolatedLaunchMenu() {
  if (isolatedLaunchMenuCloser) {
    try {
      document.removeEventListener('mousedown', isolatedLaunchMenuCloser, true);
      window.removeEventListener('keydown', isolatedLaunchMenuCloser, true);
    } catch {}
    isolatedLaunchMenuCloser = null;
  }
  document
    .querySelectorAll(`[data-agyplus-ext="${ISOLATED_LAUNCH_MENU_EXT}"]`)
    .forEach((el) => el.remove());
}

ctx.launchIsolatedAccount = async function launchIsolatedAccount(
  accountId,
  mode = 'cli',
  workspacePathOverride = ''
) {
  if (!accountId || vaultState.launchingIsolatedId) return false;
  closeIsolatedLaunchMenu();
  const safeMode = mode === 'desktop' ? 'desktop' : 'cli';
  const workspacePath = String(workspacePathOverride || resolveCurrentWorkspacePath() || '').trim();
  vaultState.launchingIsolatedId = accountId;
  notifyAccountViewsUpdated();
  try {
    await callAccountApi(
      '/api/accounts/launch-isolated',
      'POST',
      { id: accountId, workspacePath, mode: safeMode },
      25000
    );
    const modeLabel =
      safeMode === 'desktop'
        ? aT('隔离桌面实例', 'isolated desktop instance')
        : aT('隔离 CLI 终端', 'isolated CLI terminal');
    const msg = aT(`已启动${modeLabel}`, `Launched ${modeLabel}`);
    setBanner('ok', msg);
    showAccountSwitchToast('ok', msg);
    return true;
  } catch (err) {
    const errMsg = `${aT('隔离多开启动失败: ', 'Isolated launch failed: ')}${err.message || err}`;
    setBanner('err', errMsg);
    showAccountSwitchToast('err', errMsg);
    return false;
  } finally {
    vaultState.launchingIsolatedId = '';
    notifyAccountViewsUpdated();
  }
};

function openIsolatedLaunchMenu(anchorBtn, acc) {
  if (!anchorBtn || !acc || !acc.id) return;
  const existing = document.querySelector(`[data-agyplus-ext="${ISOLATED_LAUNCH_MENU_EXT}"]`);
  if (existing && existing.getAttribute('data-agyplus-target-id') === acc.id) {
    closeIsolatedLaunchMenu();
    return;
  }
  closeIsolatedLaunchMenu();

  const menu = document.createElement('div');
  menu.setAttribute('data-agyplus-ext', ISOLATED_LAUNCH_MENU_EXT);
  menu.setAttribute('data-agyplus-target-id', acc.id);
  menu.setAttribute('data-browser-occluder', 'true');
  menu.setAttribute('translate', 'no');
  menu.className = 'bg-background text-foreground rounded-lg border border-border shadow-xl select-none';
  menu.style.cssText =
    'position:fixed;z-index:5260;min-width:168px;padding:4px;display:flex;flex-direction:column;gap:2px;font-size:11.5px;box-shadow:0 12px 28px -8px rgba(0,0,0,0.28);';

  const makeItem = (iconSvg, label, mode) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.setAttribute('data-agyplus-role', `launch-isolated-${mode}`);
    item.className =
      'w-full flex items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-foreground hover:bg-secondary cursor-pointer border-none bg-transparent outline-none transition-colors';
    item.style.cssText = 'font-size:11.5px;line-height:16px;';
    item.innerHTML = `${iconSvg}<span>${esc(label)}</span>`;
    item.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      ctx.launchIsolatedAccount(acc.id, mode);
    });
    return item;
  };

  menu.appendChild(makeItem(ACC_ICON_TERMINAL_SVG, aT('CLI 隔离终端', 'Isolated CLI Terminal'), 'cli'));
  menu.appendChild(makeItem(ACC_ICON_WINDOW_SVG, aT('桌面隔离实例', 'Isolated Desktop Window'), 'desktop'));

  document.body.appendChild(menu);
  const rect = anchorBtn.getBoundingClientRect();
  const mRect = menu.getBoundingClientRect();
  const vw = window.innerWidth || 1024;
  const vh = window.innerHeight || 768;
  const left = Math.max(8, Math.min(vw - mRect.width - 8, rect.right - mRect.width));
  const top =
    rect.bottom + mRect.height + 8 <= vh
      ? rect.bottom + 4
      : Math.max(8, rect.top - mRect.height - 4);
  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(top)}px`;

  isolatedLaunchMenuCloser = (ev) => {
    if (ev.type === 'keydown') {
      if (ev.key === 'Escape') {
        closeIsolatedLaunchMenu();
      }
      return;
    }
    if (!menu.contains(ev.target) && !anchorBtn.contains(ev.target)) {
      closeIsolatedLaunchMenu();
    }
  };
  document.addEventListener('mousedown', isolatedLaunchMenuCloser, true);
  window.addEventListener('keydown', isolatedLaunchMenuCloser, true);
}

ctx.getBestQuotaSwitchRecommendation = function getBestQuotaSwitchRecommendation(
  groupId = 'gemini',
  { allowUnprobedFallback = false } = {}
) {
  if (ctx.hostMode === 'web' || !ctx.state || !ctx.state.bridgePort) return null;
  if (typeof ctx.isPersonalApiKeyActive === 'function' && ctx.isPersonalApiKeyActive()) return null;
  if (!vaultState.loaded && !vaultState.loading && typeof ctx.fetchVaultAccounts === 'function') {
    const now = Date.now();
    if (!vaultState.lastAutoFetchAt || now - vaultState.lastAutoFetchAt > 5000) {
      vaultState.lastAutoFetchAt = now;
      ctx.fetchVaultAccounts(false).catch(() => {});
    }
    return null;
  }
  const list = Array.isArray(vaultState.accounts) ? vaultState.accounts : [];
  if (list.length < 2) return null;

  const activeInfo = typeof resolveActiveAccountContext === 'function' ? resolveActiveAccountContext() : {};
  const activeEmail = String(activeInfo.activeEmail || activeInfo.email || '').trim().toLowerCase();

  const candidates = [];
  const unprobedCandidates = [];
  for (const acc of list) {
    if (
      !acc ||
      acc.disabled ||
      acc.activeInDesktop ||
      acc.isActiveDesktop ||
      isAccountTosRestricted(acc) ||
      isAccountSecurityPolicyViolated(acc)
    ) {
      continue;
    }
    const accEmail = String(acc.email || '').trim().toLowerCase();
    if (activeEmail && accEmail === activeEmail) continue;
    const q = acc.quota;
    if (
      q &&
      ['tos_disabled', 'validation_blocked', 'forbidden', 'expired', 'security_policy_violated'].includes(
        q.status
      )
    ) {
      continue;
    }

    const poolPct = computeAccountPoolEffectivePct(acc, groupId === 'gemini' ? 'gemini' : 'claude');

    if (poolPct === null || Number.isNaN(poolPct)) {
      unprobedCandidates.push({
        account: acc,
        displayName: getDistinctAccountDisplayName(acc),
        email: acc.email || '',
        poolPct: null,
        isRecommended: acc.id === vaultState.recommendedAccountId,
        groupId
      });
      continue;
    }
    if (poolPct < 25) continue;

    candidates.push({
      account: acc,
      displayName: getDistinctAccountDisplayName(acc),
      email: acc.email || '',
      poolPct: Math.round(poolPct),
      isRecommended: acc.id === vaultState.recommendedAccountId,
      groupId
    });
  }

  if (candidates.length === 0) {
    if (unprobedCandidates.length > 0) {
      if (
        !vaultState.autoQuotaProbedOnce &&
        !vaultState.refreshingAll &&
        typeof ctx.refreshAllVaultQuotas === 'function'
      ) {
        vaultState.autoQuotaProbedOnce = true;
        ctx.refreshAllVaultQuotas().catch(() => {});
      }
      if (allowUnprobedFallback) {
        unprobedCandidates.sort((a, b) => (b.isRecommended ? 1 : 0) - (a.isRecommended ? 1 : 0));
        return unprobedCandidates[0];
      }
    }
    return null;
  }
  candidates.sort((a, b) => {
    if (b.poolPct !== a.poolPct) return b.poolPct - a.poolPct;
    return (b.isRecommended ? 1 : 0) - (a.isRecommended ? 1 : 0);
  });
  return candidates[0];
};

ctx.syncLiveQuotaToVault = function syncLiveQuotaToVault(liveData) {
  if (ctx.hostMode === 'web' || !ctx.state.bridgePort) return;
  const emailLower = String(liveData?.accountEmail || '').trim().toLowerCase();
  if (!emailLower || !Array.isArray(liveData?.groups) || liveData.groups.length === 0) return;
  const sig = liveData.groups
    .map(
      (g) =>
        `${g.id}:${(g.buckets || [])
          .map((b) => `${b.isFiveHour ? '5' : 'w'}=${b.pct}@${b.resetMs || 0}`)
          .join(',')}`
    )
    .join('|');
  const prev = vaultState._lastLiveSyncByEmail || (vaultState._lastLiveSyncByEmail = {});
  const now = Date.now();
  const prevEntry = prev[emailLower];
  if (prevEntry && prevEntry.sig === sig && now - prevEntry.at < 8000) return;
  if (prevEntry && now - prevEntry.at < 8000 && prevEntry.sig === sig) return;
  prev[emailLower] = { sig, at: now };

  const acc = (vaultState.accounts || []).find(
    (a) => String(a.email || '').trim().toLowerCase() === emailLower
  );
  if (acc) {
    const merged = convertLiveGroupsToQuotaShape(liveData, acc.quota, emailLower);
    if (merged) {
      acc.quota = { ...(acc.quota || {}), ...merged, updatedAt: liveData.updatedAt || now };
    }
  }

  callAccountApi(
    '/api/accounts/sync-live',
    'POST',
    {
      activeEmail: emailLower,
      liveQuota: {
        accountEmail: emailLower,
        updatedAt: liveData.updatedAt || now,
        groups: liveData.groups
      }
    },
    15000
  )
    .then((res) => {
      if (res && Array.isArray(res.accounts)) {
        applyVaultPayload(res);
      }
    })
    .catch(() => {});
};

function isAccountPanelOrPopoverOpen() {
  if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return false;
  return Boolean(
    document.querySelector('[data-agyplus-role="accounts-tab-root"], [data-agyplus-ext="account-popover"]')
  );
}

function findAccountsDueWeeklyCatchup(accounts = vaultState.accounts, nowMs = Date.now()) {
  const list = Array.isArray(accounts) ? accounts : [];
  const backendDueMap = new Map();
  if (Array.isArray(vaultState.weeklyCatchupDue)) {
    for (const entry of vaultState.weeklyCatchupDue) {
      const id = String(entry?.accountId || entry?.id || '').trim();
      if (id) backendDueMap.set(id, Number(entry.latestResetMs || entry.earliestResetMs || nowMs) || nowMs);
    }
  }
  const due = [];
  for (const acc of list) {
    if (
      !acc ||
      !acc.id ||
      acc.disabled ||
      isAccountTosRestricted(acc) ||
      isAccountSecurityPolicyViolated(acc)
    ) {
      continue;
    }
    const q = acc.quota;
    if (!q || typeof q !== 'object') continue;
    const updatedAt = Number(q.updatedAt) || 0;
    const gReset = Number(q.geminiWeekResetMs) || 0;
    const cReset = Number(q.claudeWeekResetMs) || 0;
    const gDue = gReset > 0 && gReset <= nowMs && updatedAt < gReset;
    const cDue = cReset > 0 && cReset <= nowMs && updatedAt < cReset;
    const backendDueReset = backendDueMap.get(acc.id) || 0;
    if (gDue || cDue || backendDueReset > 0 || acc.dueWeeklyCatchup === true) {
      due.push({
        account: acc,
        resetMark: Math.max(gDue ? gReset : 0, cDue ? cReset : 0, backendDueReset, updatedAt)
      });
    }
  }
  return due;
}

function stopWeeklyCatchupWatcher() {
  if (window.__AGYPLUS_WEEKLY_CATCHUP_TIMER__) {
    clearInterval(window.__AGYPLUS_WEEKLY_CATCHUP_TIMER__);
    delete window.__AGYPLUS_WEEKLY_CATCHUP_TIMER__;
  }
}

function maybeTriggerWeeklyResetCatchup() {
  if (ctx.hostMode === 'web' || !ctx.state || !ctx.state.bridgePort || ctx.state.nativePreviewMode) {
    stopWeeklyCatchupWatcher();
    return;
  }
  if (!isAccountPanelOrPopoverOpen()) {
    stopWeeklyCatchupWatcher();
    return;
  }
  if (vaultState.refreshingAll || vaultState.refreshingId) return;
  const now = Date.now();
  if (now - (Number(vaultState._weeklyCatchupTriggeredAt) || 0) < 60 * 1000) return;
  const due = findAccountsDueWeeklyCatchup(vaultState.accounts, now);
  if (due.length === 0) return;

  const seenMap = vaultState._weeklyCatchupByAcc || (vaultState._weeklyCatchupByAcc = {});
  const actionable = due.filter((item) => {
    const key = `${item.account.id}:${item.resetMark}`;
    return !seenMap[key];
  });
  if (actionable.length === 0) return;

  vaultState._weeklyCatchupTriggeredAt = now;
  for (const item of actionable) {
    seenMap[`${item.account.id}:${item.resetMark}`] = now;
  }
  const targetId = actionable.length === 1 ? actionable[0].account.id : '';
  ctx.refreshAllVaultQuotas(targetId).catch(() => {});
}

function ensureWeeklyCatchupWatcher() {
  if (ctx.hostMode === 'web' || !ctx.state || !ctx.state.bridgePort || ctx.state.nativePreviewMode) {
    return;
  }
  maybeTriggerWeeklyResetCatchup();
  if (window.__AGYPLUS_WEEKLY_CATCHUP_TIMER__) return;
  window.__AGYPLUS_WEEKLY_CATCHUP_TIMER__ = setInterval(() => {
    if (!isAccountPanelOrPopoverOpen()) {
      stopWeeklyCatchupWatcher();
      return;
    }
    maybeTriggerWeeklyResetCatchup();
  }, 30000);
}

function maybeTriggerOnOpenStaleQuotaRefresh() {
  if (ctx.hostMode === 'web' || !ctx.state.bridgePort) return;
  maybeTriggerWeeklyResetCatchup();
  if (vaultState.refreshingAll) return;
  const now = Date.now();
  if (now - (Number(vaultState.lastStaleAutoRefreshAt) || 0) < 3 * 60 * 1000) return;
  const list = Array.isArray(vaultState.accounts) ? vaultState.accounts : [];
  const hasStale = list.some((a) => {
    if (!a || a.disabled || isAccountTosRestricted(a) || a.activeInDesktop) return false;
    const q = applyClientQuotaRollover(a.quota, now);
    if (!q) return true;
    if (q.expiredWindowRolledOver) return true;
    return now - (Number(q.updatedAt) || 0) > 15 * 60 * 1000;
  });
  if (!hasStale) return;
  vaultState.lastStaleAutoRefreshAt = now;
  ctx.refreshAllVaultQuotas('').catch(() => {});
}

ctx.fetchVaultAccounts = async function fetchVaultAccounts(force = false) {
  if (ctx.hostMode === 'web' || !ctx.state.bridgePort) return vaultState;
  if (vaultState.loading && !force) return vaultState;
  vaultState.loading = true;
  let fetchErrMsg = '';
  try {
    const hint = getHostLiveEmailHint();
    const qs = hint ? `?activeEmail=${encodeURIComponent(hint)}` : '';
    const data = await callAccountApi(`/api/accounts${qs}`, 'GET', null, 10000);
    applyVaultPayload(data);
  } catch (err) {
    fetchErrMsg = (err && err.message) || String(err);
    vaultState.bridgeError = fetchErrMsg;
  } finally {
    vaultState.loading = false;
  }
  notifyAccountViewsUpdated();
  return vaultState;
};

ctx.refreshAllVaultQuotas = async function refreshAllVaultQuotas(accountId = '') {
  if (ctx.hostMode === 'web' || !ctx.state.bridgePort) return;
  const staleRefresh =
    vaultState.refreshingStartedAt && Date.now() - vaultState.refreshingStartedAt > 45000;
  if (staleRefresh) {
    vaultState.refreshingAll = false;
    vaultState.refreshingId = '';
    vaultState.refreshingStartedAt = 0;
  }
  if (accountId) {
    if (vaultState.refreshingId === accountId) return;
    vaultState.refreshingId = accountId;
  } else {
    if (vaultState.refreshingAll) return;
    vaultState.refreshingAll = true;
  }
  vaultState.refreshingStartedAt = Date.now();
  notifyAccountViewsUpdated();
  try {
    const data = await callAccountApi(
      '/api/accounts/refresh-quota',
      'POST',
      { accountId, activeEmail: getHostLiveEmailHint() },
      45000
    );
    applyVaultPayload(data);
  } catch (err) {
    setBanner('err', err.message || String(err));
  } finally {
    if (accountId) vaultState.refreshingId = '';
    else vaultState.refreshingAll = false;
    vaultState.refreshingStartedAt = 0;
    notifyAccountViewsUpdated();
  }
};

function getActiveRunningConversations() {
  if (typeof ctx.collectSidebarMonitorData !== 'function') return [];
  try {
    const { runningList = [], bgTaskList = [], pendingList = [] } = ctx.collectSidebarMonitorData() || {};
    return [...runningList, ...bgTaskList, ...pendingList];
  } catch {
    return [];
  }
}

function stopPendingSwitchWatcher() {
  if (window.__AGYPLUS_PENDING_SWITCH_TIMER__) {
    clearInterval(window.__AGYPLUS_PENDING_SWITCH_TIMER__);
    delete window.__AGYPLUS_PENDING_SWITCH_TIMER__;
  }
}

ctx.cancelPendingAccountSwitch = function cancelPendingAccountSwitch() {
  stopPendingSwitchWatcher();
  vaultState.pendingSwitch = null;
  notifyAccountViewsUpdated();
};

function startPendingSwitchWatcher() {
  stopPendingSwitchWatcher();
  const initial = vaultState.pendingSwitch;
  if (!initial || !initial.accountId) return;
  const watchedId = initial.accountId;
  const watchedTarget = initial.target || 'both';
  let idleStreaks = 0;
  window.__AGYPLUS_PENDING_SWITCH_TIMER__ = setInterval(() => {
    const cur = vaultState.pendingSwitch;
    if (!cur || cur.accountId !== watchedId) {
      stopPendingSwitchWatcher();
      return;
    }
    const active = getActiveRunningConversations();
    if (active.length === 0) {
      idleStreaks += 1;
      if (idleStreaks >= 2) {
        stopPendingSwitchWatcher();
        vaultState.pendingSwitch = null;
        ctx.triggerSeamlessAccountSwitch(watchedId, cur.target || watchedTarget, {
          skipRunningCheck: true,
          closeCliProcesses: Boolean(cur.closeCliProcesses)
        });
      }
    } else {
      idleStreaks = 0;
    }
  }, 1200);
}

function schedulePendingAccountSwitch(accountId, target, extraOpts = {}) {
  stopPendingSwitchWatcher();
  const acc = (vaultState.accounts || []).find((a) => a.id === accountId) || null;
  const displayName = acc ? getDistinctAccountDisplayName(acc) : accountId;
  const closeCliProcesses = Boolean(extraOpts.closeCliProcesses);
  vaultState.pendingSwitch = {
    accountId,
    target,
    displayName,
    email: acc?.email || '',
    closeCliProcesses,
    createdAt: Date.now()
  };
  setBanner(
    'warn',
    aT(
      `已预约：当前运行任务完成后自动无感切换至 ${displayName}`,
      `Queued: will auto-switch to ${displayName} once active tasks finish`
    ),
    12000
  );
  startPendingSwitchWatcher();
}

function watchTasksAfterHotSwitch(snapshotItems, restartedServer) {
  if (!Array.isArray(snapshotItems) || snapshotItems.length === 0) return;
  if (restartedServer && typeof ctx.recordInterruptedTasks === 'function') {
    ctx.recordInterruptedTasks(snapshotItems, 'switch');
    return;
  }
  let checks = 0;
  const recordedCids = new Set();
  const watchTimer = setInterval(() => {
    checks += 1;
    try {
      const { store } = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : {};
      const st = store && typeof store.getState === 'function' ? store.getState() : null;
      const summaries = (st && st.trajectorySummaries && st.trajectorySummaries.summaries) || {};
      const activeNow = new Set(getActiveRunningConversations().map((it) => it.cid));
      const interrupted = [];
      for (const item of snapshotItems) {
        if (!item || !item.cid || recordedCids.has(item.cid) || activeNow.has(item.cid)) continue;
        const sum = summaries[item.cid];
        const hasErrStep = Boolean(sum && (sum.killed || sum.status === 5 || sum.hasError));
        if (hasErrStep || checks <= 2) {
          recordedCids.add(item.cid);
          interrupted.push(item);
        }
      }
      if (interrupted.length > 0 && typeof ctx.recordInterruptedTasks === 'function') {
        ctx.recordInterruptedTasks(interrupted, 'switch');
      }
    } catch {}
    if (checks >= 8) {
      clearInterval(watchTimer);
    }
  }, 1500);
}

let switchGuardEscHandler = null;

function closeSwitchGuardModal() {
  if (switchGuardEscHandler && typeof window.removeEventListener === 'function') {
    window.removeEventListener('keydown', switchGuardEscHandler, true);
    switchGuardEscHandler = null;
  }
  document
    .querySelectorAll('[data-agyplus-ext="switch-guard-modal"]')
    .forEach((el) => el.remove());
}
ctx.closeSwitchGuardModal = closeSwitchGuardModal;

// Guard modal handles active conversations, background agy CLI processes sharing the OS keyring, or both.
function openRunningTasksSwitchGuardModal(accountId, target, activeTasks = [], cliProcesses = []) {
  closeSwitchGuardModal();
  if (typeof ctx.closeAccountPopover === 'function') {
    ctx.closeAccountPopover();
  }
  const tasks = Array.isArray(activeTasks) ? activeTasks : [];
  const clis = Array.isArray(cliProcesses) ? cliProcesses : [];
  const hasTasks = tasks.length > 0;
  const hasCli = clis.length > 0;
  const cliOnly = !hasTasks && hasCli;
  const cliPids = clis.map((p) => p.pid).filter(Boolean);
  const acc = (vaultState.accounts || []).find((a) => a.id === accountId) || null;
  const accLabel = acc ? getDistinctAccountDisplayName(acc) : '';

  const backdrop = document.createElement('div');
  backdrop.setAttribute('data-agyplus-ext', 'switch-guard-modal');
  backdrop.setAttribute('data-agyplus-ignore', '1');
  backdrop.setAttribute('translate', 'no');
  backdrop.className = 'bg-black/30 select-none';
  backdrop.style.cssText =
    'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:16px;-webkit-app-region:no-drag;pointer-events:auto;';

  const dialog = document.createElement('div');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('data-browser-occluder', 'true');
  dialog.className = 'bg-background text-foreground border border-border shadow-2xl';
  dialog.style.cssText =
    'width:432px;max-width:100%;background-color:var(--background);color:var(--foreground);border:1px solid var(--border);border-radius:14px;box-shadow:0 18px 44px -10px rgba(0,0,0,0.28);padding:16px;display:flex;flex-direction:column;gap:12px;';

  const titleText = cliOnly
    ? aT(
        `检测到 ${clis.length} 个后台 agy CLI 进程`,
        `${clis.length} Background agy CLI Process(es)`
      )
    : hasTasks && hasCli
    ? aT(
        `${tasks.length} 个运行任务 · ${clis.length} 个后台 CLI`,
        `${tasks.length} Running Task(s) · ${clis.length} CLI(s)`
      )
    : aT(
        `当前有 ${tasks.length} 个任务正在运行`,
        `${tasks.length} Task(s) Currently Running`
      );

  const titleRow = document.createElement('div');
  titleRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;';
  const titleLeft = document.createElement('div');
  titleLeft.style.cssText = 'display:flex;align-items:center;gap:7px;min-width:0;';
  const warnDot = document.createElement('span');
  warnDot.style.cssText = `width:8px;height:8px;border-radius:9999px;background:${ACC_TONE.warnFg};flex-shrink:0;`;
  const titleSpan = document.createElement('span');
  titleSpan.style.cssText =
    'font-size:14px;font-weight:600;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
  titleSpan.textContent = titleText;
  titleLeft.appendChild(warnDot);
  titleLeft.appendChild(titleSpan);
  if (hasCli) {
    const cliInfoNode = createInfoIconNode(
      aT(
        '后台 agy CLI 与桌面端共用系统凭据，约每小时自动续期时会将账号刷回旧号；结束 CLI 仅退出 agy 进程，不会关闭终端窗口',
        'Background agy CLI shares the OS keyring and overwrites the active account on hourly token refresh; closing exits agy only without closing your terminal'
      )
    );
    if (cliInfoNode) titleLeft.appendChild(cliInfoNode);
  }
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', aT('关闭', 'Close'));
  closeBtn.style.cssText =
    'width:24px;height:24px;border-radius:6px;border:none;background:transparent;color:var(--muted-foreground);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;';
  closeBtn.innerHTML = ACC_ICON_CLOSE_SVG;
  closeBtn.addEventListener('click', closeSwitchGuardModal);
  titleRow.appendChild(titleLeft);
  titleRow.appendChild(closeBtn);
  dialog.appendChild(titleRow);

  const listBox = document.createElement('div');
  listBox.style.cssText =
    'max-height:184px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;padding:6px;border-radius:9px;border:1px solid var(--border);background:rgba(148,163,184,0.04);';
  for (const it of tasks) {
    const itemEl = document.createElement('div');
    itemEl.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 7px;border-radius:6px;background:var(--background);';
    itemEl.innerHTML = `<div style="min-width:0;flex:1;display:flex;flex-direction:column;gap:1px;">
      <span style="font-size:12px;font-weight:500;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(
        it.title
      )}</span>
      <span style="font-size:10.5px;color:var(--muted-foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(
        it.projectName || ''
      )}</span>
    </div>
    <span style="font-size:10.5px;padding:1px 6px;border-radius:4px;background:var(--secondary);color:var(--muted-foreground);flex-shrink:0;">${esc(
      it.statusLabel || ''
    )}</span>`;
    listBox.appendChild(itemEl);
  }
  for (const cp of clis) {
    const uptime = formatCompactUptime(cp.uptimeMs);
    const subText = [cp.hostName, cp.cwd].filter(Boolean).join(' · ') || `PID ${cp.pid}`;
    const badgeText = `CLI · PID ${cp.pid}${uptime ? ` · ${uptime}` : ''}`;
    const itemEl = document.createElement('div');
    itemEl.setAttribute('data-agyplus-role', 'cli-conflict-item');
    itemEl.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 7px;border-radius:6px;background:var(--background);';
    itemEl.innerHTML = `<div style="min-width:0;flex:1;display:flex;flex-direction:column;gap:1px;">
      <code style="font-size:11.5px;font-weight:600;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(
        cp.command || 'agy'
      )}</code>
      <span style="font-size:10.5px;color:var(--muted-foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(
        subText
      )}</span>
    </div>
    <span style="font-size:10px;font-variant-numeric:tabular-nums;padding:1px 6px;border-radius:4px;background:${ACC_TONE.warnBg};color:${ACC_TONE.warnFg};flex-shrink:0;">${esc(
      badgeText
    )}</span>`;
    listBox.appendChild(itemEl);
  }
  dialog.appendChild(listBox);

  let syncCloseCliCheckbox = null;
  if (hasTasks && hasCli) {
    const chkLabel = document.createElement('label');
    chkLabel.style.cssText =
      'display:inline-flex;align-items:center;gap:6px;font-size:11.5px;color:var(--muted-foreground);cursor:pointer;padding:0 2px;';
    syncCloseCliCheckbox = document.createElement('input');
    syncCloseCliCheckbox.type = 'checkbox';
    syncCloseCliCheckbox.checked = true;
    syncCloseCliCheckbox.style.cssText =
      'width:13px;height:13px;accent-color:var(--primary, #2563eb);cursor:pointer;';
    const chkSpan = document.createElement('span');
    chkSpan.textContent = aT(
      '切换时同步结束后台 agy CLI',
      'Also close background agy CLI on switch'
    );
    chkLabel.appendChild(syncCloseCliCheckbox);
    chkLabel.appendChild(chkSpan);
    dialog.appendChild(chkLabel);
  }

  const footer = document.createElement('div');
  footer.style.cssText =
    'display:flex;align-items:center;justify-content:flex-end;gap:7px;margin-top:2px;';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.style.cssText =
    'height:30px;padding:0 11px;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--muted-foreground);font-size:12px;cursor:pointer;';
  cancelBtn.textContent = aT('取消', 'Cancel');
  cancelBtn.addEventListener('click', closeSwitchGuardModal);
  footer.appendChild(cancelBtn);

  if (cliOnly) {
    const keepCliBtn = document.createElement('button');
    keepCliBtn.type = 'button';
    bindAccTooltip(
      keepCliBtn,
      aT(
        '暂不结束 CLI，后续 Token 续期可能刷回旧号',
        'Keep CLI running; hourly refresh may revert account'
      )
    );
    keepCliBtn.style.cssText =
      'height:30px;padding:0 12px;border-radius:8px;border:1px solid var(--border);background:var(--secondary);color:var(--foreground);font-size:12px;font-weight:500;cursor:pointer;';
    keepCliBtn.textContent = aT('保留 CLI 切换', 'Keep CLI');
    keepCliBtn.addEventListener('click', () => {
      closeSwitchGuardModal();
      ctx.triggerSeamlessAccountSwitch(accountId, target, {
        skipRunningCheck: true,
        closeCliProcesses: false
      });
    });

    const closeAndSwitchBtn = document.createElement('button');
    closeAndSwitchBtn.type = 'button';
    closeAndSwitchBtn.setAttribute('data-agyplus-role', 'close-cli-and-switch-btn');
    bindAccTooltip(
      closeAndSwitchBtn,
      aT(
        '结束后台 agy 进程并无感切号，保留终端窗口',
        'Exit agy process and switch cleanly without closing terminal'
      )
    );
    closeAndSwitchBtn.style.cssText =
      'height:30px;padding:0 13px;border-radius:8px;border:1px solid color-mix(in srgb, var(--primary, #2563eb) 55%, var(--border));background:var(--primary, #2563eb);color:var(--primary-foreground, #ffffff);font-size:12px;font-weight:600;cursor:pointer;';
    closeAndSwitchBtn.textContent = accLabel
      ? aT(`结束 CLI 并切至 ${accLabel}`, 'Close CLI & Switch')
      : aT('结束 CLI 并切换', 'Close CLI & Switch');
    closeAndSwitchBtn.addEventListener('click', () => {
      closeSwitchGuardModal();
      ctx.triggerSeamlessAccountSwitch(accountId, target, {
        skipRunningCheck: true,
        closeCliProcesses: true,
        cliPids
      });
    });

    footer.appendChild(keepCliBtn);
    footer.appendChild(closeAndSwitchBtn);
  } else {
    const shouldCloseCli = () => Boolean(syncCloseCliCheckbox && syncCloseCliCheckbox.checked);
    const nowBtn = document.createElement('button');
    nowBtn.type = 'button';
    bindAccTooltip(
      nowBtn,
      aT('不重启进程原地切号，中断自动提醒', 'Switch in-place without restarting')
    );
    nowBtn.style.cssText =
      'height:30px;padding:0 12px;border-radius:8px;border:1px solid var(--border);background:var(--secondary);color:var(--foreground);font-size:12px;font-weight:500;cursor:pointer;';
    nowBtn.textContent = aT('立即无感热切', 'Hot-Switch Now');
    nowBtn.addEventListener('click', () => {
      const closeCli = shouldCloseCli();
      closeSwitchGuardModal();
      ctx.triggerSeamlessAccountSwitch(accountId, target, {
        skipRunningCheck: true,
        snapshotTasks: tasks,
        closeCliProcesses: closeCli,
        cliPids: closeCli ? cliPids : null
      });
    });

    const waitBtn = document.createElement('button');
    waitBtn.type = 'button';
    bindAccTooltip(
      waitBtn,
      aT('当前运行任务结束后自动无感切号', 'Auto-switch once active tasks finish')
    );
    waitBtn.style.cssText =
      'height:30px;padding:0 13px;border-radius:8px;border:1px solid color-mix(in srgb, var(--primary, #2563eb) 55%, var(--border));background:var(--primary, #2563eb);color:var(--primary-foreground, #ffffff);font-size:12px;font-weight:600;cursor:pointer;';
    waitBtn.textContent = accLabel
      ? aT(`跑完后切至 ${accLabel}`, `Switch When Done`)
      : aT('跑完后自动切换', 'Switch When Done');
    waitBtn.addEventListener('click', () => {
      const closeCli = shouldCloseCli();
      closeSwitchGuardModal();
      schedulePendingAccountSwitch(accountId, target, { closeCliProcesses: closeCli });
    });

    footer.appendChild(nowBtn);
    footer.appendChild(waitBtn);
  }
  dialog.appendChild(footer);

  backdrop.appendChild(dialog);
  backdrop.addEventListener('mousedown', (e) => {
    if (e.target === backdrop) closeSwitchGuardModal();
  });

  switchGuardEscHandler = (e) => {
    if (e && e.key === 'Escape') {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
      closeSwitchGuardModal();
    }
  };
  if (typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', switchGuardEscHandler, true);
  }

  document.body.appendChild(backdrop);
}

ctx.handleHostAccountChanged = async function handleHostAccountChanged(nextEmail) {
  if (vaultState.switchingId) return;
  const emailLower = String(nextEmail || '').trim().toLowerCase();
  if (!emailLower) {
    vaultState.cliHijackAlert = null;
    vaultState.lastIntendedDesktopEmail = '';
    try {
      if (typeof ctx.invalidateAllQuotaCaches === 'function') {
        await ctx.invalidateAllQuotaCaches(false);
      }
      if (typeof ctx.fetchVaultAccounts === 'function') {
        await ctx.fetchVaultAccounts(true);
      }
    } catch {}
    notifyAccountViewsUpdated();
    return;
  }
  try {
    if (typeof ctx.invalidateAllQuotaCaches === 'function') {
      await ctx.invalidateAllQuotaCaches(true, emailLower);
    }
    if (typeof ctx.fetchVaultAccounts === 'function') {
      await ctx.fetchVaultAccounts(true);
    }
    // Zero-polling passive revert detection: if host switched away from user's intended desktop account
    // while background agy CLI processes are running, surface a 1-click recovery strip without auto-looping writes.
    const intendedEmail = String(vaultState.lastIntendedDesktopEmail || '').trim().toLowerCase();
    if (intendedEmail && emailLower !== intendedEmail) {
      const cliCount = Array.isArray(vaultState.runningCliProcesses)
        ? vaultState.runningCliProcesses.length
        : 0;
      if (cliCount > 0) {
        const intendedAcc = (vaultState.accounts || []).find(
          (a) => !a.disabled && String(a.email || '').trim().toLowerCase() === intendedEmail
        );
        if (intendedAcc) {
          vaultState.cliHijackAlert = {
            accountId: intendedAcc.id,
            displayName: getDistinctAccountDisplayName(intendedAcc),
            cliCount
          };
        }
      } else {
        vaultState.lastIntendedDesktopEmail = emailLower;
        vaultState.cliHijackAlert = null;
      }
    } else if (intendedEmail && emailLower === intendedEmail) {
      vaultState.cliHijackAlert = null;
    }
  } catch {}
  notifyAccountViewsUpdated();
};

function dispatchReduxUserStatus(store, us) {
  if (!us || !store || typeof store.dispatch !== 'function') return;
  try {
    if (typeof window.Xq === 'function' && window.Xq.type === 'userStatus/setUserStatus') {
      store.dispatch(window.Xq(us));
    } else if (typeof window.Kq === 'function' && window.Kq.type === 'userStatus/setUserStatus') {
      store.dispatch(window.Kq(us));
    } else {
      store.dispatch({ type: 'userStatus/setUserStatus', payload: us });
    }
  } catch {
    try {
      store.dispatch({ type: 'userStatus/setUserStatus', payload: us });
    } catch {}
  }
}

function resolveImmediateUserStatusUpdate(user, res, targetEmailLower) {
  if (!targetEmailLower) return null;
  const directUs = res && res.userStatus;
  if (directUs && String(directUs.email || '').trim().toLowerCase() === targetEmailLower) {
    return { full: true, userStatus: directUs };
  }
  const prof =
    res &&
    res.syncedProfile &&
    String(res.syncedProfile.email || '').trim().toLowerCase() === targetEmailLower
      ? res.syncedProfile
      : (vaultState.accounts || []).find(
          (a) => String(a.email || '').trim().toLowerCase() === targetEmailLower
        );
  if (!prof) return null;
  const base = user && typeof user === 'object' ? user : {};
  const pic = prof.picture || prof.profilePictureUrl || '';
  return {
    full: false,
    userStatus: {
      ...base,
      email: prof.email || res.switchedEmail,
      name: prof.name || prof.email || res.switchedEmail,
      ...(pic ? { profilePictureUrl: pic } : {}),
      ...(prof.tierName ? { userTier: { ...(base.userTier || {}), description: prof.tierName } } : {})
    }
  };
}

async function syncPostSwitchAuthAndUserStatus({
  targetEmailLower,
  store,
  authService,
  usedSyntheticProfile,
  isStaleSwitch
}) {
  try {
    const ls = authService?._lsClient || null;
    let fetchedUs = null;
    const liveInfo = typeof ctx.getUserAccountInfo === 'function' ? ctx.getUserAccountInfo() : {};
    const liveReduxLower = String(liveInfo.user?.email || '').trim().toLowerCase();
    if (
      targetEmailLower &&
      (liveReduxLower !== targetEmailLower || usedSyntheticProfile) &&
      ls &&
      typeof ls.getUserStatus === 'function'
    ) {
      const usResp = await ls.getUserStatus({});
      fetchedUs = usResp?.userStatus || null;
      if (
        !isStaleSwitch() &&
        fetchedUs &&
        (!targetEmailLower || String(fetchedUs.email || '').trim().toLowerCase() === targetEmailLower)
      ) {
        dispatchReduxUserStatus(store, fetchedUs);
      }
    }
    if (isStaleSwitch()) return;
    if (authService && typeof authService.checkCurrentAuthStatus === 'function') {
      await authService.checkCurrentAuthStatus();
    }
    if (isStaleSwitch()) return;
    if (authService && typeof authService.refreshUserStatus === 'function') {
      await authService.refreshUserStatus();
    }
    if (isStaleSwitch()) return;
    if (targetEmailLower && store && typeof store.getState === 'function') {
      const postInfo = typeof ctx.getUserAccountInfo === 'function' ? ctx.getUserAccountInfo() : {};
      const postReduxLower = String(postInfo.user?.email || '').trim().toLowerCase();
      if (postReduxLower !== targetEmailLower) {
        if (!fetchedUs && ls && typeof ls.getUserStatus === 'function') {
          const usResp2 = await ls.getUserStatus({});
          fetchedUs = usResp2?.userStatus || null;
        }
        if (
          !isStaleSwitch() &&
          fetchedUs &&
          String(fetchedUs.email || '').trim().toLowerCase() === targetEmailLower
        ) {
          dispatchReduxUserStatus(store, fetchedUs);
        }
      }
    }
  } catch {}
}

async function syncPostSwitchQuotaCaches(targetEmailLower) {
  const cachedNow = typeof ctx.getCachedQuotaData === 'function' ? ctx.getCachedQuotaData() : null;
  const cacheReadyForTarget = Boolean(
    cachedNow &&
      Array.isArray(cachedNow.groups) &&
      cachedNow.groups.length > 0 &&
      (!targetEmailLower || cachedNow.accountEmail === targetEmailLower)
  );
  if (!cacheReadyForTarget && typeof ctx.invalidateAllQuotaCaches === 'function') {
    await ctx.invalidateAllQuotaCaches(true, targetEmailLower);
  } else {
    if (typeof ctx.refreshOfficialModelSelectorQuota === 'function') {
      ctx.refreshOfficialModelSelectorQuota(true).catch(() => {});
    }
    ctx.syncAllComposerQuotaPills?.();
    ctx.syncOpenQuotaPopover?.();
  }
}

ctx.triggerSeamlessAccountSwitch = async function triggerSeamlessAccountSwitch(
  accountId,
  scopeOverride,
  opts = {}
) {
  if (!accountId) return;
  if (vaultState.switchingId) {
    const ageMs = Date.now() - (Number(vaultState.switchingStartedAt) || 0);
    if (vaultState.switchingStartedAt && ageMs <= 42000) return;
    vaultState.switchingId = '';
    vaultState.switchingStartedAt = 0;
  }
  const target = scopeOverride || vaultState.switchScope || 'both';
  let activeTasks = [];

  if (target !== 'cli' && !opts.skipRunningCheck) {
    activeTasks = getActiveRunningConversations();
    if (activeTasks.length > 0) {
      let cliProcesses = Array.isArray(vaultState.runningCliProcesses)
        ? vaultState.runningCliProcesses
        : [];
      try {
        const cliRes = await callAccountApi('/api/accounts/cli-processes', 'GET');
        if (cliRes && Array.isArray(cliRes.processes)) {
          cliProcesses = cliRes.processes;
          vaultState.runningCliProcesses = cliProcesses;
        }
      } catch {}
      openRunningTasksSwitchGuardModal(accountId, target, activeTasks, cliProcesses);
      return;
    }
  }

  if (vaultState.pendingSwitch) {
    stopPendingSwitchWatcher();
    vaultState.pendingSwitch = null;
  }

  // Snapshot outgoing account's latest live quota before clearing cache
  let outgoingQuota = null;
  if (target !== 'cli' && typeof ctx.getCachedQuotaData === 'function') {
    const curLive = ctx.getCachedQuotaData();
    if (curLive && Array.isArray(curLive.groups) && curLive.groups.length > 0) {
      const { activeEmail, activeVaultAcc } = resolveActiveAccountContext();
      const outEmail = String(curLive.accountEmail || activeEmail || '')
        .trim()
        .toLowerCase();
      if (outEmail) {
        outgoingQuota = {
          accountEmail: outEmail,
          updatedAt: curLive.updatedAt || Date.now(),
          groups: curLive.groups
        };
        if (activeVaultAcc && String(activeVaultAcc.email || '').trim().toLowerCase() === outEmail) {
          const snapped = convertLiveGroupsToQuotaShape(curLive, activeVaultAcc.quota, outEmail);
          if (snapped) activeVaultAcc.quota = snapped;
        }
      }
    }
  }

  const preSwitchTasks =
    target !== 'cli'
      ? opts.snapshotTasks ||
        (opts.skipRunningCheck ? getActiveRunningConversations() : activeTasks)
      : [];
  const shouldRequireCleanCli =
    target !== 'cli' && !opts.skipRunningCheck && !opts.closeCliProcesses && activeTasks.length === 0;
  vaultState.banner = null;
  clearAccountSwitchToast();
  vaultState.switchingId = accountId;
  vaultState.switchingStartedAt = Date.now();
  notifyAccountViewsUpdated();

  try {
    const res = await callAccountApi('/api/accounts/switch', 'POST', {
      accountId,
      target,
      outgoingQuota,
      closeCliProcesses: Boolean(opts.closeCliProcesses),
      requireCleanCli: shouldRequireCleanCli,
      cliPids: Array.isArray(opts.cliPids) ? opts.cliPids : null
    });
    if (
      res &&
      res.requiresCliConfirmation &&
      Array.isArray(res.processes) &&
      res.processes.length > 0
    ) {
      vaultState.runningCliProcesses = res.processes;
      vaultState.switchingId = '';
      vaultState.switchingStartedAt = 0;
      openRunningTasksSwitchGuardModal(accountId, target, [], res.processes);
      return;
    }
    applyVaultPayload(res);

    if (target !== 'cli') {
      const targetEmailLower = String(res.switchedEmail || '').trim().toLowerCase();
      if (targetEmailLower) {
        vaultState.lastIntendedDesktopEmail = targetEmailLower;
        vaultState.cliHijackAlert = null;
      }
      if (targetEmailLower && typeof ctx.syncHostOnboardingConsent === 'function') {
        ctx.syncHostOnboardingConsent(res.switchedEmail);
      }
      let hostInfo = {};
      let usedSyntheticProfile = false;
      try {
        hostInfo = typeof ctx.getUserAccountInfo === 'function' ? ctx.getUserAccountInfo() : {};
        const { user, store } = hostInfo || {};
        const curReduxLower = String(user?.email || '').trim().toLowerCase();
        if (targetEmailLower && curReduxLower !== targetEmailLower) {
          const patch = resolveImmediateUserStatusUpdate(user, res, targetEmailLower);
          if (patch) {
            usedSyntheticProfile = !patch.full;
            dispatchReduxUserStatus(store, patch.userStatus);
          }
        }
      } catch {}

      if (typeof ctx.syncAccountTriggerPill === 'function') {
        ctx.syncAccountTriggerPill();
      } else if (typeof ctx.refreshEntryButton === 'function') {
        ctx.refreshEntryButton();
      }
      if (preSwitchTasks.length > 0) {
        watchTasksAfterHotSwitch(preSwitchTasks, Boolean(res.restartedLanguageServer));
      }

      const { store, authService } = hostInfo || {};
      (async () => {
        await Promise.resolve();
        const isStaleSwitch = () =>
          Boolean(
            vaultState.switchingId ||
              (targetEmailLower &&
                vaultState.lastIntendedDesktopEmail &&
                vaultState.lastIntendedDesktopEmail !== targetEmailLower)
          );
        if (isStaleSwitch()) return;
        await syncPostSwitchAuthAndUserStatus({
          targetEmailLower,
          store,
          authService,
          usedSyntheticProfile,
          isStaleSwitch
        });
        if (isStaleSwitch()) return;
        await syncPostSwitchQuotaCaches(targetEmailLower);
        if (typeof ctx.syncAccountTriggerPill === 'function') {
          ctx.syncAccountTriggerPill();
        } else if (typeof ctx.refreshEntryButton === 'function') {
          ctx.refreshEntryButton();
        }
        notifyAccountViewsUpdated();
      })().catch(() => {});
    }

    const labelTarget =
      target === 'cli'
        ? aT('CLI 凭证已切换至 ', 'CLI switched to ')
        : target === 'desktop'
        ? aT('桌面端已原地无感切至 ', 'Desktop switched in-place to ')
        : aT('已原地无感切换至 ', 'Switched in-place to ');
    const closedSuffix =
      Number(res.closedCliCount) > 0
        ? aT(`（已结束 ${res.closedCliCount} 个后台 CLI）`, ` (closed ${res.closedCliCount} CLI)`)
        : '';
    setBanner('ok', `${labelTarget}${res.switchedEmail || ''}${closedSuffix}`);
  } catch (err) {
    setBanner('err', `${aT('切换失败: ', 'Switch failed: ')}${err.message || err}`);
  } finally {
    vaultState.switchingId = '';
    vaultState.switchingStartedAt = 0;
    notifyAccountViewsUpdated();
  }
};

function stopOAuthPolling() {
  if (window.__AGYPLUS_ACCOUNT_OAUTH_TIMER__) {
    clearInterval(window.__AGYPLUS_ACCOUNT_OAUTH_TIMER__);
    delete window.__AGYPLUS_ACCOUNT_OAUTH_TIMER__;
  }
}

function cancelPendingOAuthUiSession() {
  const sid = vaultState.oauthSession?.sessionId || '';
  stopOAuthPolling();
  vaultState.oauthSession = null;
  vaultState.banner = null;
  if (sid) {
    callAccountApi('/api/accounts/oauth/cancel', 'POST', { sessionId: sid }, 5000).catch(() => {});
  }
  notifyAccountViewsUpdated();
}

async function submitManualOAuthPayload(rawVal, onCleared) {
  const val = String(rawVal || '').trim();
  if (!val) return;
  try {
    const res = await callAccountApi('/api/accounts/import', 'POST', {
      payload: val,
      sessionId: vaultState.oauthSession?.sessionId || '',
      activeEmail: getHostLiveEmailHint()
    });
    if (typeof onCleared === 'function') onCleared();
    stopOAuthPolling();
    vaultState.oauthSession = null;
    applyVaultPayload(res);
    setBanner(
      'ok',
      aT(
        `已成功添加账号 ${(res.emails && res.emails[0]) || ''}`,
        `Imported ${res.importedCount || 1} account(s)`
      ),
      8000
    );
  } catch (err) {
    setBanner('err', err.message || String(err));
  }
}

ctx.startZeroLogoutOAuth = async function startZeroLogoutOAuth({ openBrowser = true } = {}) {
  try {
    stopOAuthPolling();
    const session = await callAccountApi('/api/accounts/oauth/start', 'POST', { openBrowser });
    vaultState.oauthSession = {
      sessionId: session.sessionId,
      authUrl: session.authUrl,
      expiresAt: session.expiresAt,
      status: 'pending'
    };

    if (!openBrowser && session.authUrl) {
      const copied = await copyTextSafe(session.authUrl);
      setBanner(
        'info',
        copied
          ? aT(
              '已复制授权链接，请粘贴至无痕窗口或独立浏览器完成登录',
              'Auth link copied! Paste into an incognito/isolated browser window to sign in'
            )
          : aT('已生成授权会话，请点击复制链接前往浏览器登录', 'Auth session ready; copy link to sign in'),
        15000
      );
    } else {
      setBanner(
        'info',
        aT(
          '已在浏览器打开 Google 授权页，完成后将自动入库（不影响当前登录态）',
          'Browser opened for Google sign-in; account will be added automatically without logging out'
        ),
        15000
      );
    }
    notifyAccountViewsUpdated();

    window.__AGYPLUS_ACCOUNT_OAUTH_TIMER__ = setInterval(async () => {
      const cur = vaultState.oauthSession;
      if (!cur || !cur.sessionId) {
        stopOAuthPolling();
        return;
      }
      try {
        const hint = getHostLiveEmailHint();
        const hintQs = hint ? `&activeEmail=${encodeURIComponent(hint)}` : '';
        const st = await callAccountApi(
          `/api/accounts/oauth/status?sessionId=${encodeURIComponent(cur.sessionId)}${hintQs}`,
          'GET'
        );
        if (st.status === 'completed') {
          stopOAuthPolling();
          vaultState.oauthSession = null;
          applyVaultPayload(st);
          setBanner(
            'ok',
            aT(
              `已成功添加账号 ${st.accountEmail || ''}`,
              `Added account ${st.accountEmail || ''}`
            ),
            8000
          );
        } else if (st.status === 'expired') {
          stopOAuthPolling();
          setBanner(
            'warn',
            aT(
              '本地回调等待超时；若已完成授权，请直接粘贴回调链接或授权码',
              'Callback timed out; paste callback URL or auth code below to complete'
            ),
            20000
          );
        } else if (st.status === 'error' || st.status === 'not_found') {
          stopOAuthPolling();
          vaultState.oauthSession = null;
          if (st.status === 'error') {
            setBanner('err', `${aT('授权未完成: ', 'OAuth error: ')}${st.error || ''}`);
          } else {
            notifyAccountViewsUpdated();
          }
        }
      } catch {}
    }, 2000);
  } catch (err) {
    setBanner('err', err.message || String(err));
  }
};

async function openExternalUrlViaBridge(url) {
  const clean = String(url || '').trim();
  if (!/^https?:\/\/[^\s"'<>]+$/i.test(clean)) return;
  try {
    if (window.electronNative && typeof window.electronNative.openExternal === 'function') {
      await window.electronNative.openExternal(clean);
      return;
    }
  } catch {}
  try {
    await callAccountApi('/api/open-url', 'POST', { url: clean });
    return;
  } catch {}
  try {
    await callAccountApi('/api/web-bundle', 'POST', { action: 'open-url', url: clean });
  } catch {
    window.open(clean, '_blank', 'noopener,noreferrer');
  }
}

async function exportVaultJsonFile(includeTokens) {
  try {
    const res = await callAccountApi('/api/accounts/export', 'POST', {
      includeTokens: Boolean(includeTokens)
    });
    const jsonText = JSON.stringify(res.backup || {}, null, 2);
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const suffix = includeTokens ? 'credentials' : 'public';
    const a = document.createElement('a');
    a.href = url;
    a.download = `agy-plus-accounts-${suffix}-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setBanner(
      'ok',
      includeTokens
        ? aT('已导出含凭证加密备份 JSON（请妥善保管）', 'Exported JSON backup with tokens')
        : aT('已导出脱敏账号列表 JSON', 'Exported sanitized account list JSON')
    );
  } catch (err) {
    setBanner('err', err.message || String(err));
  }
}

function renderSingleBarRowHtml(
  windowLabel,
  pct,
  resetMs,
  compact = false,
  { dimmed = false, tipText = '', disabled = false } = {}
) {
  const hasVal = !disabled && typeof pct === 'number' && !Number.isNaN(pct);
  const clamped = hasVal ? Math.max(0, Math.min(100, pct)) : 0;
  const color = hasVal ? getPctColor(clamped) : 'var(--muted-foreground)';
  const disp = disabled ? aT('已停用', 'Disabled') : hasVal ? `${Math.round(clamped)}%` : '--';
  const resetStr = disabled ? aT('周额度生效', 'Weekly active') : formatShortReset(resetMs);
  const barH = compact ? 4 : 4.5;
  const rowAttr = tipText ? ` title="${esc(tipText)}"` : '';
  const rowDim = disabled ? 'opacity:0.46;' : dimmed ? 'opacity:0.52;' : '';
  return `<div${rowAttr} style="display:flex;flex-direction:column;gap:2.5px;${rowDim}">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:10px;line-height:13px;font-variant-numeric:tabular-nums;">
      <span style="color:var(--muted-foreground);white-space:nowrap;">${esc(windowLabel)}</span>
      <span style="display:inline-flex;align-items:center;gap:4px;white-space:nowrap;">${
        resetStr
          ? `<span style="color:var(--muted-foreground);font-size:9.5px;">${esc(resetStr)}</span>`
          : ''
      }<strong style="color:${color};font-weight:600;">${disp}</strong></span>
    </div>
    <div style="width:100%;height:${barH}px;border-radius:9999px;background:rgba(148,163,184,0.18);overflow:hidden;">
      <div style="width:${
        hasVal ? Math.max(2, clamped) : 0
      }%;height:100%;border-radius:9999px;background:${color};transition:width 220ms ease;"></div>
    </div>
  </div>`;
}

function renderPoolMetricCardHtml(
  title,
  pct5h,
  reset5hMs,
  pctWeek,
  resetWeekMs,
  _effPct,
  compact = false,
  fiveHourDisabled = false
) {
  const pad = compact ? '6px 8px' : '8px 10px';
  const gap = compact ? '5px' : '6px';
  const l5h = compact ? '5h' : aT('5小时 (5h)', '5h Window');
  const lWk = compact ? aT('周额度', 'Weekly') : aT('周额度 (7d)', 'Weekly');
  const blocked5h =
    !fiveHourDisabled &&
    typeof pctWeek === 'number' &&
    pctWeek <= 0 &&
    typeof pct5h === 'number' &&
    pct5h > 0;
  const tip5h = fiveHourDisabled
    ? aT('5小时窗口当前已停用，按周度限额计算余量', '5h window disabled; weekly limit applies')
    : blocked5h
    ? aT('受周额度 0% 限制', 'Blocked by 0% weekly limit')
    : '';
  return `<div style="padding:${pad};border-radius:8px;border:1px solid var(--border);background:rgba(148,163,184,0.04);display:flex;flex-direction:column;gap:${gap};min-width:0;">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
      <span style="font-size:11px;font-weight:600;color:var(--foreground);">${esc(title)}</span>
    </div>
    ${renderSingleBarRowHtml(lWk, pctWeek, resetWeekMs, compact)}
    ${renderSingleBarRowHtml(l5h, pct5h, reset5hMs, compact, {
      dimmed: blocked5h,
      disabled: Boolean(fiveHourDisabled),
      tipText: tip5h
    })}
  </div>`;
}

function renderFourBarOrRingQuotaHtml(quotaObj, { useRings = false, compact = false } = {}) {
  const q = applyClientQuotaRollover(quotaObj);
  if (!q) {
    return `<div style="font-size:11px;color:var(--muted-foreground);padding:2px 0;">${aT(
      '点击右上角刷新获取 Gemini / Claude 周额度与 5h 额度',
      'Click Refresh at top-right to load Weekly & 5h quotas'
    )}</div>`;
  }
  if (
    q.status === 'tos_disabled' ||
    q.status === 'location_ineligible' ||
    q.status === 'security_policy_violated' ||
    q.status === 'validation_blocked' ||
    q.status === 'expired' ||
    q.status === 'forbidden'
  ) {
    return renderCompactDualPillsHtml({ quota: q });
  }
  if (useRings) {
    return renderCompactDualPillsHtml({ quota: q });
  }
  const claudeTitle = compact ? 'Claude' : 'Claude / GPT';
  return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;width:100%;">
    ${renderPoolMetricCardHtml(
      'Gemini',
      q.gemini5hPct,
      q.gemini5hResetMs,
      q.geminiWeekPct,
      q.geminiWeekResetMs,
      q.geminiEffectivePct,
      compact,
      Boolean(q.gemini5hDisabled || q.geminiFiveHourDisabled)
    )}
    ${renderPoolMetricCardHtml(
      claudeTitle,
      q.claude5hPct,
      q.claude5hResetMs,
      q.claudeWeekPct,
      q.claudeWeekResetMs,
      q.claudeEffectivePct,
      compact,
      Boolean(q.claude5hDisabled || q.claudeFiveHourDisabled)
    )}
  </div>`;
}

function syncPopoverActiveQuotaSlot() {
  const { activeVaultAcc, activeEmail } = resolveActiveAccountContext();
  const cachedLive =
    typeof ctx.getCachedQuotaData === 'function' ? ctx.getCachedQuotaData() : null;
  const merged = convertLiveGroupsToQuotaShape(
    cachedLive,
    activeVaultAcc?.quota || null,
    activeEmail
  );
  if (
    activeVaultAcc &&
    merged &&
    cachedLive &&
    (!cachedLive.accountEmail ||
      cachedLive.accountEmail === String(activeVaultAcc.email || '').trim().toLowerCase())
  ) {
    activeVaultAcc.quota = {
      ...(activeVaultAcc.quota || {}),
      ...merged,
      updatedAt: cachedLive.updatedAt || Date.now()
    };
  }
  const slot = document.querySelector('[data-agyplus-role="account-quota-slot"]');
  if (!slot) return;
  slot.innerHTML = renderFourBarOrRingQuotaHtml(merged, { useRings: true, compact: true });
}
ctx.syncPopoverActiveQuotaSlot = syncPopoverActiveQuotaSlot;

function renderPopoverVaultSlot(slotEl) {
  if (!slotEl) return;
  const prevListWrap =
    typeof slotEl.querySelector === 'function'
      ? slotEl.querySelector('[data-agyplus-role="popover-accounts-list"]')
      : null;
  const prevScrollTop = prevListWrap ? prevListWrap.scrollTop : 0;
  slotEl.innerHTML = '';
  syncPopoverActiveQuotaSlot();

  if (vaultState.cliHijackAlert) {
    const hj = vaultState.cliHijackAlert;
    const hBar = document.createElement('div');
    hBar.setAttribute('data-agyplus-role', 'cli-hijack-alert');
    hBar.style.cssText = `padding:7px 12px;border-top:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:8px;background:${ACC_TONE.warnBg};`;

    const hLeft = document.createElement('div');
    hLeft.style.cssText = 'display:inline-flex;align-items:center;gap:5px;min-width:0;flex:1;';
    const hText = document.createElement('span');
    hText.style.cssText = `font-size:11px;color:${ACC_TONE.warnFg};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;`;
    hText.textContent = aT(
      `被 ${hj.cliCount} 个后台 CLI 刷回旧号`,
      `Reverted by ${hj.cliCount} CLI(s)`
    );
    hLeft.appendChild(hText);
    const hInfo = createInfoIconNode(
      aT(
        '后台 agy CLI 续期覆盖了系统凭据；点击右侧按钮可一键结束 CLI 并切回目标账号',
        'Background agy CLI token refresh overwrote the OS keyring; click to close CLI and switch back'
      )
    );
    if (hInfo) hLeft.appendChild(hInfo);

    const hActions = document.createElement('div');
    hActions.style.cssText = 'display:inline-flex;align-items:center;gap:5px;flex-shrink:0;';

    const fixBtn = document.createElement('button');
    fixBtn.type = 'button';
    fixBtn.style.cssText =
      'height:21px;padding:0 7px;border-radius:5px;border:1px solid color-mix(in srgb, var(--primary, #2563eb) 55%, var(--border));background:var(--primary, #2563eb);color:var(--primary-foreground, #ffffff);font-size:10.5px;font-weight:600;cursor:pointer;';
    fixBtn.textContent = aT(`结束 CLI 并切回 ${hj.displayName}`, 'Close CLI & Switch');
    fixBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      ctx.triggerSeamlessAccountSwitch(hj.accountId, 'both', {
        skipRunningCheck: true,
        closeCliProcesses: true
      });
    });

    const dismissTip = aT('忽略并保持当前账号', 'Dismiss');
    const dismissBtn = document.createElement('button');
    dismissBtn.type = 'button';
    dismissBtn.setAttribute('aria-label', dismissTip);
    bindAccTooltip(dismissBtn, dismissTip);
    dismissBtn.style.cssText =
      'width:21px;height:21px;padding:0;border-radius:5px;border:1px solid var(--border);background:transparent;color:var(--muted-foreground);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;';
    dismissBtn.innerHTML = ACC_ICON_CLOSE_SVG;
    dismissBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const { activeEmail: curEmail } = resolveActiveAccountContext();
      vaultState.cliHijackAlert = null;
      vaultState.lastIntendedDesktopEmail = String(curEmail || '').trim().toLowerCase();
      notifyAccountViewsUpdated();
    });

    hActions.appendChild(fixBtn);
    hActions.appendChild(dismissBtn);
    hBar.appendChild(hLeft);
    hBar.appendChild(hActions);
    slotEl.appendChild(hBar);
  }

  if (vaultState.pendingSwitch) {
    const ps = vaultState.pendingSwitch;
    const pBar = document.createElement('div');
    pBar.setAttribute('data-agyplus-role', 'popover-pending-switch');
    pBar.style.cssText = `padding:7px 12px;border-top:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:8px;background:${ACC_TONE.warnBg};`;

    const pLeft = document.createElement('span');
    pLeft.style.cssText = `font-size:11px;color:${ACC_TONE.warnFg};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1;`;
    pLeft.textContent = aT(
      `待任务跑完切至 ${ps.displayName}`,
      `Queued switch: ${ps.displayName}`
    );

    const pActions = document.createElement('div');
    pActions.style.cssText = 'display:inline-flex;align-items:center;gap:5px;flex-shrink:0;';

    const nowBtn = document.createElement('button');
    nowBtn.type = 'button';
    nowBtn.style.cssText = `height:21px;padding:0 7px;border-radius:5px;border:1px solid ${ACC_TONE.warnBorderColor};background:${ACC_TONE.warnBg};color:${ACC_TONE.warnFg};font-size:10.5px;font-weight:500;cursor:pointer;`;
    nowBtn.textContent = aT('立即热切', 'Now');
    nowBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      ctx.triggerSeamlessAccountSwitch(ps.accountId, ps.target, {
        skipRunningCheck: true,
        closeCliProcesses: Boolean(ps.closeCliProcesses)
      });
    });

    const cBtn = document.createElement('button');
    cBtn.type = 'button';
    cBtn.style.cssText =
      'height:21px;padding:0 6px;border-radius:5px;border:1px solid var(--border);background:transparent;color:var(--muted-foreground);font-size:10.5px;cursor:pointer;';
    cBtn.textContent = aT('取消', 'Cancel');
    cBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      ctx.cancelPendingAccountSwitch();
    });

    pActions.appendChild(nowBtn);
    pActions.appendChild(cBtn);
    pBar.appendChild(pLeft);
    pBar.appendChild(pActions);
    slotEl.appendChild(pBar);
  }

  const accounts = vaultState.accounts || [];
  const { activeVaultAcc: curActiveAcc, isSignedIn: hostSignedIn } = resolveActiveAccountContext();
  const activeDesktopId = curActiveAcc?.id || '';
  const dualRec = resolveDualPoolRecommendations(accounts);

  if (accounts.length >= 2 && (dualRec.gemini || dualRec.claude)) {
    const recBar = document.createElement('div');
    recBar.setAttribute('data-agyplus-role', 'popover-smart-recommend');
    recBar.style.cssText =
      'padding:7px 12px;border-top:1px solid var(--border);display:flex;flex-direction:column;gap:5px;background:color-mix(in srgb, #10b981 5%, transparent);';

    const buildPopoverPoolRecRow = (poolLabel, recItem) => {
      if (!recItem || !recItem.account) return null;
      const acc = recItem.account;
      const isCurBest = Boolean(
        hostSignedIn && (activeDesktopId ? acc.id === activeDesktopId : acc.activeInDesktop)
      );
      const row = document.createElement('div');
      row.setAttribute('data-agyplus-pool-rec', poolLabel.toLowerCase());
      row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;';

      const left = document.createElement('div');
      left.style.cssText = 'display:flex;align-items:center;gap:5px;min-width:0;flex:1;';
      const pctBadge =
        typeof recItem.poolPct === 'number'
          ? `<span style="font-size:10px;font-weight:600;color:${getPctColor(
              recItem.poolPct
            )};font-variant-numeric:tabular-nums;flex-shrink:0;">${recItem.poolPct}%</span>`
          : '';
      left.innerHTML = `<span style="font-size:10px;padding:1px 5px;border-radius:4px;background:var(--secondary);color:var(--muted-foreground);font-weight:600;flex-shrink:0;">${esc(
        poolLabel
      )}</span><span style="font-size:11.5px;font-weight:600;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(
        getDistinctAccountDisplayName(acc)
      )}</span>${renderTierBadgeHtml(acc.tier, acc.tierName)}${pctBadge}`;

      const right = document.createElement('div');
      right.style.cssText = 'display:flex;align-items:center;flex-shrink:0;';
      if (isCurBest) {
        const okBadge = document.createElement('span');
        okBadge.style.cssText = `font-size:10px;padding:1px 6px;border-radius:5px;background:${ACC_TONE.successBg};color:${ACC_TONE.successFg};font-weight:600;`;
        okBadge.textContent = aT('当前最优', 'Optimal');
        right.appendChild(okBadge);
      } else {
        const isRecSwitching = vaultState.switchingId === acc.id;
        const recBtn = document.createElement('button');
        recBtn.type = 'button';
        recBtn.disabled = Boolean(vaultState.switchingId);
        recBtn.style.cssText = `height:20px;padding:0 7px;border-radius:5px;border:1px solid ${ACC_TONE.successBorderColor};background:${ACC_TONE.successBg};color:${ACC_TONE.successFg};font-size:10.5px;font-weight:600;cursor:pointer;flex-shrink:0;`;
        recBtn.textContent = isRecSwitching ? aT('切换中…', '…') : aT('切换', 'Switch');
        recBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          ctx.triggerSeamlessAccountSwitch(acc.id, 'both');
        });
        right.appendChild(recBtn);
      }
      row.appendChild(left);
      row.appendChild(right);
      return row;
    };

    const gRow = buildPopoverPoolRecRow('Gemini', dualRec.gemini);
    const cRow = buildPopoverPoolRecRow('Claude', dualRec.claude);
    if (gRow) recBar.appendChild(gRow);
    if (cRow) recBar.appendChild(cRow);
    if (recBar.childNodes.length > 0) {
      slotEl.appendChild(recBar);
    }
  }

  const switchableAccounts = activeDesktopId
    ? accounts.filter((a) => a.id !== activeDesktopId)
    : hostSignedIn && accounts.some((a) => a.activeInDesktop)
    ? accounts.filter((a) => !a.activeInDesktop)
    : accounts;

  if (switchableAccounts.length > 0) {
    const listWrap = document.createElement('div');
    listWrap.setAttribute('data-agyplus-role', 'popover-accounts-list');
    listWrap.style.cssText =
      'padding:7px 8px;border-top:1px solid var(--border);display:flex;flex-direction:column;gap:6px;max-height:268px;overflow-y:auto;';

    for (const acc of switchableAccounts) {
      const isSwitching = vaultState.switchingId === acc.id;
      const isRecommendedBest =
        accounts.length >= 2 &&
        (vaultState.recommendedAccountId === acc.id ||
          dualRec.gemini?.account?.id === acc.id ||
          dualRec.claude?.account?.id === acc.id);

      const rowCard = document.createElement('div');
      rowCard.style.cssText = `display:flex;flex-direction:column;gap:6px;padding:7px 9px;border-radius:9px;border:1px solid ${
        isRecommendedBest ? ACC_TONE.successBorderColor : 'var(--border)'
      };background:${
        isRecommendedBest ? 'color-mix(in srgb, #10b981 5%, transparent)' : 'rgba(148,163,184,0.03)'
      };transition:background-color 140ms ease;`;

      const topLine = document.createElement('div');
      topLine.style.cssText = 'display:flex;align-items:center;gap:8px;min-width:0;';

      const avatarHolder = document.createElement('div');
      avatarHolder.style.cssText = 'flex-shrink:0;display:flex;align-items:center;';
      avatarHolder.innerHTML = renderAccAvatar(acc, 24);

      const labelHtml = acc.label
        ? `<span style="font-size:10px;padding:0 5px;border-radius:4px;background:rgba(148,163,184,0.16);color:var(--foreground);flex-shrink:0;">${esc(
            acc.label
          )}</span>`
        : '';
      const cliOnlyBadge = acc.activeInCli
        ? `<span style="font-size:10px;padding:0 4px;border-radius:4px;background:${ACC_TONE.infoBg};color:${ACC_TONE.infoFg};font-weight:600;flex-shrink:0;">CLI</span>`
        : '';
      const sharedPoolBadgeHtml = renderSharedPoolBadgeHtml(acc, accounts);

      const isLoc = isAccountLocationIneligible(acc);
      const isSecPol = isAccountSecurityPolicyViolated(acc);
      const isTos = isAccountTosRestricted(acc);
      const appealUrl = resolveAccountAppealUrl(acc);
      const statusBadgeHtml = isLoc
        ? `<span data-agyplus-role="account-location-badge" title="${esc(
            aT('当前代理出口地区不支持，请切换代理节点重试（非账号封禁）', 'Proxy exit region unsupported; switch proxy location (not banned)')
          )}" style="font-size:10px;padding:0 5px;border-radius:4px;background:${ACC_TONE.warnBg};color:${ACC_TONE.warnFg};border:1px solid ${ACC_TONE.warnBorderColor};font-weight:600;flex-shrink:0;">${aT(
            '代理地区受限',
            'Region'
          )}</span>`
        : isSecPol
        ? `<span data-agyplus-role="account-secpol-badge" title="${esc(
            aT('受组织安全策略限制，请联系管理员确认权限', 'Restricted by organization security policy')
          )}" style="font-size:10px;padding:0 5px;border-radius:4px;background:${ACC_TONE.warnBg};color:${ACC_TONE.warnFg};border:1px solid ${ACC_TONE.warnBorderColor};font-weight:600;flex-shrink:0;">${aT(
            '组织策略',
            'Org Policy'
          )}</span>`
        : isTos
        ? `<span data-agyplus-role="account-tos-badge" title="${esc(
            acc.statusMessage || acc.quota?.statusMessage || aT('账号已被上游风控受限', 'Account restricted by upstream')
          )}" style="font-size:10px;padding:0 5px;border-radius:4px;background:${ACC_TONE.dangerBg};color:${ACC_TONE.dangerFg};border:1px solid ${ACC_TONE.dangerBorderColor};font-weight:600;flex-shrink:0;">${aT(
            '风控受限',
            'Restricted'
          )}</span>`
        : '';

      const mid = document.createElement('div');
      mid.style.cssText = 'min-width:0;flex:1;display:flex;flex-direction:column;gap:1px;';
      mid.innerHTML = `<div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;min-width:0;"><span style="font-size:12px;font-weight:600;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(
        getDistinctAccountDisplayName(acc)
      )}</span>${labelHtml}${renderTierBadgeHtml(
        acc.tier,
        acc.tierName
      )}${sharedPoolBadgeHtml}${statusBadgeHtml}${cliOnlyBadge}</div><span data-agyplus-part="account-email" style="font-size:10.5px;color:var(--muted-foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(
        acc.email
      )}</span>`;

      const rowActions = document.createElement('div');
      rowActions.style.cssText = 'display:inline-flex;align-items:center;gap:4px;flex-shrink:0;';

      if (isTos && appealUrl) {
        const apBtn = document.createElement('button');
        apBtn.type = 'button';
        apBtn.setAttribute('data-agyplus-role', 'account-appeal-btn');
        apBtn.style.cssText = `height:23px;padding:0 7px;border-radius:6px;border:1px solid ${ACC_TONE.dangerBorderColor};background:${ACC_TONE.dangerBg};color:${ACC_TONE.dangerFg};font-size:10.5px;font-weight:600;cursor:pointer;flex-shrink:0;`;
        apBtn.textContent = aT('申诉', 'Appeal');
        apBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openExternalUrlViaBridge(appealUrl);
        });
        rowActions.appendChild(apBtn);
      }

      if (isTos) {
        const resetTip = aT('已解除封禁？手动复位风控状态', 'Unbanned? Manually reset restriction status');
        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.disabled = vaultState.clearingTosId === acc.id;
        resetBtn.setAttribute('data-agyplus-role', 'account-clear-tos-btn');
        resetBtn.setAttribute('aria-label', resetTip);
        bindAccTooltip(resetBtn, resetTip);
        resetBtn.style.cssText =
          'width:23px;height:23px;padding:0;border-radius:6px;border:1px solid var(--border);background:transparent;color:var(--muted-foreground);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;';
        resetBtn.innerHTML = ACC_ICON_RESET_SVG;
        resetBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          ctx.clearAccountTosStatus(acc.id);
        });
        rowActions.appendChild(resetBtn);
      }

      const isoTip = aT('隔离多开启动 (CLI / 桌面)', 'Launch Isolated Instance (CLI / Desktop)');
      const isoBtn = document.createElement('button');
      isoBtn.type = 'button';
      isoBtn.disabled = vaultState.launchingIsolatedId === acc.id;
      isoBtn.setAttribute('data-agyplus-role', 'account-launch-isolated-btn');
      isoBtn.setAttribute('aria-label', isoTip);
      bindAccTooltip(isoBtn, isoTip);
      isoBtn.style.cssText =
        'width:23px;height:23px;padding:0;border-radius:6px;border:1px solid var(--border);background:transparent;color:var(--muted-foreground);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;';
      isoBtn.innerHTML = ACC_ICON_LAUNCH_SVG;
      isoBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openIsolatedLaunchMenu(isoBtn, acc);
      });
      rowActions.appendChild(isoBtn);

      const swBtn = document.createElement('button');
      swBtn.type = 'button';
      swBtn.disabled = Boolean(vaultState.switchingId);
      swBtn.style.cssText =
        'height:23px;padding:0 9px;border-radius:6px;border:1px solid var(--border);background:var(--secondary);color:var(--foreground);font-size:11px;font-weight:600;cursor:pointer;flex-shrink:0;';
      swBtn.textContent = isSwitching ? aT('切换中…', 'Switching…') : aT('切换', 'Switch');
      swBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        ctx.triggerSeamlessAccountSwitch(acc.id, 'both');
      });
      rowActions.appendChild(swBtn);

      topLine.appendChild(avatarHolder);
      topLine.appendChild(mid);
      topLine.appendChild(rowActions);
      rowCard.appendChild(topLine);

      const quotaWrap = document.createElement('div');
      const fallbackStatus = isLoc
        ? { status: 'location_ineligible' }
        : isSecPol
        ? { status: 'security_policy_violated' }
        : isTos
        ? { status: 'tos_disabled' }
        : null;
      quotaWrap.innerHTML = renderFourBarOrRingQuotaHtml(
        !acc.quota && fallbackStatus ? fallbackStatus : acc.quota,
        {
          useRings: true,
          compact: true
        }
      );
      rowCard.appendChild(quotaWrap);

      listWrap.appendChild(rowCard);
    }
    slotEl.appendChild(listWrap);
    if (prevScrollTop > 0) {
      listWrap.scrollTop = prevScrollTop;
    }
  } else if (vaultState.loading && accounts.length === 0) {
    const loadingRow = document.createElement('div');
    loadingRow.style.cssText =
      'padding:10px 12px;border-top:1px solid var(--border);font-size:11px;color:var(--muted-foreground);text-align:center;';
    loadingRow.textContent = aT('正在同步本地账号保险库…', 'Loading local account vault…');
    slotEl.appendChild(loadingRow);
  } else if (vaultState.bridgeError && accounts.length === 0) {
    const errRow = document.createElement('button');
    errRow.type = 'button';
    errRow.setAttribute('data-agyplus-role', 'vault-bridge-retry');
    bindAccTooltip(errRow, vaultState.bridgeError);
    errRow.style.cssText = `width:100%;padding:9px 12px;border:0;border-top:1px solid var(--border);background:${ACC_TONE.dangerBg};font-size:11px;color:${ACC_TONE.dangerFg};text-align:center;cursor:pointer;`;
    errRow.textContent = aT('桌面服务未连接，点击重试', 'Desktop service unavailable; click to retry');
    errRow.addEventListener('click', (e) => {
      e.stopPropagation();
      ctx.fetchVaultAccounts(true);
    });
    slotEl.appendChild(errRow);
  }

  const banner = getActiveBanner();
  if (vaultState.oauthSession || banner) {
    const tone = banner ? banner.tone : 'info';
    const toneColor =
      tone === 'ok'
        ? ACC_TONE.successFg
        : tone === 'err'
        ? ACC_TONE.dangerFg
        : tone === 'warn'
        ? ACC_TONE.warnFg
        : ACC_TONE.accentFg;
    const bDiv = document.createElement('div');
    bDiv.style.cssText = `padding:7px 10px;border-top:1px solid var(--border);font-size:11px;line-height:15px;color:${toneColor};background:rgba(148,163,184,0.06);display:flex;flex-direction:column;gap:6px;`;

    const topOAuthRow = document.createElement('div');
    topOAuthRow.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:8px;';

    const bMsg = document.createElement('span');
    bMsg.style.cssText = 'min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;';
    bMsg.textContent =
      (banner && banner.text) ||
      aT('正在等待浏览器完成 Google OAuth 授权…', 'Waiting for Google OAuth sign-in…');
    topOAuthRow.appendChild(bMsg);

    if (vaultState.oauthSession && vaultState.oauthSession.authUrl) {
      const oauthAct = document.createElement('div');
      oauthAct.style.cssText = 'display:inline-flex;align-items:center;gap:4px;flex-shrink:0;';

      const cpBtn = document.createElement('button');
      cpBtn.type = 'button';
      cpBtn.style.cssText =
        'height:20px;padding:0 6px;border-radius:5px;border:1px solid var(--border);background:var(--secondary);color:var(--foreground);font-size:10px;cursor:pointer;';
      cpBtn.textContent = aT('复制链接', 'Copy');
      cpBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        await copyTextSafe(vaultState.oauthSession.authUrl);
        setBanner('ok', aT('已复制授权链接至剪贴板', 'Copied auth link to clipboard'));
      });

      const cxBtn = document.createElement('button');
      cxBtn.type = 'button';
      cxBtn.style.cssText =
        'height:20px;padding:0 6px;border-radius:5px;border:1px solid var(--border);background:transparent;color:var(--muted-foreground);font-size:10px;cursor:pointer;';
      cxBtn.textContent = aT('取消', 'Cancel');
      cxBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        cancelPendingOAuthUiSession();
      });

      oauthAct.appendChild(cpBtn);
      oauthAct.appendChild(cxBtn);
      topOAuthRow.appendChild(oauthAct);
    }

    bDiv.appendChild(topOAuthRow);

    if (vaultState.oauthSession && vaultState.oauthSession.authUrl) {
      const pasteRow = document.createElement('div');
      pasteRow.style.cssText = 'display:flex;align-items:center;gap:5px;';

      const pasteInp = document.createElement('input');
      pasteInp.type = 'text';
      pasteInp.setAttribute('data-agyplus-role', 'oauth-inline-paste-input');
      pasteInp.placeholder = aT(
        '回调失败时粘贴回调链接或授权码',
        'Paste callback URL or auth code if redirect fails'
      );
      pasteInp.spellcheck = false;
      pasteInp.autocomplete = 'off';
      pasteInp.className =
        'rounded-md border border-border bg-secondary/40 text-foreground outline-none focus:border-primary font-mono';
      pasteInp.style.cssText = 'flex:1;min-width:0;height:24px;padding:0 7px;font-size:10.5px;';
      pasteInp.addEventListener('click', (e) => e.stopPropagation());
      pasteInp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          submitManualOAuthPayload(pasteInp.value, () => {
            pasteInp.value = '';
          });
        }
      });

      const submitBtn = document.createElement('button');
      submitBtn.type = 'button';
      submitBtn.setAttribute('data-agyplus-role', 'oauth-inline-paste-submit');
      submitBtn.style.cssText = `height:24px;padding:0 8px;border-radius:5px;border:${ACC_TONE.accentBorder};background:${ACC_TONE.accentBg};color:${ACC_TONE.accentFg};font-size:10.5px;font-weight:600;cursor:pointer;flex-shrink:0;`;
      submitBtn.textContent = aT('完成', 'Done');
      submitBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        submitManualOAuthPayload(pasteInp.value, () => {
          pasteInp.value = '';
        });
      });

      pasteRow.appendChild(pasteInp);
      pasteRow.appendChild(submitBtn);
      bDiv.appendChild(pasteRow);
    }

    slotEl.appendChild(bDiv);
  }
}

function getPopoverHeaderBackground() {
  return isAccColorfulMode()
    ? 'linear-gradient(135deg,rgba(49,134,255,0.10) 0%,rgba(139,92,246,0.06) 100%)'
    : 'var(--background)';
}

function renderPopoverProfileHeader(profileSec) {
  if (!profileSec) return;
  profileSec.style.background = getPopoverHeaderBackground();
  profileSec.innerHTML = '';
  const { user, authService, activeVaultAcc, activeEmail, isSignedIn, avatarSource } =
    resolveActiveAccountContext();

  const avatarWrap = document.createElement('div');
  avatarWrap.style.cssText = 'flex-shrink:0;display:flex;align-items:center;justify-content:center;';
  avatarWrap.innerHTML = renderAccAvatar(avatarSource, 36);

  const infoCol = document.createElement('div');
  infoCol.style.cssText = 'min-width:0;flex:1;display:flex;flex-direction:column;gap:2px;';

  const nameRow = document.createElement('div');
  nameRow.style.cssText = 'display:flex;align-items:center;gap:5px;min-width:0;';
  const displayName = isSignedIn
    ? (activeVaultAcc && getDistinctAccountDisplayName(activeVaultAcc)) ||
      user?.name ||
      user?.email ||
      'User'
    : aT('未登录', 'Not Signed In');
  const tierHtml = renderTierBadgeHtml(
    activeVaultAcc?.tier || '',
    activeVaultAcc?.tierName || user?.userTier?.description || ''
  );
  const activeBadgeHtml = isSignedIn
    ? `<span style="font-size:10px;padding:1px 5px;border-radius:4px;background:${ACC_TONE.successBg};color:${ACC_TONE.successFg};font-weight:600;flex-shrink:0;">${aT(
        '当前',
        'Active'
      )}</span>`
    : '';
  const activeIsLoc = isAccountLocationIneligible(activeVaultAcc);
  const activeIsSecPol = isAccountSecurityPolicyViolated(activeVaultAcc);
  const activeIsTos = isAccountTosRestricted(activeVaultAcc);
  const activeAppealUrl = resolveAccountAppealUrl(activeVaultAcc);
  const activeSharedBadgeHtml = activeVaultAcc ? renderSharedPoolBadgeHtml(activeVaultAcc) : '';
  const activeTosBadgeHtml = activeIsLoc
    ? `<span data-agyplus-role="account-location-badge" title="${esc(
        aT('当前代理出口地区不支持，请更换代理节点（非账号封禁）', 'Proxy exit region unsupported; change proxy exit (not banned)')
      )}" style="font-size:10px;padding:1px 5px;border-radius:4px;background:${ACC_TONE.warnBg};color:${ACC_TONE.warnFg};border:1px solid ${ACC_TONE.warnBorderColor};font-weight:600;flex-shrink:0;">${aT(
        '代理地区受限',
        'Region'
      )}</span>`
    : activeIsSecPol
    ? `<span data-agyplus-role="account-secpol-badge" title="${esc(
        aT('受组织安全策略限制', 'Restricted by organization security policy')
      )}" style="font-size:10px;padding:1px 5px;border-radius:4px;background:${ACC_TONE.warnBg};color:${ACC_TONE.warnFg};border:1px solid ${ACC_TONE.warnBorderColor};font-weight:600;flex-shrink:0;">${aT(
        '组织策略',
        'Org Policy'
      )}</span>`
    : activeIsTos
    ? `<span data-agyplus-role="account-tos-badge" title="${esc(
        activeVaultAcc?.statusMessage ||
          activeVaultAcc?.quota?.statusMessage ||
          aT('账号已被上游风控受限', 'Account restricted by upstream')
      )}" style="font-size:10px;padding:1px 5px;border-radius:4px;background:${ACC_TONE.dangerBg};color:${ACC_TONE.dangerFg};border:1px solid ${ACC_TONE.dangerBorderColor};font-weight:600;flex-shrink:0;">${aT(
        '风控受限',
        'Restricted'
      )}</span>`
    : '';
  const cliSyncHtml = activeVaultAcc?.activeInCli
    ? `<span title="${esc(
        aT('agy CLI 当前同步使用此账号', 'Active in agy CLI')
      )}" style="font-size:10px;padding:1px 5px;border-radius:4px;background:${ACC_TONE.infoBg};color:${ACC_TONE.infoFg};font-weight:600;flex-shrink:0;">CLI</span>`
    : '';
  nameRow.innerHTML = `<span style="font-size:13px;font-weight:600;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(
    displayName
  )}</span>${tierHtml}${activeBadgeHtml}${activeSharedBadgeHtml}${activeTosBadgeHtml}${cliSyncHtml}`;
  infoCol.appendChild(nameRow);

  if (activeEmail) {
    const emailRow = document.createElement('div');
    emailRow.style.cssText = 'display:flex;align-items:center;gap:6px;min-width:0;flex-wrap:wrap;';
    const emailSpan = document.createElement('span');
    emailSpan.setAttribute('data-agyplus-part', 'account-email');
    emailSpan.style.cssText =
      'font-size:11px;color:var(--muted-foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
    emailSpan.textContent = activeEmail;
    emailRow.appendChild(emailSpan);
    if (activeIsTos && activeAppealUrl) {
      const apBtn = document.createElement('button');
      apBtn.type = 'button';
      apBtn.setAttribute('data-agyplus-role', 'account-appeal-btn');
      apBtn.style.cssText = `height:18px;padding:0 6px;border-radius:4px;border:1px solid ${ACC_TONE.dangerBorderColor};background:${ACC_TONE.dangerBg};color:${ACC_TONE.dangerFg};font-size:10px;font-weight:600;cursor:pointer;flex-shrink:0;`;
      apBtn.textContent = aT('申诉', 'Appeal');
      apBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openExternalUrlViaBridge(activeAppealUrl);
      });
      emailRow.appendChild(apBtn);
    }
    if (activeIsTos && activeVaultAcc?.id) {
      const rstBtn = document.createElement('button');
      rstBtn.type = 'button';
      rstBtn.disabled = vaultState.clearingTosId === activeVaultAcc.id;
      rstBtn.setAttribute('data-agyplus-role', 'account-clear-tos-btn');
      rstBtn.style.cssText =
        'height:18px;padding:0 6px;border-radius:4px;border:1px solid var(--border);background:var(--secondary);color:var(--foreground);font-size:10px;font-weight:500;cursor:pointer;flex-shrink:0;';
      rstBtn.textContent = aT('手动复位', 'Reset');
      bindAccTooltip(
        rstBtn,
        aT('已解除封禁？手动复位风控状态', 'Unbanned? Manually reset restriction status')
      );
      rstBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        ctx.clearAccountTosStatus(activeVaultAcc.id);
      });
      emailRow.appendChild(rstBtn);
    }
    infoCol.appendChild(emailRow);
  }

  // Top-right compact icon-only action buttons (no text labels; tooltips on hover)
  const headerActions = document.createElement('div');
  headerActions.setAttribute('data-agyplus-role', 'popover-header-actions');
  headerActions.style.cssText =
    'display:inline-flex;align-items:center;gap:5px;flex-shrink:0;';

  const createHeaderIconBtn = ({ role, tip, svgHtml, activeColor = '', disabled = false, onClick }) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.disabled = disabled;
    btn.setAttribute('data-agyplus-role', role);
    btn.setAttribute('aria-label', tip);
    bindAccTooltip(btn, tip);
    const baseBg = activeColor ? 'rgba(148,163,184,0.16)' : 'rgba(148,163,184,0.10)';
    const baseBorder = activeColor ? 'rgba(148,163,184,0.38)' : 'var(--border)';
    btn.style.cssText = `width:26px;height:26px;padding:0;border-radius:7px;border:1px solid ${baseBorder};background:${baseBg};color:${
      activeColor || 'var(--foreground)'
    };display:inline-flex;align-items:center;justify-content:center;cursor:${
      disabled ? 'default' : 'pointer'
    };flex-shrink:0;outline:none;transition:background-color 140ms ease,border-color 140ms ease,color 140ms ease;`;
    btn.innerHTML = svgHtml;
    btn.addEventListener('mouseenter', () => {
      if (!disabled) {
        btn.style.background = 'rgba(148,163,184,0.20)';
        btn.style.borderColor = 'rgba(148,163,184,0.42)';
      }
    });
    btn.addEventListener('mouseleave', () => {
      btn.style.background = baseBg;
      btn.style.borderColor = baseBorder;
    });
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!disabled) onClick();
    });
    return btn;
  };

  const isOAuthActive = Boolean(vaultState.oauthSession);
  const addAccBtn = createHeaderIconBtn({
    role: 'popover-add-account-btn',
    tip: aT('免退号添加新账号 (OAuth)', 'Add Account Without Logout'),
    svgHtml: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    activeColor: isOAuthActive ? ACC_TONE.infoFg : '',
    onClick: () => {
      ctx.startZeroLogoutOAuth({ openBrowser: true });
    }
  });

  const isRefreshingAll = Boolean(vaultState.refreshingAll);
  const refreshAllBtn = createHeaderIconBtn({
    role: 'popover-refresh-all-btn',
    tip: isRefreshingAll
      ? aT('正在刷新全量配额…', 'Refreshing All Quotas…')
      : aT('刷新全部账号配额', 'Refresh All Account Quotas'),
    svgHtml: `<svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>`,
    activeColor: isRefreshingAll ? ACC_TONE.successFg : '',
    disabled: isRefreshingAll,
    onClick: () => {
      ctx.refreshAllVaultQuotas('');
    }
  });
  if (isRefreshingAll) {
    const svgNode = refreshAllBtn.querySelector('svg');
    if (svgNode && typeof svgNode.animate === 'function') {
      svgNode.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], {
        duration: 900,
        iterations: Infinity
      });
    }
  }

  const centerJumpBtn = createHeaderIconBtn({
    role: 'popover-open-center-btn',
    tip: aT('打开多账号管理中心', 'Open Account Management Center'),
    svgHtml: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    onClick: () => {
      if (typeof ctx.openAccountsCenter === 'function') {
        ctx.openAccountsCenter();
      }
    }
  });

  if (!isSignedIn && authService && typeof authService.showLoginFlow === 'function') {
    const signInBtn = document.createElement('button');
    signInBtn.type = 'button';
    signInBtn.setAttribute('data-agyplus-role', 'popover-native-signin-btn');
    bindAccTooltip(signInBtn, aT('唤起 Antigravity 原生登录流程', 'Launch native Antigravity sign-in'));
    signInBtn.style.cssText =
      'height:26px;padding:0 9px;border-radius:7px;border:1px solid color-mix(in srgb, var(--primary, #2563eb) 55%, var(--border));background:var(--primary, #2563eb);color:var(--primary-foreground, #ffffff);font-size:11.5px;font-weight:600;cursor:pointer;flex-shrink:0;';
    signInBtn.textContent = aT('登录', 'Sign In');
    signInBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      ctx.closeAccountPopover();
      authService.showLoginFlow();
    });
    headerActions.appendChild(signInBtn);
  }
  headerActions.appendChild(addAccBtn);
  headerActions.appendChild(refreshAllBtn);
  headerActions.appendChild(centerJumpBtn);

  profileSec.appendChild(avatarWrap);
  profileSec.appendChild(infoCol);
  profileSec.appendChild(headerActions);
}

let accountPopoverEscHandler = null;
const prevCloseAccountPopover =
  typeof ctx.closeAccountPopover === 'function' ? ctx.closeAccountPopover : null;

ctx.closeAccountPopover = function closeAccountPopover() {
  closeIsolatedLaunchMenu();
  if (accountPopoverEscHandler && typeof window.removeEventListener === 'function') {
    window.removeEventListener('keydown', accountPopoverEscHandler, true);
    accountPopoverEscHandler = null;
  }
  if (prevCloseAccountPopover) {
    prevCloseAccountPopover();
  }
  document
    .querySelectorAll(`[data-agyplus-ext="${ACCOUNT_POPOVER_EXT}"]`)
    .forEach((el) => el.remove());
  if (!isAccountPanelOrPopoverOpen()) {
    stopWeeklyCatchupWatcher();
  }
};

ctx.openAccountPopover = function openAccountPopover(anchorEl) {
  if (ctx.hostMode === 'web' || !ctx.state || !ctx.state.bridgePort) {
    if (typeof ctx.openLegacyAccountPopover === 'function') {
      ctx.openLegacyAccountPopover(anchorEl);
    }
    return;
  }

  ctx.closeAccountPopover();
  const { activeVaultAcc, activeEmail, isSignedIn } = resolveActiveAccountContext();

  const cardWidth = Math.min(376, Math.max(300, (window.innerWidth || 1024) - 24));

  const overlay = document.createElement('div');
  overlay.setAttribute('data-agyplus-ext', ACCOUNT_POPOVER_EXT);
  overlay.setAttribute('translate', 'no');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:5100;-webkit-app-region:no-drag;';

  const card = document.createElement('div');
  card.setAttribute('data-browser-occluder', 'true');
  card.className =
    'bg-background text-foreground border border-border shadow-2xl overflow-hidden flex flex-col select-none animate-modalScaleIn';
  card.style.cssText = `position:fixed;width:${cardWidth}px;border-radius:12px;font-size:13px;line-height:18px;z-index:5101;box-shadow:0 18px 42px -10px rgba(0,0,0,0.28);`;

  const rect = anchorEl
    ? anchorEl.getBoundingClientRect()
    : { left: 16, top: window.innerHeight - 80, bottom: window.innerHeight - 48 };
  const bottomOffset = Math.max(12, window.innerHeight - rect.top + 6);
  const leftOffset = Math.max(12, Math.min(window.innerWidth - cardWidth - 12, rect.left));
  card.style.bottom = `${bottomOffset}px`;
  card.style.left = `${leftOffset}px`;

  const profileSec = document.createElement('div');
  profileSec.setAttribute('data-agyplus-role', 'popover-profile-header');
  profileSec.style.cssText = `padding:12px;display:flex;align-items:center;gap:10px;background:${getPopoverHeaderBackground()};`;
  renderPopoverProfileHeader(profileSec);
  card.appendChild(profileSec);

  if (isSignedIn) {
    const quotaSlot = document.createElement('div');
    quotaSlot.setAttribute('data-agyplus-role', 'account-quota-slot');
    quotaSlot.style.cssText = 'padding:7px 12px;border-top:1px solid var(--border);';
    card.appendChild(quotaSlot);

    const cachedLive =
      typeof ctx.getCachedQuotaData === 'function' ? ctx.getCachedQuotaData() : null;
    const initialQuota = convertLiveGroupsToQuotaShape(
      cachedLive,
      activeVaultAcc?.quota || null,
      activeEmail
    );
    quotaSlot.innerHTML = renderFourBarOrRingQuotaHtml(initialQuota, {
      useRings: true,
      compact: true
    });

    const curLower = String(activeEmail || '').trim().toLowerCase();
    const needsLiveRefresh =
      !cachedLive || Boolean(curLower && cachedLive.accountEmail && cachedLive.accountEmail !== curLower);
    if (typeof ctx.fetchQuotaData === 'function') {
      ctx.fetchQuotaData(needsLiveRefresh, curLower).then(() => syncPopoverActiveQuotaSlot());
    }
  }

  const vaultSlot = document.createElement('div');
  vaultSlot.setAttribute('data-agyplus-role', 'popover-vault-slot');
  card.appendChild(vaultSlot);
  renderPopoverVaultSlot(vaultSlot);

  overlay.appendChild(card);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) ctx.closeAccountPopover();
  });

  accountPopoverEscHandler = (e) => {
    if (e && e.key === 'Escape') {
      ctx.closeAccountPopover();
    }
  };
  if (typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', accountPopoverEscHandler, true);
  }

  document.body.appendChild(overlay);

  ctx.fetchVaultAccounts(true).then(() => {
    maybeTriggerOnOpenStaleQuotaRefresh();
    ensureWeeklyCatchupWatcher();
  });
};

ctx.renderAccountsTab = function renderAccountsTab(container) {
  if (!container) return;
  if (window.__AGYPLUS_ACCOUNT_ADD_OPEN__) {
    vaultState.addDrawerOpen = true;
    delete window.__AGYPLUS_ACCOUNT_ADD_OPEN__;
  }

  const ui = ctx.panelUi || {};
  const GROUP_WRAP_CLS =
    ui.GROUP_WRAP_CLS ||
    'inline-flex items-center rounded-lg border border-border bg-secondary/20 p-0.5 gap-0.5 select-none h-8';
  const GROUP_ITEM_CLS =
    ui.GROUP_ITEM_CLS ||
    'inline-flex items-center justify-center transition-colors text-secondary-foreground outline-none cursor-pointer border-none shrink-0 select-none h-full hover:text-foreground data-[pressed]:bg-secondary data-[pressed]:text-foreground text-xs px-2 rounded-md gap-1.5 tabular-nums';

  const buildPageShell = (titleText, rightAction, titleInfoTooltip) => {
    let outer;
    let sections;
    if (typeof ui.createPageShell === 'function') {
      const shell = ui.createPageShell(titleText, rightAction);
      outer = shell.outer;
      sections = shell.sections;
      const hdr = outer.querySelector('[data-agyplus-role="page-header"]');
      const h2 = hdr ? hdr.querySelector('h2') : null;
      if (hdr && h2 && titleInfoTooltip) {
        const titleLeft = document.createElement('div');
        titleLeft.style.cssText = 'display:flex;align-items:center;gap:6px;min-width:0;flex:1;';
        h2.className = 'text-xl m-0 font-medium truncate text-foreground';
        hdr.insertBefore(titleLeft, h2);
        titleLeft.appendChild(h2);
        const infoNode = createInfoIconNode(titleInfoTooltip);
        if (infoNode) titleLeft.appendChild(infoNode);
      }
    } else {
      outer = document.createElement('div');
      outer.className = 'p-5 flex flex-col gap-3.5 w-full';
      const hdr = document.createElement('div');
      hdr.setAttribute('data-agyplus-role', 'page-header');
      hdr.className = 'flex items-center justify-between gap-2 select-none';
      hdr.style.paddingRight = '36px';

      const titleLeft = document.createElement('div');
      titleLeft.style.cssText = 'display:flex;align-items:center;gap:6px;min-width:0;flex:1;';
      const h2 = document.createElement('h2');
      h2.className = 'text-xl m-0 font-medium truncate text-foreground';
      h2.textContent = titleText;
      titleLeft.appendChild(h2);
      if (titleInfoTooltip) {
        const infoNode = createInfoIconNode(titleInfoTooltip);
        if (infoNode) titleLeft.appendChild(infoNode);
      }
      hdr.appendChild(titleLeft);
      if (rightAction) hdr.appendChild(rightAction);

      sections = document.createElement('div');
      sections.className = 'space-y-6';
      outer.appendChild(hdr);
      outer.appendChild(sections);
    }
    outer.setAttribute('data-agyplus-role', 'accounts-tab-root');
    return { outer, sections };
  };

  if (ctx.hostMode === 'web' || !ctx.state.bridgePort) {
    const { outer, sections } = buildPageShell(aT('账号管理', 'Accounts'));
    const emptyCard = document.createElement('div');
    emptyCard.className = 'agy-card rounded-xl border border-border p-4 text-xs text-muted-foreground';
    emptyCard.textContent = aT(
      '基于安全隔离策略，多账号凭证保险库仅允许在桌面客户端本地访问，跨端网关已自动拦截凭证接口。',
      'For security isolation, the multi-account credential vault is strictly restricted to local desktop sessions.'
    );
    sections.appendChild(emptyCard);
    container.appendChild(outer);
    return;
  }

  const toolbarRight = document.createElement('div');
  toolbarRight.style.cssText = 'display:flex;align-items:center;gap:6px;flex-shrink:0;';

  const refreshBtn = document.createElement('button');
  refreshBtn.type = 'button';
  refreshBtn.disabled = vaultState.refreshingAll;
  refreshBtn.title = aT('刷新全部启用账号配额', 'Refresh all enabled accounts');
  refreshBtn.className =
    'agy-button agy-button-sm inline-flex items-center justify-center h-7 px-2.5 text-xs font-medium rounded-lg border border-border bg-secondary/40 text-foreground hover:bg-secondary cursor-pointer transition-colors gap-1.5';
  refreshBtn.innerHTML = `${ACC_ICON_REFRESH_SVG}<span>${esc(
    vaultState.refreshingAll ? aT('刷新中…', 'Refreshing…') : aT('刷新配额', 'Refresh')
  )}</span>`;
  refreshBtn.addEventListener('click', () => ctx.refreshAllVaultQuotas(''));

  const addToggleBtn = document.createElement('button');
  addToggleBtn.type = 'button';
  addToggleBtn.className =
    'agy-button agy-button-sm inline-flex items-center justify-center h-7 px-2.5 text-xs font-medium rounded-lg cursor-pointer transition-colors gap-1.5';
  addToggleBtn.style.border = vaultState.addDrawerOpen
    ? '1px solid var(--border)'
    : ACC_TONE.accentBorder;
  addToggleBtn.style.background = vaultState.addDrawerOpen
    ? 'var(--secondary)'
    : ACC_TONE.accentBg;
  addToggleBtn.style.color = vaultState.addDrawerOpen ? 'var(--foreground)' : ACC_TONE.accentFg;
  addToggleBtn.innerHTML = vaultState.addDrawerOpen
    ? `${ACC_ICON_CHEVRON_UP_SVG}<span>${esc(aT('收起面板', 'Hide Add'))}</span>`
    : `${ACC_ICON_PLUS_SVG}<span>${esc(aT('添加 / 导入', 'Add / Import'))}</span>`;
  addToggleBtn.addEventListener('click', () => {
    vaultState.addDrawerOpen = !vaultState.addDrawerOpen;
    notifyAccountViewsUpdated();
  });

  toolbarRight.appendChild(refreshBtn);
  toolbarRight.appendChild(addToggleBtn);

  // Header row (strictly no subtitle paragraph; technical details placed in info icon tooltip)
  const { outer: root, sections } = buildPageShell(
    aT('账号管理', 'Accounts'),
    toolbarRight,
    aT(
      '本机 AES-256 加密存储，支持免退号授权与热切；配额仅在手动点击刷新时串行查询，自动隔离风控受限账号以保障账号合规安全',
      'Local AES-256 vault with hot-switch; manual-only serial quota checks & restricted-account quarantine for account safety'
    )
  );

  // Active status / OAuth session / CLI hijack recovery / Pending auto-switch banner
  const activeBanner = getActiveBanner();
  const bannerStack = document.createElement('div');
  bannerStack.style.cssText = 'display:flex;flex-direction:column;gap:8px;';

  if (vaultState.cliHijackAlert) {
    const hj = vaultState.cliHijackAlert;
    const hjBox = document.createElement('div');
    hjBox.setAttribute('data-agyplus-role', 'cli-hijack-alert');
    hjBox.style.cssText = `padding:8px 12px;border-radius:10px;border:1px solid ${ACC_TONE.warnBorderColor};background:${ACC_TONE.warnBg};display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;`;
    const hjLeft = document.createElement('div');
    hjLeft.style.cssText = 'display:inline-flex;align-items:center;gap:6px;min-width:0;flex:1;';
    const hjText = document.createElement('span');
    hjText.style.cssText = `color:${ACC_TONE.warnFg};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;`;
    hjText.textContent = aT(
      `检测到 ${hj.cliCount} 个后台 agy CLI 续期将账号刷回旧号`,
      `Reverted by ${hj.cliCount} background agy CLI token refresh(es)`
    );
    hjLeft.appendChild(hjText);
    const hjInfo = createInfoIconNode(
      aT(
        '结束 CLI 仅退出 agy 进程，不会关闭终端窗口',
        'Closing exits agy process only without closing your terminal'
      )
    );
    if (hjInfo) hjLeft.appendChild(hjInfo);
    const hjBtns = document.createElement('div');
    hjBtns.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-shrink:0;';
    const hjFix = document.createElement('button');
    hjFix.type = 'button';
    hjFix.style.cssText =
      'height:24px;padding:0 9px;border-radius:6px;border:1px solid color-mix(in srgb, var(--primary, #2563eb) 55%, var(--border));background:var(--primary, #2563eb);color:var(--primary-foreground, #ffffff);font-size:11px;font-weight:600;cursor:pointer;';
    hjFix.textContent = aT(`结束 CLI 并切回 ${hj.displayName}`, `Close CLI & Switch to ${hj.displayName}`);
    hjFix.addEventListener('click', () => {
      ctx.triggerSeamlessAccountSwitch(hj.accountId, 'both', {
        skipRunningCheck: true,
        closeCliProcesses: true
      });
    });
    const hjDismiss = document.createElement('button');
    hjDismiss.type = 'button';
    hjDismiss.style.cssText =
      'height:24px;padding:0 8px;border-radius:6px;border:1px solid var(--border);background:transparent;color:var(--muted-foreground);font-size:11px;cursor:pointer;';
    hjDismiss.textContent = aT('保持当前', 'Keep Current');
    hjDismiss.addEventListener('click', () => {
      const { activeEmail: curEmail } = resolveActiveAccountContext();
      vaultState.cliHijackAlert = null;
      vaultState.lastIntendedDesktopEmail = String(curEmail || '').trim().toLowerCase();
      notifyAccountViewsUpdated();
    });
    hjBtns.appendChild(hjFix);
    hjBtns.appendChild(hjDismiss);
    hjBox.appendChild(hjLeft);
    hjBox.appendChild(hjBtns);
    bannerStack.appendChild(hjBox);
  }
  if (vaultState.pendingSwitch) {
    const ps = vaultState.pendingSwitch;
    const psBox = document.createElement('div');
    psBox.style.cssText = `padding:8px 12px;border-radius:10px;border:1px solid ${ACC_TONE.warnBorderColor};background:${ACC_TONE.warnBg};display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;`;
    const psText = document.createElement('span');
    psText.style.cssText = `color:${ACC_TONE.warnFg};min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;`;
    psText.textContent = aT(
      `已预约：待当前运行任务跑完后自动切换至 ${ps.displayName}`,
      `Queued: will auto-switch to ${ps.displayName} once active tasks complete`
    );
    const psBtns = document.createElement('div');
    psBtns.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-shrink:0;';
    const psNow = document.createElement('button');
    psNow.type = 'button';
    psNow.style.cssText = `height:24px;padding:0 8px;border-radius:6px;border:1px solid ${ACC_TONE.warnBorderColor};background:${ACC_TONE.warnBg};color:${ACC_TONE.warnFg};font-size:11px;font-weight:500;cursor:pointer;`;
    psNow.textContent = aT('立即热切', 'Switch Now');
    psNow.addEventListener('click', () => {
      ctx.triggerSeamlessAccountSwitch(ps.accountId, ps.target, {
        skipRunningCheck: true,
        closeCliProcesses: Boolean(ps.closeCliProcesses)
      });
    });
    const psCancel = document.createElement('button');
    psCancel.type = 'button';
    psCancel.style.cssText =
      'height:24px;padding:0 8px;border-radius:6px;border:1px solid var(--border);background:transparent;color:var(--muted-foreground);font-size:11px;cursor:pointer;';
    psCancel.textContent = aT('取消预约', 'Cancel');
    psCancel.addEventListener('click', () => {
      ctx.cancelPendingAccountSwitch();
    });
    psBtns.appendChild(psNow);
    psBtns.appendChild(psCancel);
    psBox.appendChild(psText);
    psBox.appendChild(psBtns);
    bannerStack.appendChild(psBox);
  }
  if (vaultState.oauthSession || activeBanner) {
    const statusBox = document.createElement('div');
    statusBox.style.cssText = `padding:8px 12px;border-radius:10px;border:1px solid var(--border);background:${ACC_TONE.accentCardBg};display:flex;flex-direction:column;gap:8px;font-size:12px;`;

    const topRow = document.createElement('div');
    topRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;';

    const msgSpan = document.createElement('span');
    msgSpan.style.cssText = 'min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;';
    const tone = activeBanner ? activeBanner.tone : 'info';
    msgSpan.style.color =
      tone === 'ok'
        ? ACC_TONE.successFg
        : tone === 'err'
        ? ACC_TONE.dangerFg
        : tone === 'warn'
        ? ACC_TONE.warnFg
        : ACC_TONE.accentFg;
    msgSpan.textContent =
      (activeBanner && activeBanner.text) ||
      aT('正在等待浏览器完成 Google OAuth 授权…', 'Waiting for Google OAuth completion in browser…');
    topRow.appendChild(msgSpan);

    if (vaultState.oauthSession && vaultState.oauthSession.authUrl) {
      const oauthBtns = document.createElement('div');
      oauthBtns.style.cssText = 'display:flex;align-items:center;gap:6px;flex-shrink:0;';

      const copyUrlBtn = document.createElement('button');
      copyUrlBtn.type = 'button';
      copyUrlBtn.style.cssText =
        'height:24px;padding:0 8px;border-radius:6px;border:1px solid var(--border);background:var(--secondary);color:var(--foreground);font-size:11px;cursor:pointer;';
      copyUrlBtn.textContent = aT('复制链接', 'Copy Link');
      copyUrlBtn.addEventListener('click', async () => {
        await copyTextSafe(vaultState.oauthSession.authUrl);
        setBanner('ok', aT('已复制授权链接至剪贴板', 'Copied auth URL to clipboard'));
      });

      const cancelOAuthBtn = document.createElement('button');
      cancelOAuthBtn.type = 'button';
      cancelOAuthBtn.style.cssText =
        'height:24px;padding:0 8px;border-radius:6px;border:1px solid var(--border);background:transparent;color:var(--muted-foreground);font-size:11px;cursor:pointer;';
      cancelOAuthBtn.textContent = aT('取消', 'Cancel');
      cancelOAuthBtn.addEventListener('click', cancelPendingOAuthUiSession);

      oauthBtns.appendChild(copyUrlBtn);
      oauthBtns.appendChild(cancelOAuthBtn);
      topRow.appendChild(oauthBtns);
    }
    statusBox.appendChild(topRow);

    if (vaultState.oauthSession && vaultState.oauthSession.authUrl) {
      const pasteRow = document.createElement('div');
      pasteRow.style.cssText = 'display:flex;align-items:center;gap:6px;';

      const pasteInp = document.createElement('input');
      pasteInp.type = 'text';
      pasteInp.setAttribute('data-agyplus-role', 'oauth-inline-paste-input');
      pasteInp.placeholder = aT(
        '若浏览器回调失败，请粘贴回调链接或授权码',
        'If redirect fails, paste callback URL or auth code'
      );
      pasteInp.spellcheck = false;
      pasteInp.autocomplete = 'off';
      pasteInp.className =
        'rounded-md border border-border bg-secondary/40 text-foreground outline-none focus:border-primary font-mono';
      pasteInp.style.cssText = 'flex:1;min-width:0;height:26px;padding:0 8px;font-size:11px;';
      pasteInp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitManualOAuthPayload(pasteInp.value, () => {
            pasteInp.value = '';
          });
        }
      });

      const submitBtn = document.createElement('button');
      submitBtn.type = 'button';
      submitBtn.setAttribute('data-agyplus-role', 'oauth-inline-paste-submit');
      submitBtn.style.cssText = `height:26px;padding:0 10px;border-radius:6px;border:${ACC_TONE.accentBorder};background:${ACC_TONE.accentBg};color:${ACC_TONE.accentFg};font-size:11px;font-weight:600;cursor:pointer;flex-shrink:0;`;
      submitBtn.textContent = aT('完成授权', 'Complete');
      submitBtn.addEventListener('click', () => {
        submitManualOAuthPayload(pasteInp.value, () => {
          pasteInp.value = '';
        });
      });

      pasteRow.appendChild(pasteInp);
      pasteRow.appendChild(submitBtn);
      statusBox.appendChild(pasteRow);
    }

    bannerStack.appendChild(statusBox);
  }
  if (bannerStack.childNodes.length > 0) {
    sections.appendChild(bannerStack);
  }

  // Collapsible Onboarding / Import / Export Drawer
  if (vaultState.addDrawerOpen && typeof ui.createSection === 'function' && typeof ui.createRow === 'function') {
    const addSec = ui.createSection(aT('接入与备份', 'Onboarding & Backup'));

    const oauthCtrl = document.createElement('div');
    oauthCtrl.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;';
    const activeCtxNow = resolveActiveAccountContext();
    if (!activeCtxNow.isSignedIn && activeCtxNow.authService?.showLoginFlow) {
      const nativeBtn = ui.createActionButton(aT('唤起原生登录', 'Native Sign-In'), () => {
        ctx.closeModal?.();
        activeCtxNow.authService.showLoginFlow();
      });
      nativeBtn.style.borderColor = ACC_TONE.accentBorderColor;
      nativeBtn.style.color = ACC_TONE.accentFg;
      oauthCtrl.appendChild(nativeBtn);
    }
    const openBrBtn = ui.createActionButton(aT('打开浏览器登录', 'Browser Sign-In'), () => {
      ctx.startZeroLogoutOAuth({ openBrowser: true });
    });
    const copyIncognitoBtn = ui.createActionButton(aT('复制无痕链接', 'Copy Auth Link'), () => {
      ctx.startZeroLogoutOAuth({ openBrowser: false });
    });
    oauthCtrl.appendChild(openBrBtn);
    oauthCtrl.appendChild(copyIncognitoBtn);

    addSec.card.appendChild(
      ui.createRow(
        aT('免退号 OAuth 授权', 'Zero-Logout OAuth'),
        oauthCtrl,
        aT(
          '不影响当前登录；复制链接可在无痕窗口加号',
          'Keeps active login; use incognito to add accounts'
        )
      )
    );

    const importCtrl = document.createElement('div');
    importCtrl.style.cssText = 'display:flex;align-items:center;gap:6px;';
    const importInput = document.createElement('input');
    importInput.type = 'text';
    importInput.setAttribute('data-agyplus-role', 'account-import-input');
    importInput.placeholder = aT(
      '粘贴回调链接、令牌或 JSON 备份',
      'Paste callback URL, token, or JSON backup'
    );
    importInput.spellcheck = false;
    importInput.autocomplete = 'off';
    importInput.className =
      'rounded-md border border-border bg-secondary/40 text-foreground outline-none focus:border-primary transition-colors font-mono';
    importInput.style.cssText = 'width:210px;height:28px;padding:0 8px;font-size:11px;';

    const submitImport = () =>
      submitManualOAuthPayload(importInput.value, () => {
        importInput.value = '';
      });
    importInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitImport();
      }
    });
    const importBtn = ui.createActionButton(aT('导入', 'Import'), submitImport);
    importCtrl.appendChild(importInput);
    importCtrl.appendChild(importBtn);

    addSec.card.appendChild(
      ui.createRow(
        aT('手动回调 / 凭证导入', 'Import Token / JSON'),
        importCtrl,
        aT(
          '可粘贴回调链接、令牌或 JSON 备份',
          'Paste callback URL, token, or JSON backup'
        )
      )
    );

    const exportCtrl = document.createElement('div');
    exportCtrl.style.cssText = 'display:flex;align-items:center;gap:6px;';
    const expSafeBtn = ui.createActionButton(aT('导出脱敏清单', 'Export Public List'), () => {
      exportVaultJsonFile(false);
    });
    const isConfirmingSens = Date.now() < vaultState.confirmExportSensitiveUntil;
    const expFullBtn = ui.createActionButton(
      isConfirmingSens ? aT('再次点击确认导出', 'Confirm Token Export') : aT('导出含凭证备份', 'Export w/ Tokens'),
      () => {
        if (Date.now() < vaultState.confirmExportSensitiveUntil) {
          vaultState.confirmExportSensitiveUntil = 0;
          exportVaultJsonFile(true);
        } else {
          vaultState.confirmExportSensitiveUntil = Date.now() + 4000;
          notifyAccountViewsUpdated();
        }
      }
    );
    if (isConfirmingSens) {
      expFullBtn.style.borderColor = ACC_TONE.warnBorderColor;
      expFullBtn.style.color = ACC_TONE.warnFg;
    }
    exportCtrl.appendChild(expSafeBtn);
    exportCtrl.appendChild(expFullBtn);

    addSec.card.appendChild(
      ui.createRow(
        aT('账号清单备份', 'Vault Backup'),
        exportCtrl,
        aT(
          '脱敏仅含邮箱备注；含凭证备份可跨机迁移',
          'Public exports emails; token backup enables migration'
        )
      )
    );

    sections.appendChild(addSec.sec);
  }

  const accounts = vaultState.accounts || [];
  const { activeVaultAcc: curActiveAcc, isSignedIn: hostSignedIn } = resolveActiveAccountContext();
  const activeDesktopId = curActiveAcc?.id || '';
  const dualRec = resolveDualPoolRecommendations(accounts);

  // Primary section: Account Matrix List (+ compact dual-pool smart recommendation strip when >= 2 accounts)
  const listSec = document.createElement('div');
  listSec.className = 'space-y-2.5';
  const listHeader = document.createElement('div');
  listHeader.style.cssText = 'display:flex;align-items:center;justify-content:space-between;';
  listHeader.innerHTML = `<h3 class="m-0 text-sm font-medium text-foreground">${esc(
    `${aT('已纳管账号', 'Managed Accounts')} (${accounts.length})`
  )}</h3>`;
  listSec.appendChild(listHeader);

  if (accounts.length >= 2 && (dualRec.gemini || dualRec.claude)) {
    const recStrip = document.createElement('div');
    recStrip.className = 'agy-card rounded-xl border border-border';
    recStrip.style.cssText =
      'padding:10px 12px;display:flex;flex-direction:column;gap:8px;background:rgba(148,163,184,0.04);';

    const recHead = document.createElement('div');
    recHead.style.cssText = 'display:inline-flex;align-items:center;gap:5px;min-width:0;';
    const recTitle = document.createElement('span');
    recTitle.style.cssText = 'font-size:12px;font-weight:500;color:var(--muted-foreground);white-space:nowrap;';
    recTitle.textContent = aT('双池智能推荐', 'Dual-Pool Recommended');
    recHead.appendChild(recTitle);
    const recInfo = createInfoIconNode(
      aT(
        '分别按 Gemini 与 Claude 额度池优选最佳账号，存在备选时自动错开避免单号撞车',
        'Picks the best account separately for Gemini and Claude pools, staggering candidates to avoid contention'
      )
    );
    if (recInfo) recHead.appendChild(recInfo);
    recStrip.appendChild(recHead);

    const recGrid = document.createElement('div');
    recGrid.setAttribute('data-agyplus-role', 'accounts-tab-smart-recommend');
    recGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;';

    const buildPoolRecTile = (poolTitle, poolKey, recItem) => {
      const tile = document.createElement('div');
      tile.setAttribute('data-agyplus-pool-rec', poolKey);
      tile.style.cssText =
        'padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--background);display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;';
      if (!recItem || !recItem.account) {
        tile.innerHTML = `<span style="font-size:11px;color:var(--muted-foreground);">${esc(
          poolTitle
        )} · --</span>`;
        return tile;
      }
      const acc = recItem.account;
      const isCurBest = Boolean(
        hostSignedIn && (activeDesktopId ? acc.id === activeDesktopId : acc.activeInDesktop)
      );
      const left = document.createElement('div');
      left.style.cssText = 'display:flex;flex-direction:column;gap:3px;min-width:0;flex:1;';
      const pctHtml =
        typeof recItem.poolPct === 'number'
          ? `<span style="font-size:10.5px;font-weight:600;color:${getPctColor(
              recItem.poolPct
            )};font-variant-numeric:tabular-nums;">${recItem.poolPct}%</span>`
          : '';
      left.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:4px;"><span style="font-size:10.5px;font-weight:600;color:var(--muted-foreground);">${esc(
        poolTitle
      )}</span>${pctHtml}</div><div style="display:inline-flex;align-items:center;gap:5px;min-width:0;">${renderAccAvatar(
        acc,
        18
      )}<span style="font-size:11.5px;font-weight:600;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(
        getDistinctAccountDisplayName(acc)
      )}</span>${renderTierBadgeHtml(acc.tier, acc.tierName)}</div>`;
      tile.appendChild(left);

      if (isCurBest) {
        const okTag = document.createElement('span');
        okTag.style.cssText = `font-size:10px;padding:2px 6px;border-radius:5px;background:${ACC_TONE.successBg};color:${ACC_TONE.successFg};font-weight:600;white-space:nowrap;flex-shrink:0;`;
        okTag.textContent = aT('当前最优', 'Optimal');
        tile.appendChild(okTag);
      } else {
        const swPoolBtn = document.createElement('button');
        swPoolBtn.type = 'button';
        swPoolBtn.disabled = Boolean(vaultState.switchingId);
        swPoolBtn.style.cssText = `height:22px;padding:0 8px;border-radius:6px;border:1px solid ${ACC_TONE.successBorderColor};background:${ACC_TONE.successBg};color:${ACC_TONE.successFg};font-size:10.5px;font-weight:600;cursor:pointer;white-space:nowrap;flex-shrink:0;`;
        swPoolBtn.textContent =
          vaultState.switchingId === acc.id ? aT('热切中…', '…') : aT('切换', 'Switch');
        swPoolBtn.addEventListener('click', () => {
          ctx.triggerSeamlessAccountSwitch(acc.id, vaultState.switchScope);
        });
        tile.appendChild(swPoolBtn);
      }
      return tile;
    };

    recGrid.appendChild(buildPoolRecTile('Gemini', 'gemini', dualRec.gemini));
    recGrid.appendChild(buildPoolRecTile('Claude / GPT', 'claude', dualRec.claude));
    recStrip.appendChild(recGrid);
    listSec.appendChild(recStrip);
  }

  const cardsStack = document.createElement('div');
  cardsStack.style.cssText = 'display:flex;flex-direction:column;gap:10px;';

  if (accounts.length === 0) {
    if (vaultState.bridgeError && !vaultState.loading) {
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.setAttribute('data-agyplus-role', 'vault-bridge-retry');
      retryBtn.title = vaultState.bridgeError;
      retryBtn.className = 'agy-card rounded-xl border p-4 text-xs text-center';
      retryBtn.style.cssText = `width:100%;border-color:${ACC_TONE.dangerBorderColor};background:${ACC_TONE.dangerBg};color:${ACC_TONE.dangerFg};cursor:pointer;`;
      retryBtn.textContent = aT(
        `桌面服务未连接（${vaultState.bridgeError}），点击重试`,
        `Desktop service unavailable (${vaultState.bridgeError}); click to retry`
      );
      retryBtn.addEventListener('click', () => ctx.fetchVaultAccounts(true));
      cardsStack.appendChild(retryBtn);
    } else {
      const empty = document.createElement('div');
      empty.className = 'agy-card rounded-xl border border-border p-4 text-xs text-muted-foreground text-center';
      empty.textContent = vaultState.loading
        ? aT('正在读取本地加密账号库…', 'Loading encrypted account vault…')
        : aT('暂无已保存账号，点击右上角「添加 / 导入」免退号接入新账号', 'No accounts in vault yet; click "Add / Import" above');
      cardsStack.appendChild(empty);
    }
  }

  for (const acc of accounts) {
    const isDesktopCur = Boolean(
      hostSignedIn && (curActiveAcc ? acc.id === curActiveAcc.id : acc.activeInDesktop)
    );
    const isCliCur = Boolean(acc.activeInCli);
    const scope = vaultState.switchScope || 'both';
    const isScopeAlreadyActive =
      scope === 'both'
        ? isDesktopCur && (!acc.hasDedicatedCliToken || isCliCur)
        : scope === 'desktop'
        ? isDesktopCur
        : isCliCur;

    const accCard = document.createElement('div');
    accCard.className = 'agy-card rounded-xl border transition-colors';
    accCard.style.cssText = `padding:12px;border-radius:12px;border:1px solid ${
      isDesktopCur ? ACC_TONE.accentBorderColor : 'var(--border)'
    };background:${isDesktopCur ? ACC_TONE.accentCardBg : 'transparent'};opacity:${
      acc.disabled ? '0.68' : '1'
    };`;

    const topRow = document.createElement('div');
    topRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;';

    const idLeft = document.createElement('div');
    idLeft.style.cssText = 'display:flex;align-items:center;gap:10px;min-width:0;flex:1;';

    const avBox = document.createElement('div');
    avBox.style.cssText = 'flex-shrink:0;display:flex;align-items:center;';
    avBox.innerHTML = renderAccAvatar(acc, 32);

    const metaCol = document.createElement('div');
    metaCol.style.cssText = 'min-width:0;flex:1;display:flex;flex-direction:column;gap:3px;';

    const titleLine = document.createElement('div');
    titleLine.style.cssText = 'display:flex;align-items:center;gap:5px;flex-wrap:wrap;min-width:0;';

    const nameEl = document.createElement('span');
    nameEl.style.cssText =
      'font-size:13px;font-weight:600;color:var(--foreground);max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
    nameEl.textContent = acc.name || acc.email;
    titleLine.appendChild(nameEl);

    const tierHtml = renderTierBadgeHtml(acc.tier, acc.tierName);
    if (tierHtml) {
      const tw = document.createElement('span');
      tw.style.display = 'inline-flex';
      tw.innerHTML = tierHtml;
      titleLine.appendChild(tw);
    }

    if (isDesktopCur) {
      const b = document.createElement('span');
      b.style.cssText = `font-size:10px;padding:1px 6px;border-radius:4px;background:${ACC_TONE.successBg};color:${ACC_TONE.successFg};font-weight:600;`;
      b.textContent = aT('桌面当前', 'Desktop');
      titleLine.appendChild(b);
    }
    if (isCliCur) {
      const b = document.createElement('span');
      b.style.cssText = `font-size:10px;padding:1px 6px;border-radius:4px;background:${ACC_TONE.infoBg};color:${ACC_TONE.infoFg};font-weight:600;`;
      b.textContent = 'CLI';
      titleLine.appendChild(b);
    }
    if (acc.disabled) {
      const b = document.createElement('span');
      b.style.cssText =
        'font-size:10px;padding:1px 6px;border-radius:4px;background:rgba(148,163,184,0.16);color:var(--muted-foreground);';
      b.textContent = aT('已停用推荐', 'Paused');
      titleLine.appendChild(b);
    }
    const sharedHtml = renderSharedPoolBadgeHtml(acc, accounts);
    if (sharedHtml) {
      const sw = document.createElement('span');
      sw.style.display = 'inline-flex';
      sw.innerHTML = sharedHtml;
      titleLine.appendChild(sw);
    }
    const rowIsLoc = isAccountLocationIneligible(acc);
    const rowIsSecPol = isAccountSecurityPolicyViolated(acc);
    const rowIsTos = isAccountTosRestricted(acc);
    const rowAppealUrl = resolveAccountAppealUrl(acc);
    if (rowIsLoc) {
      const lb = document.createElement('span');
      lb.setAttribute('data-agyplus-role', 'account-location-badge');
      lb.title = aT(
        '当前代理出口地区不支持，请更换代理节点后重试（非账号封禁）',
        'Current proxy exit region is unsupported; switch proxy location and retry (not banned)'
      );
      lb.style.cssText = `font-size:10px;padding:1px 6px;border-radius:4px;background:${ACC_TONE.warnBg};color:${ACC_TONE.warnFg};border:1px solid ${ACC_TONE.warnBorderColor};font-weight:600;`;
      lb.textContent = aT('出口地区受限', 'Region Restricted');
      titleLine.appendChild(lb);
    } else if (rowIsSecPol) {
      const sb = document.createElement('span');
      sb.setAttribute('data-agyplus-role', 'account-secpol-badge');
      sb.title = aT(
        '受组织安全策略限制，请联系所属组织管理员确认访问权限',
        'Restricted by organization security policy; check with your workspace administrator'
      );
      sb.style.cssText = `font-size:10px;padding:1px 6px;border-radius:4px;background:${ACC_TONE.warnBg};color:${ACC_TONE.warnFg};border:1px solid ${ACC_TONE.warnBorderColor};font-weight:600;`;
      sb.textContent = aT('组织策略受限', 'Org Policy');
      titleLine.appendChild(sb);
    } else if (rowIsTos) {
      const tb = document.createElement('span');
      tb.setAttribute('data-agyplus-role', 'account-tos-badge');
      tb.title =
        acc.statusMessage ||
        acc.quota?.statusMessage ||
        aT('账号已被上游风控受限，自动跳过刷新与推荐', 'Account restricted by upstream; skipped in quota checks & recommendations');
      tb.style.cssText = `font-size:10px;padding:1px 6px;border-radius:4px;background:${ACC_TONE.dangerBg};color:${ACC_TONE.dangerFg};border:1px solid ${ACC_TONE.dangerBorderColor};font-weight:600;`;
      tb.textContent = aT('风控受限', 'Restricted');
      titleLine.appendChild(tb);
    }

    // Inline editable label chip
    if (vaultState.editingLabelId === acc.id) {
      const lblInp = document.createElement('input');
      lblInp.type = 'text';
      lblInp.setAttribute('data-agyplus-role', 'account-label-input');
      lblInp.value = acc.label || '';
      lblInp.maxLength = 24;
      lblInp.placeholder = aT('输入备注…', 'Label…');
      lblInp.style.cssText =
        'width:96px;height:20px;padding:0 6px;border-radius:4px;border:1px solid var(--primary,#2563eb);background:var(--secondary);color:var(--foreground);font-size:11px;outline:none;';
      let committed = false;
      const commitLabel = async (save) => {
        if (committed) return;
        committed = true;
        vaultState.editingLabelId = '';
        if (save) {
          try {
            const nextVal = lblInp.value.trim();
            const res = await callAccountApi('/api/accounts/update', 'POST', {
              accountId: acc.id,
              patch: { label: nextVal },
              activeEmail: getHostLiveEmailHint()
            });
            applyVaultPayload(res);
          } catch {}
        }
        notifyAccountViewsUpdated();
      };
      lblInp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commitLabel(true);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          commitLabel(false);
        }
      });
      lblInp.addEventListener('blur', () => commitLabel(true));
      titleLine.appendChild(lblInp);
      requestAnimationFrame(() => {
        lblInp.focus();
        lblInp.select();
      });
    } else {
      const lblBtn = document.createElement('button');
      lblBtn.type = 'button';
      lblBtn.title = aT('编辑备注标签', 'Edit tag');
      lblBtn.style.cssText =
        'height:18px;padding:0 5px;border-radius:4px;border:1px dashed var(--border);background:rgba(148,163,184,0.10);color:var(--muted-foreground);font-size:10px;cursor:pointer;display:inline-flex;align-items:center;gap:3px;';
      lblBtn.innerHTML = acc.label
        ? `<span>${esc(acc.label)}</span>${ACC_ICON_EDIT_SVG}`
        : `<span>${esc(aT('+ 备注', '+ Tag'))}</span>`;
      if (acc.label) lblBtn.style.color = 'var(--foreground)';
      lblBtn.addEventListener('click', () => {
        vaultState.editingLabelId = acc.id;
        notifyAccountViewsUpdated();
      });
      titleLine.appendChild(lblBtn);
    }

    const emailLine = document.createElement('div');
    emailLine.style.cssText = 'display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap;';
    const emailSpan = document.createElement('span');
    emailSpan.setAttribute('data-agyplus-part', 'account-email');
    emailSpan.style.cssText =
      'font-size:11px;color:var(--muted-foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
    emailSpan.textContent = acc.email || '';
    emailLine.appendChild(emailSpan);

    const appendWarnMsg = (msg, tone = 'danger') => {
      const warnSpan = document.createElement('span');
      const color = tone === 'warn' ? ACC_TONE.warnFg : ACC_TONE.dangerFg;
      warnSpan.style.cssText = `display:inline-flex;align-items:center;gap:4px;font-size:11px;color:${color};font-weight:500;`;
      warnSpan.innerHTML = `${ACC_ICON_WARN_SVG}<span>${esc(msg)}</span>`;
      emailLine.appendChild(warnSpan);
    };

    if (rowIsLoc) {
      appendWarnMsg(
        aT(
          '出口地区暂不支持，请切换代理节点后刷新（非账号封禁）',
          'Proxy region unsupported — switch proxy location and refresh (not banned)'
        ),
        'warn'
      );
    } else if (rowIsSecPol) {
      appendWarnMsg(
        aT(
          '受组织安全策略限制，请联系管理员确认访问权限',
          'Restricted by organization security policy'
        ),
        'warn'
      );
    } else if (rowIsTos) {
      const reasonMsg = acc.statusMessage || acc.quota?.statusMessage || '';
      appendWarnMsg(
        reasonMsg || aT('账号已被上游风控受限', 'Account restricted by upstream')
      );
      if (rowAppealUrl) {
        const appealBtn = document.createElement('button');
        appealBtn.type = 'button';
        appealBtn.setAttribute('data-agyplus-role', 'account-appeal-btn');
        appealBtn.style.cssText = `height:18px;padding:0 7px;border-radius:4px;border:1px solid ${ACC_TONE.dangerBorderColor};background:${ACC_TONE.dangerBg};color:${ACC_TONE.dangerFg};font-size:10px;font-weight:600;cursor:pointer;`;
        appealBtn.textContent = aT('申诉', 'Appeal');
        appealBtn.addEventListener('click', () => openExternalUrlViaBridge(rowAppealUrl));
        emailLine.appendChild(appealBtn);
      }
      const clearTosBtn = document.createElement('button');
      clearTosBtn.type = 'button';
      clearTosBtn.disabled = vaultState.clearingTosId === acc.id;
      clearTosBtn.setAttribute('data-agyplus-role', 'account-clear-tos-btn');
      clearTosBtn.style.cssText =
        'height:18px;padding:0 7px;border-radius:4px;border:1px solid var(--border);background:var(--secondary);color:var(--foreground);font-size:10px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;gap:3px;';
      clearTosBtn.innerHTML = `${ACC_ICON_RESET_SVG}<span>${esc(
        vaultState.clearingTosId === acc.id
          ? aT('复位中…', 'Resetting…')
          : aT('已解除封禁？手动复位', 'Unbanned? Reset')
      )}</span>`;
      clearTosBtn.addEventListener('click', () => ctx.clearAccountTosStatus(acc.id));
      emailLine.appendChild(clearTosBtn);
    } else if (acc.quota && (acc.quota.status === 'validation_blocked' || acc.quota.status === 'forbidden')) {
      const forbidMsg =
        acc.quota.status === 'validation_blocked'
          ? aT('403 需验证账号', '403 Validation Required')
          : acc.quota.reason === 'SUBSCRIPTION_REQUIRED'
          ? aT('授权状态待核验，请刷新重试', 'License check needed; refresh to retry')
          : acc.quota.statusMessage || 'HTTP 403';
      appendWarnMsg(forbidMsg);
      if (acc.quota.status === 'validation_blocked' && acc.quota.appealUrl) {
        const appealBtn = document.createElement('button');
        appealBtn.type = 'button';
        appealBtn.style.cssText = `height:18px;padding:0 6px;border-radius:4px;border:1px solid ${ACC_TONE.dangerBorderColor};background:${ACC_TONE.dangerBg};color:${ACC_TONE.dangerFg};font-size:10px;cursor:pointer;`;
        appealBtn.textContent = aT('前往解除限制', 'Verify');
        appealBtn.addEventListener('click', () => openExternalUrlViaBridge(acc.quota.appealUrl));
        emailLine.appendChild(appealBtn);
      }
    } else if (acc.quota && acc.quota.status === 'expired') {
      appendWarnMsg(aT('授权已过期，请重新登录授权', 'Token expired; re-auth needed'));
    }

    metaCol.appendChild(titleLine);
    metaCol.appendChild(emailLine);
    idLeft.appendChild(avBox);
    idLeft.appendChild(metaCol);

    // Right action controls
    const actionsRight = document.createElement('div');
    actionsRight.style.cssText = 'display:flex;align-items:center;gap:5px;flex-shrink:0;';

    const swBtn = document.createElement('button');
    swBtn.type = 'button';
    const isSwitchingThis = vaultState.switchingId === acc.id;
    swBtn.disabled = isScopeAlreadyActive || Boolean(vaultState.switchingId);
    swBtn.style.cssText = `height:26px;padding:0 10px;border-radius:7px;font-size:11px;font-weight:600;cursor:${
      swBtn.disabled ? 'default' : 'pointer'
    };border:1px solid ${
      isScopeAlreadyActive ? ACC_TONE.successBorderColor : 'var(--border)'
    };background:${
      isScopeAlreadyActive ? ACC_TONE.successBg : 'var(--secondary)'
    };color:${isScopeAlreadyActive ? ACC_TONE.successFg : 'var(--foreground)'};`;
    swBtn.textContent = isSwitchingThis
      ? aT('切换中…', 'Switching…')
      : isScopeAlreadyActive
      ? aT('使用中', 'Active')
      : aT('切换', 'Switch');
    swBtn.addEventListener('click', () => {
      if (!isScopeAlreadyActive) {
        ctx.triggerSeamlessAccountSwitch(acc.id, scope);
      }
    });
    actionsRight.appendChild(swBtn);

    const mkIconBtn = (svgHtml, tip, onClick, activeTint = '') => {
      const b = document.createElement('button');
      b.type = 'button';
      b.title = tip;
      b.style.cssText = `width:26px;height:26px;border-radius:7px;border:1px solid var(--border);background:transparent;color:${
        activeTint || 'var(--muted-foreground)'
      };display:inline-flex;align-items:center;justify-content:center;cursor:pointer;`;
      b.innerHTML = svgHtml;
      b.addEventListener('mouseenter', () => {
        b.style.background = 'var(--secondary)';
        if (!activeTint) b.style.color = 'var(--foreground)';
      });
      b.addEventListener('mouseleave', () => {
        b.style.background = 'transparent';
        if (!activeTint) b.style.color = 'var(--muted-foreground)';
      });
      b.addEventListener('click', onClick);
      return b;
    };

    const isRefreshingThis = vaultState.refreshingId === acc.id;
    actionsRight.appendChild(
      mkIconBtn(
        `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>`,
        isRefreshingThis ? aT('刷新中…', 'Refreshing…') : aT('刷新此账号配额', 'Refresh quota'),
        () => ctx.refreshAllVaultQuotas(acc.id),
        isRefreshingThis ? ACC_TONE.accentFg : ''
      )
    );

    const isLaunchingThis = vaultState.launchingIsolatedId === acc.id;
    const isolatedBtn = mkIconBtn(
      ACC_ICON_LAUNCH_SVG,
      isLaunchingThis
        ? aT('正在启动隔离实例…', 'Launching isolated instance…')
        : aT('隔离多开启动 (CLI / 桌面)', 'Launch Isolated Instance (CLI / Desktop)'),
      (e) => {
        e.stopPropagation();
        openIsolatedLaunchMenu(isolatedBtn, acc);
      },
      isLaunchingThis ? ACC_TONE.accentFg : ''
    );
    isolatedBtn.setAttribute('data-agyplus-role', 'account-launch-isolated-btn');
    actionsRight.appendChild(isolatedBtn);

    actionsRight.appendChild(
      mkIconBtn(
        acc.disabled
          ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>`
          : `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`,
        acc.disabled
          ? aT('恢复参与推荐与刷新', 'Resume recommendation')
          : aT('暂停参与推荐与刷新', 'Pause recommendation'),
        async () => {
          try {
            const res = await callAccountApi('/api/accounts/update', 'POST', {
              accountId: acc.id,
              patch: { disabled: !acc.disabled },
              activeEmail: getHostLiveEmailHint()
            });
            applyVaultPayload(res);
            notifyAccountViewsUpdated();
          } catch (err) {
            setBanner('err', err.message || String(err));
          }
        },
        acc.disabled ? ACC_TONE.warnFg : ''
      )
    );

    const isArmedDel =
      vaultState.confirmDeleteId === acc.id && Date.now() < vaultState.confirmDeleteUntil;
    if (isArmedDel) {
      const cfmBtn = document.createElement('button');
      cfmBtn.type = 'button';
      cfmBtn.style.cssText = `height:26px;padding:0 8px;border-radius:7px;border:1px solid ${ACC_TONE.dangerBorderColor};background:${ACC_TONE.dangerBg};color:${ACC_TONE.dangerFg};font-size:11px;font-weight:600;cursor:pointer;`;
      cfmBtn.textContent = aT('确认移除?', 'Confirm?');
      cfmBtn.addEventListener('click', async () => {
        vaultState.confirmDeleteId = '';
        vaultState.confirmDeleteUntil = 0;
        try {
          const res = await callAccountApi('/api/accounts/delete', 'POST', {
            accountId: acc.id,
            activeEmail: getHostLiveEmailHint()
          });
          applyVaultPayload(res);
          setBanner('ok', aT(`已从保险库移除 ${acc.email}`, `Removed ${acc.email} from vault`));
        } catch (err) {
          setBanner('err', err.message || String(err));
        }
      });
      actionsRight.appendChild(cfmBtn);
    } else {
      actionsRight.appendChild(
        mkIconBtn(
          `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`,
          aT('从列表移除（不退出当前登录）', 'Remove from vault'),
          () => {
            vaultState.confirmDeleteId = acc.id;
            vaultState.confirmDeleteUntil = Date.now() + 3500;
            notifyAccountViewsUpdated();
          }
        )
      );
    }

    topRow.appendChild(idLeft);
    topRow.appendChild(actionsRight);
    accCard.appendChild(topRow);

    // Dual-pool 5h + Weekly Quota Grid
    const q = applyClientQuotaRollover(
      isDesktopCur
        ? convertLiveGroupsToQuotaShape(
            typeof ctx.getCachedQuotaData === 'function' ? ctx.getCachedQuotaData() : null,
            acc.quota,
            acc.email
          )
        : acc.quota
    );
    const gridWrap = document.createElement('div');
    gridWrap.style.cssText =
      'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;';
    gridWrap.innerHTML =
      renderPoolMetricCardHtml(
        'Gemini',
        q ? q.gemini5hPct : null,
        q ? q.gemini5hResetMs : 0,
        q ? q.geminiWeekPct : null,
        q ? q.geminiWeekResetMs : 0,
        q ? q.geminiEffectivePct : null,
        false,
        Boolean(q && (q.gemini5hDisabled || q.geminiFiveHourDisabled))
      ) +
      renderPoolMetricCardHtml(
        'Claude / GPT',
        q ? q.claude5hPct : null,
        q ? q.claude5hResetMs : 0,
        q ? q.claudeWeekPct : null,
        q ? q.claudeWeekResetMs : 0,
        q ? q.claudeEffectivePct : null,
        false,
        Boolean(q && (q.claude5hDisabled || q.claudeFiveHourDisabled))
      );
    accCard.appendChild(gridWrap);
    cardsStack.appendChild(accCard);
  }

  listSec.appendChild(cardsStack);
  sections.appendChild(listSec);

  // Secondary section: Switch Scope & Session Preferences (kept below account matrix so switching stays primary)
  if (typeof ui.createRow === 'function') {
    const prefSec =
      typeof ui.createSection === 'function'
        ? ui.createSection(aT('切换与偏好', 'Switch & Preferences'))
        : (() => {
            const sec = document.createElement('div');
            sec.className = 'space-y-2';
            const h3 = document.createElement('h3');
            h3.className = 'm-0 text-sm font-medium text-foreground';
            h3.textContent = aT('切换与偏好', 'Switch & Preferences');
            const card = document.createElement('div');
            card.className =
              'agy-card bg-transparent rounded-xl border border-border overflow-hidden divide-y divide-border';
            sec.appendChild(h3);
            sec.appendChild(card);
            return { sec, card };
          })();

    const scopeGroup = document.createElement('div');
    scopeGroup.setAttribute('role', 'group');
    scopeGroup.className = GROUP_WRAP_CLS;
    for (const opt of [
      { value: 'both', label: aT('桌面 + CLI', 'Desktop + CLI') },
      { value: 'desktop', label: aT('仅桌面端', 'Desktop Only') },
      { value: 'cli', label: aT('仅 CLI', 'CLI Only') }
    ]) {
      const active = vaultState.switchScope === opt.value;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = GROUP_ITEM_CLS;
      b.setAttribute('aria-pressed', String(active));
      if (active) b.setAttribute('data-pressed', '');
      b.textContent = opt.label;
      b.addEventListener('click', () => {
        vaultState.switchScope = opt.value;
        notifyAccountViewsUpdated();
      });
      scopeGroup.appendChild(b);
    }

    prefSec.card.appendChild(
      ui.createRow(
        aT('默认切号作用范围', 'Switch Target Scope'),
        scopeGroup,
        aT(
          '可同时热切桌面端与 CLI，或仅切换 CLI 凭证',
          'Switch Desktop + CLI together, or CLI credentials only'
        )
      )
    );

    if (typeof ui.createSwitch === 'function') {
      const sharedEnabled = ctx.state.sharedBrowserSessionEnabled !== false;
      const sw = ui.createSwitch(sharedEnabled, (next) => {
        ctx.updateSetting({ sharedBrowserSessionEnabled: next });
        notifyAccountViewsUpdated();
      });
      sw.setAttribute('data-agyplus-role', 'shared-browser-switch');

      prefSec.card.appendChild(
        ui.createRow(
          aT('共享内置浏览器登录态', 'Shared Browser Sign-In'),
          sw,
          aT(
            '切号后内置浏览器保持网站登录态与历史记录',
            'Keep built-in browser site sessions across switches'
          )
        )
      );

      const isGatewayClient = Boolean(window.__AGYPLUS_GATEWAY_ACTIVE__);
      const lowQuotaCtrl =
        isGatewayClient && typeof ui.createHostControlledBadge === 'function'
          ? ui.createHostControlledBadge()
          : ui.createSwitch(ctx.state.quotaSwitchBannerEnabled !== false, (next) => {
              ctx.updateSetting({ quotaSwitchBannerEnabled: next });
              notifyAccountViewsUpdated();
            });
      prefSec.card.appendChild(
        ui.createRow(
          aT('配额不足时推荐切换最佳账号', 'Suggest Account Switch on Low Quota'),
          lowQuotaCtrl,
          aT(
            '当前池余量低于 15% 时提示一键热切最佳账号',
            'Recommend best account when pool quota drops below 15%'
          )
        )
      );
    }

    sections.appendChild(prefSec.sec);
  }

  container.appendChild(root);

  if (!vaultState.loaded && !vaultState.loading) {
    ctx.fetchVaultAccounts(true).then(() => {
      maybeTriggerOnOpenStaleQuotaRefresh();
      ensureWeeklyCatchupWatcher();
    });
  } else {
    maybeTriggerOnOpenStaleQuotaRefresh();
    ensureWeeklyCatchupWatcher();
  }
};

if (ctx.hostMode !== 'web') {
  ctx.syncSharedBrowserPartition();
  let hookRetryCount = 0;
  const hookRetryTimer = !window.__AGYPLUS_BROWSER_PARTITION_HOOKED__
    ? setInterval(() => {
        hookRetryCount += 1;
        if (ctx.ensureSharedBrowserPartitionHook() || hookRetryCount >= 25) {
          clearInterval(hookRetryTimer);
          ctx.syncSharedBrowserPartition();
        }
      }, 150)
    : null;
  window.__AGYPLUS_OPT_CLEANUPS__ = window.__AGYPLUS_OPT_CLEANUPS__ || [];
  if (hookRetryTimer) {
    window.__AGYPLUS_OPT_CLEANUPS__.push(() => clearInterval(hookRetryTimer));
  }
}

if (ctx.hostMode !== 'web' && ctx.state && ctx.state.bridgePort) {
  if (vaultState.pendingSwitch && vaultState.pendingSwitch.accountId) {
    startPendingSwitchWatcher();
  }
  if (vaultState.loaded) {
    notifyAccountViewsUpdated();
  }
  const warmTimer = setTimeout(() => {
    if (!ctx.state.nativePreviewMode && !vaultState.loaded && typeof ctx.fetchVaultAccounts === 'function') {
      ctx.fetchVaultAccounts(false);
    }
  }, 1500);
  window.__AGYPLUS_OPT_CLEANUPS__ = window.__AGYPLUS_OPT_CLEANUPS__ || [];
  window.__AGYPLUS_OPT_CLEANUPS__.push(() => {
    clearTimeout(warmTimer);
    stopPendingSwitchWatcher();
    stopWeeklyCatchupWatcher();
    closeIsolatedLaunchMenu();
    closeSwitchGuardModal();
    ctx.closeAccountPopover?.();
    clearAccountSwitchToast();
  });
}
