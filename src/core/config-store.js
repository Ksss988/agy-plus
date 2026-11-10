const fs = require('fs');
const os = require('os');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const PORTABLE_CONFIG_DIR = path.join(PROJECT_ROOT, 'config');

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
  if (process.env.AGYPLUS_USER_CONFIG !== '1') {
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
  thinScrollbars: true,
  language: 'zh-CN',
  labs: { ...DEFAULT_LABS },
  cdpPort: 9229,
  bridgePort: 47835,
  proxyUrl: '',
  autoAcceptSafe: false,
  autoRetryInterrupted: false,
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
  base.customChatWidthEnabled = Boolean(base.customChatWidthEnabled);
  base.colorMode = normalizeColorMode(raw.colorMode);
  base.colorfulMode = base.colorMode !== 'off';
  base.compactMode = Boolean(base.compactMode);
  base.codeBlockWordWrap = Boolean(base.codeBlockWordWrap);
  base.collapseLongCodeBlocks = Boolean(base.collapseLongCodeBlocks);
  base.pastePlainTextFix = Boolean(base.pastePlainTextFix);
  base.promptOptimizerEnabled = base.promptOptimizerEnabled !== false;
  base.promptOptimizerProvider = base.promptOptimizerProvider === 'custom' ? 'custom' : 'native';
  base.promptOptimizerBaseUrl = String(
    base.promptOptimizerBaseUrl ?? DEFAULT_CONFIG.promptOptimizerBaseUrl
  ).trim();
  base.promptOptimizerApiKey = String(base.promptOptimizerApiKey ?? '').trim();
  base.promptOptimizerModel =
    String(base.promptOptimizerModel ?? '').trim() || DEFAULT_CONFIG.promptOptimizerModel;
  base.quotaMonitorEnabled = base.quotaMonitorEnabled !== false;
  base.draftQueueEnabled = base.draftQueueEnabled !== false;
  base.taskCompleteNotify = base.taskCompleteNotify !== false;
  base.convoQuickToolsEnabled = base.convoQuickToolsEnabled !== false;
  base.telemetryPillEnabled = base.telemetryPillEnabled !== false;
  base.promptSnippetsEnabled = base.promptSnippetsEnabled !== false;
  base.autoAcceptSafe = Boolean(base.autoAcceptSafe);
  base.autoRetryInterrupted = Boolean(base.autoRetryInterrupted);
  base.thinScrollbars = base.thinScrollbars !== false;
  base.language = normalizeLanguage(base.language);
  base.labs = normalizeLabs(raw.labs);
  base.updatedAt = Number(raw.updatedAt) || 0;
  return base;
}

function ensureStorageDir() {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
  }
}

function readConfig() {
  ensureStorageDir();
  if (!fs.existsSync(SETTINGS_PATH)) {
    const initial = normalizeConfig();
    fs.writeFileSync(SETTINGS_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(SETTINGS_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return normalizeConfig(parsed);
  } catch {
    return normalizeConfig();
  }
}

function updateConfig(patch = {}) {
  const current = readConfig();
  const nextLabs =
    patch.labs && typeof patch.labs === 'object'
      ? { ...current.labs, ...patch.labs }
      : current.labs;
  const merged = normalizeConfig({
    ...current,
    ...patch,
    labs: nextLabs,
    updatedAt: Date.now()
  });
  ensureStorageDir();
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(merged, null, 2), 'utf8');
  return merged;
}

module.exports = {
  PROJECT_ROOT,
  CONFIG_DIR,
  SETTINGS_PATH,
  DEFAULT_LABS,
  DEFAULT_CONFIG,
  ensureStorageDir,
  readConfig,
  updateConfig
};
