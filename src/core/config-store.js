const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const PORTABLE_CONFIG_DIR = path.join(PROJECT_ROOT, 'config');
const IS_INSTALLED_IN_NODE_MODULES = /[\\/](node_modules|_npx)([\\/]|$)/i.test(PROJECT_ROOT);

function resolveUserOsConfigDir() {
  const home = os.homedir();
  if (process.platform === 'darwin') {
    return path.join(home, 'Library', 'Application Support', 'agy-plus');
  }
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    return path.join(appData, 'agy-plus');
  }
  const xdg = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
  return path.join(xdg, 'agy-plus');
}

function resolveStoragePaths() {
  if (process.env.AGYPLUS_USER_CONFIG !== '1' && !IS_INSTALLED_IN_NODE_MODULES) {
    try {
      if (!fs.existsSync(PORTABLE_CONFIG_DIR)) {
        fs.mkdirSync(PORTABLE_CONFIG_DIR, { recursive: true });
      }
      fs.accessSync(PORTABLE_CONFIG_DIR, fs.constants.W_OK);
      return {
        configDir: PORTABLE_CONFIG_DIR,
        settingsPath: path.join(PORTABLE_CONFIG_DIR, 'settings.json')
      };
    } catch {}
  }
  const fallbackDir = resolveUserOsConfigDir();
  if (!fs.existsSync(fallbackDir)) {
    fs.mkdirSync(fallbackDir, { recursive: true });
  }
  return {
    configDir: fallbackDir,
    settingsPath: path.join(fallbackDir, 'settings.json')
  };
}

const { configDir: CONFIG_DIR, settingsPath: SETTINGS_PATH } = resolveStoragePaths();
const BRIDGE_TOKEN_PATH = path.join(CONFIG_DIR, '.bridge-token');

function generateRandomToken(byteLen = 18) {
  return crypto.randomBytes(byteLen).toString('base64url');
}

function writeBridgeToken(token) {
  ensureStorageDir();
  const value = String(token || '').trim() || crypto.randomBytes(24).toString('hex');
  try {
    fs.writeFileSync(BRIDGE_TOKEN_PATH, value, { encoding: 'utf8', mode: 0o600 });
  } catch {}
  return value;
}

function readBridgeToken() {
  try {
    if (fs.existsSync(BRIDGE_TOKEN_PATH)) {
      return fs.readFileSync(BRIDGE_TOKEN_PATH, 'utf8').trim();
    }
  } catch {}
  return '';
}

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

const ALLOWED_WEBHOOK_TYPES = new Set(['feishu', 'dingtalk', 'wecom', 'bark', 'custom']);
const ALLOWED_PRE_TOOL_SAFETY_HOOK_MODES = new Set(['smart', 'strict', 'guard_only']);
const MAX_MESSAGE_BOOKMARKS = 200;

const DEFAULT_CONFIG = {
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
  chimeSoundPreset: 'harmonic',
  language: 'zh-CN',
  labs: { ...DEFAULT_LABS },
  cdpPort: 9229,
  bridgePort: 47835,
  lanGatewayEnabled: false,
  lanGatewayToken: '',
  proxyUrl: '',
  githubRepo: '',
  autoCheckUpdate: true,
  autoInstallUpdate: false,
  autoHealShortcuts: false,
  autoRelaunchAfterUpdate: true,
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
  executablePath: '',
  updatedAt: 0
};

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

function normalizeLanguage(lang) {
  if (lang === 'en-US' || lang === 'en') return 'en-US';
  return 'zh-CN';
}

function detectDefaultLanguage() {
  const envLocale = String(
    process.env.AGYPLUS_LANG || process.env.LC_ALL || process.env.LANG || ''
  ).trim();
  if (envLocale && !/^(?:C|POSIX)(?:\.|$)/i.test(envLocale)) {
    return /^zh/i.test(envLocale) ? 'zh-CN' : 'en-US';
  }
  try {
    const intlLocale = String(Intl.DateTimeFormat().resolvedOptions().locale || '').trim();
    if (intlLocale) {
      return /^zh/i.test(intlLocale) ? 'zh-CN' : 'en-US';
    }
  } catch {}
  return 'zh-CN';
}

