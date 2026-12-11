const ENTRY_BTN_ATTR = 'entry-btn';
const MODAL_ATTR = 'settings-modal';
const ACCOUNT_POPOVER_ATTR = 'account-popover';
const KNOWN_ACCOUNTS_KEY = 'agyplus_known_accounts_v1';

const APPEARANCE_DEFAULTS = {
  fontSize: 14,
  codeFontSize: 13,
  customChatWidthEnabled: false,
  customChatWidthPx: 960,
  colorMode: 'off',
  codeSyntaxTheme: 'default',
  compactMode: false,
  stickyCodeHeader: true,
  codeBlockWordWrap: false,
  collapseLongCodeBlocks: false,
  codeBlockActionsEnabled: true,
  streamerPrivacyMode: false
};

const RESET_ICON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`;
const NATIVE_COMPARE_ICON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="shrink-0"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="12" y1="3" x2="12" y2="21"/></svg>`;
const UI_ICONS = {
  info: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
  refresh: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>`,
  clean: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>`,
  folder: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`,
  chevronDown: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`,
  chevronUp: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>`,
  eye: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
  eyeOff: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`
};

let agyLogoUidSeq = 0;
function getAgyPlusLogoSvg(size = 18, monochrome = false) {
  const uid = `agyplus-knot-${++agyLogoUidSeq}`;
  if (monochrome) {
    return `<svg width="${size}" height="${size}" viewBox="30 30 196 196" fill="none" xmlns="http://www.w3.org/2000/svg" class="shrink-0" style="color:var(--foreground);opacity:0.86;"><defs><clipPath id="${uid}-vo"><rect x="82" y="52" width="46" height="76"/><rect x="128" y="128" width="46" height="76"/></clipPath></defs><rect x="105" y="46" width="46" height="164" rx="23" fill="none" stroke="currentColor" stroke-width="24" opacity="0.58"/><rect x="46" y="105" width="164" height="46" rx="23" fill="none" stroke="currentColor" stroke-width="24" opacity="0.92"/><g clip-path="url(#${uid}-vo)"><rect x="105" y="46" width="46" height="164" rx="23" fill="none" stroke="currentColor" stroke-width="24" opacity="0.92"/></g></svg>`;
  }
  if (size <= 16) {
    // Crisp lightweight vector-gradient knot for 16px sidebar icons (no feGaussianBlur compositing cost or subpixel haze)
    return `<svg width="${size}" height="${size}" viewBox="30 30 196 196" fill="none" xmlns="http://www.w3.org/2000/svg" class="shrink-0"><defs><linearGradient id="${uid}-vg" x1="128" y1="44" x2="128" y2="212" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#00B95C"/><stop offset="48%" stop-color="#3186FF"/><stop offset="100%" stop-color="#2563EB"/></linearGradient><linearGradient id="${uid}-hg" x1="44" y1="128" x2="212" y2="128" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#3186FF"/><stop offset="52%" stop-color="#FBBC04"/><stop offset="100%" stop-color="#FC413D"/></linearGradient><clipPath id="${uid}-vo"><rect x="82" y="52" width="46" height="76"/><rect x="128" y="128" width="46" height="76"/></clipPath></defs><rect x="105" y="46" width="46" height="164" rx="23" fill="none" stroke="url(#${uid}-vg)" stroke-width="26"/><rect x="46" y="105" width="164" height="46" rx="23" fill="none" stroke="url(#${uid}-hg)" stroke-width="26"/><g clip-path="url(#${uid}-vo)"><rect x="105" y="46" width="46" height="164" rx="23" fill="none" stroke="url(#${uid}-vg)" stroke-width="26"/></g></svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="30 30 196 196" fill="none" xmlns="http://www.w3.org/2000/svg" class="shrink-0" style="filter: drop-shadow(0 1px 2.5px rgba(15, 23, 42, 0.28));"><defs><mask id="${uid}-vm" maskUnits="userSpaceOnUse" x="0" y="0" width="256" height="256"><rect width="256" height="256" fill="#000"/><rect x="105" y="46" width="46" height="164" rx="23" fill="none" stroke="#fff" stroke-width="25"/></mask><mask id="${uid}-hm" maskUnits="userSpaceOnUse" x="0" y="0" width="256" height="256"><rect width="256" height="256" fill="#000"/><rect x="46" y="105" width="164" height="46" rx="23" fill="none" stroke="#fff" stroke-width="25"/></mask><clipPath id="${uid}-vo"><rect x="82" y="52" width="46" height="76"/><rect x="128" y="128" width="46" height="76"/></clipPath><filter id="${uid}-mb" filterUnits="userSpaceOnUse" x="-24" y="-24" width="304" height="304" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="17"/></filter><filter id="${uid}-oc" filterUnits="userSpaceOnUse" x="0" y="0" width="256" height="256"><feGaussianBlur stdDeviation="5"/></filter></defs><g mask="url(#${uid}-vm)"><rect width="256" height="256" fill="#3186FF"/><g filter="url(#${uid}-mb)"><ellipse cx="104" cy="58" rx="36" ry="42" fill="#00B95C"/><ellipse cx="150" cy="56" rx="34" ry="30" fill="#FFE432"/><ellipse cx="156" cy="92" rx="26" ry="26" fill="#FFE432"/><ellipse cx="102" cy="122" rx="28" ry="36" fill="#2584FF"/><ellipse cx="154" cy="148" rx="28" ry="34" fill="#38BDF8"/><ellipse cx="150" cy="204" rx="36" ry="30" fill="#2563EB"/><ellipse cx="104" cy="194" rx="34" ry="38" fill="#749BFF"/></g><polygon points="88,102 120,70 120,151 88,151" fill="#2563EB" opacity="0.78"/><polygon points="136,105 168,105 168,158 136,190" fill="#38BDF8" opacity="0.72"/><g filter="url(#${uid}-oc)" fill="#02050E" opacity="0.72"><rect x="132" y="90" width="38" height="30"/><rect x="86" y="136" width="38" height="30"/></g></g><g mask="url(#${uid}-hm)"><rect width="256" height="256" fill="#3186FF"/><g filter="url(#${uid}-mb)"><ellipse cx="60" cy="128" rx="40" ry="44" fill="#749BFF"/><ellipse cx="108" cy="152" rx="34" ry="24" fill="#3186FF"/><ellipse cx="148" cy="104" rx="38" ry="24" fill="#FBBC04"/><ellipse cx="198" cy="108" rx="32" ry="28" fill="#FF8C24"/><ellipse cx="206" cy="146" rx="34" ry="30" fill="#FC413D"/><ellipse cx="164" cy="154" rx="32" ry="24" fill="#FC413D"/></g><polygon points="105,88 158,88 190,120 105,120" fill="#FBBC04" opacity="0.78"/><polygon points="66,136 151,136 151,168 98,168" fill="#2563EB" opacity="0.78"/><g filter="url(#${uid}-oc)" fill="#02050E" opacity="0.72"><rect x="90" y="86" width="30" height="38"/><rect x="136" y="132" width="30" height="38"/></g></g><g clip-path="url(#${uid}-vo)"><g mask="url(#${uid}-vm)"><rect width="256" height="256" fill="#3186FF"/><g filter="url(#${uid}-mb)"><ellipse cx="104" cy="58" rx="36" ry="42" fill="#00B95C"/><ellipse cx="150" cy="56" rx="34" ry="30" fill="#FFE432"/><ellipse cx="156" cy="92" rx="26" ry="26" fill="#FFE432"/><ellipse cx="102" cy="122" rx="28" ry="36" fill="#2584FF"/><ellipse cx="154" cy="148" rx="28" ry="34" fill="#38BDF8"/><ellipse cx="150" cy="204" rx="36" ry="30" fill="#2563EB"/><ellipse cx="104" cy="194" rx="34" ry="38" fill="#749BFF"/></g><polygon points="88,102 120,70 120,151 88,151" fill="#2563EB" opacity="0.78"/><polygon points="136,105 168,105 168,158 136,190" fill="#38BDF8" opacity="0.72"/></g></g></svg>`;
}

function isAccentColorActive() {
  return (ctx.state && ctx.state.colorMode ? ctx.state.colorMode : 'off') !== 'off';
}

function applyBrandTitleStyle(el, colorful) {
  if (!el || !el.style) return;
  if (colorful) {
    el.style.background =
      'linear-gradient(90deg, #3186ff 0%, #00b95c 38%, #f59e0b 72%, #fc413d 100%)';
    el.style.webkitBackgroundClip = 'text';
    el.style.webkitTextFillColor = 'transparent';
    el.style.color = '';
  } else {
    el.style.background = 'none';
    el.style.webkitBackgroundClip = '';
    el.style.webkitTextFillColor = '';
    el.style.color = 'var(--foreground)';
  }
}

// Note: Do NOT add bg-transparent to GROUP_ITEM_CLS or nav items;
// in Antigravity's CSS bundle, .bg-transparent overrides .data-[pressed]:bg-secondary and .bg-sidebar-secondary.
const GROUP_WRAP_CLS =
  'inline-flex items-center rounded-lg border border-border bg-secondary/20 p-0.5 gap-0.5 select-none h-8';
const GROUP_ITEM_CLS =
  'inline-flex items-center justify-center transition-colors text-secondary-foreground outline-none cursor-pointer border-none shrink-0 select-none h-full hover:text-foreground data-[pressed]:bg-secondary data-[pressed]:text-foreground disabled:opacity-50 disabled:pointer-events-none text-xs px-2 rounded-md gap-1.5 tabular-nums';

const VALID_TABS = [
  'general',
  'accounts',
  'workspace',
  'agent',
  'web',
  'labs',
  'system'
];

function normalizeTabId(rawTab) {
  const id = String(rawTab || '').trim();
  if (id === 'appearance') return 'general';
  if (id === 'composer' || id === 'conversations' || id === 'monitor' || id === 'efficiency') {
    return 'workspace';
  }
  return VALID_TABS.includes(id) ? id : 'general';
}

let activeTab = normalizeTabId(window.__AGYPLUS_ACTIVE_TAB__ || 'general');

function isZh() {
  return ctx.state.language !== 'en-US';
}

function t(zh, en) {
  return isZh() ? zh : en;
}

function isAppearanceModified() {
  const s = ctx.state;
  return (
    s.fontSize !== APPEARANCE_DEFAULTS.fontSize ||
    s.codeFontSize !== APPEARANCE_DEFAULTS.codeFontSize ||
    Boolean(s.customChatWidthEnabled) !== APPEARANCE_DEFAULTS.customChatWidthEnabled ||
    (s.customChatWidthEnabled && s.customChatWidthPx !== APPEARANCE_DEFAULTS.customChatWidthPx) ||
    (s.colorMode || 'off') !== APPEARANCE_DEFAULTS.colorMode ||
    (s.codeSyntaxTheme || 'default') !== APPEARANCE_DEFAULTS.codeSyntaxTheme ||
    Boolean(s.compactMode) !== APPEARANCE_DEFAULTS.compactMode ||
    (s.stickyCodeHeader !== false) !== APPEARANCE_DEFAULTS.stickyCodeHeader ||
    Boolean(s.codeBlockWordWrap) !== APPEARANCE_DEFAULTS.codeBlockWordWrap ||
    Boolean(s.collapseLongCodeBlocks) !== APPEARANCE_DEFAULTS.collapseLongCodeBlocks ||
    (s.codeBlockActionsEnabled !== false) !== APPEARANCE_DEFAULTS.codeBlockActionsEnabled ||
    Boolean(s.streamerPrivacyMode) !== APPEARANCE_DEFAULTS.streamerPrivacyMode
  );
}

function syncAppearanceHeaderResetBtn() {
  const btn = document.querySelector('[data-agyplus-role="appearance-reset-all"]');
  if (!btn) return;
  const dirty = isAppearanceModified();
  btn.style.visibility = dirty ? 'visible' : 'hidden';
  btn.style.opacity = dirty ? '1' : '0';
  btn.style.pointerEvents = dirty ? 'auto' : 'none';
}

function getKnownAccounts() {
  try {
    const raw = localStorage.getItem(KNOWN_ACCOUNTS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveKnownAccount(user) {
  if (!user || (!user.email && !user.name)) return;
  const email = String(user.email || '').trim();
  const name = String(user.name || email || '').trim();
  if (!email && !name) return;
  const list = getKnownAccounts();
  const key = email || name;
  const entry = {
    key,
    name,
    email,
    profilePictureUrl: user.profilePictureUrl || '',
    tierDescription: user.userTier?.description || user.tierDescription || '',
    lastActiveAt: Date.now()
  };
  const filtered = list.filter((item) => (item.email || item.name) !== key);
  filtered.unshift(entry);
  try {
    localStorage.setItem(KNOWN_ACCOUNTS_KEY, JSON.stringify(filtered.slice(0, 8)));
  } catch {}
}

function extractReduxUserAndAuth(st) {
  if (!st || typeof st !== 'object') return { user: null, authState: 'signedOut' };
  let u = null;
  if (st.userStatus && typeof st.userStatus === 'object') {
    if (st.userStatus.email || st.userStatus.name || st.userStatus.profilePictureUrl) {
      u = st.userStatus;
    } else if (st.userStatus.userStatus && typeof st.userStatus.userStatus === 'object') {
      u = st.userStatus.userStatus;
    }
  }
  let aState = '';
  if (st.authState && typeof st.authState === 'object') {
    aState = st.authState.current?.state || st.authState.state || '';
  }
  if (!aState && u && (u.email || u.name)) {
    aState = 'signedIn';
  }
  return { user: u, authState: aState || 'signedOut' };
}

function getUserAccountInfo() {
  const { store, authService } =
    typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : {};
  let user = null;
  let authState = 'signedOut';
  let storeHydrated = false;
  if (store && typeof store.getState === 'function') {
    if (!ctx._storeSubscribed && typeof store.subscribe === 'function') {
      ctx._storeSubscribed = true;
      if (typeof window.__AGYPLUS_STORE_UNSUB__ === 'function') {
        try {
          window.__AGYPLUS_STORE_UNSUB__();
        } catch {}
        delete window.__AGYPLUS_STORE_UNSUB__;
      }
      let lastSig = '';
      let lastReduxEmail = '';
      const unsubStore = store.subscribe(() => {
        try {
          const parsed = extractReduxUserAndAuth(store.getState());
          const u = parsed.user;
          const rawPic = u?.profilePictureUrl ? String(u.profilePictureUrl) : '';
          const picSig = rawPic ? `${rawPic.length}:${rawPic.slice(-36)}` : '';
          const nextEmail = String(u?.email || '').trim().toLowerCase();
          const sig = `${parsed.authState}|${nextEmail}|${u?.name || ''}|${picSig}`;
          if (nextEmail && lastReduxEmail && nextEmail !== lastReduxEmail) {
            lastReduxEmail = nextEmail;
            if (typeof ctx.handleHostAccountChanged === 'function') {
              ctx.handleHostAccountChanged(nextEmail);
            }
          } else if (nextEmail && !lastReduxEmail) {
            lastReduxEmail = nextEmail;
          } else if (
            !nextEmail &&
            lastReduxEmail &&
            parsed.authState !== 'signedIn' &&
            parsed.authState !== 'uninitialized'
          ) {
            lastReduxEmail = '';
            if (typeof ctx.handleHostAccountChanged === 'function') {
              ctx.handleHostAccountChanged('');
            }
          }
          if (sig !== lastSig) {
            lastSig = sig;
            if (typeof ctx.syncAccountTriggerPill === 'function') {
              ctx.syncAccountTriggerPill();
            } else if (typeof ctx.refreshEntryButton === 'function') {
              ctx.refreshEntryButton();
            }
            if (typeof ctx.notifyAccountViewsUpdated === 'function') {
              ctx.notifyAccountViewsUpdated();
            }
          }
        } catch {}
      });
      if (typeof unsubStore === 'function') {
        window.__AGYPLUS_STORE_UNSUB__ = unsubStore;
        window.__AGYPLUS_OPT_CLEANUPS__ = window.__AGYPLUS_OPT_CLEANUPS__ || [];
        window.__AGYPLUS_OPT_CLEANUPS__.push(() => {
          try {
            unsubStore();
          } catch {}
          if (window.__AGYPLUS_STORE_UNSUB__ === unsubStore) {
            delete window.__AGYPLUS_STORE_UNSUB__;
          }
        });
      }
    }
    try {
      const parsed = extractReduxUserAndAuth(store.getState());
      user = parsed.user;
      authState = parsed.authState;
      storeHydrated = true;
    } catch {}
  }

  const hostExplicitlySignedOut =
    storeHydrated && authState !== 'signedIn' && authState !== 'uninitialized' && !user?.email;
  const vaultAccs = window.__AGYPLUS_VAULT_STATE__?.accounts;
  if (Array.isArray(vaultAccs) && vaultAccs.length > 0) {
    const userEmail = String(user?.email || '').trim().toLowerCase();
    if (user && (userEmail || user.name)) {
      const sameEmailAcc = userEmail
        ? vaultAccs.find((a) => String(a.email || '').trim().toLowerCase() === userEmail)
        : null;
      if (!user.profilePictureUrl && sameEmailAcc?.picture) {
        user = { ...user, profilePictureUrl: sameEmailAcc.picture };
      }
    } else if (!hostExplicitlySignedOut) {
      const activeAcc = vaultAccs.find((a) => a.activeInDesktop);
      if (activeAcc && (activeAcc.email || activeAcc.name)) {
        user = {
          name: activeAcc.name || activeAcc.email,
          email: activeAcc.email || '',
          profilePictureUrl: activeAcc.picture || '',
          userTier: activeAcc.tierName ? { description: activeAcc.tierName } : undefined
        };
        authState = 'signedIn';
      }
    }
  }

  if (user && (user.email || user.name)) {
    saveKnownAccount(user);
  }
  return { user, authState, store, authService };
}

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeAvatarUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s) || /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(s)) {
    return escapeHtml(s);
  }
  return '';
}

function renderAvatarHtml(user, sizePx = 18) {
  const name = (user && (user.name || user.email)) || '?';
  const initial = escapeHtml(name.trim().charAt(0).toUpperCase() || 'U');
  const rawPic = user ? user.profilePictureUrl || user.picture || '' : '';
  const safeAvatar = rawPic ? sanitizeAvatarUrl(rawPic) : '';
  if (safeAvatar) {
    return `<img src="${safeAvatar}" alt="" style="width:${sizePx}px;height:${sizePx}px;border-radius:9999px;object-fit:cover;display:block;" class="shrink-0" />`;
  }
  const fontSize = Math.max(9, Math.round(sizePx * 0.52));
  return `<span style="width:${sizePx}px;height:${sizePx}px;border-radius:9999px;background:linear-gradient(135deg,#3186ff,#8b5cf6);color:#fff;font-size:${fontSize}px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;line-height:1;" class="shrink-0">${initial}</span>`;
}

ctx.getUserAccountInfo = getUserAccountInfo;
ctx.escapeHtml = escapeHtml;
ctx.sanitizeAvatarUrl = sanitizeAvatarUrl;
ctx.renderAvatarHtml = renderAvatarHtml;

function cleanupLegacyAccountPopoverKeydown() {
  if (window.__AGYPLUS_LEGACY_ACC_POP_KEYDOWN__) {
    window.removeEventListener('keydown', window.__AGYPLUS_LEGACY_ACC_POP_KEYDOWN__, true);
    delete window.__AGYPLUS_LEGACY_ACC_POP_KEYDOWN__;
  }
}

ctx.closeAccountPopover = function closeAccountPopover() {
  cleanupLegacyAccountPopoverKeydown();
  const pop = document.querySelector(`[data-agyplus-ext="${ACCOUNT_POPOVER_ATTR}"]`);
  if (pop) pop.remove();
};

ctx.openLegacyAccountPopover = function openLegacyAccountPopover(anchorEl) {
  ctx.closeAccountPopover();
  const { user, authState, store, authService } = getUserAccountInfo();
  const isSignedIn = Boolean(user && (user.email || user.name)) || authState === 'signedIn';
  const colorful = isAccentColorActive();

  const overlay = document.createElement('div');
  overlay.setAttribute('data-agyplus-ext', ACCOUNT_POPOVER_ATTR);
  overlay.setAttribute('translate', 'no');
  overlay.className = 'fixed inset-0 z-[5100]';
  overlay.style.webkitAppRegion = 'no-drag';

  const legacyWidth = Math.min(368, Math.max(296, (window.innerWidth || 1024) - 24));
  const card = document.createElement('div');
  card.setAttribute('data-browser-occluder', 'true');
  card.className =
    'fixed bg-background text-foreground rounded-xl border border-border shadow-2xl overflow-hidden flex flex-col select-none animate-modalScaleIn';
  card.style.width = `${legacyWidth}px`;
  card.style.maxHeight = 'calc(100vh - 24px)';
  card.style.fontSize = '13px';
  card.style.zIndex = '5101';

  const rect = anchorEl ? anchorEl.getBoundingClientRect() : { left: 16, top: window.innerHeight - 80, bottom: window.innerHeight - 48 };
  const bottomOffset = Math.max(12, window.innerHeight - rect.top + 6);
  const leftOffset = Math.max(12, Math.min(window.innerWidth - legacyWidth - 12, rect.left));
  card.style.bottom = `${bottomOffset}px`;
  card.style.left = `${leftOffset}px`;

  const profileSec = document.createElement('div');
  profileSec.className = 'p-3 border-b border-border flex items-center gap-2.5';
  profileSec.style.background = colorful
    ? 'linear-gradient(135deg, color-mix(in srgb, var(--agyplus-accent, #3186ff) 10%, transparent) 0%, color-mix(in srgb, var(--agyplus-purple, #8b5cf6) 6%, transparent) 100%)'
    : 'color-mix(in srgb, var(--secondary) 28%, transparent)';

  const avatarWrap = document.createElement('div');
  avatarWrap.className = 'shrink-0 relative flex items-center justify-center';
  avatarWrap.innerHTML = renderAvatarHtml(user, 36);

  const infoCol = document.createElement('div');
  infoCol.className = 'min-w-0 flex-1 flex flex-col gap-0.5';

  const nameRow = document.createElement('div');
  nameRow.className = 'flex items-center gap-1.5 min-w-0';

  const nameSpan = document.createElement('span');
  nameSpan.className = 'text-sm font-medium text-foreground truncate';
  nameSpan.textContent = isSignedIn ? user?.name || user?.email || 'User' : t('未登录', 'Not Signed In');
  nameRow.appendChild(nameSpan);

  const tierText = user?.userTier?.description || '';
  if (tierText) {
    const tierBadge = document.createElement('span');
    tierBadge.className = 'text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0';
    tierBadge.style.background =
      'color-mix(in srgb, var(--agyplus-accent, var(--primary, #3186ff)) 14%, transparent)';
    tierBadge.style.color = 'var(--agyplus-accent, var(--primary, #3186ff))';
    tierBadge.textContent = tierText.replace(/^Google AI\s+/i, '');
    nameRow.appendChild(tierBadge);
  }
  infoCol.appendChild(nameRow);

  if (user?.email) {
    const emailSpan = document.createElement('span');
    emailSpan.setAttribute('data-agyplus-part', 'account-email');
    emailSpan.className = 'text-xs text-muted-foreground truncate';
    emailSpan.textContent = user.email;
    infoCol.appendChild(emailSpan);
  }

  profileSec.appendChild(avatarWrap);
  profileSec.appendChild(infoCol);
  const isWebHost = ctx.hostMode === 'web';
  if (isWebHost && (!isSignedIn || typeof ctx.renderMiniQuotaSection !== 'function')) {
    profileSec.classList.remove('border-b', 'border-border');
  }
  card.appendChild(profileSec);

  if (isSignedIn && typeof ctx.renderMiniQuotaSection === 'function') {
    const quotaSlot = document.createElement('div');
    quotaSlot.setAttribute('data-agyplus-role', 'account-quota-slot');
    card.appendChild(quotaSlot);
    ctx.renderMiniQuotaSection(quotaSlot);
    if (isWebHost) {
      quotaSlot.style.borderBottom = 'none';
      if (quotaSlot.firstElementChild) {
        quotaSlot.firstElementChild.classList.remove('border-b', 'border-border');
        quotaSlot.firstElementChild.style.borderBottom = 'none';
      }
    }
  }

  if (!isWebHost) {
    const known = getKnownAccounts();
    if (known.length > 0) {
      const listWrap = document.createElement('div');
      listWrap.className = 'p-1.5 border-b border-border flex flex-col gap-0.5 overflow-y-auto';
      listWrap.style.maxHeight = '148px';
      const curKey = (user && (user.email || user.name)) || '';

      for (const acc of known) {
        const accKey = acc.email || acc.name;
        const isCurrent = isSignedIn && accKey === curKey;
        const row = document.createElement('div');
        row.className =
          'flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-secondary/60 transition-colors cursor-pointer';
        row.innerHTML = `${renderAvatarHtml(acc, 20)}<div class="min-w-0 flex-1 flex flex-col"><span class="text-xs font-medium text-foreground truncate">${escapeHtml(acc.name || acc.email)}</span>${acc.email ? `<span data-agyplus-part="account-email" class="text-[10px] text-muted-foreground truncate">${escapeHtml(acc.email)}</span>` : ''}</div>`;

        if (isCurrent) {
          const curBadge = document.createElement('span');
          curBadge.className = 'text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0';
          curBadge.style.background =
            'color-mix(in srgb, var(--agyplus-success, #10b981) 14%, transparent)';
          curBadge.style.color =
            'var(--agyplus-success, color-mix(in srgb, #10b981 84%, var(--foreground)))';
          curBadge.textContent = t('当前', 'Active');
          row.appendChild(curBadge);
        } else {
          const switchSpan = document.createElement('span');
          switchSpan.className = 'text-[10px] px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground hover:text-foreground shrink-0';
          switchSpan.textContent = t('切换', 'Switch');
          row.appendChild(switchSpan);
        }

        row.addEventListener('click', async (e) => {
          e.stopPropagation();
          ctx.closeAccountPopover();
          if (isCurrent) return;
          try {
            if (isSignedIn && authService && typeof authService.logout === 'function') {
              await authService.logout();
            }
            if (authService && typeof authService.showLoginFlow === 'function') {
              await authService.showLoginFlow();
            }
          } catch {}
        });
        listWrap.appendChild(row);
      }
      card.appendChild(listWrap);
    }

    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'p-1.5 flex flex-col gap-0.5';

    function addMenuBtn(iconSvg, label, onClick, danger = false) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className =
        'w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs border-none bg-transparent cursor-pointer transition-colors hover:bg-secondary text-left outline-none';
      b.style.color = danger
        ? 'var(--agyplus-danger, color-mix(in srgb, #ef4444 88%, var(--foreground)))'
        : 'var(--foreground)';
      b.innerHTML = `<span class="shrink-0 flex items-center opacity-85">${iconSvg}</span><span class="truncate flex-1">${label}</span>`;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        ctx.closeAccountPopover();
        onClick();
      });
      actionsWrap.appendChild(b);
    }

    const switchIconStroke = colorful
      ? 'var(--agyplus-accent, var(--primary, currentColor))'
      : 'currentColor';
    addMenuBtn(
      `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${switchIconStroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>`,
      isSignedIn ? t('切换 / 登录其他账号', 'Switch / Add Account') : t('登录账号', 'Sign In'),
      async () => {
        try {
          if (isSignedIn && authService && typeof authService.logout === 'function') {
            await authService.logout();
          }
          if (authService && typeof authService.showLoginFlow === 'function') {
            await authService.showLoginFlow();
          }
        } catch {}
      }
    );

    if (isSignedIn) {
      addMenuBtn(
        `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
        t('退出当前账号', 'Sign Out'),
        async () => {
          try {
            if (authService && typeof authService.logout === 'function') {
              await authService.logout();
            }
          } catch {}
        },
        true
      );
    }

    card.appendChild(actionsWrap);
  }
  overlay.appendChild(card);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) ctx.closeAccountPopover();
  });
  document.body.appendChild(overlay);

  cleanupLegacyAccountPopoverKeydown();
  window.__AGYPLUS_LEGACY_ACC_POP_KEYDOWN__ = (e) => {
    if (e.key !== 'Escape') return;
    if (!overlay.isConnected) {
      cleanupLegacyAccountPopoverKeydown();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    ctx.closeAccountPopover();
  };
  window.addEventListener('keydown', window.__AGYPLUS_LEGACY_ACC_POP_KEYDOWN__, true);
};
ctx.openAccountPopover = ctx.openLegacyAccountPopover;

function ensureEntryRowStyle() {
  if (typeof document === 'undefined' || !document.head) return;
  const cssText = `
    [data-agyplus-ext="entry-row"] {
      display: flex !important;
      flex-direction: row !important;
      align-items: center !important;
      flex-wrap: nowrap !important;
      gap: 4px;
      width: 100%;
      min-width: 0;
      container-type: inline-size;
      container-name: agyplus-entry-row;
    }
    [data-agyplus-ext="entry-row"] > [data-agyplus-ext="entry-btn"] {
      flex: 1 1 auto !important;
      min-width: 0 !important;
      width: auto !important;
    }
    [data-agyplus-ext="entry-row"] > [data-agyplus-role="account-trigger"] {
      flex: 0 0 auto !important;
      max-width: 58%;
    }
    @container agyplus-entry-row (max-width: 196px) {
      [data-agyplus-role="account-trigger"] [data-agyplus-part="account-label"] {
        max-width: 48px !important;
      }
    }
    @container agyplus-entry-row (max-width: 164px) {
      [data-agyplus-role="account-trigger"] [data-agyplus-part="account-label"],
      [data-agyplus-role="account-trigger"] [data-agyplus-part="account-chevron"] {
        display: none !important;
      }
    }
  `;
  const existing = document.getElementById('agyplus-entry-row-style');
  if (existing) {
    if (existing.textContent !== cssText) existing.textContent = cssText;
    return;
  }
  const st = document.createElement('style');
  st.id = 'agyplus-entry-row-style';
  st.setAttribute('data-agyplus-ext', 'entry-row-style');
  st.textContent = cssText;
  document.head.appendChild(st);
}

function buildAccountPillInner(user, authState) {
  const isSignedIn = Boolean(user && (user.email || user.name)) || authState === 'signedIn';
  const rawLabel =
    typeof ctx.formatActiveSidebarAccountLabel === 'function'
      ? ctx.formatActiveSidebarAccountLabel(user, isSignedIn)
      : isSignedIn
      ? user?.name || (user?.email ? user.email.split('@')[0] : 'User')
      : t('未登录', 'Sign In');
  const displayName = escapeHtml(rawLabel);
  return `${renderAvatarHtml(user, 16)}<span data-agyplus-part="account-label" class="truncate text-xs text-foreground/85 font-normal" style="max-width:76px;">${displayName}</span><svg data-agyplus-part="account-chevron" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 opacity-55"><polyline points="6 9 12 15 18 9"/></svg>`;
}

function createEntryButtonElement(referenceBtn) {
  const isMac = /mac|iphone|ipad|ipod/i.test(
    (typeof navigator !== 'undefined' && (navigator.platform || navigator.userAgent)) || ''
  );
  const fallbackBtnCls =
    'agy-button agy-button-custom inline-flex items-center font-normal transition-colors select-none outline-none cursor-pointer justify-start h-8 min-w-0 gap-1.5 px-2 py-1 rounded-lg bg-transparent text-secondary-foreground hover:bg-sidebar-muted hover:text-foreground focus-visible:bg-sidebar-muted focus-visible:text-foreground';
  const rawRefCls =
    (referenceBtn && typeof referenceBtn.className === 'string' && referenceBtn.className) ||
    fallbackBtnCls;
  const normalizedBtnCls = `${rawRefCls
    .replace(/\bw-full\b/g, '')
    .replace(/\bflex-grow\b/g, '')
    .replace(/\bshrink-0\b/g, '')
    .replace(/\bbasis-full\b/g, '')
    .replace(/\s+/g, ' ')
    .trim()} flex-1 min-w-0 border-none focus-visible:bg-sidebar-muted focus-visible:text-foreground`;

  if (ctx.state.nativePreviewMode) {
    const hk = isMac ? '⌥N' : 'Alt+N';
    const restoreBtn = document.createElement('button');
    restoreBtn.type = 'button';
    restoreBtn.setAttribute('data-agyplus-ext', ENTRY_BTN_ATTR);
    restoreBtn.setAttribute('data-agyplus-native-restore', 'true');
    restoreBtn.setAttribute('translate', 'no');
    restoreBtn.className = normalizedBtnCls;

    const restoreTip = t(
      `点击或按 ${hk} 恢复 AGY+`,
      `Click or press ${hk} to restore AGY+`
    );
    restoreBtn.setAttribute('aria-label', restoreTip);
    attachTooltip(restoreBtn, restoreTip);

    const iconWrap = document.createElement('span');
    iconWrap.className = 'shrink-0 flex items-center';
    iconWrap.style.color = 'var(--agyplus-warning, #d97706)';
    iconWrap.innerHTML = NATIVE_COMPARE_ICON_SVG;

    const labelWrap = document.createElement('span');
    labelWrap.className = 'flex-1 text-start truncate min-w-0 text-sm text-foreground/90 font-normal';
    labelWrap.textContent = t('恢复 AGY+', 'Restore AGY+');

    const hkBadge = document.createElement('span');
    hkBadge.className =
      'inline-flex items-center px-1.5 py-0.5 rounded bg-secondary/55 text-muted-foreground text-[10px] font-mono shrink-0';
    hkBadge.textContent = hk;

    restoreBtn.appendChild(iconWrap);
    restoreBtn.appendChild(labelWrap);
    restoreBtn.appendChild(hkBadge);

    restoreBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      ctx.setNativePreviewMode(false);
    });
    return restoreBtn;
  }

  const frag = document.createDocumentFragment();
  const openHk = isMac ? '⌥P' : 'Alt+P';
  const updCache = window.__AGYPLUS_UPDATE_CACHE__ || null;
  const hasUpd = Boolean(updCache && updCache.hasUpdate);
  const hasStartupAtt = Boolean(window.__AGYPLUS_STARTUP_ATTENTION__);
  const latestTag = hasUpd && updCache.latestVersion ? String(updCache.latestVersion) : '';
  const entryTip = hasUpd
    ? t(
        `AGY+ 设置 (${openHk}) · 发现新版本 ${latestTag}`,
        `AGY+ Settings (${openHk}) · Update ${latestTag} available`
      )
    : hasStartupAtt
      ? t(
          `AGY+ 设置 (${openHk}) · 启动快捷方式或网络代理需检查`,
          `AGY+ Settings (${openHk}) · Startup shortcuts or proxy need attention`
        )
      : t(`AGY+ 设置 (${openHk})`, `AGY+ Settings (${openHk})`);

  const settingsTriggerBtn = document.createElement('button');
  settingsTriggerBtn.type = 'button';
  settingsTriggerBtn.setAttribute('data-agyplus-ext', ENTRY_BTN_ATTR);
  settingsTriggerBtn.setAttribute('translate', 'no');
  settingsTriggerBtn.setAttribute('aria-label', entryTip);
  settingsTriggerBtn.className = normalizedBtnCls;
  attachTooltip(settingsTriggerBtn, entryTip);

  const colorful = isAccentColorActive();
  const iconWrap = document.createElement('span');
  iconWrap.className = 'shrink-0 flex items-center';
  iconWrap.innerHTML = getAgyPlusLogoSvg(16, !colorful);

  const labelGroup = document.createElement('span');
  labelGroup.className = 'flex-1 inline-flex items-center gap-1.5 min-w-0';

  const labelWrap = document.createElement('span');
  labelWrap.className = 'text-start truncate min-w-0 text-sm font-normal';
  applyBrandTitleStyle(labelWrap, colorful);
  labelWrap.textContent = 'AGY+';
  labelGroup.appendChild(labelWrap);

  const updDot = document.createElement('span');
  updDot.setAttribute('data-agyplus-role', 'entry-update-dot');
  updDot.style.cssText = `width:6px;height:6px;border-radius:9999px;background:${
    hasUpd ? '#3186ff' : 'var(--agyplus-warning, #d97706)'
  };flex-shrink:0;display:${hasUpd || hasStartupAtt ? 'inline-block' : 'none'};`;
  labelGroup.appendChild(updDot);

  settingsTriggerBtn.appendChild(iconWrap);
  settingsTriggerBtn.appendChild(labelGroup);
  settingsTriggerBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    ctx.toggleModal();
  });

  const accountBtn = document.createElement('button');
  accountBtn.type = 'button';
  accountBtn.setAttribute('data-agyplus-role', 'account-trigger');
  accountBtn.setAttribute('translate', 'no');
  accountBtn.setAttribute('aria-haspopup', 'dialog');
  accountBtn.className =
    'inline-flex items-center gap-1.5 h-8 px-1.5 rounded-lg border-none bg-transparent hover:bg-sidebar-muted focus-visible:bg-sidebar-muted text-secondary-foreground hover:text-foreground focus-visible:text-foreground transition-colors shrink-0 cursor-pointer outline-none select-none';
  const accountTip =
    ctx.hostMode === 'web'
      ? t('查看当前账号与配额', 'View account & quota')
      : t('切换或管理账号', 'Switch or manage accounts');
  accountBtn.setAttribute('aria-label', accountTip);
  attachTooltip(accountBtn, accountTip);

  const { user, authState } = getUserAccountInfo();
  accountBtn.innerHTML = buildAccountPillInner(user, authState);

  accountBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const existing = document.querySelector(`[data-agyplus-ext="${ACCOUNT_POPOVER_ATTR}"]`);
    if (existing) {
      ctx.closeAccountPopover();
    } else {
      const anchor = accountBtn.closest('[data-agyplus-ext="entry-row"]') || accountBtn;
      ctx.openAccountPopover(anchor);
    }
  });

  frag.appendChild(settingsTriggerBtn);
  frag.appendChild(accountBtn);
  return frag;
}

