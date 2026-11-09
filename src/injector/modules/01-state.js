const STORAGE_KEY = 'agyplus_settings_v1';
const LEGACY_STORAGE_KEY = 'agyplus_appearance_settings';
const STYLE_NODE_ID = 'agyplus-theme-patch';
const SVG_DEFS_ID = 'agyplus-svg-defs';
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

for (const staleId of [LEGACY_ROW_ID, STYLE_NODE_ID, SVG_DEFS_ID]) {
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
    colorfulMode: true,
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
  merged.colorfulMode = merged.colorfulMode !== false;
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
ctx.SVG_DEFS_ID = SVG_DEFS_ID;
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
  if (s.colorfulMode !== false) {
    rules.push(
      `@keyframes agyplus-spin-rainbow {`,
      `  0%   { color: #3186ff; }`,
      `  25%  { color: #8b5cf6; }`,
      `  50%  { color: #fc413d; }`,
      `  75%  { color: #fbbc04; }`,
      `  100% { color: #00b95c; }`,
      `}`,
      `html[data-agyplus-colorful="true"] body::before {`,
      `  content: "";`,
      `  position: fixed;`,
      `  top: 0; left: 0; right: 0; height: 2px;`,
      `  background: linear-gradient(90deg, #3186ff 0%, #8b5cf6 30%, #fc413d 62%, #fbbc04 82%, #00b95c 100%);`,
      `  z-index: 9999;`,
      `  pointer-events: none;`,
      `  opacity: 0.92;`,
      `}`,
      `html[data-agyplus-colorful="true"] [data-testid="app-icon-new-conversation-button"] svg path,`,
      `html[data-agyplus-colorful="true"] svg.home-greeting-mark path,`,
      `html[data-agyplus-colorful="true"] svg.floating-icon path,`,
      `html[data-agyplus-colorful="true"] svg[viewBox="0 0 180 180"] > path {`,
      `  fill: url(#agyplus-ag-brand-grad) !important;`,
      `}`,
      `html[data-agyplus-colorful="true"] [data-testid="app-icon-new-conversation-button"] svg,`,
      `html[data-agyplus-colorful="true"] svg.home-greeting-mark {`,
      `  filter: drop-shadow(0 1px 6px rgba(49, 134, 255, 0.35));`,
      `  transition: transform 180ms ease, filter 180ms ease;`,
      `}`,
      `html[data-agyplus-colorful="true"] [data-testid="app-icon-new-conversation-button"]:hover svg {`,
      `  transform: scale(1.08);`,
      `  filter: drop-shadow(0 2px 10px rgba(252, 65, 61, 0.45));`,
      `}`,
      `html[data-agyplus-colorful="true"] [data-testid="status-loading-spinner"] {`,
      `  opacity: 1 !important;`,
      `}`,
      `html[data-agyplus-colorful="true"] [data-testid="status-loading-spinner"] > span[data-agent-state-dot]:nth-child(1) {`,
      `  background-color: #3186ff !important;`,
      `  box-shadow: 0 0 6px rgba(49, 134, 255, 0.8) !important;`,
      `}`,
      `html[data-agyplus-colorful="true"] [data-testid="status-loading-spinner"] > span[data-agent-state-dot]:nth-child(2) {`,
      `  background-color: #fc413d !important;`,
      `  box-shadow: 0 0 6px rgba(252, 65, 61, 0.8) !important;`,
      `}`,
      `html[data-agyplus-colorful="true"] [data-testid="status-loading-spinner"] > span[data-agent-state-dot]:nth-child(3) {`,
      `  background-color: #00b95c !important;`,
      `  box-shadow: 0 0 6px rgba(0, 185, 92, 0.8) !important;`,
      `}`,
      `html[data-agyplus-colorful="true"] [data-testid="status-loading-spinner"] > span[data-agent-state-dot]:nth-child(4) {`,
      `  background-color: #fbbc04 !important;`,
      `  box-shadow: 0 0 6px rgba(251, 188, 4, 0.8) !important;`,
      `}`,
      `html[data-agyplus-colorful="true"] [data-testid="status-task-running"] {`,
      `  opacity: 1 !important;`,
      `  filter: drop-shadow(0 0 5px rgba(56, 189, 248, 0.5));`,
      `}`,
      `html[data-agyplus-colorful="true"] [data-testid="status-task-running"] > path:first-child {`,
      `  stroke: #38bdf8 !important;`,
      `}`,
      `html[data-agyplus-colorful="true"] [data-testid="status-task-running"] > path:last-child {`,
      `  stroke: #34d399 !important;`,
      `}`,
      `html[data-agyplus-colorful="true"] .animate-spin {`,
      `  animation: spin 1s linear infinite, agyplus-spin-rainbow 2.4s ease-in-out infinite alternate !important;`,
      `}`,
      `html[data-agyplus-colorful="true"] [role="navigation"][aria-label="Sidebar"] {`,
      `  background-image: radial-gradient(circle at 18% 0%, rgba(49, 134, 255, 0.075) 0%, rgba(139, 92, 246, 0.035) 36%, transparent 72%) !important;`,
      `}`,
      `html[data-agyplus-colorful="true"] [data-testid="conversation-row-sidebar"][data-selected="true"] {`,
      `  background: linear-gradient(90deg, rgba(49, 134, 255, 0.18) 0%, rgba(139, 92, 246, 0.06) 100%) !important;`,
      `  box-shadow: inset 2.5px 0 0 #3b82f6 !important;`,
      `}`,
      `html[data-agyplus-colorful="true"] [data-testid="new-conversation-button"] svg { color: #38bdf8 !important; }`,
      `html[data-agyplus-colorful="true"] [data-testid="automations-button"] svg { color: #a78bfa !important; }`,
      `html[data-agyplus-colorful="true"] [role="navigation"][aria-label="Sidebar"] button:has(svg path[d^="M480-405.39"]) svg { color: #f472b6 !important; }`,
      `html[data-agyplus-colorful="true"] [data-testid="concierge-button"] svg { color: #34d399 !important; }`,
      `html[data-agyplus-colorful="true"] [data-testid="settings-button"] svg { color: #60a5fa !important; }`,
      `html[data-agyplus-colorful="true"] [data-testid="sidebar-add-project-button"] svg { color: #34d399 !important; }`,
      `html[data-agyplus-colorful="true"] [data-testid="project-header"][aria-expanded="true"] svg { color: #fbbf24 !important; }`,
      `html[data-agyplus-colorful="true"] [data-testid="project-header"][aria-expanded="false"] svg { color: #60a5fa !important; }`,
      `html[data-agyplus-colorful="true"] [data-testid="conversation-pin-button"] svg,`,
      `html[data-agyplus-colorful="true"] [data-testid="conversation-pinned-indicator"],`,
      `html[data-agyplus-colorful="true"] [data-testid="pinned-section-header"] svg { color: #f59e0b !important; }`,
      `html[data-agyplus-colorful="true"] [data-testid="status-unread-dot"] > div:last-child {`,
      `  background-color: #38bdf8 !important;`,
      `  box-shadow: 0 0 6px rgba(56, 189, 248, 0.85) !important;`,
      `}`,
      `html[data-agyplus-colorful="true"] [data-testid="user-input-step"] {`,
      `  border-color: rgba(59, 130, 246, 0.26) !important;`,
      `  background-image: linear-gradient(135deg, rgba(49, 134, 255, 0.085) 0%, rgba(139, 92, 246, 0.045) 100%) !important;`,
      `}`,
      `html[data-agyplus-colorful="true"] ::-webkit-scrollbar-thumb {`,
      `  background: linear-gradient(180deg, rgba(59, 130, 246, 0.38), rgba(139, 92, 246, 0.38)) !important;`,
      `}`
    );
  }

  return rules.filter(Boolean).join('\n');
};

