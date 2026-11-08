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

const wasModalOpen = Boolean(document.querySelector('[data-agyplus-ext="settings-modal"]'));
ctx.wasModalOpen = wasModalOpen;

// Clean up any legacy nodes inside official Settings or old modal instances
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
    fontSize: 15,
    minFontSize: 12,
    maxFontSize: 24,
    defaultFontSize: 14,
    codeFontSize: 13,
    minCodeFontSize: 11,
    maxCodeFontSize: 22,
    defaultCodeFontSize: 13,
    language: 'zh-CN',
    bridgePort: 47835,
    cdpPort: 9229,
    revision: bootstrap.revision || cached.revision || '0.1.0',
    ...secondary,
    ...primary,
    revision: bootstrap.revision || cached.revision || '0.1.0',
    labs: {
      ...DEFAULT_LABS,
      ...(secondary.labs || {}),
      ...(primary.labs || {})
    }
  };

  merged.fontSize = clampInt(merged.fontSize, merged.minFontSize, merged.maxFontSize, 15);
  merged.codeFontSize = clampInt(merged.codeFontSize, merged.minCodeFontSize, merged.maxCodeFontSize, 13);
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
window.__AGYPLUS_REVISION__ = ctx.state.revision || '0.1.0';

ctx.persistState = function persistState(patch = {}, notifyBridge = true) {
  if (patch.labs && typeof patch.labs === 'object') {
    ctx.state.labs = { ...ctx.state.labs, ...patch.labs };
  }
  const rest = { ...patch };
  delete rest.labs;
  Object.assign(ctx.state, rest);
  ctx.state.updatedAt = Date.now();

  ctx.state.fontSize = clampInt(
    ctx.state.fontSize,
    ctx.state.minFontSize,
    ctx.state.maxFontSize,
    15
  );
  ctx.state.codeFontSize = clampInt(
    ctx.state.codeFontSize,
    ctx.state.minCodeFontSize,
    ctx.state.maxCodeFontSize,
    13
  );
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
  const uiSize = Number(ctx.state.fontSize) || 14;
  const uiBase = Number(ctx.state.defaultFontSize) || 14;
  const scaleFactor = (uiSize / uiBase).toFixed(4);
  const codeSize = Number(ctx.state.codeFontSize) || 13;

  return `
:root {
  --agyplus-font-size: ${uiSize}px !important;
  --agyplus-font-scale: ${scaleFactor} !important;
  --agyplus-code-font-size: ${codeSize}px !important;
}
html[data-agyplus-font-scaled="true"] {
  font-size: calc(16px * ${scaleFactor}) !important;
}
html[data-agyplus-font-scaled="true"] .prose,
html[data-agyplus-font-scaled="true"] .markdown-body,
html[data-agyplus-font-scaled="true"] [class*="markdown"],
html[data-agyplus-font-scaled="true"] [class*="message-content"],
html[data-agyplus-font-scaled="true"] [class*="chat-message"],
html[data-agyplus-font-scaled="true"] main p,
html[data-agyplus-font-scaled="true"] main li,
html[data-agyplus-font-scaled="true"] main td,
html[data-agyplus-font-scaled="true"] main th,
html[data-agyplus-font-scaled="true"] main blockquote,
html[data-agyplus-font-scaled="true"] main textarea,
html[data-agyplus-font-scaled="true"] main [contenteditable="true"] {
  font-size: var(--agyplus-font-size) !important;
  line-height: 1.62 !important;
}
pre:not([data-agyplus-ext] *),
code:not([data-agyplus-ext] *),
pre code:not([data-agyplus-ext] *),
.code-block,
.code-line,
.line-content,
.monaco-editor .view-lines,
.xterm,
.xterm-rows,
.xterm-screen {
  font-size: var(--agyplus-code-font-size) !important;
  line-height: 1.5 !important;
}
`.trim();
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

ctx.setFontSize = function setFontSize(nextSize, notifyBridge = true) {
  const bounded = clampInt(nextSize, ctx.state.minFontSize, ctx.state.maxFontSize, 15);
  ctx.persistState({ fontSize: bounded }, notifyBridge);
  ctx.applyTypographyStyles();
  if (typeof ctx.refreshModalControls === 'function') {
    ctx.refreshModalControls();
  }
};

ctx.setCodeFontSize = function setCodeFontSize(nextSize, notifyBridge = true) {
  const bounded = clampInt(nextSize, ctx.state.minCodeFontSize, ctx.state.maxCodeFontSize, 13);
  ctx.persistState({ codeFontSize: bounded }, notifyBridge);
  ctx.applyTypographyStyles();
  if (typeof ctx.refreshModalControls === 'function') {
    ctx.refreshModalControls();
  }
};

window.__AGYPLUS_SET_FONT_SIZE__ = ctx.setFontSize;
window.__AGYPLUS_SET_CODE_FONT_SIZE__ = ctx.setCodeFontSize;