ctx.syncAccountTriggerPill = function syncAccountTriggerPill() {
  if (ctx.state.nativePreviewMode) {
    ctx.refreshEntryButton();
    return;
  }
  const pill = document.querySelector('[data-agyplus-role="account-trigger"]');
  if (!pill) {
    ctx.ensureEntryButton();
    return;
  }
  const { user, authState } = getUserAccountInfo();
  const nextHtml = buildAccountPillInner(user, authState);
  if (pill.innerHTML !== nextHtml) {
    pill.innerHTML = nextHtml;
  }
};

ctx.refreshEntryButton = function refreshEntryButton() {
  const existingRow = document.querySelector('[data-agyplus-ext="entry-row"]');
  if (existingRow) existingRow.remove();
  ctx.ensureEntryButton();
};

ctx.setNativePreviewMode = function setNativePreviewMode(enabled) {
  const next = Boolean(enabled);
  window.__AGYPLUS_NATIVE_PREVIEW__ = next;
  ctx.state.nativePreviewMode = next;

  if (next) {
    ctx.closeModal();
    if (typeof ctx.closeAccountPopover === 'function') ctx.closeAccountPopover();
    if (typeof ctx.closeQuotaPopover === 'function') ctx.closeQuotaPopover();
    if (typeof ctx.closeTelemetryPopover === 'function') ctx.closeTelemetryPopover();
    if (typeof ctx.closeTelemetryMonitorModal === 'function') ctx.closeTelemetryMonitorModal();
    if (typeof ctx.closeSnippetsPopover === 'function') ctx.closeSnippetsPopover();
    if (typeof ctx.closeParamTemplateBar === 'function') ctx.closeParamTemplateBar();
    if (typeof ctx.dismissTypingPrediction === 'function') ctx.dismissTypingPrediction(true);
    if (typeof ctx.closeConvoOutlinePopover === 'function') ctx.closeConvoOutlinePopover();
    if (typeof ctx.closeHiddenProjectsPopover === 'function') ctx.closeHiddenProjectsPopover();

    if (typeof ctx.applyLanguage === 'function') {
      ctx.applyLanguage('en-US');
    }
    ctx.applyTypographyStyles();
    if (typeof ctx.applySidebarConvoLimit === 'function') {
      ctx.applySidebarConvoLimit();
    }
    document.querySelectorAll('.agyplus-setting-row, [data-agyplus-ext]').forEach((el) => el.remove());
    ctx.ensureEntryButton();
  } else {
    document
      .querySelectorAll('[data-agyplus-ext="entry-row"]')
      .forEach((el) => el.remove());
    ctx.applyTypographyStyles();
    if (typeof ctx.applySidebarConvoLimit === 'function') {
      ctx.applySidebarConvoLimit();
    }
    if (typeof ctx.applyLabs === 'function') {
      ctx.applyLabs(ctx.state.labs);
    }
    if (typeof ctx.applyLanguage === 'function') {
      ctx.applyLanguage(ctx.state.language);
    }
    ctx.ensureEntryButton();
    if (typeof ctx.ensurePromptOptimizerButtons === 'function') {
      ctx.ensurePromptOptimizerButtons();
    }
    if (typeof ctx.syncTypingPredictor === 'function') {
      ctx.syncTypingPredictor();
    }
    if (typeof ctx.syncTurnBookmarkButtons === 'function') {
      ctx.syncTurnBookmarkButtons();
    }
    if (typeof ctx.syncAllComposerQuotaPills === 'function') {
      ctx.syncAllComposerQuotaPills();
    }
    if (typeof ctx.syncComposerTelemetryPill === 'function') {
      ctx.syncComposerTelemetryPill();
    }
    if (typeof ctx.syncTurnTelemetryBadges === 'function') {
      ctx.syncTurnTelemetryBadges();
    }
    if (typeof ctx.syncPromptSnippetsButtons === 'function') {
      ctx.syncPromptSnippetsButtons();
    }
    if (typeof ctx.syncDraftQueueUi === 'function') {
      ctx.syncDraftQueueUi();
    }
    if (typeof ctx.syncConvoQuickTools === 'function') {
      ctx.syncConvoQuickTools();
    }
  }
};

window.__AGYPLUS_SET_NATIVE_PREVIEW__ = ctx.setNativePreviewMode;

ctx.ensureEntryButton = function ensureEntryButton() {
  const existingBtn = document.querySelector(`[data-agyplus-ext="${ENTRY_BTN_ATTR}"]`);
  if (existingBtn) {
    const isRestoreBtn = existingBtn.getAttribute('data-agyplus-native-restore') === 'true';
    if (isRestoreBtn === Boolean(ctx.state.nativePreviewMode)) {
      if (!ctx.state.nativePreviewMode) ensureEntryRowStyle();
      return true;
    }
    const oldRow = existingBtn.closest('[data-agyplus-ext="entry-row"]');
    if (oldRow) oldRow.remove();
    else existingBtn.remove();
  }
  const settingsBtn = document.querySelector('[data-testid="settings-button"]');
  if (!settingsBtn) return false;
  const rowContainer = settingsBtn.parentElement;
  if (!rowContainer || !rowContainer.parentElement) return false;
  if (!ctx.state.nativePreviewMode) {
    ensureEntryRowStyle();
  }
  const entryRow = document.createElement('div');
  entryRow.setAttribute('data-agyplus-ext', 'entry-row');
  const rawRowCls = String(rowContainer.className || '');
  const cleanedRowCls = rawRowCls
    .replace(/\b(?:flex-col(?:-reverse)?|flex-wrap(?:-reverse)?|grid|block|inline-flex|inline-block)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  entryRow.className = `${cleanedRowCls ? `${cleanedRowCls} ` : ''}flex flex-row flex-nowrap items-center gap-1 min-w-0 w-full`;
  entryRow.style.cssText =
    'display:flex;flex-direction:row;align-items:center;flex-wrap:nowrap;gap:4px;width:100%;min-width:0;';
  entryRow.appendChild(createEntryButtonElement(settingsBtn));
  rowContainer.parentElement.insertBefore(entryRow, rowContainer);
  if (
    ctx.hostMode !== 'web' &&
    !window.__AGYPLUS_GATEWAY_ACTIVE__ &&
    typeof ctx.scheduleSilentUpdateCheckOnce === 'function'
  ) {
    ctx.scheduleSilentUpdateCheckOnce();
  }
  return true;
};

function createSection(titleText, rightActionEl) {
  const sec = document.createElement('div');
  sec.className = 'space-y-2';
  if (titleText || rightActionEl) {
    if (rightActionEl) {
      const hdr = document.createElement('div');
      hdr.style.cssText =
        'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;';
      const h3 = document.createElement('h3');
      h3.className = 'm-0 text-sm font-medium';
      h3.textContent = titleText || '';
      hdr.appendChild(h3);
      hdr.appendChild(rightActionEl);
      sec.appendChild(hdr);
    } else {
      const h3 = document.createElement('h3');
      h3.className = 'm-0 text-sm font-medium';
      h3.textContent = titleText;
      sec.appendChild(h3);
    }
  }
  const card = document.createElement('div');
  card.className = 'agy-card bg-transparent rounded-xl border border-border overflow-hidden divide-y divide-border';
  sec.appendChild(card);
  return { sec, card };
}

function hideFloatingTooltip() {
  if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return;
  const tip = document.querySelector('[data-agyplus-ext="floating-tooltip"]');
  if (tip) {
    tip.style.opacity = '0';
    tip.style.visibility = 'hidden';
  }
}

function showFloatingTooltip(anchorEl, text) {
  if (!anchorEl || !text || typeof document === 'undefined' || !document.body) return;
  if (typeof anchorEl.getBoundingClientRect !== 'function') return;
  let tip =
    typeof document.querySelector === 'function'
      ? document.querySelector('[data-agyplus-ext="floating-tooltip"]')
      : null;
  if (!tip) {
    tip = document.createElement('div');
    tip.setAttribute('data-agyplus-ext', 'floating-tooltip');
    tip.setAttribute('role', 'tooltip');
    tip.setAttribute('translate', 'no');
    tip.className = 'agyplus-tooltip-bubble';
    tip.style.cssText =
      'position:fixed;z-index:5200;pointer-events:none;max-width:260px;padding:6px 9px;border-radius:7px;font-size:11.5px;line-height:1.45;background:var(--popover,var(--background));color:var(--popover-foreground,var(--foreground));border:1px solid var(--border);box-shadow:0 8px 22px rgba(0,0,0,0.28);opacity:0;visibility:hidden;transition:opacity 120ms ease;word-break:break-word;';
    document.body.appendChild(tip);
  }
  tip.textContent = String(text);
  tip.style.visibility = 'hidden';
  tip.style.opacity = '0';
  tip.style.left = '0px';
  tip.style.top = '0px';

  const rect = anchorEl.getBoundingClientRect();
  const tipRect =
    typeof tip.getBoundingClientRect === 'function'
      ? tip.getBoundingClientRect()
      : { width: 200, height: 32 };
  const vw = window.innerWidth || 1024;
  const vh = window.innerHeight || 768;
  const pad = 8;
  let left = rect.left + rect.width / 2 - tipRect.width / 2;
  left = Math.max(pad, Math.min(vw - tipRect.width - pad, left));
  let top = rect.top - tipRect.height - 7;
  if (top < pad) {
    top = Math.min(vh - tipRect.height - pad, rect.bottom + 7);
  }
  tip.style.left = `${Math.round(left)}px`;
  tip.style.top = `${Math.round(top)}px`;
  tip.style.visibility = 'visible';
  tip.style.opacity = '1';
}

function attachTooltip(el, textOrGetter) {
  if (!el) return el;
  const resolveTip = () =>
    typeof el._agyplusTipSource === 'function'
      ? String(el._agyplusTipSource() || '')
      : String(el._agyplusTipSource || '');
  el._agyplusTipSource = textOrGetter ?? '';
  const initialText = resolveTip();
  if (typeof el.setAttribute === 'function') {
    el.setAttribute('data-agyplus-tip', initialText);
  }
  if (typeof el.removeAttribute === 'function' && (!el.hasAttribute || el.hasAttribute('title'))) {
    el.removeAttribute('title');
  }
  if (!el._agyplusTipBound && typeof el.addEventListener === 'function') {
    el._agyplusTipBound = true;
    const openTip = () => {
      const txt = resolveTip();
      if (typeof el.setAttribute === 'function') {
        el.setAttribute('data-agyplus-tip', txt);
      }
      if (txt) showFloatingTooltip(el, txt);
      else hideFloatingTooltip();
    };
    el.addEventListener('mouseenter', openTip);
    el.addEventListener('mouseleave', hideFloatingTooltip);
    el.addEventListener('focus', openTip);
    el.addEventListener('blur', hideFloatingTooltip);
    el.addEventListener('pointerdown', hideFloatingTooltip);
  }
  return el;
}

function createInfoIcon(tooltipText) {
  const infoIcon = document.createElement('span');
  infoIcon.setAttribute('data-agyplus-role', 'info-tooltip-trigger');
  infoIcon.setAttribute('aria-label', String(tooltipText || ''));
  infoIcon.tabIndex = 0;
  infoIcon.className =
    'agyplus-info-tip cursor-pointer inline-flex items-center text-muted-foreground hover:text-foreground focus-visible:text-foreground shrink-0 outline-none';
  infoIcon.innerHTML = UI_ICONS.info;
  attachTooltip(infoIcon, tooltipText);
  return infoIcon;
}

function createRow(label, controlEl, tooltipText) {
  const row = document.createElement('div');
  row.className = 'py-2.5 px-3 w-full bg-transparent flex justify-between gap-4 items-center';

  const left = document.createElement('div');
  left.className = 'flex-1 flex items-center gap-1.5 min-w-0';

  const titleEl = document.createElement('span');
  titleEl.className = 'text-sm text-foreground truncate';
  titleEl.textContent = label;
  left.appendChild(titleEl);

  if (tooltipText) {
    left.appendChild(createInfoIcon(tooltipText));
  }

  const right = document.createElement('div');
  right.className = 'shrink-0 flex items-center gap-2';
  if (controlEl) right.appendChild(controlEl);

  row.appendChild(left);
  row.appendChild(right);
  return row;
}

function createResetIconBtn(tooltip, isVisible, onClick, roleAttr) {
  const btn = document.createElement('button');
  btn.type = 'button';
  if (roleAttr) btn.setAttribute('data-agyplus-role', roleAttr);
  btn.title = tooltip;
  btn.setAttribute('aria-label', tooltip);
  btn.className =
    'inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer border-none bg-transparent transition-all outline-none shrink-0';
  btn.style.width = '24px';
  btn.style.height = '24px';
  btn.style.visibility = isVisible ? 'visible' : 'hidden';
  btn.style.opacity = isVisible ? '1' : '0';
  btn.style.pointerEvents = isVisible ? 'auto' : 'none';
  btn.innerHTML = RESET_ICON_SVG;
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    onClick();
  });
  return btn;
}

function createSwitch(checked, onChange) {
  let isChecked = Boolean(checked);
  const baseCls =
    'relative inline-flex items-center rounded-full transition-colors duration-200 ease-in-out shrink-0 h-6 w-11 cursor-pointer border-none outline-none';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.setAttribute('role', 'switch');
  btn.setAttribute('aria-checked', String(isChecked));
  btn.className = `${baseCls} ${isChecked ? 'bg-primary' : 'bg-secondary'}`;

  const thumb = document.createElement('span');
  thumb.className =
    'inline-block rounded-full bg-white transition-transform duration-200 ease-in-out shadow-sm h-4 w-4 pointer-events-none';
  thumb.style.transform = isChecked ? 'translateX(24px)' : 'translateX(4px)';
  btn.appendChild(thumb);

  btn.addEventListener('click', (e) => {
    e.preventDefault();
    isChecked = !isChecked;
    btn.setAttribute('aria-checked', String(isChecked));
    btn.className = `${baseCls} ${isChecked ? 'bg-primary' : 'bg-secondary'}`;
    thumb.style.transform = isChecked ? 'translateX(24px)' : 'translateX(4px)';
    onChange(isChecked);
  });

  return btn;
}

function createToggleGroup(options, currentVal, onSelect, defaultValue) {
  const wrap = document.createElement('div');
  wrap.className = 'flex items-center gap-2 select-none';

  if (defaultValue !== undefined) {
    const defOpt = options.find((o) => o.value === defaultValue);
    const defLabel = defOpt ? defOpt.label : String(defaultValue);
    const resetBtn = createResetIconBtn(
      t(`还原默认 (${defLabel})`, `Reset to default (${defLabel})`),
      currentVal !== defaultValue,
      () => onSelect(defaultValue)
    );
    wrap.appendChild(resetBtn);
  }

  const group = document.createElement('div');
  group.setAttribute('role', 'group');
  group.setAttribute('data-slot', 'toggle-group');
  group.className = GROUP_WRAP_CLS;

  for (const opt of options) {
    const isActive = opt.value === currentVal;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = GROUP_ITEM_CLS;
    btn.setAttribute('aria-pressed', String(isActive));
    if (isActive) btn.setAttribute('data-pressed', '');
    if (opt.iconSvg) {
      btn.innerHTML = `<span class="shrink-0 flex items-center">${opt.iconSvg}</span><span>${opt.label}</span>`;
    } else {
      btn.textContent = opt.label;
    }
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      onSelect(opt.value);
    });
    group.appendChild(btn);
  }

  wrap.appendChild(group);
  return wrap;
}

function createStepperControl({
  value,
  defaultValue,
  min,
  max,
  step = 1,
  unit = '',
  formatValue = null,
  onChange
}) {
  let cur = Number(value);
  if (Number.isNaN(cur)) cur = defaultValue ?? min;
  const fmt = typeof formatValue === 'function' ? formatValue : (v) => `${v}${unit}`;

  const wrap = document.createElement('div');
  wrap.className = 'flex items-center gap-2 select-none';

  let resetBtn = null;
  if (typeof defaultValue === 'number') {
    resetBtn = createResetIconBtn(
      t(`还原默认 (${fmt(defaultValue)})`, `Reset to default (${fmt(defaultValue)})`),
      cur !== defaultValue,
      () => applyValue(defaultValue)
    );
    wrap.appendChild(resetBtn);
  }

  const box = document.createElement('div');
  box.setAttribute('data-agyplus-role', 'stepper');
  box.className =
    'inline-flex items-center rounded-lg border border-border bg-secondary/20 p-0.5 h-8 select-none';

  const minusBtn = document.createElement('button');
  minusBtn.type = 'button';
  minusBtn.setAttribute('data-agyplus-role', 'stepper-minus');
  minusBtn.setAttribute('aria-label', t('减少', 'Decrease'));
  minusBtn.className =
    'inline-flex items-center justify-center h-full w-7 rounded-md text-secondary-foreground hover:text-foreground hover:bg-secondary disabled:opacity-35 disabled:pointer-events-none cursor-pointer border-none bg-transparent transition-colors font-mono text-sm outline-none';
  minusBtn.textContent = '−';

  const valSpan = document.createElement('span');
  valSpan.setAttribute('data-agyplus-role', 'stepper-value');
  valSpan.className =
    'px-2.5 text-xs font-mono font-medium text-foreground tabular-nums text-center select-none';
  valSpan.style.minWidth = unit ? '54px' : '38px';

  const plusBtn = document.createElement('button');
  plusBtn.type = 'button';
  plusBtn.setAttribute('data-agyplus-role', 'stepper-plus');
  plusBtn.setAttribute('aria-label', t('增加', 'Increase'));
  plusBtn.className =
    'inline-flex items-center justify-center h-full w-7 rounded-md text-secondary-foreground hover:text-foreground hover:bg-secondary disabled:opacity-35 disabled:pointer-events-none cursor-pointer border-none bg-transparent transition-colors font-mono text-sm outline-none';
  plusBtn.textContent = '+';

  function syncStepperUi() {
    valSpan.textContent = fmt(cur);
    minusBtn.disabled = cur <= min;
    plusBtn.disabled = cur >= max;
    if (resetBtn) {
      const isDiff = cur !== defaultValue;
      resetBtn.style.visibility = isDiff ? 'visible' : 'hidden';
      resetBtn.style.opacity = isDiff ? '1' : '0';
      resetBtn.style.pointerEvents = isDiff ? 'auto' : 'none';
    }
  }

  function applyValue(nextRaw) {
    const clamped = Math.max(min, Math.min(max, nextRaw));
    if (clamped === cur) return;
    cur = clamped;
    syncStepperUi();
    if (onChange) onChange(cur);
    syncAppearanceHeaderResetBtn();
  }

  minusBtn.addEventListener('click', (e) => {
    e.preventDefault();
    applyValue(cur - step);
  });

  plusBtn.addEventListener('click', (e) => {
    e.preventDefault();
    applyValue(cur + step);
  });

  syncStepperUi();
  box.appendChild(minusBtn);
  box.appendChild(valSpan);
  box.appendChild(plusBtn);
  wrap.appendChild(box);
  return wrap;
}

function createTickSlider({
  value,
  defaultValue,
  min,
  max,
  step = 1,
  unit = 'px',
  marks = [],
  onInput,
  onCommit
}) {
  const wrap = document.createElement('div');
  wrap.className = 'flex items-center gap-2.5 select-none';

  const hasDefault = typeof defaultValue === 'number';
  let resetBtn = null;
  if (hasDefault) {
    resetBtn = createResetIconBtn(
      t(`还原默认 (${defaultValue}${unit})`, `Reset to default (${defaultValue}${unit})`),
      value !== defaultValue,
      () => {
        input.value = String(defaultValue);
        syncVisuals(defaultValue);
        if (onInput) onInput(defaultValue);
        if (onCommit) onCommit(defaultValue);
        syncAppearanceHeaderResetBtn();
      }
    );
    wrap.appendChild(resetBtn);
  }

  const trackCol = document.createElement('div');
  trackCol.className = 'flex flex-col gap-1';
  trackCol.style.width = '184px';

  const sliderBox = document.createElement('div');
  sliderBox.className = 'relative flex items-center w-full h-5';

  const tickRow = document.createElement('div');
  tickRow.className = 'absolute flex justify-between items-center pointer-events-none z-10';
  tickRow.style.left = '7px';
  tickRow.style.right = '7px';
  tickRow.style.top = '50%';
  tickRow.style.transform = 'translateY(-50%)';

  const totalSteps = Math.max(1, Math.round((max - min) / step));
  const tickDots = [];
  const tickCount = totalSteps <= 20 ? totalSteps + 1 : marks.length || 5;

  for (let i = 0; i < tickCount; i++) {
    const tickVal =
      totalSteps <= 20
        ? min + i * step
        : marks[i] !== undefined
        ? marks[i]
        : Math.round(min + (i / (tickCount - 1)) * (max - min));
    const dot = document.createElement('span');
    dot.dataset.agyplusVal = String(tickVal);
    dot.style.width = '3px';
    dot.style.height = '3px';
    dot.style.borderRadius = '9999px';
    dot.style.transition = 'background-color 120ms ease';
    tickRow.appendChild(dot);
    tickDots.push(dot);
  }

  const input = document.createElement('input');
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  input.className = 'agyplus-range-slider w-full cursor-pointer outline-none relative z-20';

  const valBadge = document.createElement('span');
  valBadge.className = 'text-xs font-mono font-medium text-foreground text-right tabular-nums shrink-0';
  valBadge.style.width = '42px';

  const labelRow = document.createElement('div');
  labelRow.className = 'relative text-[10px] font-mono text-muted-foreground';
  labelRow.style.height = '14px';
  labelRow.style.marginLeft = '7px';
  labelRow.style.marginRight = '7px';
  const markBtns = [];

  const displayMarks = marks.length ? marks : [min, Math.round((min + max) / 2), max];
  for (const mVal of displayMarks) {
    const pct = ((mVal - min) / (max - min)) * 100;
    const mBtn = document.createElement('button');
    mBtn.type = 'button';
    mBtn.dataset.agyplusVal = String(mVal);
    mBtn.className =
      'absolute top-0 border-none p-0 cursor-pointer transition-colors hover:text-foreground tabular-nums';
    mBtn.style.left = `${pct}%`;
    mBtn.style.transform = 'translateX(-50%)';
    mBtn.style.background = 'transparent';
    mBtn.style.lineHeight = '1';
    mBtn.textContent = `${mVal}`;
    mBtn.addEventListener('click', (e) => {
      e.preventDefault();
      input.value = String(mVal);
      syncVisuals(mVal);
      if (onInput) onInput(mVal);
      if (onCommit) onCommit(mVal);
      syncAppearanceHeaderResetBtn();
    });
    labelRow.appendChild(mBtn);
    markBtns.push(mBtn);
  }

  function syncVisuals(cur) {
    const pct = Math.max(0, Math.min(100, ((cur - min) / (max - min)) * 100));
    input.style.background = `linear-gradient(to right, var(--primary) ${pct}%, var(--secondary) ${pct}%)`;
    valBadge.textContent = `${cur}${unit}`;
    if (resetBtn) {
      const isDiff = cur !== defaultValue;
      resetBtn.style.visibility = isDiff ? 'visible' : 'hidden';
      resetBtn.style.opacity = isDiff ? '1' : '0';
      resetBtn.style.pointerEvents = isDiff ? 'auto' : 'none';
    }
    for (const d of tickDots) {
      const tv = Number(d.dataset.agyplusVal);
      d.style.backgroundColor = tv <= cur ? 'rgba(255, 255, 255, 0.85)' : 'rgba(148, 163, 184, 0.45)';
    }
    for (const mb of markBtns) {
      const mv = Number(mb.dataset.agyplusVal);
      mb.style.color = mv === cur ? 'var(--foreground)' : '';
      mb.style.fontWeight = mv === cur ? '600' : '400';
    }
  }

  syncVisuals(value);

  input.addEventListener('input', () => {
    const next = Number(input.value);
    syncVisuals(next);
    if (onInput) onInput(next);
    syncAppearanceHeaderResetBtn();
  });

  input.addEventListener('change', () => {
    const next = Number(input.value);
    syncVisuals(next);
    if (onCommit) onCommit(next);
    syncAppearanceHeaderResetBtn();
  });

  sliderBox.appendChild(tickRow);
  sliderBox.appendChild(input);
  trackCol.appendChild(sliderBox);
  trackCol.appendChild(labelRow);
  wrap.appendChild(trackCol);
  wrap.appendChild(valBadge);

  return wrap;
}

function createPageShell(titleText, rightAction) {
  const outer = document.createElement('div');
  outer.className = 'p-5 flex flex-col gap-3.5 w-full';

  const headerRow = document.createElement('div');
  headerRow.setAttribute('data-agyplus-role', 'page-header');
  headerRow.className = 'flex items-center justify-between gap-2 select-none';
  headerRow.style.paddingRight = '36px';

  const h2 = document.createElement('h2');
  h2.className = 'text-xl m-0 font-medium truncate flex-1 text-foreground';
  h2.textContent = titleText;
  headerRow.appendChild(h2);

  if (rightAction) {
    headerRow.appendChild(rightAction);
  }

  const sections = document.createElement('div');
  sections.className = 'space-y-6';

  outer.appendChild(headerRow);
  outer.appendChild(sections);
  return { outer, sections };
}

function createActionButton(label, onClick, iconSvg = '') {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className =
    'agy-button agy-button-sm inline-flex items-center justify-center gap-1.5 h-7 px-2.5 text-xs font-medium rounded-lg border border-border bg-secondary/40 text-foreground hover:bg-secondary cursor-pointer transition-colors shrink-0 whitespace-nowrap';
  btn.style.whiteSpace = 'nowrap';
  if (iconSvg) {
    btn.innerHTML = `<span class="shrink-0 inline-flex items-center">${iconSvg}</span>${
      label ? `<span>${escapeHtml(label)}</span>` : ''
    }`;
  } else {
    btn.textContent = label;
  }
  btn.addEventListener('click', onClick);
  return btn;
}

function createHostControlledBadge(tooltipText) {
  const badge = document.createElement('span');
  badge.setAttribute('data-agyplus-role', 'host-controlled-badge');
  badge.className =
    'inline-flex items-center justify-center h-7 px-2.5 rounded-md border border-border bg-secondary/35 text-xs text-muted-foreground select-none shrink-0 whitespace-nowrap';
  badge.style.whiteSpace = 'nowrap';
  if (tooltipText) badge.title = tooltipText;
  badge.textContent = t('由宿主机决定', 'Managed by Host');
  return badge;
}

ctx.panelUi = {
  GROUP_WRAP_CLS,
  GROUP_ITEM_CLS,
  createPageShell,
  createSection,
  createRow,
  createInfoIcon,
  attachTooltip,
  hideFloatingTooltip,
  createSwitch,
  createToggleGroup,
  createActionButton,
  createHostControlledBadge
};

function createCompactInput({ value, placeholder, type = 'text', widthPx = 220, onSave }) {
  const inp = document.createElement('input');
  inp.type = type;
  inp.value = value || '';
  inp.placeholder = placeholder || '';
  inp.spellcheck = false;
  inp.autocomplete = 'off';
  inp.className =
    'rounded-md border border-border bg-secondary/40 text-foreground outline-none focus:border-primary transition-colors font-mono';
  inp.style.width = `${widthPx}px`;
  inp.style.height = '28px';
  inp.style.padding = '0 8px';
  inp.style.fontSize = '12px';
  inp.addEventListener('input', () => onSave(inp.value, false));
  inp.addEventListener('change', () => onSave(inp.value, true));
  inp.addEventListener('blur', () => onSave(inp.value, true));
  return inp;
}

function createPasswordInput({ value, placeholder, widthPx = 236, onSave }) {
  const wrap = document.createElement('div');
  wrap.className = 'relative inline-flex items-center';
  wrap.style.width = `${widthPx}px`;

  const inp = createCompactInput({
    value,
    placeholder,
    type: 'password',
    widthPx,
    onSave
  });
  inp.style.paddingRight = '30px';

  let visible = false;
  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.setAttribute('data-agyplus-role', 'password-visibility-toggle');
  toggleBtn.setAttribute('aria-label', t('显示密钥', 'Show key'));
  toggleBtn.className =
    'inline-flex items-center justify-center border-none bg-transparent text-muted-foreground hover:text-foreground cursor-pointer outline-none transition-colors';
  toggleBtn.style.cssText =
    'position:absolute;right:4px;top:50%;transform:translateY(-50%);width:22px;height:22px;padding:0;border-radius:4px;';
  toggleBtn.innerHTML = UI_ICONS.eye;
  toggleBtn.addEventListener('click', (e) => {
    e.preventDefault();
    visible = !visible;
    inp.type = visible ? 'text' : 'password';
    toggleBtn.innerHTML = visible ? UI_ICONS.eyeOff : UI_ICONS.eye;
    toggleBtn.setAttribute('aria-label', visible ? t('隐藏密钥', 'Hide key') : t('显示密钥', 'Show key'));
  });

  wrap.appendChild(inp);
  wrap.appendChild(toggleBtn);
  return wrap;
}

function renderGeneralTab(container) {
  const headerResetBtn = createResetIconBtn(
    t('还原默认外观设置', 'Reset appearance to defaults'),
    isAppearanceModified(),
    () => {
      ctx.updateSetting({ ...APPEARANCE_DEFAULTS }, true);
    },
    'appearance-reset-all'
  );

  const { outer, sections } = createPageShell(
    t('通用与外观', 'General & Appearance'),
    headerResetBtn
  );

  const generalSec = createSection(t('通用与隐私', 'General & Privacy'));
  generalSec.card.appendChild(
    createRow(
      t('界面语言', 'Display Language'),
      createToggleGroup(
        [
          { value: 'zh-CN', label: '简体中文' },
          { value: 'en-US', label: 'English' }
        ],
        ctx.state.language,
        (next) => ctx.setLanguage(next, true)
      )
    )
  );
  if (ctx.hostMode === 'web' || Boolean(window.__AGYPLUS_GATEWAY_ACTIVE__)) {
    generalSec.card.appendChild(
      createRow(
        t('开机静默自启伴随服务', 'Launch Companion at Login'),
        createHostControlledBadge(),
        t(
          '登录系统后后台静默驻留，打开客户端自动启用',
          'Start companion silently at login for automatic attachment'
        )
      )
    );
  } else {
    const autoStartEnabled = Boolean(
      window.__AGYPLUS_AUTOSTART_STATUS__ && window.__AGYPLUS_AUTOSTART_STATUS__.enabled
    );
    generalSec.card.appendChild(
      createRow(
        t('开机静默自启伴随服务', 'Launch Companion at Login'),
        createSwitch(
          autoStartEnabled,
          async (next) => {
            window.__AGYPLUS_AUTOSTART_STATUS__ = {
              ...(window.__AGYPLUS_AUTOSTART_STATUS__ || {}),
              enabled: next
            };
            const res = await callAutoStartToggle(next);
            if (res && res.autoStart) {
              window.__AGYPLUS_AUTOSTART_STATUS__ = res.autoStart;
              ctx.refreshModalControls();
            }
          }
        ),
        t(
          '登录系统后后台静默驻留，打开客户端自动启用',
          'Start companion silently at login for automatic attachment'
        )
      )
    );
    if (!window.__AGYPLUS_AUTOSTART_CHECKED__) {
      window.__AGYPLUS_AUTOSTART_CHECKED__ = true;
      refreshBridgeRuntimeStatus();
    }
  }
  generalSec.card.appendChild(
    createRow(
      t('录屏与分享隐私防窥模糊', 'Streamer Privacy Blur'),
      createSwitch(Boolean(ctx.state.streamerPrivacyMode), (next) =>
        ctx.updateSetting({ streamerPrivacyMode: next })
      ),
      t(
        '模糊邮箱、非当前会话与路径，悬停临时显示',
        'Blur email, inactive chats & paths until hovered'
      )
    )
  );

  const fontSec = createSection(t('字号与排版', 'Typography & Layout'));
  fontSec.card.appendChild(
    createRow(
      t('界面字号', 'UI Font Size'),
      createTickSlider({
        value: ctx.state.fontSize,
        defaultValue: APPEARANCE_DEFAULTS.fontSize,
        min: 12,
        max: 20,
        step: 2,
        unit: 'px',
        marks: [12, 14, 16, 18, 20],
        onInput: (next) => {
          ctx.persistState({ fontSize: next }, false);
          ctx.applyTypographyStyles();
        },
        onCommit: (next) => ctx.persistState({ fontSize: next }, true)
      })
    )
  );
  fontSec.card.appendChild(
    createRow(
      t('代码字号', 'Code Font Size'),
      createTickSlider({
        value: ctx.state.codeFontSize,
        defaultValue: APPEARANCE_DEFAULTS.codeFontSize,
        min: 11,
        max: 19,
        step: 2,
        unit: 'px',
        marks: [11, 13, 15, 17, 19],
        onInput: (next) => {
          ctx.persistState({ codeFontSize: next }, false);
          ctx.applyTypographyStyles();
        },
        onCommit: (next) => ctx.persistState({ codeFontSize: next }, true)
      })
    )
  );
  fontSec.card.appendChild(
    createRow(
      t('紧凑消息间距', 'Compact Message Spacing'),
      createSwitch(ctx.state.compactMode, (next) => ctx.updateSetting({ compactMode: next }))
    )
  );
  // Overlap vs native Conversation Width presets: keep independent, continuous 680-1600px override when enabled.
  fontSec.card.appendChild(
    createRow(
      t('自定义对话宽度', 'Custom Conversation Width'),
      createSwitch(ctx.state.customChatWidthEnabled, (next) =>
        ctx.updateSetting({ customChatWidthEnabled: next })
      ),
      t(
        '在 680–1600px 范围内自由调节对话内容区宽度',
        'Adjust conversation width continuously between 680 and 1600px'
      )
    )
  );

  if (ctx.state.customChatWidthEnabled) {
    fontSec.card.appendChild(
      createRow(
        t('对话最大宽度', 'Max Conversation Width'),
        createStepperControl({
          value: ctx.state.customChatWidthPx,
          defaultValue: APPEARANCE_DEFAULTS.customChatWidthPx,
          min: 680,
          max: 1600,
          step: 40,
          unit: 'px',
          onChange: (next) => {
            ctx.persistState({ customChatWidthPx: next }, true);
            ctx.applyTypographyStyles();
          }
        })
      )
    );
  }

  const colorOffSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="5.6" y1="5.6" x2="18.4" y2="18.4"/></svg>`;
  const colorSubtleSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z"/></svg>`;
  const colorVibrantSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f472b6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="#fbbc04"/><circle cx="17.5" cy="10.5" r=".5" fill="#fc413d"/><circle cx="8.5" cy="7.5" r=".5" fill="#00b95c"/><circle cx="6.5" cy="12.5" r=".5" fill="#3186ff"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-5-4.5-9.6-10-9.6z"/></svg>`;

  const themeSec = createSection(t('主题与视觉', 'Theme & Visuals'));
  themeSec.card.appendChild(
    createRow(
      t('彩色点缀模式', 'Accent Color Mode'),
      createToggleGroup(
        [
          { value: 'off', label: t('无彩色', 'Off'), iconSvg: colorOffSvg },
          { value: 'subtle', label: t('微彩', 'Subtle'), iconSvg: colorSubtleSvg },
          { value: 'vibrant', label: t('炫彩', 'Vibrant'), iconSvg: colorVibrantSvg }
        ],
        ctx.state.colorMode || 'off',
        (next) => ctx.updateSetting({ colorMode: next }),
        APPEARANCE_DEFAULTS.colorMode
      ),
      t(
        '无彩色保持宿主原生黑白灰风格，开启微彩或炫彩点亮主题色与品牌渐变',
        'Off keeps native neutral monochrome; Subtle/Vibrant enables accent highlights and brand gradient'
      )
    )
  );

  const codeSec = createSection(t('代码块', 'Code Blocks'));
  codeSec.card.appendChild(
    createRow(
      t('代码块语法配色', 'Code Syntax Theme'),
      createToggleGroup(
        [
          { value: 'default', label: t('默认', 'Default') },
          { value: 'one-dark', label: 'One Dark' },
          { value: 'github', label: 'GitHub' },
          { value: 'dracula', label: 'Dracula' }
        ],
        ctx.state.codeSyntaxTheme || 'default',
        (next) => ctx.updateSetting({ codeSyntaxTheme: next }),
        APPEARANCE_DEFAULTS.codeSyntaxTheme
      )
    )
  );
  codeSec.card.appendChild(
    createRow(
      t('代码块顶栏吸顶', 'Sticky Code Block Header'),
      createSwitch(
        ctx.state.stickyCodeHeader !== false,
        (next) => ctx.updateSetting({ stickyCodeHeader: next })
      ),
      t(
        '滚动长代码块时固定顶部语言栏与复制按钮',
        'Pin header & copy button while scrolling code'
      )
    )
  );
  codeSec.card.appendChild(
    createRow(
      t('代码块自动折行', 'Code Block Word Wrap'),
      createSwitch(ctx.state.codeBlockWordWrap, (next) =>
        ctx.updateSetting({ codeBlockWordWrap: next })
      )
    )
  );
  codeSec.card.appendChild(
    createRow(
      t('长代码块限高滚动', 'Collapse Long Code Blocks'),
      createSwitch(ctx.state.collapseLongCodeBlocks, (next) =>
        ctx.updateSetting({ collapseLongCodeBlocks: next })
      )
    )
  );
  codeSec.card.appendChild(
    createRow(
      t('代码块快捷操作与行数徽标', 'Code Block Actions & Line Count'),
      createSwitch(ctx.state.codeBlockActionsEnabled !== false, (next) =>
        ctx.updateSetting({ codeBlockActionsEnabled: next })
      ),
      t(
        '代码顶栏显示行数，提供一键保存文件与折叠按钮',
        'Show line count, save-file & collapse in code headers'
      )
    )
  );

  sections.appendChild(generalSec.sec);
  sections.appendChild(fontSec.sec);
  sections.appendChild(themeSec.sec);
  sections.appendChild(codeSec.sec);
  container.appendChild(outer);
}

