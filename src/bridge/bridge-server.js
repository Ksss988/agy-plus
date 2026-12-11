const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const { pathToFileURL } = require('url');
const { spawn, execFileSync } = require('child_process');
const {
  PROJECT_ROOT,
  CONFIG_DIR,
  SETTINGS_PATH,
  DEFAULT_CONFIG,
  PORTABLE_EXCLUDED_KEYS,
  readConfig,
  updateConfig,
  exportPortableSettings,
  resetConfigToDefaults,
  writeBridgeToken,
  readBridgeToken,
  maskSensitiveConfig,
  rotateGatewayToken,
  normalizeOptimizerApiType
} = require('../core/config-store');
const { getAutoStartStatus, setAutoStart } = require('../core/autostart');
const {
  scanAntigravityCache,
  cleanAntigravityCache,
  revealBrainTaskFolder
} = require('../core/cache-manager');
const {
  setKeepAwakeState,
  getKeepAwakeStatus,
  stopInhibitorProcess
} = require('../core/keep-awake');
const {
  VAULT_FILE,
  OAUTH_RECOVERY_FILE,
  readRawVault,
  decryptTokenBundle,
  clearAccountTosDisabled,
  syncActiveSystemAccountIntoVault,
  listVaultAccounts,
  startOAuthLoginSession,
  getOAuthSessionStatus,
  cancelOAuthLoginSession,
  completeManualOAuthOrImport,
  refreshAccountsQuota,
  syncLiveDesktopQuota,
  switchActiveAccount,
  updateAccountMetadata,
  deleteVaultAccount,
  exportVaultBackup,
  requestHttpsViaHttpConnectProxy
} = require('../core/account-vault');
const {
  executeCdpBatch,
  openPersistentCdpSession,
  discoverInspectablePages,
  inspectCdpPortTarget,
  findAvailableCdpPort,
  getDevToolsActivePortFiles
} = require('../core/cdp-client');
const {
  listRunningAgyCliProcesses,
  readDesktopSystemCredential,
  resolveGeminiPaths
} = require('../core/credential-store');
const processLauncher = require('../core/process-launcher');
const {
  findAntigravityShortcuts,
  patchAntigravityShortcuts,
  revertAntigravityShortcuts
} = require('../core/shortcut-patcher');
const { detectInstallMode, checkForUpdates, applyUpdate } = require('../core/updater');
const {
  syncUsageLedger,
  inspectAttachments,
  getLedgerSankeyBreakdown,
  readLedgerFromDisk
} = require('../core/usage-ledger');
const {
  isNodeSqliteSupported,
  readConversationDbTelemetry,
  getCompactionObservations,
  scanToolMcpAnalytics
} = require('../core/sqlite-telemetry');
const { inspectActiveContext, readContextItemById } = require('../core/context-inspector');
const { getHostHooksStatus, syncHostHooks } = require('../core/host-hooks');
const {
  sendWebhookNotification,
  sendTestWebhook,
  sanitizeGatewayDeepLink
} = require('../core/webhook-notifier');
const {
  getContextThresholdProxyStatus,
  startContextThresholdProxy,
  stopContextThresholdProxy,
  clampContextThresholdTokens
} = require('../core/context-threshold-proxy');
const {
  getNativeSidecarStatus,
  installNativeSidecar,
  uninstallNativeSidecar
} = require('../core/native-sidecar');
const {
  MODULES_DIR,
  readModuleBundle,
  buildRuntimePayload,
  buildSidecarI18nPayload
} = require('../injector/runtime-payload');
const {
  startGatewayServer,
  stopGatewayServer,
  revokeGatewaySessions,
  isGatewayRunning,
  getBoundGatewayPorts,
  getGatewayInfo,
  buildUserscript,
  buildExtension
} = require('../../scripts/serve-userscript');
const { renderInstallGuideHtml } = require('./install-guide-page');

const BRIDGE_PROTOCOL_VERSION = 35;
const BRIDGE_LOG_PATH = path.join(CONFIG_DIR, 'bridge.log');
const BRIDGE_LOG_BACKUP_PATH = path.join(CONFIG_DIR, 'bridge.log.1');
const BRIDGE_LOG_MAX_BYTES = 256 * 1024;
const PAYLOAD_ENTRY = path.resolve(__dirname, '..', 'injector', 'runtime-payload.js');
const activeTargets = new Map();
const targetRpcChannels = new Map();
const targetRpcPending = new Map();
const lastHealAttempt = new Map();
const deadProbeCounts = new Map();
const healBackoff = new Map();
const lastFailedBootRev = new Map();
let latestRevision = '';
let lastConnectedPort = null;
let activeServerPort = 0;
let syncInFlight = null;
let daemonApplyPromise = null;
let daemonBridgeToken = '';
let lastHostBinaryStamp = '';
let lastShortcutGuardCheckAt = 0;
let lastShortcutFullScanAt = 0;
let hostRelaunchInFlight = false;
let crashGuardsRegistered = false;

const POST_UPDATE_WATCH_WINDOW_MS = 180 * 1000;
const POST_UPDATE_WATCH_MAX_WINDOW_MS = 10 * 60 * 1000;
const POST_UPDATE_WATCH_INTERVAL_MS = 3000;
const POST_UPDATE_SETTLE_DELAY_MS = 2500;
const POST_UPDATE_DEAD_CDP_GRACE_MS = 10 * 1000;
const POST_UPDATE_RELAUNCH_COOLDOWN_MS = 10 * 60 * 1000;
const SLEEP_WAKE_CLOCK_JUMP_MS = 20 * 1000;
const SLEEP_WAKE_GRACE_MS = 30 * 1000;
const WATCHDOG_CONFIRM_FAILURES = 3;
const WATCHDOG_BACKOFF_BASE_MS = 12 * 1000;
const WATCHDOG_BACKOFF_MAX_MS = 60 * 1000;
const WATCHDOG_MAX_HEAL_ATTEMPTS = 3;
const POST_UPDATE_CONSECUTIVE_CDP_FAILURES = 3;
const LEDGER_CACHE_TTL_MS = 15 * 1000;
const LEDGER_LIVE_SIG_MAX_ENTRIES = 64;

let hadConnectedCdp = false;
let isCdpCurrentlyConnected = false;
let autoRelaunchInFlight = false;
let lastContextProxyCircuitBreak = null;
const cachedLedgerSummary = {
  at: 0,
  summary: null
};
const recentLiveLedgerSigs = new Map();
const sleepWakeState = {
  lastSyncTickAt: 0,
  lastWatchTickAt: 0,
  graceUntil: 0,
  lastWakeDetectedAt: 0,
  lastJumpMs: 0
};
const postUpdateState = {
  baselineBinaryStamp: '',
  detectedBinaryStamp: '',
  binaryChanged: false,
  pendingUpdateDetected: false,
  lastPendingStamp: '',
  watchActive: false,
  watchStartedAt: 0,
  watchUntil: 0,
  watchReason: '',
  watchStatusReason: '',
  watchTickInFlight: false,
  watchTimer: null,
  unresponsiveCdpHostSince: 0,
  unresponsiveCdpHostPids: [],
  consecutiveCdpFailures: 0,
  relaunchBackoffAttempts: 0,
  relaunchNextAllowedAt: 0,
  lastAutoRelaunchAt: 0,
  lastAutoRelaunchStamp: '',
  lastAutoRelaunchResult: '',
  lastAutoRelaunchReason: ''
};

async function runSharedApplyUpdate(server) {
  if (daemonApplyPromise) return daemonApplyPromise;
  let keepLockedForRespawn = false;
  daemonApplyPromise = (async () => {
    const result = await applyUpdate({ force: true, allowCustomRepo: false });
    const command = result.command || '';
    const manualCommand = result.manualCommand || command;
    const shouldRespawn = Boolean(
      result.ok &&
        result.updated &&
        (result.installMode === 'portable' || result.installMode === 'npm-global')
    );
    if (shouldRespawn) {
      keepLockedForRespawn = true;
      setTimeout(() => {
        try {
          stopInhibitorProcess();
          stopGatewayServer();
          stopContextThresholdProxy('bridge-update-respawn').catch(() => {});
          server?.closeAllConnections?.();
          server?.close?.();
        } catch {}
        try {
          spawnDetachedDaemonRespawn();
        } catch {}
        setTimeout(() => process.exit(0), 150);
      }, 250);
    }
    return {
      ...result,
      command,
      manualCommand,
      restarting: shouldRespawn ? true : Boolean(result.restarting)
    };
  })().finally(() => {
    if (!keepLockedForRespawn) {
      daemonApplyPromise = null;
    }
  });
  return daemonApplyPromise;
}

function getActiveBridgeToken() {
  return daemonBridgeToken || readBridgeToken();
}

function escapeRegExp(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function redactBridgeLogText(input, extraSecrets = []) {
  let text =
    input instanceof Error
      ? input.stack || input.message || String(input)
      : String(input == null ? '' : input);
  if (!text) return '';

  const home = os.homedir();
  if (home) {
    const homeVariants = [
      home,
      home.replace(/\\/g, '/'),
      home.replace(/\\/g, '\\\\')
    ];
    for (const variant of [...new Set(homeVariants)]) {
      if (!variant) continue;
      const flags = process.platform === 'win32' ? 'gi' : 'g';
      text = text.replace(new RegExp(escapeRegExp(variant), flags), '~');
    }
  }

  const activeSecrets = [getActiveBridgeToken(), ...(Array.isArray(extraSecrets) ? extraSecrets : [])];
  try {
    if (fs.existsSync(SETTINGS_PATH)) {
      const rawCfg = JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8'));
      if (rawCfg && typeof rawCfg === 'object') {
        if (rawCfg.lanGatewayToken) activeSecrets.push(rawCfg.lanGatewayToken);
        if (rawCfg.promptOptimizerApiKey) activeSecrets.push(rawCfg.promptOptimizerApiKey);
        if (rawCfg.webhookSecret) activeSecrets.push(rawCfg.webhookSecret);
      }
    }
  } catch {}
  for (const secret of activeSecrets) {
    const s = String(secret || '').trim();
    if (s && s.length >= 6) {
      text = text.split(s).join('[REDACTED]');
    }
  }

  const oauthClientSecretPrefix = ['GOCS', 'PX-'].join('');
  text = text
    .replace(new RegExp(`${oauthClientSecretPrefix}[A-Za-z0-9_-]+`, 'g'), `${oauthClientSecretPrefix}[REDACTED]`)
    .replace(/ya29\.[A-Za-z0-9._-]+/g, 'ya29.[REDACTED]')
    .replace(/1\/\/[A-Za-z0-9._-]+/g, '1//[REDACTED]')
    .replace(/\bsk-[A-Za-z0-9_-]{8,}/g, 'sk-[REDACTED]')
    .replace(/\b(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, '$1[REDACTED]')
    .replace(
      /((?:x-agyplus-token|authorization|apikey|api_key|promptoptimizerapikey|langatewaytoken|webhooksecret|webhook_secret|bridgetoken|refresh_token|access_token|client_secret)\s*[:=]\s*["']?)([^\s"',;}{]+)(["']?)/gi,
      '$1[REDACTED]$3'
    )
    .replace(/([?&]token=)[^&\s"']+/gi, '$1[REDACTED]')
    .replace(/(\/install\/)[^/\s"']+(\/agy-plus\.user\.js)/gi, '$1[REDACTED]$2');

  return text;
}

function appendBridgeLog(level, message, err) {
  try {
    if (!fs.existsSync(CONFIG_DIR)) {
      fs.mkdirSync(CONFIG_DIR, { recursive: true });
    }
    try {
      if (fs.existsSync(BRIDGE_LOG_PATH)) {
        const stat = fs.statSync(BRIDGE_LOG_PATH);
        if (stat.size > BRIDGE_LOG_MAX_BYTES) {
          try {
            if (fs.existsSync(BRIDGE_LOG_BACKUP_PATH)) {
              fs.unlinkSync(BRIDGE_LOG_BACKUP_PATH);
            }
          } catch {}
          fs.renameSync(BRIDGE_LOG_PATH, BRIDGE_LOG_BACKUP_PATH);
        }
      }
    } catch {}

    const parts = [String(message || '').trim()];
    if (err !== undefined) {
      parts.push(err instanceof Error ? err.stack || err.message : String(err));
    }
    const redacted = redactBridgeLogText(parts.filter(Boolean).join(' | ')).replace(/\r?\n/g, ' \\n ');
    const line = `[${new Date().toISOString()}] [${String(level || 'INFO').toUpperCase()}] ${redacted}\n`;
    fs.appendFileSync(BRIDGE_LOG_PATH, line, 'utf8');
  } catch {}
}

function readBridgeLogTail(maxLines = 25) {
  const limit = Math.max(1, Math.min(200, Number(maxLines) || 25));
  const result = {
    path: BRIDGE_LOG_PATH,
    exists: false,
    sizeBytes: 0,
    lines: []
  };
  try {
    if (!fs.existsSync(BRIDGE_LOG_PATH)) {
      return result;
    }
    const stat = fs.statSync(BRIDGE_LOG_PATH);
    result.exists = true;
    result.sizeBytes = stat.size;
    const raw = fs.readFileSync(BRIDGE_LOG_PATH, 'utf8');
    const split = raw.split(/\r?\n/).filter((l) => l.length > 0);
    result.lines = split.slice(-limit).map((l) => redactBridgeLogText(l));
  } catch {}
  return result;
}

function registerBridgeCrashGuards() {
  if (crashGuardsRegistered || process.__AGYPLUS_BRIDGE_CRASH_GUARDS__) {
    return false;
  }
  crashGuardsRegistered = true;
  process.__AGYPLUS_BRIDGE_CRASH_GUARDS__ = true;

  process.on('unhandledRejection', (reason) => {
    const safeMsg = redactBridgeLogText(reason);
    appendBridgeLog('ERROR', 'unhandledRejection', reason);
    try {
      console.error('[agy-plus] Unhandled rejection:', safeMsg);
    } catch {}
  });

  process.on('uncaughtException', (err) => {
    const safeMsg = redactBridgeLogText(err);
    appendBridgeLog('FATAL', 'uncaughtException', err);
    try {
      console.error('[agy-plus] Uncaught exception:', safeMsg);
    } catch {}
  });

  return true;
}

function safeEqualToken(provided, expected) {
  const a = String(provided || '').trim();
  const b = String(expected || '').trim();
  if (!a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isAllowedLoopbackOrigin(origin) {
  if (!origin) return true;
  const o = String(origin).trim();
  return (
    /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(o) ||
    /^vscode-file:\/\//i.test(o) ||
    /^app:\/\//i.test(o)
  );
}

const DEFAULT_HOST_COMPAT_META = {
  minHostVersion: '2.30.0',
  testedHostVersion: '2.39.0'
};

function readCurrentPkgVersion() {
  try {
    const pkgPath = path.resolve(__dirname, '..', '..', 'package.json');
    const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    return String(parsed.version || '0.1.0').trim() || '0.1.0';
  } catch {
    return '0.1.0';
  }
}

function readHostCompatMeta() {
  try {
    const pkgPath = path.resolve(__dirname, '..', '..', 'package.json');
    const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const meta =
      parsed && typeof parsed.agyPlus === 'object' && parsed.agyPlus ? parsed.agyPlus : {};
    const minHostVersion =
      String(meta.minHostVersion || DEFAULT_HOST_COMPAT_META.minHostVersion).trim() ||
      DEFAULT_HOST_COMPAT_META.minHostVersion;
    const testedHostVersion =
      String(meta.testedHostVersion || DEFAULT_HOST_COMPAT_META.testedHostVersion).trim() ||
      DEFAULT_HOST_COMPAT_META.testedHostVersion;
    return { minHostVersion, testedHostVersion };
  } catch {
    return { ...DEFAULT_HOST_COMPAT_META };
  }
}

function isLoopbackRemoteAddress(addr) {
  if (!addr) return true;
  const s = String(addr).trim();
  return s === '127.0.0.1' || s === '::1' || s === '::ffff:127.0.0.1';
}

function isStrictDesktopHostRequest(req) {
  if (!req) return false;
  if (!isLoopbackRemoteAddress(req.socket && req.socket.remoteAddress)) return false;
  if (!isAllowedLoopbackOrigin(req.headers && req.headers.origin)) return false;
  if (
    req.headers &&
    (req.headers['x-forwarded-for'] ||
      req.headers['x-forwarded-host'] ||
      req.headers['x-agyplus-gateway-client'])
  ) {
    return false;
  }
  const cookieHeader = String((req.headers && req.headers.cookie) || '');
  if (cookieHeader.includes('agyplus_gw_session=')) {
    return false;
  }
  const expected = getActiveBridgeToken();
  if (!expected) return false;
  const headerToken = req.headers && req.headers['x-agyplus-token'];
  return Boolean(headerToken && safeEqualToken(headerToken, expected));
}

function spawnDetachedDaemonRespawn() {
  const selfScript = path.resolve(__dirname, 'bridge-server.js');
  if (process.platform === 'win32') {
    const sysRoot = process.env.SystemRoot || 'C:\\Windows';
    const conhost = path.join(sysRoot, 'System32', 'conhost.exe');
    const hasConhost = fs.existsSync(conhost);
    try {
      const psCmd = hasConhost
        ? '$cmd = """$env:AGYPLUS_CONHOST"" --headless ""$env:AGYPLUS_NODE"" ""$env:AGYPLUS_BRIDGE"" --respawn"; $r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $cmd }; if (-not $r -or $r.ReturnValue -ne 0) { exit 1 }'
        : '$cmd = """$env:AGYPLUS_NODE"" ""$env:AGYPLUS_BRIDGE"" --respawn"; $r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $cmd }; if (-not $r -or $r.ReturnValue -ne 0) { exit 1 }';
      execFileSync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', psCmd],
        {
          env: {
            ...process.env,
            AGYPLUS_CONHOST: conhost,
            AGYPLUS_NODE: process.execPath,
            AGYPLUS_BRIDGE: selfScript
          },
          windowsHide: true,
          timeout: 6000,
          stdio: 'ignore'
        }
      );
      return;
    } catch {
      // Fallback to direct detached spawn if WMI is unavailable
    }
    if (hasConhost) {
      const child = spawn(conhost, ['--headless', process.execPath, selfScript, '--respawn'], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true
      });
      child.unref();
      return;
    }
  }
  const child = spawn(process.execPath, [selfScript, '--respawn'], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true
  });
  child.unref();
}

function isValidBridgeRequestToken(req) {
  const expected = getActiveBridgeToken();
  if (!expected) return false;
  const headerToken = req.headers['x-agyplus-token'];
  if (headerToken && safeEqualToken(headerToken, expected)) return true;
  if ((req.method === 'GET' || req.method === 'HEAD') && req.url) {
    try {
      const u = new URL(req.url, 'http://127.0.0.1');
      const qToken = u.searchParams.get('token');
      if (qToken && safeEqualToken(qToken, expected)) return true;
      const pathMatch = u.pathname.match(/^\/install\/([^/]+)\/agy-plus\.user\.js$/);
      if (pathMatch) {
        const pToken = decodeURIComponent(pathMatch[1]);
        if (pToken && safeEqualToken(pToken, expected)) return true;
      }
    } catch {}
  }
  return false;
}

function openLocalBrowserUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || /[\r\n\0]/.test(trimmed)) {
    throw new Error('Invalid URL');
  }
  const parsed = new URL(trimmed);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are permitted');
  }
  const safeHref = parsed.href;
  if (process.platform === 'win32') {
    spawn('rundll32.exe', ['url.dll,FileProtocolHandler', safeHref], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true
    }).unref();
  } else if (process.platform === 'darwin') {
    spawn('open', [safeHref], { detached: true, stdio: 'ignore' }).unref();
  } else {
    spawn('xdg-open', [safeHref], { detached: true, stdio: 'ignore' }).unref();
  }
}

function computePayloadRevision() {
  try {
    const entrySource = fs.readFileSync(PAYLOAD_ENTRY, 'utf8');
    const moduleSource = readModuleBundle();
    return crypto
      .createHash('sha1')
      .update(`${entrySource}|${moduleSource}`)
      .digest('hex')
      .slice(0, 12);
  } catch {
    return String(Date.now());
  }
}

function isMaskedSecretPlaceholder(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  return trimmed.includes('••••') || /^\*{4,}$/.test(trimmed) || trimmed === '[REDACTED]';
}

function composeRuntimeScript(config, revision, activePort) {
  const hostCompat = readHostCompatMeta();
  const maskedCfg = maskSensitiveConfig(config);
  return buildRuntimePayload({
    ...config,
    webhookSecret: maskedCfg.webhookSecret || '',
    hasWebhookSecret: Boolean(String(config?.webhookSecret || '').trim()),
    appVersion: readCurrentPkgVersion(),
    minHostVersion: hostCompat.minHostVersion,
    testedHostVersion: hostCompat.testedHostVersion,
    installMode: detectInstallMode(),
    cdpPort: activePort || config.cdpPort,
    updatedAt: config.updatedAt || 0,
    revision,
    bridgeToken: getActiveBridgeToken(),
    autoStart: getAutoStartStatus(),
    gateway: getGatewayInfo(undefined, { includeToken: true })
  });
}

function closeAllTargetRpcBindings() {
  for (const ch of targetRpcChannels.values()) {
    try {
      ch.session?.close?.();
    } catch {}
  }
  targetRpcChannels.clear();
  targetRpcPending.clear();
}

function forwardCdpRpcToLoopback(bridgePort, reqObj) {
  return new Promise((resolve, reject) => {
    const method = String(reqObj?.method || 'GET').toUpperCase();
    const rawHeaders = reqObj?.headers && typeof reqObj.headers === 'object' ? reqObj.headers : {};
    const safeHeaders = { Origin: `http://127.0.0.1:${bridgePort}` };
    const blocked = new Set([
      'host',
      'origin',
      'connection',
      'content-length',
      'transfer-encoding',
      'x-forwarded-for',
      'x-forwarded-host',
      'x-agyplus-gateway-client',
      'cookie'
    ]);
    for (const [k, v] of Object.entries(rawHeaders)) {
      const lower = String(k || '').toLowerCase();
      if (!lower || blocked.has(lower) || typeof v !== 'string') continue;
      safeHeaders[k] = v;
    }
    const activeTok = getActiveBridgeToken();
    if (activeTok) {
      for (const hk of Object.keys(safeHeaders)) {
        if (hk.toLowerCase() === 'x-agyplus-token') {
          delete safeHeaders[hk];
        }
      }
      safeHeaders['X-AGYPlus-Token'] = activeTok;
    }
    const bodyBuf = reqObj?.body != null ? Buffer.from(String(reqObj.body), 'utf8') : null;
    if (bodyBuf && !('Content-Length' in safeHeaders) && !('content-length' in safeHeaders)) {
      safeHeaders['Content-Length'] = String(bodyBuf.length);
    }

    const req = http.request(
      {
        host: '127.0.0.1',
        port: bridgePort,
        path: reqObj.route,
        method,
        headers: safeHeaders,
        timeout: 50000
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const resHeaders = {};
          for (const [hk, hv] of Object.entries(res.headers || {})) {
            const hl = hk.toLowerCase();
            if (hl === 'transfer-encoding' || hl === 'connection' || hl === 'content-length') continue;
            resHeaders[hk] = Array.isArray(hv) ? hv.join(', ') : String(hv || '');
          }
          resolve({
            status: res.statusCode || 200,
            statusText: res.statusMessage || '',
            headers: resHeaders,
            bodyBase64: Buffer.concat(chunks).toString('base64')
          });
        });
        res.on('error', reject);
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('Bridge loopback RPC timeout'));
    });
    req.on('error', reject);
    if (bodyBuf) req.write(bodyBuf);
    req.end();
  });
}

