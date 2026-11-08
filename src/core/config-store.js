const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const CONFIG_DIR = path.join(PROJECT_ROOT, 'config');
const SETTINGS_PATH = path.join(CONFIG_DIR, 'settings.json');

const DEFAULT_CONFIG = {
  fontSize: 15,
  minFontSize: 12,
  maxFontSize: 24,
  defaultFontSize: 14,
  cdpPort: 9229,
  bridgePort: 47835,
  proxyUrl: '',
  autoAcceptSafe: false,
  autoRetryInterrupted: false,
  executablePath: ''
};

function ensureStorageDir() {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
  }
}

function readConfig() {
  ensureStorageDir();
  if (!fs.existsSync(SETTINGS_PATH)) {
    fs.writeFileSync(SETTINGS_PATH, JSON.stringify(DEFAULT_CONFIG, null, 2), 'utf8');
    return { ...DEFAULT_CONFIG };
  }
  try {
    const raw = fs.readFileSync(SETTINGS_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    // Migrate legacy daemonPort key if present
    if (parsed.daemonPort && !parsed.bridgePort) {
      parsed.bridgePort = parsed.daemonPort;
    }
    return { ...DEFAULT_CONFIG, ...parsed };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

function updateConfig(patch) {
  const current = readConfig();
  const merged = { ...current, ...patch };
  if (typeof merged.fontSize === 'number') {
    merged.fontSize = Math.max(
      merged.minFontSize,
      Math.min(merged.maxFontSize, Math.round(merged.fontSize))
    );
  }
  ensureStorageDir();
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(merged, null, 2), 'utf8');
  return merged;
}

module.exports = {
  PROJECT_ROOT,
  CONFIG_DIR,
  SETTINGS_PATH,
  DEFAULT_CONFIG,
  ensureStorageDir,
  readConfig,
  updateConfig
};