const OPTIMIZER_API_PRESETS = {
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    keyPlaceholder: 'sk-...'
  },
  'openai-responses': {
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    keyPlaceholder: 'sk-...'
  },
  anthropic: {
    baseUrl: 'https://api.anthropic.com',
    model: 'claude-haiku-4-5',
    keyPlaceholder: 'sk-ant-...'
  },
  gemini: {
    baseUrl: 'https://generativelanguage.googleapis.com',
    model: 'gemini-2.5-flash',
    keyPlaceholder: 'AIza...'
  }
};

function renderWorkspaceTab(container) {
  const { outer, sections } = createPageShell(t('对话与效率', 'Chat & Efficiency'));
  const isMac = /mac|iphone|ipad|ipod/i.test(
    (typeof navigator !== 'undefined' && (navigator.platform || navigator.userAgent)) || ''
  );

  const sendSec = createSection(t('发送与编辑', 'Send & Editor'));
  sendSec.card.appendChild(
    createRow(
      t('发送消息快捷键', 'Send Message Shortcut'),
      createToggleGroup(
        [
          { value: 'enter', label: 'Enter' },
          { value: 'ctrl-enter', label: isMac ? '⌘ + Enter' : 'Ctrl + Enter' }
        ],
        ctx.state.sendKeyMode === 'ctrl-enter' ? 'ctrl-enter' : 'enter',
        (next) => ctx.updateSetting({ sendKeyMode: next }),
        'enter'
      ),
      t(
        '启用后按 Enter 仅换行防误触；若官方「通用 → 输入框 → 发送消息」已设为 Ctrl+Enter，则自动退让避免双重拦截',
        'Press Enter for newline when set to Ctrl+Enter; yields automatically if host Settings → General → Input Box → Send message is already Ctrl+Enter'
      )
    )
  );
  const isRemoteHost = ctx.hostMode === 'web' || Boolean(window.__AGYPLUS_GATEWAY_ACTIVE__);
  const optEnhanceHk = isMac ? '⌘+Shift+E' : 'Ctrl+Shift+E';
  sendSec.card.appendChild(
    createRow(
      t('粘贴富文本转纯文本', 'Paste Rich Text as Plain Text'),
      createSwitch(ctx.state.pastePlainTextFix, (next) =>
        ctx.updateSetting({ pastePlainTextFix: next })
      )
    )
  );
  const predictorOn = Boolean(ctx.state.typingPredictorEnabled);
  const predictorRow = createRow(
    t('内联输入预测（实验）', 'Inline Typing Prediction (Beta)'),
    createSwitch(predictorOn, (next) => ctx.updateSetting({ typingPredictorEnabled: next })),
    t(
      '输入时实时展示行内灰字补全预览，按 Tab 采纳、Esc 忽略',
      'Show inline ghost completions while typing; press Tab to accept or Esc to dismiss'
    )
  );
  predictorRow.setAttribute('data-agyplus-role', 'typing-predictor-row');
  sendSec.card.appendChild(predictorRow);
  if (predictorOn) {
    const predictorAiRow = createRow(
      t('启用 AI 续写', 'Enable AI Continuation'),
      isRemoteHost
        ? createHostControlledBadge()
        : createSwitch(Boolean(ctx.state.typingPredictorAiEnabled), (next) =>
            ctx.updateSetting({ typingPredictorAiEnabled: next })
          ),
      t(
        '输入停顿片刻后调用本地静默通道生成短句续写，发送前自动脱敏敏感密钥',
        'Generate short sentence continuations after a brief pause via local channel with automatic secret redaction'
      )
    );
    predictorAiRow.setAttribute('data-agyplus-role', 'typing-predictor-ai-row');
    sendSec.card.appendChild(predictorAiRow);
  }

  const assistSec = createSection(t('提示词与指令辅助', 'Prompt & Command Assist'));
  assistSec.card.appendChild(
    createRow(
      t('智能提示词优化按钮', 'Prompt Optimizer Button'),
      createSwitch(
        ctx.state.promptOptimizerEnabled !== false,
        (next) => ctx.updateSetting({ promptOptimizerEnabled: next })
      ),
      t(
        `输入框底栏显示润色按钮（Alt+O / ${optEnhanceHk}）`,
        `Show Prompt Optimizer button in composer (Alt+O / ${optEnhanceHk})`
      )
    )
  );

  if (ctx.state.promptOptimizerEnabled !== false) {
    const isHostManagedApi = isRemoteHost;
    assistSec.card.appendChild(
      createRow(
        t('提示词优化通道', 'Optimizer Channel'),
        createToggleGroup(
          [
            { value: 'native', label: t('内置免配', 'Built-in') },
            { value: 'custom', label: t('自定义 API', 'Custom API') }
          ],
          ctx.state.promptOptimizerProvider === 'custom' ? 'custom' : 'native',
          (next) => ctx.updateSetting({ promptOptimizerProvider: next })
        ),
        t(
          '内置复用当前账号；自定义支持 OpenAI / Anthropic / Gemini 接口',
          'Built-in uses active account; Custom supports OpenAI / Anthropic / Gemini APIs'
        )
      )
    );

    if (ctx.state.promptOptimizerProvider !== 'custom') {
      const rpcRow = createRow(
        t('优先内置零污染通道', 'Prefer Isolated Local Channel'),
        isHostManagedApi
          ? createHostControlledBadge()
          : createSwitch(ctx.state.promptOptimizerUseModelRpc !== false, (next) =>
              ctx.updateSetting({ promptOptimizerUseModelRpc: next })
            ),
        t(
          '优先通过本地静默通道直接润色，不产生临时空白会话；不可用时自动回退',
          'Polish directly through the local silent channel without creating stray chats; falls back automatically'
        )
      );
      rpcRow.setAttribute('data-agyplus-role', 'prompt-optimizer-rpc-row');
      assistSec.card.appendChild(rpcRow);
    }

    const projAwareRow = createRow(
      t('项目文件感知', 'Project File Awareness'),
      isHostManagedApi
        ? createHostControlledBadge()
        : createSwitch(Boolean(ctx.state.promptOptimizerProjectAware), (next) =>
            ctx.updateSetting({ promptOptimizerProjectAware: next })
          ),
      t(
        '优化提示词时自动检索当前工作区相关文件路径摘要作为上下文参考',
        'Automatically include matching workspace file paths as context when polishing prompts'
      )
    );
    projAwareRow.setAttribute('data-agyplus-role', 'prompt-optimizer-project-aware-row');
    assistSec.card.appendChild(projAwareRow);

    if (ctx.state.promptOptimizerProvider === 'custom') {
      const curApiType =
        typeof ctx.normalizeOptimizerApiType === 'function'
          ? ctx.normalizeOptimizerApiType(ctx.state.promptOptimizerApiType)
          : 'openai';
      const curPreset = OPTIMIZER_API_PRESETS[curApiType] || OPTIMIZER_API_PRESETS.openai;
      assistSec.card.appendChild(
        createRow(
          t('接口类型', 'API Type'),
          isHostManagedApi
            ? createHostControlledBadge()
            : createToggleGroup(
                [
                  { value: 'openai', label: 'OpenAI' },
                  { value: 'openai-responses', label: 'Responses' },
                  { value: 'anthropic', label: 'Anthropic' },
                  { value: 'gemini', label: 'Gemini' }
                ],
                curApiType,
                (nextType) => {
                  if (nextType === curApiType) return;
                  const nextPreset =
                    OPTIMIZER_API_PRESETS[nextType] || OPTIMIZER_API_PRESETS.openai;
                  const presetUrls = new Set(
                    Object.values(OPTIMIZER_API_PRESETS).map((p) => p.baseUrl.replace(/\/+$/, ''))
                  );
                  const presetModels = new Set(
                    Object.values(OPTIMIZER_API_PRESETS).map((p) => p.model)
                  );
                  const curUrl = String(ctx.state.promptOptimizerBaseUrl || '')
                    .trim()
                    .replace(/\/+$/, '');
                  const curModel = String(ctx.state.promptOptimizerModel || '').trim();
                  const patch = { promptOptimizerApiType: nextType };
                  if (!curUrl || presetUrls.has(curUrl)) {
                    patch.promptOptimizerBaseUrl = nextPreset.baseUrl;
                  }
                  if (!curModel || presetModels.has(curModel)) {
                    patch.promptOptimizerModel = nextPreset.model;
                  }
                  ctx.updateSetting(patch);
                }
              ),
          t(
            'OpenAI (/chat/completions)、Responses (/responses)、Anthropic (/v1/messages)、Gemini (:generateContent)',
            'OpenAI (/chat/completions), Responses (/responses), Anthropic (/v1/messages), Gemini (:generateContent)'
          )
        )
      );
      assistSec.card.appendChild(
        createRow(
          t('接口地址', 'API Base URL'),
          isHostManagedApi
            ? createHostControlledBadge()
            : createCompactInput({
                value: ctx.state.promptOptimizerBaseUrl,
                placeholder: curPreset.baseUrl,
                widthPx: 236,
                onSave: (val, sync) => ctx.persistState({ promptOptimizerBaseUrl: val.trim() }, sync)
              })
        )
      );
      assistSec.card.appendChild(
        createRow(
          'API Key',
          isHostManagedApi
            ? createHostControlledBadge()
            : createPasswordInput({
                value: ctx.state.promptOptimizerApiKey,
                placeholder: curPreset.keyPlaceholder,
                widthPx: 236,
                onSave: (val, sync) => ctx.persistState({ promptOptimizerApiKey: val.trim() }, sync)
              })
        )
      );
      assistSec.card.appendChild(
        createRow(
          t('模型名称', 'Model ID'),
          isHostManagedApi
            ? createHostControlledBadge()
            : createCompactInput({
                value: ctx.state.promptOptimizerModel,
                placeholder: curPreset.model,
                widthPx: 180,
                onSave: (val, sync) =>
                  ctx.persistState({ promptOptimizerModel: val.trim() || curPreset.model }, sync)
              })
        )
      );
    }
  }

  assistSec.card.appendChild(
    createRow(
      t('快捷指令模板库', 'Quick Prompt Snippets'),
      createSwitch(
        ctx.state.promptSnippetsEnabled !== false,
        (next) => ctx.updateSetting({ promptSnippetsEnabled: next })
      ),
      t(
        '输入框底栏显示快捷模板与草稿收藏 (Alt+S)，支持 /tpl:名称 传参展开',
        'Show quick templates & saved drafts in composer (Alt+S), supports /tpl:name parameterized expansion'
      )
    )
  );
  // Overlap vs native Queued Messages: keep independent; Alt+Q stages local drafts without interrupting the turn.
  assistSec.card.appendChild(
    createRow(
      t('运行中待发指令队列', 'Follow-up Draft Queue'),
      createSwitch(
        ctx.state.draftQueueEnabled !== false,
        (next) => ctx.updateSetting({ draftQueueEnabled: next })
      ),
      t(
        '本地暂存多条待发草稿 (Alt+Q)，不打断当前推理',
        'Stage multiple follow-up drafts locally (Alt+Q) without interrupting active turns'
      )
    )
  );

  const convoSec = createSection(t('会话管理与浏览', 'Conversations & Navigation'));
  convoSec.card.appendChild(
    createRow(
      t('单项目默认展开会话数', 'Conversations per Project'),
      createStepperControl({
        value: ctx.state.sidebarProjectMaxConvos ?? 6,
        defaultValue: 6,
        min: 1,
        max: 10,
        step: 1,
        unit: '',
        onChange: (next) => {
          ctx.persistState({ sidebarProjectMaxConvos: next }, true);
          ctx.applySidebarConvoLimit();
        }
      }),
      t(
        '单项目默认显示条数（右键置顶项不计入上限）',
        'Default visible items per project (excludes pinned)'
      )
    )
  );
  convoSec.card.appendChild(
    createRow(
      t('项目会话分批展开', 'Stepwise Project Expand'),
      createSwitch(
        ctx.state.projectStepwiseExpandEnabled !== false,
        (next) => ctx.updateSetting({ projectStepwiseExpandEnabled: next })
      ),
      t(
        '按默认条数分批展开，关闭则直接展开全部',
        'Expand project chats in batches instead of all at once'
      )
    )
  );
  convoSec.card.appendChild(
    createRow(
      t('侧边栏顶部运行中与未读监控栏', 'Sidebar Running & Unread Monitor Bar'),
      createSwitch(
        ctx.state.sidebarMonitorBarEnabled !== false,
        (next) => ctx.updateSetting({ sidebarMonitorBarEnabled: next })
      ),
      t(
        '显示运行中与未读计数，点击可快速跳转',
        'Show running & unread counts with quick jump'
      )
    )
  );
  convoSec.card.appendChild(
    createRow(
      t('独立未读会话自动置顶至项目上方', 'Pin Standalone Unread Above Projects'),
      createSwitch(
        ctx.state.unreadSectionTopEnabled !== false,
        (next) => ctx.updateSetting({ unreadSectionTopEnabled: next })
      ),
      t(
        '仅将未归属项目的未读会话提至项目上方',
        'Pin standalone unread chats above Projects'
      )
    )
  );

  const pinnedIds = Array.isArray(ctx.state.projectPinnedCascadeIds)
    ? ctx.state.projectPinnedCascadeIds
    : [];
  if (pinnedIds.length > 0) {
    const pinCtrlWrap = document.createElement('div');
    pinCtrlWrap.className = 'flex items-center gap-2';
    const countBadge = document.createElement('span');
    countBadge.className = 'text-xs text-muted-foreground font-mono tabular-nums';
    countBadge.textContent = t(`${pinnedIds.length} 项`, `${pinnedIds.length} pinned`);
    pinCtrlWrap.appendChild(countBadge);
    pinCtrlWrap.appendChild(
      createActionButton(t('清空置顶', 'Clear All'), () => {
        ctx.persistState({ projectPinnedCascadeIds: [] }, true);
        ctx.applySidebarConvoLimit();
        if (typeof ctx.syncProjectPinRowIndicators === 'function') {
          ctx.syncProjectPinRowIndicators();
        }
        ctx.refreshModalControls();
      })
    );
    convoSec.card.appendChild(
      createRow(
        t('已项目内置顶会话', 'Pinned in Projects'),
        pinCtrlWrap,
        t(
          '在会话右键或「...」菜单中可将任意会话项目内置顶',
          'Pin chats inside their project via right-click or "..." menu'
        )
      )
    );
  }

  // Hidden Projects manager row + inline collapsible list
  const hiddenProjIds = Array.isArray(ctx.state.hiddenProjectIds)
    ? ctx.state.hiddenProjectIds
    : [];
  let hiddenProjExpanded = Boolean(window.__AGYPLUS_EXPAND_HIDDEN_PROJECTS__);
  const hiddenCtrlWrap = document.createElement('div');
  hiddenCtrlWrap.className = 'flex items-center gap-2';

  const hiddenCountBadge = document.createElement('span');
  hiddenCountBadge.setAttribute('data-agyplus-role', 'hidden-projects-count-badge');
  hiddenCountBadge.className = 'text-xs text-muted-foreground font-mono tabular-nums';
  hiddenCtrlWrap.appendChild(hiddenCountBadge);

  const showAllHiddenBtn = createActionButton(t('全部显示', 'Show All'), () => {
    if (typeof ctx.unhideAllProjects === 'function') {
      ctx.unhideAllProjects({ skipModalRefresh: true });
    } else {
      ctx.updateSetting({ hiddenProjectIds: [] });
    }
    syncHiddenProjectsSection();
  });
  showAllHiddenBtn.setAttribute('data-agyplus-role', 'hidden-projects-panel-show-all');
  hiddenCtrlWrap.appendChild(showAllHiddenBtn);

  const toggleManagerBtn = createActionButton(
    hiddenProjExpanded ? t('收起', 'Collapse') : t('管理', 'Manage'),
    () => {
      hiddenProjExpanded = !hiddenProjExpanded;
      window.__AGYPLUS_EXPAND_HIDDEN_PROJECTS__ = hiddenProjExpanded;
      syncHiddenProjectsSection();
    },
    hiddenProjExpanded ? UI_ICONS.chevronUp : UI_ICONS.chevronDown
  );
  toggleManagerBtn.setAttribute('data-agyplus-role', 'hidden-projects-toggle-manager');
  hiddenCtrlWrap.appendChild(toggleManagerBtn);

  const hiddenProjectsRow = createRow(
    t('隐藏项目管理', 'Hidden Projects'),
    hiddenCtrlWrap,
    t(
      '隐藏侧边栏中不常用的项目，不会删除任何会话；也可在项目右键或「...」菜单中快速隐藏',
      'Hide unused projects from the sidebar without deleting chats; also available in project right-click & "..." menus'
    )
  );
  hiddenProjectsRow.setAttribute('data-agyplus-role', 'hidden-projects-row');
  convoSec.card.appendChild(hiddenProjectsRow);

  const hiddenManagerWrap = document.createElement('div');
  hiddenManagerWrap.setAttribute('data-agyplus-role', 'hidden-projects-manager');
  hiddenManagerWrap.className = 'px-3 pb-3 pt-1 flex flex-col gap-2';
  hiddenManagerWrap.style.display = hiddenProjExpanded ? 'flex' : 'none';
  convoSec.card.appendChild(hiddenManagerWrap);

  let hiddenFilterQuery = String(window.__AGYPLUS_HIDDEN_PROJECTS_QUERY__ || '');
  let hiddenListScrollBox = null;

  function renderHiddenProjectsListItems(listBox, projects) {
    const prevScroll = listBox.scrollTop;
    listBox.innerHTML = '';
    const q = hiddenFilterQuery.trim().toLowerCase();
    const filtered = q
      ? projects.filter(
          (p) =>
            String(p.label || '').toLowerCase().includes(q) ||
            String(p.folderPath || '').toLowerCase().includes(q)
        )
      : projects;

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'py-3 text-center text-xs text-muted-foreground';
      empty.textContent = q
        ? t('未找到匹配项目', 'No matching projects')
        : t('暂无可管理的侧边栏项目', 'No sidebar projects detected');
      listBox.appendChild(empty);
      return;
    }

    for (const proj of filtered) {
      const itemRow = document.createElement('div');
      itemRow.setAttribute('data-agyplus-project-id', proj.id);
      itemRow.className =
        'flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-secondary/50 transition-colors';

      const leftInfo = document.createElement('div');
      leftInfo.className = 'flex items-center gap-2 min-w-0 flex-1';

      const iconWrap = document.createElement('span');
      iconWrap.className = proj.isHidden
        ? 'shrink-0 inline-flex items-center text-muted-foreground opacity-50'
        : 'shrink-0 inline-flex items-center text-muted-foreground';
      iconWrap.innerHTML = UI_ICONS.folder;
      leftInfo.appendChild(iconWrap);

      const labelEl = document.createElement('span');
      labelEl.className = proj.isHidden
        ? 'text-xs text-muted-foreground line-through truncate'
        : 'text-xs text-foreground truncate';
      labelEl.textContent = proj.label || proj.id;
      if (proj.folderPath) {
        attachTooltip(labelEl, proj.folderPath);
      }
      leftInfo.appendChild(labelEl);

      if (proj.count > 0) {
        const cntEl = document.createElement('span');
        cntEl.className = 'text-[11px] font-mono tabular-nums text-muted-foreground opacity-75 shrink-0';
        cntEl.textContent = String(proj.count);
        leftInfo.appendChild(cntEl);
      }

      if (proj.isHidden) {
        const tag = document.createElement('span');
        tag.className =
          'px-1.5 py-0.5 rounded text-[10px] font-medium bg-secondary text-muted-foreground shrink-0';
        tag.textContent = t('已隐藏', 'Hidden');
        leftInfo.appendChild(tag);
      }

      const actBtn = createActionButton(
        proj.isHidden ? t('显示', 'Show') : t('隐藏', 'Hide'),
        () => {
          if (typeof ctx.setProjectHidden === 'function') {
            ctx.setProjectHidden(proj.id, !proj.isHidden, proj.label || '', {
              skipModalRefresh: true
            });
          }
          syncHiddenProjectsSection();
        },
        proj.isHidden ? UI_ICONS.eye : UI_ICONS.eyeOff
      );
      actBtn.style.height = '24px';
      actBtn.style.padding = '0 8px';
      actBtn.style.fontSize = '11px';

      itemRow.appendChild(leftInfo);
      itemRow.appendChild(actBtn);
      listBox.appendChild(itemRow);
    }
    if (prevScroll > 0) listBox.scrollTop = prevScroll;
  }

  function syncHiddenProjectsSection() {
    const curHiddenIds = Array.isArray(ctx.state.hiddenProjectIds)
      ? ctx.state.hiddenProjectIds
      : [];
    const curCount = curHiddenIds.length;
    hiddenCountBadge.textContent =
      curCount > 0
        ? t(`${curCount} 个已隐藏`, `${curCount} hidden`)
        : t('全部可见', 'All visible');
    showAllHiddenBtn.style.display = curCount > 0 ? '' : 'none';
    toggleManagerBtn.innerHTML = `<span class="shrink-0 inline-flex items-center">${
      hiddenProjExpanded ? UI_ICONS.chevronUp : UI_ICONS.chevronDown
    }</span><span>${escapeHtml(
      hiddenProjExpanded ? t('收起', 'Collapse') : t('管理', 'Manage')
    )}</span>`;
    hiddenManagerWrap.style.display = hiddenProjExpanded ? 'flex' : 'none';
    if (!hiddenProjExpanded) return;

    const allProjects =
      typeof ctx.getKnownSidebarProjects === 'function' ? ctx.getKnownSidebarProjects() : [];

    // Rebuild search + list container cleanly while preserving input focus when typing
    if (!hiddenListScrollBox || !hiddenManagerWrap.contains(hiddenListScrollBox)) {
      hiddenManagerWrap.innerHTML = '';
      if (allProjects.length >= 6) {
        const searchInput = document.createElement('input');
        searchInput.type = 'text';
        searchInput.value = hiddenFilterQuery;
        searchInput.placeholder = t('搜索项目名称…', 'Filter projects…');
        searchInput.setAttribute('data-agyplus-role', 'hidden-projects-search');
        searchInput.className =
          'w-full h-7 px-2.5 text-xs rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground outline-none focus:border-primary';
        searchInput.addEventListener('input', (e) => {
          hiddenFilterQuery = String(e.target.value || '');
          window.__AGYPLUS_HIDDEN_PROJECTS_QUERY__ = hiddenFilterQuery;
          if (hiddenListScrollBox) {
            const latest =
              typeof ctx.getKnownSidebarProjects === 'function'
                ? ctx.getKnownSidebarProjects()
                : [];
            renderHiddenProjectsListItems(hiddenListScrollBox, latest);
          }
        });
        hiddenManagerWrap.appendChild(searchInput);
      }
      hiddenListScrollBox = document.createElement('div');
      hiddenListScrollBox.setAttribute('data-agyplus-role', 'hidden-projects-list-box');
      hiddenListScrollBox.className =
        'rounded-lg border border-border bg-background/60 p-1 flex flex-col gap-0.5 overflow-y-auto';
      hiddenListScrollBox.style.maxHeight = '232px';
      hiddenManagerWrap.appendChild(hiddenListScrollBox);
    }

    renderHiddenProjectsListItems(hiddenListScrollBox, allProjects);
  }

  syncHiddenProjectsSection();

  convoSec.card.appendChild(
    createRow(
      t('对话右上角快捷工具条', 'Conversation Quick Toolbar'),
      createSwitch(
        ctx.state.convoQuickToolsEnabled !== false,
        (next) => ctx.updateSetting({ convoQuickToolsEnabled: next })
      ),
      t(
        '右上角提供大纲、跳顶/底与 Markdown 导出',
        'Top-right outline, jump & Markdown export bar'
      )
    )
  );
  convoSec.card.appendChild(
    createRow(
      t('流式输出防强制滚底', 'Smart Scroll Lock on Stream'),
      createSwitch(
        ctx.state.smartScrollLock !== false,
        (next) => ctx.updateSetting({ smartScrollLock: next })
      ),
      t(
        '向上翻阅历史时锁定滚动，防止流式拉回底部',
        'Lock scroll position when reading up during stream'
      )
    )
  );
  if (typeof ctx.getHostPref === 'function' && typeof ctx.setHostPref === 'function') {
    const verboseOn = Boolean(ctx.getHostPref('verboseConversationSteps', false));
    convoSec.card.appendChild(
      createRow(
        t('默认展开完整执行步骤', 'Expand Verbose Conversation Steps'),
        createSwitch(verboseOn, (next) => {
          ctx.setHostPref('verboseConversationSteps', next);
          ctx.refreshModalControls();
        })
      )
    );
  }

  const monitorSec = createSection(t('状态栏与对话监测', 'Status Bar & Turn Indicators'));
  // Overlap vs native Context/Quota indicator: keep independent; AGY+ mounts left-side always-on pills.
  monitorSec.card.appendChild(
    createRow(
      t('模型配额余量胶囊', 'Live Model Quota Pill'),
      createSwitch(
        ctx.state.quotaMonitorEnabled !== false,
        (next) => ctx.updateSetting({ quotaMonitorEnabled: next })
      ),
      t(
        '输入框左侧常驻 5h / 周限额倒计时、耗尽预测与低额切号',
        'Always-on 5h/weekly quota countdowns, depletion forecast & quick switch'
      )
    )
  );
  monitorSec.card.appendChild(
    createRow(
      t('上下文圆环与 Token 遥测胶囊', 'Context Ring & Token Telemetry Pill'),
      createSwitch(
        ctx.state.telemetryPillEnabled !== false,
        (next) => ctx.updateSetting({ telemetryPillEnabled: next })
      ),
      t(
        '输入框左侧显示上下文占用圆环、Token 构成与 /compact 快捷填入',
        'Context usage ring, 3-part token breakdown & /compact quick-fill'
      )
    )
  );
  monitorSec.card.appendChild(
    createRow(
      t('每轮对话底部 Token 与耗时监测条', 'Inline Per-Turn Token & Duration Badge'),
      createSwitch(
        ctx.state.turnTelemetryBadgeEnabled !== false,
        (next) => ctx.updateSetting({ turnTelemetryBadgeEnabled: next })
      ),
      t(
        '每轮末尾显示速率、Token 与耗时，点击查看明细',
        'Show speed, tokens & duration per turn; click for details'
      )
    )
  );

  sections.appendChild(sendSec.sec);
  sections.appendChild(assistSec.sec);
  sections.appendChild(convoSec.sec);
  sections.appendChild(monitorSec.sec);
  container.appendChild(outer);
}

const cacheUiState = window.__AGYPLUS_CACHE_UI_STATE__ || {
  scan: null,
  loading: false,
  cleaning: false,
  cleaningTaskId: '',
  detailsOpen: false,
  feedbackText: '',
  feedbackTone: ''
};
window.__AGYPLUS_CACHE_UI_STATE__ = cacheUiState;

function formatCacheBytes(bytes) {
  const n = Math.max(0, Number(bytes) || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function collectProtectedConversationIds() {
  const ids = new Set();
  if (typeof ctx.getActiveConversationId === 'function') {
    const cur = ctx.getActiveConversationId();
    if (cur) ids.add(cur);
  }
  if (typeof ctx.collectSidebarMonitorData === 'function') {
    try {
      const m = ctx.collectSidebarMonitorData();
      for (const it of [...(m.runningList || []), ...(m.bgTaskList || []), ...(m.pendingList || [])]) {
        if (it && it.cid) ids.add(it.cid);
      }
    } catch {}
  }
  return [...ids];
}

function resolveBrainConversationTitle(taskId) {
  try {
    const { store } = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : {};
    const st = store && typeof store.getState === 'function' ? store.getState() : null;
    const sum = st && st.trajectorySummaries && st.trajectorySummaries.summaries?.[taskId];
    const title = String(sum?.summary || sum?.title || '').trim();
    if (title) return title;
  } catch {}
  return t(`历史会话 ${String(taskId).slice(0, 8)}`, `Session ${String(taskId).slice(0, 8)}`);
}

async function refreshCacheStorageScan(slotEl) {
  if (ctx.hostMode === 'web' || !ctx.state.bridgePort || cacheUiState.loading) return;
  cacheUiState.loading = true;
  if (slotEl) renderCacheStorageCardBody(slotEl);
  try {
    const activeIds = collectProtectedConversationIds();
    const qs = `?keep=5&activeIds=${encodeURIComponent(activeIds.join(','))}`;
    const resp = await ctx.bridgeFetch(`/api/cache/scan${qs}`, { method: 'GET' });
    const data = await resp.json();
    if (data && data.ok && data.scan) {
      cacheUiState.scan = data.scan;
    }
  } catch {}
  cacheUiState.loading = false;
  const liveSlot = document.querySelector('[data-agyplus-role="cache-storage-slot"]') || slotEl;
  if (liveSlot) renderCacheStorageCardBody(liveSlot);
}

async function triggerCacheStorageClean(mode, targetTaskId = '') {
  if (ctx.hostMode === 'web' || !ctx.state.bridgePort || cacheUiState.cleaning) return;
  cacheUiState.cleaning = true;
  cacheUiState.cleaningTaskId = targetTaskId || '';
  cacheUiState.feedbackText = '';
  const slotEl = document.querySelector('[data-agyplus-role="cache-storage-slot"]');
  if (slotEl) renderCacheStorageCardBody(slotEl);
  try {
    const activeIds = collectProtectedConversationIds();
    const resp = await ctx.bridgeFetch('/api/cache/clean', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: mode || 'smart',
        targetTaskId: targetTaskId || '',
        keepRecentCount: 5,
        activeIds,
        includeLogs: true,
        includeAppCache: true
      })
    });
    const data = await resp.json();
    if (data && data.ok) {
      if (data.scan) cacheUiState.scan = data.scan;
      cacheUiState.feedbackTone = 'ok';
      cacheUiState.feedbackText = t(
        `已安全释放 ${formatCacheBytes(data.freedBytes)}（清理 ${data.deletedFiles || 0} 个缓存文件）`,
        `Safely freed ${formatCacheBytes(data.freedBytes)} (${data.deletedFiles || 0} cache files removed)`
      );
    } else {
      cacheUiState.feedbackTone = 'err';
      cacheUiState.feedbackText = (data && data.error) || t('清理失败', 'Cleanup failed');
    }
  } catch (err) {
    cacheUiState.feedbackTone = 'err';
    cacheUiState.feedbackText = err.message || String(err);
  }
  cacheUiState.cleaning = false;
  cacheUiState.cleaningTaskId = '';
  const liveSlot = document.querySelector('[data-agyplus-role="cache-storage-slot"]');
  if (liveSlot) renderCacheStorageCardBody(liveSlot);
}

function renderCacheStorageCardBody(slot) {
  if (!slot) return;
  slot.innerHTML = '';
  const scan = cacheUiState.scan;
  if (!scan) {
    const emptyRow = document.createElement('div');
    emptyRow.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;padding:4px 0;font-size:12px;color:var(--muted-foreground);';
    emptyRow.textContent = cacheUiState.loading
      ? t('正在扫描本地缓存目录...', 'Scanning local cache directories...')
      : t('尚未扫描本地缓存体积', 'Cache storage not scanned yet');
    const scanBtn = createActionButton(
      cacheUiState.loading ? t('扫描中...', 'Scanning...') : t('立即扫描', 'Scan Now'),
      () => refreshCacheStorageScan(slot),
      cacheUiState.loading ? '' : UI_ICONS.refresh
    );
    emptyRow.appendChild(scanBtn);
    slot.appendChild(emptyRow);
    return;
  }

  const cats = scan.categories || {};
  const reclaimBytes = Number(scan.totalReclaimableBytes) || 0;
  const protectedBytes = Number(scan.protectedCoreBytes) || 0;

  const topBar = document.createElement('div');
  topBar.style.cssText =
    'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:2px 0 8px 0;';

  const metricWrap = document.createElement('div');
  metricWrap.style.cssText = 'display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;';
  metricWrap.innerHTML = `
    <div style="display:flex;align-items:baseline;gap:5px;">
      <span style="font-size:12px;color:var(--muted-foreground);">${escapeHtml(
        t('可安全释放', 'Reclaimable')
      )}</span>
      <span data-agyplus-role="cache-reclaimable-val" style="font-size:15px;font-weight:600;font-family:var(--font-mono,monospace);color:${
        reclaimBytes > 50 * 1024 * 1024 ? 'var(--agyplus-warning)' : 'var(--agyplus-success)'
      };">${escapeHtml(formatCacheBytes(reclaimBytes))}</span>
    </div>
    <div style="display:flex;align-items:baseline;gap:5px;">
      <span style="font-size:11.5px;color:var(--muted-foreground);">${escapeHtml(
        t('受保护核心数据', 'Protected Core')
      )}</span>
      <span style="font-size:12px;font-family:var(--font-mono,monospace);color:var(--foreground);">${escapeHtml(
        formatCacheBytes(protectedBytes)
      )}</span>
      <span style="font-size:11px;color:var(--muted-foreground);">(${escapeHtml(
        t(`${scan.taskCount || 0} 个会话`, `${scan.taskCount || 0} chats`)
      )})</span>
    </div>
  `;

  const btnGroup = document.createElement('div');
  btnGroup.style.cssText = 'display:flex;align-items:center;gap:6px;flex-shrink:0;';

  const rescanBtn = createActionButton(
    cacheUiState.loading ? t('扫描中...', 'Scanning...') : t('扫描', 'Scan'),
    () => refreshCacheStorageScan(slot),
    cacheUiState.loading ? '' : UI_ICONS.refresh
  );
  rescanBtn.setAttribute('data-agyplus-role', 'cache-scan-btn');

  const cleanBtn = createActionButton(
    cacheUiState.cleaning && !cacheUiState.cleaningTaskId
      ? t('清理中...', 'Cleaning...')
      : t('一键安全瘦身', 'Smart Clean'),
    () => triggerCacheStorageClean('smart', ''),
    cacheUiState.cleaning && !cacheUiState.cleaningTaskId ? '' : UI_ICONS.clean
  );
  cleanBtn.setAttribute('data-agyplus-role', 'cache-smart-clean-btn');
  cleanBtn.title = t(
    '仅清理非活跃步骤与临时缓存，保留会话与文档',
    'Clean inactive step & temp cache; keep chats & docs'
  );
  if (reclaimBytes <= 0 || cacheUiState.cleaning) {
    cleanBtn.disabled = true;
    cleanBtn.style.opacity = '0.5';
  } else {
    cleanBtn.style.borderColor = 'color-mix(in srgb, var(--agyplus-accent) 45%, transparent)';
    cleanBtn.style.color = 'var(--agyplus-accent)';
  }

  btnGroup.appendChild(rescanBtn);
  btnGroup.appendChild(cleanBtn);
  topBar.appendChild(metricWrap);
  topBar.appendChild(btnGroup);
  slot.appendChild(topBar);

  const grid = document.createElement('div');
  grid.style.cssText =
    'display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px;';
  const items = [
    {
      label: t('步骤输出缓存', 'Step Cache'),
      val: cats.stepOutputs?.reclaimableBytes || 0
    },
    {
      label: t('临时沙盒草稿', 'Sandbox & Temp'),
      val: cats.tempSandbox?.reclaimableBytes || 0
    },
    {
      label: t('冗余全量日志', 'Verbose Logs'),
      val: cats.verboseLogs?.reclaimableBytes || 0
    },
    {
      label: t('客户端渲染缓存', 'Render Cache'),
      val: cats.appRenderCache?.reclaimableBytes || 0
    }
  ];
  for (const item of items) {
    const cell = document.createElement('div');
    cell.style.cssText =
      'padding:6px 8px;border-radius:7px;border:1px solid var(--border);background:color-mix(in srgb,var(--secondary) 30%,transparent);display:flex;flex-direction:column;gap:2px;';
    cell.innerHTML = `
      <span style="font-size:11px;color:var(--muted-foreground);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(
        item.label
      )}</span>
      <span style="font-size:12px;font-weight:600;font-family:var(--font-mono,monospace);color:var(--foreground);">${escapeHtml(
        formatCacheBytes(item.val)
      )}</span>
    `;
    grid.appendChild(cell);
  }
  slot.appendChild(grid);

  if (cacheUiState.feedbackText) {
    const fb = document.createElement('div');
    const isOk = cacheUiState.feedbackTone === 'ok';
    fb.style.cssText = `font-size:11.5px;padding:5px 8px;border-radius:6px;margin-bottom:8px;color:${
      isOk ? 'var(--agyplus-success)' : 'var(--agyplus-danger)'
    };background:${
      isOk
        ? 'color-mix(in srgb,var(--agyplus-success) 12%,transparent)'
        : 'color-mix(in srgb,var(--agyplus-danger) 12%,transparent)'
    };`;
    fb.textContent = cacheUiState.feedbackText;
    slot.appendChild(fb);
  }

  const topTasks = Array.isArray(scan.topTasks) ? scan.topTasks : [];
  if (topTasks.length > 0) {
    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.setAttribute('data-agyplus-role', 'cache-details-toggle');
    toggleBtn.style.cssText =
      'display:inline-flex;align-items:center;gap:4px;background:transparent;border:none;padding:2px 0;font-size:11.5px;color:var(--muted-foreground);cursor:pointer;';
    toggleBtn.innerHTML = `<span class="shrink-0 inline-flex items-center">${
      cacheUiState.detailsOpen ? UI_ICONS.chevronUp : UI_ICONS.chevronDown
    }</span><span>${escapeHtml(
      cacheUiState.detailsOpen
        ? t(`收起大体积会话缓存明细 (${topTasks.length})`, `Hide Bulky Session Caches (${topTasks.length})`)
        : t(`查看大体积会话缓存明细 (${topTasks.length})`, `View Bulky Session Caches (${topTasks.length})`)
    )}</span>`;
    toggleBtn.addEventListener('click', () => {
      cacheUiState.detailsOpen = !cacheUiState.detailsOpen;
      renderCacheStorageCardBody(slot);
    });
    slot.appendChild(toggleBtn);

    if (cacheUiState.detailsOpen) {
      const listWrap = document.createElement('div');
      listWrap.setAttribute('data-agyplus-role', 'cache-tasks-list');
      listWrap.style.cssText =
        'margin-top:6px;max-height:196px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;padding:4px;border-radius:8px;border:1px solid var(--border);background:color-mix(in srgb,var(--secondary) 20%,transparent);';
      for (const task of topTasks) {
        const row = document.createElement('div');
        row.style.cssText =
          'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 7px;border-radius:6px;background:var(--background);border:1px solid var(--border);';
        const titleStr = resolveBrainConversationTitle(task.id);
        const left = document.createElement('div');
        left.style.cssText = 'min-width:0;flex:1;display:flex;flex-direction:column;gap:1px;';
        const badgeHtml = task.isProtected
          ? `<span style="font-size:10px;padding:0 5px;border-radius:4px;background:color-mix(in srgb,var(--agyplus-accent) 14%,transparent);color:var(--agyplus-accent);flex-shrink:0;">${escapeHtml(
              task.isActive ? t('当前活跃', 'Active') : t('近期保护', 'Recent')
            )}</span>`
          : task.reclaimableBytes > 0
            ? `<span style="font-size:10px;padding:0 5px;border-radius:4px;background:color-mix(in srgb,var(--agyplus-warning) 14%,transparent);color:var(--agyplus-warning);flex-shrink:0;">${escapeHtml(
                t(`可省 ${formatCacheBytes(task.reclaimableBytes)}`, `Save ${formatCacheBytes(task.reclaimableBytes)}`)
              )}</span>`
            : '';
        left.innerHTML = `
          <div style="display:flex;align-items:center;gap:6px;min-width:0;">
            <span style="font-size:12px;font-weight:500;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(
              titleStr
            )}</span>
            ${badgeHtml}
          </div>
          <span style="font-size:10.5px;color:var(--muted-foreground);font-family:var(--font-mono,monospace);">${escapeHtml(
            `${formatCacheBytes(task.totalBytes)} · ${task.fileCount || 0} ${t('文件', 'files')} · ${task.id.slice(0, 8)}`
          )}</span>
        `;

        const actions = document.createElement('div');
        actions.style.cssText = 'display:flex;align-items:center;gap:4px;flex-shrink:0;';

        const openDirBtn = createActionButton(
          '',
          () => {
            ctx
              .bridgeFetch('/api/cache/reveal', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ targetTaskId: task.id })
              })
              .catch(() => {});
          },
          UI_ICONS.folder
        );
        openDirBtn.title = t('在资源管理器中打开目录', 'Reveal folder in file manager');
        openDirBtn.setAttribute('aria-label', t('打开目录', 'Open folder'));
        openDirBtn.style.padding = '0 6px';
        openDirBtn.style.height = '24px';
        actions.appendChild(openDirBtn);

        if (!task.isProtected && task.reclaimableBytes > 0) {
          const itemCleanBtn = createActionButton(
            cacheUiState.cleaningTaskId === task.id
              ? '...'
              : t('瘦身', 'Clean'),
            () => triggerCacheStorageClean('task', task.id)
          );
          itemCleanBtn.title = t('清理此会话的步骤与临时缓存', 'Clean step & temp cache for this chat');
          itemCleanBtn.style.height = '24px';
          itemCleanBtn.style.padding = '0 7px';
          actions.appendChild(itemCleanBtn);
        }

        row.appendChild(left);
        row.appendChild(actions);
        listWrap.appendChild(row);
      }
      slot.appendChild(listWrap);
    }
  }
}