ctx.ensureSvgDefs = function ensureSvgDefs() {
  if (document.getElementById(SVG_DEFS_ID)) return;
  const host = document.body || document.documentElement;
  if (!host) return;
  const wrap = document.createElement('div');
  wrap.innerHTML = `<svg id="${SVG_DEFS_ID}" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none" aria-hidden="true"><defs><linearGradient id="agyplus-ag-brand-grad" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#00B95C"/><stop offset="30%" stop-color="#3186FF"/><stop offset="68%" stop-color="#FBBC04"/><stop offset="100%" stop-color="#FC413D"/></linearGradient><linearGradient id="agyplus-arch-grad" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#00B95C"/><stop offset="32%" stop-color="#3186FF"/><stop offset="68%" stop-color="#8B5CF6"/><stop offset="100%" stop-color="#FC413D"/></linearGradient><linearGradient id="agyplus-plus-grad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFEE48"/><stop offset="50%" stop-color="#FBBC04"/><stop offset="100%" stop-color="#FC413D"/></linearGradient></defs></svg>`;
  const svgEl = wrap.firstElementChild;
  if (svgEl) host.appendChild(svgEl);
};

ctx.applyTypographyStyles = function applyTypographyStyles() {
  ctx.ensureSvgDefs();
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

  if (ctx.state.colorfulMode === false) {
    document.documentElement.removeAttribute('data-agyplus-colorful');
  } else {
    document.documentElement.setAttribute('data-agyplus-colorful', 'true');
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