function ensureTargetRpcBinding(targetKey, wsEndpoint, bridgePort) {
  const existing = targetRpcChannels.get(targetKey);
  if (
    existing &&
    existing.wsEndpoint === wsEndpoint &&
    existing.bridgePort === bridgePort &&
    existing.session &&
    !existing.session.isClosed()
  ) {
    return Promise.resolve(existing);
  }
  const inflight = targetRpcPending.get(targetKey);
  if (inflight) return inflight;

  const job = (async () => {
    if (existing) {
      try {
        existing.session?.close?.();
      } catch {}
      targetRpcChannels.delete(targetKey);
    }
    let session = null;
    try {
      session = await openPersistentCdpSession(wsEndpoint, {
        connectTimeoutMs: 2500,
        onEvent: (evt) => {
          if (evt?.method !== 'Runtime.bindingCalled' || evt?.params?.name !== '__agyplusBridgeRpc') {
            return;
          }
          let reqObj = null;
          try {
            reqObj = JSON.parse(evt.params.payload || '{}');
          } catch {
            return;
          }
          if (
            !reqObj ||
            typeof reqObj.id !== 'string' ||
            reqObj.id.length === 0 ||
            reqObj.id.length > 96 ||
            typeof reqObj.route !== 'string' ||
            !reqObj.route.startsWith('/') ||
            reqObj.route.includes('://')
          ) {
            return;
          }
          session
            .send('Runtime.evaluate', {
              expression: `window.__agyplusBridgeRpcAck&&window.__agyplusBridgeRpcAck(${JSON.stringify(reqObj.id)})`,
              awaitPromise: false
            }, 3000)
            .catch(() => {});

          forwardCdpRpcToLoopback(bridgePort, reqObj)
            .then((res) => ({ id: reqObj.id, ...res }))
            .catch((err) => ({ id: reqObj.id, transportError: err?.message || 'Bridge RPC failed' }))
            .then((outPkt) =>
              session.send(
                'Runtime.evaluate',
                {
                  expression: `window.__agyplusBridgeRpcDeliver&&window.__agyplusBridgeRpcDeliver(${JSON.stringify(outPkt)})`,
                  awaitPromise: false
                },
                5000
              )
            )
            .catch(() => {});
        },
        onClose: () => {
          const cur = targetRpcChannels.get(targetKey);
          if (cur && cur.session === session) {
            targetRpcChannels.delete(targetKey);
          }
        }
      });
      await session.send('Runtime.enable', {}, 2000);
      await session.send('Runtime.addBinding', { name: '__agyplusBridgeRpc' }, 2000);
      const activeTok = getActiveBridgeToken();
      const syncTokenExpr = `(() => {
        try {
          const tok = ${JSON.stringify(activeTok || '')};
          if (tok) {
            window.__AGYPLUS_BRIDGE_TOKEN__ = tok;
            if (window.__AGYPLUS_CTX__) window.__AGYPLUS_CTX__.bridgeToken = tok;
          }
          const c = window.__AGYPLUS_CTX__;
          if (
            c?.vaultState?.bridgeError ||
            (typeof document !== 'undefined' && document.querySelector('[data-agyplus-role="vault-bridge-retry"]'))
          ) {
            c?.fetchVaultAccounts?.(true);
          }
        } catch {}
      })()`;
      session
        .send('Runtime.evaluate', { expression: syncTokenExpr, awaitPromise: false }, 2000)
        .catch(() => {});
      const record = { wsEndpoint, bridgePort, session };
      targetRpcChannels.set(targetKey, record);
      return record;
    } catch (err) {
      if (session) {
        try {
          session.close();
        } catch {}
      }
      throw err;
    }
  })().finally(() => {
    if (targetRpcPending.get(targetKey) === job) {
      targetRpcPending.delete(targetKey);
    }
  });

  targetRpcPending.set(targetKey, job);
  return job;
}

/**
 * Evaluate whether a renderer snapshot represents a dead/blank/chrome-error window
 * strictly from structural signals (never scanning user chat text or titles).
 */
function evaluateWatchdogPageState(snap) {
  if (!snap || typeof snap !== 'object') {
    return { isErrorOrBlank: false, reason: '' };
  }
  const url = String(snap.url || '');
  const readyState = String(snap.readyState || '');
  const hasRoot = Boolean(snap.hasRoot);
  const rootChildren = Number(snap.rootChildren || 0);
  const bodyChildren = Number(snap.bodyChildren || 0);
  const hasUiShell = Boolean(snap.hasUiShell);

  if (url.startsWith('chrome-error://')) {
    return { isErrorOrBlank: true, reason: 'chrome-error' };
  }
  if (readyState === 'complete') {
    if (hasRoot && rootChildren === 0 && !hasUiShell) {
      return { isErrorOrBlank: true, reason: 'empty-root' };
    }
    if (!hasRoot && bodyChildren === 0 && !url.includes('/c/')) {
      return { isErrorOrBlank: true, reason: 'empty-body' };
    }
  }
  return { isErrorOrBlank: false, reason: '' };
}

function computeExponentialBackoffMs(
  attemptIndex = 0,
  baseMs = WATCHDOG_BACKOFF_BASE_MS,
  maxMs = WATCHDOG_BACKOFF_MAX_MS
) {
  const safeIdx = Math.max(0, Math.floor(Number(attemptIndex) || 0));
  const safeBase = Math.max(1000, Number(baseMs) || WATCHDOG_BACKOFF_BASE_MS);
  const safeMax = Math.max(safeBase, Number(maxMs) || WATCHDOG_BACKOFF_MAX_MS);
  return Math.min(safeMax, Math.round(safeBase * Math.pow(2, safeIdx)));
}

function detectSleepWakeJump(tracker, nowMs = Date.now(), options = {}) {
  const now = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
  const jumpThresholdMs = Math.max(
    1000,
    Number(options.jumpThresholdMs) || SLEEP_WAKE_CLOCK_JUMP_MS
  );
  const graceMs = Math.max(0, Number(options.graceMs ?? SLEEP_WAKE_GRACE_MS));
  const field = String(options.tickField || 'lastTickAt');
  const prevTickAt = Number(tracker && tracker[field]) || 0;
  const deltaMs = prevTickAt > 0 ? now - prevTickAt : 0;
  if (tracker && typeof tracker === 'object') {
    tracker[field] = now;
  }
  const jumped = deltaMs > jumpThresholdMs;
  if (jumped && tracker && typeof tracker === 'object') {
    tracker.graceUntil = Math.max(Number(tracker.graceUntil) || 0, now + graceMs);
    tracker.lastWakeDetectedAt = now;
    tracker.lastJumpMs = deltaMs;
  }
  const graceUntil = Number(tracker && tracker.graceUntil) || 0;
  const graceRemainingMs = Math.max(0, graceUntil - now);
  return {
    jumped,
    deltaMs,
    inGrace: graceRemainingMs > 0,
    graceUntil,
    graceRemainingMs
  };
}

function getSleepWakeState(nowMs = Date.now()) {
  const now = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
  const graceRemainingMs = Math.max(0, (Number(sleepWakeState.graceUntil) || 0) - now);
  return {
    inGrace: graceRemainingMs > 0,
    graceUntil: Number(sleepWakeState.graceUntil) || 0,
    graceRemainingMs,
    lastWakeDetectedAt: Number(sleepWakeState.lastWakeDetectedAt) || 0,
    lastJumpMs: Number(sleepWakeState.lastJumpMs) || 0,
    clockJumpThresholdMs: SLEEP_WAKE_CLOCK_JUMP_MS,
    graceWindowMs: SLEEP_WAKE_GRACE_MS
  };
}

function resetSleepWakeState() {
  sleepWakeState.lastSyncTickAt = 0;
  sleepWakeState.lastWatchTickAt = 0;
  sleepWakeState.graceUntil = 0;
  sleepWakeState.lastWakeDetectedAt = 0;
  sleepWakeState.lastJumpMs = 0;
}

function resetFailureCountersOnSleepWake(deltaMs, graceMs = SLEEP_WAKE_GRACE_MS) {
  consecutiveDiscoveryMisses = 0;
  deadProbeCounts.clear();
  healBackoff.clear();
  postUpdateState.unresponsiveCdpHostSince = 0;
  postUpdateState.unresponsiveCdpHostPids = [];
  postUpdateState.consecutiveCdpFailures = 0;
  postUpdateState.relaunchBackoffAttempts = 0;
  postUpdateState.relaunchNextAllowedAt = 0;
  appendBridgeLog(
    'INFO',
    `Detected system sleep/wake clock jump (${Math.round(deltaMs / 1000)}s); cleared failure counters and entering ${Math.round(graceMs / 1000)}s wake grace period`
  );
}

function checkSleepWakeState(channel = 'sync', nowMs = Date.now(), options = {}) {
  const tickField = channel === 'watch' ? 'lastWatchTickAt' : 'lastSyncTickAt';
  const res = detectSleepWakeJump(sleepWakeState, nowMs, { ...options, tickField });
  if (res.jumped) {
    resetFailureCountersOnSleepWake(
      res.deltaMs,
      Number(options.graceMs ?? SLEEP_WAKE_GRACE_MS)
    );
  }
  return res;
}

let syncInFlightStartedAt = 0;

async function syncRendererTargets(forceUpdate = false) {
  if (syncInFlight && !forceUpdate && Date.now() - syncInFlightStartedAt < 15000) {
    return syncInFlight;
  }
  syncInFlightStartedAt = Date.now();
  const run = syncRendererTargetsImpl(forceUpdate);
  syncInFlight = run.finally(() => {
    if (syncInFlight === run) {
      syncInFlight = null;
      syncInFlightStartedAt = 0;
    }
  });
  return syncInFlight;
}

let consecutiveDiscoveryMisses = 0;

async function syncRendererTargetsImpl(forceUpdate = false) {
  const wakeStatus = checkSleepWakeState('sync', Date.now());
  const config = readConfig();
  const revision = computePayloadRevision();
  const currentAppVersion = readCurrentPkgVersion();
  const activeBridgeToken = getActiveBridgeToken();
  latestRevision = revision;

  const excludePorts = [Number(config.bridgePort) || 47835, ...getBoundGatewayPorts()];
  const discovery = await discoverInspectablePages(config.cdpPort, { excludePorts });
  if (!discovery.connected) {
    if (wakeStatus.inGrace) {
      consecutiveDiscoveryMisses = 0;
      return {
        connected: false,
        activePort: null,
        injectedCount: 0,
        revision,
        inSleepWakeGrace: true,
        graceRemainingMs: wakeStatus.graceRemainingMs
      };
    }
    consecutiveDiscoveryMisses += 1;
    if (
      consecutiveDiscoveryMisses >= POST_UPDATE_CONSECUTIVE_CDP_FAILURES &&
      hadConnectedCdp &&
      isCdpCurrentlyConnected
    ) {
      isCdpCurrentlyConnected = false;
      startPostUpdateWatch('cdp-disconnected');
    }
    if (consecutiveDiscoveryMisses >= 4) {
      lastConnectedPort = null;
      if (activeTargets.size > 0) activeTargets.clear();
      if (lastHealAttempt.size > 0) lastHealAttempt.clear();
      if (deadProbeCounts.size > 0) deadProbeCounts.clear();
      if (healBackoff.size > 0) healBackoff.clear();
      if (lastFailedBootRev.size > 0) lastFailedBootRev.clear();
      closeAllTargetRpcBindings();
    }
    return { connected: false, activePort: null, injectedCount: 0, revision };
  }
  consecutiveDiscoveryMisses = 0;

  const wasConnected = isCdpCurrentlyConnected;
  hadConnectedCdp = true;
  isCdpCurrentlyConnected = true;
  if (!wasConnected) {
    handleCdpConnectedTransition(config);
  }

  const { activePort, pages } = discovery;
  lastConnectedPort = activePort;
  if (activeServerPort > 0) {
    const liveKeys = new Set(pages.map((p) => `${activePort}:${p.id}`));
    for (const [k, ch] of targetRpcChannels.entries()) {
      if (!liveKeys.has(k)) {
        try {
          ch.session?.close?.();
        } catch {}
        targetRpcChannels.delete(k);
      }
    }
  }

  let injectedCount = 0;
  for (const page of pages) {
    if (page.isVerifiedWorkbench === false) {
      continue;
    }
    const targetKey = `${activePort}:${page.id}`;
    const prevRecord = activeTargets.get(targetKey);
    if (page.targetKind === 'swarm-sidecar') {
      const targetLang = config.language === 'en-US' ? 'en-US' : 'zh-CN';
      let needsSidecarInject = forceUpdate;
      if (!needsSidecarInject) {
        try {
          const sidecarProbe = await executeCdpBatch(
            page.webSocketDebuggerUrl,
            [
              {
                method: 'Runtime.evaluate',
                params: {
                  expression: `(() => ({
                    ok: Boolean(
                      location.href !== 'about:blank' &&
                      window.__AGYPLUS_SIDECAR_I18N__ === true &&
                      Boolean(window.__AGYPLUS_SIDECAR_OBSERVER__ || document.readyState === 'loading') &&
                      window.__AGYPLUS_REVISION__ === ${JSON.stringify(revision)} &&
                      window.__AGYPLUS_LANG__ === ${JSON.stringify(targetLang)}
                    )
                  }))()`,
                  returnByValue: true
                }
              }
            ],
            1200
          );
          if (sidecarProbe[1]?.result?.result?.value?.ok) {
            if (!prevRecord || prevRecord.revision !== revision) {
              activeTargets.set(targetKey, {
                revision,
                scriptId: prevRecord ? prevRecord.scriptId : null
              });
            }
            injectedCount++;
            continue;
          }
          needsSidecarInject = true;
        } catch {
          // OOPIF iframes can navigate/reload under the same targetKey; never permanently skip on probe failure
          needsSidecarInject = true;
        }
      }
      if (needsSidecarInject) {
        try {
          const sidecarScript = buildSidecarI18nPayload({ language: targetLang, revision });
          let nextScriptId = prevRecord ? prevRecord.scriptId : null;
          if (page.type === 'page') {
            try {
              const regCommands = [{ method: 'Page.enable' }];
              if (prevRecord && prevRecord.scriptId) {
                regCommands.push({
                  method: 'Page.removeScriptToEvaluateOnNewDocument',
                  params: { identifier: prevRecord.scriptId }
                });
              }
              regCommands.push({
                method: 'Page.addScriptToEvaluateOnNewDocument',
                params: { source: sidecarScript }
              });
              const regRes = await executeCdpBatch(page.webSocketDebuggerUrl, regCommands, 2000);
              const regList = Array.isArray(regRes) ? regRes : Object.values(regRes || {});
              const addRes = regList.find((item) => item && item.result && item.result.identifier);
              if (addRes) nextScriptId = addRes.result.identifier;
            } catch {}
          }
          const evalRes = await executeCdpBatch(
            page.webSocketDebuggerUrl,
            [
              {
                method: 'Runtime.evaluate',
                params: { expression: sidecarScript, awaitPromise: false }
              }
            ],
            3000
          );
          const evalReply = evalRes && evalRes[1];
          const evalFailed = Boolean(
            !evalReply || evalReply.error || (evalReply.result && evalReply.result.exceptionDetails)
          );
          if (evalFailed) {
            activeTargets.delete(targetKey);
          } else {
            activeTargets.set(targetKey, {
              revision,
              scriptId: nextScriptId
            });
            injectedCount++;
          }
        } catch {
          activeTargets.delete(targetKey);
        }
      }
      continue;
    }
    if (forceUpdate) {
      lastFailedBootRev.delete(targetKey);
    }
    try {
      const pageProbe = await executeCdpBatch(
        page.webSocketDebuggerUrl,
        [
          {
            method: 'Runtime.evaluate',
            params: {
              expression: `(() => {
                const url = location.href || '';
                const readyState = document.readyState || '';
                const root = document.getElementById('root');
                const hasRoot = Boolean(root);
                const rootChildren = root ? root.children.length : 0;
                const bodyChildren = document.body ? document.body.children.length : 0;
                const hasUiShell = Boolean(
                  document.querySelector('[data-panel-group-id], [role="main"], .monaco-workbench, textarea')
                );
                const revMatches = window.__AGYPLUS_REVISION__ === ${JSON.stringify(revision)};
                const verMatches = String((window.__AGYPLUS_BOOTSTRAP__ && window.__AGYPLUS_BOOTSTRAP__.appVersion) || '') === ${JSON.stringify(currentAppVersion)};
                const tokenMatches = !${JSON.stringify(activeBridgeToken)} || window.__AGYPLUS_BRIDGE_TOKEN__ === ${JSON.stringify(activeBridgeToken)};
                const bootOk = window.__AGYPLUS_BOOT_OK__ === true;
                const hasThemePatch = Boolean(document.getElementById('agyplus-theme-patch'));
                return {
                  url,
                  readyState,
                  hasRoot,
                  rootChildren,
                  bodyChildren,
                  hasUiShell,
                  revMatches,
                  verMatches,
                  bootOk,
                  hasAgyPlus: Boolean(revMatches && verMatches && tokenMatches && bootOk && hasThemePatch)
                };
              })()`,
              returnByValue: true
            }
          }
        ],
        1200
      );

      const probeVal = pageProbe[1]?.result?.result?.value;
      const wdState = evaluateWatchdogPageState(probeVal);
      if (wdState.isErrorOrBlank) {
        const now = Date.now();
        if (now < (Number(sleepWakeState.graceUntil) || 0)) {
          deadProbeCounts.delete(targetKey);
          if (wdState.reason === 'chrome-error') {
            continue;
          }
        } else {
          const nextDead = (deadProbeCounts.get(targetKey) || 0) + 1;
          deadProbeCounts.set(targetKey, nextDead);
          const backoff = healBackoff.get(targetKey) || { attempts: 0, nextAllowedAt: 0 };
          if (
            nextDead >= WATCHDOG_CONFIRM_FAILURES &&
            backoff.attempts < WATCHDOG_MAX_HEAL_ATTEMPTS &&
            now >= backoff.nextAllowedAt
          ) {
            console.log(
              `[agy-plus Watchdog] Detected blank/error window on ${targetKey} (${wdState.reason}, ${probeVal.url}, failures=${nextDead}/${WATCHDOG_CONFIRM_FAILURES}), triggering self-healing reload (attempt ${backoff.attempts + 1}/${WATCHDOG_MAX_HEAL_ATTEMPTS})...`
            );
            await executeCdpBatch(
              page.webSocketDebuggerUrl,
              [{ method: 'Page.reload', params: { ignoreCache: false } }],
              1500
            ).catch(() => {});
            const completedAt = Date.now();
            const delayMs = computeExponentialBackoffMs(backoff.attempts);
            healBackoff.set(targetKey, {
              attempts: backoff.attempts + 1,
              nextAllowedAt: completedAt + delayMs,
              lastCompletedAt: completedAt
            });
            lastHealAttempt.set(targetKey, completedAt);
            deadProbeCounts.set(targetKey, 0);
            continue;
          }
          if (wdState.reason === 'chrome-error') {
            continue;
          }
        }
      } else if (probeVal) {
        deadProbeCounts.delete(targetKey);
        healBackoff.delete(targetKey);
      }

      if (activeServerPort > 0) {
        await ensureTargetRpcBinding(targetKey, page.webSocketDebuggerUrl, activeServerPort).catch(() => {});
      }

      if (!forceUpdate && probeVal && probeVal.hasAgyPlus) {
        lastFailedBootRev.delete(targetKey);
        if (!prevRecord || prevRecord.revision !== revision) {
          activeTargets.set(targetKey, {
            revision,
            scriptId: prevRecord ? prevRecord.scriptId : null
          });
        }
        injectedCount++;
        continue;
      }
      if (!forceUpdate && probeVal && probeVal.revMatches && !probeVal.bootOk) {
        const failRec = lastFailedBootRev.get(targetKey);
        const now = Date.now();
        if (failRec && failRec.revision === revision && now - failRec.at < 10000) {
          continue;
        }
        lastFailedBootRev.set(targetKey, { revision, at: now });
      }
      if (!forceUpdate && !probeVal && prevRecord && prevRecord.revision === revision) {
        injectedCount++;
        continue;
      }
    } catch {
      if (!forceUpdate && prevRecord && prevRecord.revision === revision) {
        continue;
      }
    }

    try {
      const script = composeRuntimeScript(config, revision, activePort);
      const commands = [{ method: 'Page.enable' }];
      if (prevRecord && prevRecord.scriptId) {
        commands.push({
          method: 'Page.removeScriptToEvaluateOnNewDocument',
          params: { identifier: prevRecord.scriptId }
        });
      }
      commands.push(
        {
          method: 'Page.addScriptToEvaluateOnNewDocument',
          params: { source: script }
        },
        {
          method: 'Runtime.evaluate',
          params: { expression: script, awaitPromise: false }
        }
      );

      const responses = await executeCdpBatch(page.webSocketDebuggerUrl, commands, 10000);
      const addCmdIdx = prevRecord && prevRecord.scriptId ? 3 : 2;
      const scriptId = responses[addCmdIdx]?.result?.identifier || null;

      activeTargets.set(targetKey, { revision, scriptId });
      injectedCount++;
      console.log(
        `[agy-plus] Synced runtime [${revision}] -> ${page.title || page.id} (cdp=127.0.0.1:${activePort}, ui=${config.fontSize}px, lang=${config.language})`
      );
    } catch (err) {
      console.warn(`[agy-plus] Target sync skipped (${page.id}): ${err.message}`);
    }
  }

  return { connected: true, activePort, injectedCount, revision };
}

function summarizeHostShortcuts(config) {
  const cfg = config || readConfig();
  const targetPort = Number(cfg.cdpPort) || 9229;
  if (process.platform !== 'win32') {
    return {
      supported: false,
      total: 0,
      patched: 0,
      unpatched: 0,
      targetPort,
      autoHealShortcuts: false
    };
  }
  try {
    const scan = findAntigravityShortcuts();
    const list = Array.isArray(scan && scan.shortcuts) ? scan.shortcuts : [];
    let patched = 0;
    for (const sc of list) {
      if (sc && sc.hasDebugPort && Number(sc.debugPort) === targetPort) {
        patched += 1;
      }
    }
    return {
      supported: true,
      total: list.length,
      patched,
      unpatched: Math.max(0, list.length - patched),
      targetPort,
      autoHealShortcuts: Boolean(cfg.autoHealShortcuts)
    };
  } catch (err) {
    return {
      supported: true,
      total: 0,
      patched: 0,
      unpatched: 0,
      targetPort,
      autoHealShortcuts: Boolean(cfg.autoHealShortcuts),
      error: err && err.message ? err.message : String(err)
    };
  }
}

function evaluatePostUpdateAutoRelaunch(input = {}) {
  const autoRelaunchAfterUpdate = input.autoRelaunchAfterUpdate !== false;
  const hadConnected = Boolean(input.hadConnectedCdp);
  const cdpConnected = Boolean(input.cdpConnected);
  const binaryChanged = Boolean(input.binaryChanged);
  const currentBinaryStamp = String(input.currentBinaryStamp || '').trim();
  const pendingUpdateDetected = Boolean(input.pendingUpdateDetected);
  const updaterRunning = Boolean(input.updaterRunning);
  const runningWithoutCdp = Boolean(input.runningWithoutCdp);
  const runningWithCdp = Boolean(input.runningWithCdp);
  const runningHostCount = Math.max(0, Number(input.runningHostCount) || 0);
  const runningAnyHost = Boolean(runningWithoutCdp || runningWithCdp || runningHostCount > 0);
  const inFlight = Boolean(input.autoRelaunchInFlight);
  const lastAutoRelaunchStamp = String(input.lastAutoRelaunchStamp || '').trim();
  const lastAutoRelaunchAt = Number(input.lastAutoRelaunchAt) || 0;
  const now = Number.isFinite(Number(input.now)) ? Number(input.now) : Date.now();
  const cooldownMs = Math.max(
    0,
    Number.isFinite(Number(input.cooldownMs))
      ? Number(input.cooldownMs)
      : POST_UPDATE_RELAUNCH_COOLDOWN_MS
  );
  const deadCdpGraceMs = Math.max(
    0,
    Number.isFinite(Number(input.deadCdpGraceMs))
      ? Number(input.deadCdpGraceMs)
      : POST_UPDATE_DEAD_CDP_GRACE_MS
  );
  const unresponsiveCdpElapsedMs = Math.max(0, Number(input.unresponsiveCdpElapsedMs) || 0);
  const inSleepWakeGrace = Boolean(input.inSleepWakeGrace);
  const sleepWakeGraceRemainingMs = Math.max(0, Number(input.sleepWakeGraceRemainingMs) || 0);
  const relaunchNextAllowedAt = Number(input.relaunchNextAllowedAt) || 0;
  const hasConsecutiveFailureCount =
    input.consecutiveCdpFailures !== undefined &&
    input.consecutiveCdpFailures !== null &&
    Number.isFinite(Number(input.consecutiveCdpFailures));
  const consecutiveCdpFailures = hasConsecutiveFailureCount
    ? Math.max(0, Math.floor(Number(input.consecutiveCdpFailures)))
    : 0;
  const minConsecutiveCdpFailures = Math.max(
    1,
    Math.floor(Number(input.minConsecutiveCdpFailures) || POST_UPDATE_CONSECUTIVE_CDP_FAILURES)
  );

  if (!autoRelaunchAfterUpdate) {
    return { shouldRelaunch: false, reason: 'disabled' };
  }
  if (!hadConnected) {
    return { shouldRelaunch: false, reason: 'never-connected-cdp' };
  }
  if (cdpConnected) {
    return { shouldRelaunch: false, reason: 'cdp-already-connected' };
  }
  if (inFlight) {
    return { shouldRelaunch: false, reason: 'in-flight' };
  }
  if (!binaryChanged || !currentBinaryStamp) {
    return {
      shouldRelaunch: false,
      reason: pendingUpdateDetected ? 'awaiting-binary-change' : 'binary-unchanged'
    };
  }
  if (updaterRunning) {
    return { shouldRelaunch: false, reason: 'updater-running' };
  }
  if (lastAutoRelaunchStamp && lastAutoRelaunchStamp === currentBinaryStamp) {
    return { shouldRelaunch: false, reason: 'already-relaunched-stamp' };
  }
  if (lastAutoRelaunchAt > 0 && now - lastAutoRelaunchAt < cooldownMs) {
    return {
      shouldRelaunch: false,
      reason: 'cooldown-active',
      cooldownRemainingMs: Math.max(0, cooldownMs - (now - lastAutoRelaunchAt))
    };
  }
  if (inSleepWakeGrace) {
    return {
      shouldRelaunch: false,
      reason: 'sleep-wake-grace',
      graceRemainingMs: sleepWakeGraceRemainingMs
    };
  }
  if (relaunchNextAllowedAt > 0 && now < relaunchNextAllowedAt) {
    return {
      shouldRelaunch: false,
      reason: 'relaunch-backoff-active',
      retryRemainingMs: Math.max(0, relaunchNextAllowedAt - now)
    };
  }
  if (!runningAnyHost) {
    return { shouldRelaunch: false, reason: 'no-running-host' };
  }
  if (runningWithCdp) {
    if (unresponsiveCdpElapsedMs < deadCdpGraceMs) {
      return {
        shouldRelaunch: false,
        reason: 'awaiting-cdp-startup',
        remainingGraceMs: Math.max(0, deadCdpGraceMs - unresponsiveCdpElapsedMs)
      };
    }
    if (hasConsecutiveFailureCount && consecutiveCdpFailures < minConsecutiveCdpFailures) {
      return {
        shouldRelaunch: false,
        reason: 'awaiting-cdp-failure-confirm',
        consecutiveCdpFailures,
        requiredFailures: minConsecutiveCdpFailures
      };
    }
    return {
      shouldRelaunch: true,
      reason: 'post-update-dead-cdp-host',
      includeAllHosts: true,
      targetStamp: currentBinaryStamp
    };
  }

  if (hasConsecutiveFailureCount && consecutiveCdpFailures < minConsecutiveCdpFailures) {
    return {
      shouldRelaunch: false,
      reason: 'awaiting-cdp-failure-confirm',
      consecutiveCdpFailures,
      requiredFailures: minConsecutiveCdpFailures
    };
  }

  return {
    shouldRelaunch: true,
    reason: 'post-update-flagless-host',
    includeAllHosts: false,
    targetStamp: currentBinaryStamp
  };
}

