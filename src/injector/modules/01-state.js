const STORAGE_KEY = 'agyplus_settings_v1';
const LEGACY_STORAGE_KEY = 'agyplus_appearance_settings';
const STYLE_NODE_ID = 'agyplus-theme-patch';
const SVG_DEFS_ID = 'agyplus-svg-defs';
const LEGACY_ROW_ID = 'agyplus-font-size-setting-row';

const DEFAULT_LABS = {
  conversationForking: false,
  sideQuestionRework: false,
  selectionQuoting: false,
  chapterNavigator: false,
  splitView: false,
  bottomTerminal: false,
  keybindingCustomization: false,
  workspaceTools: false,
  thoughtSteering: false,
  developerTools: false
};

const DEFAULT_WEBHOOK_EVENTS = {
  complete: true,
  error: true,
  approval: true
};

const STATE_ALLOWED_WEBHOOK_TYPES = new Set(['feishu', 'dingtalk', 'wecom', 'bark', 'custom']);
const STATE_ALLOWED_PRE_TOOL_SAFETY_HOOK_MODES = new Set(['smart', 'strict', 'guard_only']);
const STATE_MAX_MESSAGE_BOOKMARKS = 200;

const bootstrap = window.__AGYPLUS_BOOTSTRAP__ || {};
window.__AGYPLUS_BOOT_OK__ = false;

if (document.documentElement) {
  document.documentElement.setAttribute('translate', 'no');
}

if (window.__AGYPLUS_WCV_HOLE_TIMER__) {
  clearInterval(window.__AGYPLUS_WCV_HOLE_TIMER__);
  delete window.__AGYPLUS_WCV_HOLE_TIMER__;
}

if (Array.isArray(window.__AGYPLUS_HOOK_RETRY_TIMERS__)) {
  for (const tid of window.__AGYPLUS_HOOK_RETRY_TIMERS__) {
    try {
      clearTimeout(tid);
    } catch {}
  }
  delete window.__AGYPLUS_HOOK_RETRY_TIMERS__;
}

if (window.__AGYPLUS_HOOK_LOAD_HANDLER__) {
  try {
    window.removeEventListener('load', window.__AGYPLUS_HOOK_LOAD_HANDLER__);
    document.removeEventListener('DOMContentLoaded', window.__AGYPLUS_HOOK_LOAD_HANDLER__);
  } catch {}
  delete window.__AGYPLUS_HOOK_LOAD_HANDLER__;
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

if (window.__AGYPLUS_INLINE_PIN_CLICK__) {
  document.removeEventListener('click', window.__AGYPLUS_INLINE_PIN_CLICK__, true);
  delete window.__AGYPLUS_INLINE_PIN_CLICK__;
}

if (window.__AGYPLUS_HIDDEN_PROJECTS_DOC_CLICK__) {
  document.removeEventListener('mousedown', window.__AGYPLUS_HIDDEN_PROJECTS_DOC_CLICK__, true);
  delete window.__AGYPLUS_HIDDEN_PROJECTS_DOC_CLICK__;
}

if (window.__AGYPLUS_WHEEL_LOCK__) {
  window.removeEventListener('wheel', window.__AGYPLUS_WHEEL_LOCK__, { capture: true });
  delete window.__AGYPLUS_WHEEL_LOCK__;
}

if (window.__AGYPLUS_SCROLL_LOCK__) {
  document.removeEventListener('scroll', window.__AGYPLUS_SCROLL_LOCK__, true);
  delete window.__AGYPLUS_SCROLL_LOCK__;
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

if (window.__AGYPLUS_UPD_INTERVAL__) {
  clearInterval(window.__AGYPLUS_UPD_INTERVAL__);
  delete window.__AGYPLUS_UPD_INTERVAL__;
}

if (window.__AGYPLUS_UPDATE_RELOAD_TIMER__) {
  clearInterval(window.__AGYPLUS_UPDATE_RELOAD_TIMER__);
  clearTimeout(window.__AGYPLUS_UPDATE_RELOAD_TIMER__);
  delete window.__AGYPLUS_UPDATE_RELOAD_TIMER__;
}

if (window.__AGYPLUS_ACCOUNT_OAUTH_TIMER__) {
  clearInterval(window.__AGYPLUS_ACCOUNT_OAUTH_TIMER__);
  delete window.__AGYPLUS_ACCOUNT_OAUTH_TIMER__;
}

if (window.__AGYPLUS_PENDING_SWITCH_TIMER__) {
  clearInterval(window.__AGYPLUS_PENDING_SWITCH_TIMER__);
  delete window.__AGYPLUS_PENDING_SWITCH_TIMER__;
}

if (window.__AGYPLUS_AUTOPILOT_APPROVE_TIMER__) {
  clearTimeout(window.__AGYPLUS_AUTOPILOT_APPROVE_TIMER__);
  delete window.__AGYPLUS_AUTOPILOT_APPROVE_TIMER__;
}

if (window.__AGYPLUS_AUTOPILOT_RETRY_TIMER__) {
  clearTimeout(window.__AGYPLUS_AUTOPILOT_RETRY_TIMER__);
  delete window.__AGYPLUS_AUTOPILOT_RETRY_TIMER__;
}

if (window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_TIMER__) {
  clearTimeout(window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_TIMER__);
  delete window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_TIMER__;
}

if (window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_INTERVAL__) {
  clearInterval(window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_INTERVAL__);
  delete window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_INTERVAL__;
}

if (window.__AGYPLUS_TM_ESC_HANDLER__) {
  window.removeEventListener('keydown', window.__AGYPLUS_TM_ESC_HANDLER__, true);
  delete window.__AGYPLUS_TM_ESC_HANDLER__;
}

if (window.__AGYPLUS_TM_RESIZE_HANDLER__) {
  window.removeEventListener('resize', window.__AGYPLUS_TM_RESIZE_HANDLER__);
  delete window.__AGYPLUS_TM_RESIZE_HANDLER__;
}

for (const staleKeydownKey of [
  '__AGYPLUS_TPOP_ESC_HANDLER__',
  '__AGYPLUS_SNIPPETS_ESC_HANDLER__',
  '__AGYPLUS_OPT_SHORTCUT_KEYDOWN__',
  '__AGYPLUS_TPL_KEYDOWN_HANDLER__'
]) {
  if (window[staleKeydownKey]) {
    try {
      window.removeEventListener('keydown', window[staleKeydownKey], true);
    } catch {}
    delete window[staleKeydownKey];
  }
}

if (window.__AGYPLUS_TPL_SUBMIT_CLICK_HANDLER__) {
  try {
    document.removeEventListener('click', window.__AGYPLUS_TPL_SUBMIT_CLICK_HANDLER__, true);
  } catch {}
  delete window.__AGYPLUS_TPL_SUBMIT_CLICK_HANDLER__;
}

if (window.__AGYPLUS_AUTOPILOT_RETRY_INTERVAL__) {
  clearInterval(window.__AGYPLUS_AUTOPILOT_RETRY_INTERVAL__);
  delete window.__AGYPLUS_AUTOPILOT_RETRY_INTERVAL__;
}

if (window.__AGYPLUS_SUBAGENT_POLL_TIMER__) {
  clearInterval(window.__AGYPLUS_SUBAGENT_POLL_TIMER__);
  clearTimeout(window.__AGYPLUS_SUBAGENT_POLL_TIMER__);
  delete window.__AGYPLUS_SUBAGENT_POLL_TIMER__;
}

if (typeof window.__AGYPLUS_TYPING_PREDICTOR_CLEANUP__ === 'function') {
  try {
    window.__AGYPLUS_TYPING_PREDICTOR_CLEANUP__();
  } catch {}
  delete window.__AGYPLUS_TYPING_PREDICTOR_CLEANUP__;
}

for (const cacheKey of [
  '__AGYPLUS_HOOKS_UI_STATE__',
  '__AGYPLUS_CONTEXT_PROXY_UI_STATE__',
  '__AGYPLUS_SIDECAR_UI_STATE__',
  '__AGYPLUS_DIAG_DOCTOR_STATE__',
  '__AGYPLUS_WEBHOOK_UI_STATE__',
  '__AGYPLUS_TM_V2_CACHE__'
]) {
  const cachedBox = window[cacheKey];
  if (cachedBox && typeof cachedBox === 'object') {
    for (const tKey of ['statusTimer', 'timer', 'retryTimer']) {
      if (cachedBox[tKey]) {
        try {
          clearTimeout(cachedBox[tKey]);
          clearInterval(cachedBox[tKey]);
        } catch {}
      }
    }
  }
  delete window[cacheKey];
}

if (typeof window.__AGYPLUS_UNREAD_STORE_UNSUB__ === 'function') {
  try {
    window.__AGYPLUS_UNREAD_STORE_UNSUB__();
  } catch {}
  delete window.__AGYPLUS_UNREAD_STORE_UNSUB__;
}

if (typeof window.__AGYPLUS_UNREAD_FOCUS_HANDLER__ === 'function') {
  window.removeEventListener('focus', window.__AGYPLUS_UNREAD_FOCUS_HANDLER__);
  delete window.__AGYPLUS_UNREAD_FOCUS_HANDLER__;
}

if (typeof window.__AGYPLUS_KEBAB_TRACKER_CLEANUP__ === 'function') {
  try {
    window.__AGYPLUS_KEBAB_TRACKER_CLEANUP__();
  } catch {}
  delete window.__AGYPLUS_KEBAB_TRACKER_CLEANUP__;
}

if (window.__AGYPLUS_HOST_HOOKS__ && typeof window.__AGYPLUS_HOST_HOOKS__ === 'object') {
  window.__AGYPLUS_HOST_HOOKS__.scannedAt = 0;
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

const RESERVED_HIDDEN_PROJECT_IDS = new Set([
  'standalone',
  'all',
  'pinned',
  'unread',
  'section-coordinator',
  'section-team-agents',
  'inbox-main',
  'inbox-resolved'
]);

function normalizeHiddenProjectIds(rawList) {
  if (!Array.isArray(rawList)) return [];
  const out = [];
  const seen = new Set();
  for (const item of rawList) {
    const id = String(item || '').trim();
    if (!id || seen.has(id) || RESERVED_HIDDEN_PROJECT_IDS.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function normalizeGithubRepo(raw) {
  const s = String(raw ?? '').trim();
  if (!s || s.includes('<') || s.includes('>')) return '';
  const urlMatch = s.match(
    /^https?:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/i
  );
  if (urlMatch) return `${urlMatch[1]}/${urlMatch[2]}`;
  const slugMatch = s.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/);
  if (slugMatch) return `${slugMatch[1]}/${slugMatch[2]}`;
  return '';
}

function normalizeOptimizerApiType(raw) {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'openai-responses' || s === 'openai_responses' || s === 'responses') {
    return 'openai-responses';
  }
  if (s === 'anthropic' || s === 'claude') return 'anthropic';
  if (s === 'gemini' || s === 'google') return 'gemini';
  return 'openai';
}

function normalizeWebhookType(raw) {
  const s = String(raw ?? '').trim().toLowerCase();
  return STATE_ALLOWED_WEBHOOK_TYPES.has(s) ? s : 'feishu';
}

function normalizeWebhookUrl(rawUrl) {
  const raw = String(rawUrl ?? '').trim();
  if (!raw || /[\s\r\n\0<>'"]/.test(raw)) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    if (!parsed.hostname) return '';
    return raw;
  } catch {
    return '';
  }
}

function normalizeWebhookEvents(rawEvents) {
  const merged = { ...DEFAULT_WEBHOOK_EVENTS };
  if (rawEvents && typeof rawEvents === 'object' && !Array.isArray(rawEvents)) {
    for (const key of Object.keys(DEFAULT_WEBHOOK_EVENTS)) {
      if (key in rawEvents) {
        merged[key] = Boolean(rawEvents[key]);
      }
    }
  }
  return merged;
}

function normalizePreToolSafetyHookMode(raw) {
  const s = String(raw ?? '').trim().toLowerCase();
  return STATE_ALLOWED_PRE_TOOL_SAFETY_HOOK_MODES.has(s) ? s : 'smart';
}

function normalizeMessageBookmarks(rawBookmarks) {
  if (!Array.isArray(rawBookmarks)) return [];
  const out = [];
  const seen = new Set();
  for (const item of rawBookmarks) {
    if (out.length >= STATE_MAX_MESSAGE_BOOKMARKS) break;
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const conversationId = String(item.conversationId ?? '').trim().slice(0, 128);
    const rawTurn = Number(item.turnIndex);
    const turnIndex = Number.isFinite(rawTurn) && rawTurn >= 0 ? Math.round(rawTurn) : 0;
    const id =
      String(item.id ?? '').trim().slice(0, 128) ||
      (conversationId ? `${conversationId}:${turnIndex}` : '');
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const rawCreated = Number(item.createdAt);
    const createdAt = Number.isFinite(rawCreated) && rawCreated > 0 ? Math.round(rawCreated) : 0;
    out.push({
      id,
      conversationId,
      turnIndex,
      title: String(item.title ?? '').replace(/\s+/g, ' ').trim().slice(0, 200),
      excerpt: String(item.excerpt ?? '').replace(/\s+/g, ' ').trim().slice(0, 500),
      projectName: String(item.projectName ?? '').replace(/\s+/g, ' ').trim().slice(0, 160),
      createdAt
    });
  }
  return out;
}

ctx.normalizeGithubRepo = normalizeGithubRepo;
ctx.normalizeOptimizerApiType = normalizeOptimizerApiType;
ctx.normalizeWebhookType = normalizeWebhookType;
ctx.normalizeWebhookUrl = normalizeWebhookUrl;
ctx.normalizeWebhookEvents = normalizeWebhookEvents;
ctx.normalizePreToolSafetyHookMode = normalizePreToolSafetyHookMode;
ctx.normalizeMessageBookmarks = normalizeMessageBookmarks;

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
    projectStepwiseExpandEnabled: true,
    projectPinnedCascadeIds: [],
    hiddenProjectIds: [],
    colorMode: 'off',
    colorfulMode: false,
    compactMode: false,
    codeBlockWordWrap: false,
    collapseLongCodeBlocks: false,
    pastePlainTextFix: false,
    promptOptimizerEnabled: true,
    promptOptimizerProvider: 'native',
    promptOptimizerApiType: 'openai',
    promptOptimizerBaseUrl: 'https://api.openai.com/v1',
    promptOptimizerApiKey: '',
    promptOptimizerModel: 'gpt-4o-mini',
    quotaMonitorEnabled: true,
    draftQueueEnabled: true,
    taskCompleteNotify: false,
    convoQuickToolsEnabled: true,
    telemetryPillEnabled: true,
    turnTelemetryBadgeEnabled: true,
    promptSnippetsEnabled: true,
    autoAcceptSafe: false,
    autoRetryInterrupted: false,
    nativeRetryGuardEnabled: false,
    nativeRetryMaxAttempts: 3,
    nativeRetryMaxWaitSec: 30,
    nativeRetryGuardAction: 'stop',
    webhookEnabled: false,
    webhookType: 'feishu',
    webhookUrl: '',
    webhookSecret: '',
    webhookEvents: { ...DEFAULT_WEBHOOK_EVENTS },
    webhookIncludeGatewayLink: false,
    postCompactRehydrateEnabled: false,
    preToolSafetyHookEnabled: false,
    preToolSafetyHookMode: 'smart',
    contextThresholdProxyEnabled: false,
    contextThresholdMaxTokens: 524288,
    typingPredictorEnabled: false,
    typingPredictorAiEnabled: false,
    promptOptimizerProjectAware: false,
    promptOptimizerUseModelRpc: true,
    messageBookmarks: [],
    thinScrollbars: true,
    stickyCodeHeader: true,
    codeSyntaxTheme: 'default',
    sendKeyMode: 'enter',
    smartScrollLock: true,
    streamerPrivacyMode: false,
    unreadSectionTopEnabled: true,
    sidebarMonitorBarEnabled: true,
    sharedBrowserSessionEnabled: true,
    quotaSwitchBannerEnabled: true,
    codeBlockActionsEnabled: true,
    lanGatewayEnabled: false,
    proxyUrl: '',
    githubRepo: '',
    autoCheckUpdate: true,
    autoInstallUpdate: false,
    autoHealShortcuts: false,
    autoRelaunchAfterUpdate: true,
    chimeSoundPreset: 'harmonic',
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
    },
    webhookEvents: normalizeWebhookEvents({
      ...DEFAULT_WEBHOOK_EVENTS,
      ...(secondary.webhookEvents || {}),
      ...(primary.webhookEvents || {})
    })
  };

  delete merged.uiScale;
  delete merged.chatLineHeight;
  delete merged.codeFontFamily;
  delete merged.bridgeToken;
  delete merged.lanGatewayToken;
  delete merged.gateway;
  delete merged.autoStart;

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
  merged.projectStepwiseExpandEnabled = merged.projectStepwiseExpandEnabled !== false;
  merged.projectPinnedCascadeIds = Array.isArray(merged.projectPinnedCascadeIds)
    ? [...new Set(merged.projectPinnedCascadeIds.map((id) => String(id || '').trim()).filter(Boolean))]
    : [];
  merged.hiddenProjectIds = normalizeHiddenProjectIds(merged.hiddenProjectIds);
  merged.customChatWidthEnabled = Boolean(merged.customChatWidthEnabled);
  merged.colorMode = normalizeColorMode(primary.colorMode || secondary.colorMode);
  merged.colorfulMode = merged.colorMode !== 'off';
  merged.compactMode = Boolean(merged.compactMode);
  merged.codeBlockWordWrap = Boolean(merged.codeBlockWordWrap);
  merged.collapseLongCodeBlocks = Boolean(merged.collapseLongCodeBlocks);
  merged.pastePlainTextFix = Boolean(merged.pastePlainTextFix);
  merged.promptOptimizerEnabled = merged.promptOptimizerEnabled !== false;
  merged.promptOptimizerProvider = merged.promptOptimizerProvider === 'custom' ? 'custom' : 'native';
  merged.promptOptimizerApiType = normalizeOptimizerApiType(merged.promptOptimizerApiType);
  merged.promptOptimizerBaseUrl = String(
    merged.promptOptimizerBaseUrl ?? 'https://api.openai.com/v1'
  ).trim();
  merged.promptOptimizerApiKey = String(merged.promptOptimizerApiKey ?? '').trim();
  merged.promptOptimizerModel = String(merged.promptOptimizerModel ?? '').trim() || 'gpt-4o-mini';
  merged.quotaMonitorEnabled = merged.quotaMonitorEnabled !== false;
  merged.draftQueueEnabled = merged.draftQueueEnabled !== false;
  merged.taskCompleteNotify = Boolean(merged.taskCompleteNotify);
  merged.convoQuickToolsEnabled = merged.convoQuickToolsEnabled !== false;
  merged.telemetryPillEnabled = merged.telemetryPillEnabled !== false;
  merged.turnTelemetryBadgeEnabled = merged.turnTelemetryBadgeEnabled !== false;
  if (merged.labs) delete merged.labs.contextUsage;
  delete merged.contextRingUnifiedV1;
  merged.promptSnippetsEnabled = merged.promptSnippetsEnabled !== false;
  merged.autoAcceptSafe = Boolean(merged.autoAcceptSafe);
  merged.autoRetryInterrupted = Boolean(merged.autoRetryInterrupted);
  merged.nativeRetryGuardEnabled = Boolean(merged.nativeRetryGuardEnabled);
  merged.nativeRetryMaxAttempts = clampInt(merged.nativeRetryMaxAttempts, 0, 8, 3);
  merged.nativeRetryMaxWaitSec = clampStep(merged.nativeRetryMaxWaitSec, 10, 240, 10, 30);
  merged.nativeRetryGuardAction =
    merged.nativeRetryGuardAction === 'cooldown-retry' ? 'cooldown-retry' : 'stop';
  merged.webhookEnabled = Boolean(merged.webhookEnabled);
  merged.webhookType = normalizeWebhookType(merged.webhookType);
  merged.webhookUrl = normalizeWebhookUrl(merged.webhookUrl);
  merged.webhookSecret = String(merged.webhookSecret ?? '').trim();
  merged.webhookEvents = normalizeWebhookEvents(merged.webhookEvents);
  merged.webhookIncludeGatewayLink = Boolean(merged.webhookIncludeGatewayLink);
  merged.postCompactRehydrateEnabled = Boolean(merged.postCompactRehydrateEnabled);
  merged.preToolSafetyHookEnabled = Boolean(merged.preToolSafetyHookEnabled);
  merged.preToolSafetyHookMode = normalizePreToolSafetyHookMode(merged.preToolSafetyHookMode);
  merged.contextThresholdProxyEnabled = Boolean(merged.contextThresholdProxyEnabled);
  merged.contextThresholdMaxTokens = clampInt(
    merged.contextThresholdMaxTokens,
    262144,
    983040,
    524288
  );
  merged.typingPredictorEnabled = Boolean(merged.typingPredictorEnabled);
  merged.typingPredictorAiEnabled = Boolean(merged.typingPredictorAiEnabled);
  merged.promptOptimizerProjectAware = Boolean(merged.promptOptimizerProjectAware);
  merged.promptOptimizerUseModelRpc = merged.promptOptimizerUseModelRpc !== false;
  merged.messageBookmarks = normalizeMessageBookmarks(merged.messageBookmarks);
  merged.thinScrollbars = merged.thinScrollbars !== false;
  merged.stickyCodeHeader = merged.stickyCodeHeader !== false;
  merged.codeSyntaxTheme = ['default', 'one-dark', 'github', 'dracula'].includes(
    merged.codeSyntaxTheme
  )
    ? merged.codeSyntaxTheme
    : 'default';
  merged.sendKeyMode = merged.sendKeyMode === 'ctrl-enter' ? 'ctrl-enter' : 'enter';
  merged.smartScrollLock = merged.smartScrollLock !== false;
  merged.streamerPrivacyMode = Boolean(merged.streamerPrivacyMode);
  merged.unreadSectionTopEnabled = merged.unreadSectionTopEnabled !== false;
  merged.sidebarMonitorBarEnabled = merged.sidebarMonitorBarEnabled !== false;
  merged.sharedBrowserSessionEnabled = merged.sharedBrowserSessionEnabled !== false;
  merged.quotaSwitchBannerEnabled = merged.quotaSwitchBannerEnabled !== false;
  merged.codeBlockActionsEnabled = merged.codeBlockActionsEnabled !== false;
  merged.lanGatewayEnabled = Boolean(merged.lanGatewayEnabled);
  merged.proxyUrl = String(merged.proxyUrl ?? '').trim();
  merged.githubRepo = normalizeGithubRepo(merged.githubRepo);
  merged.autoCheckUpdate = merged.autoCheckUpdate !== false;
  merged.autoInstallUpdate = Boolean(merged.autoInstallUpdate);
  merged.autoHealShortcuts = Boolean(merged.autoHealShortcuts);
  merged.autoRelaunchAfterUpdate = merged.autoRelaunchAfterUpdate !== false;
  merged.chimeSoundPreset = ['harmonic', 'crystal', 'terminal'].includes(merged.chimeSoundPreset)
    ? merged.chimeSoundPreset
    : 'harmonic';
  const hasExplicitLang = Boolean(
    (cached && cached.language) || (bootstrap && bootstrap.language)
  );
  if (!hasExplicitLang && typeof navigator !== 'undefined' && navigator.language) {
    const navLang = String(navigator.language).trim();
    if (navLang) {
      merged.language = /^zh/i.test(navLang) ? 'zh-CN' : 'en-US';
    }
  }
  merged.language = merged.language === 'en-US' ? 'en-US' : 'zh-CN';
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch {}
  return merged;
}

if (bootstrap.bridgeToken) {
  window.__AGYPLUS_BRIDGE_TOKEN__ = String(bootstrap.bridgeToken).trim();
}
if (bootstrap.gateway) {
  window.__AGYPLUS_GATEWAY_INFO__ = bootstrap.gateway;
}
if (bootstrap.autoStart) {
  window.__AGYPLUS_AUTOSTART_STATUS__ = bootstrap.autoStart;
}

ctx.bridgeToken = String(window.__AGYPLUS_BRIDGE_TOKEN__ || '').trim();
ctx.STYLE_NODE_ID = STYLE_NODE_ID;
ctx.SVG_DEFS_ID = SVG_DEFS_ID;
ctx.DEFAULT_LABS = DEFAULT_LABS;
ctx.clampInt = clampInt;
ctx.clampStep = clampStep;
const nextBootSeq = (Number(window.__AGYPLUS_BOOT_SEQ__) || 0) + 1;
window.__AGYPLUS_BOOT_SEQ__ = nextBootSeq;
ctx.bootSeq = nextBootSeq;
ctx.appVersion = String(bootstrap.appVersion || '').replace(/^[vV]/, '').trim() || '0.1.0';
if (window.__AGYPLUS_UPDATE_CACHE__ && typeof window.__AGYPLUS_UPDATE_CACHE__ === 'object') {
  const prevUpd = window.__AGYPLUS_UPDATE_CACHE__;
  const applySeq = Number(prevUpd.applyBootSeq) || 0;
  const targetVer = String(prevUpd.updatedVersion || prevUpd.latestVersion || '')
    .replace(/^[vV]/, '')
    .trim();
  const bootedAfterApply =
    Boolean(prevUpd.applyDone || prevUpd.applying) &&
    (applySeq === 0 || nextBootSeq > applySeq || (Boolean(targetVer) && targetVer === ctx.appVersion));
  if (bootedAfterApply) {
    window.__AGYPLUS_UPDATE_CACHE__ = {
      ...prevUpd,
      ok: true,
      currentVersion: ctx.appVersion,
      latestVersion: ctx.appVersion,
      hasUpdate: false,
      applying: false,
      applyDone: false,
      restarting: false,
      applyReloadTimedOut: false,
      feedbackError: '',
      message: '',
      checkedAt: Date.now()
    };
  } else if (ctx.appVersion && prevUpd.currentVersion && prevUpd.currentVersion !== ctx.appVersion) {
    window.__AGYPLUS_UPDATE_CACHE__ = {
      ...prevUpd,
      currentVersion: ctx.appVersion
    };
  }
}
ctx.state = hydrateState();
ctx.state.nativePreviewMode = Boolean(window.__AGYPLUS_NATIVE_PREVIEW__);
window.__AGYPLUS_REVISION__ = ctx.state.revision || '0.1.0';

const rpcPendingMap = window.__AGYPLUS_BRIDGE_RPC_PENDING__ || new Map();
window.__AGYPLUS_BRIDGE_RPC_PENDING__ = rpcPendingMap;
let rpcSeq = Number(window.__AGYPLUS_BRIDGE_RPC_SEQ__) || 0;

window.__agyplusBridgeRpcAck = function agyplusBridgeRpcAck(id) {
  const item = rpcPendingMap.get(id);
  if (item) item.onAck();
};

window.__agyplusBridgeRpcDeliver = function agyplusBridgeRpcDeliver(pkt) {
  const item = pkt && rpcPendingMap.get(pkt.id);
  if (item) item.onDeliver(pkt);
};

function callBridgeViaCdpRpc(route, method, headers, body, signal) {
  return new Promise((resolve, reject) => {
    if (signal && signal.aborted) {
      const err = new Error('The operation was aborted.');
      err.name = 'AbortError';
      reject(err);
      return;
    }
    const id = `r_${++rpcSeq}_${Date.now().toString(36)}`;
    window.__AGYPLUS_BRIDGE_RPC_SEQ__ = rpcSeq;
    let settled = false;
    let acked = false;
    let ackTimer = null;

    const cleanup = () => {
      if (ackTimer) {
        clearTimeout(ackTimer);
        ackTimer = null;
      }
      rpcPendingMap.delete(id);
      if (signal && typeof signal.removeEventListener === 'function') {
        signal.removeEventListener('abort', onAbort);
      }
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const err = new Error('The operation was aborted.');
      err.name = 'AbortError';
      reject(err);
    };

    if (signal && typeof signal.addEventListener === 'function') {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    ackTimer = setTimeout(() => {
      if (settled || acked) return;
      settled = true;
      cleanup();
      resolve({ fallback: true });
    }, 1200);

    rpcPendingMap.set(id, {
      onAck() {
        acked = true;
        if (ackTimer) {
          clearTimeout(ackTimer);
          ackTimer = null;
        }
      },
      onDeliver(pkt) {
        if (settled) return;
        settled = true;
        cleanup();
        if (pkt && pkt.transportError) {
          reject(new Error(pkt.transportError));
          return;
        }
        try {
          const b64 = (pkt && pkt.bodyBase64) || '';
          const rawBin = b64 ? atob(b64) : '';
          const bytes = new Uint8Array(rawBin.length);
          for (let i = 0; i < rawBin.length; i += 1) bytes[i] = rawBin.charCodeAt(i);
          const status = Number(pkt && pkt.status) || 200;
          const isNullBody = status === 204 || status === 205 || status === 304;
          resolve({
            fallback: false,
            response: new Response(isNullBody ? null : bytes, {
              status,
              statusText: (pkt && pkt.statusText) || '',
              headers: (pkt && pkt.headers) || {}
            })
          });
        } catch (err) {
          reject(err);
        }
      }
    });

    try {
      window.__agyplusBridgeRpc(
        JSON.stringify({
          id,
          route,
          method: method || 'GET',
          headers,
          body: body != null ? String(body) : null
        })
      );
    } catch {
      if (!settled) {
        settled = true;
        cleanup();
        resolve({ fallback: true });
      }
    }
  });
}

async function bridgeFetchAttempt(port, route, options, token) {
  const headers = { ...(options.headers || {}) };
  if (token) {
    headers['X-AGYPlus-Token'] = token;
  }
  const canUseCdpRpc =
    ctx.hostMode !== 'web' &&
    !window.__AGYPLUS_GATEWAY_ACTIVE__ &&
    typeof window.__agyplusBridgeRpc === 'function' &&
    (options.body == null || typeof options.body === 'string');

  if (canUseCdpRpc) {
    const rpcRes = await callBridgeViaCdpRpc(route, options.method, headers, options.body, options.signal);
    if (rpcRes && !rpcRes.fallback && rpcRes.response) {
      return rpcRes.response;
    }
  }

  return fetch(`http://127.0.0.1:${port}${route}`, {
    ...options,
    headers
  });
}

function getLiveBridgeToken() {
  const winTok = String(window.__AGYPLUS_BRIDGE_TOKEN__ || '').trim();
  if (winTok) {
    ctx.bridgeToken = winTok;
    return winTok;
  }
  return String(ctx.bridgeToken || '').trim();
}

ctx.bridgeFetch = async function bridgeFetch(route, options = {}) {
  const port = Number(ctx.state && ctx.state.bridgePort) || 47835;
  const tok1 = getLiveBridgeToken();
  const resp = await bridgeFetchAttempt(port, route, options, tok1);
  if (resp.status === 403) {
    const tok2 = getLiveBridgeToken();
    if (tok2 && tok2 !== tok1) {
      return bridgeFetchAttempt(port, route, options, tok2);
    }
  }
  return resp;
};

ctx.withBridgeTokenQuery = function withBridgeTokenQuery(rawUrl) {
  const s = String(rawUrl || '').trim();
  const tok = getLiveBridgeToken();
  if (!s || !tok) return s;
  try {
    const u = new URL(s);
    if ((u.hostname === '127.0.0.1' || u.hostname === 'localhost') && u.pathname.startsWith('/api/')) {
      u.searchParams.set('token', tok);
      return u.toString();
    }
  } catch {}
  return s;
};

ctx.persistState = function persistState(patch = {}, notifyBridge = true) {
  if (patch.labs && typeof patch.labs === 'object') {
    ctx.state.labs = { ...ctx.state.labs, ...patch.labs };
  }
  if (patch.webhookEvents && typeof patch.webhookEvents === 'object' && !Array.isArray(patch.webhookEvents)) {
    ctx.state.webhookEvents = normalizeWebhookEvents({
      ...(ctx.state.webhookEvents || DEFAULT_WEBHOOK_EVENTS),
      ...patch.webhookEvents
    });
  }
  const rest = { ...patch };
  delete rest.labs;
  delete rest.webhookEvents;
  if ('colorfulMode' in rest && !('colorMode' in rest)) {
    rest.colorMode = rest.colorfulMode ? 'subtle' : 'off';
  }
  Object.assign(ctx.state, rest);
  ctx.state.updatedAt = Date.now();

  ctx.state.fontSize = clampStep(ctx.state.fontSize, 12, 20, 2, 14);
  ctx.state.codeFontSize = clampStep(ctx.state.codeFontSize, 11, 19, 2, 13);
  ctx.state.customChatWidthPx = clampStep(ctx.state.customChatWidthPx, 680, 1600, 40, 960);
  ctx.state.sidebarProjectMaxConvos = clampInt(ctx.state.sidebarProjectMaxConvos, 1, 10, 6);
  ctx.state.projectPinnedCascadeIds = Array.isArray(ctx.state.projectPinnedCascadeIds)
    ? [...new Set(ctx.state.projectPinnedCascadeIds.map((id) => String(id || '').trim()).filter(Boolean))]
    : [];
  ctx.state.hiddenProjectIds = normalizeHiddenProjectIds(ctx.state.hiddenProjectIds);
  ctx.state.colorMode = normalizeColorMode(ctx.state.colorMode);
  ctx.state.colorfulMode = ctx.state.colorMode !== 'off';
  ctx.state.promptOptimizerEnabled = ctx.state.promptOptimizerEnabled !== false;
  ctx.state.quotaMonitorEnabled = ctx.state.quotaMonitorEnabled !== false;
  ctx.state.draftQueueEnabled = ctx.state.draftQueueEnabled !== false;
  ctx.state.taskCompleteNotify = Boolean(ctx.state.taskCompleteNotify);
  ctx.state.convoQuickToolsEnabled = ctx.state.convoQuickToolsEnabled !== false;
  ctx.state.telemetryPillEnabled = ctx.state.telemetryPillEnabled !== false;
  ctx.state.turnTelemetryBadgeEnabled = ctx.state.turnTelemetryBadgeEnabled !== false;
  ctx.state.promptSnippetsEnabled = ctx.state.promptSnippetsEnabled !== false;
  ctx.state.autoAcceptSafe = Boolean(ctx.state.autoAcceptSafe);
  ctx.state.autoRetryInterrupted = Boolean(ctx.state.autoRetryInterrupted);
  ctx.state.nativeRetryGuardEnabled = Boolean(ctx.state.nativeRetryGuardEnabled);
  ctx.state.nativeRetryMaxAttempts = clampInt(ctx.state.nativeRetryMaxAttempts, 0, 8, 3);
  ctx.state.nativeRetryMaxWaitSec = clampStep(ctx.state.nativeRetryMaxWaitSec, 10, 240, 10, 30);
  ctx.state.nativeRetryGuardAction =
    ctx.state.nativeRetryGuardAction === 'cooldown-retry' ? 'cooldown-retry' : 'stop';
  ctx.state.webhookEnabled = Boolean(ctx.state.webhookEnabled);
  ctx.state.webhookType = normalizeWebhookType(ctx.state.webhookType);
  ctx.state.webhookUrl = normalizeWebhookUrl(ctx.state.webhookUrl);
  ctx.state.webhookSecret = String(ctx.state.webhookSecret ?? '').trim();
  ctx.state.webhookEvents = normalizeWebhookEvents(ctx.state.webhookEvents);
  ctx.state.webhookIncludeGatewayLink = Boolean(ctx.state.webhookIncludeGatewayLink);
  ctx.state.postCompactRehydrateEnabled = Boolean(ctx.state.postCompactRehydrateEnabled);
  ctx.state.preToolSafetyHookEnabled = Boolean(ctx.state.preToolSafetyHookEnabled);
  ctx.state.preToolSafetyHookMode = normalizePreToolSafetyHookMode(
    ctx.state.preToolSafetyHookMode
  );
  ctx.state.contextThresholdProxyEnabled = Boolean(ctx.state.contextThresholdProxyEnabled);
  ctx.state.contextThresholdMaxTokens = clampInt(
    ctx.state.contextThresholdMaxTokens,
    262144,
    983040,
    524288
  );
  ctx.state.typingPredictorEnabled = Boolean(ctx.state.typingPredictorEnabled);
  ctx.state.typingPredictorAiEnabled = Boolean(ctx.state.typingPredictorAiEnabled);
  ctx.state.promptOptimizerProjectAware = Boolean(ctx.state.promptOptimizerProjectAware);
  ctx.state.promptOptimizerUseModelRpc = ctx.state.promptOptimizerUseModelRpc !== false;
  ctx.state.messageBookmarks = normalizeMessageBookmarks(ctx.state.messageBookmarks);
  ctx.state.thinScrollbars = ctx.state.thinScrollbars !== false;
  ctx.state.stickyCodeHeader = ctx.state.stickyCodeHeader !== false;
  ctx.state.codeSyntaxTheme = ['default', 'one-dark', 'github', 'dracula'].includes(
    ctx.state.codeSyntaxTheme
  )
    ? ctx.state.codeSyntaxTheme
    : 'default';
  ctx.state.sendKeyMode = ctx.state.sendKeyMode === 'ctrl-enter' ? 'ctrl-enter' : 'enter';
  ctx.state.smartScrollLock = ctx.state.smartScrollLock !== false;
  ctx.state.streamerPrivacyMode = Boolean(ctx.state.streamerPrivacyMode);
  ctx.state.unreadSectionTopEnabled = ctx.state.unreadSectionTopEnabled !== false;
  ctx.state.lanGatewayEnabled = Boolean(ctx.state.lanGatewayEnabled);
  ctx.state.githubRepo = normalizeGithubRepo(ctx.state.githubRepo);
  ctx.state.autoCheckUpdate = ctx.state.autoCheckUpdate !== false;
  ctx.state.autoInstallUpdate = Boolean(ctx.state.autoInstallUpdate);
  ctx.state.autoHealShortcuts = Boolean(ctx.state.autoHealShortcuts);
  ctx.state.autoRelaunchAfterUpdate = ctx.state.autoRelaunchAfterUpdate !== false;
  if ('githubRepo' in patch) {
    patch = { ...patch, githubRepo: ctx.state.githubRepo };
  }
  ctx.state.chimeSoundPreset = ['harmonic', 'crystal', 'terminal'].includes(
    ctx.state.chimeSoundPreset
  )
    ? ctx.state.chimeSoundPreset
    : 'harmonic';
  ctx.state.promptOptimizerProvider =
    ctx.state.promptOptimizerProvider === 'custom' ? 'custom' : 'native';
  ctx.state.promptOptimizerApiType = normalizeOptimizerApiType(ctx.state.promptOptimizerApiType);
  ctx.state.language = ctx.state.language === 'en-US' ? 'en-US' : 'zh-CN';

  try {
    const toStore = { ...ctx.state };
    delete toStore.bridgeToken;
    delete toStore.lanGatewayToken;
    delete toStore.gateway;
    delete toStore.autoStart;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore));
  } catch {}

  const port = ctx.state.bridgePort;
  if (notifyBridge && port && ctx.hostMode !== 'web') {
    ctx
      .bridgeFetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.gateway) {
          window.__AGYPLUS_GATEWAY_INFO__ = d.gateway;
          if (typeof ctx.refreshModalControls === 'function' && window.__AGYPLUS_ACTIVE_TAB__ === 'web') {
            ctx.refreshModalControls();
          }
        }
      })
      .catch(() => {});
  }
};