function renderAgentTab(container) {
  const { outer, sections } = createPageShell(t('智能值守', 'Autopilot & Alerts'));
  const isWebHost = ctx.hostMode === 'web';
  const isGatewayClient = Boolean(window.__AGYPLUS_GATEWAY_ACTIVE__);

  const guardSec = createSection(t('无人值守与安全护栏', 'Autopilot & Guardrails'));
  // Overlap vs native Terminal Command Auto Execution: keep independent; AGY+ evaluates live in-flight cards with AST guardrails.
  guardSec.card.appendChild(
    createRow(
      t('安全权限自动放行', 'Safe Permission Auto-Approve'),
      isWebHost || isGatewayClient
        ? createHostControlledBadge()
        : createSwitch(
            Boolean(ctx.state.autoAcceptSafe),
            (next) => ctx.updateSetting({ autoAcceptSafe: next })
          ),
      t(
        '对当前回合即时生效，自动放行安全文件/工具/终端审批并拦截高危命令',
        'Applies immediately to active turns across file/tool/terminal cards with destructive command blocking'
      )
    )
  );
  guardSec.card.appendChild(
    createRow(
      t('异常中断自动重试', 'Auto-Retry on Transient Error'),
      createSwitch(
        Boolean(ctx.state.autoRetryInterrupted),
        (next) => ctx.updateSetting({ autoRetryInterrupted: next })
      ),
      t(
        '网络波动或限流中断时自动重试（单轮最多 3 次）',
        'Auto-retry on transient errors (max 3 per turn)'
      )
    )
  );
  const retryGuardOn = Boolean(ctx.state.nativeRetryGuardEnabled);
  guardSec.card.appendChild(
    createRow(
      t('原生重试上限熔断', 'Native Retry Circuit Breaker'),
      createSwitch(retryGuardOn, (next) =>
        ctx.updateSetting({ nativeRetryGuardEnabled: next })
      ),
      t(
        '底层模型重试次数或等待时长超出上限时自动中止，避免漫长干等',
        'Automatically stop built-in model retry loops once attempt or wait limits are exceeded'
      )
    )
  );
  if (retryGuardOn) {
    guardSec.card.appendChild(
      createRow(
        t('最大允许重试次数', 'Max Allowed Attempts'),
        createStepperControl({
          value: ctx.state.nativeRetryMaxAttempts ?? 3,
          defaultValue: 3,
          min: 0,
          max: 8,
          step: 1,
          unit: t('次', ''),
          onChange: (next) => ctx.updateSetting({ nativeRetryMaxAttempts: next })
        }),
        t(
          '允许底层自动重试的最大次数（0 表示首次退避即熔断）',
          'Maximum built-in retry attempts allowed before halting (0 trips on the first retry)'
        )
      )
    );
    guardSec.card.appendChild(
      createRow(
        t('单次最大等待时长', 'Max Single Backoff Wait'),
        createStepperControl({
          value: ctx.state.nativeRetryMaxWaitSec ?? 30,
          defaultValue: 30,
          min: 10,
          max: 240,
          step: 10,
          unit: 's',
          onChange: (next) => ctx.updateSetting({ nativeRetryMaxWaitSec: next })
        }),
        t(
          '单次重试倒计时超过该秒数时立即熔断',
          'Trip immediately when a single retry countdown exceeds this duration'
        )
      )
    );
    guardSec.card.appendChild(
      createRow(
        t('熔断后动作', 'On Limit Reached'),
        createToggleGroup(
          [
            { value: 'stop', label: t('仅熔断停止', 'Stop Only') },
            { value: 'cooldown-retry', label: t('短退避重发', 'Short-Backoff Retry') }
          ],
          ctx.state.nativeRetryGuardAction === 'cooldown-retry' ? 'cooldown-retry' : 'stop',
          (next) => ctx.updateSetting({ nativeRetryGuardAction: next })
        ),
        t(
          '「仅熔断停止」会立即中止并给出快捷操作；「短退避重发」会打断长等待并在 5 秒后重试（单轮最多 2 次）',
          'Stop Only halts with quick recovery actions; Short-Backoff Retry cuts long waits and retries after 5s (max 2 per turn)'
        )
      )
    );
  }
  if (isWebHost || isGatewayClient) {
    guardSec.card.appendChild(
      createRow(
        t('任务运行期间防止系统休眠', 'Prevent System Sleep'),
        createHostControlledBadge()
      )
    );
  } else if (typeof ctx.getHostPref === 'function' && typeof ctx.setHostPref === 'function') {
    const awakeOn = Boolean(ctx.getHostPref('keepComputerAwake', false));
    guardSec.card.appendChild(
      createRow(
        t('任务运行期间防止系统休眠', 'Prevent System Sleep'),
        createSwitch(awakeOn, (next) => {
          ctx.setHostPref('keepComputerAwake', next);
          ctx.refreshModalControls();
        })
      )
    );
  }

  const soundSec = createSection(t('完成提醒与音效', 'Completion Alerts & Sound'));
  const notifyEnabled = Boolean(ctx.state.taskCompleteNotify);
  soundSec.card.appendChild(
    createRow(
      isWebHost
        ? t('长任务完成提示音与通知', 'Task Completion Chime & Alert')
        : t('长任务完成提示音与桌面通知', 'Task Completion Chime & Alert'),
      createSwitch(
        notifyEnabled,
        (next) => ctx.updateSetting({ taskCompleteNotify: next })
      ),
      isWebHost
        ? t(
            '超 6 秒任务完成播提示音，后台时发通知',
            'Chime when tasks (>6s) finish; notify if unfocused'
          )
        : t(
            '超 6 秒任务完成播提示音，后台时发桌面通知',
            'Chime when tasks (>6s) finish; notify if unfocused'
          )
    )
  );

  if (notifyEnabled) {
    const soundPresetWrap = document.createElement('div');
    soundPresetWrap.className = 'flex items-center gap-2';
    soundPresetWrap.appendChild(
      createToggleGroup(
        [
          { value: 'harmonic', label: t('柔和和弦', 'Harmonic') },
          { value: 'crystal', label: t('清脆水晶', 'Crystal') },
          { value: 'terminal', label: t('极客蜂鸣', 'Terminal') }
        ],
        ctx.state.chimeSoundPreset || 'harmonic',
        (next) => {
          ctx.updateSetting({ chimeSoundPreset: next });
          if (typeof ctx.playCompletionChime === 'function') {
            ctx.playCompletionChime(next);
          }
        }
      )
    );
    soundPresetWrap.appendChild(
      createActionButton(t('试听', 'Test'), () => {
        if (typeof ctx.playCompletionChime === 'function') {
          ctx.playCompletionChime();
        }
      })
    );
    soundSec.card.appendChild(createRow(t('提示音音色', 'Sound Preset'), soundPresetWrap));
  }

  sections.appendChild(guardSec.sec);
  sections.appendChild(soundSec.sec);

  // === Official Lifecycle Hooks Section (P1-3) ===
  const hooksUiState = (window.__AGYPLUS_HOOKS_UI_STATE__ = window.__AGYPLUS_HOOKS_UI_STATE__ || {
    loading: false,
    busy: false,
    status: null,
    message: '',
    tone: 'muted',
    fetchedAt: 0
  });
  const hooksHeaderPill = createCompactStatusPill(t('检测中…', 'Checking…'), 'muted', 'hooks-status-pill');
  const hooksSec = createSection(t('官方生命周期增强', 'Lifecycle Hooks'), hooksHeaderPill);
  hooksSec.sec.setAttribute('data-agyplus-role', 'host-hooks-section');

  const syncHooksStatusUi = (metaEl) => {
    if (isWebHost || isGatewayClient) {
      hooksHeaderPill.textContent = t('由宿主机管理', 'Host managed');
      return;
    }
    const st = hooksUiState.status;
    let pillText = t('未启用', 'Off');
    let pillTone = 'muted';
    if (hooksUiState.busy) {
      pillText = t('同步中…', 'Syncing…');
      pillTone = 'info';
    } else if (hooksUiState.tone === 'err' && hooksUiState.message) {
      pillText = t('同步异常', 'Sync Error');
      pillTone = 'danger';
    } else if (st && st.corrupt) {
      pillText = t('配置损坏', 'Config Error');
      pillTone = 'danger';
    } else if (st && (st.postCompactRehydrateInstalled || st.preToolSafetyHookInstalled)) {
      const cnt =
        (st.postCompactRehydrateInstalled ? 1 : 0) + (st.preToolSafetyHookInstalled ? 1 : 0);
      pillText = t(`已同步 ${cnt} 项`, `Synced (${cnt})`);
      pillTone = 'ok';
    } else if (hooksUiState.loading && !st) {
      pillText = t('检测中…', 'Checking…');
      pillTone = 'muted';
    }
    const freshPill = createCompactStatusPill(pillText, pillTone, 'hooks-status-pill');
    hooksHeaderPill.style.cssText = freshPill.style.cssText;
    hooksHeaderPill.textContent = freshPill.textContent;

    if (metaEl && metaEl.isConnected) {
      if (hooksUiState.message) {
        metaEl.textContent = hooksUiState.message;
        metaEl.style.color =
          hooksUiState.tone === 'err'
            ? 'var(--agyplus-danger)'
            : hooksUiState.tone === 'ok'
            ? 'var(--agyplus-success)'
            : 'var(--muted-foreground)';
      } else if (st && st.corrupt) {
        metaEl.textContent = t('检测到现有钩子配置文件格式异常，已保护未覆盖', 'Existing hook config malformed; left untouched');
        metaEl.style.color = 'var(--agyplus-danger)';
      } else if (st) {
        const userCnt = Number(st.userHookCount) || 0;
        const activeCnt =
          (st.postCompactRehydrateInstalled ? 1 : 0) + (st.preToolSafetyHookInstalled ? 1 : 0);
        metaEl.textContent =
          activeCnt > 0
            ? t(
                `已安全同步 ${activeCnt} 项增强${userCnt > 0 ? ` · 保留 ${userCnt} 项自定义规则` : ''}`,
                `${activeCnt} active${userCnt > 0 ? ` · ${userCnt} custom kept` : ''}`
              )
            : t(
                `尚未启用增强${userCnt > 0 ? ` · 已有 ${userCnt} 项自定义规则` : ''}`,
                `Inactive${userCnt > 0 ? ` · ${userCnt} custom hooks` : ''}`
              );
        metaEl.style.color = 'var(--muted-foreground)';
      } else {
        metaEl.textContent = t('正在检查本地同步状态…', 'Checking sync status…');
        metaEl.style.color = 'var(--muted-foreground)';
      }
    }
  };

  if (isWebHost || isGatewayClient) {
    syncHooksStatusUi(null);
    hooksSec.card.appendChild(
      createRow(t('官方生命周期增强', 'Lifecycle Hooks'), createHostControlledBadge())
    );
  } else {
    const hooksMetaSpan = document.createElement('span');
    hooksMetaSpan.setAttribute('data-agyplus-role', 'hooks-sync-meta');
    hooksMetaSpan.style.cssText =
      'font-size:11.5px;color:var(--muted-foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';

    const triggerHooksSync = async (patchObj = {}) => {
      if (Object.keys(patchObj).length > 0) {
        ctx.persistState(patchObj, true);
      }
      if (typeof ctx.bridgeFetch !== 'function') return;
      hooksUiState.busy = true;
      hooksUiState.message = '';
      hooksUiState.tone = 'muted';
      syncHooksStatusUi(hooksMetaSpan);
      try {
        const resp = await ctx.bridgeFetch('/api/hooks/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            postCompactRehydrateEnabled: Boolean(ctx.state.postCompactRehydrateEnabled),
            preToolSafetyHookEnabled: Boolean(ctx.state.preToolSafetyHookEnabled),
            preToolSafetyHookMode: ctx.state.preToolSafetyHookMode || 'smart'
          })
        });
        const data = await resp.json().catch(() => null);
        if (resp.ok && data && data.ok !== false) {
          hooksUiState.status = data.status || data;
          hooksUiState.fetchedAt = Date.now();
          hooksUiState.message = t('已实时同步至官方生命周期配置', 'Synced cleanly to host hooks');
          hooksUiState.tone = 'ok';
        } else {
          hooksUiState.message =
            (data && data.error) || t('同步失败，请稍后重试', 'Sync failed; try again');
          hooksUiState.tone = 'err';
        }
      } catch {
        hooksUiState.message = t('本地桥接服务暂不可用', 'Local bridge unavailable');
        hooksUiState.tone = 'err';
      } finally {
        hooksUiState.busy = false;
        syncHooksStatusUi(hooksMetaSpan);
      }
    };

    const rehydrateRow = createRow(
      t('压缩后自动恢复上下文', 'Auto-Rehydrate After Compaction'),
      createSwitch(Boolean(ctx.state.postCompactRehydrateEnabled), (next) => {
        triggerHooksSync({ postCompactRehydrateEnabled: next });
      }),
      t(
        '会话触发自动压缩后，将近期目标与活跃文件摘要重新注入模型视野',
        'Re-inject recent goals and active file summaries after automatic context compaction'
      )
    );
    rehydrateRow.setAttribute('data-agyplus-role', 'hooks-rehydrate-row');
    hooksSec.card.appendChild(rehydrateRow);

    const safetyOn = Boolean(ctx.state.preToolSafetyHookEnabled);
    const safetyRow = createRow(
      t('工具安全审批护栏', 'Pre-Tool Safety Guardrail'),
      createSwitch(safetyOn, (next) => {
        triggerHooksSync({ preToolSafetyHookEnabled: next }).then(() => {
          ctx.refreshModalControls();
        });
      }),
      t(
        '在终端命令或文件写入执行前自动校验高危操作，拦截破坏性指令并保护工作区边界',
        'Validate shell and file-write calls before execution, blocking destructive commands and protecting workspace boundaries'
      )
    );
    safetyRow.setAttribute('data-agyplus-role', 'hooks-safety-row');
    hooksSec.card.appendChild(safetyRow);

    if (safetyOn) {
      const modeRow = createRow(
        t('护栏执行模式', 'Guardrail Mode'),
        createToggleGroup(
          [
            { value: 'smart', label: t('智能', 'Smart') },
            { value: 'strict', label: t('严格', 'Strict') },
            { value: 'guard_only', label: t('仅拦截', 'Guard Only') }
          ],
          ['smart', 'strict', 'guard_only'].includes(ctx.state.preToolSafetyHookMode)
            ? ctx.state.preToolSafetyHookMode
            : 'smart',
          (nextMode) => {
            triggerHooksSync({ preToolSafetyHookMode: nextMode });
          },
          'smart'
        ),
        t(
          '智能模式自动放行只读与常规构建测试命令；严格模式仅放行只读；仅拦截模式只拦截高危操作',
          'Smart allows read-only & standard build/test; Strict allows read-only; Guard Only blocks high-risk commands'
        )
      );
      modeRow.setAttribute('data-agyplus-role', 'hooks-safety-mode-row');
      hooksSec.card.appendChild(modeRow);
    }

    const syncBarWrap = document.createElement('div');
    syncBarWrap.className = 'flex items-center gap-2 min-w-0';
    syncBarWrap.appendChild(hooksMetaSpan);
    const syncNowBtn = createActionButton(
      t('立即同步', 'Sync Now'),
      () => triggerHooksSync(),
      UI_ICONS.refresh
    );
    syncNowBtn.setAttribute('data-agyplus-role', 'hooks-sync-btn');
    syncBarWrap.appendChild(syncNowBtn);
    hooksSec.card.appendChild(createRow(t('同步状态', 'Sync Status'), syncBarWrap));

    syncHooksStatusUi(hooksMetaSpan);
    if (!hooksUiState.loading && Date.now() - hooksUiState.fetchedAt > 12000 && typeof ctx.bridgeFetch === 'function') {
      hooksUiState.loading = true;
      ctx
        .bridgeFetch('/api/hooks/status', { method: 'GET' })
        .then((r) => (r && r.ok ? r.json() : null))
        .then((d) => {
          if (d) {
            hooksUiState.status = d.status || d;
            hooksUiState.fetchedAt = Date.now();
          }
        })
        .catch(() => {})
        .finally(() => {
          hooksUiState.loading = false;
          syncHooksStatusUi(hooksMetaSpan);
        });
    }
  }
  sections.appendChild(hooksSec.sec);

  // === Remote Webhook Notifications Section (P1-4) ===
  const webhookUiState = (window.__AGYPLUS_WEBHOOK_UI_STATE__ = window.__AGYPLUS_WEBHOOK_UI_STATE__ || {
    testing: false,
    feedbackText: '',
    feedbackTone: 'muted'
  });
  const webhookSec = createSection(t('长任务远程通知 (Webhook)', 'Remote Task Alerts (Webhook)'));
  webhookSec.sec.setAttribute('data-agyplus-role', 'webhook-section');

  if (isWebHost || isGatewayClient) {
    webhookSec.card.appendChild(
      createRow(t('长任务远程通知', 'Remote Task Alerts'), createHostControlledBadge())
    );
  } else {
    const whEnabled = Boolean(ctx.state.webhookEnabled);
    webhookSec.card.appendChild(
      createRow(
        t('启用远程通知推送', 'Enable Remote Alerts'),
        createSwitch(whEnabled, (next) => ctx.updateSetting({ webhookEnabled: next })),
        t(
          '长任务完成、异常中断或出现待审批弹窗时，通过 Webhook 推送提醒至手机或群聊',
          'Push alerts to your messaging channel when long tasks complete, fail, or need approval'
        )
      )
    );

    if (whEnabled) {
      const curType = ['feishu', 'dingtalk', 'wecom', 'bark', 'custom'].includes(ctx.state.webhookType)
        ? ctx.state.webhookType
        : 'feishu';
      const urlPlaceholders = {
        feishu: 'https://open.feishu.cn/open-apis/bot/v2/hook/...',
        dingtalk: 'https://oapi.dingtalk.com/robot/send?access_token=...',
        wecom: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=...',
        bark: 'https://api.day.app/<device_key>/',
        custom: 'https://example.com/webhook'
      };
      webhookSec.card.appendChild(
        createRow(
          t('推送渠道', 'Channel'),
          createToggleGroup(
            [
              { value: 'feishu', label: t('飞书', 'Feishu') },
              { value: 'dingtalk', label: t('钉钉', 'DingTalk') },
              { value: 'wecom', label: t('企微', 'WeCom') },
              { value: 'bark', label: 'Bark' },
              { value: 'custom', label: t('自定义', 'Custom') }
            ],
            curType,
            (nextType) => ctx.updateSetting({ webhookType: nextType })
          )
        )
      );

      const urlInput = createCompactInput({
        value: ctx.state.webhookUrl || '',
        placeholder: urlPlaceholders[curType] || urlPlaceholders.custom,
        widthPx: 268,
        onSave: (val, sync) => ctx.persistState({ webhookUrl: val.trim() }, sync)
      });
      urlInput.setAttribute('data-agyplus-role', 'webhook-url-input');
      webhookSec.card.appendChild(createRow(t('推送地址', 'Webhook URL'), urlInput));

      const secretWrap = createPasswordInput({
        value: ctx.state.webhookSecret || '',
        placeholder: t('可选，用于签名校验', 'Optional signing secret'),
        widthPx: 236,
        onSave: (val, sync) => ctx.persistState({ webhookSecret: val.trim() }, sync)
      });
      secretWrap.setAttribute('data-agyplus-role', 'webhook-secret-input');
      webhookSec.card.appendChild(
        createRow(
          t('签名密钥', 'Signing Secret'),
          secretWrap,
          t(
            '飞书/钉钉机器人安全设置中的加签密钥，或自定义通道请求签名密钥',
            'Optional signing secret for Feishu/DingTalk security verification or custom HMAC signature'
          )
        )
      );

      const curEvents = {
        complete: ctx.state.webhookEvents?.complete !== false,
        error: ctx.state.webhookEvents?.error !== false,
        approval: ctx.state.webhookEvents?.approval !== false
      };
      const eventsWrap = document.createElement('div');
      eventsWrap.setAttribute('data-agyplus-role', 'webhook-events-group');
      eventsWrap.className = 'inline-flex items-center gap-1.5 flex-wrap';
      for (const [evKey, zhLbl, enLbl] of [
        ['complete', '任务完成', 'Complete'],
        ['error', '异常中断', 'Error'],
        ['approval', '等待审批', 'Approval']
      ]) {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.setAttribute('data-agyplus-webhook-event', evKey);
        const renderPillStyle = (on) => {
          pill.setAttribute('aria-pressed', String(on));
          pill.style.cssText = `height:26px;padding:0 10px;border-radius:7px;font-size:11.5px;font-weight:${
            on ? '600' : '500'
          };border:1px solid ${
            on ? 'color-mix(in srgb,var(--agyplus-accent) 42%,transparent)' : 'var(--border)'
          };background:${
            on ? 'color-mix(in srgb,var(--agyplus-accent) 14%,transparent)' : 'transparent'
          };color:${
            on ? 'var(--agyplus-accent)' : 'var(--muted-foreground)'
          };cursor:pointer;outline:none;transition:all 120ms ease;`;
        };
        pill.textContent = t(zhLbl, enLbl);
        renderPillStyle(curEvents[evKey]);
        pill.addEventListener('click', (e) => {
          e.preventDefault();
          const nextOn = !(ctx.state.webhookEvents?.[evKey] !== false);
          ctx.persistState({ webhookEvents: { [evKey]: nextOn } }, true);
          renderPillStyle(nextOn);
        });
        eventsWrap.appendChild(pill);
      }
      webhookSec.card.appendChild(createRow(t('触发事件', 'Trigger Events'), eventsWrap));

      webhookSec.card.appendChild(
        createRow(
          t('附带局域网快捷链接', 'Attach LAN Quick Link'),
          createSwitch(Boolean(ctx.state.webhookIncludeGatewayLink), (next) =>
            ctx.updateSetting({ webhookIncludeGatewayLink: next })
          ),
          t(
            '开启跨端局域网访问时，在推送消息中附带直达对应会话的链接（自动剥离令牌）',
            'Include a token-free LAN deep link to open the conversation directly when LAN access is active'
          )
        )
      );

      const testWrap = document.createElement('div');
      testWrap.className = 'flex items-center gap-2 min-w-0';
      const testMsg = document.createElement('span');
      testMsg.setAttribute('data-agyplus-role', 'webhook-test-status');
      testMsg.style.cssText =
        'font-size:11.5px;max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted-foreground);';
      if (webhookUiState.feedbackText) {
        testMsg.textContent = webhookUiState.feedbackText;
        testMsg.style.color =
          webhookUiState.feedbackTone === 'ok'
            ? 'var(--agyplus-success)'
            : webhookUiState.feedbackTone === 'err'
            ? 'var(--agyplus-danger)'
            : 'var(--muted-foreground)';
      }

      const testLabel = t('发送测试通知', 'Send Test');
      const testBtn = createActionButton(testLabel, async () => {
        if (webhookUiState.testing) return;
        const urlVal = String(ctx.state.webhookUrl || '').trim();
        if (!urlVal) {
          webhookUiState.feedbackText = t('请先填写有效的推送地址', 'Enter a valid webhook URL first');
          webhookUiState.feedbackTone = 'err';
          testMsg.textContent = webhookUiState.feedbackText;
          testMsg.style.color = 'var(--agyplus-danger)';
          return;
        }
        webhookUiState.testing = true;
        testBtn.disabled = true;
        testMsg.textContent = t('正在发送测试…', 'Sending test…');
        testMsg.style.color = 'var(--muted-foreground)';
        try {
          if (typeof ctx.bridgeFetch !== 'function') throw new Error('Bridge unavailable');
          const resp = await ctx.bridgeFetch('/api/webhook/test', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              webhookType: ctx.state.webhookType || 'feishu',
              webhookUrl: urlVal,
              webhookSecret: ctx.state.webhookSecret || '',
              webhookIncludeGatewayLink: Boolean(ctx.state.webhookIncludeGatewayLink)
            })
          });
          const data = await resp.json().catch(() => null);
          if (resp.ok && data && data.ok) {
            const msSuffix = Number(data.latencyMs) > 0 ? ` (${Math.round(data.latencyMs)}ms)` : '';
            webhookUiState.feedbackText = t(`发送成功${msSuffix}`, `Delivered${msSuffix}`);
            webhookUiState.feedbackTone = 'ok';
            flashActionButtonState(testBtn, t('已送达', 'Sent'), testLabel, false, 1800);
          } else {
            throw new Error((data && data.error) || `HTTP ${resp.status}`);
          }
        } catch (err) {
          const msg = (err && err.message) || String(err);
          webhookUiState.feedbackText = t(`发送失败: ${msg}`, `Failed: ${msg}`);
          webhookUiState.feedbackTone = 'err';
          flashActionButtonState(testBtn, t('发送失败', 'Failed'), testLabel, true, 2000);
        } finally {
          webhookUiState.testing = false;
          if (testBtn.isConnected) testBtn.disabled = false;
          if (testMsg.isConnected) {
            testMsg.textContent = webhookUiState.feedbackText;
            testMsg.style.color =
              webhookUiState.feedbackTone === 'ok'
                ? 'var(--agyplus-success)'
                : 'var(--agyplus-danger)';
          }
        }
      });
      testBtn.setAttribute('data-agyplus-role', 'webhook-test-btn');
      testWrap.appendChild(testMsg);
      testWrap.appendChild(testBtn);
      webhookSec.card.appendChild(createRow(t('连通性测试', 'Test Notification'), testWrap));
    }
  }
  sections.appendChild(webhookSec.sec);

  container.appendChild(outer);
}

function encodeQrSvg(text, sizePx = 148) {
  const bytes = Array.from(new TextEncoder().encode(String(text || '')));
  const SPECS = [
    [1, 26, 19, 7, 0],
    [2, 44, 34, 10, 18],
    [3, 70, 55, 15, 22],
    [4, 100, 80, 20, 26],
    [5, 134, 108, 26, 30]
  ];
  const spec = SPECS.find((s) => bytes.length + 2 <= s[2]);
  if (!spec) return '';
  const [ver, , dataCw, ecCw, alignPos] = spec;
  const dim = 17 + ver * 4;

  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  const maxBits = dataCw * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  while (bits.length & 7) bits.push(0);

  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    data.push(b);
  }
  let padToggle = 0;
  while (data.length < dataCw) {
    data.push(padToggle ? 0x11 : 0xec);
    padToggle ^= 1;
  }

  const exp = new Uint8Array(512);
  const log = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    exp[i] = x;
    log[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) exp[i] = exp[i - 255];
  const gfMul = (a, b) => (a && b ? exp[log[a] + log[b]] : 0);

  let gen = [1];
  for (let i = 0; i < ecCw; i++) {
    const next = new Array(gen.length + 1).fill(0);
    for (let j = 0; j < gen.length; j++) {
      next[j] ^= gen[j];
      next[j + 1] ^= gfMul(gen[j], exp[i]);
    }
    gen = next;
  }

  const rem = new Uint8Array(ecCw);
  for (const d of data) {
    const factor = d ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecCw - 1] = 0;
    if (factor) {
      for (let j = 0; j < ecCw; j++) rem[j] ^= gfMul(gen[j + 1], factor);
    }
  }

  const codewords = [...data, ...rem];
  const grid = Array.from({ length: dim }, () => new Int8Array(dim).fill(-1));
  const reserved = Array.from({ length: dim }, () => new Uint8Array(dim));

  const setMod = (r, c, v) => {
    if (r >= 0 && r < dim && c >= 0 && c < dim) {
      grid[r][c] = v ? 1 : 0;
      reserved[r][c] = 1;
    }
  };

  const drawFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setMod(r0 + dr, c0 + dc, inOuter && (onBorder || inCore));
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, dim - 7);
  drawFinder(dim - 7, 0);

  if (alignPos) {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        setMod(alignPos + dr, alignPos + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
      }
    }
  }

  for (let i = 8; i < dim - 8; i++) {
    setMod(6, i, i % 2 === 0);
    setMod(i, 6, i % 2 === 0);
  }

  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8][i] = 1;
      reserved[i][8] = 1;
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][dim - 1 - i] = 1;
    reserved[dim - 1 - i][8] = 1;
  }
  setMod(dim - 8, 8, 1);

  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;
  for (let right = dim - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < dim; vert++) {
      const r = upward ? dim - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (!reserved[r][c]) {
          const bit =
            bitIdx < totalBits ? (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1 : 0;
          bitIdx++;
          grid[r][c] = bit ^ ((r + c) % 2 === 0 ? 1 : 0);
        }
      }
    }
    upward = !upward;
  }

  const fmt = 0x77c4;
  const fmtCoords1 = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
  ];
  for (let i = 0; i < 15; i++) {
    const bit = (fmt >>> (14 - i)) & 1;
    const [r1, c1] = fmtCoords1[i];
    grid[r1][c1] = bit;
    if (i < 7) grid[dim - 1 - i][8] = bit;
    else grid[8][dim - 15 + i] = bit;
  }

  const margin = 2;
  const full = dim + margin * 2;
  let pathD = '';
  for (let r = 0; r < dim; r++) {
    for (let c = 0; c < dim; c++) {
      if (grid[r][c] === 1) pathD += `M${c + margin},${r + margin}h1v1h-1z`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 ${full} ${full}" shape-rendering="crispEdges" style="border-radius:10px;background:#ffffff;display:block;padding:6px;box-shadow:0 4px 14px rgba(0,0,0,0.22);"><path d="${pathD}" fill="#0f172a"/></svg>`;
}

function flashActionButtonState(btn, text, origLabel, isError = false, ms = 2000) {
  if (!btn) return;
  btn.disabled = false;
  btn.textContent = text;
  btn.style.borderColor = isError
    ? 'color-mix(in srgb, var(--agyplus-danger) 55%, transparent)'
    : 'color-mix(in srgb, var(--agyplus-success) 52%, transparent)';
  btn.style.color = isError ? 'var(--agyplus-danger)' : 'var(--agyplus-success)';
  setTimeout(() => {
    if (!btn.isConnected) return;
    btn.textContent = origLabel;
    btn.style.borderColor = '';
    btn.style.color = '';
  }, ms);
}

function copyTextWithFeedback(text, btn, origLabel) {
  if (!text) return;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).catch(() => {});
    }
  } catch {}
  flashActionButtonState(btn, t('已复制', 'Copied'), origLabel, false, 1500);
}

async function openUrlInForeground(targetUrl) {
  const cleanUrl = String(targetUrl || '').trim();
  if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) return false;
  try {
    if (window.electronNative && typeof window.electronNative.openExternal === 'function') {
      await window.electronNative.openExternal(cleanUrl);
      return true;
    }
  } catch {}
  if (ctx.hostMode === 'web') {
    window.open(cleanUrl, '_blank', 'noopener,noreferrer');
    return true;
  }
  try {
    if (typeof ctx.bridgeFetch === 'function') {
      const r = await ctx.bridgeFetch('/api/open-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: cleanUrl })
      });
      if (r && r.ok) return true;
    }
  } catch {}
  const res = await callWebBundleAction({ action: 'open-url', url: cleanUrl });
  return Boolean(res && res.ok);
}

async function downloadBinaryArtifact(opts, btn, origLabel, doneLabel) {
  const { desktopPath, gatewayPath, filename, mimeType } = opts;
  const bridgePort = Number(ctx.state && ctx.state.bridgePort) || 47835;
  if (btn) {
    btn.disabled = true;
    btn.textContent = t('正在下载...', 'Downloading...');
  }
  try {
    let resp;
    if (ctx.hostMode !== 'web') {
      resp =
        typeof ctx.bridgeFetch === 'function'
          ? await ctx.bridgeFetch(desktopPath)
          : await fetch(`http://127.0.0.1:${bridgePort}${desktopPath}`);
    } else {
      resp = await fetch(gatewayPath, { credentials: 'same-origin' });
    }
    if (!resp || !resp.ok) throw new Error('HTTP ' + (resp ? resp.status : 0));
    const buf = await resp.arrayBuffer();
    const blob = new Blob([buf], { type: mimeType || 'application/octet-stream' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
    flashActionButtonState(btn, doneLabel, origLabel, false, 2200);
  } catch {
    flashActionButtonState(btn, t('下载失败', 'Failed'), origLabel, true, 2200);
  }
}

function callWebBundleAction(payload) {
  const reqFn =
    typeof ctx.bridgeFetch === 'function'
      ? (opts) => ctx.bridgeFetch('/api/web-bundle', opts)
      : (opts) => fetch(`http://127.0.0.1:${Number(ctx.state && ctx.state.bridgePort) || 47835}/api/web-bundle`, opts);
  return reqFn({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {})
  })
    .then((r) => r.json())
    .catch(() => ({ ok: false }));
}

function callAutoStartToggle(enabled) {
  const reqFn =
    typeof ctx.bridgeFetch === 'function'
      ? (opts) => ctx.bridgeFetch('/api/autostart', opts)
      : (opts) => fetch(`http://127.0.0.1:${Number(ctx.state && ctx.state.bridgePort) || 47835}/api/autostart`, opts);
  return reqFn({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled: Boolean(enabled) })
  })
    .then((r) => r.json())
    .catch(() => ({ ok: false }));
}

