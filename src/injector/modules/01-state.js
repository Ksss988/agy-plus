const STORAGE_KEY = 'agyplus_settings_v1';
const LEGACY_STORAGE_KEY = 'agyplus_appearance_settings';
const STYLE_NODE_ID = 'agyplus-theme-patch';
const LEGACY_ROW_ID = 'agyplus-font-size-setting-row';

const DEFAULT_LABS = {
  contextUsage: true,
  conversationForking: true,
  selectionQuoting: true,
  chapterNavigator: true,
  splitView: true,
  bottomTerminal: true,
  keybindingCustomization: true,
  workspaceTools: true,
  thoughtSteering: false,
  developerTools: false
};

const bootstrap = window.__AGYPLUS_BOOTSTRAP__ || {};

if (document.documentElement) {
  document.documentElement.setAttribute('translate', 'no');
}

if (window.__AGYPLUS_OBSERVER__) {
  try {
    window.__AGYPLUS_OBSERVER__.disconnect();
  } catch {}
  delete window.__AGYPLUS_OBSERVER__;
}

if (window.__AGYPLUS_KEYDOWN__) {
  window.removeEventListener('keydown', window.__AGYPLUS_KEYDOWN__, true);
  delete window.__AGYPLUS_KEYDOWN__;
}

if (window.__AGYPLUS_PASTE__) {
  document.removeEventListener('paste', window.__AGYPLUS_PASTE__, true);
  delete window.__AGYPLUS_PASTE__;
}

const wasModalOpen = Boolean(document.querySelector('[data-agyplus-ext="settings-modal"]'));
ctx.wasModalOpen = wasModalOpen;

for (const staleId of [LEGACY_ROW_ID, STYLE_NODE_ID]) {
  const el = document.getElementById(staleId);
  if (el) el.remove();
}
document.querySelectorAll('.agyplus-setting-row, [data-agyplus-ext]').forEach((el) => el.remove());