function getPostUpdateAutoRelaunchSummary(config) {
  const cfg = config || readConfig();
  const now = Date.now();
  const cooldownRemainingMs =
    postUpdateState.lastAutoRelaunchAt > 0
      ? Math.max(0, POST_UPDATE_RELAUNCH_COOLDOWN_MS - (now - postUpdateState.lastAutoRelaunchAt))
      : 0;
  const unresponsiveCdpElapsedMs =
    postUpdateState.watchActive && postUpdateState.unresponsiveCdpHostSince > 0
      ? Math.max(0, now - postUpdateState.unresponsiveCdpHostSince)
      : 0;
  const sleepWake = getSleepWakeState(now);
  return {
    enabled: cfg.autoRelaunchAfterUpdate !== false,
    autoRelaunchAfterUpdate: cfg.autoRelaunchAfterUpdate !== false,
    hadConnectedCdp: Boolean(hadConnectedCdp),
    postUpdateWatchActive: Boolean(postUpdateState.watchActive),
    watchRemainingMs: postUpdateState.watchActive
      ? Math.max(0, postUpdateState.watchUntil - now)
      : 0,
    watchStatusReason: postUpdateState.watchStatusReason || '',
    unresponsiveCdpElapsedMs,
    consecutiveCdpFailures: Number(postUpdateState.consecutiveCdpFailures) || 0,
    sleepWakeGraceActive: sleepWake.inGrace,
    sleepWakeGraceRemainingMs: sleepWake.graceRemainingMs,
    binaryChanged: Boolean(postUpdateState.binaryChanged),
    pendingUpdateDetected: Boolean(postUpdateState.pendingUpdateDetected),
    inFlight: Boolean(autoRelaunchInFlight),
    lastHostBinaryStamp: lastHostBinaryStamp || '',
    lastAutoRelaunchAt: Number(postUpdateState.lastAutoRelaunchAt) || 0,
    lastAutoRelaunchStamp: postUpdateState.lastAutoRelaunchStamp || '',
    lastAutoRelaunchResult: postUpdateState.lastAutoRelaunchResult || '',
    lastAutoRelaunchReason: postUpdateState.lastAutoRelaunchReason || '',
    cooldownRemainingMs
  };
}

function observeHostPendingUpdate({ markIfPresent = false } = {}) {
  if (typeof processLauncher.inspectHostPendingUpdate !== 'function') {
    return { hasPending: false, stamp: '', pendingChanged: false };
  }
  const info = processLauncher.inspectHostPendingUpdate();
  const stamp = String((info && info.stamp) || '');
  const pendingChanged = Boolean(
    info && info.hasPending && stamp && postUpdateState.lastPendingStamp && stamp !== postUpdateState.lastPendingStamp
  );
  if (info && info.hasPending) {
    if (markIfPresent || pendingChanged) {
      postUpdateState.pendingUpdateDetected = true;
    }
    if (stamp) {
      postUpdateState.lastPendingStamp = stamp;
    }
  }
  return {
    ...info,
    pendingChanged
  };
}

function observeHostBinaryStamp(config, { binary = '', initial = false } = {}) {
  const latestCfg = config || readConfig();
  const resolvedBinary =
    String(binary || '').trim() ||
    (typeof processLauncher.resolveAntigravityBinary === 'function'
      ? processLauncher.resolveAntigravityBinary(latestCfg.executablePath)
      : String(latestCfg.executablePath || '').trim());
  const stampInfo =
    typeof processLauncher.readHostBinaryStamp === 'function'
      ? processLauncher.readHostBinaryStamp(resolvedBinary || latestCfg.executablePath)
      : { exists: false, binaryPath: '', mtimeMs: 0, size: 0, stamp: '' };
  const stamp = String((stampInfo && stampInfo.stamp) || '');
  const prevStamp = lastHostBinaryStamp || postUpdateState.baselineBinaryStamp;
  const binaryChangedNow = Boolean(!initial && prevStamp && stamp && stamp !== prevStamp);

  if (stamp) {
    if (!postUpdateState.baselineBinaryStamp || initial) {
      postUpdateState.baselineBinaryStamp = stamp;
    }
    if (binaryChangedNow) {
      postUpdateState.binaryChanged = true;
      postUpdateState.detectedBinaryStamp = stamp;
      appendBridgeLog('INFO', `Detected Antigravity binary update (${prevStamp} -> ${stamp})`);
      if (hadConnectedCdp && !isCdpCurrentlyConnected) {
        startPostUpdateWatch('binary-changed');
      }
    }
    lastHostBinaryStamp = stamp;
  }

  return {
    ...stampInfo,
    binaryPath: (stampInfo && stampInfo.binaryPath) || resolvedBinary || '',
    binaryChanged: binaryChangedNow || Boolean(postUpdateState.binaryChanged),
    binaryChangedNow
  };
}

function stopPostUpdateWatch(reason = 'stopped') {
  if (postUpdateState.watchTimer) {
    clearTimeout(postUpdateState.watchTimer);
    postUpdateState.watchTimer = null;
  }
  const wasActive = postUpdateState.watchActive;
  postUpdateState.watchActive = false;
  postUpdateState.watchUntil = 0;
  postUpdateState.watchStatusReason = '';
  postUpdateState.unresponsiveCdpHostSince = 0;
  postUpdateState.unresponsiveCdpHostPids = [];
  postUpdateState.consecutiveCdpFailures = 0;
  postUpdateState.relaunchBackoffAttempts = 0;
  postUpdateState.relaunchNextAllowedAt = 0;
  if (reason === 'window-expired' || reason === 'cdp-connected') {
    postUpdateState.binaryChanged = false;
    postUpdateState.detectedBinaryStamp = '';
    postUpdateState.pendingUpdateDetected = false;
    if (lastHostBinaryStamp) {
      postUpdateState.baselineBinaryStamp = lastHostBinaryStamp;
    }
  }
  if (wasActive && reason !== 'server-closed') {
    appendBridgeLog('INFO', `Post-update fast watch ended (reason=${reason})`);
  }
}

function handleCdpConnectedTransition(config) {
  stopPostUpdateWatch('cdp-connected');
  postUpdateState.binaryChanged = false;
  postUpdateState.detectedBinaryStamp = '';
  postUpdateState.pendingUpdateDetected = false;
  postUpdateState.unresponsiveCdpHostSince = 0;
  postUpdateState.unresponsiveCdpHostPids = [];
  postUpdateState.consecutiveCdpFailures = 0;
  postUpdateState.relaunchBackoffAttempts = 0;
  postUpdateState.relaunchNextAllowedAt = 0;
  try {
    observeHostBinaryStamp(config, { initial: true });
    observeHostPendingUpdate({ markIfPresent: false });
  } catch {}
}

function scheduleNextPostUpdateWatchTick(delayMs = POST_UPDATE_WATCH_INTERVAL_MS) {
  if (!postUpdateState.watchActive) return;
  if (postUpdateState.watchTimer) {
    clearTimeout(postUpdateState.watchTimer);
    postUpdateState.watchTimer = null;
  }
  postUpdateState.watchTimer = setTimeout(() => {
    postUpdateState.watchTimer = null;
    runPostUpdateWatchTick()
      .catch((err) => {
        appendBridgeLog('WARN', 'Post-update watch tick error', err);
      })
      .finally(() => {
        if (postUpdateState.watchActive) {
          scheduleNextPostUpdateWatchTick(POST_UPDATE_WATCH_INTERVAL_MS);
        }
      });
  }, Math.max(250, Number(delayMs) || POST_UPDATE_WATCH_INTERVAL_MS));
  if (typeof postUpdateState.watchTimer.unref === 'function') {
    postUpdateState.watchTimer.unref();
  }
}

function startPostUpdateWatch(reason = 'cdp-disconnected') {
  const now = Date.now();
  const nextUntil = now + POST_UPDATE_WATCH_WINDOW_MS;
  postUpdateState.watchReason = reason;
  postUpdateState.watchUntil = Math.max(postUpdateState.watchUntil || 0, nextUntil);

  try {
    observeHostPendingUpdate({ markIfPresent: true });
  } catch {}

  if (postUpdateState.watchActive) {
    if (!postUpdateState.watchTimer && !postUpdateState.watchTickInFlight) {
      scheduleNextPostUpdateWatchTick(POST_UPDATE_WATCH_INTERVAL_MS);
    }
    return;
  }

  postUpdateState.watchActive = true;
  postUpdateState.watchStartedAt = now;
  postUpdateState.watchStatusReason = '';
  postUpdateState.unresponsiveCdpHostSince = 0;
  postUpdateState.unresponsiveCdpHostPids = [];
  postUpdateState.consecutiveCdpFailures = 0;
  appendBridgeLog(
    'INFO',
    `Post-update fast watch started (reason=${reason}, window=${Math.round(POST_UPDATE_WATCH_WINDOW_MS / 1000)}s, pending=${postUpdateState.pendingUpdateDetected}, binaryChanged=${postUpdateState.binaryChanged})`
  );

  runPostUpdateWatchTick()
    .catch((err) => {
      appendBridgeLog('WARN', 'Initial post-update watch tick error', err);
    })
    .finally(() => {
      if (postUpdateState.watchActive) {
        scheduleNextPostUpdateWatchTick(POST_UPDATE_WATCH_INTERVAL_MS);
      }
    });
}

function normalizeHostInspectionResult(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      runningPids: [],
      cdpPids: [],
      flaglessPids: [],
      runningWithoutCdp: false,
      runningWithCdp: false,
      commandLines: []
    };
  }
  const hasStructuredArrays =
    Array.isArray(raw.runningPids) || Array.isArray(raw.cdpPids) || Array.isArray(raw.flaglessPids);
  if (hasStructuredArrays) {
    const runningPids = Array.isArray(raw.runningPids) ? raw.runningPids : [];
    const cdpPids = Array.isArray(raw.cdpPids) ? raw.cdpPids : [];
    const flaglessPids = Array.isArray(raw.flaglessPids) ? raw.flaglessPids : [];
    return {
      runningPids: runningPids.length > 0 ? runningPids : [...cdpPids, ...flaglessPids],
      cdpPids,
      flaglessPids,
      runningWithoutCdp: Boolean(raw.runningWithoutCdp || flaglessPids.length > 0),
      runningWithCdp: Boolean(raw.runningWithCdp || cdpPids.length > 0),
      commandLines: Array.isArray(raw.commandLines) ? raw.commandLines : []
    };
  }
  const pids = Array.isArray(raw.pids) ? raw.pids : [];
  const runningWithoutCdp = Boolean(raw.runningWithoutCdp);
  return {
    runningPids: runningWithoutCdp ? pids : [],
    cdpPids: [],
    flaglessPids: runningWithoutCdp ? pids : [],
    runningWithoutCdp,
    runningWithCdp: false,
    commandLines: Array.isArray(raw.commandLines) ? raw.commandLines : []
  };
}