function refreshBridgeRuntimeStatus() {
  if (ctx.hostMode === 'web') return;
  const reqFn =
    typeof ctx.bridgeFetch === 'function'
      ? () => ctx.bridgeFetch('/api/health')
      : () => fetch(`http://127.0.0.1:${Number(ctx.state && ctx.state.bridgePort) || 47835}/api/health`);
  reqFn()
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      if (!d) return;
      let shouldRefresh = false;
      if (d.gateway) {
        window.__AGYPLUS_GATEWAY_INFO__ = d.gateway;
        if (activeTab === 'web') shouldRefresh = true;
      }
      if (d.autoStart) {
        const prev = Boolean(window.__AGYPLUS_AUTOSTART_STATUS__ && window.__AGYPLUS_AUTOSTART_STATUS__.enabled);
        window.__AGYPLUS_AUTOSTART_STATUS__ = d.autoStart;
        if (prev !== Boolean(d.autoStart.enabled) && activeTab === 'general') {
          shouldRefresh = true;
        }
      }
      if (shouldRefresh) ctx.refreshModalControls();
    })
    .catch(() => {});
}

function renderWebMobileTab(container) {
  const bootGw =
    window.__AGYPLUS_GATEWAY_INFO__ ||
    (window.__AGYPLUS_BOOTSTRAP__ && window.__AGYPLUS_BOOTSTRAP__.gateway) ||
    {};
  const gwEnabled = Boolean(ctx.state.lanGatewayEnabled);
  const gwPort = Number(bootGw.port) || 47836;
  const gwToken = String(bootGw.token || '').trim();
  const encGwToken = gwToken ? encodeURIComponent(gwToken) : '';
  const lanIps =
    Array.isArray(bootGw.lanIps) && bootGw.lanIps.length ? bootGw.lanIps : ['127.0.0.1'];
  const selectedLanIp = lanIps.includes(window.__AGYPLUS_SELECTED_LAN_IP__)
    ? window.__AGYPLUS_SELECTED_LAN_IP__
    : lanIps[0];
  const lanOrigin = `http://${selectedLanIp}:${gwPort}`;
  const tokenQuery = encGwToken ? `?token=${encGwToken}` : '';
  const displayLanBaseUrl = `${lanOrigin}/`;
  const activeLanUrl = `${displayLanBaseUrl}${tokenQuery}`;
  const bridgePort = Number(ctx.state && ctx.state.bridgePort) || 47835;
  const isDesktopHost = ctx.hostMode !== 'web';
  const isGatewayWeb =
    ctx.hostMode === 'web' && (Boolean(window.__AGYPLUS_GATEWAY_ACTIVE__) || bridgePort > 0);
  const encBridgeTok = ctx.bridgeToken ? encodeURIComponent(ctx.bridgeToken) : '';
  const localUserscriptFallback = encBridgeTok
    ? `http://127.0.0.1:${bridgePort}/install/${encBridgeTok}/agy-plus.user.js`
    : `http://127.0.0.1:${bridgePort}/api/userscript.user.js`;
  const localGuideUrl =
    typeof ctx.withBridgeTokenQuery === 'function'
      ? ctx.withBridgeTokenQuery(`http://127.0.0.1:${bridgePort}/api/userscript-guide`)
      : `http://127.0.0.1:${bridgePort}/api/userscript-guide`;
  const lanGuideUrl = `${lanOrigin}/guide${tokenQuery}`;
  const activeGuideUrl = isGatewayWeb ? '/guide' : localGuideUrl;
  const gwInstallKey = String(window.__AGYPLUS_GATEWAY_INSTALL_KEY__ || gwToken || '').trim();
  const encGwInstallKey = gwInstallKey ? encodeURIComponent(gwInstallKey) : '';
  const activeUserscriptUrl = isGatewayWeb
    ? encGwInstallKey
      ? `${location.origin}/install/${encGwInstallKey}/agy-plus.user.js`
      : `${location.origin}/install/agy-plus.user.js`
    : gwEnabled
    ? encGwToken
      ? `${lanOrigin}/install/${encGwToken}/agy-plus.user.js`
      : `${lanOrigin}/install/agy-plus.user.js`
    : localUserscriptFallback;

  const { outer, sections } = createPageShell(t('跨端连接', 'Web & Mobile'));

  const gwSec = createSection(t('局域网免插件直连（手机 / 平板 / 浏览器）', 'LAN Direct Gateway'));

  if (!isDesktopHost) {
    const shieldCard = document.createElement('div');
    shieldCard.setAttribute('data-agyplus-role', 'gateway-host-shield');
    shieldCard.className = 'p-4 text-xs text-muted-foreground leading-relaxed';
    shieldCard.textContent = window.__AGYPLUS_GATEWAY_ACTIVE__
      ? t(
          '当前已通过局域网免插件直连网关访问。基于安全隔离策略，直连网关开关、网卡绑定与访问密钥仅允许在桌面客户端本地配置，跨端网关已自动屏蔽。',
          'Connected via LAN Direct Gateway. For security isolation, gateway switches, NIC binding, and access keys can only be configured on the local desktop client.'
        )
      : t(
          '基于安全隔离策略，局域网直连网关开关、网卡绑定与访问密钥仅允许在桌面客户端本地配置，网页端已自动屏蔽。',
          'For security isolation, LAN Direct Gateway switches, NIC binding, and access keys can only be configured on the local desktop client.'
        );
    gwSec.card.appendChild(shieldCard);
  } else {
    gwSec.card.appendChild(
      createRow(
        t('启用直连网关服务', 'Enable LAN Direct Gateway'),
        createSwitch(
          gwEnabled,
          (next) => {
            ctx.persistState({ lanGatewayEnabled: next }, true);
            ctx.refreshModalControls();
          }
        ),
        t(
          '启动密钥保护网关，同一 Wi-Fi 扫码即连',
          `Start key-protected port ${gwPort} proxy for Wi-Fi access`
        )
      )
    );
  }

  if (isDesktopHost && gwEnabled) {
    if (lanIps.length > 1) {
      const ipGroup = createToggleGroup(
        lanIps.map((ip) => ({ value: ip, label: ip })),
        selectedLanIp,
        (nextIp) => {
          window.__AGYPLUS_SELECTED_LAN_IP__ = nextIp;
          ctx.refreshModalControls();
        }
      );
      const grp = ipGroup.querySelector('[role="group"]');
      if (grp) {
        grp.style.height = 'auto';
        grp.style.flexWrap = 'wrap';
      }
      gwSec.card.appendChild(
        createRow(
          t('本机局域网 IP', 'Host LAN IP'),
          ipGroup,
          t(
            '请选手机与电脑同处一局域网的物理网卡 IP',
            'Pick the physical LAN IP shared with your phone'
          )
        )
      );
    }

    const urlBlock = document.createElement('div');
    urlBlock.style.cssText = 'padding:11px 12px;width:100%;display:flex;flex-direction:column;gap:9px;';

    const urlTop = document.createElement('div');
    urlTop.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;';
    const urlTitleWrap = document.createElement('div');
    urlTitleWrap.style.cssText = 'display:flex;align-items:center;gap:6px;min-width:0;flex:1;';
    const urlTitle = document.createElement('span');
    urlTitle.className = 'text-sm text-foreground';
    urlTitle.textContent = t('手机 / 浏览器直连地址', 'Mobile & Browser Access');
    urlTitleWrap.appendChild(urlTitle);
    urlTitleWrap.appendChild(
      createInfoIcon(
        t(
          '免密链接含访问密钥；更换密钥会立即下线旧设备',
          'Login link embeds key; resetting signs out old devices'
        )
      )
    );
    const openLanLabel = t('本机打开', 'Open');
    const openLanBtn = createActionButton(openLanLabel, async () => {
      const ok = await openUrlInForeground(activeLanUrl);
      if (ok) flashActionButtonState(openLanBtn, t('已打开', 'Opened'), openLanLabel, false, 1600);
    });
    urlTop.appendChild(urlTitleWrap);
    urlTop.appendChild(openLanBtn);
    urlBlock.appendChild(urlTop);

    const addrBar = document.createElement('div');
    addrBar.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;border-radius:8px;border:1px solid var(--border);background:color-mix(in srgb,var(--secondary) 35%,transparent);min-width:0;';
    const urlCode = document.createElement('code');
    urlCode.setAttribute('data-agyplus-part', 'gateway-secret');
    urlCode.style.cssText =
      'font-size:12.5px;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1;user-select:all;';
    urlCode.textContent = displayLanBaseUrl;
    addrBar.appendChild(urlCode);

    if (gwToken) {
      const maskedKey =
        gwToken.length > 8 ? `${gwToken.slice(0, 4)}••••${gwToken.slice(-4)}` : '••••••••';
      const keyChipLabel = `${t('密钥', 'Key')} ${maskedKey}`;
      const keyChipBtn = document.createElement('button');
      keyChipBtn.type = 'button';
      keyChipBtn.setAttribute('data-agyplus-part', 'gateway-secret');
      keyChipBtn.title = t('点击复制纯密钥', 'Click to copy raw key');
      keyChipBtn.style.cssText =
        'height:22px;padding:0 7px;border-radius:5px;border:1px solid var(--border);background:var(--secondary);color:var(--muted-foreground);font-size:11px;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;cursor:pointer;flex-shrink:0;white-space:nowrap;';
      keyChipBtn.textContent = keyChipLabel;
      keyChipBtn.addEventListener('click', () => {
        copyTextWithFeedback(gwToken, keyChipBtn, keyChipLabel);
      });
      addrBar.appendChild(keyChipBtn);
    }
    urlBlock.appendChild(addrBar);

    const urlActions = document.createElement('div');
    urlActions.style.cssText = 'display:flex;align-items:center;flex-wrap:wrap;gap:8px;';

    const qrToggleBtn = createActionButton(
      window.__AGYPLUS_QR_MODE__ === 'lan' ? t('收起二维码', 'Hide QR') : t('扫码直连', 'QR Code'),
      () => {
        window.__AGYPLUS_QR_MODE__ = window.__AGYPLUS_QR_MODE__ === 'lan' ? '' : 'lan';
        ctx.refreshModalControls();
      }
    );
    urlActions.appendChild(qrToggleBtn);

    const copyLinkLabel = t('复制免密链接', 'Copy Login Link');
    const copyLanBtn = createActionButton(copyLinkLabel, () => {
      copyTextWithFeedback(activeLanUrl, copyLanBtn, copyLinkLabel);
    });
    urlActions.appendChild(copyLanBtn);

    const justReset = Date.now() < (Number(window.__AGYPLUS_KEY_RESET_UNTIL__) || 0);
    const isConfirmingRotate =
      !justReset && Date.now() < (Number(window.__AGYPLUS_KEY_RESET_CONFIRM_UNTIL__) || 0);
    const rotateBaseLabel = t('更换访问密钥', 'Reset Access Key');
    const rotateConfirmLabel = t('确认更换并下线旧设备?', 'Confirm Key Reset?');
    const rotateBtn = createActionButton(
      justReset
        ? t('已更换并下线旧设备', 'Key Reset & Signed Out')
        : isConfirmingRotate
        ? rotateConfirmLabel
        : rotateBaseLabel,
      async () => {
        if (Date.now() < (Number(window.__AGYPLUS_KEY_RESET_UNTIL__) || 0)) return;
        if (Date.now() >= (Number(window.__AGYPLUS_KEY_RESET_CONFIRM_UNTIL__) || 0)) {
          if (window.__AGYPLUS_KEY_RESET_CONFIRM_TIMER__) {
            clearTimeout(window.__AGYPLUS_KEY_RESET_CONFIRM_TIMER__);
          }
          window.__AGYPLUS_KEY_RESET_CONFIRM_UNTIL__ = Date.now() + 4000;
          rotateBtn.textContent = rotateConfirmLabel;
          rotateBtn.style.borderColor = 'color-mix(in srgb, var(--agyplus-danger) 55%, transparent)';
          rotateBtn.style.color = 'var(--agyplus-danger)';
          rotateBtn.style.background = 'color-mix(in srgb, var(--agyplus-danger) 10%, transparent)';
          window.__AGYPLUS_KEY_RESET_CONFIRM_TIMER__ = setTimeout(() => {
            window.__AGYPLUS_KEY_RESET_CONFIRM_UNTIL__ = 0;
            window.__AGYPLUS_KEY_RESET_CONFIRM_TIMER__ = null;
            if (rotateBtn.isConnected) {
              rotateBtn.textContent = rotateBaseLabel;
              rotateBtn.style.borderColor = '';
              rotateBtn.style.color = '';
              rotateBtn.style.background = '';
            }
          }, 4000);
          return;
        }
        if (window.__AGYPLUS_KEY_RESET_CONFIRM_TIMER__) {
          clearTimeout(window.__AGYPLUS_KEY_RESET_CONFIRM_TIMER__);
          window.__AGYPLUS_KEY_RESET_CONFIRM_TIMER__ = null;
        }
        window.__AGYPLUS_KEY_RESET_CONFIRM_UNTIL__ = 0;
        rotateBtn.disabled = true;
        rotateBtn.textContent = t('正在更换...', 'Resetting...');
        const res = await callWebBundleAction({ action: 'rotate-gateway-token' });
        if (res && res.gateway) {
          window.__AGYPLUS_GATEWAY_INFO__ = res.gateway;
          window.__AGYPLUS_KEY_RESET_UNTIL__ = Date.now() + 2400;
          ctx.refreshModalControls();
          setTimeout(() => {
            if (activeTab === 'web' && document.querySelector(`[data-agyplus-ext="${MODAL_ATTR}"]`)) {
              ctx.refreshModalControls();
            }
          }, 2450);
        } else {
          flashActionButtonState(rotateBtn, t('更换失败', 'Failed'), rotateBaseLabel, true, 2000);
        }
      }
    );
    rotateBtn.setAttribute('data-agyplus-role', 'gateway-rotate-key-btn');
    if (justReset) {
      rotateBtn.style.borderColor = 'color-mix(in srgb, var(--agyplus-success) 52%, transparent)';
      rotateBtn.style.color = 'var(--agyplus-success)';
    } else if (isConfirmingRotate) {
      rotateBtn.style.borderColor = 'color-mix(in srgb, var(--agyplus-danger) 55%, transparent)';
      rotateBtn.style.color = 'var(--agyplus-danger)';
      rotateBtn.style.background = 'color-mix(in srgb, var(--agyplus-danger) 10%, transparent)';
    }
    urlActions.appendChild(rotateBtn);

    urlBlock.appendChild(urlActions);
    gwSec.card.appendChild(urlBlock);

    if (window.__AGYPLUS_QR_MODE__ === 'lan') {
      const qrBox = document.createElement('div');
      qrBox.className = 'py-3 px-4 border-t border-border flex items-center justify-center flex-wrap gap-4 bg-secondary/10';
      qrBox.innerHTML = `<div data-agyplus-part="gateway-qr" class="shrink-0">${encodeQrSvg(activeLanUrl, 132)}</div><div class="flex flex-col gap-1 min-w-0"><span class="text-xs font-medium text-foreground">${t('手机扫码免密直连', 'Scan QR to Connect')}</span><span class="text-xs font-mono text-muted-foreground select-all">${escapeHtml(displayLanBaseUrl)}</span></div>`;
      gwSec.card.appendChild(qrBox);
    }
  }

  const guideOpen = Boolean(window.__AGYPLUS_WEB_GUIDE_OPEN__);
  const guideToggleBtn = createActionButton(
    guideOpen ? t('收起教程', 'Hide Guide') : t('用途与安装教程', 'Setup Guide'),
    () => {
      window.__AGYPLUS_WEB_GUIDE_OPEN__ = !guideOpen;
      ctx.refreshModalControls();
    }
  );
  if (!guideOpen) {
    guideToggleBtn.style.borderColor = 'color-mix(in srgb, var(--agyplus-accent) 45%, transparent)';
    guideToggleBtn.style.background = 'color-mix(in srgb, var(--agyplus-accent) 12%, transparent)';
    guideToggleBtn.style.color = 'var(--agyplus-accent)';
  }
  const webSec = createSection(
    t('官方远程网页端 AGY+ 增强', 'Official Remote Web AGY+'),
    guideToggleBtn
  );

  if (guideOpen) {
    const gTab = window.__AGYPLUS_WEB_GUIDE_TAB__ || 'why';
    const guideBox = document.createElement('div');
    guideBox.setAttribute('data-agyplus-role', 'web-guide-box');
    guideBox.style.cssText =
      'padding:11px 12px;width:100%;display:flex;flex-direction:column;gap:8px;background:color-mix(in srgb,var(--agyplus-accent) 6%,transparent);';

    const gTabs = createToggleGroup(
      [
        { value: 'why', label: t('网页端作用', 'Purpose') },
        { value: 'ext', label: t('方式 1：扩展安装', 'Method 1: Extension') },
        { value: 'us', label: t('方式 2：油猴安装', 'Method 2: Userscript') }
      ],
      gTab,
      (next) => {
        window.__AGYPLUS_WEB_GUIDE_TAB__ = next;
        ctx.refreshModalControls();
      }
    );
    const gGrp = gTabs.querySelector('[role="group"]');
    if (gGrp) {
      gGrp.style.height = 'auto';
      gGrp.style.flexWrap = 'wrap';
    }
    guideBox.appendChild(gTabs);

    const gBody = document.createElement('div');
    gBody.style.cssText = 'font-size:12px;line-height:1.65;color:var(--secondary-foreground);';
    if (gTab === 'why') {
      gBody.innerHTML = isZh()
        ? `<div style="display:flex;flex-direction:column;gap:4px;"><div>• <strong style="color:var(--foreground);">上方「局域网免插件直连」</strong>：手机/平板与电脑处在同一网络时，免装任何插件扫码即连（自带完整 AGY+）。</div><div>• <strong style="color:var(--foreground);">本区「官方远程网页端 AGY+ 增强」</strong>：异地/外网通过浏览器访问官方 <code>antigravity.google.com</code> 远程连接电脑会话时，任选下方<strong>方式 1</strong> 或<strong>方式 2</strong> 安装后，即可为官方网页端开启 <strong>AGY+ 汉化、排版、配额监控与提示词优化</strong>。</div></div>`
        : `<div style="display:flex;flex-direction:column;gap:4px;"><div>• <strong style="color:var(--foreground);">LAN Gateway (Above)</strong>: Zero-install mobile access on the same network.</div><div>• <strong style="color:var(--foreground);">Official Remote Web AGY+ (Here)</strong>: Injects AGY+ localization, typography, quota monitor & prompt optimizer into <code>antigravity.google.com</code> via Method 1 or Method 2.</div></div>`;
    } else if (gTab === 'ext') {
      gBody.innerHTML = isZh()
        ? `<div>1. 点击下方<strong>「打开扩展目录」</strong>（其他电脑点「下载 .zip 包」并解压到固定文件夹）；<br>2. 浏览器地址栏输入 <code>chrome://extensions</code>（Edge 输入 <code>edge://extensions</code>）回车，开启右上角<strong>「开发者模式」</strong>；<br>3. 点击左上角<strong>「加载已解压的扩展程序」</strong>，选中该 <code>chrome-extension</code> 文件夹即生效。</div>`
        : `<div>1. Click <strong>Open Folder</strong> (or extract <code>.zip</code> on another PC);<br>2. Open <code>chrome://extensions</code> and enable <strong>Developer mode</strong>;<br>3. Click <strong>Load unpacked</strong> and select the <code>chrome-extension</code> folder.</div>`;
    } else {
      gBody.innerHTML = isZh()
        ? `<div>1. <strong style="color:var(--foreground);">先安装并开启油猴扩展</strong>（未开启扩展时打开链接只会显示 <code>.js</code> 源码）：电脑/安卓装 <strong>Tampermonkey</strong> 并确认扩展开关与「开发者模式」已打开；iPhone Safari 装 App Store 免费的 <strong>Stay</strong> 或 <strong>Userscripts</strong>；<br>2. <strong style="color:var(--foreground);">再导入脚本</strong>：点击下方<strong>「打开安装向导」</strong>或手机<strong>「扫码安装」</strong>，按向导页一键弹出安装。</div>`
        : `<div>1. <strong>Install & enable a script manager first</strong>: enable <strong>Tampermonkey</strong> (+ Developer Mode) on PC/Android or <strong>Stay / Userscripts</strong> on iOS Safari;<br>2. Click <strong>Install Guide</strong> or <strong>QR Code</strong> below to install.</div>`;
    }
    guideBox.appendChild(gBody);
    webSec.card.appendChild(guideBox);
  }

  const extBlock = document.createElement('div');
  extBlock.style.cssText = 'padding:11px 12px;width:100%;display:flex;flex-direction:column;gap:8px;';
  const extHeader = document.createElement('div');
  extHeader.style.cssText = 'display:flex;align-items:center;gap:6px;min-width:0;';
  const extTitle = document.createElement('span');
  extTitle.className = 'text-sm text-foreground';
  extTitle.textContent = t(
    '方式 1：桌面浏览器扩展 (Chrome / Edge)',
    'Method 1: Desktop Browser Extension (MV3)'
  );
  extHeader.appendChild(extTitle);
  extHeader.appendChild(
    createInfoIcon(
      t(
        '打开目录后在浏览器扩展页开启开发者模式并加载',
        'Open chrome://extensions -> Dev Mode -> Load Unpacked'
      )
    )
  );
  extBlock.appendChild(extHeader);

  const extRight = document.createElement('div');
  extRight.style.cssText = 'display:flex;align-items:center;flex-wrap:wrap;gap:8px;';

  if (isDesktopHost) {
    const revealExtLabel = t('打开扩展目录', 'Open Folder');
    const revealExtBtn = createActionButton(revealExtLabel, async () => {
      revealExtBtn.disabled = true;
      revealExtBtn.textContent = t('正在打开...', 'Opening...');
      const hasNativePicker = Boolean(
        window.electronNative && typeof window.electronNative.revealInFilePicker === 'function'
      );
      const res = await callWebBundleAction({
        action: 'reveal-extension',
        skipOsSpawn: hasNativePicker
      });
      if (res && res.ok) {
        if (res.gateway) window.__AGYPLUS_GATEWAY_INFO__ = res.gateway;
        if (hasNativePicker && res.fileUri) {
          try {
            await window.electronNative.revealInFilePicker(res.fileUri);
          } catch {
            await callWebBundleAction({ action: 'reveal-extension', skipOsSpawn: false });
          }
        }
        flashActionButtonState(
          revealExtBtn,
          t('已打开目录', 'Opened'),
          revealExtLabel,
          false,
          2000
        );
      } else {
        flashActionButtonState(
          revealExtBtn,
          t('打开失败', 'Failed'),
          revealExtLabel,
          true,
          2200
        );
      }
    });
    extRight.appendChild(revealExtBtn);
  }

  if (isDesktopHost || isGatewayWeb) {
    const dlZipLabel = t('下载 .zip 包', 'Download .zip');
    const dlZipBtn = createActionButton(dlZipLabel, () => {
      downloadBinaryArtifact(
        {
          desktopPath: '/api/extension.zip',
          gatewayPath: '/agy-plus-extension.zip',
          filename: 'agy-plus-extension.zip',
          mimeType: 'application/zip'
        },
        dlZipBtn,
        dlZipLabel,
        t('已下载 .zip', 'Downloaded')
      );
    });
    extRight.appendChild(dlZipBtn);
  }

  if (!isDesktopHost && !isGatewayWeb) {
    const activeWebNote = document.createElement('span');
    activeWebNote.style.cssText = 'font-size:12px;color:var(--agyplus-success);';
    activeWebNote.textContent = t(
      '当前网页版已激活 AGY+ 增强插件',
      'AGY+ web enhancement is active on this page'
    );
    extRight.appendChild(activeWebNote);
  }

  extBlock.appendChild(extRight);
  webSec.card.appendChild(extBlock);

  const usBlock = document.createElement('div');
  usBlock.style.cssText = 'padding:11px 12px;width:100%;display:flex;flex-direction:column;gap:8px;';
  const usHeader = document.createElement('div');
  usHeader.style.cssText = 'display:flex;align-items:center;gap:6px;min-width:0;';
  const usTitle = document.createElement('span');
  usTitle.className = 'text-sm text-foreground';
  usTitle.textContent = t(
    '方式 2：油猴脚本 (Tampermonkey / Stay / Userscripts)',
    'Method 2: Userscript (.user.js)'
  );
  usHeader.appendChild(usTitle);
  usHeader.appendChild(
    createInfoIcon(
      t(
        '请先装油猴或 Stay 扩展，再导入脚本',
        'Install Tampermonkey or Stay first, then add script'
      )
    )
  );
  usBlock.appendChild(usHeader);

  const usRight = document.createElement('div');
  usRight.style.cssText = 'display:flex;align-items:center;flex-wrap:wrap;gap:8px;';

  if (isDesktopHost || isGatewayWeb) {
    const guideBtnLabel = t('打开安装向导', 'Install Guide');
    const guideBtn = createActionButton(guideBtnLabel, async () => {
      const ok = await openUrlInForeground(activeGuideUrl);
      if (ok) {
        flashActionButtonState(
          guideBtn,
          t('已打开向导', 'Opened'),
          guideBtnLabel,
          false,
          1800
        );
      }
    });
    guideBtn.title = t('打开可视化油猴安装教程与一键导入页', 'Open visual install guide & 1-click installer');
    usRight.appendChild(guideBtn);

    const copyUsLabel = t('复制 .user.js 链接', 'Copy .user.js URL');
    const copyUsBtn = createActionButton(copyUsLabel, () => {
      copyTextWithFeedback(activeUserscriptUrl, copyUsBtn, copyUsLabel);
    });
    copyUsBtn.title = t('粘贴到油猴扩展「由 URL 安装」中使用', 'Paste into userscript manager Install from URL');
    usRight.appendChild(copyUsBtn);

    if (isDesktopHost) {
      const usQrBtn = createActionButton(
        window.__AGYPLUS_QR_MODE__ === 'userscript'
          ? t('收起二维码', 'Hide QR')
          : t('扫码安装', 'QR Code'),
        () => {
          window.__AGYPLUS_QR_MODE__ =
            window.__AGYPLUS_QR_MODE__ === 'userscript' ? '' : 'userscript';
          ctx.refreshModalControls();
        }
      );
      usRight.appendChild(usQrBtn);
    }
    usBlock.appendChild(usRight);
  }
  webSec.card.appendChild(usBlock);

  if (isDesktopHost && window.__AGYPLUS_QR_MODE__ === 'userscript') {
    const qrBox = document.createElement('div');
    qrBox.className = 'py-3 px-4 border-t border-border flex items-center justify-center flex-wrap gap-4 bg-secondary/10';
    if (gwEnabled) {
      qrBox.innerHTML = `<div data-agyplus-part="gateway-qr" class="shrink-0">${encodeQrSvg(lanGuideUrl, 132)}</div><div class="flex flex-col gap-1 min-w-0"><span class="text-xs font-medium text-foreground">${t('手机浏览器扫码打开安装向导', 'Scan for Mobile Install Guide')}</span><span class="text-xs text-muted-foreground">${t('先装 Stay (iOS) 或 Tampermonkey，再点安装', 'Install Stay / Tampermonkey first, then tap Install')}</span><span class="text-xs font-mono text-muted-foreground select-all">${escapeHtml(`${lanOrigin}/guide`)}</span></div>`;
    } else {
      const tipSpan = document.createElement('span');
      tipSpan.className = 'text-xs text-muted-foreground';
      tipSpan.textContent = t(
        '手机扫码安装需先开启局域网直连网关：',
        'Enable LAN Gateway first to scan from mobile:'
      );
      const enableQrBtn = createActionButton(t('开启网关并显示二维码', 'Enable & Show QR'), () => {
        ctx.persistState({ lanGatewayEnabled: true }, true);
        window.__AGYPLUS_QR_MODE__ = 'userscript';
        ctx.refreshModalControls();
      });
      qrBox.appendChild(tipSpan);
      qrBox.appendChild(enableQrBtn);
    }
    webSec.card.appendChild(qrBox);
  }

  sections.appendChild(gwSec.sec);
  sections.appendChild(webSec.sec);
  container.appendChild(outer);

  if ((!bootGw.lanIps || (gwEnabled && !bootGw.token)) && ctx.hostMode !== 'web') {
    refreshBridgeRuntimeStatus();
  }
}

function syncEntryUpdateDot() {
  const updCache = window.__AGYPLUS_UPDATE_CACHE__ || null;
  const hasUpd = Boolean(updCache && updCache.hasUpdate);
  const hasStartupAtt = Boolean(window.__AGYPLUS_STARTUP_ATTENTION__);
  const showDot = hasUpd || hasStartupAtt;
  const dot = document.querySelector('[data-agyplus-role="entry-update-dot"]');
  if (dot) {
    dot.style.display = showDot ? 'inline-block' : 'none';
    dot.style.background = hasUpd ? '#3186ff' : 'var(--agyplus-warning, #d97706)';
  }
  const navDot = document.querySelector('[data-agyplus-role="nav-update-dot"]');
  if (navDot) {
    navDot.style.display = showDot ? 'inline-block' : 'none';
    navDot.style.background = hasUpd ? 'var(--agyplus-accent)' : 'var(--agyplus-warning, #d97706)';
  }
  const btn = document.querySelector(`[data-agyplus-ext="${ENTRY_BTN_ATTR}"]`);
  if (btn && btn.getAttribute('data-agyplus-native-restore') !== 'true') {
    const isMac = /mac|iphone|ipad|ipod/i.test(
      (typeof navigator !== 'undefined' && (navigator.platform || navigator.userAgent)) || ''
    );
    const openHk = isMac ? '⌥P' : 'Alt+P';
    const latestTag = hasUpd && updCache.latestVersion ? String(updCache.latestVersion) : '';
    const nextTip = hasUpd
      ? t(
          `AGY+ 设置 (${openHk}) · 发现新版本 ${latestTag}`,
          `AGY+ Settings (${openHk}) · Update ${latestTag} available`
        )
      : hasStartupAtt
        ? t(
            `AGY+ 设置 (${openHk}) · 启动快捷方式或网络代理需检查`,
            `AGY+ Settings (${openHk}) · Startup shortcuts or proxy need attention`
          )
        : t(`AGY+ 设置 (${openHk})`, `AGY+ Settings (${openHk})`);
    btn.setAttribute('aria-label', nextTip);
    attachTooltip(btn, nextTip);
  }
}

function refreshSystemUpdateSlotIfOpen() {
  const modal = document.querySelector(`[data-agyplus-ext="${MODAL_ATTR}"]`);
  if (!modal || normalizeTabId(window.__AGYPLUS_ACTIVE_TAB__ || activeTab) !== 'system') return;
  const slot = modal.querySelector('[data-agyplus-role="software-update-slot"]');
  if (slot) {
    renderSoftwareUpdateCardRows(slot);
  }
}

ctx.checkSoftwareUpdate = async function checkSoftwareUpdate(force = false) {
  if (ctx.hostMode === 'web' || window.__AGYPLUS_GATEWAY_ACTIVE__) return null;
  const prev = window.__AGYPLUS_UPDATE_CACHE__ || {};
  if (!force && prev.silentChecked && !prev.checking) {
    return prev;
  }
  window.__AGYPLUS_UPDATE_CACHE__ = {
    ...prev,
    silentChecked: true,
    checking: true,
    applying: false,
    applyDone: false,
    restarting: false,
    applyReloadTimedOut: false,
    feedbackError: ''
  };
  refreshSystemUpdateSlotIfOpen();

  const route = force ? '/api/update/check?force=1' : '/api/update/check';
  try {
    const resp =
      typeof ctx.bridgeFetch === 'function'
        ? await ctx.bridgeFetch(route)
        : await fetch(`http://127.0.0.1:${Number(ctx.state && ctx.state.bridgePort) || 47835}${route}`);
    const data = resp ? await resp.json().catch(() => null) : null;
    window.__AGYPLUS_UPDATE_CACHE__ = {
      ...window.__AGYPLUS_UPDATE_CACHE__,
      ...(data && typeof data === 'object' ? data : { ok: false }),
      silentChecked: true,
      checking: false,
      applying: false,
      applyDone: false,
      restarting: false,
      applyReloadTimedOut: false,
      checkedAt: Date.now()
    };
  } catch {
    window.__AGYPLUS_UPDATE_CACHE__ = {
      ...window.__AGYPLUS_UPDATE_CACHE__,
      ok: false,
      checking: false,
      applying: false,
      applyDone: false,
      restarting: false,
      silentChecked: true,
      feedbackError: t('无法连接本机桥接服务', 'Local bridge unreachable')
    };
  }
  syncEntryUpdateDot();
  refreshSystemUpdateSlotIfOpen();
  return window.__AGYPLUS_UPDATE_CACHE__;
};

ctx.applySoftwareUpdate = async function applySoftwareUpdate() {
  if (ctx.hostMode === 'web' || window.__AGYPLUS_GATEWAY_ACTIVE__) return null;
  const prev = window.__AGYPLUS_UPDATE_CACHE__ || {};
  if (prev.applying) return prev;
  if (window.__AGYPLUS_UPDATE_RELOAD_TIMER__) {
    clearInterval(window.__AGYPLUS_UPDATE_RELOAD_TIMER__);
    clearTimeout(window.__AGYPLUS_UPDATE_RELOAD_TIMER__);
    delete window.__AGYPLUS_UPDATE_RELOAD_TIMER__;
  }
  window.__AGYPLUS_UPDATE_CACHE__ = {
    ...prev,
    applying: true,
    applyDone: false,
    restarting: false,
    applyReloadTimedOut: false,
    feedbackError: ''
  };
  refreshSystemUpdateSlotIfOpen();

  try {
    const resp =
      typeof ctx.bridgeFetch === 'function'
        ? await ctx.bridgeFetch('/api/update/apply', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: '{}'
          })
        : await fetch(
            `http://127.0.0.1:${Number(ctx.state && ctx.state.bridgePort) || 47835}/api/update/apply`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: '{}'
            }
          );
    const data = resp ? await resp.json().catch(() => null) : null;
    if (data && data.ok) {
      const nextVer = String(data.updatedVersion || prev.latestVersion || ctx.appVersion || '')
        .replace(/^[vV]/, '')
        .trim();
      const willReload = Boolean(data.updated && data.restarting);
      if (nextVer) {
        ctx.appVersion = nextVer;
      }
      window.__AGYPLUS_UPDATE_CACHE__ = {
        ...prev,
        ...data,
        currentVersion: nextVer || prev.currentVersion,
        latestVersion: nextVer || prev.latestVersion,
        manualCommand: String((data && (data.manualCommand || data.command)) || ''),
        hasUpdate: false,
        applying: false,
        applyDone: willReload,
        restarting: willReload,
        applyReloadTimedOut: false,
        applyBootSeq: ctx.bootSeq || Number(window.__AGYPLUS_BOOT_SEQ__) || 0,
        checkedAt: Date.now(),
        feedbackError: ''
      };
      syncEntryUpdateDot();
      refreshSystemUpdateSlotIfOpen();
      if (willReload) {
        const reloadStartedBootSeq = ctx.bootSeq || Number(window.__AGYPLUS_BOOT_SEQ__) || 0;
        let reloadAttempts = 0;
        const maxReloadAttempts = 14;
        window.__AGYPLUS_UPDATE_RELOAD_TIMER__ = setInterval(() => {
          if ((Number(window.__AGYPLUS_BOOT_SEQ__) || 0) > reloadStartedBootSeq) {
            clearInterval(window.__AGYPLUS_UPDATE_RELOAD_TIMER__);
            delete window.__AGYPLUS_UPDATE_RELOAD_TIMER__;
            return;
          }
          reloadAttempts += 1;
          if (typeof ctx.bridgeFetch === 'function') {
            ctx.bridgeFetch('/api/reload', { method: 'POST' }).catch(() => {});
          }
          if (reloadAttempts >= maxReloadAttempts) {
            clearInterval(window.__AGYPLUS_UPDATE_RELOAD_TIMER__);
            delete window.__AGYPLUS_UPDATE_RELOAD_TIMER__;
            const curCache = window.__AGYPLUS_UPDATE_CACHE__ || {};
            if (curCache.applyDone) {
              window.__AGYPLUS_UPDATE_CACHE__ = {
                ...curCache,
                applyDone: false,
                restarting: false,
                applyReloadTimedOut: true
              };
              refreshSystemUpdateSlotIfOpen();
            }
          }
        }, 1200);
      }
    } else {
      window.__AGYPLUS_UPDATE_CACHE__ = {
        ...prev,
        applying: false,
        applyDone: false,
        restarting: false,
        applyReloadTimedOut: false,
        manualCommand:
          data && (data.manualCommand || data.command)
            ? String(data.manualCommand || data.command)
            : '',
        feedbackError:
          (data && (data.message || data.error)) || t('自动更新未完成', 'Update could not be applied')
      };
      refreshSystemUpdateSlotIfOpen();
    }
  } catch (err) {
    window.__AGYPLUS_UPDATE_CACHE__ = {
      ...prev,
      applying: false,
      applyDone: false,
      restarting: false,
      applyReloadTimedOut: false,
      feedbackError: (err && err.message) || t('更新请求异常', 'Update request failed')
    };
    refreshSystemUpdateSlotIfOpen();
  }
  return window.__AGYPLUS_UPDATE_CACHE__;
};