function clampInt(val, min, max, fallback) {
  const num = Number(val);
  if (Number.isNaN(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function hydrateState() {
  let cached = {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) cached = JSON.parse(raw);
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {}

  const cachedNewer = (Number(cached.updatedAt) || 0) > (Number(bootstrap.updatedAt) || 0);
  const primary = cachedNewer ? cached : bootstrap;
  const secondary = cachedNewer ? bootstrap : cached;

  const merged = {
    fontSize: 14,
    minFontSize: 12,
    maxFontSize: 24,
    defaultFontSize: 14,
    codeFontSize: 13,
    minCodeFontSize: 11,
    maxCodeFontSize: 22,
    defaultCodeFontSize: 13,
    customChatWidthEnabled: false,
    customChatWidthPx: 960,
    sidebarProjectMaxConvos: 6,
    compactMode: false,
    codeBlockWordWrap: false,
    collapseLongCodeBlocks: false,
    pastePlainTextFix: false,
    thinScrollbars: true,
    language: 'zh-CN',
    bridgePort: 47835,
    cdpPort: 9229,
    revision: bootstrap.revision || cached.revision || '0.2.0',
    ...secondary,
    ...primary,
    revision: bootstrap.revision || cached.revision || '0.2.0',
    labs: {
      ...DEFAULT_LABS,
      ...(secondary.labs || {}),
      ...(primary.labs || {})
    }
  };

  delete merged.uiScale;
  delete merged.chatLineHeight;
  delete merged.codeFontFamily;

  merged.fontSize = clampInt(merged.fontSize, merged.minFontSize, merged.maxFontSize, 14);
  merged.codeFontSize = clampInt(merged.codeFontSize, merged.minCodeFontSize, merged.maxCodeFontSize, 13);
  merged.customChatWidthPx = clampInt(merged.customChatWidthPx, 680, 1600, 960);
  merged.sidebarProjectMaxConvos = clampInt(merged.sidebarProjectMaxConvos, 1, 20, 6);
  merged.customChatWidthEnabled = Boolean(merged.customChatWidthEnabled);
  merged.compactMode = Boolean(merged.compactMode);
  merged.codeBlockWordWrap = Boolean(merged.codeBlockWordWrap);
  merged.collapseLongCodeBlocks = Boolean(merged.collapseLongCodeBlocks);
  merged.pastePlainTextFix = Boolean(merged.pastePlainTextFix);
  merged.thinScrollbars = merged.thinScrollbars !== false;
  merged.language = merged.language === 'en-US' ? 'en-US' : 'zh-CN';
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch {}
  return merged;
}

ctx.STYLE_NODE_ID = STYLE_NODE_ID;
ctx.DEFAULT_LABS = DEFAULT_LABS;
ctx.clampInt = clampInt;
ctx.state = hydrateState();
window.__AGYPLUS_REVISION__ = ctx.state.revision || '0.2.0';

ctx.persistState = function persistState(patch = {}, notifyBridge = true) {
  if (patch.labs && typeof patch.labs === 'object') {
    ctx.state.labs = { ...ctx.state.labs, ...patch.labs };
  }
  const rest = { ...patch };
  delete rest.labs;
  Object.assign(ctx.state, rest);
  ctx.state.updatedAt = Date.now();

  ctx.state.fontSize = clampInt(ctx.state.fontSize, ctx.state.minFontSize, ctx.state.maxFontSize, 14);
  ctx.state.codeFontSize = clampInt(ctx.state.codeFontSize, ctx.state.minCodeFontSize, ctx.state.maxCodeFontSize, 13);
  ctx.state.customChatWidthPx = clampInt(ctx.state.customChatWidthPx, 680, 1600, 960);
  ctx.state.sidebarProjectMaxConvos = clampInt(ctx.state.sidebarProjectMaxConvos, 1, 20, 6);
  ctx.state.language = ctx.state.language === 'en-US' ? 'en-US' : 'zh-CN';

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ctx.state));
  } catch {}

  const port = ctx.state.bridgePort;
  if (notifyBridge && port) {
    fetch(`http://127.0.0.1:${port}/api/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch)
    }).catch(() => {});
  }
};

ctx.compileTypographyStyles = function compileTypographyStyles() {
  const s = ctx.state;
  const uiSize = Number(s.fontSize) || 14;
  const uiBase = Number(s.defaultFontSize) || 14;
  const scaleFactor = (uiSize / uiBase).toFixed(4);
  const codeSize = Number(s.codeFontSize) || 13;

  const rules = [
    `:root {`,
    `  --agyplus-font-size: ${uiSize}px !important;`,
    `  --agyplus-font-scale: ${scaleFactor} !important;`,
    `  --agyplus-code-font-size: ${codeSize}px !important;`,
    `}`,
    `html[data-agyplus-font-scaled="true"] { font-size: calc(16px * ${scaleFactor}) !important; }`,
    `.prose, .markdown-body, [data-testid="planner-response-text"], [data-testid="user-input-step"], main p, main li, main td, main th, main blockquote, main textarea, main [contenteditable="true"] {`,
    `  font-size: var(--agyplus-font-size) !important;`,
    `  line-height: 1.62 !important;`,
    `}`,
    `pre:not([data-agyplus-ext] *), code:not([data-agyplus-ext] *), pre code:not([data-agyplus-ext] *), .code-block, .code-line, .line-content, .monaco-editor .view-lines, .xterm, .xterm-rows, .xterm-screen {`,
    `  font-size: var(--agyplus-code-font-size) !important;`,
    `  line-height: 1.5 !important;`,
    `}`
  ];

  if (s.customChatWidthEnabled) {
    const w = clampInt(s.customChatWidthPx, 680, 1600, 960);
    rules.push(
      `main .max-w-3xl, main .max-w-4xl, main .max-w-2xl, [data-testid="conversation-view"] .mx-auto { max-width: ${w}px !important; }`
    );
  }
  if (s.compactMode) {
    rules.push(
      `[data-testid="user-input-step"], [data-testid="planner-response-text"] { margin-top: 2px !important; margin-bottom: 2px !important; }`,
      `main .gap-6 { gap: 0.75rem !important; }`,
      `main .py-4 { padding-top: 0.5rem !important; padding-bottom: 0.5rem !important; }`
    );
  }
  if (s.codeBlockWordWrap) {
    rules.push(
      `pre:not([data-agyplus-ext] *), pre code:not([data-agyplus-ext] *) { white-space: pre-wrap !important; word-break: break-word !important; overflow-x: hidden !important; }`
    );
  }
  if (s.collapseLongCodeBlocks) {
    rules.push(
      `[data-testid="planner-response-text"] pre, .prose pre { max-height: 360px !important; overflow-y: auto !important; }`
    );
  }
  if (s.thinScrollbars !== false) {
    rules.push(
      `::-webkit-scrollbar { width: 5px; height: 5px; }`,
      `::-webkit-scrollbar-thumb { border-radius: 9999px; background: rgba(148, 163, 184, 0.25); }`,
      `::-webkit-scrollbar-thumb:hover { background: rgba(148, 163, 184, 0.45); }`
    );
  }

  return rules.filter(Boolean).join('\n');
};

ctx.applyTypographyStyles = function applyTypographyStyles() {
  let styleTag = document.getElementById(STYLE_NODE_ID);
  if (!styleTag) {
    styleTag = document.createElement('style');
    styleTag.id = STYLE_NODE_ID;
    (document.head || document.documentElement).appendChild(styleTag);
  }
  styleTag.textContent = ctx.compileTypographyStyles();

  if (ctx.state.fontSize === (ctx.state.defaultFontSize || 14)) {
    document.documentElement.removeAttribute('data-agyplus-font-scaled');
  } else {
    document.documentElement.setAttribute('data-agyplus-font-scaled', 'true');
  }
};

ctx.installSidebarConvoLimitHook = function installSidebarConvoLimitHook() {
  let fnName = window.__AGYPLUS_FLAT_ITEMS_FN_NAME__;
  let origFn = window.__AGYPLUS_ORIG_FLAT_ITEMS_FN__;

  if (!origFn || !fnName) {
    if (
      typeof window.FQb === 'function' &&
      Function.prototype.toString.call(window.FQb).includes('show-more-')
    ) {
      fnName = 'FQb';
      origFn = window.FQb;
    } else {
      for (const k of Object.getOwnPropertyNames(window)) {
        try {
          const v = window[k];
          if (typeof v === 'function' && v.length === 1 && !v.__agyplusWrapped) {
            const s = Function.prototype.toString.call(v);
            if (s.includes('show-more-') && s.includes('See all (')) {
              fnName = k;
              origFn = v;
              break;
            }
          }
        } catch {}
      }
    }
    if (fnName && origFn) {
      window.__AGYPLUS_FLAT_ITEMS_FN_NAME__ = fnName;
      window.__AGYPLUS_ORIG_FLAT_ITEMS_FN__ = origFn;
    }
  }

  if (!fnName || typeof origFn !== 'function') return false;

  const wrapped = function agyplusSidebarFlatItemsWrapper(a) {
    const r = origFn.call(this, a);
    const limit = clampInt(ctx.state && ctx.state.sidebarProjectMaxConvos, 1, 20, 6);
    if (
      limit === 6 ||
      !a ||
      a.variant === 'history' ||
      a.groupBy === 'none' ||
      !Array.isArray(a.groups) ||
      !Array.isArray(r)
    ) {
      return r;
    }
    const groupMap = new Map();
    for (const g of a.groups) {
      if (g && g.id && g.id !== 'standalone' && Array.isArray(g.items) && g.items.length > 0) {
        groupMap.set(g.id, g);
      }
    }
    if (groupMap.size === 0) return r;

    const out = [];
    const handled = new Set();
    const m = a.onlyShowFirstFewConvos || {};
    const isIndented = a.groupBy !== 'none';

    for (let i = 0; i < r.length; i++) {
      const item = r[i];
      const gid = item && (item.type === 'row' || item.type === 'show-more') ? item.groupId : null;
      if (gid && groupMap.has(gid)) {
        if (handled.has(gid)) continue;
        handled.add(gid);
        const z = groupMap.get(gid);
        const isPaginated = m[z.id] ?? true;
        const hasMore = z.items.length > limit;
        const visible = isPaginated ? z.items.slice(0, limit) : z.items;
        for (const G of visible) {
          out.push({
            type: 'row',
            id: G.cascadeId,
            cascadeId: G.cascadeId,
            isIndented,
            groupId: z.id
          });
        }
        if (hasMore) {
          out.push({
            type: 'show-more',
            id: 'show-more-' + z.id,
            label: isPaginated ? 'See all (' + z.items.length + ')' : 'See less',
            groupId: z.id,
            isIndented
          });
        }
      } else {
        out.push(item);
      }
    }
    return out;
  };
  wrapped.__agyplusWrapped = true;
  window[fnName] = wrapped;
  return true;
};

ctx.refreshSidebarConvoList = function refreshSidebarConvoList() {
  const roots = document.querySelectorAll(
    '[data-testid^="conversation-list-"], [role="navigation"][aria-label="Sidebar"]'
  );
  const visitedFibers = new Set();
  roots.forEach((el) => {
    const fk = Object.keys(el).find(
      (k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')
    );
    let f = fk ? el[fk] : null;
    while (f) {
      if (!visitedFibers.has(f)) {
        visitedFibers.add(f);
        if (typeof f.type === 'function') {
          for (const target of [f, f.alternate]) {
            if (!target) continue;
            let h = target.memoizedState;
            while (h) {
              const ms = h.memoizedState;
              if (
                Array.isArray(ms) &&
                ms.length === 2 &&
                Array.isArray(ms[1]) &&
                Array.isArray(ms[0]) &&
                ms[0].length > 0 &&
                ms[0][0] &&
                typeof ms[0][0] === 'object' &&
                'type' in ms[0][0]
              ) {
                ms[1] = null;
              }
              h = h.next;
            }
          }
          let h = f.memoizedState;
          while (h) {
            const ms = h.memoizedState;
            if (
              ms &&
              typeof ms === 'object' &&
              !Array.isArray(ms) &&
              'onlyShowFirstFewConvos' in ms &&
              h.queue &&
              typeof h.queue.dispatch === 'function'
            ) {
              try {
                h.queue.dispatch((prev) => ({
                  ...prev,
                  onlyShowFirstFewConvos: { ...(prev?.onlyShowFirstFewConvos || {}) }
                }));
              } catch {}
            }
            h = h.next;
          }
        }
      }
      f = f.return;
    }
  });
};

ctx.applySidebarConvoLimit = function applySidebarConvoLimit() {
  ctx.installSidebarConvoLimitHook();
  ctx.refreshSidebarConvoList();
};

ctx.updateSetting = function updateSetting(patch, notifyBridge = true) {
  ctx.persistState(patch, notifyBridge);
  ctx.applyTypographyStyles();
  if (patch && 'sidebarProjectMaxConvos' in patch) {
    ctx.applySidebarConvoLimit();
  }
  if (typeof ctx.refreshModalControls === 'function') {
    ctx.refreshModalControls();
  }
};

ctx.setFontSize = function setFontSize(nextSize, notifyBridge = true) {
  const bounded = clampInt(nextSize, ctx.state.minFontSize, ctx.state.maxFontSize, 14);
  ctx.updateSetting({ fontSize: bounded }, notifyBridge);
};

ctx.setCodeFontSize = function setCodeFontSize(nextSize, notifyBridge = true) {
  const bounded = clampInt(nextSize, ctx.state.minCodeFontSize, ctx.state.maxCodeFontSize, 13);
  ctx.updateSetting({ codeFontSize: bounded }, notifyBridge);
};

window.__AGYPLUS_SET_FONT_SIZE__ = ctx.setFontSize;
window.__AGYPLUS_SET_CODE_FONT_SIZE__ = ctx.setCodeFontSize;
