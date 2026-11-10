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

if (window.__AGYPLUS_MODAL_RESIZE__) {
  window.removeEventListener('resize', window.__AGYPLUS_MODAL_RESIZE__);
  delete window.__AGYPLUS_MODAL_RESIZE__;
}

if (window.__AGYPLUS_OPT_ABORT__) {
  try {
    window.__AGYPLUS_OPT_ABORT__.abort();
  } catch {}
  delete window.__AGYPLUS_OPT_ABORT__;
}

if (window.__AGYPLUS_EFFICIENCY_TIMER__) {
  clearInterval(window.__AGYPLUS_EFFICIENCY_TIMER__);
  delete window.__AGYPLUS_EFFICIENCY_TIMER__;
}

if (window.__AGYPLUS_QUOTA_TIMER__) {
  clearInterval(window.__AGYPLUS_QUOTA_TIMER__);
  delete window.__AGYPLUS_QUOTA_TIMER__;
}

if (window.__AGYPLUS_TELEMETRY_TIMER__) {
  clearInterval(window.__AGYPLUS_TELEMETRY_TIMER__);
  delete window.__AGYPLUS_TELEMETRY_TIMER__;
}

if (Array.isArray(window.__AGYPLUS_OPT_CLEANUPS__)) {
  for (const fn of window.__AGYPLUS_OPT_CLEANUPS__) {
    try {
      if (typeof fn === 'function') fn();
    } catch {}
  }
  delete window.__AGYPLUS_OPT_CLEANUPS__;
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

function clampStep(val, min, max, step, fallback) {
  const num = Number(val);
  if (Number.isNaN(num)) return fallback;
  const snapped = min + Math.round((num - min) / step) * step;
  return Math.max(min, Math.min(max, snapped));
}

function normalizeColorMode(mode) {
  if (mode === 'subtle' || mode === 'vibrant' || mode === 'off') return mode;
  return 'off';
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
    maxFontSize: 20,
    defaultFontSize: 14,
    codeFontSize: 13,
    minCodeFontSize: 11,
    maxCodeFontSize: 19,
    defaultCodeFontSize: 13,
    customChatWidthEnabled: false,
    customChatWidthPx: 960,
    sidebarProjectMaxConvos: 6,
    colorMode: 'off',
    colorfulMode: false,
    compactMode: false,
    codeBlockWordWrap: false,
    collapseLongCodeBlocks: false,
    pastePlainTextFix: false,
    promptOptimizerEnabled: true,
    promptOptimizerProvider: 'native',
    promptOptimizerBaseUrl: 'https://api.openai.com/v1',
    promptOptimizerApiKey: '',
    promptOptimizerModel: 'gpt-4o-mini',
    quotaMonitorEnabled: true,
    draftQueueEnabled: true,
    taskCompleteNotify: true,
    convoQuickToolsEnabled: true,
    telemetryPillEnabled: true,
    promptSnippetsEnabled: true,
    autoAcceptSafe: false,
    autoRetryInterrupted: false,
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

  merged.minFontSize = 12;
  merged.maxFontSize = 20;
  merged.defaultFontSize = 14;
  merged.minCodeFontSize = 11;
  merged.maxCodeFontSize = 19;
  merged.defaultCodeFontSize = 13;

  merged.fontSize = clampStep(merged.fontSize, 12, 20, 2, 14);
  merged.codeFontSize = clampStep(merged.codeFontSize, 11, 19, 2, 13);
  merged.customChatWidthPx = clampStep(merged.customChatWidthPx, 680, 1600, 40, 960);
  merged.sidebarProjectMaxConvos = clampInt(merged.sidebarProjectMaxConvos, 1, 10, 6);
  merged.customChatWidthEnabled = Boolean(merged.customChatWidthEnabled);
  merged.colorMode = normalizeColorMode(primary.colorMode || secondary.colorMode);
  merged.colorfulMode = merged.colorMode !== 'off';
  merged.compactMode = Boolean(merged.compactMode);
  merged.codeBlockWordWrap = Boolean(merged.codeBlockWordWrap);
  merged.collapseLongCodeBlocks = Boolean(merged.collapseLongCodeBlocks);
  merged.pastePlainTextFix = Boolean(merged.pastePlainTextFix);
  merged.promptOptimizerEnabled = merged.promptOptimizerEnabled !== false;
  merged.promptOptimizerProvider = merged.promptOptimizerProvider === 'custom' ? 'custom' : 'native';
  merged.promptOptimizerBaseUrl = String(
    merged.promptOptimizerBaseUrl ?? 'https://api.openai.com/v1'
  ).trim();
  merged.promptOptimizerApiKey = String(merged.promptOptimizerApiKey ?? '').trim();
  merged.promptOptimizerModel = String(merged.promptOptimizerModel ?? '').trim() || 'gpt-4o-mini';
  merged.quotaMonitorEnabled = merged.quotaMonitorEnabled !== false;
  merged.draftQueueEnabled = merged.draftQueueEnabled !== false;
  merged.taskCompleteNotify = merged.taskCompleteNotify !== false;
  merged.convoQuickToolsEnabled = merged.convoQuickToolsEnabled !== false;
  merged.telemetryPillEnabled = merged.telemetryPillEnabled !== false;
  if (!merged.contextRingUnifiedV1) {
    merged.contextRingUnifiedV1 = true;
    merged.labs.contextUsage = merged.telemetryPillEnabled;
  } else if (merged.labs && typeof merged.labs.contextUsage === 'boolean') {
    merged.telemetryPillEnabled = merged.labs.contextUsage;
  }
  merged.promptSnippetsEnabled = merged.promptSnippetsEnabled !== false;
  merged.autoAcceptSafe = Boolean(merged.autoAcceptSafe);
  merged.autoRetryInterrupted = Boolean(merged.autoRetryInterrupted);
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
ctx.clampStep = clampStep;
ctx.state = hydrateState();
window.__AGYPLUS_REVISION__ = ctx.state.revision || '0.2.0';

ctx.persistState = function persistState(patch = {}, notifyBridge = true) {
  if (patch.labs && typeof patch.labs === 'object') {
    ctx.state.labs = { ...ctx.state.labs, ...patch.labs };
    if ('contextUsage' in patch.labs) {
      ctx.state.telemetryPillEnabled = Boolean(patch.labs.contextUsage);
    }
  }
  if ('telemetryPillEnabled' in patch) {
    ctx.state.labs = { ...(ctx.state.labs || {}), contextUsage: Boolean(patch.telemetryPillEnabled) };
  }
  const rest = { ...patch };
  delete rest.labs;
  if ('colorfulMode' in rest && !('colorMode' in rest)) {
    rest.colorMode = rest.colorfulMode ? 'subtle' : 'off';
  }
  Object.assign(ctx.state, rest);
  ctx.state.updatedAt = Date.now();

  ctx.state.fontSize = clampStep(ctx.state.fontSize, 12, 20, 2, 14);
  ctx.state.codeFontSize = clampStep(ctx.state.codeFontSize, 11, 19, 2, 13);
  ctx.state.customChatWidthPx = clampStep(ctx.state.customChatWidthPx, 680, 1600, 40, 960);
  ctx.state.sidebarProjectMaxConvos = clampInt(ctx.state.sidebarProjectMaxConvos, 1, 10, 6);
  ctx.state.colorMode = normalizeColorMode(ctx.state.colorMode);
  ctx.state.colorfulMode = ctx.state.colorMode !== 'off';
  ctx.state.promptOptimizerEnabled = ctx.state.promptOptimizerEnabled !== false;
  ctx.state.quotaMonitorEnabled = ctx.state.quotaMonitorEnabled !== false;
  ctx.state.draftQueueEnabled = ctx.state.draftQueueEnabled !== false;
  ctx.state.taskCompleteNotify = ctx.state.taskCompleteNotify !== false;
  ctx.state.convoQuickToolsEnabled = ctx.state.convoQuickToolsEnabled !== false;
  ctx.state.telemetryPillEnabled = ctx.state.telemetryPillEnabled !== false;
  ctx.state.promptSnippetsEnabled = ctx.state.promptSnippetsEnabled !== false;
  ctx.state.autoAcceptSafe = Boolean(ctx.state.autoAcceptSafe);
  ctx.state.autoRetryInterrupted = Boolean(ctx.state.autoRetryInterrupted);
  ctx.state.promptOptimizerProvider =
    ctx.state.promptOptimizerProvider === 'custom' ? 'custom' : 'native';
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
    `}`,
    `.surface-composer-card[data-agyplus-optimizing="true"] {`,
    `  box-shadow: 0 0 0 1px rgba(66, 133, 244, 0.45), 0 6px 20px -4px rgba(52, 168, 83, 0.22) !important;`,
    `}`
  ];

  rules.push(
    `[data-agyplus-ext], [data-agyplus-ext] * { font-family: var(--font-sans, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif) !important; font-variant-numeric: tabular-nums; }`
  );

  rules.push(
    `@container input-footer (max-width: 640px) {`,
    `  [data-agyplus-ext="composer-telemetry-pill"] [data-agyplus-part="turn-sep"],`,
    `  [data-agyplus-ext="composer-telemetry-pill"] [data-agyplus-part="turn-val"] { display: none !important; }`,
    `}`,
    `@container input-footer (max-width: 580px) {`,
    `  [data-agyplus-ext="composer-telemetry-pill"] { display: none !important; }`,
    `}`,
    `@container input-footer (max-width: 520px) {`,
    `  [data-agyplus-ext="composer-quota-pill"] { display: none !important; }`,
    `}`,
    `@container input-footer (max-width: 460px) {`,
    `  [data-testid="permissions-selector-trigger"] { display: none !important; }`,
    `}`
  );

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
  const cm = s.colorMode || 'off';
  if (cm === 'subtle' || cm === 'vibrant') {
    rules.push(
      `@keyframes agyplus-spin-rainbow {`,
      `  0%   { color: #3186ff; }`,
      `  25%  { color: #8b5cf6; }`,
      `  50%  { color: #fc413d; }`,
      `  75%  { color: #fbbc04; }`,
      `  100% { color: #00b95c; }`,
      `}`,
      `html[data-agyplus-colorful] body::before {`,
      `  content: "";`,
      `  position: fixed;`,
      `  top: 0; left: 0; right: 0; height: 2px;`,
      `  background: linear-gradient(90deg, #3186ff 0%, #8b5cf6 30%, #fc413d 62%, #fbbc04 82%, #00b95c 100%);`,
      `  z-index: 9999;`,
      `  pointer-events: none;`,
      `  opacity: 0.92;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="app-icon-new-conversation-button"] svg,`,
      `html[data-agyplus-colorful] svg.home-greeting-mark {`,
      `  filter: drop-shadow(0 1px 6px rgba(49, 134, 255, 0.35));`,
      `  transition: transform 180ms ease, filter 180ms ease;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="app-icon-new-conversation-button"]:hover svg {`,
      `  transform: scale(1.08);`,
      `  filter: drop-shadow(0 2px 10px rgba(252, 65, 61, 0.45));`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-loading-spinner"] {`,
      `  opacity: 1 !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-loading-spinner"] > span[data-agent-state-dot]:nth-child(1) {`,
      `  background-color: #3186ff !important;`,
      `  box-shadow: 0 0 6px rgba(49, 134, 255, 0.8) !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-loading-spinner"] > span[data-agent-state-dot]:nth-child(2) {`,
      `  background-color: #fc413d !important;`,
      `  box-shadow: 0 0 6px rgba(252, 65, 61, 0.8) !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-loading-spinner"] > span[data-agent-state-dot]:nth-child(3) {`,
      `  background-color: #00b95c !important;`,
      `  box-shadow: 0 0 6px rgba(0, 185, 92, 0.8) !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-loading-spinner"] > span[data-agent-state-dot]:nth-child(4) {`,
      `  background-color: #fbbc04 !important;`,
      `  box-shadow: 0 0 6px rgba(251, 188, 4, 0.8) !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-task-running"] {`,
      `  opacity: 1 !important;`,
      `  filter: drop-shadow(0 0 5px rgba(56, 189, 248, 0.5));`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-task-running"] > path:first-child {`,
      `  stroke: #38bdf8 !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-task-running"] > path:last-child {`,
      `  stroke: #34d399 !important;`,
      `}`,
      `html[data-agyplus-colorful] .animate-spin {`,
      `  animation: spin 1s linear infinite, agyplus-spin-rainbow 2.4s ease-in-out infinite alternate !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="conversation-archive-button"],`,
      `html[data-agyplus-colorful] [data-testid="conversation-archive-button"] svg,`,
      `html[data-agyplus-colorful] [data-testid="palette-archive-button"],`,
      `html[data-agyplus-colorful] [data-testid="palette-archive-button"] svg,`,
      `html[data-agyplus-colorful] [data-testid="palette-unarchive-button"],`,
      `html[data-agyplus-colorful] [data-testid="palette-unarchive-button"] svg,`,
      `html[data-agyplus-colorful] button[aria-label="Archive conversation"] svg,`,
      `html[data-agyplus-colorful] button[aria-label*="归档"] svg,`,
      `html[data-agyplus-colorful] button:has(svg path[d^="M480-256.16L626.15-402.31"]) svg,`,
      `html[data-agyplus-colorful] button:has(svg path[d^="M480-548.46L333.85-402.31"]) svg {`,
      `  color: #f59e0b !important;`,
      `  opacity: 0.92 !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="conversation-archive-button"]:hover,`,
      `html[data-agyplus-colorful] [data-testid="palette-archive-button"]:hover,`,
      `html[data-agyplus-colorful] [data-testid="palette-unarchive-button"]:hover,`,
      `html[data-agyplus-colorful] button[aria-label="Archive conversation"]:hover,`,
      `html[data-agyplus-colorful] button[aria-label*="归档"]:hover,`,
      `html[data-agyplus-colorful] button:has(svg path[d^="M480-256.16L626.15-402.31"]):hover,`,
      `html[data-agyplus-colorful] button:has(svg path[d^="M480-548.46L333.85-402.31"]):hover {`,
      `  color: #fbbf24 !important;`,
      `  background-color: rgba(245, 158, 11, 0.16) !important;`,
      `  opacity: 1 !important;`,
      `}`,
      `html[data-agyplus-colorful] button[aria-label="Stop execution"],`,
      `html[data-agyplus-colorful] button[aria-label="Stop execution"] svg,`,
      `html[data-agyplus-colorful] button[aria-label="停止执行"],`,
      `html[data-agyplus-colorful] button[aria-label="停止执行"] svg,`,
      `html[data-agyplus-colorful] [data-testid="running-row-stop"],`,
      `html[data-agyplus-colorful] [data-testid="running-row-stop"] svg,`,
      `html[data-agyplus-colorful] [data-testid="running-selection-stop"],`,
      `html[data-agyplus-colorful] button[aria-label="Cancel Task"] svg,`,
      `html[data-agyplus-colorful] button[aria-label="Stop subagent"] svg,`,
      `html[data-agyplus-colorful] button:has(svg path[d^="M330-330H630V-630H330v300Z"]) svg {`,
      `  color: #fc413d !important;`,
      `  opacity: 0.96 !important;`,
      `  filter: drop-shadow(0 0 4px rgba(252, 65, 61, 0.35));`,
      `}`,
      `html[data-agyplus-colorful] button[aria-label="Stop execution"]:hover,`,
      `html[data-agyplus-colorful] button[aria-label="停止执行"]:hover,`,
      `html[data-agyplus-colorful] [data-testid="running-row-stop"]:hover,`,
      `html[data-agyplus-colorful] button:has(svg path[d^="M330-330H630V-630H330v300Z"]):hover {`,
      `  color: #ff5252 !important;`,
      `  background-color: rgba(252, 65, 61, 0.18) !important;`,
      `  opacity: 1 !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="input-cancel-button"] {`,
      `  background: linear-gradient(135deg, rgba(252, 65, 61, 0.24) 0%, rgba(239, 68, 68, 0.14) 100%) !important;`,
      `  border: 1px solid rgba(252, 65, 61, 0.5) !important;`,
      `  box-shadow: 0 0 10px rgba(252, 65, 61, 0.32) !important;`,
      `}`,
      `html[data-agyplus-colorful] [role="navigation"].bg-sidebar {`,
      `  background-image: radial-gradient(circle at 18% 0%, rgba(49, 134, 255, 0.075) 0%, rgba(139, 92, 246, 0.035) 36%, transparent 72%) !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="conversation-row-sidebar"][data-selected="true"] {`,
      `  background: linear-gradient(90deg, rgba(49, 134, 255, 0.18) 0%, rgba(139, 92, 246, 0.06) 100%) !important;`,
      `  box-shadow: inset 2.5px 0 0 #3b82f6 !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="new-conversation-button"] svg { color: #38bdf8 !important; }`,
      `html[data-agyplus-colorful] [data-testid="automations-button"] svg { color: #a78bfa !important; }`,
      `html[data-agyplus-colorful] [role="navigation"].bg-sidebar button:has(svg path[d^="M480-405.39"]) svg { color: #f472b6 !important; }`,
      `html[data-agyplus-colorful] [data-testid="concierge-button"] svg { color: #34d399 !important; }`,
      `html[data-agyplus-colorful] [data-testid="settings-button"] svg { color: #60a5fa !important; }`,
      `html[data-agyplus-colorful] [data-testid="sidebar-add-project-button"] svg { color: #34d399 !important; }`,
      `html[data-agyplus-colorful] [data-testid="project-header"][aria-expanded="true"] svg { color: #fbbf24 !important; }`,
      `html[data-agyplus-colorful] [data-testid="project-header"][aria-expanded="false"] svg { color: #60a5fa !important; }`,
      `html[data-agyplus-colorful] [data-testid="conversation-pin-button"] svg,`,
      `html[data-agyplus-colorful] [data-testid="conversation-pinned-indicator"],`,
      `html[data-agyplus-colorful] [data-testid="pinned-section-header"] svg { color: #f59e0b !important; }`,
      `html[data-agyplus-colorful] [data-testid="status-unread-dot"] > div:last-child {`,
      `  background-color: #38bdf8 !important;`,
      `  box-shadow: 0 0 6px rgba(56, 189, 248, 0.85) !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="user-input-step"] {`,
      `  border-color: rgba(59, 130, 246, 0.26) !important;`,
      `  background-image: linear-gradient(135deg, rgba(49, 134, 255, 0.085) 0%, rgba(139, 92, 246, 0.045) 100%) !important;`,
      `}`,
      `html[data-agyplus-colorful] ::-webkit-scrollbar-thumb {`,
      `  background: linear-gradient(180deg, rgba(59, 130, 246, 0.38), rgba(139, 92, 246, 0.38)) !important;`,
      `}`
    );
  }
  if (cm === 'vibrant') {
    rules.push(
      `html[data-agyplus-colorful="vibrant"] [role="navigation"].bg-sidebar {`,
      `  background-image: linear-gradient(168deg, rgba(49, 134, 255, 0.15) 0%, rgba(139, 92, 246, 0.11) 40%, rgba(252, 65, 61, 0.07) 76%, rgba(0, 185, 92, 0.09) 100%) !important;`,
      `  border-right: 1px solid rgba(99, 102, 241, 0.24) !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] [role="navigation"].bg-sidebar .bg-sidebar {`,
      `  background-color: transparent !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] [data-testid="conversation-view"],`,
      `html[data-agyplus-colorful="vibrant"] [data-testid="subagent-tab-sidebar"] {`,
      `  background-image: radial-gradient(ellipse at 16% 0%, rgba(49, 134, 255, 0.13) 0%, transparent 54%), radial-gradient(ellipse at 86% 14%, rgba(168, 85, 247, 0.11) 0%, transparent 52%), radial-gradient(ellipse at 50% 100%, rgba(0, 185, 92, 0.08) 0%, transparent 58%) !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] [data-testid="conversation-row-sidebar"][data-selected="true"] {`,
      `  background: linear-gradient(90deg, rgba(49, 134, 255, 0.26) 0%, rgba(139, 92, 246, 0.16) 65%, rgba(244, 114, 182, 0.10) 100%) !important;`,
      `  box-shadow: inset 3px 0 0 #3186ff, 0 2px 10px -2px rgba(49, 134, 255, 0.22) !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] [data-testid="project-header"] {`,
      `  background: linear-gradient(90deg, rgba(59, 130, 246, 0.09) 0%, rgba(139, 92, 246, 0.04) 100%) !important;`,
      `  border-radius: 8px !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] [data-testid="user-input-step"] {`,
      `  border-color: rgba(99, 102, 241, 0.36) !important;`,
      `  background-image: linear-gradient(135deg, rgba(49, 134, 255, 0.15) 0%, rgba(139, 92, 246, 0.11) 55%, rgba(244, 114, 182, 0.07) 100%) !important;`,
      `  box-shadow: 0 4px 16px -4px rgba(49, 134, 255, 0.14) !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] .settings-modal-container,`,
      `html[data-agyplus-colorful="vibrant"] [data-agyplus-ext="settings-modal"] [role="dialog"] {`,
      `  background-image: radial-gradient(ellipse at 18% 0%, rgba(49, 134, 255, 0.15) 0%, transparent 56%), radial-gradient(ellipse at 92% 14%, rgba(168, 85, 247, 0.13) 0%, transparent 54%), radial-gradient(ellipse at 50% 100%, rgba(0, 185, 92, 0.09) 0%, transparent 58%) !important;`,
      `  border-color: rgba(99, 102, 241, 0.34) !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] .settings-modal-container > div > .bg-background {`,
      `  background-image: radial-gradient(ellipse at 18% 0%, rgba(49, 134, 255, 0.15) 0%, transparent 56%), radial-gradient(ellipse at 92% 14%, rgba(168, 85, 247, 0.13) 0%, transparent 54%), radial-gradient(ellipse at 50% 100%, rgba(0, 185, 92, 0.09) 0%, transparent 58%) !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] .settings-modal-container [data-testid="settings-sidebar"],`,
      `html[data-agyplus-colorful="vibrant"] .settings-modal-container .bg-sidebar,`,
      `html[data-agyplus-colorful="vibrant"] [data-agyplus-ext="settings-modal"] .bg-sidebar {`,
      `  background-image: linear-gradient(168deg, rgba(49, 134, 255, 0.16) 0%, rgba(139, 92, 246, 0.12) 44%, rgba(252, 65, 61, 0.07) 78%, rgba(0, 185, 92, 0.09) 100%) !important;`,
      `  border-right: 1px solid rgba(99, 102, 241, 0.24) !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] .settings-modal-container [data-testid^="settings-nav-item-"].bg-sidebar-secondary,`,
      `html[data-agyplus-colorful="vibrant"] [data-agyplus-ext="settings-modal"] [data-agyplus-role="nav-items"] button.bg-sidebar-secondary {`,
      `  background: linear-gradient(90deg, rgba(49, 134, 255, 0.24) 0%, rgba(139, 92, 246, 0.14) 100%) !important;`,
      `  box-shadow: inset 2.5px 0 0 #3186ff !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] .agy-card {`,
      `  background-image: linear-gradient(135deg, rgba(49, 134, 255, 0.06) 0%, rgba(139, 92, 246, 0.04) 100%) !important;`,
      `  border-color: rgba(99, 102, 241, 0.22) !important;`,
      `}`
    );
  }

  return rules.filter(Boolean).join('\n');
};

const OFFICIAL_QAA_ARCH_D =
  'M85.9734 89.3438C91.2234 93.2812 99.0984 90.6562 91.8796 83.4375C70.2234 62.4375 74.8171 4.6875 47.9109 4.6875C21.0046 4.6875 25.5984 62.4375 3.94213 83.4375C-3.93287 91.3125 4.59838 93.2812 9.84838 89.3438C30.1921 75.5625 28.8796 51.2812 47.9109 51.2812C66.9421 51.2812 65.6296 75.5625 85.9734 89.3438Z';

const OFFICIAL_QAA_BLOBS = [
  `<g filter="url(#agyplus-qaa-f0)"><ellipse cx="25.6357" cy="30.161" rx="25.6357" ry="30.161" transform="matrix(-0.112784 0.99362 -0.99362 -0.112781 59.5896 -33.5392)" fill="#FFE432"/></g>`,
  `<g filter="url(#agyplus-qaa-f1)"><ellipse cx="93.6143" cy="23.4505" rx="33.1883" ry="33.9179" transform="rotate(76.9243 93.6143 23.4505)" fill="#FC413D"/></g>`,
  `<g filter="url(#agyplus-qaa-f2)"><ellipse cx="-4.78051" cy="30.8098" rx="34.686" ry="44.9344" transform="rotate(74.1257 -4.78051 30.8098)" fill="#00B95C"/></g>`,
  `<g filter="url(#agyplus-qaa-f3)"><ellipse cx="-4.78051" cy="30.8098" rx="34.686" ry="44.9344" transform="rotate(74.1257 -4.78051 30.8098)" fill="#00B95C"/></g>`,
  `<g filter="url(#agyplus-qaa-f4)"><ellipse cx="-2.31406" cy="32.1899" rx="33.9975" ry="37.4282" transform="rotate(45.6065 -2.31406 32.1899)" fill="#00B95C"/></g>`,
  `<g filter="url(#agyplus-qaa-f5)"><ellipse cx="70.2862" cy="101.861" rx="32.6449" ry="31.4359" transform="rotate(76.9243 70.2862 101.861)" fill="#3186FF"/></g>`,
  `<g filter="url(#agyplus-qaa-f6)"><ellipse cx="37.7619" cy="39.8298" rx="37.7619" ry="39.8298" transform="matrix(-0.409539 0.912293 -0.912294 -0.409537 98.9683 -33.1266)" fill="#FBBC04"/></g>`,
  `<g filter="url(#agyplus-qaa-f7)"><path d="M-12.0493 152.344C-32.7264 144.227 2.61016 77.4428 11.3972 55.0598C20.1841 32.6769 44.0695 21.1122 64.7466 29.2295C85.4236 37.3467 109.932 82.0552 101.145 104.438C92.3577 126.8 8.6 160.461 -12.0493 152.344Z" fill="#3186FF"/></g>`,
  `<g filter="url(#agyplus-qaa-f8)"><path d="M113.238 69.2209C107.702 75.6818 93.256 72.3872 80.9716 61.8621C68.6872 51.337 63.2163 37.567 68.752 31.1061C74.2876 24.6451 88.7336 27.9398 101.018 38.4649C113.302 48.99 118.773 62.7599 113.238 69.2209Z" fill="#749BFF"/></g>`,
  `<g filter="url(#agyplus-qaa-f9)"><ellipse cx="89.2491" cy="10.7078" rx="49.7713" ry="30.9393" transform="rotate(34.0763 89.2491 10.7078)" fill="#FC413D"/></g>`,
  `<g filter="url(#agyplus-qaa-f10)"><ellipse cx="11.4944" cy="17.2241" rx="26.6705" ry="15.5102" transform="rotate(112.516 11.4944 17.2241)" fill="#FFEE48"/></g>`
].join('');

ctx.OFFICIAL_QAA_ARCH_D = OFFICIAL_QAA_ARCH_D;
ctx.OFFICIAL_QAA_BLOBS = OFFICIAL_QAA_BLOBS;

ctx.ensureSvgDefs = function ensureSvgDefs() {
  if (document.getElementById(SVG_DEFS_ID)) return;
  const host = document.body || document.documentElement;
  if (!host) return;
  const filters = [
    ['f0', '-12.1334', '-45.9232', '77.7263', '68.9091', '4.37664'],
    ['f1', '17.4083', '-52.1006', '152.412', '151.102', '21.1588'],
    ['f2', '-85.0138', '-40.729', '160.467', '143.078', '17.987'],
    ['f3', '-85.0138', '-40.729', '160.467', '143.078', '17.987'],
    ['f4', '-74.0787', '-39.502', '143.529', '143.384', '17.987'],
    ['f5', '4.5942', '35.0845', '131.384', '133.554', '17.0929'],
    ['f6', '-23.3161', '-84.096', '140.966', '138.215', '15.4911'],
    ['f7', '-46.1105', '-1.03333', '176.759', '182.283', '13.8342'],
    ['f8', '41.8338', '3.04072', '98.3219', '94.2455', '12.379'],
    ['f9', '23.6047', '-48.077', '131.289', '117.57', '10.4556'],
    ['f10', '-31.9837', '-34.0061', '86.9561', '102.461', '12.9406']
  ]
    .map(
      ([id, x, y, w, h, std]) =>
        `<filter id="agyplus-qaa-${id}" x="${x}" y="${y}" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feFlood flood-opacity="0" result="BackgroundImageFix"/><feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape"/><feGaussianBlur stdDeviation="${std}" result="effect1_foregroundBlur"/></filter>`
    )
    .join('');

  const wrap = document.createElement('div');
  wrap.innerHTML = `<svg id="${SVG_DEFS_ID}" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none" aria-hidden="true"><defs>${filters}<clipPath id="agyplus-qaa-clip"><rect width="96" height="96" fill="white"/></clipPath><mask id="agyplus-qaa-mask" style="mask-type:alpha" maskUnits="userSpaceOnUse" x="0" y="4" width="95" height="88"><path d="${OFFICIAL_QAA_ARCH_D}" fill="black"/></mask><linearGradient id="agyplus-plus-grad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFEE48"/><stop offset="50%" stop-color="#FBBC04"/><stop offset="100%" stop-color="#FC413D"/></linearGradient><linearGradient id="agyplus-g4-stroke" gradientUnits="userSpaceOnUse" x1="2.5" y1="2.5" x2="20.5" y2="20.5"><stop offset="0%" stop-color="#4285F4"/><stop offset="34%" stop-color="#EA4335"/><stop offset="68%" stop-color="#FBBC04"/><stop offset="100%" stop-color="#34A853"/></linearGradient></defs></svg>`;
  const svgEl = wrap.firstElementChild;
  if (svgEl) host.appendChild(svgEl);
};

const MONO_ANTIGRAVITY_INNER_SVG = `<path d="M144.248 149.062C151.748 154.688 162.998 150.938 152.685 140.625C121.748 110.625 128.31 28.125 89.8727 28.125C51.4352 28.125 57.9977 110.625 27.0602 140.625C15.8102 151.875 27.9977 154.688 35.4977 149.062C64.5602 129.375 62.6852 94.6875 89.8727 94.6875C117.06 94.6875 115.185 129.375 144.248 149.062Z" fill="currentColor"></path>`;
const OFFICIAL_QAA_INNER_SVG = `<g clip-path="url(#agyplus-qaa-clip)"><path d="${OFFICIAL_QAA_ARCH_D}" fill="#3186FF"/><g mask="url(#agyplus-qaa-mask)">${OFFICIAL_QAA_BLOBS}</g></g>`;

ctx.syncOfficialColorfulLogo = function syncOfficialColorfulLogo() {
  const isColorful = (ctx.state.colorMode || 'off') !== 'off';
  const targets = document.querySelectorAll(
    '[data-testid="app-icon-new-conversation-button"] svg, svg.home-greeting-mark, svg.floating-icon, svg[data-agyplus-logo-patched]'
  );
  targets.forEach((svg) => {
    if (isColorful) {
      if (svg.getAttribute('data-agyplus-logo-patched') !== 'true') {
        svg.__agyplusOrigViewBox = svg.getAttribute('viewBox') || '0 0 180 180';
        svg.__agyplusOrigInner = svg.innerHTML;
        svg.setAttribute('viewBox', '0 0 96 96');
        svg.setAttribute('data-agyplus-logo-patched', 'true');
        svg.innerHTML = OFFICIAL_QAA_INNER_SVG;
      }
    } else if (svg.getAttribute('data-agyplus-logo-patched') === 'true') {
      svg.setAttribute('viewBox', svg.__agyplusOrigViewBox || '0 0 180 180');
      svg.innerHTML = svg.__agyplusOrigInner || MONO_ANTIGRAVITY_INNER_SVG;
      svg.removeAttribute('data-agyplus-logo-patched');
    }
  });
};

ctx.getHostServices = function getHostServices() {
  if (ctx._cachedStore && ctx._cachedAuthService) {
    return { store: ctx._cachedStore, authService: ctx._cachedAuthService };
  }
  const seeds = [
    document.querySelector('[data-testid="settings-button"]'),
    document.querySelector('[data-testid="app-icon-new-conversation-button"]'),
    document.body && document.body.firstElementChild
  ].filter(Boolean);

  let store = ctx._cachedStore || null;
  let authService = ctx._cachedAuthService || null;

  for (const el of seeds) {
    const fk = Object.keys(el).find(
      (k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')
    );
    let cur = fk ? el[fk] : null;
    while (cur && (!store || !authService)) {
      const val = cur.memoizedProps && cur.memoizedProps.value;
      if (val && typeof val === 'object') {
        if (!store && val.store && typeof val.store.getState === 'function') {
          store = val.store;
        }
        if (!authService && val.core && val.core.authService) {
          authService = val.core.authService;
        }
      }
      cur = cur.return;
    }
    if (store && authService) break;
  }

  if (store) ctx._cachedStore = store;
  if (authService) ctx._cachedAuthService = authService;
  return { store, authService };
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

  const cm = ctx.state.colorMode || 'off';
  if (cm === 'off') {
    document.documentElement.removeAttribute('data-agyplus-colorful');
  } else {
    document.documentElement.setAttribute('data-agyplus-colorful', cm);
  }
  ctx.syncOfficialColorfulLogo();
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
    const limit = clampInt(ctx.state && ctx.state.sidebarProjectMaxConvos, 1, 10, 6);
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
    '[data-testid^="conversation-list-"], [role="navigation"].bg-sidebar'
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
  if (typeof ctx.ensurePromptOptimizerButtons === 'function') {
    ctx.ensurePromptOptimizerButtons();
  }
  if (typeof ctx.syncAllComposerQuotaPills === 'function') {
    ctx.syncAllComposerQuotaPills();
  }
  if (typeof ctx.syncDraftQueueUi === 'function') {
    ctx.syncDraftQueueUi();
  }
  if (typeof ctx.syncConvoQuickTools === 'function') {
    ctx.syncConvoQuickTools();
  }
  if (patch && ('telemetryPillEnabled' in patch || 'labs' in patch) && typeof ctx.applyLabs === 'function') {
    ctx.applyLabs(ctx.state.labs);
  }
  if (typeof ctx.syncComposerTelemetryPill === 'function') {
    ctx.syncComposerTelemetryPill();
  }
  if (typeof ctx.syncPromptSnippetsButtons === 'function') {
    ctx.syncPromptSnippetsButtons();
  }
  if (typeof ctx.syncSafeAutoApproveAndRetry === 'function') {
    ctx.syncSafeAutoApproveAndRetry();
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