async function executePostUpdateAutoRelaunch(options = {}) {
  const useCustomState = Boolean(options.state && typeof options.state === 'object');
  const state = useCustomState ? options.state : postUpdateState;
  const readConfigFn = typeof options._readConfig === 'function' ? options._readConfig : readConfig;
  const resolveBinaryFn =
    typeof options._resolveBinary === 'function'
      ? options._resolveBinary
      : (exe) => processLauncher.resolveAntigravityBinary(exe);
  const isUpdaterRunningFn =
    typeof options._isUpdaterRunning === 'function'
      ? options._isUpdaterRunning
      : () =>
          typeof processLauncher.isHostUpdaterRunningAsync === 'function'
            ? processLauncher.isHostUpdaterRunningAsync()
            : typeof processLauncher.isHostUpdaterRunning === 'function'
              ? processLauncher.isHostUpdaterRunning()
              : false;
  const inspectFlagsFn =
    typeof options._inspectFlags === 'function'
      ? options._inspectFlags
      : typeof options._detectFlagless === 'function'
        ? (bin, port) => options._detectFlagless(bin, port)
        : (bin, port) =>
            typeof processLauncher.inspectRunningHostFlagsAsync === 'function'
              ? processLauncher.inspectRunningHostFlagsAsync(bin, port)
              : typeof processLauncher.inspectRunningHostFlags === 'function'
                ? processLauncher.inspectRunningHostFlags(bin, port)
                : null;
  const discoverPagesFn =
    typeof options._discoverPages === 'function'
      ? options._discoverPages
      : (port, opts) => discoverInspectablePages(port, opts);
  const healShortcutsFn =
    typeof options._healShortcuts === 'function'
      ? options._healShortcuts
      : (reason, opts) => checkAndAutoHealShortcuts(reason, opts);
  const relaunchFn =
    typeof options._relaunch === 'function'
      ? options._relaunch
      : (bin, cfg, opts) => processLauncher.relaunchHostWithCdp(bin, cfg, opts);
  const sleepFn =
    typeof options._sleep === 'function'
      ? options._sleep
      : (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const nowFn = typeof options._now === 'function' ? options._now : () => Date.now();
  const logFn = typeof options._log === 'function' ? options._log : appendBridgeLog;
  const syncTargetsFn =
    typeof options._syncTargets === 'function' ? options._syncTargets : syncRendererTargets;
  const hasCustomSettleDelay = Number.isFinite(Number(options.settleDelayMs));
  const customSettleDelayMs = hasCustomSettleDelay
    ? Math.max(0, Number(options.settleDelayMs))
    : POST_UPDATE_SETTLE_DELAY_MS;
  const cooldownMs = Number.isFinite(Number(options.cooldownMs))
    ? Math.max(0, Number(options.cooldownMs))
    : POST_UPDATE_RELAUNCH_COOLDOWN_MS;
  const deadCdpGraceMs = Number.isFinite(Number(options.deadCdpGraceMs))
    ? Math.max(0, Number(options.deadCdpGraceMs))
    : POST_UPDATE_DEAD_CDP_GRACE_MS;

  const recordWatchStatus = (reason, detail = '') => {
    const prev = state.watchStatusReason || '';
    state.watchStatusReason = reason || '';
    if (state.binaryChanged && reason && reason !== prev) {
      logFn('INFO', `Post-update watch status: ${reason}${detail ? ` (${detail})` : ''}`);
    }
  };

  const latestCfg = readConfigFn();
  const effectiveHadConnected =
    options.hadConnectedCdp !== undefined ? Boolean(options.hadConnectedCdp) : hadConnectedCdp;
  const effectiveCdpConnected =
    options.cdpConnected !== undefined ? Boolean(options.cdpConnected) : isCdpCurrentlyConnected;
  const currentInFlight = useCustomState
    ? Boolean(state.autoRelaunchInFlight)
    : Boolean(autoRelaunchInFlight || hostRelaunchInFlight);

  const preCheckNow = nowFn();
  const effectiveWakeGraceUntil = useCustomState
    ? Number(state.sleepWakeGraceUntil) || 0
    : Number(sleepWakeState.graceUntil) || 0;
  const effectiveInSleepWakeGrace =
    options.inSleepWakeGrace !== undefined
      ? Boolean(options.inSleepWakeGrace)
      : effectiveWakeGraceUntil > 0 && preCheckNow < effectiveWakeGraceUntil;
  const effectiveWakeGraceRemainingMs = effectiveInSleepWakeGrace
    ? Math.max(0, effectiveWakeGraceUntil - preCheckNow)
    : 0;

  const preCheck = evaluatePostUpdateAutoRelaunch({
    autoRelaunchAfterUpdate: latestCfg.autoRelaunchAfterUpdate !== false,
    hadConnectedCdp: effectiveHadConnected,
    cdpConnected: effectiveCdpConnected,
    binaryChanged: Boolean(state.binaryChanged),
    currentBinaryStamp: state.detectedBinaryStamp || '',
    pendingUpdateDetected: Boolean(state.pendingUpdateDetected),
    updaterRunning: false,
    runningWithoutCdp: true,
    runningWithCdp: false,
    autoRelaunchInFlight: currentInFlight,
    lastAutoRelaunchStamp: state.lastAutoRelaunchStamp || '',
    lastAutoRelaunchAt: state.lastAutoRelaunchAt || 0,
    inSleepWakeGrace: effectiveInSleepWakeGrace,
    sleepWakeGraceRemainingMs: effectiveWakeGraceRemainingMs,
    relaunchNextAllowedAt: Number(state.relaunchNextAllowedAt) || 0,
    now: preCheckNow,
    cooldownMs,
    deadCdpGraceMs
  });
  if (!preCheck.shouldRelaunch) {
    if (effectiveCdpConnected || preCheck.reason === 'sleep-wake-grace') {
      state.unresponsiveCdpHostSince = 0;
      state.unresponsiveCdpHostPids = [];
      state.consecutiveCdpFailures = 0;
    }
    recordWatchStatus(preCheck.reason);
    return {
      ok: true,
      acted: false,
      relaunched: false,
      reason: preCheck.reason,
      ...(preCheck.graceRemainingMs ? { graceRemainingMs: preCheck.graceRemainingMs } : {}),
      ...(preCheck.retryRemainingMs ? { retryRemainingMs: preCheck.retryRemainingMs } : {})
    };
  }

  const binary = resolveBinaryFn(latestCfg.executablePath);
  if (!binary) {
    recordWatchStatus('binary-not-found');
    return { ok: false, acted: false, relaunched: false, reason: 'binary-not-found' };
  }

  const updaterRunning = Boolean(await Promise.resolve(isUpdaterRunningFn()));
  let inspected = normalizeHostInspectionResult(null);
  if (!updaterRunning) {
    const rawInspect = await Promise.resolve(inspectFlagsFn(binary, latestCfg.cdpPort));
    inspected = normalizeHostInspectionResult(rawInspect);
  }

  const now = nowFn();
  if (updaterRunning || !inspected.runningWithCdp || effectiveCdpConnected) {
    state.unresponsiveCdpHostSince = 0;
    state.unresponsiveCdpHostPids = [];
    if (updaterRunning || effectiveCdpConnected || !inspected.runningWithoutCdp) {
      state.consecutiveCdpFailures = 0;
    }
  } else {
    if (!state.unresponsiveCdpHostSince) {
      state.unresponsiveCdpHostSince = now;
    }
    state.unresponsiveCdpHostPids = Array.isArray(inspected.cdpPids) ? [...inspected.cdpPids] : [];
    state.consecutiveCdpFailures = (Number(state.consecutiveCdpFailures) || 0) + 1;
  }
  const unresponsiveCdpElapsedMs =
    state.unresponsiveCdpHostSince > 0 ? Math.max(0, now - state.unresponsiveCdpHostSince) : 0;

  const decision = evaluatePostUpdateAutoRelaunch({
    autoRelaunchAfterUpdate: latestCfg.autoRelaunchAfterUpdate !== false,
    hadConnectedCdp: effectiveHadConnected,
    cdpConnected: effectiveCdpConnected,
    binaryChanged: Boolean(state.binaryChanged),
    currentBinaryStamp: state.detectedBinaryStamp || '',
    pendingUpdateDetected: Boolean(state.pendingUpdateDetected),
    updaterRunning,
    runningWithoutCdp: inspected.runningWithoutCdp,
    runningWithCdp: inspected.runningWithCdp,
    runningHostCount: inspected.runningPids.length,
    unresponsiveCdpElapsedMs,
    deadCdpGraceMs,
    consecutiveCdpFailures: inspected.runningWithCdp
      ? Number(state.consecutiveCdpFailures) || 0
      : options.consecutiveCdpFailures,
    minConsecutiveCdpFailures: options.minConsecutiveCdpFailures,
    inSleepWakeGrace: effectiveInSleepWakeGrace,
    sleepWakeGraceRemainingMs: effectiveWakeGraceRemainingMs,
    relaunchNextAllowedAt: Number(state.relaunchNextAllowedAt) || 0,
    autoRelaunchInFlight: currentInFlight,
    lastAutoRelaunchStamp: state.lastAutoRelaunchStamp || '',
    lastAutoRelaunchAt: state.lastAutoRelaunchAt || 0,
    now,
    cooldownMs
  });
  if (!decision.shouldRelaunch) {
    const detail =
      decision.reason === 'awaiting-cdp-startup'
        ? `pids=${inspected.cdpPids.join(',') || 'unknown'}, grace=${deadCdpGraceMs}ms, failures=${state.consecutiveCdpFailures || 0}/${POST_UPDATE_CONSECUTIVE_CDP_FAILURES}`
        : decision.reason === 'awaiting-cdp-failure-confirm'
          ? `failures=${decision.consecutiveCdpFailures}/${decision.requiredFailures}`
          : '';
    recordWatchStatus(decision.reason, detail);
    return {
      ok: true,
      acted: false,
      relaunched: false,
      reason: decision.reason,
      ...(decision.consecutiveCdpFailures !== undefined
        ? { consecutiveCdpFailures: decision.consecutiveCdpFailures }
        : {})
    };
  }

  if (useCustomState) {
    state.autoRelaunchInFlight = true;
  } else {
    autoRelaunchInFlight = true;
    hostRelaunchInFlight = true;
  }

  try {
    const isDeadCdpTakeover = decision.reason === 'post-update-dead-cdp-host';
    const targetPids = isDeadCdpTakeover ? inspected.runningPids : inspected.flaglessPids;
    logFn(
      'INFO',
      isDeadCdpTakeover
        ? `Detected post-update Antigravity host with unresponsive CDP after ${unresponsiveCdpElapsedMs}ms (pids=${targetPids.join(',') || 'unknown'}); preparing seamless takeover relaunch (stamp=${decision.targetStamp})`
        : `Detected post-update flagless Antigravity host (pids=${targetPids.join(',') || 'unknown'}); preparing seamless CDP relaunch (stamp=${decision.targetStamp})`
    );

    // Step (a): Immediately heal overwritten shortcuts before settling and relaunching
    try {
      healShortcutsFn('client-update', { force: true });
    } catch (healErr) {
      logFn('WARN', 'Post-update shortcut heal failed before relaunch', healErr);
    }

    // Step (b): Wait settle buffer for newly installed client startup, then re-verify
    const effectiveSettleMs = hasCustomSettleDelay
      ? customSettleDelayMs
      : isDeadCdpTakeover
        ? Math.min(POST_UPDATE_SETTLE_DELAY_MS, 1000)
        : POST_UPDATE_SETTLE_DELAY_MS;
    if (effectiveSettleMs > 0) {
      await sleepFn(effectiveSettleMs);
    }

    const cfgAfterSettle = readConfigFn();
    if (cfgAfterSettle.autoRelaunchAfterUpdate === false) {
      logFn('INFO', 'Post-update seamless relaunch aborted (disabled during settle)');
      state.lastAutoRelaunchResult = 'aborted';
      state.lastAutoRelaunchReason = 'disabled-during-settle';
      return { ok: true, acted: false, relaunched: false, reason: 'disabled-during-settle' };
    }

    const excludePorts = [Number(cfgAfterSettle.bridgePort) || 47835, ...getBoundGatewayPorts()];
    const recheckDiscovery = await discoverPagesFn(cfgAfterSettle.cdpPort, { excludePorts }).catch(
      () => ({ connected: false, activePort: null, pages: [] })
    );
    if (recheckDiscovery && recheckDiscovery.connected) {
      logFn('INFO', 'CDP came online during settle buffer; skipping post-update relaunch');
      state.binaryChanged = false;
      state.detectedBinaryStamp = '';
      state.pendingUpdateDetected = false;
      state.unresponsiveCdpHostSince = 0;
      state.unresponsiveCdpHostPids = [];
      if (!useCustomState) {
        stopPostUpdateWatch('cdp-connected');
      }
      return { ok: true, acted: false, relaunched: false, reason: 'cdp-reconnected-during-settle' };
    }

    if (Boolean(await Promise.resolve(isUpdaterRunningFn()))) {
      logFn('INFO', 'Host updater process still active after settle; deferring post-update relaunch');
      return { ok: true, acted: false, relaunched: false, reason: 'updater-running-during-settle' };
    }

    const recheckInspected = normalizeHostInspectionResult(
      await Promise.resolve(inspectFlagsFn(binary, cfgAfterSettle.cdpPort))
    );
    const hasRecheckTarget = decision.includeAllHosts
      ? recheckInspected.runningPids.length > 0 ||
        recheckInspected.runningWithoutCdp ||
        recheckInspected.runningWithCdp
      : recheckInspected.runningWithoutCdp;
    if (!hasRecheckTarget) {
      const missingReason = decision.includeAllHosts
        ? 'no-running-host-after-settle'
        : 'no-flagless-host-after-settle';
      logFn('INFO', `Target Antigravity host no longer present after settle (${missingReason}); skipping relaunch`);
      return { ok: true, acted: false, relaunched: false, reason: missingReason };
    }

    // Step (c): Lock dedup stamp + cooldown before invoking graceful relaunch
    state.lastAutoRelaunchAt = nowFn();
    state.lastAutoRelaunchStamp = decision.targetStamp;
    state.binaryChanged = false;
    state.detectedBinaryStamp = '';
    state.pendingUpdateDetected = false;
    state.unresponsiveCdpHostSince = 0;
    state.unresponsiveCdpHostPids = [];
    state.consecutiveCdpFailures = 0;
    if (!useCustomState) {
      stopPostUpdateWatch('relaunch-triggered');
    }

    const outcome = await relaunchFn(binary, cfgAfterSettle, {
      includeAllHosts: Boolean(decision.includeAllHosts),
      requireRunningTarget: true
    });
    if (outcome && outcome.ok) {
      state.relaunchBackoffAttempts = 0;
      state.relaunchNextAllowedAt = 0;
      state.lastAutoRelaunchResult = 'ok';
      state.lastAutoRelaunchReason = isDeadCdpTakeover ? 'relaunched-dead-cdp' : 'relaunched';
      logFn(
        'INFO',
        `Post-update seamless relaunch completed (trigger=${decision.reason}, stamp=${decision.targetStamp}, includeAllHosts=${Boolean(decision.includeAllHosts)}, terminated=${Array.isArray(outcome.terminatedPids) ? outcome.terminatedPids.length : 0}, orphansCleaned=${outcome.orphansCleaned || 0}, proxy=${outcome.activeProxy || 'direct'})`
      );
      if (!useCustomState) {
        for (const delay of [1200, 2600, 4500, 7000]) {
          const t = setTimeout(() => {
            syncTargetsFn(false).catch(() => {});
          }, delay);
          if (typeof t.unref === 'function') t.unref();
        }
      }
      return { ok: true, acted: true, relaunched: true, reason: state.lastAutoRelaunchReason, outcome };
    }

    const errMsg = (outcome && (outcome.error || outcome.reason)) || 'unknown error';
    const failedAt = nowFn();
    const failAttempts = (Number(state.relaunchBackoffAttempts) || 0) + 1;
    state.relaunchBackoffAttempts = failAttempts;
    state.relaunchNextAllowedAt =
      failedAt + computeExponentialBackoffMs(failAttempts - 1, 15000, 120000);
    state.lastAutoRelaunchResult = 'failed';
    state.lastAutoRelaunchReason = errMsg;
    logFn('ERROR', `Post-update seamless relaunch failed: ${errMsg}`);
    return { ok: false, acted: true, relaunched: false, reason: errMsg, outcome };
  } catch (err) {
    const failedAt = nowFn();
    const failAttempts = (Number(state.relaunchBackoffAttempts) || 0) + 1;
    state.relaunchBackoffAttempts = failAttempts;
    state.relaunchNextAllowedAt =
      failedAt + computeExponentialBackoffMs(failAttempts - 1, 15000, 120000);
    state.lastAutoRelaunchResult = 'failed';
    state.lastAutoRelaunchReason = redactBridgeLogText(err);
    logFn('ERROR', 'Post-update seamless relaunch threw error', err);
    return { ok: false, acted: true, relaunched: false, reason: state.lastAutoRelaunchReason };
  } finally {
    if (useCustomState) {
      state.autoRelaunchInFlight = false;
    } else {
      autoRelaunchInFlight = false;
      hostRelaunchInFlight = false;
    }
  }
}

async function runPostUpdateWatchTick(options = {}) {
  if (!postUpdateState.watchActive && !options.force) {
    return { acted: false, reason: 'watch-inactive' };
  }
  if (postUpdateState.watchTickInFlight && !options.force) {
    return { acted: false, reason: 'tick-in-flight' };
  }
  if (isCdpCurrentlyConnected) {
    stopPostUpdateWatch('cdp-connected');
    return { acted: false, reason: 'cdp-already-connected' };
  }
  const now = Date.now();
  const wakeStatus = checkSleepWakeState('watch', now);
  if (wakeStatus.inGrace) {
    const maxWatchUntil =
      (postUpdateState.watchStartedAt || now) + POST_UPDATE_WATCH_MAX_WINDOW_MS;
    if (postUpdateState.watchUntil > 0) {
      postUpdateState.watchUntil = Math.min(
        maxWatchUntil,
        Math.max(postUpdateState.watchUntil, wakeStatus.graceUntil + 30000)
      );
    }
    postUpdateState.watchStatusReason = 'sleep-wake-grace';
    return {
      acted: false,
      reason: 'sleep-wake-grace',
      graceRemainingMs: wakeStatus.graceRemainingMs
    };
  }
  if (
    postUpdateState.watchUntil > 0 &&
    now >= postUpdateState.watchUntil &&
    !autoRelaunchInFlight
  ) {
    stopPostUpdateWatch('window-expired');
    return { acted: false, reason: 'window-expired' };
  }

  postUpdateState.watchTickInFlight = true;
  try {
    const latestCfg = readConfig();
    const binary = processLauncher.resolveAntigravityBinary(latestCfg.executablePath);
    const stampInfo = observeHostBinaryStamp(latestCfg, { binary });
    const maxWatchUntil =
      (postUpdateState.watchStartedAt || now) + POST_UPDATE_WATCH_MAX_WINDOW_MS;
    if (stampInfo.binaryChangedNow) {
      postUpdateState.watchUntil = Math.min(
        maxWatchUntil,
        Math.max(postUpdateState.watchUntil || 0, now + 60000)
      );
      if (latestCfg.autoHealShortcuts && latestCfg.autoRelaunchAfterUpdate === false) {
        try {
          checkAndAutoHealShortcuts('client-update', { force: true });
        } catch {}
      }
    }
    observeHostPendingUpdate({ markIfPresent: true });

    if (
      postUpdateState.binaryChanged &&
      postUpdateState.detectedBinaryStamp &&
      postUpdateState.lastAutoRelaunchStamp === postUpdateState.detectedBinaryStamp
    ) {
      stopPostUpdateWatch('already-relaunched-stamp');
      return { acted: false, reason: 'already-relaunched-stamp' };
    }

    const res = await executePostUpdateAutoRelaunch(options);
    if (
      postUpdateState.watchActive &&
      res &&
      (res.reason === 'updater-running' || res.reason === 'awaiting-cdp-startup')
    ) {
      postUpdateState.watchUntil = Math.min(
        maxWatchUntil,
        Math.max(postUpdateState.watchUntil || 0, Date.now() + 60000)
      );
    }
    return res;
  } finally {
    postUpdateState.watchTickInFlight = false;
  }
}

function checkAndAutoHealShortcuts(reason = 'periodic', { force = false } = {}) {
  if (process.platform !== 'win32') {
    return { checked: false, healed: 0, reason: 'unsupported-platform' };
  }
  const now = Date.now();
  if (!force && now - lastShortcutGuardCheckAt < 25000) {
    return { checked: false, healed: 0, reason: 'throttled' };
  }
  lastShortcutGuardCheckAt = now;

  const latestCfg = readConfig();
  const stampInfo = observeHostBinaryStamp(latestCfg, {
    initial: reason === 'startup' && !lastHostBinaryStamp
  });
  const binaryChanged = Boolean(stampInfo.binaryChangedNow);

  if (!latestCfg.autoHealShortcuts) {
    return { checked: false, healed: 0, binaryChanged, reason: 'disabled' };
  }

  const periodicDue = now - lastShortcutFullScanAt >= 5 * 60 * 1000;
  if (!force && !binaryChanged && !periodicDue) {
    return { checked: false, healed: 0, binaryChanged, reason: 'unchanged' };
  }
  lastShortcutFullScanAt = now;

  try {
    const port = Number(latestCfg.cdpPort) || 9229;
    const res = patchAntigravityShortcuts({ port });
    const healedCount = Array.isArray(res && res.patched) ? res.patched.length : 0;
    if (healedCount > 0) {
      appendBridgeLog(
        'INFO',
        `Auto-healed ${healedCount} Antigravity shortcut(s) (reason=${binaryChanged ? 'client-update' : reason}, port=${port})`
      );
    }
    return {
      checked: true,
      healed: healedCount,
      binaryChanged,
      ok: Boolean(res && res.ok)
    };
  } catch (err) {
    appendBridgeLog('WARN', `Shortcut auto-heal failed (${reason})`, err);
    return { checked: true, healed: 0, binaryChanged, ok: false };
  }
}

async function collectStartupHealthSnapshot({ probeCommon = false } = {}) {
  const latestCfg = readConfig();
  const excludePorts = [Number(latestCfg.bridgePort) || 47835, ...getBoundGatewayPorts()];
  const binary = processLauncher.resolveAntigravityBinary(latestCfg.executablePath);
  const [discovery, proxy, hostFlags] = await Promise.all([
    discoverInspectablePages(latestCfg.cdpPort, { excludePorts }).catch(() => ({
      connected: false,
      activePort: null,
      pages: []
    })),
    typeof processLauncher.inspectProxyRuntimeHealth === 'function'
      ? processLauncher
          .inspectProxyRuntimeHealth(latestCfg, { probeCommon, bypassCache: true })
          .catch(() => ({
            configuredProxyUrl: latestCfg.proxyUrl || '',
            systemProxyUrl: '',
            envProxyUrl: '',
            savedWinProxyServer: '',
            pacUrl: '',
            activeProxyUrl: latestCfg.proxyUrl || '',
            activeProxySource: latestCfg.proxyUrl ? 'config' : 'none',
            reachable: null,
            latencyMs: 0,
            detectedLocalProxies: []
          }))
      : Promise.resolve({
          configuredProxyUrl: latestCfg.proxyUrl || '',
          systemProxyUrl: '',
          envProxyUrl: '',
          savedWinProxyServer: '',
          pacUrl: '',
          activeProxyUrl: latestCfg.proxyUrl || '',
          activeProxySource: latestCfg.proxyUrl ? 'config' : 'none',
          reachable: null,
          latencyMs: 0,
          detectedLocalProxies: []
        }),
    typeof processLauncher.inspectRunningHostFlagsAsync === 'function'
      ? processLauncher.inspectRunningHostFlagsAsync(binary, latestCfg.cdpPort).catch(() => ({
          runningPids: [],
          cdpPids: [],
          flaglessPids: [],
          runningWithCdp: false,
          runningWithProxyFlag: false
        }))
      : Promise.resolve(
          typeof processLauncher.inspectRunningHostFlags === 'function'
            ? processLauncher.inspectRunningHostFlags(binary, latestCfg.cdpPort)
            : {
                runningPids: [],
                cdpPids: [],
                flaglessPids: [],
                runningWithCdp: false,
                runningWithProxyFlag: false
              }
        )
  ]);
  const shortcuts = summarizeHostShortcuts(latestCfg);
  const autoRelaunch = getPostUpdateAutoRelaunchSummary(latestCfg);
  const hostRunningWithCdp = Boolean(
    (discovery && discovery.connected) || (hostFlags && hostFlags.runningWithCdp)
  );

  return {
    ok: true,
    platform: process.platform,
    cdpPort: Number(latestCfg.cdpPort) || 9229,
    autoRelaunchAfterUpdate: autoRelaunch.autoRelaunchAfterUpdate,
    lastAutoRelaunchAt: autoRelaunch.lastAutoRelaunchAt,
    lastAutoRelaunchStamp: autoRelaunch.lastAutoRelaunchStamp,
    postUpdateWatchActive: autoRelaunch.postUpdateWatchActive,
    autoRelaunch,
    host: {
      found: Boolean(binary),
      runningWithCdp: hostRunningWithCdp,
      runningWithProxyFlag: Boolean(hostFlags.runningWithProxyFlag),
      flaglessCount: Array.isArray(hostFlags.flaglessPids) ? hostFlags.flaglessPids.length : 0,
      windowCount: discovery && Array.isArray(discovery.pages) ? discovery.pages.length : 0
    },
    shortcuts,
    proxy: {
      configuredProxyUrl: proxy.configuredProxyUrl || '',
      systemProxyUrl: proxy.systemProxyUrl || '',
      envProxyUrl: proxy.envProxyUrl || '',
      savedWinProxyServer: proxy.savedWinProxyServer || '',
      pacUrl: proxy.pacUrl || '',
      activeProxyUrl: proxy.activeProxyUrl || '',
      activeProxySource: proxy.activeProxySource || 'none',
      reachable: proxy.reachable,
      latencyMs: Number(proxy.latencyMs) || 0,
      detectedLocalProxies: Array.isArray(proxy.detectedLocalProxies)
        ? proxy.detectedLocalProxies
        : []
    },
    needsAttention: {
      shortcutsUnpatched: Boolean(shortcuts.supported && shortcuts.total > 0 && shortcuts.unpatched > 0),
      pacDetected: Boolean(!proxy.configuredProxyUrl && !proxy.activeProxyUrl && proxy.pacUrl),
      proxyUnreachable: Boolean(proxy.activeProxyUrl && proxy.reachable === false),
      proxyNotAppliedToRunningHost: Boolean(
        proxy.activeProxyUrl &&
          proxy.reachable !== false &&
          hostRunningWithCdp &&
          !hostFlags.runningWithProxyFlag
      )
    }
  };
}

function attachHotReloadWatcher() {
  const watchDirs = [path.dirname(PAYLOAD_ENTRY), MODULES_DIR];
  let timer = null;

  for (const dir of watchDirs) {
    if (!fs.existsSync(dir)) continue;
    try {
      fs.watch(dir, (_event, filename) => {
        if (!filename || !filename.endsWith('.js')) return;
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          console.log(`[agy-plus HMR] Reloading ${filename} into active renderer...`);
          syncRendererTargets(true);
        }, 120);
      });
    } catch (err) {
      console.warn('[agy-plus HMR] Watcher error:', err.message);
    }
  }
}

function attachHostPortWatcher() {
  const candidates = typeof getDevToolsActivePortFiles === 'function' ? getDevToolsActivePortFiles() : [];
  for (const portFile of candidates) {
    const parentDir = path.dirname(portFile);
    if (!fs.existsSync(parentDir)) continue;
    try {
      let burstTimer = null;
      fs.watch(parentDir, (_event, filename) => {
        if (filename && String(filename) !== 'DevToolsActivePort') return;
        clearTimeout(burstTimer);
        burstTimer = setTimeout(() => {
          [0, 350, 900, 1600, 2600].forEach((delay) => {
            setTimeout(() => {
              syncRendererTargets(false).catch(() => {});
            }, delay);
          });
        }, 80);
      });
    } catch {}
  }
}

function resolveOptimizerEndpointUrl(apiType, rawBaseUrl, model) {
  const type = normalizeOptimizerApiType(apiType);
  const defaultRoots = {
    openai: 'https://api.openai.com/v1',
    'openai-responses': 'https://api.openai.com/v1',
    anthropic: 'https://api.anthropic.com',
    gemini: 'https://generativelanguage.googleapis.com'
  };
  const trimmed = String(rawBaseUrl || defaultRoots[type] || 'https://api.openai.com/v1')
    .trim()
    .replace(/\/+$/, '');
  if (type === 'gemini') {
    const cleanModel =
      String(model || 'gemini-2.5-flash')
        .trim()
        .replace(/^models\//i, '') || 'gemini-2.5-flash';
    const encodedModel = encodeURIComponent(cleanModel);
    if (!trimmed) {
      return `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:generateContent`;
    }
    if (/:(?:stream)?generateContent(?:\?.*)?$/i.test(trimmed)) return trimmed;
    try {
      const parsed = new URL(trimmed);
      const p = parsed.pathname.replace(/\/+$/, '');
      if (!p) {
        parsed.pathname = `/v1beta/models/${encodedModel}:generateContent`;
      } else if (/\/models\/[^/]+$/i.test(p)) {
        parsed.pathname = `${p}:generateContent`;
      } else if (/\/models$/i.test(p)) {
        parsed.pathname = `${p}/${encodedModel}:generateContent`;
      } else if (/\/v\d+(?:beta\d*)?$/i.test(p)) {
        parsed.pathname = `${p}/models/${encodedModel}:generateContent`;
      } else {
        parsed.pathname = `${p}/v1beta/models/${encodedModel}:generateContent`;
      }
      return parsed.toString();
    } catch {
      return `${trimmed}/v1beta/models/${encodedModel}:generateContent`;
    }
  }
  if (type === 'anthropic') {
    if (!trimmed) return 'https://api.anthropic.com/v1/messages';
    if (/\/messages(?:\?.*)?$/i.test(trimmed)) return trimmed;
    try {
      const parsed = new URL(trimmed);
      const p = parsed.pathname.replace(/\/+$/, '');
      if (!p) {
        parsed.pathname = '/v1/messages';
      } else if (/\/v\d+(?:beta\d*)?$/i.test(p)) {
        parsed.pathname = `${p}/messages`;
      } else {
        parsed.pathname = `${p}/v1/messages`;
      }
      return parsed.toString();
    } catch {
      return `${trimmed}/v1/messages`;
    }
  }
  if (type === 'openai-responses') {
    if (!trimmed) return 'https://api.openai.com/v1/responses';
    if (/\/responses(?:\?.*)?$/i.test(trimmed)) return trimmed;
    try {
      const parsed = new URL(trimmed);
      const p = parsed.pathname.replace(/\/+$/, '');
      if (!p) {
        parsed.pathname = '/v1/responses';
      } else if (/\/(v\d+(?:beta\d*)?|openai|backend-api\/codex)$/i.test(p)) {
        parsed.pathname = `${p}/responses`;
      } else {
        parsed.pathname = `${p}/v1/responses`;
      }
      return parsed.toString();
    } catch {
      return `${trimmed}/v1/responses`;
    }
  }
  if (!trimmed) return 'https://api.openai.com/v1/chat/completions';
  if (/\/chat\/completions(?:\?.*)?$/i.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const p = parsed.pathname.replace(/\/+$/, '');
    if (!p) {
      parsed.pathname = '/v1/chat/completions';
      return parsed.toString();
    }
    if (/\/(v\d+(?:beta\d*)?|openai)$/i.test(p)) {
      parsed.pathname = `${p}/chat/completions`;
      return parsed.toString();
    }
    parsed.pathname = `${p}/v1/chat/completions`;
    return parsed.toString();
  } catch {
    return `${trimmed}/chat/completions`;
  }
}

function resolveChatCompletionsUrl(rawBaseUrl) {
  return resolveOptimizerEndpointUrl('openai', rawBaseUrl);
}

function buildCustomOptimizerRequestSpec({
  apiType,
  baseUrl,
  apiKey,
  model,
  systemPrompt,
  userContent
}) {
  const type = normalizeOptimizerApiType(apiType);
  const key = String(apiKey || '').trim();
  const rawKey = key.replace(/^Bearer\s+/i, '').trim();
  const sys = String(systemPrompt || '');
  const usr = String(userContent || '');
  const defaultModels = {
    openai: 'gpt-4o-mini',
    'openai-responses': 'gpt-4o-mini',
    anthropic: 'claude-haiku-4-5',
    gemini: 'gemini-2.5-flash'
  };
  const resolvedModel = String(model || '').trim() || defaultModels[type] || 'gpt-4o-mini';
  const endpoint = resolveOptimizerEndpointUrl(type, baseUrl, resolvedModel);
  const headers = { 'Content-Type': 'application/json' };

  if (type === 'anthropic') {
    headers['anthropic-version'] = '2023-06-01';
    if (rawKey) headers['x-api-key'] = rawKey;
    return {
      apiType: type,
      endpoint,
      headers,
      bodyObj: {
        model: resolvedModel,
        max_tokens: 4096,
        temperature: 0.3,
        stream: false,
        system: sys,
        messages: [{ role: 'user', content: usr }]
      }
    };
  }

  if (type === 'gemini') {
    if (rawKey) headers['x-goog-api-key'] = rawKey;
    return {
      apiType: type,
      endpoint,
      headers,
      bodyObj: {
        systemInstruction: { parts: [{ text: sys }] },
        contents: [{ role: 'user', parts: [{ text: usr }] }],
        generationConfig: { temperature: 0.3 }
      }
    };
  }

  if (type === 'openai-responses') {
    if (rawKey) headers.Authorization = `Bearer ${rawKey}`;
    return {
      apiType: type,
      endpoint,
      headers,
      bodyObj: {
        model: resolvedModel,
        instructions: sys,
        input: [{ role: 'user', content: [{ type: 'input_text', text: usr }] }],
        stream: false
      }
    };
  }

  if (rawKey) headers.Authorization = `Bearer ${rawKey}`;
  return {
    apiType: type,
    endpoint,
    headers,
    bodyObj: {
      model: resolvedModel,
      temperature: 0.3,
      stream: false,
      messages: [
        { role: 'system', content: sys },
        { role: 'user', content: usr }
      ]
    }
  };
}

function extractResponseFromJsonObj(type, data) {
  if (!data || typeof data !== 'object') return '';
  if (type === 'anthropic') {
    if (Array.isArray(data.content)) {
      return data.content
        .filter((b) => b && b.type === 'text' && typeof b.text === 'string')
        .map((b) => b.text)
        .join('\n');
    }
    return typeof data.completion === 'string' ? data.completion : '';
  }
  if (type === 'gemini') {
    if (!data.candidates?.length && data.promptFeedback?.blockReason) {
      throw new Error(`Gemini blocked prompt: ${data.promptFeedback.blockReason}`);
    }
    const parts = data.candidates?.[0]?.content?.parts;
    if (Array.isArray(parts)) {
      return parts
        .filter((p) => p && !p.thought && typeof p.text === 'string')
        .map((p) => p.text)
        .join('');
    }
    return '';
  }
  if (type === 'openai-responses') {
    if (typeof data.output_text === 'string' && data.output_text.trim()) {
      return data.output_text;
    }
    if (Array.isArray(data.output)) {
      const chunks = [];
      for (const item of data.output) {
        if (item && typeof item.text === 'string') chunks.push(item.text);
        if (item && Array.isArray(item.content)) {
          for (const part of item.content) {
            if (
              part &&
              (part.type === 'output_text' || part.type === 'text') &&
              typeof part.text === 'string'
            ) {
              chunks.push(part.text);
            }
          }
        }
      }
      if (chunks.length > 0) return chunks.join('');
    }
    return '';
  }
  const msgContent = data.choices?.[0]?.message?.content;
  if (Array.isArray(msgContent)) {
    return msgContent
      .filter((p) => p && p.type !== 'thinking' && typeof p.text === 'string')
      .map((p) => p.text)
      .join('');
  }
  return msgContent ?? data.choices?.[0]?.text ?? '';
}

function extractCustomOptimizerResponseText(apiType, rawBodyOrObj) {
  const type = normalizeOptimizerApiType(apiType);
  if (rawBodyOrObj && typeof rawBodyOrObj === 'object') {
    return extractResponseFromJsonObj(type, rawBodyOrObj);
  }
  const raw = String(rawBodyOrObj || '');
  try {
    return extractResponseFromJsonObj(type, JSON.parse(raw));
  } catch (jsonErr) {
    if (!/^\s*(?:event:|data:)/m.test(raw)) {
      throw new Error(`Invalid JSON response: ${jsonErr.message}`);
    }
    const lines = raw.split(/\r?\n/);
    const chunks = [];
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const payloadStr = line.slice(5).trim();
      if (!payloadStr || payloadStr === '[DONE]') continue;
      try {
        const evt = JSON.parse(payloadStr);
        if (type === 'openai-responses') {
          if (evt.type === 'response.output_text.delta' && typeof evt.delta === 'string') {
            chunks.push(evt.delta);
          } else if (evt.type === 'response.completed' && evt.response && chunks.length === 0) {
            const full = extractResponseFromJsonObj(type, evt.response);
            if (full) chunks.push(full);
          }
        } else if (type === 'anthropic') {
          if (
            evt.type === 'content_block_delta' &&
            evt.delta?.type === 'text_delta' &&
            typeof evt.delta.text === 'string'
          ) {
            chunks.push(evt.delta.text);
          }
        } else if (type === 'gemini') {
          const t = extractResponseFromJsonObj(type, evt);
          if (t) chunks.push(t);
        } else {
          const deltaText = evt.choices?.[0]?.delta?.content ?? evt.choices?.[0]?.text;
          if (typeof deltaText === 'string') chunks.push(deltaText);
        }
      } catch {}
    }
    return chunks.join('');
  }
}