function normalizeProxyUrl(rawProxy) {
  const raw = String(rawProxy ?? '').trim();
  if (!raw || /[\s\r\n\0<>'"]/.test(raw)) return '';
  if (/^(auto|system|none|off)$/i.test(raw)) return '';
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `http://${raw}`;
  try {
    const parsed = new URL(candidate);
    if (!['http:', 'https:', 'socks5:', 'socks5h:', 'socks4:'].includes(parsed.protocol)) {
      return '';
    }
    if (!parsed.hostname) return '';
    return candidate.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function normalizeGithubRepo(rawRepo) {
  const raw = String(rawRepo ?? '').trim();
  if (!raw || /[<>\\\r\n\0]/.test(raw)) return '';

  let candidate = raw;
  const urlMatch = candidate.match(
    /^(?:git\+)?https?:\/\/(?:www\.)?github\.com\/([^/\s#?]+)\/([^/\s#?]+?)(?:\.git)?(?:\/.*)?$/i
  );
  if (urlMatch) {
    candidate = `${urlMatch[1]}/${urlMatch[2]}`;
  } else if (/^github:/i.test(candidate)) {
    candidate = candidate.slice('github:'.length).replace(/\.git$/i, '').replace(/\/+$/, '');
  } else {
    candidate = candidate.replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '');
  }

  const parts = candidate.split('/');
  if (parts.length !== 2) return '';
  const [owner, repo] = parts;
  if (
    !owner ||
    !repo ||
    owner === '.' ||
    owner === '..' ||
    repo === '.' ||
    repo === '..' ||
    !/^[A-Za-z0-9_.-]+$/.test(owner) ||
    !/^[A-Za-z0-9_.-]+$/.test(repo)
  ) {
    return '';
  }
  return `${owner}/${repo}`;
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

function normalizeLabs(labsPatch) {
  const merged = { ...DEFAULT_LABS };
  if (labsPatch && typeof labsPatch === 'object' && !Array.isArray(labsPatch)) {
    for (const [k, v] of Object.entries(labsPatch)) {
      if (k in DEFAULT_LABS) {
        merged[k] = Boolean(v);
      }
    }
  }
  return merged;
}

function normalizeWebhookType(raw) {
  const s = String(raw ?? '').trim().toLowerCase();
  return ALLOWED_WEBHOOK_TYPES.has(s) ? s : 'feishu';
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
  return ALLOWED_PRE_TOOL_SAFETY_HOOK_MODES.has(s) ? s : 'smart';
}

function normalizeMessageBookmarks(rawBookmarks) {
  if (!Array.isArray(rawBookmarks)) return [];
  const out = [];
  const seen = new Set();
  for (const item of rawBookmarks) {
    if (out.length >= MAX_MESSAGE_BOOKMARKS) break;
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

function normalizeConfig(raw = {}) {
  const base = {};
  for (const key of Object.keys(DEFAULT_CONFIG)) {
    base[key] = key in raw ? raw[key] : DEFAULT_CONFIG[key];
  }
  if (raw.daemonPort && !raw.bridgePort) {
    base.bridgePort = raw.daemonPort;
  }

  base.minFontSize = 12;
  base.maxFontSize = 20;
  base.defaultFontSize = 14;
  base.minCodeFontSize = 11;
  base.maxCodeFontSize = 19;
  base.defaultCodeFontSize = 13;

  base.fontSize = clampStep(base.fontSize, 12, 20, 2, DEFAULT_CONFIG.fontSize);
  base.codeFontSize = clampStep(base.codeFontSize, 11, 19, 2, DEFAULT_CONFIG.codeFontSize);
  base.customChatWidthPx = clampStep(base.customChatWidthPx, 680, 1600, 40, 960);
  base.sidebarProjectMaxConvos = clampInt(
    base.sidebarProjectMaxConvos,
    1,
    10,
    DEFAULT_CONFIG.sidebarProjectMaxConvos
  );
  base.projectStepwiseExpandEnabled = base.projectStepwiseExpandEnabled !== false;
  base.projectPinnedCascadeIds = Array.isArray(raw.projectPinnedCascadeIds)
    ? [...new Set(raw.projectPinnedCascadeIds.map((id) => String(id || '').trim()).filter(Boolean))]
    : [];
  const reservedHiddenIds = new Set([
    'standalone',
    'all',
    'pinned',
    'unread',
    'section-coordinator',
    'section-team-agents',
    'inbox-main',
    'inbox-resolved'
  ]);
  base.hiddenProjectIds = Array.isArray(raw.hiddenProjectIds)
    ? [
        ...new Set(
          raw.hiddenProjectIds
            .map((id) => String(id || '').trim())
            .filter((id) => Boolean(id) && !reservedHiddenIds.has(id))
        )
      ]
    : [];
  base.customChatWidthEnabled = Boolean(base.customChatWidthEnabled);
  base.colorMode = normalizeColorMode(raw.colorMode);
  base.colorfulMode = base.colorMode !== 'off';
  base.compactMode = Boolean(base.compactMode);
  base.codeBlockWordWrap = Boolean(base.codeBlockWordWrap);
  base.collapseLongCodeBlocks = Boolean(base.collapseLongCodeBlocks);
  base.pastePlainTextFix = Boolean(base.pastePlainTextFix);
  base.promptOptimizerEnabled = base.promptOptimizerEnabled !== false;
  base.promptOptimizerProvider = base.promptOptimizerProvider === 'custom' ? 'custom' : 'native';
  base.promptOptimizerApiType = normalizeOptimizerApiType(base.promptOptimizerApiType);
  base.promptOptimizerBaseUrl = String(
    base.promptOptimizerBaseUrl ?? DEFAULT_CONFIG.promptOptimizerBaseUrl
  ).trim();
  base.promptOptimizerApiKey = String(base.promptOptimizerApiKey ?? '').trim();
  base.promptOptimizerModel =
    String(base.promptOptimizerModel ?? '').trim() || DEFAULT_CONFIG.promptOptimizerModel;
  base.quotaMonitorEnabled = base.quotaMonitorEnabled !== false;
  base.draftQueueEnabled = base.draftQueueEnabled !== false;
  base.taskCompleteNotify = Boolean(base.taskCompleteNotify);
  base.convoQuickToolsEnabled = base.convoQuickToolsEnabled !== false;
  base.telemetryPillEnabled = base.telemetryPillEnabled !== false;
  base.turnTelemetryBadgeEnabled = base.turnTelemetryBadgeEnabled !== false;
  base.promptSnippetsEnabled = base.promptSnippetsEnabled !== false;
  base.autoAcceptSafe = Boolean(base.autoAcceptSafe);
  base.autoRetryInterrupted = Boolean(base.autoRetryInterrupted);
  base.nativeRetryGuardEnabled = Boolean(base.nativeRetryGuardEnabled);
  base.nativeRetryMaxAttempts = clampInt(
    base.nativeRetryMaxAttempts,
    0,
    8,
    DEFAULT_CONFIG.nativeRetryMaxAttempts
  );
  base.nativeRetryMaxWaitSec = clampStep(
    base.nativeRetryMaxWaitSec,
    10,
    240,
    10,
    DEFAULT_CONFIG.nativeRetryMaxWaitSec
  );
  base.nativeRetryGuardAction =
    base.nativeRetryGuardAction === 'cooldown-retry' ? 'cooldown-retry' : 'stop';
  base.thinScrollbars = base.thinScrollbars !== false;
  base.stickyCodeHeader = base.stickyCodeHeader !== false;
  base.codeSyntaxTheme = ['default', 'one-dark', 'github', 'dracula'].includes(base.codeSyntaxTheme)
    ? base.codeSyntaxTheme
    : 'default';
  base.sendKeyMode = base.sendKeyMode === 'ctrl-enter' ? 'ctrl-enter' : 'enter';
  base.smartScrollLock = base.smartScrollLock !== false;
  base.streamerPrivacyMode = Boolean(base.streamerPrivacyMode);
  base.unreadSectionTopEnabled = base.unreadSectionTopEnabled !== false;
  base.sidebarMonitorBarEnabled = base.sidebarMonitorBarEnabled !== false;
  base.sharedBrowserSessionEnabled = base.sharedBrowserSessionEnabled !== false;
  base.quotaSwitchBannerEnabled = base.quotaSwitchBannerEnabled !== false;
  base.codeBlockActionsEnabled = base.codeBlockActionsEnabled !== false;
  base.lanGatewayEnabled = Boolean(base.lanGatewayEnabled);
  base.lanGatewayToken = String(base.lanGatewayToken ?? '').trim();
  base.proxyUrl = normalizeProxyUrl(base.proxyUrl);
  base.githubRepo = normalizeGithubRepo(base.githubRepo);
  base.autoCheckUpdate = base.autoCheckUpdate !== false;
  base.autoInstallUpdate = Boolean(base.autoInstallUpdate);
  base.autoHealShortcuts = Boolean(base.autoHealShortcuts);
  base.autoRelaunchAfterUpdate = base.autoRelaunchAfterUpdate !== false;
  base.chimeSoundPreset = ['harmonic', 'crystal', 'terminal'].includes(base.chimeSoundPreset)
    ? base.chimeSoundPreset
    : 'harmonic';
  base.webhookEnabled = Boolean(base.webhookEnabled);
  base.webhookType = normalizeWebhookType(base.webhookType);
  base.webhookUrl = normalizeWebhookUrl(base.webhookUrl);
  base.webhookSecret = String(base.webhookSecret ?? '').trim();
  base.webhookEvents = normalizeWebhookEvents(raw.webhookEvents);
  base.webhookIncludeGatewayLink = Boolean(base.webhookIncludeGatewayLink);
  base.postCompactRehydrateEnabled = Boolean(base.postCompactRehydrateEnabled);
  base.preToolSafetyHookEnabled = Boolean(base.preToolSafetyHookEnabled);
  base.preToolSafetyHookMode = normalizePreToolSafetyHookMode(base.preToolSafetyHookMode);
  base.contextThresholdProxyEnabled = Boolean(base.contextThresholdProxyEnabled);
  base.contextThresholdMaxTokens = clampInt(
    base.contextThresholdMaxTokens,
    262144,
    983040,
    DEFAULT_CONFIG.contextThresholdMaxTokens
  );
  base.typingPredictorEnabled = Boolean(base.typingPredictorEnabled);
  base.typingPredictorAiEnabled = Boolean(base.typingPredictorAiEnabled);
  base.promptOptimizerProjectAware = Boolean(base.promptOptimizerProjectAware);
  base.promptOptimizerUseModelRpc = base.promptOptimizerUseModelRpc !== false;
  base.messageBookmarks = normalizeMessageBookmarks(raw.messageBookmarks);
  base.language = normalizeLanguage(base.language);
  base.labs = normalizeLabs(raw.labs);
  base.updatedAt = Number(raw.updatedAt) || 0;
  return base;
}

function maskSecretValue(val) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 8) return '••••••••';
  return `${s.slice(0, 4)}••••${s.slice(-4)}`;
}

function maskSensitiveConfig(cfg = {}) {
  return {
    ...cfg,
    promptOptimizerApiKey: maskSecretValue(cfg.promptOptimizerApiKey),
    lanGatewayToken: maskSecretValue(cfg.lanGatewayToken),
    webhookSecret: maskSecretValue(cfg.webhookSecret)
  };
}

function ensureStorageDir() {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
  }
}

const WIN_LOCK_ERROR_CODES = new Set(['EPERM', 'EBUSY', 'EACCES']);
const PORTABLE_EXCLUDED_KEYS = new Set([
  'promptOptimizerApiKey',
  'lanGatewayToken',
  'webhookSecret',
  'executablePath',
  'updatedAt',
  'minFontSize',
  'maxFontSize',
  'defaultFontSize',
  'minCodeFontSize',
  'maxCodeFontSize',
  'defaultCodeFontSize'
]);

function sleepSyncMs(ms) {
  try {
    const sab = new SharedArrayBuffer(4);
    const view = new Int32Array(sab);
    Atomics.wait(view, 0, 0, ms);
  } catch {
    const end = Date.now() + ms;
    while (Date.now() < end) {}
  }
}

function writeSettingsAtomicSync(settingsObj, targetPath = SETTINGS_PATH) {
  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const payload = JSON.stringify(settingsObj, null, 2);
  const tmpPath = path.join(dir, `${path.basename(targetPath)}.tmp-${process.pid}-${Date.now()}`);
  fs.writeFileSync(tmpPath, payload, 'utf8');

  const maxRetries = 5;
  try {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        fs.renameSync(tmpPath, targetPath);
        return targetPath;
      } catch (err) {
        if (!WIN_LOCK_ERROR_CODES.has(err && err.code) || attempt === maxRetries) {
          throw err;
        }
        sleepSyncMs(35 * (attempt + 1));
      }
    }
  } finally {
    try {
      if (fs.existsSync(tmpPath)) {
        fs.unlinkSync(tmpPath);
      }
    } catch {}
  }
  return targetPath;
}

function parseCorruptBackupStamp(filename) {
  const m = String(filename || '').match(/^settings\.corrupt-(\d+)(?:-(\d+))?\.json$/i);
  if (!m) return { ts: 0, seq: 0 };
  return { ts: Number(m[1]) || 0, seq: Number(m[2]) || 0 };
}

function backupCorruptSettingsSync() {
  try {
    if (!fs.existsSync(SETTINGS_PATH)) return '';
    const ts = Date.now();
    let backupPath = path.join(CONFIG_DIR, `settings.corrupt-${ts}.json`);
    let seq = 1;
    while (fs.existsSync(backupPath)) {
      backupPath = path.join(CONFIG_DIR, `settings.corrupt-${ts}-${seq}.json`);
      seq += 1;
    }
    fs.copyFileSync(SETTINGS_PATH, backupPath);

    const corruptFiles = fs
      .readdirSync(CONFIG_DIR, { withFileTypes: true })
      .filter((e) => e.isFile() && /^settings\.corrupt-.*\.json$/i.test(e.name))
      .map((e) => {
        const full = path.join(CONFIG_DIR, e.name);
        let mtimeMs = 0;
        try {
          mtimeMs = fs.statSync(full).mtimeMs || 0;
        } catch {}
        return { name: e.name, full, mtimeMs, stamp: parseCorruptBackupStamp(e.name) };
      })
      .sort((a, b) => {
        if (b.stamp.ts !== a.stamp.ts) return b.stamp.ts - a.stamp.ts;
        if (b.stamp.seq !== a.stamp.seq) return b.stamp.seq - a.stamp.seq;
        if (b.mtimeMs !== a.mtimeMs) return b.mtimeMs - a.mtimeMs;
        return b.name.localeCompare(a.name);
      });

    for (const stale of corruptFiles.slice(3)) {
      try {
        fs.unlinkSync(stale.full);
      } catch {}
    }
    return backupPath;
  } catch {
    return '';
  }
}

function readConfig() {
  ensureStorageDir();
  if (!fs.existsSync(SETTINGS_PATH)) {
    const initial = normalizeConfig({
      lanGatewayToken: generateRandomToken(16),
      language: detectDefaultLanguage()
    });
    writeSettingsAtomicSync(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(SETTINGS_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Settings JSON root must be an object');
    }
    const normalized = normalizeConfig(parsed);
    if (!normalized.lanGatewayToken) {
      normalized.lanGatewayToken = generateRandomToken(16);
      writeSettingsAtomicSync(normalized);
    }
    return normalized;
  } catch {
    backupCorruptSettingsSync();
    const reset = normalizeConfig({
      lanGatewayToken: generateRandomToken(16),
      language: detectDefaultLanguage()
    });
    writeSettingsAtomicSync(reset);
    return reset;
  }
}

function updateConfig(patch = {}) {
  const current = readConfig();
  const nextLabs =
    patch.labs && typeof patch.labs === 'object'
      ? { ...current.labs, ...patch.labs }
      : current.labs;
  const nextWebhookEvents =
    patch.webhookEvents && typeof patch.webhookEvents === 'object' && !Array.isArray(patch.webhookEvents)
      ? { ...current.webhookEvents, ...patch.webhookEvents }
      : current.webhookEvents;
  const merged = normalizeConfig({
    ...current,
    ...patch,
    labs: nextLabs,
    webhookEvents: nextWebhookEvents,
    updatedAt: Date.now()
  });
  if (!merged.lanGatewayToken) {
    merged.lanGatewayToken = current.lanGatewayToken || generateRandomToken(16);
  }
  ensureStorageDir();
  writeSettingsAtomicSync(merged);
  return merged;
}

function exportPortableSettings(rawConfig) {
  const source =
    rawConfig && typeof rawConfig === 'object' && !Array.isArray(rawConfig)
      ? normalizeConfig(rawConfig)
      : readConfig();
  const out = {};
  for (const key of Object.keys(DEFAULT_CONFIG)) {
    if (PORTABLE_EXCLUDED_KEYS.has(key)) continue;
    const val = source[key];
    if ((key === 'labs' || key === 'webhookEvents') && val && typeof val === 'object' && !Array.isArray(val)) {
      out[key] = { ...val };
    } else if (Array.isArray(val)) {
      out[key] = val.map((item) => (item && typeof item === 'object' ? { ...item } : item));
    } else {
      out[key] = val;
    }
  }
  return out;
}

function resetConfigToDefaults() {
  const current = readConfig();
  const activeGatewayToken = current.lanGatewayToken || generateRandomToken(16);
  const reset = normalizeConfig({
    ...DEFAULT_CONFIG,
    labs: { ...DEFAULT_LABS },
    webhookEvents: { ...DEFAULT_WEBHOOK_EVENTS },
    messageBookmarks: [],
    language: detectDefaultLanguage(),
    lanGatewayToken: activeGatewayToken,
    updatedAt: Date.now()
  });
  writeSettingsAtomicSync(reset);
  return reset;
}

function rotateGatewayToken() {
  return updateConfig({ lanGatewayToken: generateRandomToken(16) });
}

module.exports = {
  PROJECT_ROOT,
  CONFIG_DIR,
  SETTINGS_PATH,
  BRIDGE_TOKEN_PATH,
  IS_INSTALLED_IN_NODE_MODULES,
  DEFAULT_LABS,
  DEFAULT_WEBHOOK_EVENTS,
  DEFAULT_CONFIG,
  PORTABLE_EXCLUDED_KEYS,
  detectDefaultLanguage,
  normalizeProxyUrl,
  normalizeGithubRepo,
  normalizeOptimizerApiType,
  normalizeWebhookType,
  normalizeWebhookUrl,
  normalizeWebhookEvents,
  normalizePreToolSafetyHookMode,
  normalizeMessageBookmarks,
  normalizeConfig,
  generateRandomToken,
  writeBridgeToken,
  readBridgeToken,
  maskSensitiveConfig,
  rotateGatewayToken,
  ensureStorageDir,
  writeSettingsAtomicSync,
  readConfig,
  updateConfig,
  exportPortableSettings,
  resetConfigToDefaults
};