ctx.compileTypographyStyles = function compileTypographyStyles() {
  const s = ctx.state;
  const uiSize = Number(s.fontSize) || 14;
  const uiBase = Number(s.defaultFontSize) || 14;
  const scaleFactor = (uiSize / uiBase).toFixed(4);
  const codeSize = Number(s.codeFontSize) || 13;
  const codeBase = Number(s.defaultCodeFontSize) || 13;

  const rules = [
    `:root {`,
    `  --agyplus-font-size: ${uiSize}px !important;`,
    `  --agyplus-font-scale: ${scaleFactor} !important;`,
    `  --agyplus-code-font-size: ${codeSize}px !important;`,
    `  --agyplus-accent: color-mix(in srgb, #2563eb 78%, var(--foreground, #18181b));`,
    `  --agyplus-info: color-mix(in srgb, #0284c7 76%, var(--foreground, #18181b));`,
    `  --agyplus-success: color-mix(in srgb, #059669 76%, var(--foreground, #18181b));`,
    `  --agyplus-warning: color-mix(in srgb, #d97706 78%, var(--foreground, #18181b));`,
    `  --agyplus-danger: color-mix(in srgb, #dc2626 80%, var(--foreground, #18181b));`,
    `  --agyplus-purple: color-mix(in srgb, #7c3aed 76%, var(--foreground, #18181b));`,
    `  --agyplus-pink: color-mix(in srgb, #db2777 74%, var(--foreground, #18181b));`,
    `  --agyplus-shadow-pop: 0 12px 28px -8px color-mix(in srgb, #000000 28%, transparent), 0 2px 8px -2px color-mix(in srgb, #000000 16%, transparent);`,
    `  --agyplus-shadow-modal: 0 24px 60px -14px color-mix(in srgb, #000000 38%, transparent), 0 6px 18px -4px color-mix(in srgb, #000000 20%, transparent);`,
    `}`
  ];

  if (uiSize !== uiBase) {
    rules.push(
      `html[data-agyplus-font-scaled="true"] { font-size: calc(16px * ${scaleFactor}) !important; }`,
      `.prose, .markdown-body, [data-testid="planner-response-text"], [data-testid="user-input-step"], main p:not([data-agyplus-ext] *), main li:not([data-agyplus-ext] *), main td:not([data-agyplus-ext] *), main th:not([data-agyplus-ext] *), main blockquote:not([data-agyplus-ext] *), main textarea:not([data-agyplus-ext] *), main [contenteditable="true"]:not([data-agyplus-ext] *) {`,
      `  font-size: var(--agyplus-font-size) !important;`,
      `  line-height: 1.62 !important;`,
      `}`
    );
  }

  if (codeSize !== codeBase) {
    rules.push(
      `[data-testid="planner-response-text"] pre:not([data-agyplus-ext] *),`,
      `[data-testid="planner-response-text"] code:not([data-agyplus-ext] *),`,
      `[data-testid="planner-response-text"] pre code:not([data-agyplus-ext] *),`,
      `[data-testid="user-input-step"] pre:not([data-agyplus-ext] *),`,
      `[data-testid="user-input-step"] code:not([data-agyplus-ext] *),`,
      `.prose pre:not([data-agyplus-ext] *), .prose code:not([data-agyplus-ext] *), .prose pre code:not([data-agyplus-ext] *),`,
      `.markdown-body pre:not([data-agyplus-ext] *), .markdown-body code:not([data-agyplus-ext] *), .markdown-body pre code:not([data-agyplus-ext] *) {`,
      `  font-size: var(--agyplus-code-font-size) !important;`,
      `  line-height: 1.5 !important;`,
      `}`
    );
  }

  rules.push(
    `.surface-composer-card[data-agyplus-optimizing="true"] {`,
    `  box-shadow: 0 0 0 1px color-mix(in srgb, var(--agyplus-accent) 45%, transparent), 0 6px 20px -4px color-mix(in srgb, var(--agyplus-success) 22%, transparent) !important;`,
    `}`
  );

  // Global font-family and explicit px isolation for all AGY+ popovers/modals/toolbars
  rules.push(
    `[data-agyplus-ext], [data-agyplus-ext] * { font-family: var(--font-sans, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif) !important; font-variant-numeric: tabular-nums; }`,
    `[data-agyplus-ext] { font-size: 13px; line-height: 1.45; }`,
    `[data-agyplus-ext] .text-xl { font-size: 18px !important; line-height: 26px !important; }`,
    `[data-agyplus-ext] .text-base { font-size: 16px !important; line-height: 24px !important; }`,
    `[data-agyplus-ext] .text-sm { font-size: 14px !important; line-height: 20px !important; }`,
    `[data-agyplus-ext] .text-xs { font-size: 12px !important; line-height: 16px !important; }`,
    `[data-agyplus-ext] .text-\\[11px\\] { font-size: 11px !important; line-height: 15px !important; }`,
    `[data-agyplus-ext] .text-\\[10px\\] { font-size: 10px !important; line-height: 14px !important; }`,
    `[data-agyplus-ext] .rounded-2xl { border-radius: 16px !important; }`,
    `[data-agyplus-ext] .rounded-xl { border-radius: 12px !important; }`,
    `[data-agyplus-ext] .rounded-lg { border-radius: 8px !important; }`,
    `[data-agyplus-ext] .rounded-md { border-radius: 6px !important; }`,
    `[data-agyplus-ext] .h-8 { height: 32px !important; }`,
    `[data-agyplus-ext] .h-7 { height: 28px !important; }`,
    `[data-agyplus-ext] .w-7 { width: 28px !important; }`,
    `[data-agyplus-ext] .h-6 { height: 24px !important; }`,
    `[data-agyplus-ext] .w-6 { width: 24px !important; }`,
    `[data-agyplus-ext] .p-3 { padding: 12px !important; }`,
    `[data-agyplus-ext] .p-2 { padding: 8px !important; }`,
    `[data-agyplus-ext] .px-3 { padding-left: 12px !important; padding-right: 12px !important; }`,
    `[data-agyplus-ext] .px-2\\.5 { padding-left: 10px !important; padding-right: 10px !important; }`,
    `[data-agyplus-ext] .px-2 { padding-left: 8px !important; padding-right: 8px !important; }`,
    `[data-agyplus-ext] .px-1\\.5 { padding-left: 6px !important; padding-right: 6px !important; }`,
    `[data-agyplus-ext] .py-2 { padding-top: 8px !important; padding-bottom: 8px !important; }`,
    `[data-agyplus-ext] .py-1\\.5 { padding-top: 6px !important; padding-bottom: 6px !important; }`,
    `[data-agyplus-ext] .py-1 { padding-top: 4px !important; padding-bottom: 4px !important; }`,
    `[data-agyplus-ext] .py-0\\.5 { padding-top: 2px !important; padding-bottom: 2px !important; }`,
    `[data-agyplus-ext] .gap-3 { gap: 12px !important; }`,
    `[data-agyplus-ext] .gap-2 { gap: 8px !important; }`,
    `[data-agyplus-ext] .gap-1\\.5 { gap: 6px !important; }`,
    `[data-agyplus-ext] .gap-1 { gap: 4px !important; }`,
    `[data-agyplus-ext] .gap-0\\.5 { gap: 2px !important; }`,
    `[data-agyplus-ext="project-pin-indicator"] {`,
    `  display: inline-flex;`,
    `  align-items: center;`,
    `  justify-content: center;`,
    `  width: 18px;`,
    `  height: 18px;`,
    `  border-radius: 5px;`,
    `  color: var(--muted-foreground);`,
    `  background: color-mix(in srgb, var(--foreground) 6%, transparent);`,
    `  border: 1px solid color-mix(in srgb, var(--foreground) 14%, transparent);`,
    `  flex-shrink: 0;`,
    `}`
  );

  rules.push(
    `@container input-footer (max-width: 720px) {`,
    `  [data-agyplus-ext="composer-telemetry-pill"] [data-agyplus-part="speed-sep"],`,
    `  [data-agyplus-ext="composer-telemetry-pill"] [data-agyplus-part="speed-val"] { display: none !important; }`,
    `}`,
    `@container input-footer (max-width: 640px) {`,
    `  [data-agyplus-ext="composer-telemetry-pill"] [data-agyplus-part="turn-sep"],`,
    `  [data-agyplus-ext="composer-telemetry-pill"] [data-agyplus-part="turn-val"] { display: none !important; }`,
    `}`,
    `@container input-footer (max-width: 600px) {`,
    `  [data-agyplus-ext="prompt-optimizer-bar"] [data-agyplus-role="prompt-restore-btn"] span { display: none !important; }`,
    `  [data-agyplus-ext="prompt-optimizer-bar"] [data-agyplus-role="prompt-restore-btn"] { width: 28px !important; padding-left: 0 !important; padding-right: 0 !important; justify-content: center !important; }`,
    `  [data-agyplus-ext="draft-queue-add-btn"] { padding-left: 6px !important; padding-right: 6px !important; font-size: 11px !important; max-width: 68px !important; overflow: hidden !important; text-overflow: ellipsis !important; white-space: nowrap !important; }`,
    `}`,
    `@container input-footer (max-width: 580px) {`,
    `  [data-agyplus-ext="composer-telemetry-pill"] { display: none !important; }`,
    `}`,
    `@container input-footer (max-width: 520px) {`,
    `  [data-agyplus-ext="composer-quota-pill"] { display: none !important; }`,
    `  [data-agyplus-ext="draft-queue-add-btn"] span { display: none !important; }`,
    `  [data-agyplus-ext="draft-queue-add-btn"] { padding-left: 5px !important; padding-right: 5px !important; max-width: 52px !important; }`,
    `}`,
    `@container input-footer (max-width: 460px) {`,
    `  [data-testid="permissions-selector-trigger"] { display: none !important; }`,
    `  [data-agyplus-ext="draft-queue-add-btn"] { max-width: 44px !important; }`,
    `}`,
    `[data-testid="conversation-view"] {`,
    `  position: relative !important;`,
    `  isolation: isolate;`,
    `  overflow-x: clip;`,
    `}`,
    `[data-testid="conversation-view"] > [data-agyplus-ext="convo-quick-tools"] {`,
    `  position: absolute;`,
    `  top: 10px;`,
    `  right: 16px;`,
    `  left: auto;`,
    `  max-width: calc(100% - 32px);`,
    `  z-index: 30;`,
    `}`
  );

  if (s.customChatWidthEnabled) {
    const w = clampInt(s.customChatWidthPx, 680, 1600, 960);
    rules.push(
      `[data-testid="conversation-view"] .max-w-3xl:not([data-agyplus-ext] *),`,
      `[data-testid="conversation-view"] .max-w-4xl:not([data-agyplus-ext] *),`,
      `[data-testid="conversation-view"] .max-w-2xl:not([data-agyplus-ext] *),`,
      `[data-testid="conversation-view"] .mx-auto:not([data-agyplus-ext]):not([data-agyplus-ext] *) { max-width: ${w}px !important; }`
    );
  }
  if (s.compactMode) {
    rules.push(
      `[data-testid="conversation-view"] [data-testid="user-input-step"],`,
      `[data-testid="conversation-view"] [data-testid="planner-response-text"] { margin-top: 2px !important; margin-bottom: 2px !important; }`,
      `[data-testid="conversation-view"] .gap-6:not([data-agyplus-ext] *) { gap: 0.75rem !important; }`,
      `[data-testid="conversation-view"] .py-4:not([data-agyplus-ext] *) { padding-top: 0.5rem !important; padding-bottom: 0.5rem !important; }`
    );
  }
  if (s.codeBlockWordWrap) {
    rules.push(
      `[data-testid="planner-response-text"] pre:not([data-agyplus-ext] *),`,
      `[data-testid="planner-response-text"] pre code:not([data-agyplus-ext] *),`,
      `.prose pre:not([data-agyplus-ext] *),`,
      `.prose pre code:not([data-agyplus-ext] *),`,
      `.markdown-body pre:not([data-agyplus-ext] *),`,
      `.markdown-body pre code:not([data-agyplus-ext] *) { white-space: pre-wrap !important; overflow-wrap: anywhere !important; overflow-x: auto !important; }`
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
      `::-webkit-scrollbar-thumb { border-radius: 9999px; background: color-mix(in srgb, var(--foreground, #94a3b8) 18%, transparent); }`,
      `::-webkit-scrollbar-thumb:hover { background: color-mix(in srgb, var(--foreground, #94a3b8) 34%, transparent); }`
    );
  }
  if (s.stickyCodeHeader !== false) {
    rules.push(
      `[data-testid="planner-response-text"] pre > div.rounded-xl > div:first-child, .prose pre > div.rounded-xl > div:first-child { position: sticky !important; top: 0 !important; z-index: 12 !important; background-color: color-mix(in srgb, var(--muted, var(--background, #18181b)) 88%, transparent) !important; backdrop-filter: blur(8px) !important; }`
    );
  }
  const syntaxTheme = s.codeSyntaxTheme || 'default';
  if (syntaxTheme === 'one-dark') {
    rules.push(
      `[data-testid="planner-response-text"] pre, .prose pre, [data-testid="planner-response-text"] pre > div.rounded-xl, .prose pre > div.rounded-xl { background-color: #1e222a !important; color: #abb2bf !important; border-color: rgba(171, 178, 191, 0.16) !important; color-scheme: dark; }`,
      `[data-testid="planner-response-text"] pre > div.rounded-xl > div:first-child, .prose pre > div.rounded-xl > div:first-child { background-color: rgba(37, 42, 52, 0.94) !important; color: #c8ccd4 !important; border-bottom: 1px solid rgba(171, 178, 191, 0.14) !important; }`,
      `[data-testid="planner-response-text"] pre > div.rounded-xl > div:first-child button, .prose pre > div.rounded-xl > div:first-child button { color: #9da5b4 !important; }`,
      `[data-testid="planner-response-text"] pre > div.rounded-xl > div:first-child button:hover, .prose pre > div.rounded-xl > div:first-child button:hover { color: #e6edf3 !important; }`,
      `[data-testid="planner-response-text"] pre code, .prose pre code { color: #abb2bf !important; background-color: transparent !important; }`,
      `[data-testid="planner-response-text"] pre span[style*="--shiki-dark"], .prose pre span[style*="--shiki-dark"] { color: var(--shiki-dark) !important; }`,
      `html.light [data-testid="planner-response-text"] pre code span:not([class*="hljs-"]):not([class*="token"]):not([style*="--shiki-dark"]), html[data-theme="light"] [data-testid="planner-response-text"] pre code span:not([class*="hljs-"]):not([class*="token"]):not([style*="--shiki-dark"]), html.light .prose pre code span:not([class*="hljs-"]):not([class*="token"]):not([style*="--shiki-dark"]), html[data-theme="light"] .prose pre code span:not([class*="hljs-"]):not([class*="token"]):not([style*="--shiki-dark"]) { color: #abb2bf !important; }`,
      `[data-testid="planner-response-text"] pre .hljs-keyword, .prose pre .hljs-keyword, .prose pre .token.keyword { color: #c678dd !important; }`,
      `[data-testid="planner-response-text"] pre .hljs-string, .prose pre .hljs-string, .prose pre .token.string { color: #98c379 !important; }`,
      `[data-testid="planner-response-text"] pre .hljs-title, [data-testid="planner-response-text"] pre .hljs-function, .prose pre .hljs-title, .prose pre .token.function { color: #61afef !important; }`,
      `[data-testid="planner-response-text"] pre .hljs-number, [data-testid="planner-response-text"] pre .hljs-literal, .prose pre .hljs-number, .prose pre .token.number { color: #d19a66 !important; }`,
      `[data-testid="planner-response-text"] pre .hljs-comment, .prose pre .hljs-comment, .prose pre .token.comment { color: #7f848e !important; font-style: italic !important; }`
    );
  } else if (syntaxTheme === 'github') {
    rules.push(
      `[data-testid="planner-response-text"] pre, .prose pre, [data-testid="planner-response-text"] pre > div.rounded-xl, .prose pre > div.rounded-xl { background-color: color-mix(in srgb, var(--background, #161b22) 93%, var(--foreground, #e6edf3) 7%) !important; color: var(--foreground, #e6edf3) !important; border-color: color-mix(in srgb, var(--border, #30363d) 85%, transparent) !important; }`,
      `[data-testid="planner-response-text"] pre > div.rounded-xl > div:first-child, .prose pre > div.rounded-xl > div:first-child { background-color: color-mix(in srgb, var(--background, #161b22) 86%, var(--foreground, #e6edf3) 14%) !important; color: var(--foreground, #e6edf3) !important; border-bottom: 1px solid color-mix(in srgb, var(--border, #30363d) 75%, transparent) !important; }`,
      `[data-testid="planner-response-text"] pre code, .prose pre code { color: var(--foreground, #e6edf3) !important; background-color: transparent !important; }`,
      `[data-testid="planner-response-text"] pre .hljs-keyword, .prose pre .hljs-keyword, .prose pre .token.keyword { color: color-mix(in srgb, #ea4a5a 76%, var(--foreground, #e6edf3)) !important; }`,
      `[data-testid="planner-response-text"] pre .hljs-string, .prose pre .hljs-string, .prose pre .token.string { color: color-mix(in srgb, #2563eb 72%, var(--foreground, #e6edf3)) !important; }`,
      `[data-testid="planner-response-text"] pre .hljs-title, [data-testid="planner-response-text"] pre .hljs-function, .prose pre .hljs-title, .prose pre .token.function { color: color-mix(in srgb, #8250df 76%, var(--foreground, #e6edf3)) !important; }`,
      `[data-testid="planner-response-text"] pre .hljs-number, [data-testid="planner-response-text"] pre .hljs-literal, .prose pre .hljs-number, .prose pre .token.number { color: color-mix(in srgb, #0969da 76%, var(--foreground, #e6edf3)) !important; }`,
      `[data-testid="planner-response-text"] pre .hljs-comment, .prose pre .hljs-comment, .prose pre .token.comment { color: color-mix(in srgb, var(--muted-foreground, #8b949e) 92%, transparent) !important; }`
    );
  } else if (syntaxTheme === 'dracula') {
    rules.push(
      `[data-testid="planner-response-text"] pre, .prose pre, [data-testid="planner-response-text"] pre > div.rounded-xl, .prose pre > div.rounded-xl { background-color: #1e1f29 !important; color: #f8f8f2 !important; border-color: rgba(189, 147, 249, 0.22) !important; color-scheme: dark; }`,
      `[data-testid="planner-response-text"] pre > div.rounded-xl > div:first-child, .prose pre > div.rounded-xl > div:first-child { background-color: rgba(40, 42, 54, 0.94) !important; color: #e2e4f0 !important; border-bottom: 1px solid rgba(189, 147, 249, 0.18) !important; }`,
      `[data-testid="planner-response-text"] pre > div.rounded-xl > div:first-child button, .prose pre > div.rounded-xl > div:first-child button { color: #b8bed4 !important; }`,
      `[data-testid="planner-response-text"] pre > div.rounded-xl > div:first-child button:hover, .prose pre > div.rounded-xl > div:first-child button:hover { color: #f8f8f2 !important; }`,
      `[data-testid="planner-response-text"] pre code, .prose pre code { color: #f8f8f2 !important; background-color: transparent !important; }`,
      `[data-testid="planner-response-text"] pre span[style*="--shiki-dark"], .prose pre span[style*="--shiki-dark"] { color: var(--shiki-dark) !important; }`,
      `html.light [data-testid="planner-response-text"] pre code span:not([class*="hljs-"]):not([class*="token"]):not([style*="--shiki-dark"]), html[data-theme="light"] [data-testid="planner-response-text"] pre code span:not([class*="hljs-"]):not([class*="token"]):not([style*="--shiki-dark"]), html.light .prose pre code span:not([class*="hljs-"]):not([class*="token"]):not([style*="--shiki-dark"]), html[data-theme="light"] .prose pre code span:not([class*="hljs-"]):not([class*="token"]):not([style*="--shiki-dark"]) { color: #f8f8f2 !important; }`,
      `[data-testid="planner-response-text"] pre .hljs-keyword, .prose pre .hljs-keyword, .prose pre .token.keyword { color: #ff79c6 !important; }`,
      `[data-testid="planner-response-text"] pre .hljs-string, .prose pre .hljs-string, .prose pre .token.string { color: #f1fa8c !important; }`,
      `[data-testid="planner-response-text"] pre .hljs-title, [data-testid="planner-response-text"] pre .hljs-function, .prose pre .hljs-title, .prose pre .token.function { color: #50fa7b !important; }`,
      `[data-testid="planner-response-text"] pre .hljs-number, [data-testid="planner-response-text"] pre .hljs-literal, .prose pre .hljs-number, .prose pre .token.number { color: #bd93f9 !important; }`,
      `[data-testid="planner-response-text"] pre .hljs-comment, .prose pre .hljs-comment, .prose pre .token.comment { color: #8b97c2 !important; font-style: italic !important; }`
    );
  }
  if (s.streamerPrivacyMode) {
    rules.push(
      `[data-agyplus-role="account-trigger"]:not(:hover) span.truncate,`,
      `[data-agyplus-role="account-trigger"]:not(:hover) img,`,
      `[data-agyplus-role="account-trigger"]:not(:hover) > span:first-child,`,
      `[data-agyplus-part="account-email"]:not(:hover),`,
      `[data-agyplus-part="gateway-secret"]:not(:hover),`,
      `[data-agyplus-part="gateway-qr"]:not(:hover),`,
      `[data-testid="project-header"]:not(:hover) span.truncate,`,
      `[data-testid="project-header"]:not(:hover) .truncate,`,
      `[data-testid="conversation-row-sidebar"]:not([data-active="true"]):not([data-selected="true"]):not(:hover) span.truncate,`,
      `a[data-file-uri]:not(:hover),`,
      `span[data-file-uri]:not(:hover),`,
      `code[data-file-uri]:not(:hover),`,
      `[data-file-uri]:not(:hover) .truncate,`,
      `a[data-uri]:not(:hover),`,
      `span[data-uri]:not(:hover),`,
      `code[data-uri]:not(:hover),`,
      `[data-uri]:not(:hover) .truncate {`,
      `  filter: blur(5px) !important;`,
      `  transition: filter 150ms ease !important;`,
      `}`
    );
  }
  const cm = s.colorMode || 'off';
  if (cm === 'subtle' || cm === 'vibrant') {
    rules.push(
      `@keyframes agyplus-spin-rainbow {`,
      `  0%   { color: var(--agyplus-accent); }`,
      `  25%  { color: var(--agyplus-purple); }`,
      `  50%  { color: var(--agyplus-danger); }`,
      `  75%  { color: var(--agyplus-warning); }`,
      `  100% { color: var(--agyplus-success); }`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="app-icon-new-conversation-button"] svg,`,
      `html[data-agyplus-colorful] [data-testid="app-logo-menu-trigger"] svg:first-of-type,`,
      `html[data-agyplus-colorful] svg[data-agyplus-logo-patched="true"],`,
      `html[data-agyplus-colorful] svg.home-greeting-mark {`,
      `  filter: drop-shadow(0 1px 4px color-mix(in srgb, var(--agyplus-accent) 28%, transparent));`,
      `  transition: transform 180ms ease, filter 180ms ease;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="app-icon-new-conversation-button"]:hover svg,`,
      `html[data-agyplus-colorful] [data-testid="app-logo-menu-trigger"]:hover svg:first-of-type {`,
      `  transform: scale(1.06);`,
      `  filter: drop-shadow(0 2px 6px color-mix(in srgb, var(--agyplus-danger) 32%, transparent));`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-loading-spinner"] {`,
      `  opacity: 1 !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-loading-spinner"] > span[data-agent-state-dot]:nth-child(1) {`,
      `  background-color: var(--agyplus-accent) !important;`,
      `  box-shadow: 0 0 4px color-mix(in srgb, var(--agyplus-accent) 42%, transparent) !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-loading-spinner"] > span[data-agent-state-dot]:nth-child(2) {`,
      `  background-color: var(--agyplus-danger) !important;`,
      `  box-shadow: 0 0 4px color-mix(in srgb, var(--agyplus-danger) 42%, transparent) !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-loading-spinner"] > span[data-agent-state-dot]:nth-child(3) {`,
      `  background-color: var(--agyplus-success) !important;`,
      `  box-shadow: 0 0 4px color-mix(in srgb, var(--agyplus-success) 42%, transparent) !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-loading-spinner"] > span[data-agent-state-dot]:nth-child(4) {`,
      `  background-color: var(--agyplus-warning) !important;`,
      `  box-shadow: 0 0 4px color-mix(in srgb, var(--agyplus-warning) 42%, transparent) !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-task-running"] {`,
      `  opacity: 1 !important;`,
      `  filter: drop-shadow(0 0 3px color-mix(in srgb, var(--agyplus-info) 28%, transparent));`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-task-running"] > path:first-child {`,
      `  stroke: var(--agyplus-info) !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-task-running"] > path:last-child {`,
      `  stroke: var(--agyplus-success) !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-loading-spinner"] .animate-spin,`,
      `html[data-agyplus-colorful] [data-testid="conversation-row-sidebar"] .animate-spin:not([data-agyplus-ext] *),`,
      `html[data-agyplus-colorful] [data-testid="planner-response-text"] .animate-spin:not([data-agyplus-ext] *),`,
      `html[data-agyplus-colorful] [data-testid="conversation-view"] [data-testid*="loading"] .animate-spin:not([data-agyplus-ext] *) {`,
      `  animation: spin 1s linear infinite, agyplus-spin-rainbow 2.4s ease-in-out infinite alternate !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="conversation-archive-button"],`,
      `html[data-agyplus-colorful] [data-testid="conversation-archive-button"] svg,`,
      `html[data-agyplus-colorful] [data-testid="palette-archive-button"],`,
      `html[data-agyplus-colorful] [data-testid="palette-archive-button"] svg,`,
      `html[data-agyplus-colorful] [data-testid="palette-unarchive-button"],`,
      `html[data-agyplus-colorful] [data-testid="palette-unarchive-button"] svg,`,
      `html[data-agyplus-colorful] button[aria-label="Archive conversation"] svg,`,
      `html[data-agyplus-colorful] button[aria-label*="归档"] svg {`,
      `  color: var(--agyplus-warning) !important;`,
      `  opacity: 0.92 !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="conversation-archive-button"]:hover,`,
      `html[data-agyplus-colorful] [data-testid="palette-archive-button"]:hover,`,
      `html[data-agyplus-colorful] [data-testid="palette-unarchive-button"]:hover,`,
      `html[data-agyplus-colorful] button[aria-label="Archive conversation"]:hover,`,
      `html[data-agyplus-colorful] button[aria-label*="归档"]:hover {`,
      `  color: var(--agyplus-warning) !important;`,
      `  background-color: color-mix(in srgb, var(--agyplus-warning) 14%, transparent) !important;`,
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
      `html[data-agyplus-colorful] button[aria-label="Stop subagent"] svg {`,
      `  color: var(--agyplus-danger) !important;`,
      `  opacity: 0.94 !important;`,
      `}`,
      `html[data-agyplus-colorful] button[aria-label="Stop execution"]:hover,`,
      `html[data-agyplus-colorful] button[aria-label="停止执行"]:hover,`,
      `html[data-agyplus-colorful] [data-testid="running-row-stop"]:hover {`,
      `  color: var(--agyplus-danger) !important;`,
      `  background-color: color-mix(in srgb, var(--agyplus-danger) 14%, transparent) !important;`,
      `  opacity: 1 !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="input-cancel-button"] {`,
      `  background: color-mix(in srgb, var(--agyplus-danger) 16%, transparent) !important;`,
      `  border: 1px solid color-mix(in srgb, var(--agyplus-danger) 42%, transparent) !important;`,
      `  box-shadow: 0 2px 8px color-mix(in srgb, var(--agyplus-danger) 18%, transparent) !important;`,
      `}`,
      `html[data-agyplus-colorful] [role="navigation"].bg-sidebar {`,
      `  background-image: radial-gradient(circle at 18% 0%, color-mix(in srgb, var(--agyplus-accent) 6%, transparent) 0%, color-mix(in srgb, var(--agyplus-purple) 3%, transparent) 38%, transparent 72%) !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="conversation-row-sidebar"][data-selected="true"] {`,
      `  background: linear-gradient(90deg, color-mix(in srgb, var(--agyplus-accent) 14%, transparent) 0%, color-mix(in srgb, var(--agyplus-purple) 5%, transparent) 100%) !important;`,
      `  box-shadow: inset 2.5px 0 0 var(--agyplus-accent) !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="new-conversation-button"] svg { color: var(--agyplus-info) !important; }`,
      `html[data-agyplus-colorful] [data-testid="automations-button"] svg { color: var(--agyplus-purple) !important; }`,
      `html[data-agyplus-colorful] [data-testid="plugins-button"] svg,`,
      `html[data-agyplus-colorful] [role="navigation"].bg-sidebar a[href="/customizations"] svg { color: var(--agyplus-pink) !important; }`,
      `html[data-agyplus-colorful] [data-testid="concierge-button"] svg { color: var(--agyplus-success) !important; }`,
      `html[data-agyplus-colorful] [data-testid="settings-button"] svg { color: var(--agyplus-accent) !important; }`,
      `html[data-agyplus-colorful] [data-testid="sidebar-add-project-button"] svg { color: var(--agyplus-success) !important; }`,
      `html[data-agyplus-colorful] [data-testid="project-header"][aria-expanded="true"] svg { color: var(--agyplus-warning) !important; }`,
      `html[data-agyplus-colorful] [data-testid="project-header"][aria-expanded="false"] svg { color: var(--agyplus-accent) !important; }`,
      `html[data-agyplus-colorful] [data-testid="conversation-pin-button"] svg,`,
      `html[data-agyplus-colorful] [data-testid="conversation-pinned-indicator"],`,
      `html[data-agyplus-colorful] [data-testid="pinned-section-header"] svg { color: var(--agyplus-warning) !important; }`,
      `html[data-agyplus-colorful] [data-agyplus-ext="project-pin-indicator"] {`,
      `  color: var(--agyplus-info) !important;`,
      `  background: color-mix(in srgb, var(--agyplus-info) 12%, transparent) !important;`,
      `  border-color: color-mix(in srgb, var(--agyplus-info) 32%, transparent) !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-unread-dot"] > div:first-child {`,
      `  background-color: var(--agyplus-info) !important;`,
      `  opacity: 0.16 !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="status-unread-dot"] > div:last-child {`,
      `  background-color: var(--agyplus-info) !important;`,
      `  box-shadow: 0 0 4px color-mix(in srgb, var(--agyplus-info) 45%, transparent) !important;`,
      `}`,
      `html[data-agyplus-colorful] [data-testid="user-input-step"] {`,
      `  border-color: color-mix(in srgb, var(--agyplus-accent) 24%, var(--border, transparent)) !important;`,
      `  background-image: linear-gradient(135deg, color-mix(in srgb, var(--agyplus-accent) 6%, transparent) 0%, color-mix(in srgb, var(--agyplus-purple) 4%, transparent) 100%) !important;`,
      `}`
    );
  }
  if (cm === 'vibrant') {
    rules.push(
      `html[data-agyplus-colorful="vibrant"] body::before {`,
      `  content: "";`,
      `  position: fixed;`,
      `  top: 0; left: 0; right: 0; height: 2px;`,
      `  background: linear-gradient(90deg, #3186ff 0%, #8b5cf6 30%, #fc413d 62%, #fbbc04 82%, #00b95c 100%);`,
      `  z-index: 9999;`,
      `  pointer-events: none;`,
      `  opacity: 0.85;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] [role="navigation"].bg-sidebar {`,
      `  background-image: linear-gradient(168deg, rgba(49, 134, 255, 0.08) 0%, rgba(139, 92, 246, 0.06) 42%, rgba(252, 65, 61, 0.04) 76%, rgba(0, 185, 92, 0.05) 100%) !important;`,
      `  border-right: 1px solid color-mix(in srgb, var(--agyplus-purple) 20%, var(--border, transparent)) !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] [role="navigation"].bg-sidebar .bg-sidebar {`,
      `  background-color: transparent !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] [data-testid="conversation-view"],`,
      `html[data-agyplus-colorful="vibrant"] [data-testid="subagent-tab-sidebar"] {`,
      `  background-image: radial-gradient(ellipse at 16% 0%, rgba(49, 134, 255, 0.07) 0%, transparent 54%), radial-gradient(ellipse at 86% 14%, rgba(168, 85, 247, 0.06) 0%, transparent 52%), radial-gradient(ellipse at 50% 100%, rgba(0, 185, 92, 0.04) 0%, transparent 58%) !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] [data-testid="conversation-row-sidebar"][data-selected="true"] {`,
      `  background: linear-gradient(90deg, color-mix(in srgb, var(--agyplus-accent) 18%, transparent) 0%, color-mix(in srgb, var(--agyplus-purple) 11%, transparent) 65%, color-mix(in srgb, var(--agyplus-pink) 7%, transparent) 100%) !important;`,
      `  box-shadow: inset 3px 0 0 var(--agyplus-accent) !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] [data-testid="project-header"] {`,
      `  background: linear-gradient(90deg, rgba(59, 130, 246, 0.07) 0%, rgba(139, 92, 246, 0.04) 100%) !important;`,
      `  border-radius: 8px !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] [data-testid="user-input-step"] {`,
      `  border-color: color-mix(in srgb, var(--agyplus-purple) 28%, var(--border, transparent)) !important;`,
      `  background-image: linear-gradient(135deg, rgba(49, 134, 255, 0.08) 0%, rgba(139, 92, 246, 0.06) 55%, rgba(244, 114, 182, 0.04) 100%) !important;`,
      `  box-shadow: 0 4px 14px -4px color-mix(in srgb, var(--agyplus-accent) 12%, transparent) !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] [data-agyplus-ext="settings-modal"] [role="dialog"] {`,
      `  background-image: radial-gradient(ellipse at 18% 0%, rgba(49, 134, 255, 0.07) 0%, transparent 56%), radial-gradient(ellipse at 92% 14%, rgba(168, 85, 247, 0.06) 0%, transparent 54%), radial-gradient(ellipse at 50% 100%, rgba(0, 185, 92, 0.04) 0%, transparent 58%) !important;`,
      `  border-color: color-mix(in srgb, var(--agyplus-purple) 26%, var(--border, transparent)) !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] .settings-modal-container [data-testid="settings-sidebar"],`,
      `html[data-agyplus-colorful="vibrant"] .settings-modal-container .bg-sidebar,`,
      `html[data-agyplus-colorful="vibrant"] [data-agyplus-ext="settings-modal"] .bg-sidebar {`,
      `  background-image: linear-gradient(168deg, rgba(49, 134, 255, 0.08) 0%, rgba(139, 92, 246, 0.06) 44%, rgba(252, 65, 61, 0.04) 78%, rgba(0, 185, 92, 0.05) 100%) !important;`,
      `  border-right: 1px solid color-mix(in srgb, var(--agyplus-purple) 20%, var(--border, transparent)) !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] .settings-modal-container [data-testid^="settings-nav-item-"].bg-sidebar-secondary,`,
      `html[data-agyplus-colorful="vibrant"] [data-agyplus-ext="settings-modal"] [data-agyplus-role="nav-items"] button.bg-sidebar-secondary {`,
      `  background: linear-gradient(90deg, color-mix(in srgb, var(--agyplus-accent) 18%, transparent) 0%, color-mix(in srgb, var(--agyplus-purple) 10%, transparent) 100%) !important;`,
      `  box-shadow: inset 2.5px 0 0 var(--agyplus-accent) !important;`,
      `}`,
      `html[data-agyplus-colorful="vibrant"] .agy-card {`,
      `  background-image: linear-gradient(135deg, rgba(49, 134, 255, 0.05) 0%, rgba(139, 92, 246, 0.04) 100%) !important;`,
      `  border-color: color-mix(in srgb, var(--agyplus-purple) 18%, var(--border, transparent)) !important;`,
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
  const isColorful = !ctx.state.nativePreviewMode && (ctx.state.colorMode || 'off') !== 'off';
  const targets = document.querySelectorAll(
    '[data-testid="app-icon-new-conversation-button"] svg, [data-testid="app-logo-menu-trigger"] svg:first-of-type, svg.home-greeting-mark, svg.floating-icon, svg[data-agyplus-logo-patched]'
  );
  targets.forEach((svg) => {
    const vb = String(svg.getAttribute('viewBox') || '').trim();
    const isMaterialGlyph = vb === '0 -960 960 960' || svg.getAttribute('aria-hidden') === 'true';
    if (isMaterialGlyph && svg.getAttribute('data-agyplus-logo-patched') !== 'true') {
      return;
    }
    if (isColorful) {
      if (svg.getAttribute('data-agyplus-logo-patched') !== 'true') {
        svg.__agyplusOrigViewBox = vb || '0 0 180 180';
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
  const now = Date.now();
  const hasCorePair = Boolean(ctx._cachedStore && ctx._cachedAuthService);
  if (
    hasCorePair &&
    (ctx._cachedStorageService ||
      ctx.hostMode === 'web' ||
      now - (ctx._lastStorageProbeAt || 0) < 4000)
  ) {
    return {
      store: ctx._cachedStore,
      authService: ctx._cachedAuthService,
      storageService: ctx._cachedStorageService || null
    };
  }

  const seeds = [
    document.querySelector('[data-testid="settings-button"]'),
    document.querySelector('[data-testid="app-logo-menu-trigger"]'),
    document.querySelector('[data-testid="app-icon-new-conversation-button"]'),
    document.querySelector('#root'),
    document.body && document.body.firstElementChild
  ].filter(Boolean);

  let store = ctx._cachedStore || null;
  let authService = ctx._cachedAuthService || null;
  let storageService = ctx._cachedStorageService || null;
  const needStorage = ctx.hostMode !== 'web';
  const visited = new Set();

  for (const el of seeds) {
    const fk = Object.keys(el).find(
      (k) =>
        k.startsWith('__reactFiber$') ||
        k.startsWith('__reactContainer$') ||
        k.startsWith('__reactInternalInstance$')
    );
    const startNode = fk ? el[fk]?.current || el[fk] : null;
    if (!startNode) continue;

    let up = startNode;
    let upHops = 0;
    while (up && upHops++ < 120 && (!store || !authService || (needStorage && !storageService))) {
      visited.add(up);
      const val = up.memoizedProps && up.memoizedProps.value;
      if (val && typeof val === 'object') {
        if (!store && val.store && typeof val.store.getState === 'function') {
          store = val.store;
        }
        if (!authService && val.core && val.core.authService) {
          authService = val.core.authService;
        }
        if (!storageService && val.core && val.core.storageService) {
          storageService = val.core.storageService;
        }
      }
      up = up.return;
    }
    if (store && authService && (!needStorage || storageService)) break;

    const queue = [startNode];
    let steps = 0;
    while (
      queue.length > 0 &&
      steps++ < 480 &&
      (!store || !authService || (needStorage && !storageService))
    ) {
      const cur = queue.shift();
      if (!cur) continue;
      const val = cur.memoizedProps && cur.memoizedProps.value;
      if (val && typeof val === 'object') {
        if (!store && val.store && typeof val.store.getState === 'function') {
          store = val.store;
        }
        if (!authService && val.core && val.core.authService) {
          authService = val.core.authService;
        }
        if (!storageService && val.core && val.core.storageService) {
          storageService = val.core.storageService;
        }
      }
      if (cur.child && !visited.has(cur.child)) {
        visited.add(cur.child);
        queue.push(cur.child);
      }
      if (cur.sibling && !visited.has(cur.sibling)) {
        visited.add(cur.sibling);
        queue.push(cur.sibling);
      }
    }
    if (store && authService && (!needStorage || storageService)) break;
  }

  if (store) ctx._cachedStore = store;
  if (authService) ctx._cachedAuthService = authService;
  if (storageService) ctx._cachedStorageService = storageService;
  if (store && authService && !storageService) {
    ctx._lastStorageProbeAt = now;
  }
  return { store, authService, storageService };
};

ctx.syncHostOnboardingConsent = function syncHostOnboardingConsent(email, isGcpTos) {
  const cleanEmail = String(email || '').trim();
  if (!cleanEmail) return;
  try {
    const { storageService, store } = ctx.getHostServices();
    if (!storageService || typeof storageService.store !== 'function') return;
    let tosBool = false;
    if (typeof isGcpTos === 'boolean') {
      tosBool = isGcpTos;
    } else if (store && typeof store.getState === 'function') {
      const st = store.getState();
      tosBool = Boolean(
        st?.authState?.current?.context?.isGcpTos ?? st?.authState?.context?.isGcpTos ?? false
      );
    }
    storageService.store('agy.onboarding.lastLoginUsername', cleanEmail);
    if (typeof storageService.remove === 'function') {
      storageService.remove('jetski.onboarding.lastLoginUsername');
    }
    storageService.store('agy.onboarding.lastLoginIsGcpTos', String(tosBool));
    if (typeof storageService.remove === 'function') {
      storageService.remove('jetski.onboarding.lastLoginIsGcpTos');
    }
  } catch {}
};

ctx.applyTypographyStyles = function applyTypographyStyles() {
  if (ctx.state.nativePreviewMode) {
    const existingStyle = document.getElementById(STYLE_NODE_ID);
    if (existingStyle) existingStyle.remove();
    document.documentElement.removeAttribute('data-agyplus-font-scaled');
    document.documentElement.removeAttribute('data-agyplus-colorful');
    ctx.syncOfficialColorfulLogo();
    if (typeof ctx.syncSidebarStatusMonitorBar === 'function') {
      ctx.syncSidebarStatusMonitorBar();
    }
    return;
  }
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
  if (typeof ctx.syncSidebarStatusMonitorBar === 'function') {
    ctx.syncSidebarStatusMonitorBar();
  }
};

function getProjectLabelCacheMap() {
  if (!(window.__AGYPLUS_PROJECT_LABELS__ instanceof Map)) {
    window.__AGYPLUS_PROJECT_LABELS__ = new Map();
  }
  return window.__AGYPLUS_PROJECT_LABELS__;
}

function recordSidebarProjectsSnapshot(groups, pinnedWorkspaces) {
  const labelMap = getProjectLabelCacheMap();
  const snap = [];
  const seen = new Set();
  const pushEntry = (g, isPinned) => {
    if (!g || !g.id) return;
    const id = String(g.id).trim();
    if (!id || RESERVED_HIDDEN_PROJECT_IDS.has(id) || seen.has(id)) return;
    seen.add(id);
    const label = String(g.label || g.name || g.title || '').trim();
    if (label) labelMap.set(id, label);
    const count = Array.isArray(g.items) ? g.items.length : 0;
    snap.push({ id, label: label || labelMap.get(id) || id, count, isPinned: Boolean(isPinned) });
  };
  if (Array.isArray(pinnedWorkspaces)) {
    for (const w of pinnedWorkspaces) pushEntry(w, true);
  }
  if (Array.isArray(groups)) {
    for (const g of groups) pushEntry(g, false);
  }
  if (snap.length > 0) {
    window.__AGYPLUS_SIDEBAR_PROJECTS_SNAPSHOT__ = snap;
  }
}

ctx.isProjectHidden = function isProjectHidden(projectId) {
  const id = String(projectId || '').trim();
  if (!id || !ctx.state || !Array.isArray(ctx.state.hiddenProjectIds)) return false;
  return ctx.state.hiddenProjectIds.includes(id);
};

ctx.getKnownSidebarProjects = function getKnownSidebarProjects() {
  const hiddenSet = new Set(
    Array.isArray(ctx.state && ctx.state.hiddenProjectIds) ? ctx.state.hiddenProjectIds : []
  );
  const labelMap = getProjectLabelCacheMap();
  const byId = new Map();
  const ordered = [];

  const upsert = (entry) => {
    if (!entry || !entry.id) return;
    const id = String(entry.id).trim();
    if (!id || RESERVED_HIDDEN_PROJECT_IDS.has(id)) return;
    const existing = byId.get(id);
    const rawLabel = String(entry.label || '').trim();
    if (rawLabel) labelMap.set(id, rawLabel);
    if (existing) {
      if (rawLabel && (existing.label === existing.id || !existing.label)) {
        existing.label = rawLabel;
      }
      if (typeof entry.count === 'number' && entry.count > existing.count) {
        existing.count = entry.count;
      }
      if (entry.inSidebar) existing.inSidebar = true;
      if (entry.isPinned) existing.isPinned = true;
      if (entry.folderPath && !existing.folderPath) existing.folderPath = entry.folderPath;
      return;
    }
    const rec = {
      id,
      label: rawLabel || labelMap.get(id) || id,
      count: typeof entry.count === 'number' ? entry.count : 0,
      isPinned: Boolean(entry.isPinned),
      inSidebar: Boolean(entry.inSidebar),
      folderPath: entry.folderPath || '',
      isHidden: hiddenSet.has(id)
    };
    byId.set(id, rec);
    ordered.push(rec);
  };

  if (Array.isArray(window.__AGYPLUS_SIDEBAR_PROJECTS_SNAPSHOT__)) {
    for (const s of window.__AGYPLUS_SIDEBAR_PROJECTS_SNAPSHOT__) {
      upsert({ ...s, inSidebar: true });
    }
  }

  try {
    const { store } = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : {};
    const st = store && typeof store.getState === 'function' ? store.getState() : null;
    const storeProjects =
      (st && st.sidebarProjects && Array.isArray(st.sidebarProjects.projects)
        ? st.sidebarProjects.projects
        : []) || [];
    const byProjectIdx = (st && st.trajectorySummaries && st.trajectorySummaries.indexes && st.trajectorySummaries.indexes.byProject) || {};
    const summaries = (st && st.trajectorySummaries && st.trajectorySummaries.summaries) || {};
    for (const p of storeProjects) {
      if (!p || !p.id) continue;
      const pid = String(p.id).trim();
      if (!pid || RESERVED_HIDDEN_PROJECT_IDS.has(pid)) continue;
      if (pid === 'outside-of-project' && !byId.has(pid) && !hiddenSet.has(pid)) continue;
      let cnt = 0;
      const bucket = byProjectIdx[pid];
      if (bucket && typeof bucket === 'object') {
        for (const cid of Object.keys(bucket)) {
          const s = summaries[cid];
          if (s && s.annotations && (s.annotations.archived || s.annotations.deleted)) continue;
          cnt += 1;
        }
      }
      let folderPath = '';
      if (Array.isArray(p.folderUris) && p.folderUris[0]) {
        try {
          folderPath = decodeURIComponent(String(p.folderUris[0]).replace(/^file:\/\/\/?/i, ''));
        } catch {
          folderPath = String(p.folderUris[0]);
        }
      }
      upsert({
        id: pid,
        label: p.name || '',
        count: cnt,
        inSidebar: cnt > 0 || !p.hideWhenEmpty,
        folderPath
      });
    }
  } catch {}

  for (const hid of hiddenSet) {
    if (!byId.has(hid)) {
      upsert({
        id: hid,
        label: labelMap.get(hid) || hid,
        count: 0,
        inSidebar: false
      });
    }
  }

  for (const rec of ordered) {
    rec.isHidden = hiddenSet.has(rec.id);
  }
  return ordered;
};

ctx.getHiddenProjectsList = function getHiddenProjectsList() {
  const hiddenIds = Array.isArray(ctx.state && ctx.state.hiddenProjectIds)
    ? ctx.state.hiddenProjectIds
    : [];
  if (hiddenIds.length === 0) return [];
  const known = ctx.getKnownSidebarProjects();
  const knownMap = new Map(known.map((p) => [p.id, p]));
  const labelMap = getProjectLabelCacheMap();
  return hiddenIds.map((id) => {
    const rec = knownMap.get(id);
    if (rec) return { ...rec, exists: Boolean(rec.inSidebar || rec.label !== rec.id) };
    const cachedLabel = labelMap.get(id) || '';
    return {
      id,
      label: cachedLabel || id,
      count: 0,
      isPinned: false,
      inSidebar: false,
      folderPath: '',
      isHidden: true,
      exists: Boolean(cachedLabel)
    };
  });
};

ctx.setProjectHidden = function setProjectHidden(projectId, hidden, labelHint = '', opts = {}) {
  const id = String(projectId || '').trim();
  if (!id || RESERVED_HIDDEN_PROJECT_IDS.has(id)) return false;
  if (labelHint && String(labelHint).trim()) {
    getProjectLabelCacheMap().set(id, String(labelHint).trim());
  }
  const prev = Array.isArray(ctx.state && ctx.state.hiddenProjectIds)
    ? ctx.state.hiddenProjectIds
    : [];
  const wasHidden = prev.includes(id);
  const shouldHide = Boolean(hidden);
  if (wasHidden === shouldHide) return shouldHide;
  const next = shouldHide
    ? [id, ...prev.filter((x) => x !== id)]
    : prev.filter((x) => x !== id);
  ctx.persistState({ hiddenProjectIds: next }, true);
  ctx.applySidebarConvoLimit();
  if (typeof ctx.syncSidebarHiddenProjectsControl === 'function') {
    ctx.syncSidebarHiddenProjectsControl();
  }
  if (!(opts && opts.skipModalRefresh) && typeof ctx.refreshModalControls === 'function') {
    ctx.refreshModalControls();
  }
  return shouldHide;
};

ctx.hideProject = function hideProject(projectId, labelHint = '', opts = {}) {
  return ctx.setProjectHidden(projectId, true, labelHint, opts);
};

ctx.unhideProject = function unhideProject(projectId, opts = {}) {
  return !ctx.setProjectHidden(projectId, false, '', opts);
};

ctx.unhideAllProjects = function unhideAllProjects(opts = {}) {
  const prev = Array.isArray(ctx.state && ctx.state.hiddenProjectIds)
    ? ctx.state.hiddenProjectIds
    : [];
  if (prev.length === 0) return false;
  ctx.persistState({ hiddenProjectIds: [] }, true);
  ctx.applySidebarConvoLimit();
  if (typeof ctx.syncSidebarHiddenProjectsControl === 'function') {
    ctx.syncSidebarHiddenProjectsControl();
  }
  if (!(opts && opts.skipModalRefresh) && typeof ctx.refreshModalControls === 'function') {
    ctx.refreshModalControls();
  }
  return true;
};

function resolveProjectInfoFromTarget(targetEl) {
  if (!targetEl || typeof targetEl.closest !== 'function') return null;
  const headerEl =
    targetEl.closest('[data-testid="project-header"]') ||
    (targetEl.closest('[data-testid="project-header-container"]') &&
      targetEl
        .closest('[data-testid="project-header-container"]')
        .querySelector('[data-testid="project-header"]'));
  if (!headerEl) return null;
  const fallbackLabel = headerEl.getAttribute('data-project-label') || '';
  const fk = Object.keys(headerEl).find(
    (k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')
  );
  let f = fk ? headerEl[fk] : null;
  for (let d = 0; f && d < 12; d++, f = f.return) {
    const mp = f.memoizedProps;
    if (!mp || typeof mp !== 'object') continue;
    const pid =
      mp.projectId ||
      mp.brandedProjectId ||
      (mp.item && typeof mp.item.id === 'string' && mp.item.id.startsWith('header-')
        ? mp.item.id.slice(7)
        : '');
    if (pid && !RESERVED_HIDDEN_PROJECT_IDS.has(String(pid))) {
      const label =
        (mp.item && typeof mp.item.label === 'string' && mp.item.label) || fallbackLabel;
      return { projectId: String(pid), projectLabel: String(label || '') };
    }
  }
  return null;
}

function buildHideProjectMenuItem(projectId, projectLabel, baseItems, opts) {
  const sampleItem = Array.isArray(baseItems)
    ? baseItems.find(
        (it) =>
          it &&
          !it.destructive &&
          it.icon &&
          typeof it.icon === 'object' &&
          it.icon.props &&
          typeof it.icon.props.name === 'string'
      ) || baseItems.find((it) => it && it.icon && typeof it.icon === 'object' && it.icon.props && typeof it.icon.props.name === 'string')
    : null;
  const sampleIcon = sampleItem ? sampleItem.icon : null;
  const iconEl =
    sampleIcon && typeof sampleIcon === 'object'
      ? {
          ...sampleIcon,
          props: {
            ...(sampleIcon.props || {}),
            name: 'visibility_off'
          }
        }
      : undefined;

  return {
    id: 'agyplus-hide-project',
    projectId,
    projectLabel: String(projectLabel || ''),
    label: ctx.state && ctx.state.language === 'en-US' ? 'Hide Project' : '隐藏项目',
    icon: iconEl,
    testId: 'group-header-hide-project-item',
    onClick: (ev) => {
      if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
      if (opts && typeof opts.onCloseMenu === 'function') {
        try {
          opts.onCloseMenu();
        } catch {}
      }
      ctx.hideProject(projectId, projectLabel);
    }
  };
}

function injectHideProjectMenuItem(items, projectId, projectLabel, opts) {
  if (!Array.isArray(items) || !projectId || RESERVED_HIDDEN_PROJECT_IDS.has(projectId)) {
    return items;
  }
  if (ctx.state && ctx.state.nativePreviewMode) {
    return items.filter((it) => !it || it.id !== 'agyplus-hide-project');
  }
  if (items.some((it) => it && it.id === 'agyplus-hide-project')) {
    return items;
  }
  const list = items.slice();
  const archiveIdx = list.findIndex((it) => it && (it.id === 'archive' || it.testId === 'group-header-archive-item'));
  const deleteIdx = list.findIndex((it) => it && (it.id === 'delete' || it.testId === 'group-header-delete-item'));
  const insertIdx =
    archiveIdx !== -1 ? archiveIdx : deleteIdx !== -1 ? deleteIdx : list.length;
  list.splice(insertIdx, 0, buildHideProjectMenuItem(projectId, projectLabel, list, opts));
  return list;
}

function refreshHideProjectItemsInList(items, fallbackProjectInfo) {
  if (!Array.isArray(items)) return items;
  if (ctx.state && ctx.state.nativePreviewMode) {
    return items.filter((it) => !it || it.id !== 'agyplus-hide-project');
  }
  const isProjectHeaderMenu = items.some(
    (it) =>
      it &&
      (it.testId === 'group-header-pin-item' ||
        it.testId === 'group-header-copy-item' ||
        it.testId === 'group-header-delete-item')
  );
  let list = items.slice();
  if (
    isProjectHeaderMenu &&
    fallbackProjectInfo &&
    fallbackProjectInfo.projectId &&
    !list.some((it) => it && it.id === 'agyplus-hide-project')
  ) {
    list = injectHideProjectMenuItem(
      list,
      fallbackProjectInfo.projectId,
      fallbackProjectInfo.projectLabel || '',
      null
    );
  }
  const nextLabel = ctx.state && ctx.state.language === 'en-US' ? 'Hide Project' : '隐藏项目';
  return list.map((it) => {
    if (!it || typeof it !== 'object') return it;
    if (it.id === 'agyplus-hide-project') {
      return it.label === nextLabel ? it : { ...it, label: nextLabel };
    }
    return it;
  });
}

function isProjectHeaderCompFn(v, s) {
  return (
    typeof v === 'function' &&
    v.length === 1 &&
    s.length > 400 &&
    s.length < 12000 &&
    s.includes('Project options') &&
    s.includes('pinLabel') &&
    s.includes('copyLabel') &&
    s.includes('deleteLabel') &&
    s.includes('contextMenuItems')
  );
}

function isProjectMenuBuilderFn(v, s) {
  return (
    typeof v === 'function' &&
    v.length === 1 &&
    s.length > 200 &&
    s.length < 5000 &&
    s.includes('group-header-pin-item') &&
    s.includes('group-header-copy-item') &&
    s.includes('group-header-delete-item')
  );
}

function tagProjectHeaderExtraActions(ea, projectId, projectLabel, onCloseMenu, wrapType) {
  if (!ea || typeof ea !== 'object') return ea;
  const tagMenuTriggerChild = (child) => {
    if (
      child &&
      typeof child === 'object' &&
      child.props &&
      ('copyLabel' in child.props ||
        'deleteLabel' in child.props ||
        'pinLabel' in child.props ||
        'sortMode' in child.props ||
        'onSortModeChange' in child.props)
    ) {
      const nextType =
        typeof wrapType === 'function' && typeof child.type === 'function'
          ? wrapType(child.type)
          : child.type;
      return {
        ...child,
        type: nextType,
        props: {
          ...child.props,
          __agyplusProjectId: projectId,
          __agyplusProjectLabel: projectLabel,
          __agyplusOnCloseMenu: onCloseMenu
        }
      };
    }
    return child;
  };
  if (ea.props && Array.isArray(ea.props.children)) {
    return {
      ...ea,
      props: {
        ...ea.props,
        children: ea.props.children.map(tagMenuTriggerChild)
      }
    };
  }
  if (ea.props && ea.props.children) {
    return {
      ...ea,
      props: {
        ...ea.props,
        children: tagMenuTriggerChild(ea.props.children)
      }
    };
  }
  return tagMenuTriggerChild(ea);
}

ctx.installProjectHideMenuHook = function installProjectHideMenuHook() {
  try {
    const fnSrc = (fn) => {
      try {
        return typeof fn === 'function' ? Function.prototype.toString.call(fn) : '';
      } catch {
        return '';
      }
    };

    // Hook dVd (project header container component)
    let hdrName = window.__AGYPLUS_PROJECT_HEADER_FN_NAME__;
    let origHdr = window.__AGYPLUS_ORIG_PROJECT_HEADER_FN__;
    if (origHdr && !isProjectHeaderCompFn(origHdr, fnSrc(origHdr))) {
      hdrName = null;
      origHdr = null;
    }
    if (!origHdr || !hdrName) {
      if (
        typeof window.dVd === 'function' &&
        !window.dVd.__agyplusWrapped &&
        isProjectHeaderCompFn(window.dVd, fnSrc(window.dVd))
      ) {
        hdrName = 'dVd';
        origHdr = window.dVd;
      } else {
        for (const k of Object.getOwnPropertyNames(window)) {
          if (!MINIFIED_HOOK_KEY_RE.test(k)) continue;
          try {
            const v = window[k];
            if (typeof v !== 'function' || v.__agyplusWrapped) continue;
            if (isProjectHeaderCompFn(v, fnSrc(v))) {
              hdrName = k;
              origHdr = v;
              break;
            }
          } catch {}
        }
      }
      if (hdrName && origHdr) {
        window.__AGYPLUS_PROJECT_HEADER_FN_NAME__ = hdrName;
        window.__AGYPLUS_ORIG_PROJECT_HEADER_FN__ = origHdr;
      }
    }

    if (hdrName && typeof origHdr === 'function') {
      const wrappedHdr = function agyplusProjectHeaderWrapper(props) {
        const el = origHdr.call(this, props);
        if (ctx.state && ctx.state.nativePreviewMode) return el;
        if (!el || typeof el !== 'object' || !el.props) return el;
        const projectId = String(
          (props && (props.projectId || props.brandedProjectId)) ||
            (props &&
              props.item &&
              typeof props.item.id === 'string' &&
              props.item.id.startsWith('header-')
              ? props.item.id.slice(7)
              : '') ||
            ''
        ).trim();
        if (!projectId || RESERVED_HIDDEN_PROJECT_IDS.has(projectId)) return el;
        const projectLabel =
          props && props.item && typeof props.item.label === 'string' ? props.item.label : '';
        if (projectLabel) {
          getProjectLabelCacheMap().set(projectId, projectLabel);
        }
        const onCloseMenu =
          props && typeof props.onOpenChange === 'function'
            ? () => {
                try {
                  props.onOpenChange(false);
                } catch {}
              }
            : null;
        const nextProps = { ...el.props };
        if (Array.isArray(el.props.contextMenuItems)) {
          nextProps.contextMenuItems = injectHideProjectMenuItem(
            el.props.contextMenuItems,
            projectId,
            projectLabel,
            { onCloseMenu }
          );
        }
        if (el.props.extraActions && typeof el.props.extraActions === 'object') {
          nextProps.extraActions = tagProjectHeaderExtraActions(
            el.props.extraActions,
            projectId,
            projectLabel,
            onCloseMenu
          );
        }
        return { ...el, props: nextProps };
      };
      wrappedHdr.__agyplusWrapped = true;
      window[hdrName] = wrappedHdr;
    }

    // Hook yTd (project header menu items builder shared by right-click & kebab dropdown)
    let menuName = window.__AGYPLUS_PROJECT_MENU_FN_NAME__;
    let origMenu = window.__AGYPLUS_ORIG_PROJECT_MENU_FN__;
    if (origMenu && !isProjectMenuBuilderFn(origMenu, fnSrc(origMenu))) {
      menuName = null;
      origMenu = null;
    }
    if (!origMenu || !menuName) {
      if (
        typeof window.yTd === 'function' &&
        !window.yTd.__agyplusWrapped &&
        isProjectMenuBuilderFn(window.yTd, fnSrc(window.yTd))
      ) {
        menuName = 'yTd';
        origMenu = window.yTd;
      } else {
        for (const k of Object.getOwnPropertyNames(window)) {
          if (!MINIFIED_HOOK_KEY_RE.test(k)) continue;
          try {
            const v = window[k];
            if (typeof v !== 'function' || v.__agyplusWrapped) continue;
            if (isProjectMenuBuilderFn(v, fnSrc(v))) {
              menuName = k;
              origMenu = v;
              break;
            }
          } catch {}
        }
      }
      if (menuName && origMenu) {
        window.__AGYPLUS_PROJECT_MENU_FN_NAME__ = menuName;
        window.__AGYPLUS_ORIG_PROJECT_MENU_FN__ = origMenu;
      }
    }

    if (menuName && typeof origMenu === 'function') {
      const wrappedMenu = function agyplusProjectMenuBuilderWrapper(args) {
        const baseItems = origMenu.call(this, args);
        if (
          (ctx.state && ctx.state.nativePreviewMode) ||
          !Array.isArray(baseItems) ||
          !args ||
          !args.__agyplusProjectId
        ) {
          return baseItems;
        }
        return injectHideProjectMenuItem(
          baseItems,
          args.__agyplusProjectId,
          args.__agyplusProjectLabel || '',
          { onCloseMenu: args.__agyplusOnCloseMenu || null }
        );
      };
      wrappedMenu.__agyplusWrapped = true;
      window[menuName] = wrappedMenu;
    }

    return Boolean(hdrName && origHdr);
  } catch {
    return false;
  }
};

ctx.isConvoProjectPinned = function isConvoProjectPinned(cascadeId) {
  if (!cascadeId || !ctx.state || !Array.isArray(ctx.state.projectPinnedCascadeIds)) return false;
  return ctx.state.projectPinnedCascadeIds.includes(cascadeId);
};

ctx.toggleConvoProjectPin = function toggleConvoProjectPin(cascadeId, opts = {}) {
  if (!cascadeId) return false;
  const prev = Array.isArray(ctx.state.projectPinnedCascadeIds)
    ? ctx.state.projectPinnedCascadeIds
    : [];
  const wasPinned = prev.includes(cascadeId);
  const next = wasPinned
    ? prev.filter((id) => id !== cascadeId)
    : [cascadeId, ...prev.filter((id) => id !== cascadeId)];

  if (!wasPinned && opts && opts.isGlobalPinned && typeof opts.onGlobalPinToggle === 'function') {
    try {
      opts.onGlobalPinToggle();
    } catch {}
  }

  ctx.persistState({ projectPinnedCascadeIds: next }, true);
  ctx.applySidebarConvoLimit();
  if (typeof ctx.syncProjectPinRowIndicators === 'function') {
    ctx.syncProjectPinRowIndicators();
  }
  return !wasPinned;
};

const PROJECT_PIN_TOP_SVG_D =
  'M180-740v-60h600v60H180Zm270 580v-365.08L292.15-367.23 250-410l230-230 230 230-42.15 42.77L510-525.08V-160h-60Z';
const PROJECT_UNPIN_TOP_SVG_D =
  'M180-740v-60h600v60H180Zm300 580L250-390l42.15-42.77L450-274.92V-640h60v365.08l157.85-157.85L710-390 480-160Z';

function buildProjectPinIconElement(isProjPinned, fallbackSampleIcon) {
  const reactObj = typeof window !== 'undefined' ? window.React : null;
  const ce =
    (typeof window !== 'undefined' &&
    typeof window.__AGYPLUS_ORIG_REACT_CREATE_ELEMENT__ === 'function'
      ? window.__AGYPLUS_ORIG_REACT_CREATE_ELEMENT__
      : null) ||
    (reactObj && typeof reactObj.createElement === 'function'
      ? reactObj.createElement.bind(reactObj)
      : null);
  if (ce) {
    return ce(
      'svg',
      {
        xmlns: 'http://www.w3.org/2000/svg',
        width: 16,
        height: 16,
        viewBox: '0 -960 960 960',
        fill: 'currentColor',
        className: 'text-secondary-foreground shrink-0',
        'aria-hidden': 'true',
        'data-agyplus-icon': isProjPinned ? 'project-unpin-top' : 'project-pin-top'
      },
      ce('path', { d: isProjPinned ? PROJECT_UNPIN_TOP_SVG_D : PROJECT_PIN_TOP_SVG_D })
    );
  }
  if (fallbackSampleIcon && typeof fallbackSampleIcon === 'object') {
    return {
      ...fallbackSampleIcon,
      props: {
        ...(fallbackSampleIcon.props || {}),
        name: isProjPinned ? 'arrow_downward' : 'arrow_upward'
      }
    };
  }
  return undefined;
}

function isRedundantConvoPinWorkspaceItem(it) {
  if (!it || typeof it !== 'object') return false;
  return it.id === 'pin-workspace' || it.testId === 'conversation-pin-workspace-menu-item';
}

ctx.syncProjectPinRowIndicators = function syncProjectPinRowIndicators() {
  if (ctx.state && ctx.state.nativePreviewMode) return;
  const rows = document.querySelectorAll('[data-testid="conversation-row-sidebar"][data-cascade-id]');
  const labelText = ctx.state && ctx.state.language === 'en-US' ? 'Pinned in Project' : '项目内置顶';
  const badgeSvgHtml = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 -960 960 960" fill="currentColor" class="shrink-0" aria-hidden="true"><path d="${PROJECT_PIN_TOP_SVG_D}"/></svg>`;
  rows.forEach((row) => {
    const cid = row.getAttribute('data-cascade-id');
    const isGlobalPinned = row.getAttribute('data-pinned') === 'true';
    const isProjPinned = Boolean(cid && !isGlobalPinned && ctx.isConvoProjectPinned(cid));
    const desiredAttr = isProjPinned ? 'true' : 'false';
    if (row.getAttribute('data-agyplus-project-pinned') !== desiredAttr) {
      row.setAttribute('data-agyplus-project-pinned', desiredAttr);
    }

    const actionsWrap = row.querySelector('.agy-row-actions');
    const statusWrap = actionsWrap && actionsWrap.nextElementSibling ? actionsWrap.nextElementSibling : null;
    if (!statusWrap) return;

    const existing = statusWrap.querySelector('[data-agyplus-ext="project-pin-indicator"]');
    if (isProjPinned) {
      if (!existing) {
        const badge = document.createElement('span');
        badge.setAttribute('data-agyplus-ext', 'project-pin-indicator');
        badge.setAttribute('data-agyplus-icon-v', '2');
        badge.setAttribute('aria-label', labelText);
        badge.title = labelText;
        badge.innerHTML = badgeSvgHtml;
        statusWrap.insertBefore(badge, statusWrap.firstChild);
      } else {
        if (existing.title !== labelText) {
          existing.title = labelText;
          existing.setAttribute('aria-label', labelText);
        }
        if (existing.getAttribute('data-agyplus-icon-v') !== '2') {
          existing.setAttribute('data-agyplus-icon-v', '2');
          existing.innerHTML = badgeSvgHtml;
        }
      }
    } else if (existing) {
      existing.remove();
    }
  });
};

function buildProjectPinMenuItem(cascadeId, baseItems, opts) {
  const isProjPinned = ctx.isConvoProjectPinned(cascadeId);
  const pinIdx = Array.isArray(baseItems) ? baseItems.findIndex((it) => it && it.id === 'pin') : -1;
  const sampleIcon =
    (pinIdx !== -1 && baseItems[pinIdx] && baseItems[pinIdx].icon) ||
    (Array.isArray(baseItems) && baseItems[0] && baseItems[0].icon) ||
    null;
  const iconEl = buildProjectPinIconElement(isProjPinned, sampleIcon);

  const globalPinItem = pinIdx !== -1 ? baseItems[pinIdx] : null;
  const globalPinLabel = String((globalPinItem && globalPinItem.label) || '').trim();
  const globalPinIconName = String(globalPinItem?.icon?.props?.name || '').trim().toLowerCase();
  let domGlobalPinned = false;
  try {
    if (cascadeId && typeof document !== 'undefined' && typeof document.querySelector === 'function') {
      const safeCid = String(cascadeId).replace(/["\\]/g, '\\$&');
      const rowEl = document.querySelector(
        `[data-testid="conversation-row-sidebar"][data-cascade-id="${safeCid}"]`
      );
      if (rowEl && rowEl.getAttribute('data-pinned') === 'true') {
        domGlobalPinned = true;
      }
    }
  } catch {}
  const isGlobalPinned = Boolean(
    (opts && opts.isPinned === true) ||
      domGlobalPinned ||
      globalPinIconName === 'keep_off' ||
      /^(unpin|取消置顶|取消固定)/i.test(globalPinLabel)
  );

  return {
    id: 'agyplus-project-pin',
    cascadeId,
    label:
      ctx.state && ctx.state.language === 'en-US'
        ? isProjPinned
          ? 'Unpin in Project'
          : 'Pin in Project'
        : isProjPinned
        ? '取消项目内置顶'
        : '项目内置顶',
    icon: iconEl,
    testId: 'conversation-project-pin-menu-item',
    onClick: (ev) => {
      if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
      const globalToggleFn =
        (opts && typeof opts.onPinClick === 'function' && opts.onPinClick) ||
        (globalPinItem && typeof globalPinItem.onClick === 'function' && globalPinItem.onClick) ||
        null;
      ctx.toggleConvoProjectPin(cascadeId, {
        isGlobalPinned,
        onGlobalPinToggle: isGlobalPinned && globalToggleFn ? () => globalToggleFn(ev) : null
      });
    }
  };
}

function refreshProjectPinItemsInList(items, fallbackCascadeId) {
  if (!Array.isArray(items)) return items;
  if (ctx.state && ctx.state.nativePreviewMode) {
    return items.filter((it) => !it || it.id !== 'agyplus-project-pin');
  }
  const hasConvoAction = items.some(
    (it) =>
      it &&
      (it.testId === 'conversation-rename-menu-item' ||
        it.testId === 'conversation-pin-menu-item' ||
        it.testId === 'conversation-delete-menu-item' ||
        it.testId === 'conversation-pin-workspace-menu-item' ||
        it.id === 'agyplus-project-pin')
  );
  let list = hasConvoAction
    ? items.filter((it) => !isRedundantConvoPinWorkspaceItem(it))
    : items.slice();

  if (
    hasConvoAction &&
    fallbackCascadeId &&
    !list.some((it) => it && it.id === 'agyplus-project-pin')
  ) {
    const pinIdx = list.findIndex((it) => it && it.id === 'pin');
    const renameIdx = list.findIndex((it) => it && it.id === 'rename');
    const insertIdx = (pinIdx !== -1 ? pinIdx : renameIdx !== -1 ? renameIdx : 0) + 1;
    list.splice(insertIdx, 0, buildProjectPinMenuItem(fallbackCascadeId, list, null));
  }

  return list.map((it) => {
    if (!it || typeof it !== 'object') return it;
    if (it.id === 'agyplus-project-pin' && it.cascadeId) {
      const isProjPinned = ctx.isConvoProjectPinned(it.cascadeId);
      const nextLabel =
        ctx.state && ctx.state.language === 'en-US'
          ? isProjPinned
            ? 'Unpin in Project'
            : 'Pin in Project'
          : isProjPinned
          ? '取消项目内置顶'
          : '项目内置顶';
      const nextIcon = buildProjectPinIconElement(isProjPinned, it.icon);
      return { ...it, label: nextLabel, icon: nextIcon };
    }
    return it;
  });
}

const MINIFIED_HOOK_KEY_RE = /^[A-Za-z_$][A-Za-z0-9_$]{0,4}$/;

function isCtxMenuBuilderFn(v, s) {
  return (
    typeof v === 'function' &&
    v.length >= 2 &&
    s.length < 2400 &&
    s.includes('-sub') &&
    (s.includes('.submenu=') || s.includes('accelerator:')) &&
    !s.includes('custom-context-menu')
  );
}

function isUnreadSelectorFn(v, s) {
  return (
    typeof v === 'function' &&
    v.length >= 3 &&
    v.length <= 6 &&
    s.length > 40 &&
    s.length < 1800 &&
    s.includes('markedAsUnread') &&
    (s.includes('serverUnread') ||
      s.includes('archived') ||
      (s.includes('summaries[') && s.includes('notFullyIdle')))
  );
}

function isUnreadSummaryFn(v, s) {
  return (
    typeof v === 'function' &&
    v.length === 2 &&
    s.length > 30 &&
    s.length < 1500 &&
    s.includes('markedAsUnread') &&
    !s.includes('serverUnread') &&
    !s.includes('summaries[') &&
    (s.includes('lastModifiedTime') || s.includes('lastUserInputTime')) &&
    (s.includes('seconds') || s.includes('nanos'))
  );
}

function isConvoMenuFn(v, s) {
  return (
    typeof v === 'function' &&
    s.includes('conversation-rename-menu-item') &&
    (s.includes('conversation-pin-menu-item') || s.includes('conversation-delete-menu-item'))
  );
}

ctx.resolveHostHooks = function resolveHostHooks(forceRescan = false) {
  const cache =
    !forceRescan && window.__AGYPLUS_HOST_HOOKS__ && typeof window.__AGYPLUS_HOST_HOOKS__ === 'object'
      ? window.__AGYPLUS_HOST_HOOKS__
      : { RYa: null, Qcb: null, Pcb: null, IDc: null, scannedAt: 0 };

  const fnSrc = (fn) => {
    try {
      return typeof fn === 'function' ? Function.prototype.toString.call(fn) : '';
    } catch {
      return '';
    }
  };

  // Validate previously cached entries against strict behavioral signatures (and captured real names)
  if (
    cache.RYa &&
    (!cache.RYa.fn ||
      !isCtxMenuBuilderFn(cache.RYa.fn, fnSrc(cache.RYa.fn)) ||
      (window.__AGYPLUS_CTX_MENU_BUILDER_NAME__ &&
        cache.RYa.name !== window.__AGYPLUS_CTX_MENU_BUILDER_NAME__))
  ) {
    cache.RYa = null;
  }
  if (cache.Qcb && (!cache.Qcb.fn || !isUnreadSelectorFn(cache.Qcb.fn, fnSrc(cache.Qcb.fn)))) {
    cache.Qcb = null;
  }
  if (cache.Pcb && (!cache.Pcb.fn || !isUnreadSummaryFn(cache.Pcb.fn, fnSrc(cache.Pcb.fn)))) {
    cache.Pcb = null;
  }
  if (
    cache.IDc &&
    (!cache.IDc.fn ||
      !isConvoMenuFn(cache.IDc.fn, fnSrc(cache.IDc.fn)) ||
      (window.__AGYPLUS_CONVO_MENU_FN_NAME__ &&
        cache.IDc.name !== window.__AGYPLUS_CONVO_MENU_FN_NAME__))
  ) {
    cache.IDc = null;
  }

  // Restore already-wrapped originals by their real captured global name first
  if (
    !cache.RYa &&
    window.__AGYPLUS_CTX_MENU_BUILDER_NAME__ &&
    typeof window.__AGYPLUS_ORIG_CTX_MENU_BUILDER__ === 'function' &&
    isCtxMenuBuilderFn(
      window.__AGYPLUS_ORIG_CTX_MENU_BUILDER__,
      fnSrc(window.__AGYPLUS_ORIG_CTX_MENU_BUILDER__)
    )
  ) {
    cache.RYa = {
      name: window.__AGYPLUS_CTX_MENU_BUILDER_NAME__,
      fn: window.__AGYPLUS_ORIG_CTX_MENU_BUILDER__
    };
  }
  if (
    !cache.IDc &&
    window.__AGYPLUS_CONVO_MENU_FN_NAME__ &&
    typeof window.__AGYPLUS_ORIG_CONVO_MENU_FN__ === 'function' &&
    isConvoMenuFn(window.__AGYPLUS_ORIG_CONVO_MENU_FN__, fnSrc(window.__AGYPLUS_ORIG_CONVO_MENU_FN__))
  ) {
    cache.IDc = {
      name: window.__AGYPLUS_CONVO_MENU_FN_NAME__,
      fn: window.__AGYPLUS_ORIG_CONVO_MENU_FN__
    };
  }

  // Fast-path checks on historical identifier hints (strictly verified against own source only)
  if (!cache.RYa && typeof window.RYa === 'function' && !window.RYa.__agyplusWrapped) {
    if (isCtxMenuBuilderFn(window.RYa, fnSrc(window.RYa))) {
      cache.RYa = { name: 'RYa', fn: window.RYa };
    }
  }
  if (!cache.Qcb && typeof window.Qcb === 'function' && !window.Qcb.__agyplusWrapped) {
    if (isUnreadSelectorFn(window.Qcb, fnSrc(window.Qcb))) {
      cache.Qcb = { name: 'Qcb', fn: window.Qcb };
    }
  }
  if (!cache.Pcb && typeof window.Pcb === 'function' && !window.Pcb.__agyplusWrapped) {
    if (isUnreadSummaryFn(window.Pcb, fnSrc(window.Pcb))) {
      cache.Pcb = { name: 'Pcb', fn: window.Pcb };
    }
  }
  if (!cache.IDc && typeof window.IDc === 'function' && !window.IDc.__agyplusWrapped) {
    if (isConvoMenuFn(window.IDc, fnSrc(window.IDc))) {
      cache.IDc = { name: 'IDc', fn: window.IDc };
    }
  }

  const allResolved = cache.RYa && cache.Qcb && cache.Pcb && cache.IDc;
  const now = Date.now();
  if (!allResolved && (forceRescan || now - (cache.scannedAt || 0) > 4000)) {
    cache.scannedAt = now;
    try {
      for (const k of Object.getOwnPropertyNames(window)) {
        if (!MINIFIED_HOOK_KEY_RE.test(k)) continue;
        let v;
        try {
          v = window[k];
        } catch {
          continue;
        }
        if (typeof v !== 'function' || v.__agyplusWrapped) continue;
        const s = fnSrc(v);
        if (!s || s.length > 8500) continue;

        if (!cache.RYa && isCtxMenuBuilderFn(v, s)) {
          cache.RYa = { name: k, fn: v };
        } else if (!cache.Qcb && isUnreadSelectorFn(v, s)) {
          cache.Qcb = { name: k, fn: v };
        } else if (!cache.Pcb && isUnreadSummaryFn(v, s)) {
          cache.Pcb = { name: k, fn: v };
        } else if (!cache.IDc && isConvoMenuFn(v, s)) {
          cache.IDc = { name: k, fn: v };
        }

        if (cache.RYa && cache.Qcb && cache.Pcb && cache.IDc) break;
      }
    } catch {}
  }

  window.__AGYPLUS_HOST_HOOKS__ = cache;
  return cache;
};

function enrichConversationMenuItems(baseItems, cascadeId, opts) {
  if (
    (ctx.state && ctx.state.nativePreviewMode) ||
    !Array.isArray(baseItems) ||
    !cascadeId ||
    (opts && opts.isArchived)
  ) {
    return baseItems;
  }
  const hasConvoAction = baseItems.some(
    (it) =>
      it &&
      (it.testId === 'conversation-rename-menu-item' ||
        it.testId === 'conversation-pin-menu-item' ||
        it.testId === 'conversation-delete-menu-item' ||
        it.id === 'rename' ||
        it.id === 'pin')
  );
  if (!hasConvoAction) return baseItems;
  const cloned = baseItems
    .filter((it) => !isRedundantConvoPinWorkspaceItem(it))
    .map((it) => {
    if (
      it &&
      it.id === 'pin' &&
      typeof it.onClick === 'function' &&
      !it.onClick.__agyplusPinWrapped
    ) {
      const origPinClick = it.onClick;
      const wrappedPinClick = function (ev) {
        if (ctx.isConvoProjectPinned(cascadeId)) {
          const next = (ctx.state.projectPinnedCascadeIds || []).filter((id) => id !== cascadeId);
          ctx.persistState({ projectPinnedCascadeIds: next }, true);
          setTimeout(() => {
            ctx.applySidebarConvoLimit();
            ctx.syncProjectPinRowIndicators();
          }, 0);
        }
        return origPinClick.call(this, ev);
      };
      wrappedPinClick.__agyplusPinWrapped = true;
      return { ...it, onClick: wrappedPinClick };
    }
    return it;
  });

  if (!cloned.some((it) => it && it.id === 'agyplus-project-pin')) {
    const pinIdx = cloned.findIndex((it) => it && it.id === 'pin');
    const renameIdx = cloned.findIndex((it) => it && it.id === 'rename');
    const insertIdx = (pinIdx !== -1 ? pinIdx : renameIdx !== -1 ? renameIdx : 0) + 1;
    cloned.splice(insertIdx, 0, buildProjectPinMenuItem(cascadeId, cloned, opts));
  }
  return refreshProjectPinItemsInList(cloned, cascadeId);
}

ctx.installConvoProjectPinMenuHook = function installConvoProjectPinMenuHook() {
  try {
    const resolvedHooks = ctx.resolveHostHooks();
    let idcName = window.__AGYPLUS_CONVO_MENU_FN_NAME__;
    let origIdc = window.__AGYPLUS_ORIG_CONVO_MENU_FN__;
    if (!origIdc || !idcName) {
      if (resolvedHooks.IDc && typeof resolvedHooks.IDc.fn === 'function') {
        idcName = resolvedHooks.IDc.name;
        origIdc = resolvedHooks.IDc.fn;
      }
      if (idcName && origIdc) {
        window.__AGYPLUS_CONVO_MENU_FN_NAME__ = idcName;
        window.__AGYPLUS_ORIG_CONVO_MENU_FN__ = origIdc;
      }
    }

    if (idcName && typeof origIdc === 'function') {
      const wrappedIdc = function agyplusConvoMenuHookWrapper(cascadeId, opts) {
        const baseItems = origIdc.call(this, cascadeId, opts);
        return enrichConversationMenuItems(baseItems, cascadeId, opts);
      };
      wrappedIdc.__agyplusWrapped = true;
      window[idcName] = wrappedIdc;
    }

    // Hook Qx (context menu resolver at right-click event time)
    let qxName = window.__AGYPLUS_QX_FN_NAME__;
    let origQx = window.__AGYPLUS_ORIG_QX_FN__;
    if (!origQx || !qxName) {
      if (
        typeof window.Qx === 'function' &&
        !window.Qx.__agyplusWrapped &&
        Function.prototype.toString.call(window.Qx).includes('.onClick??')
      ) {
        qxName = 'Qx';
        origQx = window.Qx;
      } else {
        for (const k of Object.getOwnPropertyNames(window)) {
          try {
            const v = window[k];
            if (typeof v === 'function' && !v.__agyplusWrapped) {
              const s = Function.prototype.toString.call(v);
              if (s.includes('.onClick??') && s.includes('.disabled??')) {
                qxName = k;
                origQx = v;
                break;
              }
            }
          } catch {}
        }
      }
      if (qxName && origQx) {
        window.__AGYPLUS_QX_FN_NAME__ = qxName;
        window.__AGYPLUS_ORIG_QX_FN__ = origQx;
      }
    }
    if (qxName && typeof origQx === 'function') {
      const wrappedQx = function agyplusQxWrapper(a, b) {
        const res = origQx.call(this, a, b);
        if (!Array.isArray(res)) return res;
        if (ctx.state && ctx.state.nativePreviewMode) {
          return res.filter(
            (it) => !it || (it.id !== 'agyplus-project-pin' && it.id !== 'agyplus-hide-project')
          );
        }
        let fallbackCid = null;
        let fallbackProjectInfo = null;
        try {
          const targetEl = b && b.target && b.target.nodeType === 1 ? b.target : null;
          const rowEl = targetEl && targetEl.closest ? targetEl.closest('[data-cascade-id]') : null;
          if (rowEl) fallbackCid = rowEl.getAttribute('data-cascade-id');
          if (!fallbackCid && targetEl) {
            fallbackProjectInfo = resolveProjectInfoFromTarget(targetEl);
          }
        } catch {}
        return refreshHideProjectItemsInList(
          refreshProjectPinItemsInList(res, fallbackCid),
          fallbackProjectInfo
        );
      };
      wrappedQx.__agyplusWrapped = true;
      window[qxName] = wrappedQx;
    }

    // Hook p4 (kebab dropdown menu item renderer)
    let p4Name = window.__AGYPLUS_P4_FN_NAME__;
    let origP4 = window.__AGYPLUS_ORIG_P4_FN__;
    if (!origP4 || !p4Name) {
      if (
        typeof window.p4 === 'function' &&
        !window.p4.__agyplusWrapped &&
        Function.prototype.toString.call(window.p4).includes('min-w-[180px]')
      ) {
        p4Name = 'p4';
        origP4 = window.p4;
      } else {
        for (const k of Object.getOwnPropertyNames(window)) {
          if (!MINIFIED_HOOK_KEY_RE.test(k)) continue;
          try {
            const v = window[k];
            if (typeof v === 'function' && v.length === 1 && !v.__agyplusWrapped) {
              const s = Function.prototype.toString.call(v);
              if (s.length < 3500 && s.includes('min-w-[180px]') && s.includes('.items')) {
                p4Name = k;
                origP4 = v;
                break;
              }
            }
          } catch {}
        }
      }
      if (p4Name && origP4) {
        window.__AGYPLUS_P4_FN_NAME__ = p4Name;
        window.__AGYPLUS_ORIG_P4_FN__ = origP4;
      }
    }
    if (p4Name && typeof origP4 === 'function') {
      const wrappedP4 = function agyplusP4Wrapper(props) {
        if (props && Array.isArray(props.items)) {
          return origP4.call(this, {
            ...props,
            items: refreshHideProjectItemsInList(refreshProjectPinItemsInList(props.items, null), null)
          });
        }
        return origP4.call(this, props);
      };
      wrappedP4.__agyplusWrapped = true;
      window[p4Name] = wrappedP4;
    }
  } catch {}
};

const WCV_HOLE_ANCESTOR_ATTRS = [
  'data-has-browser-hole',
  'data-has-drawer-browser-hole',
  'data-has-three-layer-browser-hole'
];

ctx.getActiveCascadeId = function getActiveCascadeId(st) {
  try {
    const cs = st && st.conversation && st.conversation.convoState;
    if (cs && typeof cs === 'object') {
      if (cs.type === 'subagent') {
        const subId = cs.parentConversationId || cs.childConversationId || cs.cascadeId;
        if (subId) return String(subId);
      }
      if (cs.cascadeId) return String(cs.cascadeId);
    }
  } catch {}
  try {
    const pathStr = (typeof location !== 'undefined' && location.pathname) || '';
    const m = pathStr.match(/\/c\/([a-f0-9-]{16,})/i);
    if (m && m[1]) return m[1];
  } catch {}
  return '';
};

// Reconcile orphaned WCV browser-hole attributes so labs (split/aux panes) never leave transparent panes over #050507 backdrop
ctx.reconcileWcvBrowserHoles = function reconcileWcvBrowserHoles(graceMs = 600) {
  try {
    if (typeof document === 'undefined') return 0;
    const now = Date.now();
    const validAncestors = new Set();
    const holeEls = document.querySelectorAll('[data-browser-hole]:not([data-browser-hole="false"])');
    for (let i = 0; i < holeEls.length; i += 1) {
      const h = holeEls[i];
      if (!h || !h.isConnected) continue;
      let isVisible = true;
      try {
        if (typeof h.getBoundingClientRect === 'function') {
          const rect = h.getBoundingClientRect();
          if (rect.width <= 1 || rect.height <= 1) isVisible = false;
        }
        if (isVisible && typeof getComputedStyle === 'function') {
          const cs = getComputedStyle(h);
          if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) isVisible = false;
        }
      } catch {}
      if (!isVisible) continue;
      let cur = h;
      while (cur && cur.nodeType === 1) {
        validAncestors.add(cur);
        if (cur === document.body) break;
        cur = cur.parentElement;
      }
    }

    const candidates = new Set();
    const marked = document.querySelectorAll(
      '[data-has-browser-hole], [data-has-drawer-browser-hole], [data-has-three-layer-browser-hole]'
    );
    for (let i = 0; i < marked.length; i += 1) candidates.add(marked[i]);
    if (document.body) {
      for (const attr of WCV_HOLE_ANCESTOR_ATTRS) {
        if (document.body.hasAttribute && document.body.hasAttribute(attr)) {
          candidates.add(document.body);
          break;
        }
      }
    }

    let cleaned = 0;
    const waitMs = Math.max(0, Number(graceMs) || 0);
    for (const el of candidates) {
      if (!el || !el.removeAttribute) continue;
      if (validAncestors.has(el)) {
        if (el.__agyplusOrphanHoleSince) delete el.__agyplusOrphanHoleSince;
        continue;
      }
      if (waitMs > 0) {
        if (!el.__agyplusOrphanHoleSince) {
          el.__agyplusOrphanHoleSince = now;
          continue;
        }
        if (now - el.__agyplusOrphanHoleSince < waitMs) {
          continue;
        }
      }
      let removedAny = false;
      for (const attr of WCV_HOLE_ANCESTOR_ATTRS) {
        if (!el.hasAttribute || el.hasAttribute(attr)) {
          el.removeAttribute(attr);
          removedAny = true;
        }
      }
      if (el.__agyplusOrphanHoleSince) delete el.__agyplusOrphanHoleSince;
      if (removedAny) cleaned += 1;
    }
    return cleaned;
  } catch {
    return 0;
  }
};

function getLocalReadFloorMap() {
  if (!(window.__AGYPLUS_LOCAL_READ_FLOORS__ instanceof Map)) {
    window.__AGYPLUS_LOCAL_READ_FLOORS__ = new Map();
  }
  return window.__AGYPLUS_LOCAL_READ_FLOORS__;
}

function readTimestampSeconds(ts) {
  if (!ts || typeof ts !== 'object') return 0;
  const sec = Number(ts.seconds != null ? ts.seconds : 0);
  if (!Number.isFinite(sec) || sec <= 0) return 0;
  const nanos = Number(ts.nanos != null ? ts.nanos : 0);
  return Number.isFinite(nanos) && nanos > 0 ? sec + Math.round(nanos / 1e6) / 1000 : sec;
}

ctx.recordLocalReadFloor = function recordLocalReadFloor(cid, summary) {
  if (!cid) return;
  const modSec = Number(
    summary && summary.lastModifiedTime && summary.lastModifiedTime.seconds != null
      ? summary.lastModifiedTime.seconds
      : 0
  );
  const modNanos = Number(
    summary && summary.lastModifiedTime && summary.lastModifiedTime.nanos != null
      ? summary.lastModifiedTime.nanos
      : 0
  );
  const safeModSec = Number.isFinite(modSec) ? modSec : 0;
  const floorSec = Math.max(Date.now() / 1000, safeModSec > 0 ? safeModSec + 1 : 0);
  getLocalReadFloorMap().set(String(cid), {
    modSec: safeModSec,
    modNanos: Number.isFinite(modNanos) ? modNanos : 0,
    floorSec,
    markedAt: Date.now()
  });
};

ctx.getEffectiveLocalViewedSec = function getEffectiveLocalViewedSec(cid, summary, rawLocalViewedSec) {
  const baseSec = Number(rawLocalViewedSec) || 0;
  if (!cid) return baseSec;
  const map = getLocalReadFloorMap();
  const key = String(cid);
  const rec = map.get(key);
  if (!rec) return baseSec;
  if (summary && summary.annotations && summary.annotations.markedAsUnread === true) {
    map.delete(key);
    return baseSec;
  }
  if (summary && summary.lastModifiedTime) {
    const curModSec = Number(summary.lastModifiedTime.seconds != null ? summary.lastModifiedTime.seconds : 0);
    const curModNanos = Number(summary.lastModifiedTime.nanos != null ? summary.lastModifiedTime.nanos : 0);
    if (
      (Number.isFinite(curModSec) && curModSec !== rec.modSec) ||
      (Number.isFinite(curModNanos) && curModNanos !== rec.modNanos)
    ) {
      map.delete(key);
      return baseSec;
    }
  }
  return Math.max(baseSec, rec.floorSec || 0);
};

// Unified unread evaluator: uses signature-verified host hooks + native-equivalent pure-JS fallback
// (never falls back to unverified raw minified window symbols like window.Qcb / window.Pcb)
ctx.isConversationUnread = function isConversationUnread(st, cid, fallbackSummary, opts = {}) {
  if (!cid) return false;
  const traj = st && st.trajectorySummaries;
  const summaries = (traj && traj.summaries) || {};
  const indexes = (traj && traj.indexes) || {};
  const sum = summaries[cid] || fallbackSummary;
  if (!sum) return false;
  if (sum.annotations && (sum.annotations.archived || sum.annotations.deleted)) return false;
  if (
    sum.trajectoryMetadata &&
    sum.trajectoryMetadata.sourceMetadata &&
    sum.trajectoryMetadata.sourceMetadata.hideFromConversationList
  ) {
    return false;
  }
  if (indexes.topLevel && !indexes.topLevel[cid]) return false;

  const localTimes = (st && st.conversation && st.conversation.localLastViewedTimes) || {};
  const activeCid =
    opts && opts.activeCid !== undefined ? opts.activeCid : ctx.getActiveCascadeId(st) || null;
  const hasFocus =
    opts && opts.hasFocus !== undefined
      ? Boolean(opts.hasFocus)
      : typeof document.hasFocus === 'function'
      ? document.hasFocus()
      : true;
  const effectiveLocalSec = ctx.getEffectiveLocalViewedSec(cid, sum, localTimes[cid]);
  const localArg = effectiveLocalSec > 0 ? effectiveLocalSec : undefined;

  const hostHooks = opts && opts.hostHooks ? opts.hostHooks : ctx.resolveHostHooks();
  const qcbFn = hostHooks && hostHooks.Qcb && typeof hostHooks.Qcb.fn === 'function' ? hostHooks.Qcb.fn : null;
  const pcbFn = hostHooks && hostHooks.Pcb && typeof hostHooks.Pcb.fn === 'function' ? hostHooks.Pcb.fn : null;

  if (qcbFn && traj && traj.summaries && traj.summaries[cid]) {
    try {
      return Boolean(qcbFn(traj, cid, cid === activeCid, localArg, hasFocus));
    } catch {}
  }

  if (sum.notFullyIdle) return false;
  if (sum.annotations && sum.annotations.markedAsUnread) return true;
  if (cid === activeCid && hasFocus) return false;
  if (indexes.serverUnread && !indexes.serverUnread[cid]) return false;

  if (pcbFn) {
    try {
      return Boolean(pcbFn(sum, localArg));
    } catch {}
  }

  const modSec = Number(
    sum.lastModifiedTime && sum.lastModifiedTime.seconds != null ? sum.lastModifiedTime.seconds : 0
  );
  if (!Number.isFinite(modSec) || modSec <= 0) return false;
  const lastViewSec = readTimestampSeconds(sum.annotations && sum.annotations.lastUserViewTime);
  if (!(modSec > lastViewSec)) return false;
  return modSec > effectiveLocalSec;
};

ctx.collectUnreadConversations = function collectUnreadConversations(groups) {
  const unreadSet = new Set();
  const unreadItems = [];
  if (!ctx.state || ctx.state.unreadSectionTopEnabled === false) {
    return { unreadSet, unreadItems };
  }
  let st = null;
  try {
    const { store } = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : {};
    if (store && typeof store.getState === 'function') st = store.getState();
  } catch {}
  const summaries = (st && st.trajectorySummaries && st.trajectorySummaries.summaries) || {};
  const activeCid = ctx.getActiveCascadeId(st) || null;
  const hasFocus = typeof document.hasFocus === 'function' ? document.hasFocus() : true;
  const hostHooks = ctx.resolveHostHooks();
  const evalOpts = { activeCid, hasFocus, hostHooks };

  if (Array.isArray(groups)) {
    for (const g of groups) {
      if (!g || g.id !== 'standalone' || !Array.isArray(g.items)) continue;
      for (const item of g.items) {
        if (!item || !item.cascadeId || unreadSet.has(item.cascadeId)) continue;
        if (ctx.isConversationUnread(st, item.cascadeId, item.summary, evalOpts)) {
          unreadSet.add(item.cascadeId);
          unreadItems.push(item);
        }
      }
    }
  }

  unreadItems.sort((x, y) => {
    const sx = Number((summaries[x.cascadeId] || x.summary)?.lastModifiedTime?.seconds || 0);
    const sy = Number((summaries[y.cascadeId] || y.summary)?.lastModifiedTime?.seconds || 0);
    return sy - sx;
  });

  return { unreadSet, unreadItems };
};

ctx.ensureUnreadStoreSubscription = function ensureUnreadStoreSubscription() {
  if (ctx._unreadStoreSubscribed) return;
  const { store } = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : {};
  if (!store || typeof store.subscribe !== 'function') return;
  ctx._unreadStoreSubscribed = true;

  if (typeof window.__AGYPLUS_UNREAD_STORE_UNSUB__ === 'function') {
    try {
      window.__AGYPLUS_UNREAD_STORE_UNSUB__();
    } catch {}
  }
  if (typeof window.__AGYPLUS_UNREAD_FOCUS_HANDLER__ === 'function') {
    window.removeEventListener('focus', window.__AGYPLUS_UNREAD_FOCUS_HANDLER__);
  }

  let lastUnreadSig = null;
  let debounceTimer = null;

  const computeSig = () => {
    try {
      const st = store.getState();
      if (!st || !st.trajectorySummaries || !st.trajectorySummaries.summaries) return '';
      const summaries = st.trajectorySummaries.summaries;
      const activeCid = ctx.getActiveCascadeId(st) || null;
      const hasFocus = typeof document.hasFocus === 'function' ? document.hasFocus() : true;
      const hostHooks = ctx.resolveHostHooks();
      const evalOpts = { activeCid, hasFocus, hostHooks };
      const indexes = st.trajectorySummaries.indexes || {};
      const ids = [];
      for (const cid of Object.keys(summaries)) {
        const sum = summaries[cid];
        if (!sum || (sum.annotations && (sum.annotations.archived || sum.annotations.deleted))) continue;
        if (ctx.isConversationUnread(st, cid, sum, evalOpts)) {
          ids.push(`u:${cid}`);
        }
        if (!sum.killed) {
          const wLen = Array.isArray(sum.waitingSteps) ? sum.waitingSteps.length : 0;
          if (wLen > 0 || (indexes.hasWaitingSteps && indexes.hasWaitingSteps[cid])) {
            const firstTool =
              (wLen > 0 &&
                sum.waitingSteps[0] &&
                sum.waitingSteps[0].step &&
                sum.waitingSteps[0].step.metadata &&
                sum.waitingSteps[0].step.metadata.toolCall &&
                sum.waitingSteps[0].step.metadata.toolCall.name) ||
              '';
            ids.push(`w:${cid}:${wLen}:${firstTool}`);
          }
          if (sum.status === 2 || sum.status === 3 || sum.status === 4 || sum.notFullyIdle) {
            ids.push(
              `s:${cid}:${sum.status || 0}:${sum.notFullyIdle ? 1 : 0}:${sum.backgroundTaskCount || 0}`
            );
          }
        }
      }
      ids.sort();
      return ids.join(',');
    } catch {
      return '';
    }
  };

  lastUnreadSig = computeSig();

  const checkAndRefresh = () => {
    const nextSig = computeSig();
    if (nextSig !== lastUnreadSig) {
      lastUnreadSig = nextSig;
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        if (typeof ctx.refreshSidebarConvoList === 'function') {
          ctx.refreshSidebarConvoList();
        }
        if (typeof ctx.syncSidebarStatusMonitorBar === 'function') {
          ctx.syncSidebarStatusMonitorBar();
        }
      }, 120);
    }
  };

  const rawUnsub = store.subscribe(checkAndRefresh);
  window.__AGYPLUS_UNREAD_STORE_UNSUB__ = () => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (typeof rawUnsub === 'function') rawUnsub();
  };
  window.__AGYPLUS_UNREAD_FOCUS_HANDLER__ = checkAndRefresh;
  window.addEventListener('focus', checkAndRefresh);
};

function isLegacyGlobalHookName(name) {
  return typeof name === 'string' && name.length > 0 && !name.includes(':');
}

function transformSidebarFlatItems(rawItems, effectiveInput, opts = {}) {
  const a = effectiveInput;
  if (!a || !Array.isArray(rawItems)) return rawItems;
  if (a.variant !== 'history' && a.groupBy !== 'none' && a.groupBy !== 'status') {
    recordSidebarProjectsSnapshot(a.groups, a.pinnedWorkspaces);
  }
  if (ctx.state && ctx.state.nativePreviewMode) {
    return rawItems;
  }

  let r = rawItems;
  let effectiveGroups = Array.isArray(a.groups) ? a.groups : null;
  let allProjectsHidden = Boolean(opts.allProjectsHidden);

  if (opts.filterHiddenInOutput && a.variant !== 'history' && a.groupBy !== 'status') {
    const hiddenProjectList = Array.isArray(ctx.state && ctx.state.hiddenProjectIds)
      ? ctx.state.hiddenProjectIds
      : [];
    const hiddenProjectSet = new Set(hiddenProjectList);
    if (hiddenProjectSet.size > 0) {
      const rawGroups = Array.isArray(a.groups) ? a.groups : [];
      const rawPinnedWs = Array.isArray(a.pinnedWorkspaces) ? a.pinnedWorkspaces : null;
      const rawHasProjectGroups =
        (a.groupBy !== 'none' &&
          rawGroups.some((g) => g && g.id && !RESERVED_HIDDEN_PROJECT_IDS.has(g.id))) ||
        Boolean(rawPinnedWs && rawPinnedWs.length > 0);
      const filteredGroups =
        a.groupBy !== 'none'
          ? rawGroups.filter(
              (g) => !g || !g.id || RESERVED_HIDDEN_PROJECT_IDS.has(g.id) || !hiddenProjectSet.has(g.id)
            )
          : rawGroups;
      const filteredPinnedWs = rawPinnedWs
        ? rawPinnedWs.filter(
            (w) => !w || !w.id || RESERVED_HIDDEN_PROJECT_IDS.has(w.id) || !hiddenProjectSet.has(w.id)
          )
        : null;
      const didFilter =
        filteredGroups.length !== rawGroups.length ||
        Boolean(rawPinnedWs && filteredPinnedWs.length !== rawPinnedWs.length);
      if (didFilter) {
        effectiveGroups = filteredGroups;
        const effectiveHasProjectGroups =
          (a.groupBy !== 'none' &&
            filteredGroups.some((g) => g && g.id && !RESERVED_HIDDEN_PROJECT_IDS.has(g.id))) ||
          Boolean(filteredPinnedWs && filteredPinnedWs.length > 0);
        allProjectsHidden = rawHasProjectGroups && !effectiveHasProjectGroups;
        r = r.filter((item) => {
          if (!item || typeof item !== 'object') return true;
          const idStr = typeof item.id === 'string' ? item.id : '';
          if (item.type === 'header' && idStr.startsWith('header-') && hiddenProjectSet.has(idStr.slice(7))) {
            return false;
          }
          if (
            (item.type === 'row' || item.type === 'show-more' || item.type === 'empty-placeholder') &&
            ((item.groupId && hiddenProjectSet.has(item.groupId)) ||
              (item.folderId && hiddenProjectSet.has(item.folderId)))
          ) {
            return false;
          }
          if (item.type === 'spacer' && idStr.startsWith('spacer-') && hiddenProjectSet.has(idStr.slice(7))) {
            return false;
          }
          return true;
        });
      }
    }
  }

  if (allProjectsHidden && Array.isArray(r)) {
    const mainIdx = r.findIndex((it) => it && it.id === 'main-section-header');
    const mainItem = mainIdx !== -1 ? r[mainIdx] : null;
    const isMainCollapsed = Boolean(mainItem && mainItem.isCollapsed);
    const hasEmptyPlaceholder = r.some(
      (it) =>
        it &&
        (it.id === 'empty-placeholder-agyplus-hidden-projects' ||
          it.id === 'empty-placeholder-main-section-header')
    );
    if (!isMainCollapsed && !hasEmptyPlaceholder) {
      r = r.slice();
      const placeholderItem = {
        type: 'empty-placeholder',
        id: 'empty-placeholder-agyplus-hidden-projects',
        groupId: 'main-section-header',
        label: 'All projects hidden',
        isIndented: false
      };
      if (mainIdx !== -1) {
        r.splice(mainIdx + 1, 0, placeholderItem);
      } else {
        r.unshift(placeholderItem);
      }
    }
  }

  if (
    a.variant === 'history' ||
    a.groupBy === 'none' ||
    a.groupBy === 'status' ||
    !Array.isArray(effectiveGroups) ||
    !Array.isArray(r)
  ) {
    return r;
  }
  const limit = clampInt(ctx.state && ctx.state.sidebarProjectMaxConvos, 1, 10, 6);
  const stepwiseExpand = !ctx.state || ctx.state.projectStepwiseExpandEnabled !== false;
  const projPinnedList = Array.isArray(ctx.state && ctx.state.projectPinnedCascadeIds)
    ? ctx.state.projectPinnedCascadeIds
    : [];
  const pinnedRank = new Map();
  for (let idx = 0; idx < projPinnedList.length; idx++) {
    const id = projPinnedList[idx];
    if (id && !pinnedRank.has(id)) pinnedRank.set(id, idx);
  }
  const { unreadSet, unreadItems } =
    typeof ctx.collectUnreadConversations === 'function'
      ? ctx.collectUnreadConversations(effectiveGroups)
      : { unreadSet: new Set(), unreadItems: [] };

  if (!stepwiseExpand && limit === 6 && pinnedRank.size === 0 && unreadSet.size === 0) {
    return r;
  }

  const paginationStateMap =
    window.__AGYPLUS_PROJECT_PAGINATION__ instanceof Map
      ? window.__AGYPLUS_PROJECT_PAGINATION__
      : (window.__AGYPLUS_PROJECT_PAGINATION__ = new Map());
  const paginationModeSig = `${limit}:${stepwiseExpand ? 1 : 0}`;
  if (window.__AGYPLUS_PROJECT_PAGINATION_LIMIT__ !== paginationModeSig) {
    window.__AGYPLUS_PROJECT_PAGINATION_LIMIT__ = paginationModeSig;
    paginationStateMap.clear();
  }

  const groupMap = new Map();
  for (const g of effectiveGroups) {
    if (g && g.id && Array.isArray(g.items) && g.items.length > 0) {
      groupMap.set(g.id, g);
    }
  }
  if (groupMap.size === 0) return r;

  const standaloneGroup = groupMap.get('standalone');
  const standaloneRemainingCount = standaloneGroup
    ? standaloneGroup.items.filter((G) => G && !unreadSet.has(G.cascadeId)).length
    : 0;

  const out = [];
  const handled = new Set();
  const m = a.onlyShowFirstFewConvos || {};
  const isIndented = a.groupBy !== 'none';

  let unreadSectionInserted = unreadItems.length === 0;
  const hasMainSectionHeader = r.some((it) => it && it.id === 'main-section-header');
  const hasProjectGroups = effectiveGroups.some((g) => g && g.id && g.id !== 'standalone');
  const insertUnreadSectionIfNeeded = () => {
    if (unreadSectionInserted) return;
    unreadSectionInserted = true;
    const isSectionCollapsed = (id) => {
      if (a.collapsedSections && typeof a.collapsedSections.has === 'function') {
        if (a.collapsedSections.has(id)) return true;
      }
      const hdr = a.collapsedSectionHeaderIds;
      if (Array.isArray(hdr)) return hdr.includes(id);
      if (hdr && typeof hdr === 'object') return Boolean(hdr[id]);
      return false;
    };
    const isUnreadCollapsed = isSectionCollapsed('unread');
    out.push({
      type: 'section-header',
      id: 'section-unread',
      title: 'Unread Conversations',
      isCollapsible: true,
      isCollapsed: isUnreadCollapsed,
      collapseId: 'unread'
    });
    if (!isUnreadCollapsed) {
      for (const G of unreadItems) {
        out.push({
          type: 'row',
          id: G.cascadeId,
          cascadeId: G.cascadeId,
          isIndented: false,
          groupId: 'unread'
        });
      }
    }
    out.push({
      type: 'spacer',
      id: 'spacer-section-unread',
      height: a.isMobile ? 18 : 16
    });
    if (!hasMainSectionHeader && hasProjectGroups) {
      out.push({
        type: 'section-header',
        id: 'main-section-header',
        title: 'Projects',
        isCollapsible: false
      });
      out.push({
        type: 'spacer',
        id: 'spacer-main-section',
        height: 4
      });
    }
  };

  for (let i = 0; i < r.length; i++) {
    const item = r[i];
    if (!item) continue;
    if (
      item.id === 'main-section-header' ||
      item.id === 'spacer-section-standalone' ||
      item.id === 'section-standalone' ||
      (item.type === 'header' && typeof item.id === 'string' && item.id.startsWith('header-'))
    ) {
      insertUnreadSectionIfNeeded();
    }
    if (
      standaloneRemainingCount === 0 &&
      (item.id === 'spacer-section-standalone' ||
        item.id === 'section-standalone' ||
        item.id === 'spacer-standalone-header')
    ) {
      continue;
    }
    const gid = item.type === 'row' || item.type === 'show-more' ? item.groupId : null;
    if (gid && groupMap.has(gid)) {
      insertUnreadSectionIfNeeded();
      if (handled.has(gid)) continue;
      handled.add(gid);
      const z = groupMap.get(gid);

      if (z.id === 'standalone') {
        const pinnedInStandalone = [];
        const normalInStandalone = [];
        for (const G of z.items) {
          if (!G || unreadSet.has(G.cascadeId)) continue;
          if (pinnedRank.has(G.cascadeId)) pinnedInStandalone.push(G);
          else normalInStandalone.push(G);
        }
        pinnedInStandalone.sort(
          (x, y) => pinnedRank.get(x.cascadeId) - pinnedRank.get(y.cascadeId)
        );
        for (const G of [...pinnedInStandalone, ...normalInStandalone]) {
          out.push({
            type: 'row',
            id: G.cascadeId,
            cascadeId: G.cascadeId,
            isIndented: false,
            groupId: z.id
          });
        }
        continue;
      }

      const pinnedInProject = [];
      const normalInProject = [];
      for (const G of z.items) {
        if (!G) continue;
        if (pinnedRank.has(G.cascadeId)) pinnedInProject.push(G);
        else normalInProject.push(G);
      }
      pinnedInProject.sort((x, y) => pinnedRank.get(x.cascadeId) - pinnedRank.get(y.cascadeId));

      const hasMore = normalInProject.length > limit;
      let visibleNormals;
      let showMoreLabel;
      if (stepwiseExpand) {
        const rawFlag = Boolean(m[z.id] ?? true);
        const maxSteps = Math.max(1, Math.ceil(normalInProject.length / limit));
        let pgState = paginationStateMap.get(z.id);
        if (!pgState) {
          pgState = { lastRawFlag: rawFlag, steps: 1 };
          paginationStateMap.set(z.id, pgState);
        } else {
          pgState.steps = Math.min(Math.max(1, pgState.steps || 1), maxSteps);
          if (pgState.lastRawFlag !== rawFlag) {
            pgState.lastRawFlag = rawFlag;
            const forceCollapse = Boolean(window.__AGYPLUS_FORCE_COLLAPSE_PAGINATION__);
            window.__AGYPLUS_FORCE_COLLAPSE_PAGINATION__ = false;
            if (!forceCollapse && pgState.steps < maxSteps) {
              pgState.steps += 1;
            } else {
              pgState.steps = 1;
            }
          }
        }
        const visibleCount = Math.min(normalInProject.length, pgState.steps * limit);
        visibleNormals = normalInProject.slice(0, visibleCount);
        const expandLabel = 'Expand (' + normalInProject.length + ')';
        showMoreLabel =
          visibleCount < normalInProject.length
            ? pgState.steps > 1
              ? expandLabel + '\u200B'
              : expandLabel
            : 'See less';
      } else {
        const isPaginated = m[z.id] ?? true;
        visibleNormals = isPaginated ? normalInProject.slice(0, limit) : normalInProject;
        showMoreLabel = isPaginated ? 'See all (' + normalInProject.length + ')' : 'See less';
      }
      const visible = [...pinnedInProject, ...visibleNormals];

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
          label: showMoreLabel,
          groupId: z.id,
          isIndented
        });
      }
    } else if (
      item.type === 'header' &&
      typeof item.id === 'string' &&
      item.id.startsWith('header-')
    ) {
      const hGid = item.id.slice(7);
      if (item.isCollapsed && paginationStateMap.has(hGid)) {
        paginationStateMap.set(hGid, {
          lastRawFlag: Boolean(m[hGid] ?? true),
          steps: 1
        });
      }
      if (groupMap.has(hGid) && hGid !== 'standalone' && pinnedRank.size > 0) {
        const z = groupMap.get(hGid);
        const normalCount = z.items.filter((G) => !G || !pinnedRank.has(G.cascadeId)).length;
        out.push({ ...item, count: normalCount });
      } else {
        out.push(item);
      }
    } else {
      out.push(item);
    }
  }
  insertUnreadSectionIfNeeded();
  const bootSeq = Number(window.__AGYPLUS_BOOT_SEQ__ || 0);
  if (bootSeq > 0 && window.__AGYPLUS_LAST_BRIDGE_SYNC_SEQ__ !== bootSeq) {
    window.__AGYPLUS_LAST_BRIDGE_SYNC_SEQ__ = bootSeq;
    return out.map((it) => (it && it.type === 'row' ? { ...it } : it));
  }
  return out;
}

function renderDualShowMoreRow(origShowMoreComp, thisArg, props) {
  if (!props || typeof props !== 'object') {
    return origShowMoreComp.call(thisArg, props);
  }
  const rawChildren = props.children;
  const hasDualButtons = typeof rawChildren === 'string' && rawChildren.endsWith('\u200B');
  const cleanLabel = hasDualButtons ? rawChildren.slice(0, -1) : rawChildren;
  const baseEl = origShowMoreComp.call(thisArg, { ...props, children: cleanLabel });
  const stepwiseActive =
    !(ctx.state && ctx.state.nativePreviewMode) &&
    (!ctx.state || ctx.state.projectStepwiseExpandEnabled !== false);
  if (!hasDualButtons || !stepwiseActive || !baseEl || !baseEl.props || !baseEl.props.children) {
    return baseEl;
  }
  const btnEl = baseEl.props.children;
  if (!btnEl || !btnEl.props) return baseEl;
  const dualBtnCls =
    'px-2 select-none text-sm text-muted-foreground opacity-75 hover:opacity-100 hover:bg-muted cursor-pointer rounded-lg h-8 inline-flex items-center shrink-0 border-none bg-transparent';
  const expandBtn = {
    ...btnEl,
    key: 'expand',
    props: {
      ...btnEl.props,
      className: dualBtnCls,
      children: cleanLabel
    }
  };
  const collapseBtn = {
    ...btnEl,
    key: 'collapse',
    props: {
      ...btnEl.props,
      className: dualBtnCls,
      onClick: (ev) => {
        if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
        window.__AGYPLUS_FORCE_COLLAPSE_PAGINATION__ = true;
        if (typeof props.onClick === 'function') props.onClick(ev);
      },
      children: 'See less'
    }
  };
  return {
    ...baseEl,
    props: {
      ...baseEl.props,
      className: `${baseEl.props.className || ''} flex items-center gap-1`,
      children: [expandBtn, collapseBtn]
    }
  };
}

ctx.installSidebarConvoLimitHook = function installSidebarConvoLimitHook() {
  let fnName = isLegacyGlobalHookName(window.__AGYPLUS_FLAT_ITEMS_FN_NAME__)
    ? window.__AGYPLUS_FLAT_ITEMS_FN_NAME__
    : null;
  let origFn = window.__AGYPLUS_ORIG_FLAT_ITEMS_FN__;

  if (!origFn || !fnName) {
    if (
      typeof window.FQb === 'function' &&
      !window.FQb.__agyplusWrapped &&
      !window.FQb.__agyplusWcvGetterWrapped &&
      Function.prototype.toString.call(window.FQb).includes('show-more-') &&
      Function.prototype.toString.call(window.FQb).includes('See all (')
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

  if (fnName && typeof origFn === 'function') {
    const wrapped = function agyplusSidebarFlatItemsWrapper(a) {
      if (a && a.variant !== 'history' && a.groupBy !== 'none' && a.groupBy !== 'status') {
        recordSidebarProjectsSnapshot(a.groups, a.pinnedWorkspaces);
      }
      if (ctx.state && ctx.state.nativePreviewMode) {
        return origFn.call(this, a);
      }

      const hiddenProjectList = Array.isArray(ctx.state && ctx.state.hiddenProjectIds)
        ? ctx.state.hiddenProjectIds
        : [];
      const hiddenProjectSet = new Set(hiddenProjectList);

      let effectiveInput = a;
      let allProjectsHidden = false;

      if (a && a.variant !== 'history' && hiddenProjectSet.size > 0) {
        const rawGroups = Array.isArray(a.groups) ? a.groups : [];
        const rawPinnedWs = Array.isArray(a.pinnedWorkspaces) ? a.pinnedWorkspaces : null;
        const rawHasProjectGroups =
          (a.groupBy !== 'none' &&
            rawGroups.some((g) => g && g.id && !RESERVED_HIDDEN_PROJECT_IDS.has(g.id))) ||
          Boolean(rawPinnedWs && rawPinnedWs.length > 0);

        const filteredGroups =
          a.groupBy !== 'none'
            ? rawGroups.filter(
                (g) => !g || !g.id || RESERVED_HIDDEN_PROJECT_IDS.has(g.id) || !hiddenProjectSet.has(g.id)
              )
            : rawGroups;
        const filteredPinnedWs = rawPinnedWs
          ? rawPinnedWs.filter(
              (w) => !w || !w.id || RESERVED_HIDDEN_PROJECT_IDS.has(w.id) || !hiddenProjectSet.has(w.id)
            )
          : null;

        const didFilter =
          filteredGroups.length !== rawGroups.length ||
          Boolean(rawPinnedWs && filteredPinnedWs.length !== rawPinnedWs.length);

        if (didFilter) {
          const effectiveHasProjectGroups =
            (a.groupBy !== 'none' &&
              filteredGroups.some((g) => g && g.id && !RESERVED_HIDDEN_PROJECT_IDS.has(g.id))) ||
            Boolean(filteredPinnedWs && filteredPinnedWs.length > 0);
          allProjectsHidden = rawHasProjectGroups && !effectiveHasProjectGroups;
          effectiveInput = {
            ...a,
            groups: filteredGroups,
            ...(rawPinnedWs ? { pinnedWorkspaces: filteredPinnedWs } : {}),
            ...(allProjectsHidden && a.sectionHeader
              ? { sectionHeader: { ...a.sectionHeader, hideWhenEmpty: false } }
              : {})
          };
        }
      }

      const r = origFn.call(this, effectiveInput);
      return transformSidebarFlatItems(r, effectiveInput, { allProjectsHidden });
    };
    wrapped.__agyplusWrapped = true;
    window[fnName] = wrapped;
  }

  let showMoreCompName = isLegacyGlobalHookName(window.__AGYPLUS_SHOW_MORE_COMP_NAME__)
    ? window.__AGYPLUS_SHOW_MORE_COMP_NAME__
    : null;
  let origShowMoreComp = window.__AGYPLUS_ORIG_SHOW_MORE_COMP__;
  if (!origShowMoreComp || !showMoreCompName) {
    if (
      typeof window.eEc === 'function' &&
      !window.eEc.__agyplusWrapped &&
      Function.prototype.toString.call(window.eEc).includes('pl-[22px]')
    ) {
      showMoreCompName = 'eEc';
      origShowMoreComp = window.eEc;
    } else {
      for (const k of Object.getOwnPropertyNames(window)) {
        try {
          const v = window[k];
          if (typeof v === 'function' && v.length === 1 && !v.__agyplusWrapped) {
            const s = Function.prototype.toString.call(v);
            if (s.includes('pl-[22px]') && s.includes('hover:bg-muted') && s.includes('isIndented')) {
              showMoreCompName = k;
              origShowMoreComp = v;
              break;
            }
          }
        } catch {}
      }
    }
    if (showMoreCompName && origShowMoreComp) {
      window.__AGYPLUS_SHOW_MORE_COMP_NAME__ = showMoreCompName;
      window.__AGYPLUS_ORIG_SHOW_MORE_COMP__ = origShowMoreComp;
    }
  }
  if (showMoreCompName && typeof origShowMoreComp === 'function') {
    const wrappedShowMore = function agyplusShowMoreRowWrapper(props) {
      return renderDualShowMoreRow(origShowMoreComp, this, props);
    };
    wrappedShowMore.__agyplusWrapped = true;
    window[showMoreCompName] = wrappedShowMore;
  }

  if (typeof ctx.installReactRuntimeHooks === 'function') {
    ctx.installReactRuntimeHooks();
  }
  return Boolean(
    (fnName && origFn) ||
      (window.React &&
        window.React.useMemo &&
        window.React.useMemo.__agyplusWrapped &&
        window.React.createElement &&
        window.React.createElement.__agyplusWrapped)
  );
};

ctx.installReactRuntimeHooks = function installReactRuntimeHooks() {
  if (typeof window === 'undefined' || !window.React) return false;
  const ReactObj = window.React;
  if (typeof ReactObj.createElement !== 'function' || typeof ReactObj.useMemo !== 'function') {
    return false;
  }

  if (!window.__AGYPLUS_ORIG_REACT_CREATE_ELEMENT__) {
    window.__AGYPLUS_ORIG_REACT_CREATE_ELEMENT__ = ReactObj.createElement;
  }
  if (!window.__AGYPLUS_ORIG_REACT_USE_MEMO__) {
    window.__AGYPLUS_ORIG_REACT_USE_MEMO__ = ReactObj.useMemo;
  }

  const origCE = window.__AGYPLUS_ORIG_REACT_CREATE_ELEMENT__;
  const origUseMemo = window.__AGYPLUS_ORIG_REACT_USE_MEMO__;

  const fnClassCache =
    window.__AGYPLUS_REACT_FN_CLASS_CACHE__ instanceof WeakMap
      ? window.__AGYPLUS_REACT_FN_CLASS_CACHE__
      : (window.__AGYPLUS_REACT_FN_CLASS_CACHE__ = new WeakMap());
  const memoFactoryCache =
    window.__AGYPLUS_REACT_MEMO_CACHE__ instanceof WeakMap
      ? window.__AGYPLUS_REACT_MEMO_CACHE__
      : (window.__AGYPLUS_REACT_MEMO_CACHE__ = new WeakMap());
  const wrappedCompCache =
    window.__AGYPLUS_REACT_COMP_CACHE__ instanceof WeakMap
      ? window.__AGYPLUS_REACT_COMP_CACHE__
      : (window.__AGYPLUS_REACT_COMP_CACHE__ = new WeakMap());
  const wrappedItemsFnCache =
    window.__AGYPLUS_REACT_ITEMS_FN_CACHE__ instanceof WeakMap
      ? window.__AGYPLUS_REACT_ITEMS_FN_CACHE__
      : (window.__AGYPLUS_REACT_ITEMS_FN_CACHE__ = new WeakMap());

  const menuBridge =
    window.__AGYPLUS_REACT_MENU_BRIDGE__ && typeof window.__AGYPLUS_REACT_MENU_BRIDGE__ === 'object'
      ? window.__AGYPLUS_REACT_MENU_BRIDGE__
      : (window.__AGYPLUS_REACT_MENU_BRIDGE__ = {
          activeConvoMenuRenderCtx: null,
          activeProjectMenuRenderCtx: null
        });

  const getFnSource = (fn) => {
    try {
      return typeof fn === 'function' ? Function.prototype.toString.call(fn) : '';
    } catch {
      return '';
    }
  };

  const classifyComponent = (type) => {
    if (typeof type !== 'function') return '';
    const cached = fnClassCache.get(type);
    if (cached !== undefined) return cached;
    const s = getFnSource(type);
    let kind = '';
    if (s.includes('showContextMenu') && (s.includes('[role="menu"]') || s.includes('data-hover-card-popup'))) {
      kind = 'contextMenu';
    } else if (s.includes('project-header-container') && s.includes('contextMenuItems')) {
      kind = 'projectHeader';
    } else if (s.length < 3500 && s.includes('min-w-[180px]') && s.includes('submenu')) {
      kind = 'dropdownItems';
    } else if (s.includes('pl-[22px]') && s.includes('isIndented')) {
      kind = 'showMore';
    }
    fnClassCache.set(type, kind);
    return kind;
  };

  const isSidebarFlatItemsMemoFactory = (factory) => {
    if (typeof factory !== 'function') return false;
    const cached = memoFactoryCache.get(factory);
    if (cached !== undefined) return cached;
    const s = getFnSource(factory);
    const matched = Boolean(
      s.includes('onlyShowFirstFewConvos') &&
        s.includes('standaloneSectionTitle') &&
        s.includes('collapsedSectionHeaderIds')
    );
    memoFactoryCache.set(factory, matched);
    return matched;
  };

  const processContextMenuList = (rawList, fallbackCid, fallbackProjectInfo) => {
    if (!Array.isArray(rawList)) return rawList;
    let list = rawList;
    if (ctx.state && ctx.state.nativePreviewMode) {
      return list.filter(
        (it) => !it || (it.id !== 'agyplus-project-pin' && it.id !== 'agyplus-hide-project')
      );
    }
    if (fallbackCid) {
      list = enrichConversationMenuItems(list, fallbackCid, null);
    } else {
      list = refreshProjectPinItemsInList(list, null);
    }
    list = refreshHideProjectItemsInList(list, fallbackProjectInfo);
    if (typeof ctx.translateContextMenuItems === 'function') {
      try {
        list = ctx.translateContextMenuItems(list);
      } catch {}
    }
    return list;
  };
  menuBridge.processContextMenuList = processContextMenuList;
  menuBridge.resolveProjectInfoFromTarget = resolveProjectInfoFromTarget;
  menuBridge.renderDualShowMoreRow = renderDualShowMoreRow;

  // Track last triggered conversation/project kebab button so pre-mounted React.memo rows (XId/A5d)
  // that mounted before AGY+ injected or before hot-reload still resolve their exact cascadeId/projectId inside o4.
  if (
    typeof document !== 'undefined' &&
    typeof document.addEventListener === 'function' &&
    typeof window.__AGYPLUS_KEBAB_TRACKER_CLEANUP__ !== 'function'
  ) {
    const recordKebabTrigger = (ev) => {
      try {
        if (ev.type === 'keydown' && ev.key !== 'Enter' && ev.key !== ' ') return;
        const rawTarget = ev && ev.target;
        const targetEl = rawTarget && rawTarget.nodeType === 1 ? rawTarget : rawTarget?.parentElement || null;
        if (!targetEl || typeof targetEl.closest !== 'function') return;
        const bridge = window.__AGYPLUS_REACT_MENU_BRIDGE__ || menuBridge;
        const convoRow = targetEl.closest('[data-testid="conversation-row-sidebar"][data-cascade-id], [data-cascade-id]');
        if (convoRow) {
          const cid = convoRow.getAttribute('data-cascade-id');
          if (cid) {
            bridge.lastKebabConvo = {
              cascadeId: cid,
              isPinned: convoRow.getAttribute('data-pinned') === 'true',
              at: Date.now()
            };
            bridge.lastKebabProject = null;
            return;
          }
        }
        const projHdr = targetEl.closest('[data-testid="project-header-container"]');
        if (projHdr) {
          const info =
            typeof bridge.resolveProjectInfoFromTarget === 'function'
              ? bridge.resolveProjectInfoFromTarget(targetEl)
              : null;
          if (info && info.projectId) {
            bridge.lastKebabProject = {
              projectId: info.projectId,
              projectLabel: info.projectLabel || '',
              at: Date.now()
            };
            bridge.lastKebabConvo = null;
            return;
          }
        }
        if (targetEl.closest('[role="menu"], [role="menuitem"]')) {
          return;
        }
        bridge.lastKebabConvo = null;
        bridge.lastKebabProject = null;
      } catch {}
    };
    document.addEventListener('pointerdown', recordKebabTrigger, true);
    document.addEventListener('click', recordKebabTrigger, true);
    document.addEventListener('keydown', recordKebabTrigger, true);
    window.__AGYPLUS_KEBAB_TRACKER_CLEANUP__ = () => {
      try {
        document.removeEventListener('pointerdown', recordKebabTrigger, true);
        document.removeEventListener('click', recordKebabTrigger, true);
        document.removeEventListener('keydown', recordKebabTrigger, true);
      } catch {}
    };
  }

  const resolveFallbackConvoContext = (itemsList) => {
    if (!Array.isArray(itemsList)) return null;
    if (itemsList.some((it) => it && it.testId === 'conversation-restore-menu-item')) return null;
    const isConvoMenu = itemsList.some(
      (it) =>
        it &&
        (it.testId === 'conversation-rename-menu-item' ||
          it.testId === 'conversation-pin-menu-item' ||
          it.testId === 'conversation-pin-workspace-menu-item' ||
          it.testId === 'conversation-delete-menu-item')
    );
    if (!isConvoMenu) return null;
    try {
      if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
        const openBtn = document.querySelector(
          '[data-testid="conversation-kebab"][data-popup-open], [data-testid="conversation-kebab"][aria-expanded="true"]'
        );
        const openRow = openBtn && typeof openBtn.closest === 'function' ? openBtn.closest('[data-cascade-id]') : null;
        const openCid = openRow ? openRow.getAttribute('data-cascade-id') : null;
        if (openCid) {
          return {
            cascadeId: openCid,
            opts: { isPinned: openRow.getAttribute('data-pinned') === 'true' }
          };
        }
      }
    } catch {}
    const last = menuBridge.lastKebabConvo;
    if (last && last.cascadeId && Date.now() - (last.at || 0) < 3000) {
      return {
        cascadeId: last.cascadeId,
        opts: { isPinned: Boolean(last.isPinned) }
      };
    }
    try {
      const ae = typeof document !== 'undefined' ? document.activeElement : null;
      const aeRow = ae && typeof ae.closest === 'function' ? ae.closest('[data-cascade-id]') : null;
      const aeCid = aeRow ? aeRow.getAttribute('data-cascade-id') : null;
      if (aeCid) {
        return {
          cascadeId: aeCid,
          opts: { isPinned: aeRow.getAttribute('data-pinned') === 'true' }
        };
      }
    } catch {}
    return null;
  };

  const resolveFallbackProjectContext = (itemsList) => {
    if (!Array.isArray(itemsList)) return null;
    const isProjectMenu = itemsList.some(
      (it) =>
        it &&
        (it.id === 'reveal' ||
          it.id === 'settings' ||
          (it.id === 'delete' && /^Delete (Project|Workspace)$/i.test(String(it.label || '').trim())) ||
          (it.id === 'pin' && /^(Un)?pin (Project|Workspace)$/i.test(String(it.label || '').trim())))
    );
    if (!isProjectMenu) return null;
    try {
      if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
        const openBtn = document.querySelector(
          '[data-testid="project-header-container"] button[data-popup-open], [data-testid="project-header-container"] button[aria-expanded="true"]'
        );
        if (openBtn) {
          const info = resolveProjectInfoFromTarget(openBtn);
          if (info && info.projectId) return info;
        }
      }
    } catch {}
    const last = menuBridge.lastKebabProject;
    if (last && last.projectId && Date.now() - (last.at || 0) < 3000) {
      return { projectId: last.projectId, projectLabel: last.projectLabel || '' };
    }
    try {
      const ae = typeof document !== 'undefined' ? document.activeElement : null;
      const hdr = ae && typeof ae.closest === 'function' ? ae.closest('[data-testid="project-header-container"]') : null;
      if (hdr) {
        const info = resolveProjectInfoFromTarget(hdr);
        if (info && info.projectId) return info;
      }
    } catch {}
    return null;
  };

  const wrapContextMenuItemsProp = (itemsProp) => {
    if (typeof itemsProp === 'function') {
      const baseItemsFn = itemsProp.__agyplusOrigItemsFn || itemsProp;
      let wrappedFn = wrappedItemsFnCache.get(baseItemsFn);
      if (!wrappedFn) {
        wrappedFn = function agyplusContextMenuItemsFnWrapper(ev) {
          const raw = baseItemsFn.call(this, ev);
          if (!Array.isArray(raw)) return raw;
          const bridge = window.__AGYPLUS_REACT_MENU_BRIDGE__ || menuBridge;
          let fallbackCid = null;
          let fallbackProjectInfo = null;
          try {
            const targetEl = ev && ev.target && ev.target.nodeType === 1 ? ev.target : null;
            const rowEl = targetEl && targetEl.closest ? targetEl.closest('[data-cascade-id]') : null;
            if (rowEl) fallbackCid = rowEl.getAttribute('data-cascade-id');
            if (!fallbackCid && targetEl && typeof bridge.resolveProjectInfoFromTarget === 'function') {
              fallbackProjectInfo = bridge.resolveProjectInfoFromTarget(targetEl);
            }
          } catch {}
          return typeof bridge.processContextMenuList === 'function'
            ? bridge.processContextMenuList(raw, fallbackCid, fallbackProjectInfo)
            : raw;
        };
        wrappedFn.__agyplusOrigItemsFn = baseItemsFn;
        wrappedItemsFnCache.set(baseItemsFn, wrappedFn);
      }
      return wrappedFn;
    }
    if (Array.isArray(itemsProp)) {
      return processContextMenuList(itemsProp, null, null);
    }
    return itemsProp;
  };

  const getWrappedComponent = (type, kind) => {
    if (type && type.__agyplusWrapped) return type;
    let wrapped = wrappedCompCache.get(type);
    if (wrapped) return wrapped;
    if (kind === 'showMore') {
      wrapped = function agyplusReactShowMoreWrapper(p) {
        const bridge = window.__AGYPLUS_REACT_MENU_BRIDGE__ || menuBridge;
        return typeof bridge.renderDualShowMoreRow === 'function'
          ? bridge.renderDualShowMoreRow(type, this, p)
          : type.call(this, p);
      };
    } else if (kind === 'convoMenu') {
      wrapped = function agyplusReactConvoMenuWrapper(p) {
        const bridge = window.__AGYPLUS_REACT_MENU_BRIDGE__ || menuBridge;
        const prev = bridge.activeConvoMenuRenderCtx;
        bridge.activeConvoMenuRenderCtx = p && p.cascadeId ? { cascadeId: p.cascadeId, opts: p } : null;
        try {
          return type.call(this, p);
        } finally {
          bridge.activeConvoMenuRenderCtx = prev;
        }
      };
    } else if (kind === 'projectMenu') {
      wrapped = function agyplusReactProjectMenuWrapper(p) {
        const bridge = window.__AGYPLUS_REACT_MENU_BRIDGE__ || menuBridge;
        const prev = bridge.activeProjectMenuRenderCtx;
        bridge.activeProjectMenuRenderCtx =
          p && p.__agyplusProjectId
            ? {
                projectId: p.__agyplusProjectId,
                projectLabel: p.__agyplusProjectLabel || '',
                onCloseMenu: p.__agyplusOnCloseMenu || null
              }
            : null;
        try {
          return type.call(this, p);
        } finally {
          bridge.activeProjectMenuRenderCtx = prev;
        }
      };
    }
    if (wrapped) {
      wrapped.__agyplusWrapped = true;
      wrappedCompCache.set(type, wrapped);
    }
    return wrapped || type;
  };

  window.__AGYPLUS_REACT_USE_MEMO_HANDLER__ = function agyplusUseMemoHandler(
    baseUseMemo,
    thisArg,
    factory,
    deps
  ) {
    if (
      !isLegacyGlobalHookName(window.__AGYPLUS_FLAT_ITEMS_FN_NAME__) &&
      Array.isArray(deps) &&
      deps.length >= 10 &&
      Array.isArray(deps[0]) &&
      typeof deps[1] === 'string' &&
      typeof factory === 'function' &&
      isSidebarFlatItemsMemoFactory(factory)
    ) {
      const wrappedFactory = () => {
        const rawItems = factory();
        try {
          const groups = deps[0];
          const groupBy = deps[1];
          const collapsedSectionIds = deps[2];
          const collapsedSectionHeaderIds = deps[3];
          const onlyShowObj = deps.find(
            (d) => d && typeof d === 'object' && !Array.isArray(d) && 'onlyShowFirstFewConvos' in d
          );
          const onlyShowFirstFewConvos =
            (onlyShowObj && onlyShowObj.onlyShowFirstFewConvos) || {};
          const isMobile = Boolean(deps[10]);
          const pinnedWorkspaces =
            deps.find(
              (d, idx) =>
                idx >= 20 &&
                Array.isArray(d) &&
                d.length > 0 &&
                d[0] &&
                typeof d[0] === 'object' &&
                'id' in d[0] &&
                Array.isArray(d[0].items)
            ) || null;
          return transformSidebarFlatItems(
            rawItems,
            {
              groups,
              groupBy,
              collapsedSectionIds,
              collapsedSectionHeaderIds,
              onlyShowFirstFewConvos,
              isMobile,
              pinnedWorkspaces
            },
            { filterHiddenInOutput: true }
          );
        } catch {
          return rawItems;
        }
      };
      return baseUseMemo.call(thisArg, wrappedFactory, deps);
    }
    return baseUseMemo.call(thisArg, factory, deps);
  };

  window.__AGYPLUS_REACT_CE_HANDLER__ = function agyplusCreateElementHandler(
    baseCE,
    thisArg,
    type,
    props,
    rest
  ) {
    if (typeof type === 'function' && props && typeof props === 'object') {
      // 1. Project header (t7d): inject Hide Project into contextMenuItems & tag extraActions kebab
      if (
        !isLegacyGlobalHookName(window.__AGYPLUS_PROJECT_HEADER_FN_NAME__) &&
        (props.projectId || props.brandedProjectId) &&
        Array.isArray(props.contextMenuItems) &&
        'extraActions' in props &&
        classifyComponent(type) === 'projectHeader'
      ) {
        if (!(ctx.state && ctx.state.nativePreviewMode)) {
          const projectId = String(
            props.projectId ||
              props.brandedProjectId ||
              (props.item && typeof props.item.id === 'string' && props.item.id.startsWith('header-')
                ? props.item.id.slice(7)
                : '') ||
              ''
          ).trim();
          if (projectId && !RESERVED_HIDDEN_PROJECT_IDS.has(projectId)) {
            const projectLabel =
              props.item && typeof props.item.label === 'string' ? props.item.label : '';
            if (projectLabel) {
              getProjectLabelCacheMap().set(projectId, projectLabel);
            }
            const onCloseMenu =
              typeof props.onContextMenuOpenChange === 'function'
                ? () => {
                    try {
                      props.onContextMenuOpenChange(false);
                    } catch {}
                  }
                : null;
            const nextProps = {
              ...props,
              contextMenuItems: injectHideProjectMenuItem(
                props.contextMenuItems,
                projectId,
                projectLabel,
                { onCloseMenu }
              )
            };
            if (props.extraActions && typeof props.extraActions === 'object') {
              const wrapProjMenu = !isLegacyGlobalHookName(window.__AGYPLUS_PROJECT_MENU_FN_NAME__)
                ? (fn) => getWrappedComponent(fn, 'projectMenu')
                : null;
              nextProps.extraActions = tagProjectHeaderExtraActions(
                props.extraActions,
                projectId,
                projectLabel,
                onCloseMenu,
                wrapProjMenu
              );
            }
            return baseCE.call(thisArg, type, nextProps, ...rest);
          }
        }
      }

      // 2. Tagged project kebab dropdown trigger (A5d)
      if (
        !isLegacyGlobalHookName(window.__AGYPLUS_PROJECT_MENU_FN_NAME__) &&
        props.__agyplusProjectId
      ) {
        const wrappedProjMenu = getWrappedComponent(type, 'projectMenu');
        return baseCE.call(thisArg, wrappedProjMenu, props, ...rest);
      }

      // 3. Conversation kebab menu wrapper (WId)
      if (
        !isLegacyGlobalHookName(window.__AGYPLUS_CONVO_MENU_FN_NAME__) &&
        typeof props.cascadeId === 'string' &&
        ('onRenameClick' in props || 'onDeleteClick' in props || 'onArchiveClick' in props)
      ) {
        const wrappedConvoMenu = getWrappedComponent(type, 'convoMenu');
        return baseCE.call(thisArg, wrappedConvoMenu, props, ...rest);
      }

      // 4. Native Context Menu wrapper (FG) & dropdown item list renderer (o4)
      if ('items' in props && (Array.isArray(props.items) || typeof props.items === 'function')) {
        const kind = classifyComponent(type);
        if (
          kind === 'contextMenu' &&
          (!isLegacyGlobalHookName(window.__AGYPLUS_CTX_MENU_BUILDER_NAME__) ||
            !isLegacyGlobalHookName(window.__AGYPLUS_QX_FN_NAME__))
        ) {
          const nextItems = wrapContextMenuItemsProp(props.items);
          if (nextItems !== props.items) {
            return baseCE.call(thisArg, type, { ...props, items: nextItems }, ...rest);
          }
        } else if (
          kind === 'dropdownItems' &&
          Array.isArray(props.items) &&
          !isLegacyGlobalHookName(window.__AGYPLUS_P4_FN_NAME__)
        ) {
          let nextItems = props.items;
          const activeConvoCtx =
            menuBridge.activeConvoMenuRenderCtx && menuBridge.activeConvoMenuRenderCtx.cascadeId
              ? menuBridge.activeConvoMenuRenderCtx
              : resolveFallbackConvoContext(nextItems);
          const activeProjectCtx =
            menuBridge.activeProjectMenuRenderCtx && menuBridge.activeProjectMenuRenderCtx.projectId
              ? menuBridge.activeProjectMenuRenderCtx
              : resolveFallbackProjectContext(nextItems);
          if (activeConvoCtx && activeConvoCtx.cascadeId) {
            nextItems = enrichConversationMenuItems(
              nextItems,
              activeConvoCtx.cascadeId,
              activeConvoCtx.opts
            );
          }
          if (activeProjectCtx && activeProjectCtx.projectId) {
            nextItems = injectHideProjectMenuItem(
              nextItems,
              activeProjectCtx.projectId,
              activeProjectCtx.projectLabel,
              { onCloseMenu: activeProjectCtx.onCloseMenu || null }
            );
          }
          nextItems = refreshHideProjectItemsInList(
            refreshProjectPinItemsInList(nextItems, activeConvoCtx ? activeConvoCtx.cascadeId : null),
            activeProjectCtx || null
          );
          return baseCE.call(thisArg, type, { ...props, items: nextItems }, ...rest);
        }
      }

      // 5. Show-more dual-button row (EJd)
      if (
        !isLegacyGlobalHookName(window.__AGYPLUS_SHOW_MORE_COMP_NAME__) &&
        'isIndented' in props &&
        'surface' in props &&
        typeof props.onClick === 'function' &&
        rest.length === 1 &&
        typeof rest[0] === 'string' &&
        classifyComponent(type) === 'showMore'
      ) {
        const wrappedShowMore = getWrappedComponent(type, 'showMore');
        return baseCE.call(thisArg, wrappedShowMore, props, ...rest);
      }
    }

    return baseCE.call(thisArg, type, props, ...rest);
  };

  if (!ReactObj.useMemo.__agyplusWrapped) {
    const wrappedUseMemo = function agyplusReactUseMemo(factory, deps) {
      const handler = window.__AGYPLUS_REACT_USE_MEMO_HANDLER__;
      if (typeof handler === 'function') {
        return handler(origUseMemo, this, factory, deps);
      }
      return origUseMemo.call(this, factory, deps);
    };
    wrappedUseMemo.__agyplusWrapped = true;
    try {
      ReactObj.useMemo = wrappedUseMemo;
    } catch {}
  }

  if (!ReactObj.createElement.__agyplusWrapped) {
    const wrappedCE = function agyplusReactCreateElement(type, props, ...rest) {
      const handler = window.__AGYPLUS_REACT_CE_HANDLER__;
      if (typeof handler === 'function') {
        try {
          return handler(origCE, this, type, props, rest);
        } catch {}
      }
      return origCE.call(this, type, props, ...rest);
    };
    wrappedCE.__agyplusWrapped = true;
    try {
      ReactObj.createElement = wrappedCE;
    } catch {}
  }

  if (ReactObj.useMemo.__agyplusWrapped && !isLegacyGlobalHookName(window.__AGYPLUS_FLAT_ITEMS_FN_NAME__)) {
    window.__AGYPLUS_FLAT_ITEMS_FN_NAME__ = 'react:useMemo:sidebarFlatItems';
  }
  if (ReactObj.createElement.__agyplusWrapped) {
    if (!isLegacyGlobalHookName(window.__AGYPLUS_SHOW_MORE_COMP_NAME__)) {
      window.__AGYPLUS_SHOW_MORE_COMP_NAME__ = 'react:createElement:showMore';
    }
    if (!isLegacyGlobalHookName(window.__AGYPLUS_CTX_MENU_BUILDER_NAME__)) {
      window.__AGYPLUS_CTX_MENU_BUILDER_NAME__ = 'react:createElement:contextMenu';
    }
    if (!isLegacyGlobalHookName(window.__AGYPLUS_QX_FN_NAME__)) {
      window.__AGYPLUS_QX_FN_NAME__ = 'react:createElement:contextMenuEval';
    }
    if (!isLegacyGlobalHookName(window.__AGYPLUS_CONVO_MENU_FN_NAME__)) {
      window.__AGYPLUS_CONVO_MENU_FN_NAME__ = 'react:createElement:convoMenu';
    }
    if (!isLegacyGlobalHookName(window.__AGYPLUS_P4_FN_NAME__)) {
      window.__AGYPLUS_P4_FN_NAME__ = 'react:createElement:dropdownItems';
    }
    if (!isLegacyGlobalHookName(window.__AGYPLUS_PROJECT_HEADER_FN_NAME__)) {
      window.__AGYPLUS_PROJECT_HEADER_FN_NAME__ = 'react:createElement:projectHeader';
    }
    if (!isLegacyGlobalHookName(window.__AGYPLUS_PROJECT_MENU_FN_NAME__)) {
      window.__AGYPLUS_PROJECT_MENU_FN_NAME__ = 'react:createElement:projectMenu';
    }
  }

  return Boolean(ReactObj.useMemo.__agyplusWrapped && ReactObj.createElement.__agyplusWrapped);
};

ctx.refreshSidebarConvoList = function refreshSidebarConvoList(resetAllPagination = false) {
  if (resetAllPagination && window.__AGYPLUS_PROJECT_PAGINATION__ instanceof Map) {
    window.__AGYPLUS_PROJECT_PAGINATION__.clear();
  }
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
                  onlyShowFirstFewConvos: resetAllPagination
                    ? {}
                    : { ...(prev?.onlyShowFirstFewConvos || {}) }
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

ctx.applySidebarConvoLimit = function applySidebarConvoLimit(resetAllPagination = false) {
  ctx.installSidebarConvoLimitHook();
  if (typeof ctx.ensureUnreadStoreSubscription === 'function') {
    ctx.ensureUnreadStoreSubscription();
  }
  if (typeof ctx.installConvoProjectPinMenuHook === 'function') {
    ctx.installConvoProjectPinMenuHook();
  }
  if (typeof ctx.installProjectHideMenuHook === 'function') {
    ctx.installProjectHideMenuHook();
  }
  if (typeof ctx.installReactRuntimeHooks === 'function') {
    ctx.installReactRuntimeHooks();
  }
  ctx.refreshSidebarConvoList(resetAllPagination);
  setTimeout(() => {
    if (typeof ctx.syncProjectPinRowIndicators === 'function') {
      ctx.syncProjectPinRowIndicators();
    }
    if (typeof ctx.syncSidebarHiddenProjectsControl === 'function') {
      ctx.syncSidebarHiddenProjectsControl();
    }
  }, 60);
};

let lateHostHooksAttempts = 0;
let lateHostHooksLastAttemptAt = 0;
const LATE_HOST_HOOKS_MAX_ATTEMPTS = 24;
const LATE_HOST_HOOKS_THROTTLE_MS = 600;

ctx.areLateHostHooksReady = function areLateHostHooksReady() {
  if (ctx.hostMode === 'web' || Boolean(window.__AGYPLUS_GATEWAY_ACTIVE__)) {
    return true;
  }
  return Boolean(
    window.__AGYPLUS_CTX_MENU_BUILDER_NAME__ &&
      window.__AGYPLUS_FLAT_ITEMS_FN_NAME__ &&
      window.__AGYPLUS_SHOW_MORE_COMP_NAME__ &&
      window.__AGYPLUS_CONVO_MENU_FN_NAME__ &&
      window.__AGYPLUS_QX_FN_NAME__ &&
      window.__AGYPLUS_P4_FN_NAME__ &&
      window.__AGYPLUS_PROJECT_HEADER_FN_NAME__ &&
      window.__AGYPLUS_PROJECT_MENU_FN_NAME__
  );
};

ctx.ensureLateHostHooksReady = function ensureLateHostHooksReady(forceRescan = false) {
  if (ctx.areLateHostHooksReady()) return true;
  if (lateHostHooksAttempts >= LATE_HOST_HOOKS_MAX_ATTEMPTS) return false;

  const rootEl = document.getElementById('root');
  const hostBundleReady =
    document.readyState !== 'loading' || Boolean(rootEl && rootEl.children && rootEl.children.length > 0);
  if (!hostBundleReady) return false;

  const now = Date.now();
  if (!forceRescan && now - lateHostHooksLastAttemptAt < LATE_HOST_HOOKS_THROTTLE_MS) {
    return false;
  }
  lateHostHooksAttempts += 1;
  lateHostHooksLastAttemptAt = now;

  const hadFlat = Boolean(window.__AGYPLUS_FLAT_ITEMS_FN_NAME__);
  const hadShowMore = Boolean(window.__AGYPLUS_SHOW_MORE_COMP_NAME__);
  const hadConvoMenu = Boolean(window.__AGYPLUS_CONVO_MENU_FN_NAME__);
  const hadQx = Boolean(window.__AGYPLUS_QX_FN_NAME__);
  const hadP4 = Boolean(window.__AGYPLUS_P4_FN_NAME__);
  const hadProjectHeader = Boolean(window.__AGYPLUS_PROJECT_HEADER_FN_NAME__);
  const hadProjectMenu = Boolean(window.__AGYPLUS_PROJECT_MENU_FN_NAME__);
  const hadCtxMenu = Boolean(window.__AGYPLUS_CTX_MENU_BUILDER_NAME__);
  const prevHostHooks = window.__AGYPLUS_HOST_HOOKS__ || {};
  const hadUnreadHooks = Boolean(prevHostHooks.Qcb && prevHostHooks.Pcb);

  if (!hadCtxMenu || !hadConvoMenu || !hadUnreadHooks) {
    ctx.resolveHostHooks(true);
  }
  if (!hadCtxMenu && typeof ctx.installContextMenuI18nHook === 'function') {
    ctx.installContextMenuI18nHook();
  }
  if (!hadFlat || !hadShowMore) {
    ctx.installSidebarConvoLimitHook();
  }
  if (!hadConvoMenu || !hadQx || !hadP4) {
    ctx.installConvoProjectPinMenuHook();
  }
  if ((!hadProjectHeader || !hadProjectMenu) && typeof ctx.installProjectHideMenuHook === 'function') {
    ctx.installProjectHideMenuHook();
  }
  if (typeof ctx.installReactRuntimeHooks === 'function') {
    ctx.installReactRuntimeHooks();
  }
  if (!window.__AGYPLUS_UNREAD_STORE_UNSUB__ && typeof ctx.ensureUnreadStoreSubscription === 'function') {
    ctx.ensureUnreadStoreSubscription();
  }

  const nextHostHooks = window.__AGYPLUS_HOST_HOOKS__ || {};
  const newlyBoundUnread = !hadUnreadHooks && Boolean(nextHostHooks.Qcb || nextHostHooks.Pcb);
  const newlyBoundSidebar =
    (!hadFlat && Boolean(window.__AGYPLUS_FLAT_ITEMS_FN_NAME__)) ||
    (!hadShowMore && Boolean(window.__AGYPLUS_SHOW_MORE_COMP_NAME__)) ||
    (!hadProjectHeader && Boolean(window.__AGYPLUS_PROJECT_HEADER_FN_NAME__)) ||
    (!hadProjectMenu && Boolean(window.__AGYPLUS_PROJECT_MENU_FN_NAME__)) ||
    newlyBoundUnread;
  if (newlyBoundSidebar) {
    ctx.refreshSidebarConvoList(false);
    if (typeof ctx.syncSidebarStatusMonitorBar === 'function') {
      ctx.syncSidebarStatusMonitorBar();
    }
    setTimeout(() => {
      if (typeof ctx.syncProjectPinRowIndicators === 'function') {
        ctx.syncProjectPinRowIndicators();
      }
      if (typeof ctx.syncSidebarHiddenProjectsControl === 'function') {
        ctx.syncSidebarHiddenProjectsControl();
      }
    }, 60);
  }
  return ctx.areLateHostHooksReady();
};

ctx.updateSetting = function updateSetting(patch, notifyBridge = true) {
  ctx.persistState(patch, notifyBridge);
  ctx.applyTypographyStyles();
  if (
    patch &&
    ('sidebarProjectMaxConvos' in patch ||
      'projectStepwiseExpandEnabled' in patch ||
      'unreadSectionTopEnabled' in patch ||
      'hiddenProjectIds' in patch)
  ) {
    ctx.applySidebarConvoLimit('projectStepwiseExpandEnabled' in patch);
  }
  if (typeof ctx.syncSidebarHiddenProjectsControl === 'function') {
    ctx.syncSidebarHiddenProjectsControl();
  }
  if (
    patch &&
    'sharedBrowserSessionEnabled' in patch &&
    typeof ctx.syncSharedBrowserPartition === 'function'
  ) {
    ctx.syncSharedBrowserPartition();
  }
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
  if (typeof ctx.syncDraftQueueUi === 'function') {
    ctx.syncDraftQueueUi();
  }
  if (typeof ctx.syncConvoQuickTools === 'function') {
    ctx.syncConvoQuickTools();
  }
  if (typeof ctx.syncSidebarStatusMonitorBar === 'function') {
    ctx.syncSidebarStatusMonitorBar();
  }
  if (typeof ctx.syncCodeBlockActionBars === 'function') {
    ctx.syncCodeBlockActionBars();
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
  if (typeof ctx.syncSafeAutoApproveAndRetry === 'function') {
    ctx.syncSafeAutoApproveAndRetry();
  }
  if (typeof ctx.syncNativeRetryGuard === 'function') {
    ctx.syncNativeRetryGuard();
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