ctx.scheduleSilentUpdateCheckOnce = function scheduleSilentUpdateCheckOnce() {
  if (ctx.hostMode === 'web' || window.__AGYPLUS_GATEWAY_ACTIVE__) return;
  if (!window.__AGYPLUS_STARTUP_HEALTH_PROBED__) {
    window.__AGYPLUS_STARTUP_HEALTH_PROBED__ = true;
    setTimeout(() => {
      if (ctx.state && ctx.state.nativePreviewMode) return;
      refreshStartupNetworkHealth(null, { probe: false }).catch(() => {});
    }, 2800);
  }
  if (ctx.state && ctx.state.autoCheckUpdate === false) {
    syncEntryUpdateDot();
    return;
  }
  const runSilentCheck = async (forceCheck = false) => {
    if (ctx.state && ctx.state.autoCheckUpdate === false) return;
    if (ctx.state && ctx.state.nativePreviewMode) return;
    const res = await ctx.checkSoftwareUpdate(forceCheck).catch(() => null);
    if (
      res &&
      res.hasUpdate &&
      ctx.state &&
      ctx.state.autoInstallUpdate &&
      res.installMode === 'portable' &&
      typeof ctx.applySoftwareUpdate === 'function'
    ) {
      ctx.applySoftwareUpdate().catch(() => {});
    }
  };
  if (!window.__AGYPLUS_UPD_INTERVAL__) {
    window.__AGYPLUS_UPD_INTERVAL__ = setInterval(() => {
      runSilentCheck(true);
    }, 6 * 60 * 60 * 1000);
    window.__AGYPLUS_OPT_CLEANUPS__ = window.__AGYPLUS_OPT_CLEANUPS__ || [];
    window.__AGYPLUS_OPT_CLEANUPS__.push(() => {
      if (window.__AGYPLUS_UPD_INTERVAL__) {
        clearInterval(window.__AGYPLUS_UPD_INTERVAL__);
        delete window.__AGYPLUS_UPD_INTERVAL__;
      }
    });
  }
  if (window.__AGYPLUS_UPDATE_CACHE__ && window.__AGYPLUS_UPDATE_CACHE__.silentChecked) {
    syncEntryUpdateDot();
    return;
  }
  if (window.__AGYPLUS_SILENT_UPD_SCHEDULED__) return;
  window.__AGYPLUS_SILENT_UPD_SCHEDULED__ = true;
  const updTimer = setTimeout(() => {
    window.__AGYPLUS_SILENT_UPD_SCHEDULED__ = false;
    runSilentCheck(false);
  }, 2400);
  window.__AGYPLUS_OPT_CLEANUPS__ = window.__AGYPLUS_OPT_CLEANUPS__ || [];
  window.__AGYPLUS_OPT_CLEANUPS__.push(() => clearTimeout(updTimer));
};

function parseSemverTuple(ver) {
  const m = String(ver || '')
    .trim()
    .replace(/^v/i, '')
    .match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  if (!m) return null;
  return [Number(m[1]) || 0, Number(m[2]) || 0, Number(m[3]) || 0];
}

function compareSemver(a, b) {
  const pa = parseSemverTuple(a);
  const pb = parseSemverTuple(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

function getLiveHostAppVersion() {
  try {
    const raw =
      window.__APP_CONFIG__ && window.__APP_CONFIG__.appVersion
        ? String(window.__APP_CONFIG__.appVersion).trim()
        : '';
    return raw.replace(/^v/i, '');
  } catch {
    return '';
  }
}

function getTestedHostVersion(diagData) {
  const raw = String(
    (diagData && diagData.testedHostVersion) ||
      (window.__AGYPLUS_BOOTSTRAP__ && window.__AGYPLUS_BOOTSTRAP__.testedHostVersion) ||
      '2.39.0'
  ).trim();
  return raw.replace(/^v/i, '') || '2.39.0';
}

function formatGraduatedVersionTag(rawSince) {
  const s = String(rawSince || '').trim().replace(/^v/i, '');
  const m = s.match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!m) return 'v2.35+';
  return m[3] && m[3] !== '0' ? `v${m[1]}.${m[2]}.${m[3]}+` : `v${m[1]}.${m[2]}+`;
}

let graduatedLabsExpanded = false;

function renderSoftwareUpdateCardRows(cardEl) {
  if (!cardEl) return;
  cardEl.innerHTML = '';
  const isRemoteHost = ctx.hostMode === 'web' || Boolean(window.__AGYPLUS_GATEWAY_ACTIVE__);
  const updCache = window.__AGYPLUS_UPDATE_CACHE__ || {};
  const rawCurVer = String(
    updCache.currentVersion ||
      ctx.appVersion ||
      (window.__AGYPLUS_BOOTSTRAP__ && window.__AGYPLUS_BOOTSTRAP__.appVersion) ||
      '0.1.0'
  ).replace(/^v/i, '');
  const isChecking = Boolean(updCache.checking);
  const isApplying = Boolean(updCache.applying);
  const hasUpd = Boolean(updCache.hasUpdate);
  const latestVer = String(updCache.latestVersion || '').replace(/^v/i, '');

  const verRight = document.createElement('div');
  verRight.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-shrink:0;';

  const verBadge = document.createElement('code');
  verBadge.style.cssText =
    'font-size:11.5px;line-height:18px;padding:1px 7px;border-radius:5px;border:1px solid var(--border);background:color-mix(in srgb,var(--secondary) 35%,transparent);color:var(--foreground);';
  verBadge.textContent = `v${rawCurVer}`;
  verRight.appendChild(verBadge);

  let statusText = '';
  let statusColor = 'var(--muted-foreground)';
  if (isApplying) {
    statusText = t('正在应用更新…', 'Applying update…');
    statusColor = 'var(--agyplus-accent)';
  } else if (isChecking) {
    statusText = t('检查中…', 'Checking…');
    statusColor = 'var(--agyplus-accent)';
  } else if (updCache.applyDone) {
    statusText = t('已更新，正在重载…', 'Updated, reloading…');
    statusColor = 'var(--agyplus-success)';
  } else if (updCache.applyReloadTimedOut) {
    statusText = t('已更新，请重启生效', 'Updated, restart to apply');
    statusColor = 'var(--agyplus-warning)';
  } else if (updCache.feedbackError) {
    statusText = String(updCache.feedbackError);
    statusColor = 'var(--agyplus-danger)';
  } else if (!hasUpd && updCache.checkedAt && updCache.ok !== false) {
    statusText = t('已是最新', 'Up to date');
    statusColor = 'var(--agyplus-success)';
  } else if (!hasUpd && updCache.message) {
    statusText = String(updCache.message);
  }

  if (statusText && !isRemoteHost) {
    const statusSpan = document.createElement('span');
    statusSpan.setAttribute('data-agyplus-role', 'update-status-readout');
    statusSpan.style.cssText = `font-size:11.5px;line-height:16px;max-width:158px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:${statusColor};`;
    statusSpan.title = statusText;
    statusSpan.textContent = statusText;
    verRight.appendChild(statusSpan);
  }

  if (isRemoteHost) {
    verRight.appendChild(createHostControlledBadge());
  } else {
    const checkBtn = createActionButton(
      isChecking ? t('检查中…', 'Checking…') : t('检查更新', 'Check for Updates'),
      () => {
        ctx.checkSoftwareUpdate(true);
      }
    );
    checkBtn.disabled = isChecking || isApplying;
    checkBtn.setAttribute('data-agyplus-role', 'update-check-btn');
    verRight.appendChild(checkBtn);
  }

  cardEl.appendChild(
    createRow(
      t('当前版本', 'Current Version'),
      verRight
    )
  );

  if (!isRemoteHost) {
    const liveHostVer = getLiveHostAppVersion();
    const testedHostVer = getTestedHostVersion();
    const compatRight = document.createElement('div');
    compatRight.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-shrink:0;';

    const compatBadge = document.createElement('span');
    compatBadge.setAttribute('data-agyplus-role', 'host-compat-badge');
    let compatTip = '';

    if (!liveHostVer) {
      compatBadge.setAttribute('data-agyplus-compat-state', 'unknown');
      compatBadge.style.cssText =
        'display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:9999px;font-size:11.5px;font-weight:500;white-space:nowrap;border:1px solid var(--border);background:color-mix(in srgb,var(--secondary) 35%,transparent);color:var(--muted-foreground);';
      compatBadge.textContent = t(
        `未知 · 基线 v${testedHostVer}`,
        `Unknown · Baseline v${testedHostVer}`
      );
    } else if (compareSemver(liveHostVer, testedHostVer) > 0) {
      compatBadge.setAttribute('data-agyplus-compat-state', 'newer-host');
      compatBadge.style.cssText =
        'display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:9999px;font-size:11.5px;font-weight:500;white-space:nowrap;border:1px solid color-mix(in srgb,var(--agyplus-warning) 42%,transparent);background:color-mix(in srgb,var(--agyplus-warning) 14%,transparent);color:var(--agyplus-warning);';
      compatBadge.textContent = t(
        `宿主 v${liveHostVer} > 基线 v${testedHostVer}`,
        `Host v${liveHostVer} > v${testedHostVer}`
      );
      compatTip = t(
        '仍可正常运行，若新版本界面有局部差异建议检查 AGY+ 更新',
        'AGY+ continues to run normally; if the newer host has minor UI differences, check for an AGY+ update'
      );
    } else {
      compatBadge.setAttribute('data-agyplus-compat-state', 'verified');
      compatBadge.style.cssText =
        'display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:9999px;font-size:11.5px;font-weight:500;white-space:nowrap;border:1px solid color-mix(in srgb,var(--agyplus-success) 32%,transparent);background:color-mix(in srgb,var(--agyplus-success) 12%,transparent);color:var(--agyplus-success);';
      compatBadge.textContent = t(
        `Antigravity v${liveHostVer} · 已验证`,
        `Antigravity v${liveHostVer} · Verified`
      );
    }

    compatRight.appendChild(compatBadge);
    const compatRow = createRow(
      t('宿主兼容基线', 'Host Compatibility'),
      compatRight,
      compatTip
    );
    compatRow.setAttribute('data-agyplus-role', 'host-compat-row');
    cardEl.appendChild(compatRow);
  }

  if (!isRemoteHost) {
    const installMode = String(
      updCache.installMode ||
        (window.__AGYPLUS_BOOTSTRAP__ && window.__AGYPLUS_BOOTSTRAP__.installMode) ||
        'portable'
    );
    if (installMode === 'portable') {
      const autoCheckOn = ctx.state.autoCheckUpdate !== false;
      const autoInstallOn = Boolean(ctx.state.autoInstallUpdate);
      const policyVal = !autoCheckOn ? 'manual' : autoInstallOn ? 'auto' : 'notify';
      cardEl.appendChild(
        createRow(
          t('更新策略', 'Update Policy'),
          createToggleGroup(
            [
              { value: 'manual', label: t('手动', 'Manual') },
              { value: 'notify', label: t('仅提醒', 'Notify') },
              { value: 'auto', label: t('自动更新', 'Auto Update') }
            ],
            policyVal,
            (next) => {
              if (next === 'manual') {
                ctx.updateSetting({ autoCheckUpdate: false, autoInstallUpdate: false });
              } else if (next === 'auto') {
                ctx.updateSetting({ autoCheckUpdate: true, autoInstallUpdate: true });
              } else {
                ctx.updateSetting({ autoCheckUpdate: true, autoInstallUpdate: false });
              }
            },
            'notify'
          ),
          t(
            '手动检查、自动检测并提醒，或后台静默完成更新',
            'Check manually, notify when available, or update automatically in background'
          )
        )
      );
    } else {
      cardEl.appendChild(
        createRow(
          t('自动检查更新', 'Auto-Check Updates'),
          createSwitch(ctx.state.autoCheckUpdate !== false, (next) => {
            ctx.updateSetting({ autoCheckUpdate: next });
          }),
          t('启动时及每 6 小时静默检测新版本', 'Silently check for updates on launch and every 6h')
        )
      );
    }
  }

  if (!isRemoteHost && (hasUpd || isApplying || updCache.manualCommand)) {
    const relRight = document.createElement('div');
    relRight.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-shrink:0;';

    const relUrl = String(updCache.releaseUrl || '').trim();
    if (/^https:\/\//i.test(relUrl)) {
      const notesBtn = createActionButton(t('发行说明', 'Release Notes'), () => {
        openUrlInForeground(relUrl);
      });
      notesBtn.setAttribute('data-agyplus-role', 'update-release-notes-btn');
      relRight.appendChild(notesBtn);
    }

    if (updCache.manualCommand) {
      const manualCmd = String(updCache.manualCommand);
      const copyCmdLabel = t('复制命令', 'Copy Cmd');
      const copyCmdBtn = createActionButton(copyCmdLabel, () => {
        copyTextWithFeedback(manualCmd, copyCmdBtn, copyCmdLabel);
      });
      copyCmdBtn.title = manualCmd;
      relRight.appendChild(copyCmdBtn);
    }

    if (hasUpd || isApplying) {
      const applyBtn = document.createElement('button');
      applyBtn.type = 'button';
      applyBtn.disabled = isApplying;
      applyBtn.setAttribute('data-agyplus-role', 'update-apply-btn');
      applyBtn.style.cssText = `height:28px;padding:0 12px;border-radius:8px;border:1px solid color-mix(in srgb,var(--agyplus-accent) 65%,transparent);background:var(--agyplus-accent);color:#ffffff;font-size:12px;font-weight:600;cursor:${
        isApplying ? 'default' : 'pointer'
      };opacity:${isApplying ? '0.72' : '1'};white-space:nowrap;`;
      applyBtn.textContent = isApplying ? t('正在更新…', 'Updating…') : t('立即更新', 'Update Now');
      applyBtn.addEventListener('click', () => {
        ctx.applySoftwareUpdate();
      });
      relRight.appendChild(applyBtn);
    }

    const relLabel = latestVer
      ? t(`发现新版本 v${latestVer}`, `New version v${latestVer}`)
      : t('软件更新操作', 'Update Actions');
    const pubTip = updCache.publishedAt
      ? `${t('发布时间', 'Published')}: ${String(updCache.publishedAt).slice(0, 10)}`
      : '';
    cardEl.appendChild(createRow(relLabel, relRight, pubTip));
  }

  if (!isRemoteHost && hasUpd && updCache.releaseNotes) {
    const notesRow = document.createElement('div');
    notesRow.style.cssText = 'padding:8px 12px;';
    const notesBox = document.createElement('div');
    notesBox.setAttribute('data-agyplus-role', 'update-release-notes-preview');
    notesBox.style.cssText =
      'padding:8px 10px;border-radius:8px;border:1px solid var(--border);background:color-mix(in srgb,var(--secondary) 25%,transparent);font-size:11.5px;line-height:1.5;color:var(--muted-foreground);white-space:pre-wrap;word-break:break-word;max-height:108px;overflow-y:auto;';
    notesBox.textContent = String(updCache.releaseNotes).trim();
    notesRow.appendChild(notesBox);
    cardEl.appendChild(notesRow);
  }
}

function renderLabsTab(container) {
  const allLabFeatures = Array.isArray(ctx.LAB_FEATURES) ? ctx.LAB_FEATURES : [];
  const activePool = Array.isArray(ctx.ACTIVE_LAB_FEATURES)
    ? ctx.ACTIVE_LAB_FEATURES
    : allLabFeatures.filter((item) => item.status !== 'graduated');
  const graduatedLabFeatures = Array.isArray(ctx.GRADUATED_LAB_FEATURES)
    ? ctx.GRADUATED_LAB_FEATURES
    : allLabFeatures.filter((item) => item.status === 'graduated');

  const visibleLabFeatures =
    ctx.hostMode === 'web'
      ? activePool.filter(
          (item) => item.id !== 'keybindingCustomization' && item.id !== 'developerTools'
        )
      : activePool;

  const actionWrap = document.createElement('div');
  actionWrap.className = 'flex items-center gap-1.5';
  actionWrap.appendChild(
    createActionButton(t('推荐开启', 'Recommended'), () => {
      const rec = { ...(ctx.DEFAULT_LABS || {}) };
      const recMap = ctx.RECOMMENDED_LABS || {};
      for (const item of visibleLabFeatures) {
        rec[item.id] = Boolean(recMap[item.id]);
      }
      for (const item of graduatedLabFeatures) {
        rec[item.id] = false;
      }
      ctx.persistState({ labs: rec }, true);
      ctx.applyLabs(ctx.state.labs);
      ctx.refreshModalControls();
    })
  );
  actionWrap.appendChild(
    createActionButton(t('重置', 'Reset'), () => {
      ctx.persistState({ labs: { ...ctx.DEFAULT_LABS } }, true);
      ctx.applyLabs(ctx.state.labs);
      ctx.refreshModalControls();
    })
  );

  const { outer, sections } = createPageShell(t('实验特性', 'Labs'), actionWrap);

  const labsSec = createSection(t('官方隐藏实验特性', 'Experimental Flags'));
  for (const item of visibleLabFeatures) {
    const enabled = Boolean(ctx.state.labs && ctx.state.labs[item.id]);
    labsSec.card.appendChild(
      createRow(
        isZh() ? item.zhTitle : item.enTitle,
        createSwitch(
          enabled,
          (next) => ctx.toggleLabFeature(item.id, next)
        ),
        isZh() ? item.zhTip : item.enTip
      )
    );
  }

  sections.appendChild(labsSec.sec);

  // === Experimental Transparent Context Window Cap Tuning (P2-3) ===
  const isRemoteHost = ctx.hostMode === 'web' || Boolean(window.__AGYPLUS_GATEWAY_ACTIVE__);
  const proxyUiState = (window.__AGYPLUS_CONTEXT_PROXY_UI_STATE__ =
    window.__AGYPLUS_CONTEXT_PROXY_UI_STATE__ || {
      loading: false,
      busy: false,
      status: null,
      error: '',
      fetchedAt: 0
    });
  const proxyBadge = createCompactStatusPill(t('已关闭', 'Off'), 'muted', 'context-proxy-status-pill');
  const proxySec = createSection(
    t('透明上下文上限调节（实验）', 'Context Window Cap Tuning (Beta)'),
    proxyBadge
  );
  proxySec.sec.setAttribute('data-agyplus-role', 'context-proxy-section');

  const syncContextProxyUi = (detailEl) => {
    if (isRemoteHost) {
      proxyBadge.textContent = t('由宿主机管理', 'Host managed');
      return;
    }
    const st = proxyUiState.status;
    let txt = t('已关闭', 'Off');
    let tone = 'muted';
    if (proxyUiState.busy) {
      txt = t('切换中…', 'Updating…');
      tone = 'info';
    } else if (st && st.circuitBroken) {
      txt = t('已自动熔断', 'Circuit Tripped');
      tone = 'warn';
    } else if (st && st.running) {
      txt = t('运行中', 'Running');
      tone = 'ok';
    } else if (proxyUiState.error) {
      txt = t('未就绪', 'Unavailable');
      tone = 'danger';
    }
    const fresh = createCompactStatusPill(txt, tone, 'context-proxy-status-pill');
    proxyBadge.style.cssText = fresh.style.cssText;
    proxyBadge.textContent = fresh.textContent;

    if (detailEl && detailEl.isConnected) {
      if (proxyUiState.error) {
        detailEl.textContent = proxyUiState.error;
        detailEl.style.color = 'var(--agyplus-danger)';
      } else if (st && st.circuitBroken) {
        detailEl.textContent = t(
          '上游连续异常已自动熔断回退，当前对话不受影响',
          'Auto-bypassed after consecutive upstream failures; chats remain unaffected'
        );
        detailEl.style.color = 'var(--agyplus-warning)';
      } else if (st && st.running) {
        const totalReq = Number(st.stats?.totalRequests) || 0;
        const rewritten = Number(st.stats?.rewrittenModelsCalls) || 0;
        detailEl.textContent = t(
          `本机安全转发运行中 · 已调节 ${rewritten} 次模型配置（共透传 ${totalReq} 次请求）`,
          `Local forwarder active · ${rewritten} model configs tuned (${totalReq} requests)`
        );
        detailEl.style.color = 'var(--agyplus-success)';
      } else {
        detailEl.textContent = t(
          '默认关闭；仅按需调节自动压缩触发上限，异常时自动回退',
          'Off by default; adjusts auto-compaction threshold safely with automatic fallback'
        );
        detailEl.style.color = 'var(--muted-foreground)';
      }
    }
  };

  if (isRemoteHost) {
    syncContextProxyUi(null);
    proxySec.card.appendChild(
      createRow(t('透明上下文上限调节', 'Context Window Cap Tuning'), createHostControlledBadge())
    );
  } else {
    const proxyDetailSpan = document.createElement('span');
    proxyDetailSpan.setAttribute('data-agyplus-role', 'context-proxy-detail');
    proxyDetailSpan.style.cssText =
      'font-size:11.5px;color:var(--muted-foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';

    const toggleContextProxy = async (enabled, maxTokensVal) => {
      if (typeof ctx.bridgeFetch !== 'function') return;
      proxyUiState.busy = true;
      proxyUiState.error = '';
      syncContextProxyUi(proxyDetailSpan);
      try {
        const resp = await ctx.bridgeFetch('/api/context-proxy/toggle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            enabled: Boolean(enabled),
            maxTokens: Number(maxTokensVal) || Number(ctx.state.contextThresholdMaxTokens) || 524288
          })
        });
        const data = await resp.json().catch(() => null);
        if (resp.ok && data && data.ok !== false) {
          proxyUiState.status = data.status || data;
          proxyUiState.fetchedAt = Date.now();
          const effectiveRunning = Boolean(proxyUiState.status?.running ?? enabled);
          ctx.persistState(
            {
              contextThresholdProxyEnabled: effectiveRunning,
              contextThresholdMaxTokens:
                Number(proxyUiState.status?.maxTokens) || Number(maxTokensVal) || 524288
            },
            true
          );
        } else {
          proxyUiState.error =
            (data && data.error) || t('启动失败，上游服务暂不可达', 'Failed to start; upstream unreachable');
          if (enabled) {
            ctx.persistState({ contextThresholdProxyEnabled: false }, true);
          }
        }
      } catch {
        proxyUiState.error = t('本地桥接服务暂不可用', 'Local bridge unavailable');
      } finally {
        proxyUiState.busy = false;
        syncContextProxyUi(proxyDetailSpan);
        ctx.refreshModalControls();
      }
    };

    const proxyOn = Boolean(ctx.state.contextThresholdProxyEnabled);
    const proxyEnableRow = createRow(
      t('启用透明上下文上限调节', 'Enable Context Cap Tuning'),
      createSwitch(proxyOn, (next) => {
        toggleContextProxy(next, ctx.state.contextThresholdMaxTokens || 524288);
      }),
      t(
        '通过本机安全转发按设定值延后或提前自动压缩时机，默认关闭；遇到连续上游异常时自动熔断停机并恢复直连',
        'Tunes when auto-compaction triggers through a local safe forwarder (off by default); automatically trips and falls back on upstream errors'
      )
    );
    proxyEnableRow.setAttribute('data-agyplus-role', 'context-proxy-toggle-row');
    proxySec.card.appendChild(proxyEnableRow);

    const fmtCapTokens = (v) => (v >= 983040 ? '983K' : `${Math.round(v / 1024)}K`);
    const curCap = Number(ctx.state.contextThresholdMaxTokens) || 524288;
    const capRow = createRow(
      t('上下文上限阈值', 'Context Cap Threshold'),
      createStepperControl({
        value: curCap,
        defaultValue: 524288,
        min: 262144,
        max: 983040,
        step: 65536,
        formatValue: fmtCapTokens,
        onChange: (nextVal) => {
          ctx.persistState({ contextThresholdMaxTokens: nextVal }, true);
          if (ctx.state.contextThresholdProxyEnabled || proxyUiState.status?.running) {
            toggleContextProxy(true, nextVal);
          }
        }
      }),
      t(
        '可调范围 256K – 983K tokens（默认 512K），调高可延长单轮深度推理上下文保留量',
        'Adjustable from 256K to 983K tokens (default 512K) to tune context retention before compaction'
      )
    );
    capRow.setAttribute('data-agyplus-role', 'context-proxy-cap-row');
    proxySec.card.appendChild(capRow);

    const proxyStatusRow = createRow(t('运行状态', 'Runtime Status'), proxyDetailSpan);
    proxySec.card.appendChild(proxyStatusRow);
    syncContextProxyUi(proxyDetailSpan);

    if (
      !proxyUiState.loading &&
      Date.now() - proxyUiState.fetchedAt > 10000 &&
      typeof ctx.bridgeFetch === 'function'
    ) {
      proxyUiState.loading = true;
      ctx
        .bridgeFetch('/api/context-proxy/status', { method: 'GET' })
        .then((r) => (r && r.ok ? r.json() : null))
        .then((d) => {
          if (d) {
            proxyUiState.status = d.status || d;
            proxyUiState.fetchedAt = Date.now();
          }
        })
        .catch(() => {})
        .finally(() => {
          proxyUiState.loading = false;
          syncContextProxyUi(proxyDetailSpan);
        });
    }
  }

  sections.appendChild(proxySec.sec);

  if (graduatedLabFeatures.length > 0) {
    const gradSec = document.createElement('div');
    gradSec.setAttribute('data-agyplus-role', 'graduated-labs-section');
    gradSec.className = 'space-y-2';

    const gradCard = document.createElement('div');
    gradCard.className =
      'agy-card bg-transparent rounded-xl border border-border overflow-hidden';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.setAttribute('data-agyplus-role', 'graduated-labs-toggle');
    toggleBtn.setAttribute('aria-expanded', String(graduatedLabsExpanded));
    toggleBtn.className =
      'py-2.5 px-3 w-full bg-transparent hover:bg-secondary/30 transition-colors cursor-pointer border-none outline-none flex items-center justify-between gap-2 text-left select-none';

    const toggleLeft = document.createElement('span');
    toggleLeft.className = 'inline-flex items-center gap-1.5 min-w-0';

    const chevronEl = document.createElement('span');
    chevronEl.className = 'shrink-0 inline-flex items-center text-muted-foreground';
    chevronEl.innerHTML = graduatedLabsExpanded ? UI_ICONS.chevronUp : UI_ICONS.chevronDown;

    const toggleTitle = document.createElement('span');
    toggleTitle.className = 'text-xs font-medium text-muted-foreground truncate';
    toggleTitle.textContent = t(
      `官方已正式内置 (${graduatedLabFeatures.length})`,
      `Graduated to Official Built-in (${graduatedLabFeatures.length})`
    );

    toggleLeft.appendChild(chevronEl);
    toggleLeft.appendChild(toggleTitle);
    toggleBtn.appendChild(toggleLeft);

    const listEl = document.createElement('div');
    listEl.setAttribute('data-agyplus-role', 'graduated-labs-list');
    listEl.className = 'border-t border-border divide-y divide-border';
    listEl.style.display = graduatedLabsExpanded ? '' : 'none';

    for (const item of graduatedLabFeatures) {
      const verTag = formatGraduatedVersionTag(item.graduatedSince);
      const badge = document.createElement('span');
      badge.setAttribute('data-agyplus-role', 'graduated-lab-badge');
      badge.style.cssText =
        'display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:9999px;font-size:11px;font-weight:500;white-space:nowrap;border:1px solid color-mix(in srgb,var(--agyplus-success) 32%,transparent);background:color-mix(in srgb,var(--agyplus-success) 10%,transparent);color:var(--agyplus-success);';
      badge.textContent = t(`官方已内置 · ${verTag}`, `Built-in · ${verTag}`);

      const row = createRow(
        isZh() ? item.zhTitle : item.enTitle,
        badge,
        isZh() ? item.zhTip : item.enTip
      );
      row.setAttribute('data-agyplus-role', 'graduated-lab-row');
      row.style.opacity = '0.88';
      listEl.appendChild(row);
    }

    toggleBtn.addEventListener('click', (e) => {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      graduatedLabsExpanded = !graduatedLabsExpanded;
      toggleBtn.setAttribute('aria-expanded', String(graduatedLabsExpanded));
      chevronEl.innerHTML = graduatedLabsExpanded ? UI_ICONS.chevronUp : UI_ICONS.chevronDown;
      listEl.style.display = graduatedLabsExpanded ? '' : 'none';
    });

    gradCard.appendChild(toggleBtn);
    gradCard.appendChild(listEl);
    gradSec.appendChild(gradCard);
    sections.appendChild(gradSec);
  }

  container.appendChild(outer);
}

const BACKUP_CUSTOM_SNIPPETS_KEY = 'agyplus_custom_snippets_v1';
const backupDiagUiState = {
  busy: false,
  statusText: '',
  statusTone: '',
  statusTimer: null,
  confirmResetUntil: 0,
  confirmResetTimer: null
};

function setBackupDiagStatus(text, tone = 'info', autoClearMs = 6000) {
  if (backupDiagUiState.statusTimer) {
    clearTimeout(backupDiagUiState.statusTimer);
    backupDiagUiState.statusTimer = null;
  }
  backupDiagUiState.statusText = String(text || '');
  backupDiagUiState.statusTone = tone;
  syncBackupDiagStatusDom();
  if (autoClearMs > 0 && backupDiagUiState.statusText) {
    backupDiagUiState.statusTimer = setTimeout(() => {
      backupDiagUiState.statusTimer = null;
      backupDiagUiState.statusText = '';
      backupDiagUiState.statusTone = '';
      syncBackupDiagStatusDom();
    }, autoClearMs);
  }
}

function syncBackupDiagStatusDom(targetEl) {
  const el =
    targetEl || document.querySelector('[data-agyplus-role="backup-diagnostics-status"]');
  if (!el) return;
  el.textContent = backupDiagUiState.statusText || '';
  el.title = backupDiagUiState.statusText || '';
  el.style.color =
    backupDiagUiState.statusTone === 'err'
      ? 'var(--agyplus-danger)'
      : backupDiagUiState.statusTone === 'ok'
        ? 'var(--agyplus-success)'
        : 'var(--muted-foreground)';
}

function clearResetConfirmState() {
  if (backupDiagUiState.confirmResetTimer) {
    clearTimeout(backupDiagUiState.confirmResetTimer);
    backupDiagUiState.confirmResetTimer = null;
  }
  backupDiagUiState.confirmResetUntil = 0;
}

function applyHostSettingsSnapshotToState(settingsObj, { clearApiKey = false } = {}) {
  if (!settingsObj || typeof settingsObj !== 'object' || Array.isArray(settingsObj)) return;
  const patch = { ...settingsObj };
  delete patch.lanGatewayToken;
  if (!clearApiKey) {
    delete patch.promptOptimizerApiKey;
    delete patch.webhookSecret;
  }
  ctx.persistState(patch, false);
  if (typeof ctx.applyTypographyStyles === 'function') {
    ctx.applyTypographyStyles();
  }
  if (typeof ctx.applyLabs === 'function') {
    ctx.applyLabs(ctx.state.labs);
  }
  if (typeof ctx.applyLanguage === 'function') {
    ctx.applyLanguage(ctx.state.language);
  }
  if (typeof ctx.applySidebarConvoLimit === 'function') {
    ctx.applySidebarConvoLimit();
  }
  if (window.__AGYPLUS_GATEWAY_INFO__) {
    window.__AGYPLUS_GATEWAY_INFO__ = {
      ...window.__AGYPLUS_GATEWAY_INFO__,
      enabled: Boolean(ctx.state.lanGatewayEnabled)
    };
  }
}

async function copyTextWithFallback(text) {
  if (!text) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;pointer-events:none;';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return Boolean(ok);
  } catch {
    return false;
  }
}

function formatDiagnosticsMarkdown(diag) {
  const d = diag && typeof diag === 'object' ? diag : {};
  const st = d.storage && typeof d.storage === 'object' ? d.storage : {};
  const bin = d.binary && typeof d.binary === 'object' ? d.binary : {};
  const br = d.bridge && typeof d.bridge === 'object' ? d.bridge : {};
  const cdp = d.cdp && typeof d.cdp === 'object' ? d.cdp : {};
  const auto = d.autoStart && typeof d.autoStart === 'object' ? d.autoStart : {};
  const sc = d.shortcuts && typeof d.shortcuts === 'object' ? d.shortcuts : null;
  const px = d.proxy && typeof d.proxy === 'object' ? d.proxy : null;
  const gw = d.gateway && typeof d.gateway === 'object' ? d.gateway : {};
  const cfg = d.settings && typeof d.settings === 'object' ? d.settings : {};
  const log = d.bridgeLog && typeof d.bridgeLog === 'object' ? d.bridgeLog : {};
  const ts = d.generatedAt ? new Date(d.generatedAt).toISOString() : new Date().toISOString();
  const logLines = Array.isArray(log.lines) && log.lines.length > 0 ? log.lines.slice(-15).join('\n') : '(empty)';
  const liveHostVer = getLiveHostAppVersion();
  const testedHostVer = getTestedHostVersion(d);
  const lines = [
    '## AGY+ Diagnostics',
    `- **Generated**: ${ts}`,
    `- **Version**: v${d.version || ctx.appVersion || '0.1.0'} (protocol v${d.protocolVersion || br.protocolVersion || ''}, rev \`${br.revision || ''}\`)`,
    `- **Host Version**: ${liveHostVer ? `v${liveHostVer}` : 'unknown'}`,
    `- **Tested Host Baseline**: v${testedHostVer}`,
    `- **Runtime**: \`${d.platform || ''}/${d.arch || ''}\` (${d.osRelease || ''}) · Node \`${d.nodeVersion || ''}\` · PID ${d.pid || br.pid || ''} · Uptime ${Number(d.uptimeSec) || 0}s`,
    `- **Storage**: \`${st.mode || 'unknown'}\` (\`${st.configDir || ''}\`)`,
    `- **Antigravity**: found=${Boolean(bin.found)} (\`${bin.path || bin.configuredPath || 'N/A'}\`)`,
    `- **Bridge & CDP**: bridge \`127.0.0.1:${br.port || 47835}\` · CDP connected=${Boolean(cdp.connected)} (active=${cdp.activePort ?? 'none'}, configured=${cdp.configuredPort ?? ''}, windows=${Number(cdp.windowCount) || 0})`
  ];
  if (sc && sc.supported) {
    lines.push(
      `- **Shortcuts**: protected=${Number(sc.patched) || 0}/${Number(sc.total) || 0} · autoHeal=${Boolean(sc.autoHealShortcuts)}`
    );
  }
  if (px) {
    const pxDesc = px.activeProxyUrl
      ? `${px.activeProxyUrl} (source=${px.activeProxySource || 'unknown'}, reachable=${px.reachable})`
      : px.pacDetected
        ? 'PAC detected (no fixed proxy)'
        : 'direct';
    lines.push(`- **Network Proxy**: ${pxDesc}`);
  }
  const foreignWarn = d.foreignBrowserWarning || cdp.foreignBrowserWarning || '';
  if (foreignWarn) {
    lines.push(`- **CDP Port Warning**: ${String(foreignWarn)}`);
  }
  lines.push(
    `- **AutoStart**: supported=${Boolean(auto.supported)} · enabled=${Boolean(auto.enabled)}`,
    `- **LAN Gateway**: enabled=${Boolean(gw.enabled)} · port=${gw.port ?? 'N/A'}`,
    `- **Settings**: lang=${cfg.language || ''}, font=${cfg.fontSize || ''}/${cfg.codeFontSize || ''}, color=${cfg.colorMode || 'off'}, autoCheck=${cfg.autoCheckUpdate !== false}, autoInstall=${Boolean(cfg.autoInstallUpdate)}`
  );
  if (Array.isArray(d.checks) && d.checks.length > 0) {
    lines.push('', '### Config Doctor Checks');
    for (const chk of d.checks) {
      if (!chk || typeof chk !== 'object') continue;
      const stTag = String(chk.status || 'info').toUpperCase();
      const title = chk.label || chk.name || chk.title || chk.id || 'Check';
      const detail = chk.summary || chk.message || chk.detail || '';
      lines.push(`- [${stTag}] **${title}**: ${detail}`);
    }
  }
  lines.push(
    '',
    `### Bridge Log (${Number(log.sizeBytes) || 0} B)`,
    '```text',
    logLines,
    '```'
  );
  return lines.join('\n');
}