function isDirectLocalHostname(hostname) {
  const h = String(hostname || '').trim().toLowerCase();
  if (!h) return false;
  return (
    h === 'localhost' ||
    h === '::1' ||
    h === '[::1]' ||
    h.startsWith('127.') ||
    h.startsWith('10.') ||
    h.startsWith('192.168.') ||
    /^172\.(?:1[6-9]|2\d|3[01])\./.test(h) ||
    h.endsWith('.local')
  );
}

function stripMarkdownFormatting(text) {
  return String(text || '')
    .replace(/^\s*```[^\n]*$/gm, '')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/^(\s*)[-*+]\s+/gm, '$1')
    .replace(/^\s*>\s?/gm, '')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cleanOptimizedPromptOutput(rawText) {
  let out = String(rawText || '').trim();
  out = out.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  out = out.replace(/^<OPTIMIZED_PROMPT>\s*/i, '').replace(/\s*<\/OPTIMIZED_PROMPT>$/i, '').trim();
  const fenceMatch = out.match(/^```(?:markdown|md|text|prompt)?\r?\n([\s\S]*?)\r?\n```$/i);
  if (fenceMatch && !fenceMatch[1].includes('```')) {
    out = fenceMatch[1].trim();
  }
  return stripMarkdownFormatting(out);
}

const OPTIMIZER_SYSTEM_PROMPT = [
  'You are an expert Prompt Refinement Engine built into an AI software engineering IDE.',
  'Your ONLY job is to rewrite the user draft inside <DRAFT_TO_OPTIMIZE> into a clear, natural, plain-text prompt ready to send to an autonomous AI coding agent.',
  '',
  'Strict rules:',
  '1. NEVER answer, solve, or execute the task. Output ONLY the rewritten prompt text itself — no preambles, no explanations, and no surrounding quotes.',
  '2. Output in PURE PLAIN TEXT ONLY. Strictly FORBID any Markdown formatting syntax: NO headings (#, ##, ###), NO bold or italic asterisks (** or *), NO markdown bullet markers (- or *), NO blockquotes (>), and NO backticks or code fences. Use natural plain paragraphs or simple numbered lines (1. 2. 3.) when listing multiple points.',
  '3. Keep the EXACT same language as the user draft (Chinese draft -> Chinese output; English draft -> English output).',
  '4. Preserve ALL file paths, @mentions, symbol names, slash commands, URLs, CLI commands, and error messages verbatim.',
  '5. Match length proportionally to complexity: clarify the objective, expected behavior, and compatibility/verification constraints concisely without inventing unrequested features.'
].join('\n');

function postDirectJsonHttp(targetUrl, headers, payload, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const transport = targetUrl.protocol === 'https:' ? https : http;
    const req = transport.request(
      targetUrl,
      {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Length': Buffer.byteLength(payload, 'utf8')
        },
        timeout: timeoutMs
      },
      (res) => {
        let rx = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          rx += chunk;
        });
        res.on('end', () => {
          resolve({ statusCode: res.statusCode || 0, headers: res.headers, body: rx });
        });
        res.on('aborted', () => reject(new Error('Custom API response aborted')));
        res.on('error', reject);
      }
    );
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Custom API request timed out (30s)'));
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function requestCustomPromptOptimization({
  text,
  contextHint,
  apiType,
  baseUrl,
  apiKey,
  model,
  proxyUrl
}) {
  const userContent = contextHint
    ? `<CONVERSATION_CONTEXT>\n${String(contextHint).slice(0, 1200)}\n</CONVERSATION_CONTEXT>\n\n<DRAFT_TO_OPTIMIZE>\n${text}\n</DRAFT_TO_OPTIMIZE>`
    : `<DRAFT_TO_OPTIMIZE>\n${text}\n</DRAFT_TO_OPTIMIZE>`;

  const spec = buildCustomOptimizerRequestSpec({
    apiType,
    baseUrl,
    apiKey,
    model,
    systemPrompt: OPTIMIZER_SYSTEM_PROMPT,
    userContent
  });

  let targetUrl;
  try {
    targetUrl = new URL(spec.endpoint);
  } catch {
    throw new Error(`Invalid API Base URL: ${baseUrl}`);
  }

  const payload = JSON.stringify(spec.bodyObj);
  const headers = {
    ...spec.headers,
    'Content-Length': Buffer.byteLength(payload, 'utf8')
  };

  let resObj = null;
  const activeProxy = processLauncher.resolveActiveProxyUrl(proxyUrl);
  if (
    targetUrl.protocol === 'https:' &&
    !isDirectLocalHostname(targetUrl.hostname) &&
    activeProxy &&
    /^http:/i.test(activeProxy)
  ) {
    try {
      resObj = await requestHttpsViaHttpConnectProxy(targetUrl, activeProxy, {
        method: 'POST',
        headers,
        body: payload,
        timeoutMs: 30000
      });
    } catch (proxyErr) {
      if (proxyErr && (proxyErr.code === 'ECONNREFUSED' || /ECONNREFUSED/i.test(String(proxyErr.message)))) {
        resObj = await postDirectJsonHttp(targetUrl, headers, payload, 30000);
      } else {
        throw proxyErr;
      }
    }
  } else {
    resObj = await postDirectJsonHttp(targetUrl, headers, payload, 30000);
  }

  const rx = String((resObj && resObj.body) || '');
  if (!resObj || resObj.statusCode < 200 || resObj.statusCode >= 300) {
    let errMsg = `HTTP ${resObj ? resObj.statusCode : 0}`;
    try {
      const parsedErr = JSON.parse(rx);
      errMsg = parsedErr?.error?.message || parsedErr?.message || errMsg;
    } catch {
      if (rx) errMsg = `${errMsg}: ${rx.slice(0, 180)}`;
    }
    throw new Error(errMsg);
  }

  const rawContent = extractCustomOptimizerResponseText(spec.apiType, rx);
  const cleaned = cleanOptimizedPromptOutput(rawContent);
  if (!cleaned) {
    throw new Error('Empty response from custom model endpoint');
  }
  return cleaned;
}

function invalidateLedgerSummaryCache() {
  cachedLedgerSummary.at = 0;
  cachedLedgerSummary.summary = null;
  recentLiveLedgerSigs.clear();
}

function getCachedUsageLedgerSummary({ liveConversation = null, force = false } = {}) {
  const now = Date.now();
  const hasLive = Boolean(
    liveConversation && typeof liveConversation === 'object' && !Array.isArray(liveConversation)
  );
  const cacheFresh = Boolean(
    !force && cachedLedgerSummary.summary && now - cachedLedgerSummary.at < LEDGER_CACHE_TTL_MS
  );

  if (!hasLive) {
    if (cacheFresh) {
      return cachedLedgerSummary.summary;
    }
    const summary = syncUsageLedger();
    cachedLedgerSummary.at = Date.now();
    cachedLedgerSummary.summary = summary;
    return summary;
  }

  const convoKey =
    String(liveConversation.conversationId || liveConversation.convoId || '')
      .trim()
      .toLowerCase() || '__default__';
  let liveSig = '';
  try {
    liveSig = crypto
      .createHash('sha1')
      .update(JSON.stringify(liveConversation))
      .digest('hex');
  } catch {
    liveSig = String(now);
  }

  const prevLive = recentLiveLedgerSigs.get(convoKey);
  if (
    cacheFresh &&
    prevLive &&
    prevLive.sig === liveSig &&
    now - prevLive.at < LEDGER_CACHE_TTL_MS
  ) {
    return cachedLedgerSummary.summary;
  }

  const summary = syncUsageLedger({ liveConversation });
  const completedAt = Date.now();
  cachedLedgerSummary.at = completedAt;
  cachedLedgerSummary.summary = summary;
  if (recentLiveLedgerSigs.size >= LEDGER_LIVE_SIG_MAX_ENTRIES && !recentLiveLedgerSigs.has(convoKey)) {
    const oldestKey = recentLiveLedgerSigs.keys().next().value;
    if (oldestKey !== undefined) recentLiveLedgerSigs.delete(oldestKey);
  }
  recentLiveLedgerSigs.set(convoKey, { sig: liveSig, at: completedAt });
  return summary;
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req, res, maxBytes = 262144) {
  return new Promise((resolve) => {
    let body = '';
    let aborted = false;
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      if (aborted) return;
      body += chunk;
      if (body.length > maxBytes) {
        aborted = true;
        sendJson(res, 413, { ok: false, error: 'Payload too large' });
        try {
          req.destroy();
        } catch {}
        resolve({ aborted: true, input: null });
      }
    });
    req.on('end', () => {
      if (aborted) return;
      if (!body || !body.trim()) {
        resolve({ aborted: false, input: {} });
        return;
      }
      try {
        const parsed = JSON.parse(body);
        resolve({ aborted: false, input: parsed && typeof parsed === 'object' ? parsed : {} });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: `Invalid JSON body: ${err.message || String(err)}` });
        resolve({ aborted: true, input: null });
      }
    });
    req.on('error', (err) => {
      if (aborted) return;
      aborted = true;
      sendJson(res, 400, { ok: false, error: err?.message || 'Request stream error' });
      resolve({ aborted: true, input: null });
    });
  });
}

function handleContextProxyCircuitBreak(snapshot) {
  try {
    lastContextProxyCircuitBreak = {
      reason: redactBridgeLogText(snapshot?.reason || 'upstream failure'),
      consecutiveFailures: Number(snapshot?.consecutiveFailures) || 0,
      upstreamUrl: String(snapshot?.upstreamUrl || ''),
      restoredUpstreamUrl: String(snapshot?.restoredUpstreamUrl || ''),
      trippedAt: Number(snapshot?.trippedAt) || Date.now()
    };
    appendBridgeLog(
      'WARN',
      `Context threshold proxy circuit breaker tripped (failures=${lastContextProxyCircuitBreak.consecutiveFailures}, reason=${lastContextProxyCircuitBreak.reason}); reverted to direct upstream`
    );
    try {
      updateConfig({ contextThresholdProxyEnabled: false });
    } catch {}
  } catch {}
}

function resolveGatewayBaseUrlForWebhook(cfg) {
  if (!cfg || !cfg.webhookIncludeGatewayLink) return '';
  if (typeof isGatewayRunning === 'function' && !isGatewayRunning()) return '';
  try {
    const gwInfo = getGatewayInfo(undefined, { includeToken: false });
    if (!gwInfo || !gwInfo.running || !gwInfo.primaryUrl) return '';
    return sanitizeGatewayDeepLink(gwInfo.primaryUrl, '') || '';
  } catch {
    return '';
  }
}

function sanitizeHooksStatusForOutput(rawStatus) {
  if (!rawStatus || typeof rawStatus !== 'object') return null;
  return {
    ...rawStatus,
    hooksFilePath: rawStatus.hooksFilePath ? redactBridgeLogText(rawStatus.hooksFilePath) : '',
    rehydrateCommand: rawStatus.rehydrateCommand ? redactBridgeLogText(rawStatus.rehydrateCommand) : '',
    safetyCommand: rawStatus.safetyCommand ? redactBridgeLogText(rawStatus.safetyCommand) : ''
  };
}

function sanitizeSidecarStatusForOutput(rawStatus) {
  if (!rawStatus || typeof rawStatus !== 'object') return null;
  return {
    ...rawStatus,
    pluginDir: rawStatus.pluginDir ? redactBridgeLogText(rawStatus.pluginDir) : '',
    manifestPath: rawStatus.manifestPath ? redactBridgeLogText(rawStatus.manifestPath) : '',
    sidecarManifestPath: rawStatus.sidecarManifestPath
      ? redactBridgeLogText(rawStatus.sidecarManifestPath)
      : '',
    entryPath: rawStatus.entryPath ? redactBridgeLogText(rawStatus.entryPath) : ''
  };
}