function buildBackupDiagnosticsSection(isRemoteHost) {
  const statusEl = document.createElement('span');
  statusEl.setAttribute('data-agyplus-role', 'backup-diagnostics-status');
  statusEl.style.cssText =
    'font-size:11.5px;line-height:16px;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';

  const backupSec = createSection(t('配置备份与诊断', 'Backup & Diagnostics'), statusEl);
  backupSec.sec.setAttribute('data-agyplus-role', 'backup-diagnostics-section');
  syncBackupDiagStatusDom(statusEl);

  if (isRemoteHost) {
    backupSec.card.appendChild(
      createRow(t('配置备份与诊断', 'Backup & Diagnostics'), createHostControlledBadge())
    );
    return backupSec.sec;
  }

  const cfgRight = document.createElement('div');
  cfgRight.style.cssText =
    'display:inline-flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:wrap;min-width:0;';

  const exportLabel = t('导出配置', 'Export');
  const exportBtn = createActionButton(exportLabel, async () => {
    if (backupDiagUiState.busy) return;
    backupDiagUiState.busy = true;
    exportBtn.disabled = true;
    try {
      if (typeof ctx.bridgeFetch !== 'function') throw new Error('Bridge unavailable');
      const resp = await ctx.bridgeFetch('/api/host/config-backup', { method: 'GET' });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data || data.ok === false) {
        throw new Error((data && data.error) || `HTTP ${resp.status}`);
      }
      const payload = {
        schemaVersion: Number(data.schemaVersion) || 1,
        appVersion: String(data.appVersion || ctx.appVersion || '0.1.0'),
        exportedAt: Number(data.exportedAt) || Date.now(),
        settings: data.settings && typeof data.settings === 'object' ? data.settings : {}
      };
      try {
        const rawSnippets = localStorage.getItem(BACKUP_CUSTOM_SNIPPETS_KEY);
        if (rawSnippets) {
          payload.customSnippets = JSON.parse(rawSnippets);
        }
      } catch {}
      const now = new Date();
      const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
        now.getDate()
      ).padStart(2, '0')}`;
      const filename = `agy-plus-backup-${ymd}.json`;
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
      setBackupDiagStatus(t(`已导出 ${filename}`, `Exported ${filename}`), 'ok');
      flashActionButtonState(exportBtn, t('已导出', 'Exported'), exportLabel, false, 1800);
    } catch (err) {
      const msg = (err && err.message) || String(err);
      setBackupDiagStatus(t(`导出失败: ${msg}`, `Export failed: ${msg}`), 'err');
      flashActionButtonState(exportBtn, t('导出失败', 'Failed'), exportLabel, true, 2000);
    } finally {
      backupDiagUiState.busy = false;
      if (exportBtn.isConnected) exportBtn.disabled = false;
    }
  });
  exportBtn.setAttribute('data-agyplus-role', 'config-export-btn');

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.json,application/json';
  fileInput.style.display = 'none';
  fileInput.setAttribute('data-agyplus-role', 'config-restore-input');

  const restoreLabel = t('导入恢复', 'Restore');
  const restoreBtn = createActionButton(restoreLabel, () => {
    if (backupDiagUiState.busy) return;
    fileInput.value = '';
    fileInput.click();
  });
  restoreBtn.setAttribute('data-agyplus-role', 'config-restore-btn');

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!file || backupDiagUiState.busy) return;
    backupDiagUiState.busy = true;
    restoreBtn.disabled = true;
    try {
      if (typeof ctx.bridgeFetch !== 'function') throw new Error('Bridge unavailable');
      const rawText = await file.text();
      const parsed = JSON.parse(rawText);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error(t('无效的 JSON 备份格式', 'Invalid JSON backup'));
      }
      const restoreBody =
        parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings)
          ? { settings: parsed.settings }
          : (() => {
              const copy = { ...parsed };
              delete copy.customSnippets;
              return copy;
            })();
      const resp = await ctx.bridgeFetch('/api/host/config-restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(restoreBody)
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data || data.ok === false) {
        throw new Error((data && data.error) || `HTTP ${resp.status}`);
      }
      if (
        parsed.customSnippets !== undefined &&
        (Array.isArray(parsed.customSnippets) ||
          (parsed.customSnippets && typeof parsed.customSnippets === 'object'))
      ) {
        try {
          localStorage.setItem(BACKUP_CUSTOM_SNIPPETS_KEY, JSON.stringify(parsed.customSnippets));
        } catch {}
      }
      if (data.revision) {
        ctx.state.revision = String(data.revision);
        window.__AGYPLUS_REVISION__ = ctx.state.revision;
      }
      applyHostSettingsSnapshotToState(data.settings, { clearApiKey: false });
      const count = Array.isArray(data.restoredKeys) ? data.restoredKeys.length : 0;
      setBackupDiagStatus(t(`已恢复 ${count} 项配置`, `Restored ${count} settings`), 'ok');
      ctx.refreshModalControls();
    } catch (err) {
      const msg = (err && err.message) || String(err);
      setBackupDiagStatus(t(`恢复失败: ${msg}`, `Restore failed: ${msg}`), 'err');
      flashActionButtonState(restoreBtn, t('恢复失败', 'Failed'), restoreLabel, true, 2200);
    } finally {
      backupDiagUiState.busy = false;
      if (restoreBtn.isConnected) restoreBtn.disabled = false;
    }
  });

  const resetLabel = t('恢复默认', 'Reset Defaults');
  const confirmResetLabel = t('确认重置?', 'Confirm Reset?');
  const isConfirming = backupDiagUiState.confirmResetUntil > Date.now();
  const resetBtn = createActionButton(isConfirming ? confirmResetLabel : resetLabel, async () => {
    if (backupDiagUiState.busy) return;
    if (backupDiagUiState.confirmResetUntil <= Date.now()) {
      clearResetConfirmState();
      backupDiagUiState.confirmResetUntil = Date.now() + 4000;
      resetBtn.textContent = confirmResetLabel;
      resetBtn.style.borderColor = 'color-mix(in srgb, var(--agyplus-danger) 55%, transparent)';
      resetBtn.style.color = 'var(--agyplus-danger)';
      resetBtn.style.background = 'color-mix(in srgb, var(--agyplus-danger) 10%, transparent)';
      backupDiagUiState.confirmResetTimer = setTimeout(() => {
        clearResetConfirmState();
        if (resetBtn.isConnected) {
          resetBtn.textContent = resetLabel;
          resetBtn.style.borderColor = '';
          resetBtn.style.color = '';
          resetBtn.style.background = '';
        }
      }, 4000);
      return;
    }
    clearResetConfirmState();
    backupDiagUiState.busy = true;
    resetBtn.disabled = true;
    try {
      if (typeof ctx.bridgeFetch !== 'function') throw new Error('Bridge unavailable');
      const resp = await ctx.bridgeFetch('/api/host/config-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}'
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data || data.ok === false) {
        throw new Error((data && data.error) || `HTTP ${resp.status}`);
      }
      if (data.revision) {
        ctx.state.revision = String(data.revision);
        window.__AGYPLUS_REVISION__ = ctx.state.revision;
      }
      applyHostSettingsSnapshotToState(data.settings, { clearApiKey: true });
      setBackupDiagStatus(t('已恢复默认配置', 'Reset to defaults'), 'ok');
      ctx.refreshModalControls();
    } catch (err) {
      const msg = (err && err.message) || String(err);
      setBackupDiagStatus(t(`重置失败: ${msg}`, `Reset failed: ${msg}`), 'err');
      flashActionButtonState(resetBtn, t('重置失败', 'Failed'), resetLabel, true, 2200);
    } finally {
      backupDiagUiState.busy = false;
      if (resetBtn.isConnected) {
        resetBtn.disabled = false;
        resetBtn.style.borderColor = '';
        resetBtn.style.color = '';
        resetBtn.style.background = '';
      }
    }
  });
  resetBtn.setAttribute('data-agyplus-role', 'config-reset-btn');
  if (isConfirming) {
    resetBtn.style.borderColor = 'color-mix(in srgb, var(--agyplus-danger) 55%, transparent)';
    resetBtn.style.color = 'var(--agyplus-danger)';
    resetBtn.style.background = 'color-mix(in srgb, var(--agyplus-danger) 10%, transparent)';
  }

  cfgRight.appendChild(exportBtn);
  cfgRight.appendChild(restoreBtn);
  cfgRight.appendChild(resetBtn);
  cfgRight.appendChild(fileInput);

  backupSec.card.appendChild(
    createRow(
      t('配置备份与重置', 'Config Backup & Reset'),
      cfgRight,
      t('导出或恢复本机配置与自定义片段（不含密钥）', 'Export or restore local settings & snippets (no secrets)')
    )
  );

  const diagDoctorState = (window.__AGYPLUS_DIAG_DOCTOR_STATE__ =
    window.__AGYPLUS_DIAG_DOCTOR_STATE__ || {
      loading: false,
      data: null,
      fetchedAt: 0,
      error: ''
    });

  const doctorBox = document.createElement('div');
  doctorBox.setAttribute('data-agyplus-role', 'diagnostics-doctor-panel');
  doctorBox.className = 'px-3 pb-3 pt-1 flex flex-col gap-1.5';

  const normalizeDoctorChecks = (diagData) => {
    if (!diagData || typeof diagData !== 'object') return [];
    if (Array.isArray(diagData.checks) && diagData.checks.length > 0) {
      return diagData.checks.map((c) => ({
        id: String(c.id || ''),
        label: String(c.label || c.name || c.title || c.id || ''),
        status: String(c.status || 'info').toLowerCase(),
        summary: String(c.summary || c.message || c.detail || ''),
        hint: String(c.suggestion || c.hint || c.remediation || '')
      }));
    }
    // Synthesize deterministic checks cleanly if bridge returns legacy diagnostics shape
    const out = [];
    const cdp = diagData.cdp || {};
    const foreignWarn = diagData.foreignBrowserWarning || cdp.foreignBrowserWarning || '';
    out.push({
      id: 'cdp',
      label: t('客户端调试连接', 'Desktop Debug Link'),
      status: foreignWarn ? 'warn' : cdp.connected ? 'ok' : 'warn',
      summary: foreignWarn
        ? t('目标端口被其他浏览器占用', 'Port occupied by another browser')
        : cdp.connected
        ? t(`已连接端口 ${cdp.activePort || cdp.configuredPort}（${Number(cdp.windowCount) || 0} 窗口）`, `Connected :${cdp.activePort || cdp.configuredPort} (${Number(cdp.windowCount) || 0} windows)`)
        : t('当前未检测到客户端连接', 'Not connected to desktop client'),
      hint: String(foreignWarn || '')
    });
    const px = diagData.proxy;
    if (px) {
      out.push({
        id: 'proxy',
        label: t('代理与回环安全', 'Proxy & Loopback'),
        status: px.activeProxyUrl && px.reachable === false ? 'warn' : 'ok',
        summary: px.activeProxyUrl
          ? px.reachable === false
            ? t('代理地址当前不可达', 'Configured proxy unreachable')
            : t('代理连通正常，本机回环直连', 'Proxy reachable, loopback bypassed')
          : t('直连模式正常', 'Direct connection active'),
        hint: ''
      });
    }
    const bin = diagData.binary || {};
    out.push({
      id: 'binary',
      label: t('宿主程序定位', 'Host Executable'),
      status: bin.found ? 'ok' : 'warn',
      summary: bin.found ? t('已定位官方客户端路径', 'Host executable located') : t('未自动定位客户端路径', 'Host executable not found'),
      hint: ''
    });
    return out;
  };

  const renderDoctorPanel = () => {
    if (!doctorBox.isConnected) return;
    doctorBox.textContent = '';

    if (diagDoctorState.loading && !diagDoctorState.data) {
      const ld = document.createElement('div');
      ld.className = 'text-xs text-muted-foreground py-1';
      ld.textContent = t('正在运行环境健康体检…', 'Running deterministic environment checks…');
      doctorBox.appendChild(ld);
      return;
    }

    if (diagDoctorState.error && !diagDoctorState.data) {
      const err = document.createElement('div');
      err.className = 'text-xs text-muted-foreground py-1';
      err.textContent = diagDoctorState.error;
      doctorBox.appendChild(err);
      return;
    }

    const d = diagDoctorState.data;
    if (!d) return;

    const foreignWarn = d.foreignBrowserWarning || d.cdp?.foreignBrowserWarning || '';
    if (foreignWarn) {
      const warnBar = document.createElement('div');
      warnBar.setAttribute('data-agyplus-role', 'diagnostics-foreign-browser-warning');
      warnBar.style.cssText =
        'display:flex;align-items:center;gap:7px;padding:7px 10px;border-radius:8px;font-size:11.5px;border:1px solid color-mix(in srgb,var(--agyplus-warning) 36%,transparent);background:color-mix(in srgb,var(--agyplus-warning) 11%,transparent);color:var(--agyplus-warning);';
      warnBar.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg><span></span>`;
      if (warnBar.lastElementChild) warnBar.lastElementChild.textContent = String(foreignWarn);
      doctorBox.appendChild(warnBar);
    }

    const checks = normalizeDoctorChecks(d);
    if (checks.length === 0) return;

    const listEl = document.createElement('div');
    listEl.setAttribute('data-agyplus-role', 'diagnostics-checks-list');
    listEl.className = 'rounded-lg border border-border bg-background/60 divide-y divide-border overflow-hidden';

    for (const item of checks) {
      const row = document.createElement('div');
      row.setAttribute('data-agyplus-doctor-check', item.id || 'item');
      row.className = 'flex items-center justify-between gap-2 px-2.5 py-1.5';

      const st = item.status;
      const dotColor =
        st === 'ok' || st === 'pass'
          ? 'var(--agyplus-success)'
          : st === 'warn' || st === 'warning'
          ? 'var(--agyplus-warning)'
          : st === 'error' || st === 'fail'
          ? 'var(--agyplus-danger)'
          : 'var(--muted-foreground)';

      const left = document.createElement('div');
      left.className = 'flex items-center gap-2 min-w-0';
      const dot = document.createElement('span');
      dot.style.cssText = `width:7px;height:7px;border-radius:9999px;background:${dotColor};flex-shrink:0;`;
      const nameEl = document.createElement('span');
      nameEl.className = 'text-xs font-medium text-foreground truncate';
      nameEl.textContent = item.label;
      left.appendChild(dot);
      left.appendChild(nameEl);
      if (item.hint) {
        left.appendChild(createInfoIcon(item.hint));
      }

      const right = document.createElement('span');
      right.className = 'text-[11.5px] text-muted-foreground truncate text-right';
      right.style.maxWidth = '56%';
      right.textContent = item.summary;
      if (item.summary && item.summary.length > 32) {
        attachTooltip(right, item.summary);
      }

      row.appendChild(left);
      row.appendChild(right);
      listEl.appendChild(row);
    }
    doctorBox.appendChild(listEl);
  };

  const fetchDoctorDiagnostics = async (force = false) => {
    if (typeof ctx.bridgeFetch !== 'function') return null;
    if (!force && diagDoctorState.data && Date.now() - diagDoctorState.fetchedAt < 15000) {
      return diagDoctorState.data;
    }
    diagDoctorState.loading = true;
    diagDoctorState.error = '';
    renderDoctorPanel();
    try {
      const resp = await ctx.bridgeFetch('/api/host/diagnostics', { method: 'GET' });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data || data.ok === false) {
        throw new Error((data && data.error) || `HTTP ${resp.status}`);
      }
      diagDoctorState.data = data;
      diagDoctorState.fetchedAt = Date.now();
      diagDoctorState.error = '';
      return data;
    } catch (err) {
      diagDoctorState.error = (err && err.message) || t('体检获取失败', 'Health check failed');
      return null;
    } finally {
      diagDoctorState.loading = false;
      renderDoctorPanel();
    }
  };

  const diagRight = document.createElement('div');
  diagRight.className = 'inline-flex items-center gap-1.5';

  const recheckBtn = createActionButton(
    t('重新体检', 'Recheck'),
    async () => {
      if (backupDiagUiState.busy) return;
      recheckBtn.disabled = true;
      try {
        const d = await fetchDoctorDiagnostics(true);
        if (d) setBackupDiagStatus(t('已完成最新环境体检', 'Health check refreshed'), 'ok');
      } finally {
        if (recheckBtn.isConnected) recheckBtn.disabled = false;
      }
    },
    UI_ICONS.refresh
  );
  recheckBtn.setAttribute('data-agyplus-role', 'diagnostics-recheck-btn');

  const diagLabel = t('复制诊断报告', 'Copy Diagnostics');
  const diagBtn = createActionButton(diagLabel, async () => {
    if (backupDiagUiState.busy) return;
    backupDiagUiState.busy = true;
    diagBtn.disabled = true;
    try {
      const data = await fetchDoctorDiagnostics(true);
      if (!data) throw new Error(diagDoctorState.error || 'Diagnostics unavailable');
      const md = formatDiagnosticsMarkdown(data);
      const copied = await copyTextWithFallback(md);
      if (!copied) throw new Error(t('剪贴板写入被拒绝', 'Clipboard write denied'));
      setBackupDiagStatus(t('已复制脱敏诊断报告', 'Copied redacted diagnostics'), 'ok');
      flashActionButtonState(diagBtn, t('已复制', 'Copied'), diagLabel, false, 1800);
    } catch (err) {
      const msg = (err && err.message) || String(err);
      setBackupDiagStatus(t(`诊断失败: ${msg}`, `Diagnostics failed: ${msg}`), 'err');
      flashActionButtonState(diagBtn, t('复制失败', 'Failed'), diagLabel, true, 2000);
    } finally {
      backupDiagUiState.busy = false;
      if (diagBtn.isConnected) diagBtn.disabled = false;
    }
  });
  diagBtn.setAttribute('data-agyplus-role', 'diagnostics-copy-btn');

  diagRight.appendChild(recheckBtn);
  diagRight.appendChild(diagBtn);

  backupSec.card.appendChild(
    createRow(
      t('环境体检与诊断报告', 'Health Checks & Diagnostics'),
      diagRight,
      t('检查网络代理、调试端口占用、生命周期钩子与凭据状态，并支持一键复制脱敏报告', 'Check proxy, debug port occupancy, hooks, and credentials; copy redacted report with one click')
    )
  );
  backupSec.card.appendChild(doctorBox);

  setTimeout(() => {
    renderDoctorPanel();
    if (!diagDoctorState.data || Date.now() - diagDoctorState.fetchedAt > 20000) {
      fetchDoctorDiagnostics(false);
    }
  }, 0);

  return backupSec.sec;
}

const startupNetUiState = {
  loading: false,
  busy: false,
  health: null,
  statusText: '',
  statusTone: 'muted',
  statusTimer: null,
  confirmRelaunchUntil: 0,
  confirmRelaunchTimer: null,
  proxyDraft: '',
  proxyDraftDirty: false
};

function clearStartupRelaunchConfirm() {
  if (startupNetUiState.confirmRelaunchTimer) {
    clearTimeout(startupNetUiState.confirmRelaunchTimer);
    startupNetUiState.confirmRelaunchTimer = null;
  }
  startupNetUiState.confirmRelaunchUntil = 0;
}

function setStartupNetStatus(text, tone = 'muted', autoClearMs = 4500) {
  startupNetUiState.statusText = String(text || '');
  startupNetUiState.statusTone = tone;
  if (startupNetUiState.statusTimer) {
    clearTimeout(startupNetUiState.statusTimer);
    startupNetUiState.statusTimer = null;
  }
  syncStartupNetStatusDom();
  if (autoClearMs > 0 && startupNetUiState.statusText) {
    startupNetUiState.statusTimer = setTimeout(() => {
      startupNetUiState.statusText = '';
      startupNetUiState.statusTone = 'muted';
      startupNetUiState.statusTimer = null;
      syncStartupNetStatusDom();
    }, autoClearMs);
  }
}

function syncStartupNetStatusDom(targetEl) {
  const el =
    targetEl ||
    (typeof document !== 'undefined' && typeof document.querySelector === 'function'
      ? document.querySelector('[data-agyplus-role="startup-network-status"]')
      : null);
  if (!el) return;
  el.textContent = startupNetUiState.statusText || '';
  el.style.color =
    startupNetUiState.statusTone === 'err'
      ? 'var(--agyplus-danger)'
      : startupNetUiState.statusTone === 'warn'
        ? 'var(--agyplus-warning, #d97706)'
        : startupNetUiState.statusTone === 'ok'
          ? 'var(--agyplus-success)'
          : 'var(--muted-foreground)';
}

function createCompactStatusPill(text, tone = 'muted', role = '') {
  const pill = document.createElement('span');
  if (role) pill.setAttribute('data-agyplus-role', role);
  const toneStyle =
    tone === 'ok'
      ? 'color:var(--agyplus-success);background:color-mix(in srgb,var(--agyplus-success) 12%,transparent);border-color:color-mix(in srgb,var(--agyplus-success) 32%,transparent);'
      : tone === 'warn'
        ? 'color:var(--agyplus-warning,#d97706);background:color-mix(in srgb,var(--agyplus-warning,#d97706) 12%,transparent);border-color:color-mix(in srgb,var(--agyplus-warning,#d97706) 34%,transparent);'
        : tone === 'err'
          ? 'color:var(--agyplus-danger);background:color-mix(in srgb,var(--agyplus-danger) 12%,transparent);border-color:color-mix(in srgb,var(--agyplus-danger) 32%,transparent);'
          : 'color:var(--muted-foreground);background:var(--secondary);border-color:var(--border);';
  pill.style.cssText = `display:inline-flex;align-items:center;height:22px;padding:0 7px;border-radius:9999px;border:1px solid;font-size:11px;line-height:14px;font-weight:500;white-space:nowrap;flex-shrink:0;${toneStyle}`;
  pill.textContent = text;
  return pill;
}

async function refreshStartupNetworkHealth(cardEl, { probe = false } = {}) {
  if (typeof ctx.bridgeFetch !== 'function') return null;
  startupNetUiState.loading = true;
  try {
    const resp = await ctx.bridgeFetch(`/api/host/startup-health${probe ? '?probe=1' : ''}`, {
      method: 'GET'
    });
    const data = await resp.json().catch(() => null);
    if (resp.ok && data && data.ok) {
      startupNetUiState.health = data;
      if (
        typeof data.autoRelaunchAfterUpdate === 'boolean' &&
        ctx.state.autoRelaunchAfterUpdate !== data.autoRelaunchAfterUpdate &&
        typeof ctx.persistState === 'function'
      ) {
        ctx.persistState({ autoRelaunchAfterUpdate: data.autoRelaunchAfterUpdate }, false);
      }
      const att = data.needsAttention || {};
      window.__AGYPLUS_STARTUP_ATTENTION__ = Boolean(
        att.shortcutsUnpatched || att.proxyUnreachable || att.pacDetected
      );
      syncEntryUpdateDot();
      if (!startupNetUiState.proxyDraftDirty) {
        startupNetUiState.proxyDraft =
          (data.proxy && data.proxy.configuredProxyUrl) || ctx.state.proxyUrl || '';
      }
      if (probe && data.proxy && Array.isArray(data.proxy.detectedLocalProxies)) {
        const first = data.proxy.detectedLocalProxies[0];
        if (first && first.url) {
          startupNetUiState.proxyDraft = first.url;
          startupNetUiState.proxyDraftDirty = true;
          setStartupNetStatus(
            t(`已探测到 ${first.url}`, `Detected ${first.url}`),
            'ok',
            5000
          );
        } else {
          setStartupNetStatus(
            t('未探测到常见本地代理端口，请确认代理客户端已运行', 'No local proxy port detected'),
            'warn',
            5000
          );
        }
      }
      if (cardEl && cardEl.isConnected !== false) {
        renderStartupNetworkCardRows(cardEl);
      }
      return data;
    }
  } catch {
  } finally {
    startupNetUiState.loading = false;
  }
  return null;
}

function renderStartupNetworkCardRows(cardEl) {
  if (!cardEl) return;
  const scrollWrap =
    typeof document !== 'undefined' && typeof document.querySelector === 'function'
      ? document.querySelector('[data-agyplus-role="body"]')
      : null;
  const prevScrollTop = scrollWrap ? scrollWrap.scrollTop : 0;
  cardEl.innerHTML = '';

  const isWinClient = /win/i.test(
    (typeof navigator !== 'undefined' && (navigator.platform || navigator.userAgent)) || ''
  );
  const h = startupNetUiState.health;
  const sc = h && h.shortcuts ? h.shortcuts : null;
  const px = h && h.proxy ? h.proxy : null;
  const att = h && h.needsAttention ? h.needsAttention : {};
  const showWinShortcuts = sc ? Boolean(sc.supported) : isWinClient;

  // 1. Contextual inline attention bar (only when action is genuinely needed)
  if (att.shortcutsUnpatched || att.proxyUnreachable || att.pacDetected) {
    const banner = document.createElement('div');
    banner.setAttribute('data-agyplus-role', 'startup-attention-banner');
    const isErr = Boolean(att.proxyUnreachable && !att.shortcutsUnpatched);
    const toneVar = isErr ? 'var(--agyplus-danger)' : 'var(--agyplus-warning, #d97706)';
    banner.style.cssText = `padding:8px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px;background:color-mix(in srgb,${toneVar} 9%,transparent);`;

    const msgSpan = document.createElement('span');
    msgSpan.style.cssText = `font-size:12px;line-height:17px;color:${toneVar};font-weight:500;min-width:0;flex:1;`;
    let ctaBtn = null;

    if (att.shortcutsUnpatched) {
      msgSpan.textContent = t(
        '检测到官方快捷方式未启用兼容参数（常见于客户端更新后）',
        'Official shortcuts lost compatible launch flag (common after updates)'
      );
      ctaBtn = createActionButton(
        t('一键修复并开启护航', 'Fix & Auto-Heal'),
        async () => {
          if (startupNetUiState.busy) return;
          startupNetUiState.busy = true;
          try {
            const resp = await ctx.bridgeFetch('/api/host/shortcuts/patch', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ enableAutoHeal: true })
            });
            const data = await resp.json().catch(() => null);
            if (!resp.ok || !data || !data.ok) {
              throw new Error((data && data.error) || `HTTP ${resp.status}`);
            }
            ctx.persistState({ autoHealShortcuts: true }, false);
            setStartupNetStatus(
              t('已修复快捷方式并开启更新后自动护航', 'Shortcuts fixed & auto-heal enabled'),
              'ok'
            );
            await refreshStartupNetworkHealth(cardEl);
          } catch (err) {
            setStartupNetStatus((err && err.message) || String(err), 'err');
          } finally {
            startupNetUiState.busy = false;
          }
        }
      );
      ctaBtn.setAttribute('data-agyplus-role', 'startup-attention-fix-btn');
    } else if (att.proxyUnreachable) {
      msgSpan.textContent = t(
        `代理端口不可达 (${px.activeProxyUrl})，请确认代理客户端运行状态`,
        `Proxy port unreachable (${px.activeProxyUrl})`
      );
      ctaBtn = createActionButton(t('重新探测', 'Probe'), async () => {
        if (startupNetUiState.busy) return;
        startupNetUiState.busy = true;
        try {
          await refreshStartupNetworkHealth(cardEl, { probe: true });
        } finally {
          startupNetUiState.busy = false;
        }
      });
    } else if (att.pacDetected) {
      msgSpan.textContent = t(
        '检测到 PAC 脚本代理，不开 TUN 时建议填写固定本地混合端口',
        'PAC proxy detected; set a fixed local proxy port to run without TUN'
      );
      ctaBtn = createActionButton(t('探测本地端口', 'Probe Local'), async () => {
        if (startupNetUiState.busy) return;
        startupNetUiState.busy = true;
        try {
          await refreshStartupNetworkHealth(cardEl, { probe: true });
        } finally {
          startupNetUiState.busy = false;
        }
      });
    }

    banner.appendChild(msgSpan);
    if (ctaBtn) banner.appendChild(ctaBtn);
    cardEl.appendChild(banner);
  }

  // 2. Windows Shortcut Guard & Auto-Heal rows
  if (showWinShortcuts) {
    const scRight = document.createElement('div');
    scRight.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;';

    if (!sc) {
      scRight.appendChild(createCompactStatusPill(t('检测中', 'Checking'), 'muted', 'shortcut-status-pill'));
    } else if (sc.total === 0) {
      scRight.appendChild(createCompactStatusPill(t('未找到图标', 'Not found'), 'muted', 'shortcut-status-pill'));
    } else if (sc.unpatched === 0) {
      scRight.appendChild(
        createCompactStatusPill(
          t(`已保护 ${sc.patched}/${sc.total}`, `Protected ${sc.patched}/${sc.total}`),
          'ok',
          'shortcut-status-pill'
        )
      );
    } else {
      scRight.appendChild(
        createCompactStatusPill(
          t(`需修复 ${sc.patched}/${sc.total}`, `Unpatched ${sc.patched}/${sc.total}`),
          'warn',
          'shortcut-status-pill'
        )
      );
    }

    const patchLabel = t('一键修复', 'Repair');
    const patchBtn = createActionButton(patchLabel, async () => {
      if (startupNetUiState.busy || typeof ctx.bridgeFetch !== 'function') return;
      startupNetUiState.busy = true;
      patchBtn.disabled = true;
      try {
        const resp = await ctx.bridgeFetch('/api/host/shortcuts/patch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enableAutoHeal: true })
        });
        const data = await resp.json().catch(() => null);
        if (!resp.ok || !data || !data.ok) {
          throw new Error((data && data.error) || `HTTP ${resp.status}`);
        }
        ctx.persistState({ autoHealShortcuts: true }, false);
        setStartupNetStatus(
          data.patchedCount > 0
            ? t(`已修复 ${data.patchedCount} 个快捷方式`, `Patched ${data.patchedCount} shortcut(s)`)
            : t('所有快捷方式已受保护', 'All shortcuts already protected'),
          'ok'
        );
        await refreshStartupNetworkHealth(cardEl);
      } catch (err) {
        setStartupNetStatus(
          t(`修复失败: ${(err && err.message) || err}`, `Repair failed: ${(err && err.message) || err}`),
          'err'
        );
      } finally {
        startupNetUiState.busy = false;
        if (patchBtn.isConnected) patchBtn.disabled = false;
      }
    });
    patchBtn.setAttribute('data-agyplus-role', 'shortcut-patch-btn');
    scRight.appendChild(patchBtn);

    if (sc && sc.patched > 0) {
      const revertBtn = createActionButton(t('还原', 'Revert'), async () => {
        if (startupNetUiState.busy || typeof ctx.bridgeFetch !== 'function') return;
        startupNetUiState.busy = true;
        revertBtn.disabled = true;
        try {
          const resp = await ctx.bridgeFetch('/api/host/shortcuts/patch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ revert: true })
          });
          const data = await resp.json().catch(() => null);
          if (!resp.ok || !data || !data.ok) {
            throw new Error((data && data.error) || `HTTP ${resp.status}`);
          }
          ctx.persistState({ autoHealShortcuts: false }, false);
          setStartupNetStatus(
            t(`已还原 ${data.revertedCount} 个快捷方式`, `Reverted ${data.revertedCount} shortcut(s)`),
            'muted'
          );
          await refreshStartupNetworkHealth(cardEl);
        } catch (err) {
          setStartupNetStatus((err && err.message) || String(err), 'err');
        } finally {
          startupNetUiState.busy = false;
          if (revertBtn.isConnected) revertBtn.disabled = false;
        }
      });
      revertBtn.setAttribute('data-agyplus-role', 'shortcut-revert-btn');
      scRight.appendChild(revertBtn);
    }

    const scRow = createRow(
      t('快捷方式护航', 'Shortcut Guard'),
      scRight,
      t(
        '为桌面与开始菜单中的 Antigravity 图标添加调试端口参数，直接点击官方图标也能自动启用 AGY+',
        'Adds debug port launch flags to Antigravity Desktop and Start Menu shortcuts so clicking the official icon enables AGY+'
      )
    );
    scRow.setAttribute('data-agyplus-role', 'shortcut-guard-row');
    cardEl.appendChild(scRow);

    const autoHealSwitch = createSwitch(Boolean(ctx.state.autoHealShortcuts), (next) => {
      ctx.updateSetting({ autoHealShortcuts: next });
      setStartupNetStatus(
        next
          ? t('已开启客户端更新后自动修复快捷方式', 'Post-update shortcut auto-heal enabled')
          : t('已关闭自动修复', 'Auto-heal disabled'),
        next ? 'ok' : 'muted'
      );
      if (next) {
        setTimeout(() => refreshStartupNetworkHealth(cardEl), 350);
      }
    });
    autoHealSwitch.setAttribute('data-agyplus-role', 'shortcut-autoheal-switch');
    const healRow = createRow(
      t('更新后自动修复', 'Auto-Heal After Updates'),
      autoHealSwitch,
      t(
        '后台服务检测到 Antigravity 客户端更新重置图标参数后，自动重新补回',
        'Automatically restores shortcut launch flags whenever the background service detects a client update'
      )
    );
    healRow.setAttribute('data-agyplus-role', 'shortcut-autoheal-row');
    cardEl.appendChild(healRow);
  }

  // 2b. Post-update seamless auto-relaunch switch (adjacent to shortcut auto-heal)
  const resolvedAutoRelaunch =
    h && typeof h.autoRelaunchAfterUpdate === 'boolean'
      ? h.autoRelaunchAfterUpdate
      : ctx.state.autoRelaunchAfterUpdate !== false;
  const autoRelaunchSwitch = createSwitch(resolvedAutoRelaunch, (next) => {
    if (startupNetUiState.health && typeof startupNetUiState.health === 'object') {
      startupNetUiState.health.autoRelaunchAfterUpdate = next;
    }
    ctx.updateSetting({ autoRelaunchAfterUpdate: next });
    setStartupNetStatus(
      next
        ? t('已开启客户端更新后自动无缝重启接管', 'Post-update auto-relaunch enabled')
        : t('已关闭更新后自动重启接管', 'Post-update auto-relaunch disabled'),
      next ? 'ok' : 'muted'
    );
  });
  autoRelaunchSwitch.setAttribute('data-agyplus-role', 'auto-relaunch-update-switch');
  const autoRelaunchRow = createRow(
    t('更新后自动重启接管', 'Auto-Relaunch After Updates'),
    autoRelaunchSwitch,
    t(
      '检测到客户端自动更新并重启后，自动以兼容模式重新启动客户端，让 AGY+ 无需手动操作即可继续生效',
      'When the client updates and restarts on its own, automatically relaunches it in compatible mode so AGY+ stays active without manual steps'
    )
  );
  autoRelaunchRow.setAttribute('data-agyplus-role', 'auto-relaunch-update-row');
  cardEl.appendChild(autoRelaunchRow);

  // 3. Non-TUN Network Proxy row
  const proxyWrap = document.createElement('div');
  proxyWrap.setAttribute('data-agyplus-role', 'startup-proxy-controls');
  proxyWrap.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end;';

  if (px) {
    if (px.activeProxyUrl) {
      const srcLabel =
        px.activeProxySource === 'config'
          ? t('已指定', 'Custom')
          : px.activeProxySource === 'system'
            ? t('系统代理', 'System')
            : t('环境', 'Env');
      const tone =
        px.reachable === false
          ? 'err'
          : att.proxyNotAppliedToRunningHost
            ? 'warn'
            : 'ok';
      const stateSuffix =
        px.reachable === false
          ? t('不可达', 'Unreachable')
          : att.proxyNotAppliedToRunningHost
            ? t('待重启生效', 'Restart to apply')
            : t('可达', 'Ready');
      proxyWrap.appendChild(
        createCompactStatusPill(`${srcLabel} · ${stateSuffix}`, tone, 'proxy-status-pill')
      );
    } else if (px.pacUrl) {
      proxyWrap.appendChild(createCompactStatusPill(t('PAC 脚本', 'PAC'), 'warn', 'proxy-status-pill'));
    } else {
      proxyWrap.appendChild(createCompactStatusPill(t('自动 / 直连', 'Auto / Direct'), 'muted', 'proxy-status-pill'));
    }
  }

  const proxyInput = document.createElement('input');
  proxyInput.type = 'text';
  proxyInput.setAttribute('data-agyplus-role', 'startup-proxy-input');
  proxyInput.setAttribute('spellcheck', 'false');
  proxyInput.value = startupNetUiState.proxyDraftDirty
    ? startupNetUiState.proxyDraft
    : (px && px.configuredProxyUrl) || ctx.state.proxyUrl || '';
  proxyInput.placeholder = t('留空跟随系统代理，如 127.0.0.1:7897', 'Empty = system proxy (e.g. 127.0.0.1:7897)');
  proxyInput.style.cssText =
    'width:188px;height:28px;padding:0 8px;border-radius:7px;border:1px solid var(--border);background:var(--background);color:var(--foreground);font-size:12px;line-height:16px;outline:none;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;';
  proxyInput.addEventListener('input', () => {
    startupNetUiState.proxyDraft = proxyInput.value;
    startupNetUiState.proxyDraftDirty = true;
  });

  const saveProxyValue = async () => {
    const rawVal = String(proxyInput.value || '').trim();
    ctx.updateSetting({ proxyUrl: rawVal });
    startupNetUiState.proxyDraft = rawVal;
    startupNetUiState.proxyDraftDirty = false;
    setStartupNetStatus(
      rawVal
        ? t(`已保存代理 ${rawVal}（点击「重启并应用」立即生效）`, `Saved ${rawVal} (restart to apply)`)
        : t('已恢复自动跟随系统代理', 'Restored auto system proxy'),
      'ok'
    );
    await refreshStartupNetworkHealth(cardEl);
  };

  proxyInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveProxyValue();
    }
  });

  const probeBtn = createActionButton(t('探测', 'Probe'), async () => {
    if (startupNetUiState.busy) return;
    startupNetUiState.busy = true;
    probeBtn.disabled = true;
    try {
      await refreshStartupNetworkHealth(cardEl, { probe: true });
    } finally {
      startupNetUiState.busy = false;
      if (probeBtn.isConnected) probeBtn.disabled = false;
    }
  });
  probeBtn.setAttribute('data-agyplus-role', 'startup-proxy-probe-btn');

  const saveProxyBtn = createActionButton(t('保存', 'Save'), () => saveProxyValue());
  saveProxyBtn.setAttribute('data-agyplus-role', 'startup-proxy-save-btn');

  proxyWrap.appendChild(proxyInput);
  proxyWrap.appendChild(probeBtn);
  proxyWrap.appendChild(saveProxyBtn);

  cardEl.appendChild(
    createRow(
      t('非 TUN 代理直通', 'Non-TUN Proxy'),
      proxyWrap,
      t(
        '无需开启 TUN 模式：留空将自动跟随系统代理，或填写本地代理端口后点「重启并应用」，同时为界面与核心后端注入代理并放行本机回环',
        'Run without TUN mode: leave blank to follow system proxy, or enter a local proxy port and click Restart & Apply to route both UI and core backend while bypassing loopback'
      )
    )
  );

  // 4. Client Relaunch & Orphan Process Cleanup row
  const opsRight = document.createElement('div');
  opsRight.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;';

  const recoverLabel = t('清理残留', 'Clean Orphans');
  const recoverBtn = createActionButton(recoverLabel, async () => {
    if (startupNetUiState.busy || typeof ctx.bridgeFetch !== 'function') return;
    startupNetUiState.busy = true;
    recoverBtn.disabled = true;
    try {
      const resp = await ctx.bridgeFetch('/api/host/recover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data || data.ok === false) {
        throw new Error((data && data.error) || `HTTP ${resp.status}`);
      }
      const n = Number(data.terminatedCount) || 0;
      setStartupNetStatus(
        n > 0
          ? t(`已清理 ${n} 个残留后台进程`, `Cleaned ${n} orphan process(es)`)
          : t('未发现异常残留进程', 'No orphan processes found'),
        'ok'
      );
      flashActionButtonState(
        recoverBtn,
        n > 0 ? t(`已清理 ${n}`, `Cleaned ${n}`) : t('状态正常', 'Clean'),
        recoverLabel,
        false,
        1800
      );
    } catch (err) {
      setStartupNetStatus((err && err.message) || String(err), 'err');
      flashActionButtonState(recoverBtn, t('清理失败', 'Failed'), recoverLabel, true, 1800);
    } finally {
      startupNetUiState.busy = false;
      if (recoverBtn.isConnected) recoverBtn.disabled = false;
    }
  });
  recoverBtn.setAttribute('data-agyplus-role', 'host-recover-btn');

  const relaunchLabel = t('重启并应用', 'Restart & Apply');
  const relaunchBtn = createActionButton(relaunchLabel, async () => {
    if (startupNetUiState.busy || typeof ctx.bridgeFetch !== 'function') return;
    const now = Date.now();
    if (now > startupNetUiState.confirmRelaunchUntil) {
      clearStartupRelaunchConfirm();
      startupNetUiState.confirmRelaunchUntil = now + 4500;
      relaunchBtn.textContent = t('确认重启？', 'Confirm Restart?');
      relaunchBtn.style.borderColor = 'var(--agyplus-warning, #d97706)';
      relaunchBtn.style.color = 'var(--agyplus-warning, #d97706)';
      startupNetUiState.confirmRelaunchTimer = setTimeout(() => {
        clearStartupRelaunchConfirm();
        if (relaunchBtn.isConnected) {
          relaunchBtn.textContent = relaunchLabel;
          relaunchBtn.style.borderColor = '';
          relaunchBtn.style.color = '';
        }
      }, 4500);
      return;
    }

    clearStartupRelaunchConfirm();
    startupNetUiState.busy = true;
    relaunchBtn.disabled = true;
    relaunchBtn.textContent = t('正在重启...', 'Restarting...');
    try {
      if (startupNetUiState.proxyDraftDirty) {
        const rawVal = String(proxyInput.value || '').trim();
        ctx.updateSetting({ proxyUrl: rawVal });
        startupNetUiState.proxyDraft = rawVal;
        startupNetUiState.proxyDraftDirty = false;
      }
      const resp = await ctx.bridgeFetch('/api/host/relaunch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patchShortcuts: Boolean(showWinShortcuts && ctx.state.autoHealShortcuts),
          enableAutoHeal: Boolean(ctx.state.autoHealShortcuts)
        })
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data || !data.ok) {
        throw new Error((data && data.error) || `HTTP ${resp.status}`);
      }
      setStartupNetStatus(
        t('正在平滑重启 Antigravity 并应用代理配置...', 'Gracefully restarting Antigravity...'),
        'ok',
        8000
      );
    } catch (err) {
      setStartupNetStatus(
        t(`重启失败: ${(err && err.message) || err}`, `Restart failed: ${(err && err.message) || err}`),
        'err'
      );
      if (relaunchBtn.isConnected) {
        relaunchBtn.textContent = relaunchLabel;
        relaunchBtn.style.borderColor = '';
        relaunchBtn.style.color = '';
        relaunchBtn.disabled = false;
      }
    } finally {
      startupNetUiState.busy = false;
    }
  });
  relaunchBtn.setAttribute('data-agyplus-role', 'host-relaunch-btn');

  opsRight.appendChild(recoverBtn);
  opsRight.appendChild(relaunchBtn);

  cardEl.appendChild(
    createRow(
      t('客户端重启与清理', 'Client Restart & Cleanup'),
      opsRight,
      t(
        '平滑重启 Antigravity 使代理与调试参数生效，或清理更新后残留的后台服务进程',
        'Gracefully restart Antigravity to apply proxy/debug flags, or clear orphan background processes after updates'
      )
    )
  );

  if (scrollWrap) {
    scrollWrap.scrollTop = prevScrollTop;
  }
}