function inspectNoProxyLoopbackSafety(env = process.env) {
  const rawNoProxy = String(env.NO_PROXY || env.no_proxy || '').trim();
  const entries = rawNoProxy
    .split(/[,;\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const hasWildcard = entries.includes('*');
  const hasLocalhost = hasWildcard || entries.some((e) => e === 'localhost' || e === '.localhost');
  const has127 =
    hasWildcard ||
    entries.some((e) => e === '127.0.0.1' || e === '127.0.0.0/8' || e.startsWith('127.'));
  const envProxyUrl = String(
    env.HTTPS_PROXY || env.https_proxy || env.HTTP_PROXY || env.http_proxy || ''
  ).trim();
  return {
    rawNoProxy,
    envProxyActive: Boolean(envProxyUrl),
    hasLocalhost,
    has127,
    loopbackSafe: !envProxyUrl || (hasLocalhost && has127)
  };
}

async function runConfigDoctorChecks(config, preloaded = {}) {
  const cfg = config || readConfig();
  const configuredPort = Number(cfg.cdpPort) || 9229;
  const excludePorts = [Number(cfg.bridgePort) || 47835, ...getBoundGatewayPorts()];

  const [discovery, proxyHealth, targetInspection] = await Promise.all([
    preloaded.discovery !== undefined
      ? Promise.resolve(preloaded.discovery)
      : discoverInspectablePages(configuredPort, { excludePorts }).catch(() => ({
          connected: false,
          activePort: null,
          pages: [],
          foreignBrowserWarning: '',
          foreignBrowsers: []
        })),
    preloaded.proxyHealth !== undefined
      ? Promise.resolve(preloaded.proxyHealth)
      : typeof processLauncher.inspectProxyRuntimeHealth === 'function'
        ? processLauncher
            .inspectProxyRuntimeHealth(cfg, { probeCommon: false, bypassCache: true })
            .catch(() => null)
        : Promise.resolve(null),
    preloaded.targetInspection !== undefined
      ? Promise.resolve(preloaded.targetInspection)
      : inspectCdpPortTarget(configuredPort).catch(() => ({
          port: configuredPort,
          reachable: false,
          browser: '',
          userAgent: '',
          isAntigravity: false,
          isElectron: false,
          isForeignBrowser: false,
          warning: ''
        }))
  ]);

  const hooksStatus =
    preloaded.hooksStatus !== undefined
      ? preloaded.hooksStatus
      : (() => {
          try {
            return getHostHooksStatus();
          } catch (err) {
            return { exists: false, corrupt: true, error: err?.message || String(err) };
          }
        })();

  const sidecarStatus =
    preloaded.sidecarStatus !== undefined
      ? preloaded.sidecarStatus
      : (() => {
          try {
            return getNativeSidecarStatus();
          } catch (err) {
            return { installed: false, error: err?.message || String(err) };
          }
        })();

  const sqliteSupported =
    typeof preloaded.sqliteSupported === 'boolean'
      ? preloaded.sqliteSupported
      : isNodeSqliteSupported();

  const checks = [];

  // 1. Proxy & NO_PROXY loopback safety
  const noProxyInfo = inspectNoProxyLoopbackSafety(process.env);
  const activeProxyUrl = String(proxyHealth?.activeProxyUrl || '').trim();
  const proxyReachable = proxyHealth ? proxyHealth.reachable : null;
  const pacDetected = Boolean(proxyHealth && !activeProxyUrl && proxyHealth.pacUrl);
  if (activeProxyUrl && proxyReachable === false) {
    checks.push({
      id: 'proxy-loopback-safety',
      category: 'network',
      name: '代理与 NO_PROXY 回环安全',
      status: 'error',
      summary: `当前代理不可达 (${activeProxyUrl})`,
      suggestion: '请检查本地代理客户端是否已启动，或在设置中更正 proxyUrl / 改为自动跟随系统代理。',
      details: {
        activeProxyUrl,
        activeProxySource: proxyHealth?.activeProxySource || 'none',
        reachable: false,
        loopbackSafe: noProxyInfo.loopbackSafe
      }
    });
  } else if (!noProxyInfo.loopbackSafe) {
    checks.push({
      id: 'proxy-loopback-safety',
      category: 'network',
      name: '代理与 NO_PROXY 回环安全',
      status: 'warn',
      summary: '检测到环境变量代理，但 NO_PROXY 未放行 127.0.0.1 / localhost',
      suggestion:
        '建议设置 NO_PROXY=127.0.0.1,localhost,::1，防止本地桥接、CDP 及宿主 Go 后端回环流量被代理劫持。',
      details: {
        activeProxyUrl,
        envProxyActive: true,
        hasLocalhost: noProxyInfo.hasLocalhost,
        has127: noProxyInfo.has127,
        loopbackSafe: false
      }
    });
  } else if (pacDetected) {
    checks.push({
      id: 'proxy-loopback-safety',
      category: 'network',
      name: '代理与 NO_PROXY 回环安全',
      status: 'warn',
      summary: '检测到系统仅配置了 PAC 代理脚本，Go 后端在非 TUN 模式下可能无法自动识别',
      suggestion: '建议在设置中配置固定本机 HTTP 代理地址（如 http://127.0.0.1:7890）或开启 TUN 模式。',
      details: {
        pacDetected: true,
        loopbackSafe: true
      }
    });
  } else {
    checks.push({
      id: 'proxy-loopback-safety',
      category: 'network',
      name: '代理与 NO_PROXY 回环安全',
      status: 'ok',
      summary: activeProxyUrl
        ? `代理连通正常 (${activeProxyUrl}, ${proxyHealth?.latencyMs || 0}ms)，回环旁路安全`
        : '直连网络模式，回环通信安全',
      suggestion: '',
      details: {
        activeProxyUrl,
        activeProxySource: proxyHealth?.activeProxySource || 'none',
        reachable: proxyReachable,
        loopbackSafe: true
      }
    });
  }

  // 2. CDP port & foreign browser occupation detection
  const foreignList = [];
  if (targetInspection && targetInspection.isForeignBrowser) {
    foreignList.push({
      port: targetInspection.port,
      browser: targetInspection.browser || 'External Browser',
      warning: targetInspection.warning || ''
    });
  }
  if (Array.isArray(discovery?.foreignBrowsers)) {
    for (const fb of discovery.foreignBrowsers) {
      if (fb && !foreignList.some((x) => x.port === fb.port)) {
        foreignList.push({
          port: fb.port,
          browser: fb.browser || 'External Browser',
          warning: fb.warning || ''
        });
      }
    }
  }
  const hasForeignBrowser = foreignList.length > 0;
  if (hasForeignBrowser && discovery?.connected) {
    checks.push({
      id: 'cdp-port-target',
      category: 'cdp',
      name: 'CDP 端口与异源浏览器占用检测',
      status: 'warn',
      summary: `${foreignList[0].warning || `端口 ${foreignList[0].port} 被 ${foreignList[0].browser} 占用`}；已自动漂移至端口 ${discovery.activePort}`,
      suggestion: `建议关闭占用端口 ${foreignList[0].port} 的外部浏览器远程调试参数，或将 cdpPort 改为 ${discovery.activePort}。`,
      details: {
        configuredPort,
        connected: true,
        activePort: discovery.activePort,
        drifted: Boolean(discovery.drifted || discovery.activePort !== configuredPort),
        foreignBrowsers: foreignList
      }
    });
  } else if (hasForeignBrowser) {
    checks.push({
      id: 'cdp-port-target',
      category: 'cdp',
      name: 'CDP 端口与异源浏览器占用检测',
      status: 'error',
      summary:
        foreignList[0].warning ||
        `目标 CDP 端口 ${configuredPort} 正被异源浏览器（${foreignList[0].browser}）占用，导致 AGY+ 无法附着`,
      suggestion:
        '请关闭该外部浏览器（如 Chrome/Edge）的远程调试端口，或运行 agy-plus start 让 AGY+ 自动漂移至空闲端口。',
      details: {
        configuredPort,
        connected: false,
        activePort: null,
        foreignBrowsers: foreignList,
        targetBrowser: targetInspection?.browser || ''
      }
    });
  } else if (discovery?.connected) {
    checks.push({
      id: 'cdp-port-target',
      category: 'cdp',
      name: 'CDP 端口与异源浏览器占用检测',
      status: 'ok',
      summary: `已连接 Antigravity CDP (127.0.0.1:${discovery.activePort}, ${Array.isArray(discovery.pages) ? discovery.pages.length : 0} 个可注入窗口)`,
      suggestion: '',
      details: {
        configuredPort,
        connected: true,
        activePort: discovery.activePort,
        windowCount: Array.isArray(discovery.pages) ? discovery.pages.length : 0,
        targetBrowser: targetInspection?.browser || ''
      }
    });
  } else {
    checks.push({
      id: 'cdp-port-target',
      category: 'cdp',
      name: 'CDP 端口与异源浏览器占用检测',
      status: 'warn',
      summary: `未检测到活跃 Antigravity CDP 端口 (默认 ${configuredPort})`,
      suggestion:
        '请通过 agy-plus start 启动客户端；若客户端已无参运行，请执行 agy-plus start --relaunch 或 agy-plus patch-shortcut。',
      details: {
        configuredPort,
        connected: false,
        activePort: null,
        foreignBrowsers: []
      }
    });
  }

  // 3. Official Host Hooks status
  const wantRehydrate = Boolean(cfg.postCompactRehydrateEnabled);
  const wantSafety = Boolean(cfg.preToolSafetyHookEnabled);
  const hooksOutOfSync =
    (wantRehydrate !== Boolean(hooksStatus?.postCompactRehydrateEnabled)) ||
    (wantSafety !== Boolean(hooksStatus?.preToolSafetyHookEnabled)) ||
    (wantSafety &&
      String(hooksStatus?.preToolSafetyHookMode || 'smart') !==
        String(cfg.preToolSafetyHookMode || 'smart'));
  if (hooksStatus?.corrupt) {
    checks.push({
      id: 'host-hooks',
      category: 'hooks',
      name: '官方 Hooks 状态',
      status: 'error',
      summary: `hooks.json 解析异常：${redactBridgeLogText(hooksStatus.error || 'JSON 格式损坏')}`,
      suggestion: '请检查 ~/.gemini/config/hooks.json 或在控制中心执行重新同步修复。',
      details: sanitizeHooksStatusForOutput(hooksStatus)
    });
  } else if (hooksStatus?.rehydrateScriptExists === false || hooksStatus?.safetyScriptExists === false) {
    checks.push({
      id: 'host-hooks',
      category: 'hooks',
      name: '官方 Hooks 状态',
      status: 'error',
      summary: '内置 Hook 执行脚本缺失（rehydrate-hook.js / safety-guard-hook.js）',
      suggestion: '请重新安装或更新 AGY+ 以恢复 src/hooks/ 脚本文件。',
      details: sanitizeHooksStatusForOutput(hooksStatus)
    });
  } else if (hooksOutOfSync) {
    checks.push({
      id: 'host-hooks',
      category: 'hooks',
      name: '官方 Hooks 状态',
      status: 'warn',
      summary: '本地配置与 ~/.gemini/config/hooks.json 状态不一致',
      suggestion: '请在控制中心点击「同步官方 Hooks」或调用 POST /api/hooks/sync 恢复一致。',
      details: sanitizeHooksStatusForOutput(hooksStatus)
    });
  } else {
    const activeHookLabels = [];
    if (hooksStatus?.postCompactRehydrateEnabled) activeHookLabels.push('压缩后上下文恢复');
    if (hooksStatus?.preToolSafetyHookEnabled) {
      activeHookLabels.push(`工具安全护栏(${hooksStatus.preToolSafetyHookMode || 'smart'})`);
    }
    checks.push({
      id: 'host-hooks',
      category: 'hooks',
      name: '官方 Hooks 状态',
      status: 'ok',
      summary:
        activeHookLabels.length > 0
          ? `已同步启用：${activeHookLabels.join('、')}（保留 ${Number(hooksStatus?.userHookCount) || 0} 个用户自定义 Hook）`
          : `已就绪（当前按默认保守策略关闭，保留 ${Number(hooksStatus?.userHookCount) || 0} 个用户自定义 Hook）`,
      suggestion: '',
      details: sanitizeHooksStatusForOutput(hooksStatus)
    });
  }

  // 4. Native Sidecar plugin status
  if (sidecarStatus?.installed && sidecarStatus?.matchesCurrentVersion) {
    checks.push({
      id: 'native-sidecar',
      category: 'sidecar',
      name: '原生 Sidecar 伴侣插件',
      status: 'ok',
      summary: `已安装 v${sidecarStatus.installedVersion}（${(sidecarStatus.entrypoints || []).length} 个入口，桥接端口 ${sidecarStatus.bridgePort}）`,
      suggestion: '',
      details: sanitizeSidecarStatusForOutput(sidecarStatus)
    });
  } else if (sidecarStatus?.installed) {
    checks.push({
      id: 'native-sidecar',
      category: 'sidecar',
      name: '原生 Sidecar 伴侣插件',
      status: 'warn',
      summary: `已安装旧版 Sidecar (v${sidecarStatus.installedVersion || 'unknown'} -> v${sidecarStatus.version})`,
      suggestion: '建议运行 agy-plus sidecar install 或在控制中心一键升级原生 Sidecar。',
      details: sanitizeSidecarStatusForOutput(sidecarStatus)
    });
  } else {
    checks.push({
      id: 'native-sidecar',
      category: 'sidecar',
      name: '原生 Sidecar 伴侣插件',
      status: 'info',
      summary: '未安装原生 Sidecar 伴侣插件（可选增强）',
      suggestion: '如需在宿主侧边栏/辅助栏独立查看实时连接与配额，可运行 agy-plus sidecar install。',
      details: sanitizeSidecarStatusForOutput(sidecarStatus)
    });
  }

  // 5. node:sqlite availability
  const nodeMajor = Number(String((process.versions && process.versions.node) || '0').split('.')[0]) || 0;
  checks.push({
    id: 'node-sqlite',
    category: 'runtime',
    name: 'node:sqlite 零 RPC 遥测引擎',
    status: sqliteSupported ? 'ok' : 'warn',
    summary: sqliteSupported
      ? `已启用内置 node:sqlite (${process.version})，支持零 RPC 只读读取会话 .db`
      : `当前 Node.js (${process.version}) 不支持内置 node:sqlite，已降级为 transcript.jsonl 尾读模式`,
    suggestion: sqliteSupported
      ? ''
      : '建议升级至 Node.js 22.5+ (LTS) 以解锁原生只读 SQLite 遥测与完整上下文窗口统计。',
    details: {
      supported: sqliteSupported,
      nodeVersion: process.version,
      nodeMajor
    }
  });

  // 6. Credentials & Account Vault health (zero plaintext secrets!)
  try {
    const sysCred = readDesktopSystemCredential();
    const vault = readRawVault();
    const accounts = Array.isArray(vault?.accounts) ? vault.accounts : [];
    const tosDisabledCount = accounts.filter(
      (a) => a && (a.healthStatus === 'tos_disabled' || a.quota?.status === 'tos_disabled')
    ).length;
    const healthyCount = accounts.filter(
      (a) =>
        a &&
        !a.disabled &&
        a.healthStatus !== 'tos_disabled' &&
        a.quota?.status !== 'tos_disabled'
    ).length;
    const hasDesktopCred = Boolean(sysCred && (sysCred.refreshToken || sysCred.accessToken));
    const hasRecoveryLog = Boolean(OAUTH_RECOVERY_FILE && fs.existsSync(OAUTH_RECOVERY_FILE));
    const geminiPaths = typeof resolveGeminiPaths === 'function' ? resolveGeminiPaths() : null;
    const hasDesktopFallbackFile = Boolean(
      geminiPaths?.desktopFallbackTokenFile && fs.existsSync(geminiPaths.desktopFallbackTokenFile)
    );

    if (!hasDesktopCred && accounts.length === 0) {
      checks.push({
        id: 'credentials-vault',
        category: 'auth',
        name: '系统凭据与多账号保险库',
        status: 'warn',
        summary: '未检测到系统登录凭据且保险库暂无已纳管账号',
        suggestion: '请先在 Antigravity 客户端登录账号，或在 AGY+ 账号管理中通过 OAuth 添加账号。',
        details: {
          hasDesktopCredential: false,
          vaultAccountCount: 0,
          healthyAccountCount: 0,
          tosDisabledCount: 0,
          hasRecoveryLog,
          hasDesktopFallbackFile,
          vaultFileExists: Boolean(VAULT_FILE && fs.existsSync(VAULT_FILE))
        }
      });
    } else if (accounts.length > 0 && healthyCount === 0) {
      checks.push({
        id: 'credentials-vault',
        category: 'auth',
        name: '系统凭据与多账号保险库',
        status: 'warn',
        summary: `保险库共 ${accounts.length} 个账号，但可用健康账号为 0（风控隔离 ${tosDisabledCount} 个）`,
        suggestion: '请检查账号风控申诉状态、复位误报账号或导入新的可用账号。',
        details: {
          hasDesktopCredential: hasDesktopCred,
          vaultAccountCount: accounts.length,
          healthyAccountCount: 0,
          tosDisabledCount,
          hasRecoveryLog,
          hasDesktopFallbackFile,
          vaultFileExists: Boolean(VAULT_FILE && fs.existsSync(VAULT_FILE))
        }
      });
    } else {
      checks.push({
        id: 'credentials-vault',
        category: 'auth',
        name: '系统凭据与多账号保险库',
        status: 'ok',
        summary: `系统凭据${hasDesktopCred ? '已就绪' : '未登录'}；保险库 ${accounts.length} 个账号（健康 ${healthyCount}${tosDisabledCount > 0 ? `，隔离 ${tosDisabledCount}` : ''}）`,
        suggestion: '',
        details: {
          hasDesktopCredential: hasDesktopCred,
          vaultAccountCount: accounts.length,
          healthyAccountCount: healthyCount,
          tosDisabledCount,
          hasRecoveryLog,
          hasDesktopFallbackFile,
          vaultFileExists: Boolean(VAULT_FILE && fs.existsSync(VAULT_FILE))
        }
      });
    }
  } catch (err) {
    checks.push({
      id: 'credentials-vault',
      category: 'auth',
      name: '系统凭据与多账号保险库',
      status: 'error',
      summary: `凭据或保险库读取异常：${redactBridgeLogText(err)}`,
      suggestion: '请检查保险库加密密钥与文件权限，确认 config/accounts.json 未被外部损坏。',
      details: {
        vaultFileExists: Boolean(VAULT_FILE && fs.existsSync(VAULT_FILE))
      }
    });
  }

  const doctorSummary = {
    total: checks.length,
    ok: checks.filter((c) => c.status === 'ok').length,
    warn: checks.filter((c) => c.status === 'warn').length,
    error: checks.filter((c) => c.status === 'error').length,
    info: checks.filter((c) => c.status === 'info').length,
    healthy: !checks.some((c) => c.status === 'error')
  };

  return {
    checks,
    doctorSummary,
    discovery,
    proxyHealth,
    targetInspection,
    hooksStatus: sanitizeHooksStatusForOutput(hooksStatus),
    sidecarStatus: sanitizeSidecarStatusForOutput(sidecarStatus),
    sqliteSupported
  };
}

function resolveOrCreatePersistentBridgeToken() {
  const existing = String(readBridgeToken() || '').trim();
  if (/^[0-9a-f]{32,96}$/i.test(existing)) {
    return existing;
  }
  return crypto.randomBytes(24).toString('hex');
}

function startBridgeServer(options = {}) {
  registerBridgeCrashGuards();
  const config = readConfig();
  const port = Number(options && options.port) || config.bridgePort || 47835;
  const ephemeralToken =
    options && typeof options.ephemeralToken === 'string' && options.ephemeralToken.trim()
      ? options.ephemeralToken.trim()
      : '';
  const skipBackgroundLoops = Boolean(options && options.skipBackgroundLoops);
  const candidateToken = ephemeralToken || resolveOrCreatePersistentBridgeToken();

  const server = http.createServer((req, res) => {
    const rawUrl = req.url || '/';
    const pathname = rawUrl.split('?')[0];
    const reqOrigin = req.headers.origin;
    const isUserscriptRoute =
      pathname === '/api/userscript.user.js' ||
      /^\/install\/[^/]+\/agy-plus\.user\.js$/.test(pathname);
    const isPublicArtifactGet =
      (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') &&
      (isUserscriptRoute || pathname === '/api/extension.zip' || pathname === '/favicon.ico');

    if (!isAllowedLoopbackOrigin(reqOrigin) && !isPublicArtifactGet) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Forbidden cross-origin request' }));
      return;
    }

    if (reqOrigin) {
      res.setHeader('Access-Control-Allow-Origin', reqOrigin);
      res.setHeader('Vary', 'Origin');
    } else if (isPublicArtifactGet) {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    if (req.headers['access-control-request-private-network'] || isPublicArtifactGet) {
      res.setHeader('Access-Control-Allow-Private-Network', 'true');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-AGYPlus-Token, Accept');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (pathname === '/favicon.ico' && (req.method === 'GET' || req.method === 'HEAD')) {
      const icoPath = path.resolve(__dirname, '..', '..', 'assets', 'agy-plus.ico');
      if (fs.existsSync(icoPath)) {
        const icoBuf = fs.readFileSync(icoPath);
        res.writeHead(200, {
          'Content-Type': 'image/x-icon',
          'Content-Length': icoBuf.length,
          'Cache-Control': 'public, max-age=86400'
        });
        res.end(req.method === 'HEAD' ? undefined : icoBuf);
      } else {
        res.writeHead(204);
        res.end();
      }
      return;
    }

    if (pathname === '/api/health' && req.method === 'GET') {
      const authed = isValidBridgeRequestToken(req);
      const baseHealth = {
        ok: true,
        service: 'agy-plus',
        version: readCurrentPkgVersion(),
        protocolVersion: BRIDGE_PROTOCOL_VERSION,
        pid: process.pid,
        activeCdpPort: lastConnectedPort,
        revision: latestRevision || computePayloadRevision(),
        bundleHash: latestRevision || computePayloadRevision()
      };
      if (authed) {
        baseHealth.settings = maskSensitiveConfig(readConfig());
        baseHealth.autoStart = getAutoStartStatus();
        baseHealth.gateway = getGatewayInfo(undefined, { includeToken: true });
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(baseHealth));
      return;
    }

    if (!isValidBridgeRequestToken(req)) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Unauthorized: invalid or missing X-AGYPlus-Token' }));
      return;
    }

    if (pathname === '/api/extension.zip' && req.method === 'GET') {
      const { zipBuf } = buildExtension();
      res.writeHead(200, {
        'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename="agy-plus-extension.zip"',
        'Content-Length': zipBuf.length,
        'Cache-Control': 'no-store'
      });
      res.end(zipBuf);
      return;
    }

    if (isUserscriptRoute && (req.method === 'GET' || req.method === 'HEAD')) {
      const { code } = buildUserscript();
      const isDownload = /[?&]download=1(?:&|$)/.test(rawUrl);
      const jsHeaders = {
        'Content-Type': 'text/javascript; charset=utf-8',
        'Cache-Control': 'no-store'
      };
      if (isDownload) {
        jsHeaders['Content-Disposition'] = 'attachment; filename="agy-plus.user.js"';
      }
      res.writeHead(200, jsHeaders);
      res.end(req.method === 'HEAD' ? undefined : code);
      return;
    }

    if (pathname === '/api/userscript-guide' && req.method === 'GET') {
      const tok = encodeURIComponent(getActiveBridgeToken());
      const scriptUrl = `http://127.0.0.1:${port}/install/${tok}/agy-plus.user.js`;
      const downloadScriptUrl = `http://127.0.0.1:${port}/api/userscript.user.js?token=${tok}&download=1`;
      const zipUrl = `http://127.0.0.1:${port}/api/extension.zip?token=${tok}`;
      const html = renderInstallGuideHtml({ scriptUrl, downloadScriptUrl, zipUrl });
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(html);
      return;
    }

    if (pathname === '/api/autostart' && req.method === 'POST') {
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        try {
          const input = JSON.parse(body || '{}');
          const status = setAutoStart(Boolean(input.enabled));
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, autoStart: status }));
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        }
      });
      return;
    }

    if (pathname === '/api/web-bundle' && req.method === 'POST') {
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        try {
          const input = JSON.parse(body || '{}');
          const action = String(input.action || 'rebuild');
          if (action === 'rebuild') {
            const us = buildUserscript();
            const ext = buildExtension();
            const rev = computePayloadRevision();
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                ok: true,
                revision: rev,
                builtAt: Date.now(),
                extDir: ext.dir,
                userscriptFile: us.file,
                gateway: getGatewayInfo(undefined, { includeToken: true })
              })
            );
            return;
          }
          if (action === 'rotate-gateway-token') {
            rotateGatewayToken();
            const revoked = revokeGatewaySessions();
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                ok: true,
                revokedSockets: revoked.closedCount,
                gateway: getGatewayInfo(undefined, { includeToken: true })
              })
            );
            return;
          }
          if (action === 'reveal-extension') {
            const ext = buildExtension();
            const manifestFile = path.join(ext.dir, 'manifest.json');
            const fileUri = pathToFileURL(manifestFile).href;
            if (!input.skipOsSpawn) {
              if (process.platform === 'win32') {
                spawn('explorer.exe', [`/select,"${manifestFile}"`], {
                  detached: true,
                  stdio: 'ignore',
                  windowsVerbatimArguments: true
                }).unref();
              } else if (process.platform === 'darwin') {
                spawn('open', ['-R', manifestFile], { detached: true, stdio: 'ignore' }).unref();
              } else {
                spawn('xdg-open', [ext.dir], { detached: true, stdio: 'ignore' }).unref();
              }
            }
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                ok: true,
                dir: ext.dir,
                manifestFile,
                fileUri,
                gateway: getGatewayInfo(undefined, { includeToken: true })
              })
            );
            return;
          }
          if (action === 'open-url') {
            try {
              openLocalBrowserUrl(input.url);
            } catch (urlErr) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ ok: false, error: urlErr.message }));
              return;
            }
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true }));
            return;
          }
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Unknown action' }));
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        }
      });
      return;
    }

    if (pathname === '/api/shutdown' && req.method === 'POST') {
      stopInhibitorProcess();
      stopGatewayServer();
      stopContextThresholdProxy('bridge-shutdown').catch(() => {});
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      setTimeout(() => process.exit(0), 80);
      return;
    }

    if (pathname === '/api/reload' && req.method === 'POST') {
      syncRendererTargets(true)
        .then((status) => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, ...status }));
        })
        .catch((err) => {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        });
      return;
    }

    if (pathname === '/api/settings' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(maskSensitiveConfig(readConfig())));
      return;
    }

    if (pathname === '/api/settings' && req.method === 'POST') {
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', async () => {
        try {
          const rawPatch = JSON.parse(body || '{}');
          const patch =
            rawPatch && typeof rawPatch === 'object' && !Array.isArray(rawPatch)
              ? { ...rawPatch }
              : {};
          const isStrictDesktop = isStrictDesktopHostRequest(req);
          if (!isStrictDesktop) {
            const hostPrivilegedKeys = [
              'executablePath',
              'githubRepo',
              'cdpPort',
              'bridgePort',
              'proxyUrl',
              'lanGatewayEnabled',
              'lanGatewayToken',
              'autoCheckUpdate',
              'autoInstallUpdate',
              'autoHealShortcuts',
              'autoRelaunchAfterUpdate',
              'webhookEnabled',
              'webhookType',
              'webhookUrl',
              'webhookSecret',
              'webhookEvents',
              'webhookIncludeGatewayLink',
              'postCompactRehydrateEnabled',
              'preToolSafetyHookEnabled',
              'preToolSafetyHookMode',
              'contextThresholdProxyEnabled',
              'contextThresholdMaxTokens'
            ];
            for (const key of hostPrivilegedKeys) {
              delete patch[key];
            }
          }
          // Preserve existing secrets when omitted, null, or sent back as a masked placeholder
          for (const secretKey of ['webhookSecret', 'promptOptimizerApiKey', 'lanGatewayToken']) {
            if (secretKey in patch) {
              if (
                patch[secretKey] === undefined ||
                patch[secretKey] === null ||
                isMaskedSecretPlaceholder(patch[secretKey])
              ) {
                delete patch[secretKey];
              }
            }
          }
          const updated = updateConfig(patch);
          if (isStrictDesktop && patch.autoHealShortcuts === true) {
            try {
              checkAndAutoHealShortcuts('settings-enable', { force: true });
            } catch {}
          }
          if (isStrictDesktop && 'lanGatewayEnabled' in patch) {
            if (updated.lanGatewayEnabled) {
              await startGatewayServer();
            } else {
              stopGatewayServer();
            }
          }
          let hooksSync = null;
          if (
            isStrictDesktop &&
            ('postCompactRehydrateEnabled' in patch ||
              'preToolSafetyHookEnabled' in patch ||
              'preToolSafetyHookMode' in patch)
          ) {
            try {
              hooksSync = syncHostHooks({
                postCompactRehydrateEnabled: Boolean(updated.postCompactRehydrateEnabled),
                preToolSafetyHookEnabled: Boolean(updated.preToolSafetyHookEnabled),
                preToolSafetyHookMode: updated.preToolSafetyHookMode || 'smart',
                nodeExecPath: process.execPath
              });
              if (hooksSync && !hooksSync.ok) {
                appendBridgeLog('WARN', `Host hooks auto-sync warning: ${hooksSync.error || 'failed'}`);
              }
            } catch (hookErr) {
              appendBridgeLog('WARN', 'Host hooks auto-sync error', hookErr);
              hooksSync = {
                ok: false,
                changed: false,
                error: redactBridgeLogText(hookErr),
                status: getHostHooksStatus()
              };
            }
          }
          latestRevision = computePayloadRevision();
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              ok: true,
              revision: latestRevision,
              settings: maskSensitiveConfig(updated),
              gateway: getGatewayInfo(undefined, { includeToken: isStrictDesktop }),
              ...(hooksSync
                ? {
                    hooksSync: {
                      ok: Boolean(hooksSync.ok),
                      changed: Boolean(hooksSync.changed),
                      ...(hooksSync.error ? { error: redactBridgeLogText(hooksSync.error) } : {})
                    },
                    hooksStatus: hooksSync.status
                      ? sanitizeHooksStatusForOutput(hooksSync.status)
                      : sanitizeHooksStatusForOutput(getHostHooksStatus())
                  }
                : {})
            })
          );
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        }
      });
      return;
    }

    if (pathname === '/api/optimize-prompt' && req.method === 'POST') {
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', async () => {
        try {
          const input = JSON.parse(body || '{}');
          const draft = String(input.text || '').trim();
          if (!draft) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Draft text is empty' }));
            return;
          }
          const latestCfg = readConfig();
          const apiType = normalizeOptimizerApiType(
            input.apiType || latestCfg.promptOptimizerApiType
          );
          const baseUrl = String(input.baseUrl || latestCfg.promptOptimizerBaseUrl || '').trim();
          const apiKey = String(input.apiKey || latestCfg.promptOptimizerApiKey || '').trim();
          const model = String(input.model || latestCfg.promptOptimizerModel || '').trim();
          const optimized = await requestCustomPromptOptimization({
            text: draft,
            contextHint: input.contextHint || '',
            apiType,
            baseUrl,
            apiKey,
            model,
            proxyUrl: latestCfg.proxyUrl
          });
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, optimized }));
        } catch (err) {
          res.writeHead(502, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message || String(err) }));
        }
      });
      return;
    }

    if (pathname === '/api/open-url' && req.method === 'POST') {
      if (!isStrictDesktopHostRequest(req)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Endpoint restricted to local desktop host' }));
        return;
      }
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (chunk) => {
        if (body.length < 8192) body += chunk;
      });
      req.on('end', () => {
        try {
          const input = JSON.parse(body || '{}');
          openLocalBrowserUrl(input.url);
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify({ ok: true }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message || String(err) }));
        }
      });
      return;
    }

    if (pathname === '/api/accounts' && req.method === 'GET') {
      const u = new URL(rawUrl, 'http://127.0.0.1');
      const syncCurrent = u.searchParams.get('sync') !== '0';
      const activeDesktopEmail = u.searchParams.get('activeEmail') || '';
      listVaultAccounts({ syncCurrent, activeDesktopEmail })
        .then((data) => {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify({ ok: true, ...data }));
        })
        .catch((err) => {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message || String(err) }));
        });
      return;
    }

    if (pathname === '/api/accounts/oauth/status' && req.method === 'GET') {
      try {
        const u = new URL(rawUrl, 'http://127.0.0.1');
        const sessionId = u.searchParams.get('sessionId') || '';
        const activeDesktopEmail = u.searchParams.get('activeEmail') || '';
        const st = getOAuthSessionStatus(sessionId);
        if (st.status === 'completed') {
          listVaultAccounts({ syncCurrent: false, activeDesktopEmail })
            .then((data) => {
              res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
              res.end(JSON.stringify({ ok: true, ...st, ...data }));
            })
            .catch(() => {
              res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
              res.end(JSON.stringify({ ok: true, ...st }));
            });
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ ok: true, ...st }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message || String(err) }));
      }
      return;
    }

    if (pathname === '/api/accounts/cli-processes' && req.method === 'GET') {
      try {
        const u = new URL(rawUrl, 'http://127.0.0.1');
        const force = u.searchParams.get('force') === '1';
        const processes = listRunningAgyCliProcesses({ force });
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ ok: true, processes }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message || String(err) }));
      }
      return;
    }

    if (pathname.startsWith('/api/accounts/') && req.method === 'POST') {
      let body = '';
      let aborted = false;
      req.setEncoding('utf8');
      req.on('data', (chunk) => {
        if (aborted) return;
        body += chunk;
        if (body.length > 512 * 1024) {
          aborted = true;
          res.writeHead(413, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Payload too large' }));
          req.destroy();
        }
      });
      req.on('end', async () => {
        if (aborted) return;
        try {
          const input = JSON.parse(body || '{}');
          if (pathname === '/api/accounts/oauth/start') {
            const session = await startOAuthLoginSession();
            if (input.openBrowser !== false) {
              try {
                openLocalBrowserUrl(session.authUrl);
              } catch {}
            }
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
            res.end(JSON.stringify({ ok: true, ...session }));
            return;
          }
          if (pathname === '/api/accounts/oauth/cancel') {
            const out = cancelOAuthLoginSession(input.sessionId || '');
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
            res.end(JSON.stringify(out));
            return;
          }
          if (pathname === '/api/accounts/open-url') {
            openLocalBrowserUrl(input.url);
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
            res.end(JSON.stringify({ ok: true }));
            return;
          }
          if (pathname === '/api/accounts/sync-live') {
            const data = await syncLiveDesktopQuota({
              activeEmail: input.activeEmail || '',
              liveQuota: input.liveQuota || null
            });
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
            res.end(JSON.stringify({ ok: true, ...data }));
            return;
          }
          if (pathname === '/api/accounts/import') {
            const imported = await completeManualOAuthOrImport(input.payload, input.sessionId || '');
            const data = await listVaultAccounts({
              syncCurrent: false,
              activeDesktopEmail: input.activeEmail || ''
            });
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
            res.end(JSON.stringify({ ok: true, ...imported, ...data }));
            return;
          }
          if (pathname === '/api/accounts/refresh-quota') {
            const data = await refreshAccountsQuota({
              accountId: input.accountId || '',
              activeDesktopEmail: input.activeEmail || ''
            });
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
            res.end(JSON.stringify({ ok: true, ...data }));
            return;
          }
          if (pathname === '/api/accounts/switch') {
            const switched = await switchActiveAccount(input.accountId, {
              target: input.target || 'both',
              outgoingQuota: input.outgoingQuota || null,
              closeCliProcesses: Boolean(input.closeCliProcesses),
              requireCleanCli: Boolean(input.requireCleanCli),
              cliPids: Array.isArray(input.cliPids) ? input.cliPids : null,
              activeDesktopEmail: input.activeEmail || ''
            });
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
            res.end(JSON.stringify({ ok: true, ...switched }));
            return;
          }
          if (pathname === '/api/accounts/update') {
            const data = await updateAccountMetadata(input.accountId, input.patch || {}, {
              activeDesktopEmail: input.activeEmail || ''
            });
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
            res.end(JSON.stringify({ ok: true, ...data }));
            return;
          }
          if (pathname === '/api/accounts/delete') {
            const data = await deleteVaultAccount(input.accountId, {
              activeDesktopEmail: input.activeEmail || ''
            });
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
            res.end(JSON.stringify({ ok: true, ...data }));
            return;
          }
          if (pathname === '/api/accounts/clear-tos') {
            if (!isStrictDesktopHostRequest(req)) {
              sendJson(res, 403, {
                ok: false,
                error: 'Endpoint restricted to authenticated local desktop host'
              });
              return;
            }
            const targetId = String(input.id || input.accountId || '').trim();
            const data = await clearAccountTosDisabled(targetId, {
              activeDesktopEmail: input.activeEmail || '',
              refreshAfter: Boolean(input.refreshAfter)
            });
            sendJson(res, 200, { ok: true, ...data });
            return;
          }
          if (pathname === '/api/accounts/launch-isolated') {
            if (!isStrictDesktopHostRequest(req)) {
              sendJson(res, 403, {
                ok: false,
                error: 'Endpoint restricted to authenticated local desktop host'
              });
              return;
            }
            const targetId = String(input.id || input.accountId || '').trim();
            if (!targetId) {
              sendJson(res, 400, { ok: false, error: 'Account ID is required' });
              return;
            }
            const vault = readRawVault();
            const rawAcc = Array.isArray(vault?.accounts)
              ? vault.accounts.find(
                  (a) =>
                    a &&
                    (a.id === targetId ||
                      (a.email && a.email.toLowerCase() === targetId.toLowerCase()))
                )
              : null;
            if (!rawAcc) {
              sendJson(res, 404, { ok: false, error: 'Account not found in vault' });
              return;
            }
            const decryptedBundle = decryptTokenBundle(rawAcc.encryptedTokens);
            if (!decryptedBundle || (!decryptedBundle.refreshToken && !decryptedBundle.accessToken)) {
              sendJson(res, 400, {
                ok: false,
                error: 'Stored account does not contain usable OAuth credentials'
              });
              return;
            }
            const curCfg = readConfig();
            const requestedMode =
              String(input.mode || 'cli').trim().toLowerCase() === 'desktop' ? 'desktop' : 'cli';
            const outcome = processLauncher.launchIsolatedAccountSession({
              account: {
                id: rawAcc.id,
                email: rawAcc.email || '',
                projectId: rawAcc.projectId || '',
                authMethod: decryptedBundle.authMethod || 'consumer',
                accessToken: decryptedBundle.accessToken || '',
                refreshToken: decryptedBundle.refreshToken || '',
                idToken: decryptedBundle.idToken || '',
                expiryMs: decryptedBundle.expiryMs || 0,
                expiresIn: decryptedBundle.expiresIn || 0
              },
              workspacePath: String(input.workspacePath || '').trim(),
              workspaceUri: String(input.workspaceUri || '').trim(),
              mode: requestedMode,
              proxyUrl: curCfg.proxyUrl || '',
              executablePath: curCfg.executablePath || '',
              cdpPort: Number(input.cdpPort) || 0,
              strictWorkspace: Boolean(input.strictWorkspace),
              dryRun: Boolean(input.dryRun)
            });
            const safeOutcome = {
              ok: Boolean(outcome && outcome.ok),
              mode: outcome?.mode || requestedMode,
              accountId: rawAcc.id,
              email: rawAcc.email || '',
              profileHash: outcome?.profileHash || '',
              cwd: outcome?.cwd || '',
              workspaceSource: outcome?.workspaceSource || '',
              ...(outcome?.dryRun ? { dryRun: true } : {}),
              ...(outcome?.terminal ? { terminal: outcome.terminal } : {}),
              ...(outcome?.code ? { code: outcome.code } : {}),
              ...(outcome?.error ? { error: redactBridgeLogText(outcome.error) } : {})
            };
            sendJson(res, safeOutcome.ok ? 200 : 400, safeOutcome);
            return;
          }
          if (pathname === '/api/accounts/export') {
            const backup = exportVaultBackup({ includeTokens: Boolean(input.includeTokens) });
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
            res.end(JSON.stringify({ ok: true, backup }));
            return;
          }
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Unknown account endpoint' }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message || String(err) }));
        }
      });
      return;
    }

    if (pathname === '/api/cache/scan' && req.method === 'GET') {
      try {
        const u = new URL(rawUrl, 'http://127.0.0.1');
        const keep = Number(u.searchParams.get('keep')) || 5;
        const activeRaw = String(u.searchParams.get('activeIds') || '');
        const activeIds = activeRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const scan = scanAntigravityCache({ keepRecentCount: keep, activeIds });
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ ok: true, scan }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message || String(err) }));
      }
      return;
    }

    if ((pathname === '/api/cache/clean' || pathname === '/api/cache/reveal') && req.method === 'POST') {
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        try {
          const input = JSON.parse(body || '{}');
          if (pathname === '/api/cache/reveal') {
            const out = revealBrainTaskFolder(input.targetTaskId || '', Boolean(input.skipOsSpawn));
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
            res.end(JSON.stringify(out));
            return;
          }
          const result = cleanAntigravityCache({
            mode: input.mode || 'smart',
            targetTaskId: input.targetTaskId || '',
            keepRecentCount: input.keepRecentCount || 5,
            activeIds: Array.isArray(input.activeIds) ? input.activeIds : [],
            includeLogs: input.includeLogs !== false,
            includeAppCache: input.includeAppCache !== false
          });
          invalidateLedgerSummaryCache();
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify(result));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message || String(err) }));
        }
      });
      return;
    }

    if (pathname === '/api/keep-awake' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(getKeepAwakeStatus()));
      return;
    }

    if (pathname === '/api/keep-awake' && req.method === 'POST') {
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        try {
          const input = JSON.parse(body || '{}');
          const status = setKeepAwakeState({
            active: Boolean(input.active),
            taskCount: Number(input.taskCount) || 1,
            reason: input.reason || 'running-tasks',
            dryRun: Boolean(input.dryRun)
          });
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify(status));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message || String(err) }));
        }
      });
      return;
    }

    if (
      pathname.startsWith('/api/update/') ||
      pathname.startsWith('/api/host/') ||
      pathname.startsWith('/api/telemetry/') ||
      pathname.startsWith('/api/ledger/') ||
      pathname.startsWith('/api/context/') ||
      pathname.startsWith('/api/hooks/') ||
      pathname.startsWith('/api/webhook/') ||
      pathname.startsWith('/api/context-proxy/') ||
      pathname.startsWith('/api/sidecar/')
    ) {
      if (!isStrictDesktopHostRequest(req)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            ok: false,
            error: 'Endpoint restricted to authenticated local desktop host'
          })
        );
        return;
      }

      if (pathname === '/api/update/check' && req.method === 'GET') {
        try {
          const u = new URL(rawUrl, 'http://127.0.0.1');
          const force =
            u.searchParams.get('force') === '1' || u.searchParams.get('force') === 'true';
          checkForUpdates({ force, allowCustomRepo: false })
            .then((info) => {
              res.writeHead(200, {
                'Content-Type': 'application/json',
                'Cache-Control': 'no-store'
              });
              res.end(JSON.stringify(info));
            })
            .catch((err) => {
              res.writeHead(500, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  ok: false,
                  error: err.message || String(err),
                  message: err.message || String(err)
                })
              );
            });
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message || String(err) }));
        }
        return;
      }

      if (pathname === '/api/update/apply' && req.method === 'POST') {
        let body = '';
        req.setEncoding('utf8');
        req.on('data', (chunk) => {
          if (body.length < 16384) body += chunk;
        });
        req.on('end', async () => {
          try {
            if (body) JSON.parse(body);
            const result = await runSharedApplyUpdate(server);
            const command = result.command || '';
            const manualCommand = result.manualCommand || command;
            if (!result.ok) {
              res.writeHead(400, {
                'Content-Type': 'application/json',
                'Cache-Control': 'no-store'
              });
              res.end(
                JSON.stringify({
                  ...result,
                  command,
                  manualCommand
                })
              );
              return;
            }
            if (
              result.updated &&
              (result.installMode === 'portable' || result.installMode === 'npm-global')
            ) {
              res.writeHead(200, {
                'Content-Type': 'application/json',
                'Cache-Control': 'no-store'
              });
              res.end(
                JSON.stringify({
                  ok: true,
                  updated: true,
                  updatedVersion: result.updatedVersion,
                  installMode: result.installMode,
                  restarting: true,
                  command,
                  manualCommand,
                  message: result.message
                })
              );
              return;
            }
            res.writeHead(200, {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store'
            });
            res.end(
              JSON.stringify({
                ok: true,
                updated: Boolean(result.updated),
                alreadyUpToDate: Boolean(result.alreadyUpToDate),
                updatedVersion: result.updatedVersion,
                installMode: result.installMode,
                restarting: Boolean(result.restarting),
                command,
                manualCommand,
                message: result.message
              })
            );
          } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                ok: false,
                error: err.message || String(err),
                message: err.message || String(err)
              })
            );
          }
        });
        return;
      }

      if (pathname === '/api/host/startup-health' && req.method === 'GET') {
        const u = new URL(rawUrl, 'http://127.0.0.1');
        const probeCommon =
          u.searchParams.get('probe') === '1' || u.searchParams.get('probe') === 'true';
        collectStartupHealthSnapshot({ probeCommon })
          .then((snapshot) => {
            res.writeHead(200, {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store'
            });
            res.end(JSON.stringify(snapshot));
          })
          .catch((err) => {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: redactBridgeLogText(err) }));
          });
        return;
      }

      if (pathname === '/api/host/shortcuts/patch' && req.method === 'POST') {
        let body = '';
        req.setEncoding('utf8');
        req.on('data', (chunk) => {
          if (body.length < 16384) body += chunk;
        });
        req.on('end', () => {
          try {
            const input = body ? JSON.parse(body) : {};
            const latestCfg = readConfig();
            const isRevert = Boolean(input.revert);
            const dryRun = Boolean(input.dryRun);
            const port = Number(latestCfg.cdpPort) || 9229;

            const result = isRevert
              ? revertAntigravityShortcuts({ dryRun })
              : patchAntigravityShortcuts({ port, dryRun });

            let updatedCfg = latestCfg;
            if (!dryRun && result.supported) {
              if (isRevert) {
                updatedCfg = updateConfig({ autoHealShortcuts: false });
              } else if (input.enableAutoHeal !== false) {
                updatedCfg = updateConfig({ autoHealShortcuts: true });
              }
            }

            const shortcuts = summarizeHostShortcuts(updatedCfg);
            res.writeHead(200, {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store'
            });
            res.end(
              JSON.stringify({
                ok: Boolean(result.ok),
                supported: Boolean(result.supported),
                action: isRevert ? 'revert' : 'patch',
                dryRun,
                patchedCount: Array.isArray(result.patched) ? result.patched.length : 0,
                revertedCount: Array.isArray(result.reverted) ? result.reverted.length : 0,
                skippedCount: Array.isArray(result.skipped) ? result.skipped.length : 0,
                errorCount: Array.isArray(result.errors) ? result.errors.length : 0,
                message: result.message || '',
                autoHealShortcuts: Boolean(updatedCfg.autoHealShortcuts),
                shortcuts
              })
            );
          } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: redactBridgeLogText(err) }));
          }
        });
        return;
      }

      if (pathname === '/api/host/relaunch' && req.method === 'POST') {
        let body = '';
        req.setEncoding('utf8');
        req.on('data', (chunk) => {
          if (body.length < 16384) body += chunk;
        });
        req.on('end', () => {
          try {
            const input = body ? JSON.parse(body) : {};
            const dryRun = Boolean(input.dryRun);
            if (!dryRun && hostRelaunchInFlight) {
              res.writeHead(409, {
                'Content-Type': 'application/json',
                'Cache-Control': 'no-store'
              });
              res.end(JSON.stringify({ ok: false, error: 'Client relaunch is already in progress' }));
              return;
            }
            const latestCfg = readConfig();
            const binary = processLauncher.resolveAntigravityBinary(latestCfg.executablePath);
            if (!binary) {
              res.writeHead(400, {
                'Content-Type': 'application/json',
                'Cache-Control': 'no-store'
              });
              res.end(JSON.stringify({ ok: false, error: 'Antigravity executable not found' }));
              return;
            }
            const activeProxy = processLauncher.resolveActiveProxyUrl(latestCfg.proxyUrl);
            if (dryRun) {
              res.writeHead(200, {
                'Content-Type': 'application/json',
                'Cache-Control': 'no-store'
              });
              res.end(
                JSON.stringify({
                  ok: true,
                  dryRun: true,
                  relaunching: false,
                  binaryFound: true,
                  cdpPort: Number(latestCfg.cdpPort) || 9229,
                  activeProxy
                })
              );
              return;
            }

            if (input.patchShortcuts && process.platform === 'win32') {
              try {
                patchAntigravityShortcuts({ port: Number(latestCfg.cdpPort) || 9229 });
                if (input.enableAutoHeal !== false) {
                  updateConfig({ autoHealShortcuts: true });
                }
              } catch {}
            }

            hostRelaunchInFlight = true;
            appendBridgeLog(
              'INFO',
              `Scheduled graceful Antigravity relaunch (cdp=${latestCfg.cdpPort}, proxy=${activeProxy || 'direct'})`
            );
            res.writeHead(200, {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store'
            });
            res.end(
              JSON.stringify({
                ok: true,
                relaunching: true,
                cdpPort: Number(latestCfg.cdpPort) || 9229,
                activeProxy
              })
            );

            setTimeout(() => {
              const cfgForRelaunch = readConfig();
              processLauncher
                .relaunchHostWithCdp(binary, cfgForRelaunch, { includeAllHosts: true })
                .then((outcome) => {
                  if (!outcome || !outcome.ok) {
                    appendBridgeLog(
                      'ERROR',
                      `Graceful relaunch failed: ${(outcome && outcome.error) || 'unknown error'}`
                    );
                  } else {
                    appendBridgeLog(
                      'INFO',
                      `Graceful relaunch completed (orphansCleaned=${outcome.orphansCleaned || 0}, proxy=${outcome.activeProxy || 'direct'})`
                    );
                  }
                  setTimeout(() => {
                    syncRendererTargets(true).catch(() => {});
                  }, 1800);
                })
                .catch((err) => {
                  appendBridgeLog('ERROR', 'Graceful relaunch threw error', err);
                })
                .finally(() => {
                  hostRelaunchInFlight = false;
                });
            }, 260);
          } catch (err) {
            hostRelaunchInFlight = false;
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: redactBridgeLogText(err) }));
          }
        });
        return;
      }

      if (pathname === '/api/host/recover' && req.method === 'POST') {
        let body = '';
        req.setEncoding('utf8');
        req.on('data', (chunk) => {
          if (body.length < 16384) body += chunk;
        });
        req.on('end', async () => {
          try {
            if (typeof processLauncher.cleanupOrphanHostProcesses !== 'function') {
              res.writeHead(200, {
                'Content-Type': 'application/json',
                'Cache-Control': 'no-store'
              });
              res.end(
                JSON.stringify({
                  ok: false,
                  supported: false,
                  terminatedCount: 0,
                  error: 'cleanupOrphanHostProcesses is not available yet'
                })
              );
              return;
            }
            const input = body ? JSON.parse(body) : {};
            const latestCfg = readConfig();
            const binaryPath = processLauncher.resolveAntigravityBinary(latestCfg.executablePath);
            const outcome = await Promise.resolve(
              processLauncher.cleanupOrphanHostProcesses(binaryPath, {
                cdpPort: latestCfg.cdpPort,
                dryRun: Boolean(input.dryRun)
              })
            );
            const payload =
              outcome && typeof outcome === 'object' ? { ok: true, ...outcome } : { ok: true, outcome };
            res.writeHead(200, {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store'
            });
            res.end(JSON.stringify(payload));
          } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: err.message || String(err) }));
          }
        });
        return;
      }

      if (pathname === '/api/host/launch-cli' && req.method === 'POST') {
        let body = '';
        req.setEncoding('utf8');
        req.on('data', (chunk) => {
          if (body.length < 16384) body += chunk;
        });
        req.on('end', () => {
          try {
            const input = body ? JSON.parse(body) : {};
            const curCfg = readConfig();
            const outcome = processLauncher.launchAgyCliTerminal({
              workspacePath: String(input.workspacePath || '').trim(),
              workspaceUri: String(input.workspaceUri || '').trim(),
              cascadeId: String(input.cascadeId || '').trim(),
              proxyUrl: curCfg.proxyUrl || '',
              executablePath: curCfg.executablePath || '',
              dryRun: Boolean(input.dryRun)
            });
            const statusCode = outcome && outcome.ok ? 200 : 400;
            res.writeHead(statusCode, {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store'
            });
            res.end(JSON.stringify(outcome));
          } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: err.message || String(err) }));
          }
        });
        return;
      }

      if (pathname === '/api/host/model-response' && req.method === 'POST') {
        readJsonBody(req, res, 256 * 1024).then(async ({ aborted, input }) => {
          if (aborted) return;
          try {
            const prompt = String(input.prompt || '').trim();
            if (!prompt) {
              sendJson(res, 400, { ok: false, fallbackRequired: true, error: 'prompt is required' });
              return;
            }
            const purpose = String(input.purpose || '').trim().slice(0, 64);
            const rawMaxTokens = Number(input.maxTokens);
            const maxTokens =
              Number.isFinite(rawMaxTokens) && rawMaxTokens > 0
                ? Math.min(8192, Math.max(16, Math.round(rawMaxTokens)))
                : undefined;
            const rawTimeout = Number(input.timeoutMs);
            const timeoutMs =
              Number.isFinite(rawTimeout) && rawTimeout >= 1000
                ? Math.min(45000, Math.round(rawTimeout))
                : 20000;
            const rpcRes = await processLauncher.callLocalModelResponseRpc({
              prompt,
              systemPrompt: typeof input.systemPrompt === 'string' ? input.systemPrompt : '',
              model: typeof input.model === 'string' ? input.model.trim() : '',
              ...(maxTokens !== undefined ? { maxTokens } : {}),
              timeoutMs
            });
            if (rpcRes && rpcRes.ok) {
              sendJson(res, 200, { ...rpcRes, purpose });
              return;
            }
            const isRateLimited = Boolean(rpcRes?.rateLimited || rpcRes?.statusCode === 429);
            sendJson(res, isRateLimited ? 429 : 200, {
              ok: false,
              fallbackRequired: rpcRes?.fallbackRequired !== false,
              statusCode: Number(rpcRes?.statusCode) || (isRateLimited ? 429 : 0),
              ...(isRateLimited ? { status: 429 } : {}),
              rateLimited: isRateLimited,
              purpose,
              error: redactBridgeLogText(rpcRes?.error || 'Local model RPC unavailable')
            });
          } catch (err) {
            sendJson(res, 500, {
              ok: false,
              fallbackRequired: true,
              error: redactBridgeLogText(err)
            });
          }
        });
        return;
      }

      if (pathname === '/api/host/project-files' && req.method === 'GET') {
        try {
          const u = new URL(rawUrl, 'http://127.0.0.1');
          const root = String(u.searchParams.get('root') || u.searchParams.get('workspace') || '').trim();
          const query = String(u.searchParams.get('q') || u.searchParams.get('query') || '').trim();
          const rawLimit = Number(u.searchParams.get('limit'));
          const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(200, Math.round(rawLimit)) : 40;
          if (!root) {
            sendJson(res, 400, {
              ok: false,
              root: '',
              query,
              totalIndexed: 0,
              matchedCount: 0,
              files: [],
              summary: '',
              error: 'root query parameter is required'
            });
            return;
          }
          processLauncher
            .listWorkspaceProjectFiles(root, query, limit)
            .then((result) => {
              sendJson(res, result && result.ok ? 200 : 400, result);
            })
            .catch((err) => {
              sendJson(res, 500, { ok: false, error: redactBridgeLogText(err) });
            });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: redactBridgeLogText(err) });
        }
        return;
      }

      if (pathname === '/api/host/diagnostics' && req.method === 'GET') {
        const latestCfg = readConfig();
        runConfigDoctorChecks(latestCfg)
          .then((doctor) => {
            const {
              checks,
              doctorSummary,
              discovery,
              proxyHealth,
              targetInspection,
              hooksStatus,
              sidecarStatus,
              sqliteSupported
            } = doctor;
            const binary = processLauncher.resolveAntigravityBinary(latestCfg.executablePath);
            const isPortable = path.resolve(CONFIG_DIR).startsWith(path.resolve(PROJECT_ROOT));
            const rawAutoStart = getAutoStartStatus();
            const safeAutoStart = {
              ...rawAutoStart,
              target: rawAutoStart.target ? redactBridgeLogText(rawAutoStart.target) : '',
              ...(rawAutoStart.command ? { command: redactBridgeLogText(rawAutoStart.command) } : {})
            };
            const rawLogTail = readBridgeLogTail(25);
            const shortcutsSummary = summarizeHostShortcuts(latestCfg);
            const hostCompat = readHostCompatMeta();
            const payload = {
              ok: true,
              generatedAt: Date.now(),
              version: readCurrentPkgVersion(),
              minHostVersion: hostCompat.minHostVersion,
              testedHostVersion: hostCompat.testedHostVersion,
              protocolVersion: BRIDGE_PROTOCOL_VERSION,
              pid: process.pid,
              uptimeSec: Math.round(process.uptime()),
              platform: process.platform,
              arch: process.arch,
              osRelease: os.release(),
              nodeVersion: process.version,
              sqliteSupported,
              storage: {
                mode: isPortable ? 'portable' : 'user-os-dir',
                configDir: redactBridgeLogText(CONFIG_DIR),
                settingsPath: redactBridgeLogText(SETTINGS_PATH)
              },
              binary: {
                found: Boolean(binary),
                path: binary ? redactBridgeLogText(binary) : null,
                configuredPath: latestCfg.executablePath
                  ? redactBridgeLogText(latestCfg.executablePath)
                  : ''
              },
              bridge: {
                port: latestCfg.bridgePort || 47835,
                protocolVersion: BRIDGE_PROTOCOL_VERSION,
                revision: latestRevision || computePayloadRevision(),
                pid: process.pid
              },
              cdp: {
                configuredPort: latestCfg.cdpPort,
                connected: Boolean(discovery && discovery.connected),
                activePort: discovery ? discovery.activePort : null,
                drifted: Boolean(discovery && discovery.drifted),
                windowCount: discovery && Array.isArray(discovery.pages) ? discovery.pages.length : 0,
                foreignBrowserWarning: String(
                  discovery?.foreignBrowserWarning || targetInspection?.warning || ''
                ),
                foreignBrowsers: Array.isArray(discovery?.foreignBrowsers)
                  ? discovery.foreignBrowsers
                  : [],
                targetInspection
              },
              shortcuts: shortcutsSummary,
              autoRelaunch: getPostUpdateAutoRelaunchSummary(latestCfg),
              sleepWake: getSleepWakeState(),
              proxy: proxyHealth
                ? {
                    activeProxyUrl: proxyHealth.activeProxyUrl || '',
                    activeProxySource: proxyHealth.activeProxySource || 'none',
                    reachable: proxyHealth.reachable,
                    pacDetected: Boolean(proxyHealth.pacUrl)
                  }
                : null,
              hooks: hooksStatus,
              sidecar: sidecarStatus,
              contextProxy: getContextThresholdProxyStatus(),
              autoStart: safeAutoStart,
              gateway: getGatewayInfo(undefined, { includeToken: false }),
              settings: maskSensitiveConfig(latestCfg),
              checks,
              doctorSummary,
              bridgeLog: {
                path: redactBridgeLogText(rawLogTail.path),
                exists: rawLogTail.exists,
                sizeBytes: rawLogTail.sizeBytes,
                lines: rawLogTail.lines
              }
            };
            sendJson(res, 200, payload);
          })
          .catch((err) => {
            sendJson(res, 500, { ok: false, error: redactBridgeLogText(err) });
          });
        return;
      }

      if (pathname === '/api/host/config-backup' && req.method === 'GET') {
        try {
          const settings = exportPortableSettings(readConfig());
          res.writeHead(200, {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store'
          });
          res.end(
            JSON.stringify({
              ok: true,
              schemaVersion: 1,
              appVersion: readCurrentPkgVersion(),
              exportedAt: Date.now(),
              settings
            })
          );
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: redactBridgeLogText(err) }));
        }
        return;
      }

      if (pathname === '/api/host/config-restore' && req.method === 'POST') {
        let body = '';
        let aborted = false;
        req.setEncoding('utf8');
        req.on('data', (chunk) => {
          if (aborted) return;
          body += chunk;
          if (body.length > 65536) {
            aborted = true;
            res.writeHead(413, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Payload too large' }));
            req.destroy();
          }
        });
        req.on('end', async () => {
          if (aborted) return;
          try {
            const parsed = JSON.parse(body || '{}');
            const candidate =
              parsed &&
              typeof parsed === 'object' &&
              !Array.isArray(parsed) &&
              parsed.settings &&
              typeof parsed.settings === 'object' &&
              !Array.isArray(parsed.settings)
                ? parsed.settings
                : parsed;
            if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ ok: false, error: 'Invalid settings backup payload' }));
              return;
            }
            const portablePatch = {};
            const restoredKeys = [];
            for (const key of Object.keys(candidate)) {
              if (
                Object.prototype.hasOwnProperty.call(DEFAULT_CONFIG, key) &&
                !PORTABLE_EXCLUDED_KEYS.has(key)
              ) {
                portablePatch[key] = candidate[key];
                restoredKeys.push(key);
              }
            }
            if (restoredKeys.length === 0) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({ ok: false, error: 'No valid portable settings keys found in payload' })
              );
              return;
            }
            const updated = updateConfig(portablePatch);
            if ('lanGatewayEnabled' in portablePatch) {
              if (updated.lanGatewayEnabled) {
                await startGatewayServer();
              } else {
                stopGatewayServer();
              }
            }
            latestRevision = computePayloadRevision();
            appendBridgeLog('INFO', `Restored portable settings (${restoredKeys.length} keys)`);
            res.writeHead(200, {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store'
            });
            res.end(
              JSON.stringify({
                ok: true,
                restoredKeys,
                revision: latestRevision,
                settings: maskSensitiveConfig(updated)
              })
            );
          } catch (err) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: redactBridgeLogText(err) }));
          }
        });
        return;
      }

      if (pathname === '/api/host/config-reset' && req.method === 'POST') {
        let body = '';
        req.setEncoding('utf8');
        req.on('data', (chunk) => {
          if (body.length < 16384) body += chunk;
        });
        req.on('end', () => {
          try {
            if (body) JSON.parse(body);
            const resetCfg = resetConfigToDefaults();
            stopGatewayServer();
            stopContextThresholdProxy('config-reset').catch(() => {});
            latestRevision = computePayloadRevision();
            appendBridgeLog('INFO', 'Reset settings to defaults (gatewayToken preserved)');
            res.writeHead(200, {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store'
            });
            res.end(
              JSON.stringify({
                ok: true,
                revision: latestRevision,
                settings: maskSensitiveConfig(resetCfg)
              })
            );
          } catch (err) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: redactBridgeLogText(err) }));
          }
        });
        return;
      }

      if (pathname === '/api/telemetry/ledger' && req.method === 'GET') {
        try {
          const u = new URL(rawUrl, 'http://127.0.0.1');
          const force =
            u.searchParams.get('force') === '1' ||
            u.searchParams.get('force') === 'true' ||
            u.searchParams.get('refresh') === '1';
          const summary = getCachedUsageLedgerSummary({ force });
          res.writeHead(200, {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store'
          });
          res.end(JSON.stringify(summary));
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message || String(err) }));
        }
        return;
      }

      if (pathname === '/api/telemetry/ledger' && req.method === 'POST') {
        let body = '';
        req.setEncoding('utf8');
        req.on('data', (chunk) => {
          if (body.length < 262144) body += chunk;
        });
        req.on('end', () => {
          try {
            const input = body ? JSON.parse(body) : {};
            const summary = getCachedUsageLedgerSummary({
              liveConversation: input.liveConversation || null,
              force: Boolean(input.force)
            });
            res.writeHead(200, {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store'
            });
            res.end(JSON.stringify(summary));
          } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: err.message || String(err) }));
          }
        });
        return;
      }

      if (pathname === '/api/telemetry/inspect-attachments' && req.method === 'POST') {
        let body = '';
        req.setEncoding('utf8');
        req.on('data', (chunk) => {
          if (body.length < 65536) body += chunk;
        });
        req.on('end', () => {
          try {
            const input = body ? JSON.parse(body) : {};
            const items = inspectAttachments(Array.isArray(input.uris) ? input.uris : []);
            res.writeHead(200, {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store'
            });
            res.end(JSON.stringify({ ok: true, items }));
          } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: err.message || String(err) }));
          }
        });
        return;
      }

      if (pathname === '/api/telemetry/sqlite' && req.method === 'GET') {
        try {
          const u = new URL(rawUrl, 'http://127.0.0.1');
          const conversationId = String(
            u.searchParams.get('conversationId') || u.searchParams.get('id') || ''
          ).trim();
          if (!conversationId) {
            sendJson(res, 400, {
              ok: false,
              supported: isNodeSqliteSupported(),
              error: 'conversationId is required'
            });
            return;
          }
          const rawLimit = Number(u.searchParams.get('limit'));
          const limit =
            Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(256, Math.round(rawLimit)) : 64;
          const bypassCache =
            u.searchParams.get('bypassCache') === '1' ||
            u.searchParams.get('bypassCache') === 'true' ||
            u.searchParams.get('force') === '1';
          const result = readConversationDbTelemetry(conversationId, { limit, bypassCache });
          sendJson(res, 200, result);
        } catch (err) {
          sendJson(res, 500, { ok: false, error: redactBridgeLogText(err) });
        }
        return;
      }

      if (pathname === '/api/telemetry/tools' && req.method === 'GET') {
        try {
          const u = new URL(rawUrl, 'http://127.0.0.1');
          const rawDays = Number(u.searchParams.get('days'));
          const days =
            Number.isFinite(rawDays) && rawDays > 0 ? Math.min(365, Math.round(rawDays)) : 14;
          const filterDate = String(u.searchParams.get('date') || '').trim();
          const forceRefresh =
            u.searchParams.get('force') === '1' || u.searchParams.get('force') === 'true';
          const tools = scanToolMcpAnalytics({
            days,
            ...(filterDate ? { date: filterDate } : {}),
            forceRefresh
          });
          const compaction = getCompactionObservations({ forceRefresh });
          sendJson(res, 200, { ok: true, tools, compaction });
        } catch (err) {
          sendJson(res, 500, { ok: false, error: redactBridgeLogText(err) });
        }
        return;
      }

      if (pathname === '/api/ledger/sankey' && req.method === 'GET') {
        try {
          const u = new URL(rawUrl, 'http://127.0.0.1');
          const dateParam = String(u.searchParams.get('date') || '').trim();
          const fromParam = String(u.searchParams.get('from') || '').trim();
          const toParam = String(u.searchParams.get('to') || '').trim();
          const daysParam = Number(u.searchParams.get('days'));
          const forceSync =
            u.searchParams.get('sync') === '1' || u.searchParams.get('sync') === 'true';
          let ledgerObj = readLedgerFromDisk();
          if (
            forceSync ||
            !ledgerObj ||
            !ledgerObj.conversations ||
            Object.keys(ledgerObj.conversations).length === 0
          ) {
            try {
              getCachedUsageLedgerSummary({ force: forceSync });
              ledgerObj = readLedgerFromDisk();
            } catch {}
          }
          let filterSpec = dateParam;
          if (!filterSpec && (fromParam || toParam)) {
            filterSpec = { ...(fromParam ? { from: fromParam } : {}), ...(toParam ? { to: toParam } : {}) };
          } else if (!filterSpec && Number.isFinite(daysParam) && daysParam > 0) {
            filterSpec = { days: Math.min(365, Math.round(daysParam)) };
          }
          const sankey = getLedgerSankeyBreakdown(ledgerObj, filterSpec);
          sendJson(res, 200, sankey);
        } catch (err) {
          sendJson(res, 500, { ok: false, error: redactBridgeLogText(err) });
        }
        return;
      }

      if (pathname === '/api/context/inspect' && req.method === 'GET') {
        try {
          const u = new URL(rawUrl, 'http://127.0.0.1');
          const workspace = String(
            u.searchParams.get('workspace') || u.searchParams.get('root') || ''
          ).trim();
          const result = inspectActiveContext(workspace);
          sendJson(res, 200, result);
        } catch (err) {
          sendJson(res, 500, { ok: false, error: redactBridgeLogText(err) });
        }
        return;
      }

      if (pathname === '/api/context/read' && req.method === 'GET') {
        try {
          const u = new URL(rawUrl, 'http://127.0.0.1');
          const itemId = String(
            u.searchParams.get('itemId') || u.searchParams.get('id') || ''
          ).trim();
          if (!itemId) {
            sendJson(res, 400, { ok: false, code: 'INVALID_ID', error: 'itemId is required' });
            return;
          }
          const result = readContextItemById(itemId);
          const statusCode = result.ok
            ? 200
            : result.code === 'NOT_FOUND'
              ? 404
              : result.code === 'ACCESS_DENIED'
                ? 403
                : 400;
          sendJson(res, statusCode, result);
        } catch (err) {
          sendJson(res, 500, { ok: false, error: redactBridgeLogText(err) });
        }
        return;
      }

      if (pathname === '/api/hooks/status' && req.method === 'GET') {
        try {
          const status = getHostHooksStatus();
          const cfg = readConfig();
          sendJson(res, 200, {
            ok: true,
            ...status,
            configured: {
              postCompactRehydrateEnabled: Boolean(cfg.postCompactRehydrateEnabled),
              preToolSafetyHookEnabled: Boolean(cfg.preToolSafetyHookEnabled),
              preToolSafetyHookMode: cfg.preToolSafetyHookMode || 'smart'
            },
            status
          });
        } catch (err) {
          sendJson(res, 500, { ok: false, error: redactBridgeLogText(err) });
        }
        return;
      }

      if (pathname === '/api/hooks/sync' && req.method === 'POST') {
        readJsonBody(req, res, 32 * 1024).then(({ aborted, input }) => {
          if (aborted) return;
          try {
            const latestCfg = readConfig();
            const postCompactRehydrateEnabled =
              typeof input.postCompactRehydrateEnabled === 'boolean'
                ? input.postCompactRehydrateEnabled
                : Boolean(latestCfg.postCompactRehydrateEnabled);
            const preToolSafetyHookEnabled =
              typeof input.preToolSafetyHookEnabled === 'boolean'
                ? input.preToolSafetyHookEnabled
                : Boolean(latestCfg.preToolSafetyHookEnabled);
            const preToolSafetyHookMode =
              typeof input.preToolSafetyHookMode === 'string' && input.preToolSafetyHookMode.trim()
                ? input.preToolSafetyHookMode.trim()
                : latestCfg.preToolSafetyHookMode || 'smart';

            if (
              'postCompactRehydrateEnabled' in input ||
              'preToolSafetyHookEnabled' in input ||
              'preToolSafetyHookMode' in input
            ) {
              updateConfig({
                postCompactRehydrateEnabled,
                preToolSafetyHookEnabled,
                preToolSafetyHookMode
              });
            }

            const syncRes = syncHostHooks({
              postCompactRehydrateEnabled,
              preToolSafetyHookEnabled,
              preToolSafetyHookMode,
              nodeExecPath: process.execPath,
              forceRecover: Boolean(input.forceRecover)
            });
            sendJson(res, syncRes && syncRes.ok ? 200 : 400, syncRes);
          } catch (err) {
            sendJson(res, 500, { ok: false, error: redactBridgeLogText(err) });
          }
        });
        return;
      }

      if (pathname === '/api/webhook/test' && req.method === 'POST') {
        readJsonBody(req, res, 64 * 1024).then(async ({ aborted, input }) => {
          if (aborted) return;
          try {
            const savedCfg = readConfig();
            const rawSecret = typeof input.webhookSecret === 'string' ? input.webhookSecret.trim() : '';
            const effectiveSecret =
              !rawSecret || isMaskedSecretPlaceholder(rawSecret)
                ? savedCfg.webhookSecret
                : rawSecret;
            const previewCfg = {
              ...savedCfg,
              ...(input.webhookType !== undefined ? { webhookType: input.webhookType } : {}),
              ...(input.webhookUrl !== undefined ? { webhookUrl: String(input.webhookUrl || '').trim() } : {}),
              ...(input.webhookIncludeGatewayLink !== undefined
                ? { webhookIncludeGatewayLink: Boolean(input.webhookIncludeGatewayLink) }
                : {}),
              webhookSecret: effectiveSecret
            };
            const gatewayUrl = resolveGatewayBaseUrlForWebhook(previewCfg);
            const result = await sendTestWebhook(previewCfg, {
              gatewayUrl,
              conversationId: String(input.conversationId || '').trim(),
              projectName: String(input.projectName || '').trim(),
              ...(input.barkMethod || input.method ? { method: input.barkMethod || input.method } : {})
            });
            const safeResult = {
              ...result,
              ...(result?.error ? { error: redactBridgeLogText(result.error, [effectiveSecret]) } : {})
            };
            const statusCode = safeResult.ok ? 200 : safeResult.statusCode ? 502 : 400;
            sendJson(res, statusCode, safeResult);
          } catch (err) {
            sendJson(res, 500, { ok: false, error: redactBridgeLogText(err) });
          }
        });
        return;
      }

      if (pathname === '/api/webhook/notify' && req.method === 'POST') {
        readJsonBody(req, res, 128 * 1024).then(async ({ aborted, input }) => {
          if (aborted) return;
          try {
            const savedCfg = readConfig();
            const eventObj =
              input.event && typeof input.event === 'object' && !Array.isArray(input.event)
                ? { ...input.event }
                : { ...input };
            const gatewayUrl = resolveGatewayBaseUrlForWebhook(savedCfg);
            if (gatewayUrl && !eventObj.gatewayUrl) {
              eventObj.gatewayUrl = gatewayUrl;
            }
            const result = await sendWebhookNotification(savedCfg, eventObj, { gatewayUrl });
            const safeResult = {
              ...result,
              ...(result?.error ? { error: redactBridgeLogText(result.error, [savedCfg.webhookSecret]) } : {})
            };
            const statusCode = safeResult.ok ? 200 : safeResult.statusCode ? 502 : 400;
            sendJson(res, statusCode, safeResult);
          } catch (err) {
            sendJson(res, 500, { ok: false, error: redactBridgeLogText(err) });
          }
        });
        return;
      }

      if (pathname === '/api/context-proxy/status' && req.method === 'GET') {
        try {
          const status = getContextThresholdProxyStatus();
          const cfg = readConfig();
          sendJson(res, 200, {
            ok: true,
            ...status,
            configuredEnabled: Boolean(cfg.contextThresholdProxyEnabled),
            configuredMaxTokens: Number(cfg.contextThresholdMaxTokens) || status.maxTokens,
            lastCircuitBreak: lastContextProxyCircuitBreak,
            status
          });
        } catch (err) {
          sendJson(res, 500, { ok: false, error: redactBridgeLogText(err) });
        }
        return;
      }

      if (pathname === '/api/context-proxy/toggle' && req.method === 'POST') {
        readJsonBody(req, res, 32 * 1024).then(async ({ aborted, input }) => {
          if (aborted) return;
          try {
            const curCfg = readConfig();
            const curStatus = getContextThresholdProxyStatus();
            const nextMaxTokens =
              input.maxTokens !== undefined
                ? clampContextThresholdTokens(input.maxTokens, curCfg.contextThresholdMaxTokens)
                : curCfg.contextThresholdMaxTokens;

            let wantEnabled;
            if (typeof input.enabled === 'boolean') {
              wantEnabled = input.enabled;
            } else if (String(input.action || '').toLowerCase() === 'start') {
              wantEnabled = true;
            } else if (String(input.action || '').toLowerCase() === 'stop') {
              wantEnabled = false;
            } else {
              wantEnabled = !curStatus.running;
            }

            if (wantEnabled) {
              const startRes = await startContextThresholdProxy({
                maxTokens: nextMaxTokens,
                ...(input.checkpointThresholdTokens !== undefined
                  ? { checkpointThresholdTokens: input.checkpointThresholdTokens }
                  : {}),
                ...(input.upstreamUrl ? { upstreamUrl: String(input.upstreamUrl).trim() } : {}),
                ...(input.port !== undefined ? { port: Number(input.port) || 0 } : {}),
                proxyUrl: curCfg.proxyUrl || '',
                onCircuitBreak: handleContextProxyCircuitBreak
              });
              if (startRes && startRes.ok) {
                lastContextProxyCircuitBreak = null;
                updateConfig({
                  contextThresholdProxyEnabled: true,
                  contextThresholdMaxTokens: startRes.status?.maxTokens || nextMaxTokens
                });
                sendJson(res, 200, {
                  ...startRes,
                  lastCircuitBreak: lastContextProxyCircuitBreak
                });
                return;
              }
              updateConfig({
                contextThresholdProxyEnabled: false,
                ...(input.maxTokens !== undefined ? { contextThresholdMaxTokens: nextMaxTokens } : {})
              });
              sendJson(res, 502, {
                ok: false,
                error: redactBridgeLogText(startRes?.error || 'Failed to start context threshold proxy'),
                status: startRes?.status || getContextThresholdProxyStatus(),
                lastCircuitBreak: lastContextProxyCircuitBreak
              });
              return;
            }

            const stopRes = await stopContextThresholdProxy('user-toggle');
            updateConfig({
              contextThresholdProxyEnabled: false,
              ...(input.maxTokens !== undefined ? { contextThresholdMaxTokens: nextMaxTokens } : {})
            });
            sendJson(res, 200, {
              ...stopRes,
              lastCircuitBreak: lastContextProxyCircuitBreak
            });
          } catch (err) {
            sendJson(res, 500, { ok: false, error: redactBridgeLogText(err) });
          }
        });
        return;
      }

      if (pathname === '/api/sidecar/status' && req.method === 'GET') {
        try {
          const status = getNativeSidecarStatus();
          sendJson(res, 200, { ok: true, ...status, status });
        } catch (err) {
          sendJson(res, 500, { ok: false, error: redactBridgeLogText(err) });
        }
        return;
      }

      if (pathname === '/api/sidecar/install' && req.method === 'POST') {
        readJsonBody(req, res, 32 * 1024).then(({ aborted, input }) => {
          if (aborted) return;
          try {
            const curCfg = readConfig();
            const bridgePort = Number(input.bridgePort) || Number(curCfg.bridgePort) || 47835;
            const nodeExecPath =
              typeof input.nodeExecPath === 'string' && input.nodeExecPath.trim()
                ? input.nodeExecPath.trim()
                : process.execPath;
            const result = installNativeSidecar({ bridgePort, nodeExecPath });
            sendJson(res, result && result.ok ? 200 : 400, result);
          } catch (err) {
            sendJson(res, 500, { ok: false, error: redactBridgeLogText(err) });
          }
        });
        return;
      }

      if (pathname === '/api/sidecar/uninstall' && req.method === 'POST') {
        readJsonBody(req, res, 16 * 1024).then(({ aborted }) => {
          if (aborted) return;
          try {
            const result = uninstallNativeSidecar();
            sendJson(res, result && result.ok ? 200 : 400, result);
          } catch (err) {
            sendJson(res, 500, { ok: false, error: redactBridgeLogText(err) });
          }
        });
        return;
      }

      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Unknown desktop host endpoint' }));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not Found' }));
  });

  const isRespawnMode = process.argv.includes('--respawn');
  let respawnRetries = 0;

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      if (isRespawnMode && respawnRetries < 30) {
        respawnRetries += 1;
        setTimeout(() => {
          try {
            server.listen(port, '127.0.0.1');
          } catch {}
        }, 200);
        return;
      }
      console.log(`[agy-plus] Bridge already active on 127.0.0.1:${port}, triggering hot-reload...`);
      const existingToken = readBridgeToken();
      const headers = existingToken ? { 'X-AGYPlus-Token': existingToken } : {};
      const req = http.request(
        `http://127.0.0.1:${port}/api/reload`,
        { method: 'POST', headers, timeout: 2000 },
        () => process.exit(0)
      );
      req.on('error', () => process.exit(0));
      req.end();
      return;
    }
    appendBridgeLog('ERROR', 'Bridge server error', err);
    console.error('[agy-plus] Bridge server error:', err);
  });

  const warmupTimers = [];
  const scheduleWarmup = (delayMs, fn) => {
    const t = setTimeout(() => {
      try {
        fn();
      } catch {}
    }, delayMs);
    if (typeof t.unref === 'function') t.unref();
    warmupTimers.push(t);
    return t;
  };

  server.on('close', () => {
    activeServerPort = 0;
    for (const t of warmupTimers) {
      try {
        clearTimeout(t);
      } catch {}
    }
    warmupTimers.length = 0;
    closeAllTargetRpcBindings();
    stopPostUpdateWatch('server-closed');
    stopContextThresholdProxy('server-closed').catch(() => {});
  });

  server.listen(port, '127.0.0.1', () => {
    activeServerPort = port;
    daemonBridgeToken = ephemeralToken || writeBridgeToken(candidateToken);
    appendBridgeLog('INFO', `Local bridge v${BRIDGE_PROTOCOL_VERSION} listening on 127.0.0.1:${port}`);
    if (skipBackgroundLoops) {
      return;
    }
    console.log(`[agy-plus] Local bridge v${BRIDGE_PROTOCOL_VERSION} listening on http://127.0.0.1:${port}`);
    console.log(`[agy-plus] Auto-discovering Antigravity CDP via DevToolsActivePort / fallback ${config.cdpPort}`);
    // Keep the initial 0-4s golden startup window completely free of synchronous disk/PowerShell stalls
    // so /api/health, reload, and doctor respond in milliseconds without triggering sleep/wake false positives.
    scheduleWarmup(1500, () => {
      observeHostBinaryStamp(readConfig(), { initial: true });
      observeHostPendingUpdate({ markIfPresent: false });
    });
    scheduleWarmup(4500, () => {
      syncActiveSystemAccountIntoVault({ enrichRemote: false }).catch(() => {});
    });
    scheduleWarmup(7500, () => {
      if (readConfig().autoHealShortcuts) {
        checkAndAutoHealShortcuts('startup', { force: true });
      }
    });
    scheduleWarmup(12000, () => {
      getCachedUsageLedgerSummary({ force: false });
    });
    attachHotReloadWatcher();
    attachHostPortWatcher();
    if (config.lanGatewayEnabled) {
      startGatewayServer().catch((err) => {
        console.warn('[agy-plus] Gateway start error:', err.message);
      });
    }
    syncRendererTargets(true).catch(() => {});
    setInterval(() => {
      syncRendererTargets(false).catch(() => {});
    }, 1000);
    const shortcutGuardTimer = setInterval(() => {
      try {
        if (process.platform === 'win32') {
          checkAndAutoHealShortcuts('watch');
        } else {
          observeHostBinaryStamp();
        }
        observeHostPendingUpdate({ markIfPresent: false });
      } catch {}
    }, 30000);
    if (typeof shortcutGuardTimer.unref === 'function') {
      shortcutGuardTimer.unref();
    }
    const updateCheckTimer = setInterval(() => {
      try {
        const currentCfg = readConfig();
        if (currentCfg.autoCheckUpdate !== false) {
          checkForUpdates({ force: false, allowCustomRepo: false })
            .then((info) => {
              if (
                info &&
                info.hasUpdate &&
                readConfig().autoInstallUpdate &&
                detectInstallMode() === 'portable'
              ) {
                return runSharedApplyUpdate(server).catch(() => {});
              }
              return null;
            })
            .catch(() => {});
        }
      } catch {}
    }, 6 * 60 * 60 * 1000);
    if (typeof updateCheckTimer.unref === 'function') {
      updateCheckTimer.unref();
    }
  });

  return server;
}

if (require.main === module) {
  const daemonServer = startBridgeServer();
  const handleProcessExitSignal = (sig) => {
    try {
      stopInhibitorProcess();
      stopGatewayServer();
    } catch {}
    stopContextThresholdProxy(`signal:${sig}`)
      .catch(() => {})
      .finally(() => {
        try {
          daemonServer?.closeAllConnections?.();
          daemonServer?.close?.();
        } catch {}
        setTimeout(() => process.exit(0), 60);
      });
  };
  process.once('SIGINT', () => handleProcessExitSignal('SIGINT'));
  process.once('SIGTERM', () => handleProcessExitSignal('SIGTERM'));
}

module.exports = {
  BRIDGE_PROTOCOL_VERSION,
  BRIDGE_LOG_PATH,
  redactBridgeLogText,
  appendBridgeLog,
  readBridgeLogTail,
  registerBridgeCrashGuards,
  startBridgeServer,
  syncRendererTargets,
  readHostCompatMeta,
  composeRuntimeScript,
  isAllowedLoopbackOrigin,
  isStrictDesktopHostRequest,
  isMaskedSecretPlaceholder,
  forwardCdpRpcToLoopback,
  openLocalBrowserUrl,
  resolveOrCreatePersistentBridgeToken,
  resolveOptimizerEndpointUrl,
  buildCustomOptimizerRequestSpec,
  extractCustomOptimizerResponseText,
  requestCustomPromptOptimization,
  evaluateWatchdogPageState,
  SLEEP_WAKE_CLOCK_JUMP_MS,
  SLEEP_WAKE_GRACE_MS,
  WATCHDOG_CONFIRM_FAILURES,
  WATCHDOG_BACKOFF_BASE_MS,
  WATCHDOG_BACKOFF_MAX_MS,
  WATCHDOG_MAX_HEAL_ATTEMPTS,
  POST_UPDATE_CONSECUTIVE_CDP_FAILURES,
  LEDGER_CACHE_TTL_MS,
  invalidateLedgerSummaryCache,
  getCachedUsageLedgerSummary,
  computeExponentialBackoffMs,
  detectSleepWakeJump,
  getSleepWakeState,
  resetSleepWakeState,
  POST_UPDATE_WATCH_WINDOW_MS,
  POST_UPDATE_WATCH_MAX_WINDOW_MS,
  POST_UPDATE_WATCH_INTERVAL_MS,
  POST_UPDATE_SETTLE_DELAY_MS,
  POST_UPDATE_DEAD_CDP_GRACE_MS,
  POST_UPDATE_RELAUNCH_COOLDOWN_MS,
  evaluatePostUpdateAutoRelaunch,
  getPostUpdateAutoRelaunchSummary,
  executePostUpdateAutoRelaunch,
  runPostUpdateWatchTick,
  summarizeHostShortcuts,
  checkAndAutoHealShortcuts,
  collectStartupHealthSnapshot,
  runConfigDoctorChecks
};