function buildStartupNetworkSection(isRemoteHost) {
  const statusEl = document.createElement('span');
  statusEl.setAttribute('data-agyplus-role', 'startup-network-status');
  statusEl.style.cssText =
    'font-size:11.5px;line-height:16px;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';

  const secObj = createSection(t('启动与网络代理', 'Startup & Network Proxy'), statusEl);
  secObj.sec.setAttribute('data-agyplus-role', 'startup-network-section');
  syncStartupNetStatusDom(statusEl);

  if (isRemoteHost) {
    secObj.card.appendChild(
      createRow(t('启动与网络代理', 'Startup & Network Proxy'), createHostControlledBadge())
    );
    return secObj.sec;
  }

  secObj.card.setAttribute('data-agyplus-role', 'startup-network-slot');
  renderStartupNetworkCardRows(secObj.card);
  if (!startupNetUiState.loading) {
    refreshStartupNetworkHealth(secObj.card);
  }
  return secObj.sec;
}

function renderSystemTab(container) {
  const isMac = /mac|iphone|ipad|ipod/i.test(
    (typeof navigator !== 'undefined' && (navigator.platform || navigator.userAgent)) || ''
  );
  const nativeHk = isMac ? '⌥N' : 'Alt+N';

  const { outer, sections } = createPageShell(t('系统与维护', 'System & Maintenance'));

  const cacheSec = createSection(t('本地缓存与存储空间', 'Local Cache & Storage'));
  const isWebOrGw = ctx.hostMode === 'web' || Boolean(window.__AGYPLUS_GATEWAY_ACTIVE__);
  if (isWebOrGw) {
    cacheSec.card.appendChild(
      createRow(t('会话与渲染缓存清理', 'Cache & Storage Cleanup'), createHostControlledBadge())
    );
  } else {
    const cacheSlot = document.createElement('div');
    cacheSlot.setAttribute('data-agyplus-role', 'cache-storage-slot');
    cacheSlot.style.cssText = 'padding:10px 12px;';
    renderCacheStorageCardBody(cacheSlot);
    cacheSec.card.appendChild(cacheSlot);
    if (!cacheUiState.scan && !cacheUiState.loading) {
      refreshCacheStorageScan(cacheSlot);
    }
  }

  const startupNetSecEl = buildStartupNetworkSection(isWebOrGw);

  const updSec = createSection(t('版本与软件更新', 'Version & Software Update'));
  updSec.card.setAttribute('data-agyplus-role', 'software-update-slot');
  renderSoftwareUpdateCardRows(updSec.card);

  // === Official Companion Sidebar Plugin (P2-4) ===
  const sidecarUiState = (window.__AGYPLUS_SIDECAR_UI_STATE__ =
    window.__AGYPLUS_SIDECAR_UI_STATE__ || {
      loading: false,
      busy: false,
      status: null,
      error: '',
      fetchedAt: 0
    });
  const sidecarPill = createCompactStatusPill(t('检测中…', 'Checking…'), 'muted', 'sidecar-status-pill');
  const sidecarSec = createSection(t('官方侧边栏伴侣插件', 'Companion Sidebar Plugin'), sidecarPill);
  sidecarSec.sec.setAttribute('data-agyplus-role', 'native-sidecar-section');

  if (isWebOrGw) {
    sidecarPill.textContent = t('由宿主机管理', 'Host managed');
    sidecarSec.card.appendChild(
      createRow(t('官方侧边栏伴侣插件', 'Companion Sidebar Plugin'), createHostControlledBadge())
    );
  } else {
    const sidecarCtrlSlot = document.createElement('div');
    sidecarCtrlSlot.className = 'inline-flex items-center gap-1.5 flex-wrap justify-end';

    const renderSidecarControls = () => {
      if (!sidecarCtrlSlot.isConnected) return;
      sidecarCtrlSlot.textContent = '';
      const st = sidecarUiState.status;
      const installed = Boolean(st && st.installed);
      const needsUpdate = Boolean(installed && st.matchesCurrentVersion === false);

      let pText = t('未安装', 'Not Installed');
      let pTone = 'muted';
      if (sidecarUiState.busy) {
        pText = t('处理中…', 'Working…');
        pTone = 'info';
      } else if (sidecarUiState.error) {
        pText = t('操作失败', 'Failed');
        pTone = 'danger';
      } else if (installed) {
        const verStr = st.installedVersion ? ` v${st.installedVersion}` : '';
        pText = needsUpdate ? t(`需更新${verStr}`, `Outdated${verStr}`) : t(`已安装${verStr}`, `Installed${verStr}`);
        pTone = needsUpdate ? 'warn' : 'ok';
      } else if (sidecarUiState.loading && !st) {
        pText = t('检测中…', 'Checking…');
        pTone = 'muted';
      }
      const fresh = createCompactStatusPill(pText, pTone, 'sidecar-status-pill');
      sidecarPill.style.cssText = fresh.style.cssText;
      sidecarPill.textContent = fresh.textContent;

      const runSidecarAction = async (endpoint) => {
        if (sidecarUiState.busy || typeof ctx.bridgeFetch !== 'function') return;
        sidecarUiState.busy = true;
        sidecarUiState.error = '';
        renderSidecarControls();
        try {
          const resp = await ctx.bridgeFetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: '{}'
          });
          const data = await resp.json().catch(() => null);
          if (resp.ok && data && data.ok !== false) {
            sidecarUiState.status = data.status || data;
            sidecarUiState.fetchedAt = Date.now();
          } else {
            sidecarUiState.error = (data && data.error) || `HTTP ${resp.status}`;
          }
        } catch {
          sidecarUiState.error = t('桥接服务不可用', 'Bridge unavailable');
        } finally {
          sidecarUiState.busy = false;
          renderSidecarControls();
        }
      };

      if (!installed) {
        const instBtn = createActionButton(t('一键安装', 'Install'), () =>
          runSidecarAction('/api/sidecar/install')
        );
        instBtn.setAttribute('data-agyplus-role', 'sidecar-install-btn');
        instBtn.disabled = sidecarUiState.busy;
        sidecarCtrlSlot.appendChild(instBtn);
      } else {
        if (needsUpdate) {
          const updBtn = createActionButton(t('更新插件', 'Update'), () =>
            runSidecarAction('/api/sidecar/install')
          );
          updBtn.setAttribute('data-agyplus-role', 'sidecar-update-btn');
          updBtn.disabled = sidecarUiState.busy;
          sidecarCtrlSlot.appendChild(updBtn);
        }
        const uninstBtn = createActionButton(t('卸载', 'Uninstall'), () =>
          runSidecarAction('/api/sidecar/uninstall')
        );
        uninstBtn.setAttribute('data-agyplus-role', 'sidecar-uninstall-btn');
        uninstBtn.disabled = sidecarUiState.busy;
        sidecarCtrlSlot.appendChild(uninstBtn);
      }
    };

    sidecarSec.card.appendChild(
      createRow(
        t('原生侧边栏与辅栏伴侣面板', 'Native Sidebar & Aux Companion Panel'),
        sidecarCtrlSlot,
        t(
          '以官方插件形态在侧边栏与辅栏提供只读连接、配额与会话状态概览，不侵入客户端本体',
          'Registers a read-only native companion panel in the sidebar and auxiliary pane for connection, quota, and session status'
        )
      )
    );
    setTimeout(() => {
      renderSidecarControls();
      if (
        !sidecarUiState.loading &&
        Date.now() - sidecarUiState.fetchedAt > 15000 &&
        typeof ctx.bridgeFetch === 'function'
      ) {
        sidecarUiState.loading = true;
        ctx
          .bridgeFetch('/api/sidecar/status', { method: 'GET' })
          .then((r) => (r && r.ok ? r.json() : null))
          .then((d) => {
            if (d) {
              sidecarUiState.status = d.status || d;
              sidecarUiState.fetchedAt = Date.now();
            }
          })
          .catch(() => {})
          .finally(() => {
            sidecarUiState.loading = false;
            renderSidecarControls();
          });
      }
    }, 0);
  }

  const backupSecEl = buildBackupDiagnosticsSection(isWebOrGw);

  const compareSec = createSection(t('原生界面对比', 'Native UI Comparison'));
  compareSec.card.appendChild(
    createRow(
      t('原生界面对比模式', 'Native UI Comparison'),
      createActionButton(
        t(`切换至原生界面 (${nativeHk})`, `Switch to Native UI (${nativeHk})`),
        () => {
          ctx.setNativePreviewMode(true);
        },
        NATIVE_COMPARE_ICON_SVG
      ),
      t(
        '暂挂所有增强功能对比原版，可按快捷键随时恢复',
        'Pause AGY+ to compare native UI; restore anytime'
      )
    )
  );

  sections.appendChild(cacheSec.sec);
  sections.appendChild(startupNetSecEl);
  sections.appendChild(updSec.sec);
  sections.appendChild(sidecarSec.sec);
  sections.appendChild(backupSecEl);
  sections.appendChild(compareSec.sec);

  const disclaimerEl = document.createElement('div');
  disclaimerEl.setAttribute('data-agyplus-role', 'unofficial-disclaimer');
  disclaimerEl.style.cssText =
    'font-size:11.5px;line-height:16px;color:var(--muted-foreground);opacity:0.72;text-align:center;padding:4px 8px 2px;user-select:none;';
  disclaimerEl.textContent = t(
    'AGY+ 为非官方社区开源增强工具，与 Google LLC 无隶属关系 · 数据仅存于本机',
    'AGY+ is an unofficial open-source community enhancement tool, unaffiliated with Google LLC · Data stays local'
  );
  outer.appendChild(disclaimerEl);

  container.appendChild(outer);
}

const NAV_TAB_ICONS = {
  general: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-5-4.5-9.6-10-9.6z"/></svg>`,
  accounts: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  workspace: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
  agent: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  web: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`,
  labs: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2v7.31"/><path d="M14 9.3V1.99"/><path d="M8.5 2h7"/><path d="M14 9.3a6.5 6.5 0 1 1-4 0"/><path d="M5.52 16h12.96"/></svg>`,
  system: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`
};

ctx.refreshModalControls = function refreshModalControls() {
  if (window.__AGYPLUS_ACTIVE_TAB__) {
    activeTab = normalizeTabId(window.__AGYPLUS_ACTIVE_TAB__);
    window.__AGYPLUS_ACTIVE_TAB__ = activeTab;
  } else {
    activeTab = normalizeTabId(activeTab);
  }
  ctx.refreshEntryButton();
  hideFloatingTooltip();
  const modal = document.querySelector(`[data-agyplus-ext="${MODAL_ATTR}"]`);
  if (!modal) return;

  const navCol = modal.querySelector('[data-agyplus-role="nav-items"]');
  const bodyCol = modal.querySelector('[data-agyplus-role="body"]');
  if (!navCol || !bodyCol) return;

  const colorful = isAccentColorActive();
  const brandLogo = modal.querySelector('[data-agyplus-role="modal-brand-logo"]');
  if (brandLogo) {
    brandLogo.innerHTML = getAgyPlusLogoSvg(18, !colorful);
  }
  const brandTitle = modal.querySelector('[data-agyplus-role="modal-brand-title"]');
  if (brandTitle) {
    applyBrandTitleStyle(brandTitle, colorful);
  }

  const tabs = [
    { id: 'general', label: t('通用与外观', 'General & Appearance') },
    { id: 'accounts', label: t('账号与配额', 'Accounts & Quota') },
    { id: 'workspace', label: t('对话与效率', 'Chat & Efficiency') },
    { id: 'agent', label: t('智能值守', 'Autopilot') },
    { id: 'web', label: t('跨端连接', 'Web & Mobile') },
    { id: 'labs', label: t('实验特性', 'Labs') },
    { id: 'system', label: t('系统与维护', 'System & Maintenance') }
  ];
  if (!tabs.some((it) => it.id === activeTab)) {
    activeTab = 'general';
    window.__AGYPLUS_ACTIVE_TAB__ = 'general';
  }

  navCol.innerHTML = '';
  for (const tab of tabs) {
    const isActive = activeTab === tab.id;
    const itemWrap = document.createElement('div');
    itemWrap.className = 'relative group/nav-item mx-2';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('data-agyplus-nav', tab.id);
    btn.className = `flex items-center gap-2 w-full px-2.5 py-1.5 rounded-lg cursor-pointer border-none text-left transition-all outline-none ${
      isActive ? 'bg-sidebar-secondary' : 'hover:bg-sidebar-muted'
    }`;

    const iconSpan = document.createElement('span');
    iconSpan.className = `shrink-0 flex items-center transition-colors ${
      isActive ? 'text-foreground' : 'text-muted-foreground group-hover/nav-item:text-foreground'
    }`;
    iconSpan.innerHTML = NAV_TAB_ICONS[tab.id] || '';

    const span = document.createElement('span');
    span.className = `text-sm transition-colors select-none truncate flex-1 ${
      isActive ? 'text-foreground font-medium' : 'text-secondary-foreground group-hover/nav-item:text-foreground'
    }`;
    span.textContent = tab.label;

    btn.appendChild(iconSpan);
    btn.appendChild(span);
    if (tab.id === 'system') {
      const updCache = window.__AGYPLUS_UPDATE_CACHE__ || null;
      const hasUpd = Boolean(updCache && updCache.hasUpdate);
      const hasStartupAtt = Boolean(window.__AGYPLUS_STARTUP_ATTENTION__);
      const navDot = document.createElement('span');
      navDot.setAttribute('data-agyplus-role', 'nav-update-dot');
      navDot.style.cssText = `width:6px;height:6px;border-radius:9999px;background:${
        hasUpd ? 'var(--agyplus-accent)' : 'var(--agyplus-warning, #d97706)'
      };box-shadow:0 0 6px color-mix(in srgb,${
        hasUpd ? 'var(--agyplus-accent)' : 'var(--agyplus-warning, #d97706)'
      } 75%,transparent);flex-shrink:0;display:${hasUpd || hasStartupAtt ? 'inline-block' : 'none'};`;
      btn.appendChild(navDot);
    }
    btn.addEventListener('click', () => {
      activeTab = tab.id;
      window.__AGYPLUS_ACTIVE_TAB__ = activeTab;
      ctx.refreshModalControls();
    });

    itemWrap.appendChild(btn);
    navCol.appendChild(itemWrap);
  }

  const prevTab = bodyCol.getAttribute('data-agyplus-rendered-tab') || '';
  const prevScrollTop = prevTab === activeTab ? bodyCol.scrollTop : 0;
  bodyCol.setAttribute('data-agyplus-rendered-tab', activeTab);

  bodyCol.innerHTML = '';
  if (activeTab === 'general') {
    renderGeneralTab(bodyCol);
  } else if (activeTab === 'accounts') {
    if (typeof ctx.renderAccountsTab === 'function') {
      ctx.renderAccountsTab(bodyCol);
    }
  } else if (activeTab === 'workspace') {
    renderWorkspaceTab(bodyCol);
  } else if (activeTab === 'agent') {
    renderAgentTab(bodyCol);
  } else if (activeTab === 'web') {
    renderWebMobileTab(bodyCol);
  } else if (activeTab === 'labs') {
    renderLabsTab(bodyCol);
  } else {
    renderSystemTab(bodyCol);
  }
  bodyCol.scrollTop = prevScrollTop;
};

const COMPACT_MODAL_W = 768;
const COMPACT_MODAL_H = 702;
const COMPACT_SIDEBAR_W = 200;

function syncFloatingDialogPosition(dialog) {
  if (!dialog) return;
  const vw = Math.max(380, window.innerWidth || 1024);
  const vh = Math.max(320, window.innerHeight || 768);
  const w = Math.min(COMPACT_MODAL_W, vw - 24);
  const h = Math.min(COMPACT_MODAL_H, vh - 24);
  dialog.style.width = `${w}px`;
  dialog.style.height = `${h}px`;

  const pos = window.__AGYPLUS_MODAL_POS__ || { dx: 0, dy: 0 };
  const baseLeft = Math.round((vw - w) / 2);
  const baseTop = Math.round((vh - h) / 2);
  const clampedLeft = Math.max(8, Math.min(vw - w - 8, baseLeft + (Number(pos.dx) || 0)));
  const clampedTop = Math.max(8, Math.min(vh - h - 8, baseTop + (Number(pos.dy) || 0)));
  pos.dx = clampedLeft - baseLeft;
  pos.dy = clampedTop - baseTop;
  window.__AGYPLUS_MODAL_POS__ = pos;

  dialog.style.left = `${clampedLeft}px`;
  dialog.style.top = `${clampedTop}px`;
}

ctx.openModal = function openModal() {
  let modal = document.querySelector(`[data-agyplus-ext="${MODAL_ATTR}"]`);
  if (modal) {
    ctx.refreshModalControls();
    syncFloatingDialogPosition(modal.querySelector('[role="dialog"]'));
    return;
  }

  // Non-dimming pass-through container so users can freely observe and scroll the main UI behind AGY+
  modal = document.createElement('div');
  modal.setAttribute('data-agyplus-ext', MODAL_ATTR);
  modal.setAttribute('translate', 'no');
  modal.className = 'fixed inset-0 pointer-events-none';
  modal.style.webkitAppRegion = 'no-drag';
  modal.style.zIndex = '5050';
  modal.style.background = 'transparent';

  const dialog = document.createElement('div');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-label', 'AGY+ Settings');
  dialog.setAttribute('data-browser-occluder', 'true');
  dialog.className =
    'agy-dialog bg-background text-foreground overflow-hidden flex flex-col fixed outline-none rounded-2xl border border-border agyplus-animate-modal-scale-in opacity-100 pointer-events-auto';
  dialog.style.boxShadow =
    '0 22px 54px -10px rgba(0, 0, 0, 0.58), 0 8px 20px -6px rgba(0, 0, 0, 0.34), 0 0 0 1px rgba(148, 163, 184, 0.14)';

  const dragBar = document.createElement('div');
  dragBar.setAttribute('data-agyplus-role', 'drag-bar');
  dragBar.style.cssText =
    'position:absolute;top:0;left:0;right:44px;height:14px;z-index:25;';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', t('关闭', 'Close'));
  closeBtn.className =
    'agy-button agy-button-icon-lg inline-flex items-center font-medium transition-colors select-none outline-none cursor-pointer justify-center disabled:opacity-50 bg-transparent text-muted-foreground hover:text-foreground hover:bg-secondary focus-visible:text-foreground focus-visible:bg-secondary h-7 w-7 shrink-0 flex items-center justify-center rounded-lg absolute z-30 no-focus-ring top-3.5 right-3.5';
  closeBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 -960 960 960" fill="currentColor"><path d="M480-437.85L277.08-234.92q-8.31,8.31-20.88,8.5t-21.27-8.5T226.23-256t8.69-21.08L437.85-480L234.92-682.92q-8.31-8.31-8.5-20.88t8.5-21.27T256-733.77t21.08,8.69L480-522.15L682.92-725.08q8.31,8.31 20.88-8.5t21.27,8.5T733.77-704t-8.69,21.08L522.15-480L725.08-277.08q8.31,8.31 8.5,20.88t-8.5,21.27T704-226.23t-21.08-8.69L480-437.85Z"></path></svg>`;
  closeBtn.addEventListener('click', () => ctx.closeModal());

  const splitWrap = document.createElement('div');
  splitWrap.className = 'flex-1 overflow-hidden min-h-0 flex w-full h-full relative';

  // Fixed-width navigation sidebar (never shifts with label length)
  const colorful = isAccentColorActive();
  const sidebar = document.createElement('div');
  sidebar.setAttribute('data-agyplus-role', 'modal-sidebar');
  sidebar.className = 'h-full shrink-0 flex flex-col bg-sidebar select-none overflow-hidden';
  sidebar.style.width = `${COMPACT_SIDEBAR_W}px`;
  sidebar.style.minWidth = `${COMPACT_SIDEBAR_W}px`;
  sidebar.style.maxWidth = `${COMPACT_SIDEBAR_W}px`;
  sidebar.style.flex = `0 0 ${COMPACT_SIDEBAR_W}px`;
  sidebar.innerHTML = `<div class="flex-1 flex flex-col gap-1.5 py-3 overflow-y-auto"><div class="px-4 py-1 flex items-center gap-2"><span data-agyplus-role="modal-brand-logo" class="shrink-0 inline-flex items-center">${getAgyPlusLogoSvg(
    18,
    !colorful
  )}</span><h1 data-agyplus-role="modal-brand-title" class="m-0 text-sm font-semibold select-none">AGY+</h1></div><div data-agyplus-role="nav-items" class="flex flex-col gap-0.5"></div></div>`;
  const modalBrandTitle = sidebar.querySelector('[data-agyplus-role="modal-brand-title"]');
  applyBrandTitleStyle(modalBrandTitle, colorful);

  const sash = document.createElement('div');
  sash.className = 'bg-border flex-shrink-0 relative z-30 h-full';
  sash.style.width = '1px';
  sash.style.flex = '0 0 1px';

  const rightPane = document.createElement('div');
  rightPane.setAttribute('data-agyplus-role', 'modal-right-pane');
  rightPane.className = 'relative h-full min-h-0 min-w-0 flex-1 flex flex-col';
  rightPane.style.minWidth = '0';
  rightPane.style.flex = '1 1 0%';

  const scrollWrap = document.createElement('div');
  scrollWrap.setAttribute('data-agyplus-role', 'body');
  scrollWrap.className = 'w-full bg-transparent h-full overflow-y-auto';
  scrollWrap.addEventListener('scroll', hideFloatingTooltip, { passive: true });

  rightPane.appendChild(scrollWrap);
  splitWrap.appendChild(sidebar);
  splitWrap.appendChild(sash);
  splitWrap.appendChild(rightPane);

  dialog.appendChild(dragBar);
  dialog.appendChild(closeBtn);
  dialog.appendChild(splitWrap);
  modal.appendChild(dialog);

  // Dragging support via top drag bar, sidebar background/header, or right page title header
  let dragSession = null;
  const canStartDrag = (target) => {
    if (!target || typeof target.closest !== 'function') return false;
    if (
      target.closest(
        'button, input, a, select, textarea, [role="button"], [role="switch"], [role="group"]'
      )
    ) {
      return false;
    }
    return Boolean(
      target.closest(
        '[data-agyplus-role="drag-bar"], [data-agyplus-role="modal-sidebar"], [data-agyplus-role="page-header"]'
      )
    );
  };

  dialog.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !canStartDrag(e.target)) return;
    e.preventDefault();
    const pos = window.__AGYPLUS_MODAL_POS__ || { dx: 0, dy: 0 };
    dragSession = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origDx: Number(pos.dx) || 0,
      origDy: Number(pos.dy) || 0
    };
    dialog.setAttribute('data-agyplus-dragging', 'true');
    try {
      dialog.setPointerCapture(e.pointerId);
    } catch {}
  });

  dialog.addEventListener('pointermove', (e) => {
    if (!dragSession || e.pointerId !== dragSession.pointerId) return;
    window.__AGYPLUS_MODAL_POS__ = {
      dx: dragSession.origDx + (e.clientX - dragSession.startX),
      dy: dragSession.origDy + (e.clientY - dragSession.startY)
    };
    syncFloatingDialogPosition(dialog);
  });

  const endDrag = (e) => {
    if (!dragSession || (e && e.pointerId !== undefined && e.pointerId !== dragSession.pointerId)) {
      return;
    }
    const pid = dragSession.pointerId;
    dragSession = null;
    dialog.removeAttribute('data-agyplus-dragging');
    try {
      dialog.releasePointerCapture(pid);
    } catch {}
  };
  dialog.addEventListener('pointerup', endDrag);
  dialog.addEventListener('pointercancel', endDrag);

  dialog.addEventListener('dblclick', (e) => {
    if (!canStartDrag(e.target)) return;
    window.__AGYPLUS_MODAL_POS__ = { dx: 0, dy: 0 };
    syncFloatingDialogPosition(dialog);
  });

  // Isolate AGY+ modal from root rem scaling so dragging UI font size never shifts the slider under the cursor
  const animStyle = document.createElement('style');
  animStyle.textContent = `
    @keyframes agyplus-modal-scale-in {
      from { opacity: 0; transform: scale(0.96); }
      to { opacity: 1; transform: scale(1); }
    }
    .agyplus-animate-modal-scale-in { animation: agyplus-modal-scale-in 180ms cubic-bezier(0.16, 1, 0.3, 1) forwards; }
    [data-agyplus-ext="settings-modal"] {
      font-size: 14px !important;
      --agyplus-accent: var(--primary, #3186ff);
      --agyplus-success: color-mix(in srgb, #10b981 84%, var(--foreground));
      --agyplus-warning: color-mix(in srgb, #f59e0b 84%, var(--foreground));
      --agyplus-danger: color-mix(in srgb, #ef4444 88%, var(--foreground));
    }
    [data-agyplus-ext="settings-modal"] [role="dialog"][data-agyplus-dragging="true"],
    [data-agyplus-ext="settings-modal"] [role="dialog"][data-agyplus-dragging="true"] * {
      cursor: default !important;
      user-select: none !important;
    }
    [data-agyplus-ext="settings-modal"] [data-agyplus-role="modal-sidebar"] {
      width: ${COMPACT_SIDEBAR_W}px !important;
      min-width: ${COMPACT_SIDEBAR_W}px !important;
      max-width: ${COMPACT_SIDEBAR_W}px !important;
      flex: 0 0 ${COMPACT_SIDEBAR_W}px !important;
      overflow: hidden !important;
    }
    [data-agyplus-ext="settings-modal"] [data-agyplus-role="modal-right-pane"] {
      flex: 1 1 0% !important;
      min-width: 0 !important;
    }
    [data-agyplus-ext="settings-modal"] .rounded-2xl { border-radius: 16px !important; }
    [data-agyplus-ext="settings-modal"] .rounded-xl { border-radius: 12px !important; }
    [data-agyplus-ext="settings-modal"] .rounded-lg { border-radius: 8px !important; }
    [data-agyplus-ext="settings-modal"] .rounded-md { border-radius: 6px !important; }
    [data-agyplus-ext="settings-modal"] .p-5 { padding: 20px !important; }
    [data-agyplus-ext="settings-modal"] .py-3 { padding-top: 12px !important; padding-bottom: 12px !important; }
    [data-agyplus-ext="settings-modal"] .px-4 { padding-left: 16px !important; padding-right: 16px !important; }
    [data-agyplus-ext="settings-modal"] .px-3 { padding-left: 12px !important; padding-right: 12px !important; }
    [data-agyplus-ext="settings-modal"] .px-2\\.5 { padding-left: 10px !important; padding-right: 10px !important; }
    [data-agyplus-ext="settings-modal"] .px-2 { padding-left: 8px !important; padding-right: 8px !important; }
    [data-agyplus-ext="settings-modal"] .py-2\\.5 { padding-top: 9px !important; padding-bottom: 9px !important; }
    [data-agyplus-ext="settings-modal"] .py-1\\.5 { padding-top: 6px !important; padding-bottom: 6px !important; }
    [data-agyplus-ext="settings-modal"] .py-1 { padding-top: 4px !important; padding-bottom: 4px !important; }
    [data-agyplus-ext="settings-modal"] .p-0\\.5 { padding: 2px !important; }
    [data-agyplus-ext="settings-modal"] .mx-2 { margin-left: 8px !important; margin-right: 8px !important; }
    [data-agyplus-ext="settings-modal"] .gap-4 { gap: 16px !important; }
    [data-agyplus-ext="settings-modal"] .gap-3\\.5 { gap: 14px !important; }
    [data-agyplus-ext="settings-modal"] .gap-2\\.5 { gap: 10px !important; }
    [data-agyplus-ext="settings-modal"] .gap-2 { gap: 8px !important; }
    [data-agyplus-ext="settings-modal"] .gap-1\\.5 { gap: 6px !important; }
    [data-agyplus-ext="settings-modal"] .gap-1 { gap: 4px !important; }
    [data-agyplus-ext="settings-modal"] .gap-0\\.5 { gap: 2px !important; }
    [data-agyplus-ext="settings-modal"] .space-y-6 > :not([hidden]) ~ :not([hidden]) { margin-top: 18px !important; }
    [data-agyplus-ext="settings-modal"] .space-y-2 > :not([hidden]) ~ :not([hidden]) { margin-top: 7px !important; }
    [data-agyplus-ext="settings-modal"] .h-8 { height: 32px !important; }
    [data-agyplus-ext="settings-modal"] .h-7 { height: 28px !important; }
    [data-agyplus-ext="settings-modal"] .w-7 { width: 28px !important; }
    [data-agyplus-ext="settings-modal"] .h-6 { height: 24px !important; }
    [data-agyplus-ext="settings-modal"] .w-11 { width: 44px !important; }
    [data-agyplus-ext="settings-modal"] .h-5 { height: 20px !important; }
    [data-agyplus-ext="settings-modal"] .h-4 { height: 16px !important; }
    [data-agyplus-ext="settings-modal"] .w-4 { width: 16px !important; }
    [data-agyplus-ext="settings-modal"] .top-3\\.5 { top: 14px !important; }
    [data-agyplus-ext="settings-modal"] .right-3\\.5 { right: 14px !important; }
    [data-agyplus-ext="settings-modal"] .text-xl { font-size: 18px !important; line-height: 26px !important; }
    [data-agyplus-ext="settings-modal"] .text-sm { font-size: 14px !important; line-height: 20px !important; }
    [data-agyplus-ext="settings-modal"] .text-xs { font-size: 12px !important; line-height: 16px !important; }
    [data-agyplus-ext="settings-modal"] .text-\\[10px\\] { font-size: 10px !important; line-height: 14px !important; }
    .agyplus-range-slider {
      -webkit-appearance: none;
      appearance: none;
      height: 6px;
      border-radius: 9999px;
      margin: 0;
    }
    .agyplus-range-slider::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: 14px;
      height: 14px;
      border-radius: 9999px;
      background: var(--primary, #2f71e3);
      border: 2px solid #ffffff;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
      cursor: pointer;
      transition: transform 120ms ease;
    }
    .agyplus-range-slider::-webkit-slider-thumb:hover {
      transform: scale(1.12);
    }
  `;
  modal.appendChild(animStyle);

  document.body.appendChild(modal);
  syncFloatingDialogPosition(dialog);

  if (window.__AGYPLUS_MODAL_RESIZE__) {
    window.removeEventListener('resize', window.__AGYPLUS_MODAL_RESIZE__);
  }
  window.__AGYPLUS_MODAL_RESIZE__ = () => {
    hideFloatingTooltip();
    syncFloatingDialogPosition(dialog);
  };
  window.addEventListener('resize', window.__AGYPLUS_MODAL_RESIZE__);

  if (window.__AGYPLUS_MODAL_KEYDOWN__) {
    window.removeEventListener('keydown', window.__AGYPLUS_MODAL_KEYDOWN__, true);
  }
  window.__AGYPLUS_MODAL_KEYDOWN__ = (e) => {
    if (e.key !== 'Escape') return;
    const openModalEl = document.querySelector(`[data-agyplus-ext="${MODAL_ATTR}"]`);
    if (!openModalEl) return;
    e.preventDefault();
    e.stopPropagation();
    ctx.closeModal();
  };
  window.addEventListener('keydown', window.__AGYPLUS_MODAL_KEYDOWN__, true);

  ctx.refreshModalControls();
};

ctx.closeModal = function closeModal() {
  hideFloatingTooltip();
  if (typeof ctx.closeAccountPopover === 'function') {
    ctx.closeAccountPopover();
  }
  if (window.__AGYPLUS_MODAL_RESIZE__) {
    window.removeEventListener('resize', window.__AGYPLUS_MODAL_RESIZE__);
    delete window.__AGYPLUS_MODAL_RESIZE__;
  }
  if (window.__AGYPLUS_MODAL_KEYDOWN__) {
    window.removeEventListener('keydown', window.__AGYPLUS_MODAL_KEYDOWN__, true);
    delete window.__AGYPLUS_MODAL_KEYDOWN__;
  }
  const modal = document.querySelector(`[data-agyplus-ext="${MODAL_ATTR}"]`);
  if (modal) modal.remove();
};

ctx.toggleModal = function toggleModal() {
  const modal = document.querySelector(`[data-agyplus-ext="${MODAL_ATTR}"]`);
  if (modal) {
    ctx.closeModal();
  } else {
    ctx.openModal();
  }
};

ctx.openSettingsTab = function openSettingsTab(tabId, opts = {}) {
  const nextTab = normalizeTabId(tabId);
  if (typeof ctx.closeAccountPopover === 'function') {
    ctx.closeAccountPopover();
  }
  activeTab = nextTab;
  window.__AGYPLUS_ACTIVE_TAB__ = nextTab;
  ctx.openModal();
  const scrollToRole = opts && opts.scrollToRole ? String(opts.scrollToRole) : '';
  if (scrollToRole && typeof document !== 'undefined' && typeof document.querySelector === 'function') {
    setTimeout(() => {
      const target = document.querySelector(`[data-agyplus-role="${scrollToRole}"]`);
      if (target && typeof target.scrollIntoView === 'function') {
        try {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } catch {}
      }
    }, 60);
  }
};

ctx.openAccountsCenter = function openAccountsCenter(opts = {}) {
  if (typeof ctx.closeAccountPopover === 'function') {
    ctx.closeAccountPopover();
  }
  if (opts && opts.openAddDrawer) {
    window.__AGYPLUS_ACCOUNT_ADD_OPEN__ = true;
  }
  activeTab = 'accounts';
  window.__AGYPLUS_ACTIVE_TAB__ = 'accounts';
  ctx.openModal();
};

window.__AGYPLUS_OPEN_MODAL__ = ctx.openModal;
window.__AGYPLUS_CLOSE_MODAL__ = ctx.closeModal;
window.__AGYPLUS_TOGGLE_MODAL__ = ctx.toggleModal;

const existingDialog = document.querySelector(`[data-agyplus-ext="${MODAL_ATTR}"] [role="dialog"]`);
if (existingDialog) {
  syncFloatingDialogPosition(existingDialog);
}
