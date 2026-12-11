const fs = require('fs');
const http = require('http');
const https = require('https');
const tls = require('tls');
const crypto = require('crypto');
const path = require('path');
const { CONFIG_DIR, ensureStorageDir, readConfig } = require('./config-store');
const { resolveActiveProxyUrl, resolveAntigravityBinary } = require('./process-launcher');
const {
  hashTokenFingerprint,
  parseHostTokenEnvelope,
  readDesktopSystemCredential,
  readCliCredential,
  snapshotDesktopConsent,
  listRunningAgyCliProcesses,
  terminateAgyCliProcesses,
  performHotAccountSwitch,
  writeCliCredential
} = require('./credential-store');

const VAULT_FILE = path.join(CONFIG_DIR, 'accounts.json');
const VAULT_KEY_FILE = path.join(CONFIG_DIR, '.vault-key');
const OAUTH_RECOVERY_FILE = path.join(CONFIG_DIR, '.oauth-recovery.enc');
const DEFAULT_TOS_APPEAL_URL = 'https://forms.gle/hGzM9MEUv2azZsrb9';

const CONSUMER_CRED_MASKED = [
  29, 46, 43, 60, 38, 37, 169, 192, 167, 161, 230, 240, 252, 129, 132, 245, 134, 181,
  148, 149, 215, 128, 184, 185, 58, 122, 72, 84, 42, 95, 26, 66, 126, 0, 46
];
const GCP_CRED_MASKED = [
  29, 46, 43, 60, 38, 37, 169, 178, 203, 200, 247, 215, 232, 130, 238, 148, 142, 146,
  232, 142, 178, 137, 158, 214, 91, 113, 91, 90, 105, 119, 28, 105, 78, 50, 16
];

function decodeMaskedCredential(maskedBytes, seed = 0x5a) {
  return Buffer.from(maskedBytes.map((b, i) => b ^ ((seed + i * 7) & 0xff))).toString('utf8');
}

function resolveOAuthClient(clientType = 'consumer') {
  if (clientType === 'gcp') {
    return {
      clientId:
        String(process.env.AGYPLUS_OAUTH_GCP_CLIENT_ID || '').trim() ||
        '884354919052-36trc1jjb3tguiac32ov6cod268c5blh.apps.googleusercontent.com',
      clientSecret:
        String(process.env.AGYPLUS_OAUTH_GCP_CLIENT_SECRET || '').trim() ||
        decodeMaskedCredential(GCP_CRED_MASKED)
    };
  }
  return {
    clientId:
      String(process.env.AGYPLUS_OAUTH_CLIENT_ID || '').trim() ||
      '1071006060591-tmhssin2h21lcre235vtolojh4g403ep.apps.googleusercontent.com',
    clientSecret:
      String(process.env.AGYPLUS_OAUTH_CLIENT_SECRET || '').trim() ||
      decodeMaskedCredential(CONSUMER_CRED_MASKED)
  };
}

const OAUTH_CLIENTS = {
  get consumer() {
    return resolveOAuthClient('consumer');
  },
  get gcp() {
    return resolveOAuthClient('gcp');
  }
};

const OAUTH_SCOPES = [
  'openid',
  'https://www.googleapis.com/auth/cloud-platform',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/cclog',
  'https://www.googleapis.com/auth/experimentsandconfigs',
  'https://www.googleapis.com/auth/aicode'
].join(' ');

// Quota/model endpoints are strictly scoped to Daily -> Sandbox to avoid prod quota inversion pollution.
const CLOUD_CODE_QUOTA_HOSTS = [
  'https://daily-cloudcode-pa.googleapis.com',
  'https://daily-cloudcode-pa.sandbox.googleapis.com'
];
// Control-plane assist endpoints (loadCodeAssist/onboardUser) keep an independent fallback list.
const CLOUD_CODE_ASSIST_HOSTS = [
  'https://daily-cloudcode-pa.googleapis.com',
  'https://daily-cloudcode-pa.sandbox.googleapis.com',
  'https://cloudcode-pa.googleapis.com'
];
const CLOUD_CODE_HOSTS = CLOUD_CODE_QUOTA_HOSTS;

const activeOAuthSessions = new Map();
let cachedMasterKey = null;
let cachedHostVersion = { key: '', version: '', expiresAt: 0 };
let preferredQuotaHost = '';
let preferredAssistHost = '';
let startupRecoveryChecked = false;
const STATIC_DEFAULT_HOST_VERSION_FALLBACK = '2.39.0';

function resolveCloudCodeHostsForVerb(verb) {
  const isAssistVerb = verb === 'loadCodeAssist' || verb === 'onboardUser';
  return isAssistVerb ? CLOUD_CODE_ASSIST_HOSTS : CLOUD_CODE_QUOTA_HOSTS;
}

function resolveDefaultHostVersionFallback() {
  try {
    const pkgPath = path.resolve(__dirname, '..', '..', 'package.json');
    const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const ver = String(parsed?.agyPlus?.testedHostVersion || '').trim();
    if (/^\d+\.\d+\.\d+/.test(ver)) return ver;
  } catch {}
  return STATIC_DEFAULT_HOST_VERSION_FALLBACK;
}

const DEFAULT_HOST_VERSION_FALLBACK = resolveDefaultHostVersionFallback();

function readPackageVersionFromAsarReadOnly(asarPath) {
  let fd = null;
  try {
    fd = fs.openSync(asarPath, 'r');
    const prefix = Buffer.alloc(16);
    if (fs.readSync(fd, prefix, 0, 16, 0) !== 16) return '';
    const headerPayloadSize = prefix.readUInt32LE(4);
    const jsonLen = prefix.readUInt32LE(12);
    if (jsonLen <= 0 || jsonLen > 32 * 1024 * 1024) return '';
    const jsonBuf = Buffer.alloc(jsonLen);
    if (fs.readSync(fd, jsonBuf, 0, jsonLen, 16) !== jsonLen) return '';
    const header = JSON.parse(jsonBuf.toString('utf8'));
    const pkgEntry = header?.files?.['package.json'];
    if (!pkgEntry || !(pkgEntry.size > 0 && pkgEntry.size < 256 * 1024) || pkgEntry.offset === undefined) {
      return '';
    }
    const dataStart = 8 + headerPayloadSize + Number(pkgEntry.offset);
    const pkgBuf = Buffer.alloc(Number(pkgEntry.size));
    if (fs.readSync(fd, pkgBuf, 0, pkgBuf.length, dataStart) !== pkgBuf.length) return '';
    const parsed = JSON.parse(pkgBuf.toString('utf8'));
    const ver = String(parsed?.version || '').trim();
    return /^\d+\.\d+\.\d+/.test(ver) ? ver : '';
  } catch {
    return '';
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {}
    }
  }
}

function getInstalledAntigravityVersion(explicitBinaryPath = '') {
  const cfg = readConfig();
  const binaryPath = String(
    explicitBinaryPath || resolveAntigravityBinary(cfg.executablePath) || ''
  ).trim();
  const now = Date.now();
  if (
    !explicitBinaryPath &&
    cachedHostVersion.version &&
    cachedHostVersion.key === binaryPath &&
    now < cachedHostVersion.expiresAt
  ) {
    return cachedHostVersion.version;
  }

  let detected = '';
  if (binaryPath) {
    const binDir = path.dirname(binaryPath);
    const resourceDirs = [
      path.join(binDir, 'resources'),
      path.resolve(binDir, '..', 'Resources')
    ];
    for (const resDir of resourceDirs) {
      const appPkgPath = path.join(resDir, 'app', 'package.json');
      if (fs.existsSync(appPkgPath)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(appPkgPath, 'utf8'));
          const ver = String(parsed?.version || '').trim();
          if (/^\d+\.\d+\.\d+/.test(ver)) {
            detected = ver;
            break;
          }
        } catch {}
      }
      const asarPath = path.join(resDir, 'app.asar');
      if (fs.existsSync(asarPath)) {
        const asarVer = readPackageVersionFromAsarReadOnly(asarPath);
        if (asarVer) {
          detected = asarVer;
          break;
        }
      }
    }
  }

  const finalVer = detected || DEFAULT_HOST_VERSION_FALLBACK;
  if (!explicitBinaryPath) {
    cachedHostVersion = {
      key: binaryPath,
      version: finalVer,
      expiresAt: now + 5 * 60 * 1000
    };
  }
  return finalVer;
}

function getHubUserAgent() {
  const osType =
    process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'darwin' : 'linux';
  const arch = process.arch === 'arm64' ? 'arm64' : 'amd64';
  const ver = getInstalledAntigravityVersion();
  return `antigravity/hub/${ver} (aidev_client; os_type=${osType}; arch=${arch})`;
}

function getOrCreateVaultMasterKey() {
  if (cachedMasterKey) return cachedMasterKey;
  ensureStorageDir();
  if (fs.existsSync(VAULT_KEY_FILE)) {
    try {
      const hex = fs.readFileSync(VAULT_KEY_FILE, 'utf8').trim();
      if (/^[0-9a-f]{64}$/i.test(hex)) {
        cachedMasterKey = Buffer.from(hex, 'hex');
        return cachedMasterKey;
      }
    } catch {}
  }
  const fresh = crypto.randomBytes(32);
  fs.writeFileSync(VAULT_KEY_FILE, fresh.toString('hex'), { encoding: 'utf8', mode: 0o600 });
  cachedMasterKey = fresh;
  return cachedMasterKey;
}

function encryptTokenBundle(bundleObj) {
  const key = getOrCreateVaultMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(bundleObj || {}), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptTokenBundle(cipherText) {
  const s = String(cipherText || '').trim();
  if (!s.startsWith('enc:v1:')) return null;
  const parts = s.split(':');
  if (parts.length !== 5) return null;
  try {
    const key = getOrCreateVaultMasterKey();
    const iv = Buffer.from(parts[2], 'hex');
    const tag = Buffer.from(parts[3], 'hex');
    const enc = Buffer.from(parts[4], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
    return JSON.parse(plain);
  } catch {
    return null;
  }
}

const VAULT_LOCK_CODES = new Set(['EBUSY', 'EPERM', 'EACCES']);

function sleepVaultSyncMs(ms) {
  try {
    const sab = new SharedArrayBuffer(4);
    const view = new Int32Array(sab);
    Atomics.wait(view, 0, 0, ms);
  } catch {
    const end = Date.now() + ms;
    while (Date.now() < end) {}
  }
}

function parseCorruptVaultStamp(filename) {
  const m = String(filename || '').match(/^accounts\.corrupt-(\d+)(?:-(\d+))?\.json$/i);
  if (!m) return { ts: 0, seq: 0 };
  return { ts: Number(m[1]) || 0, seq: Number(m[2]) || 0 };
}

function backupCorruptVaultSync() {
  try {
    if (!fs.existsSync(VAULT_FILE)) return '';
    const ts = Date.now();
    let backupPath = path.join(CONFIG_DIR, `accounts.corrupt-${ts}.json`);
    let seq = 1;
    while (fs.existsSync(backupPath)) {
      backupPath = path.join(CONFIG_DIR, `accounts.corrupt-${ts}-${seq}.json`);
      seq += 1;
    }
    fs.copyFileSync(VAULT_FILE, backupPath);
    try {
      fs.chmodSync(backupPath, 0o600);
    } catch {}

    const corruptFiles = fs
      .readdirSync(CONFIG_DIR, { withFileTypes: true })
      .filter((e) => e.isFile() && /^accounts\.corrupt-.*\.json$/i.test(e.name))
      .map((e) => {
        const full = path.join(CONFIG_DIR, e.name);
        let mtimeMs = 0;
        try {
          mtimeMs = fs.statSync(full).mtimeMs || 0;
        } catch {}
        return { name: e.name, full, mtimeMs, stamp: parseCorruptVaultStamp(e.name) };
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

function writeAtomicVaultFileSync(filePath, contentStr) {
  ensureStorageDir();
  const tmp = `${filePath}.tmp-${process.pid}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  fs.writeFileSync(tmp, contentStr, { encoding: 'utf8', mode: 0o600 });

  const maxRetries = 5;
  try {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        fs.renameSync(tmp, filePath);
        try {
          fs.chmodSync(filePath, 0o600);
        } catch {}
        return;
      } catch (err) {
        if (!VAULT_LOCK_CODES.has(err && err.code) || attempt === maxRetries) {
          throw err;
        }
        sleepVaultSyncMs(35 * (attempt + 1));
      }
    }
  } finally {
    try {
      if (fs.existsSync(tmp)) {
        fs.unlinkSync(tmp);
      }
    } catch {}
  }
}

function decodeJwtEmailFromToken(jwtStr) {
  const parts = String(jwtStr || '').split('.');
  if (parts.length < 2) return '';
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return typeof payload?.email === 'string' ? payload.email.trim() : '';
  } catch {
    return '';
  }
}

function readOAuthRecoveryLog() {
  ensureStorageDir();
  if (!fs.existsSync(OAUTH_RECOVERY_FILE)) {
    return { exists: false, corrupt: false, entries: [] };
  }
  let raw = '';
  const maxRetries = 5;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      raw = fs.readFileSync(OAUTH_RECOVERY_FILE, 'utf8');
      break;
    } catch (err) {
      if (!VAULT_LOCK_CODES.has(err && err.code) || attempt === maxRetries) {
        return { exists: true, corrupt: true, readError: true, entries: [] };
      }
      sleepVaultSyncMs(35 * (attempt + 1));
    }
  }
  const parsed = decryptTokenBundle(raw);
  if (!parsed || typeof parsed !== 'object' || parsed.version !== 1 || !Array.isArray(parsed.entries)) {
    return { exists: true, corrupt: true, entries: [] };
  }
  const entries = [];
  for (const item of parsed.entries) {
    if (!item || typeof item !== 'object') continue;
    const refreshToken = String(item.refreshToken || '').trim();
    const rotatedAt = Number(item.rotatedAt) || 0;
    const accountId = String(item.accountId || '').trim();
    const email = String(item.email || '').trim();
    const previousFingerprint = String(item.previousFingerprint || '').trim();
    if (!refreshToken || rotatedAt <= 0 || (!accountId && !email && !previousFingerprint)) continue;
    entries.push({
      accountId,
      email,
      refreshToken,
      accessToken: String(item.accessToken || '').trim(),
      idToken: String(item.idToken || '').trim(),
      expiryMs: Number(item.expiryMs) || 0,
      expiresIn: Number(item.expiresIn) || 0,
      clientType: item.clientType === 'gcp' ? 'gcp' : 'consumer',
      tokenFingerprint: String(item.tokenFingerprint || '').trim() || hashTokenFingerprint(refreshToken),
      previousFingerprint,
      rotatedAt
    });
  }
  return { exists: true, corrupt: false, entries };
}

function writeOAuthRecoveryLogEntries(entries) {
  const payload = {
    version: 1,
    updatedAt: Date.now(),
    entries: Array.isArray(entries) ? entries.slice(0, 64) : []
  };
  const cipherText = encryptTokenBundle(payload);
  writeAtomicVaultFileSync(OAUTH_RECOVERY_FILE, cipherText);
}

function recordOAuthRecoveryEntry({
  accountId = '',
  email = '',
  tokenBundle,
  previousFingerprint = '',
  rotatedAt = Date.now()
} = {}) {
  const refreshToken = String(tokenBundle?.refreshToken || '').trim();
  if (!refreshToken) {
    return { ok: false, reason: 'missing_refresh_token' };
  }
  const cleanId = String(accountId || '').trim();
  const cleanEmail = String(email || decodeJwtEmailFromToken(tokenBundle?.idToken) || '').trim();
  const prevFp = String(previousFingerprint || '').trim();
  const newFp = hashTokenFingerprint(refreshToken);
  const ts = Number(rotatedAt) > 0 ? Number(rotatedAt) : Date.now();
  if (!cleanId && !cleanEmail && !prevFp) {
    return { ok: false, reason: 'missing_identity' };
  }

  const existingLog = readOAuthRecoveryLog();
  if (existingLog.corrupt && existingLog.readError) {
    return { ok: false, reason: 'read_error' };
  }
  const entries = existingLog.corrupt ? [] : [...existingLog.entries];
  const emailLower = cleanEmail.toLowerCase();

  const newEntry = {
    accountId: cleanId,
    email: cleanEmail,
    refreshToken,
    accessToken: String(tokenBundle?.accessToken || '').trim(),
    idToken: String(tokenBundle?.idToken || '').trim(),
    expiryMs: Number(tokenBundle?.expiryMs) || 0,
    expiresIn: Number(tokenBundle?.expiresIn) || 0,
    clientType: tokenBundle?.clientType === 'gcp' ? 'gcp' : 'consumer',
    tokenFingerprint: newFp,
    previousFingerprint: prevFp,
    rotatedAt: ts
  };

  const matchIdx = entries.findIndex(
    (e) =>
      (cleanId && e.accountId === cleanId) ||
      (emailLower && e.email && e.email.toLowerCase() === emailLower) ||
      (prevFp && (e.tokenFingerprint === prevFp || e.previousFingerprint === prevFp))
  );
  if (matchIdx >= 0) {
    const prevEntry = entries[matchIdx];
    if (ts >= prevEntry.rotatedAt) {
      entries[matchIdx] = {
        ...prevEntry,
        ...newEntry,
        accountId: newEntry.accountId || prevEntry.accountId,
        email: newEntry.email || prevEntry.email,
        previousFingerprint: newEntry.previousFingerprint || prevEntry.tokenFingerprint || prevEntry.previousFingerprint
      };
    }
  } else {
    entries.unshift(newEntry);
  }

  entries.sort((a, b) => (b.rotatedAt || 0) - (a.rotatedAt || 0));
  writeOAuthRecoveryLogEntries(entries);
  return { ok: true, entry: newEntry };
}

function removeOAuthRecoveryEntry({ accountId = '', email = '' } = {}) {
  try {
    const log = readOAuthRecoveryLog();
    if (!log.exists || log.corrupt || log.entries.length === 0) return false;
    const cleanId = String(accountId || '').trim();
    const emailLower = String(email || '').trim().toLowerCase();
    const next = log.entries.filter(
      (e) =>
        !(
          (cleanId && e.accountId === cleanId) ||
          (emailLower && e.email && e.email.toLowerCase() === emailLower)
        )
    );
    if (next.length !== log.entries.length) {
      writeOAuthRecoveryLogEntries(next);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function replayOAuthRecoveryLogIntoVault(vault, { persist = true } = {}) {
  if (!vault || vault.readLockedError || !Array.isArray(vault.accounts)) {
    return { ok: false, corrupt: false, replayed: 0, skipped: true };
  }
  const log = readOAuthRecoveryLog();
  if (!log.exists) {
    return { ok: true, corrupt: false, replayed: 0, skipped: true };
  }
  if (log.corrupt) {
    // Fail-closed: never overwrite or mutate main accounts.json when recovery log fails GCM auth/schema check.
    return { ok: false, corrupt: true, replayed: 0, skipped: true };
  }

  const ordered = [...log.entries].sort((a, b) => (a.rotatedAt || 0) - (b.rotatedAt || 0));
  let replayed = 0;

  for (const entry of ordered) {
    const emailLower = String(entry.email || '').trim().toLowerCase();
    const entryFp = entry.tokenFingerprint || hashTokenFingerprint(entry.refreshToken);
    const acc = vault.accounts.find(
      (a) =>
        (entry.accountId && a.id === entry.accountId) ||
        (emailLower && a.email && String(a.email).trim().toLowerCase() === emailLower) ||
        (entry.previousFingerprint && a.tokenFingerprint === entry.previousFingerprint)
    );

    if (acc) {
      if (acc.tokenFingerprint === entryFp) {
        continue;
      }
      const accTokenTs = Number(acc.tokenRotatedAt || acc.updatedAt || 0);
      const isChainSuccessor = Boolean(
        entry.previousFingerprint && acc.tokenFingerprint === entry.previousFingerprint
      );
      if (entry.rotatedAt > accTokenTs || (isChainSuccessor && entry.rotatedAt >= accTokenTs)) {
        const existingBundle = decryptTokenBundle(acc.encryptedTokens) || {};
        const mergedBundle = {
          ...existingBundle,
          accessToken: entry.accessToken || existingBundle.accessToken || '',
          refreshToken: entry.refreshToken,
          idToken: entry.idToken || existingBundle.idToken || '',
          expiryMs: Number(entry.expiryMs) || Number(existingBundle.expiryMs) || 0,
          expiresIn: Number(entry.expiresIn) || Number(existingBundle.expiresIn) || 0,
          clientType: entry.clientType || existingBundle.clientType || 'consumer'
        };
        acc.encryptedTokens = encryptTokenBundle(mergedBundle);
        acc.tokenFingerprint = entryFp;
        acc.tokenRotatedAt = entry.rotatedAt;
        acc.updatedAt = Math.max(Number(acc.updatedAt) || 0, entry.rotatedAt);
        if (acc.healthStatus === 'expired') {
          acc.healthStatus = 'healthy';
          acc.statusMessage = '';
        }
        replayed += 1;
      }
    } else if (emailLower) {
      const recoveredBundle = {
        accessToken: entry.accessToken || '',
        refreshToken: entry.refreshToken,
        idToken: entry.idToken || '',
        expiryMs: Number(entry.expiryMs) || 0,
        expiresIn: Number(entry.expiresIn) || 0,
        clientType: entry.clientType || 'consumer'
      };
      vault.accounts.unshift({
        id: entry.accountId || crypto.randomBytes(8).toString('hex'),
        email: entry.email,
        name: entry.email,
        picture: '',
        label: '',
        disabled: false,
        healthStatus: 'healthy',
        appealUrl: '',
        statusMessage: '',
        authMethod: 'consumer',
        projectId: '',
        sharedProjectHash: '',
        tier: '',
        tierName: '',
        tierCheckedAt: 0,
        tokenFingerprint: entryFp,
        tokenRotatedAt: entry.rotatedAt,
        encryptedTokens: encryptTokenBundle(recoveredBundle),
        quota: null,
        consent: null,
        source: 'oauth-recovery',
        createdAt: entry.rotatedAt,
        updatedAt: entry.rotatedAt
      });
      replayed += 1;
    }
  }

  if (replayed > 0 && persist) {
    writeRawVault(vault);
  }
  return { ok: true, corrupt: false, replayed };
}

function replayOAuthRecoveryLog() {
  const vault = readRawVault({ skipRecoveryReplay: true });
  return replayOAuthRecoveryLogIntoVault(vault, { persist: true });
}

function readRawVault({ skipRecoveryReplay = false } = {}) {
  ensureStorageDir();
  let vault;
  if (!fs.existsSync(VAULT_FILE)) {
    vault = { version: 1, accounts: [] };
  } else {
    let raw = '';
    const maxRetries = 5;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        raw = fs.readFileSync(VAULT_FILE, 'utf8');
        break;
      } catch (err) {
        if (!VAULT_LOCK_CODES.has(err && err.code) || attempt === maxRetries) {
          return { version: 1, accounts: [], readLockedError: true };
        }
        sleepVaultSyncMs(35 * (attempt + 1));
      }
    }
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Vault JSON root must be an object');
      }
      vault = {
        version: 1,
        accounts: Array.isArray(parsed.accounts) ? parsed.accounts : []
      };
    } catch {
      backupCorruptVaultSync();
      vault = { version: 1, accounts: [] };
    }
  }

  if (!skipRecoveryReplay && !startupRecoveryChecked && !vault.readLockedError) {
    startupRecoveryChecked = true;
    if (fs.existsSync(OAUTH_RECOVERY_FILE)) {
      replayOAuthRecoveryLogIntoVault(vault, { persist: true });
    }
  }
  return vault;
}

function writeRawVault(vault) {
  ensureStorageDir();
  if (vault && vault.readLockedError && fs.existsSync(VAULT_FILE)) {
    return;
  }
  const payload = JSON.stringify(
    {
      version: 1,
      updatedAt: Date.now(),
      accounts: Array.isArray(vault?.accounts) ? vault.accounts : []
    },
    null,
    2
  );
  writeAtomicVaultFileSync(VAULT_FILE, payload);
}

const directKeepAliveAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 8,
  maxFreeSockets: 4,
  keepAliveMsecs: 15000
});

const MAX_IDLE_PER_KEY = 6;
const IDLE_TTL_MS = 25000;
const proxyTunnelPool = new Map();

function detachIdleProxyListeners(entry) {
  if (!entry) return;
  const { tlsSocket, rawSocket, idleListeners } = entry;
  if (!idleListeners) return;
  if (tlsSocket) {
    tlsSocket.removeListener('error', idleListeners.onTlsError);
    tlsSocket.removeListener('close', idleListeners.onTlsClose);
    tlsSocket.removeListener('end', idleListeners.onTlsEnd);
    tlsSocket.removeListener('data', idleListeners.onTlsData);
  }
  if (rawSocket) {
    rawSocket.removeListener('error', idleListeners.onRawError);
    rawSocket.removeListener('close', idleListeners.onRawClose);
  }
  entry.idleListeners = null;
}

function destroyPoolEntrySockets(entry) {
  if (!entry) return;
  if (entry.idleTimer) {
    clearTimeout(entry.idleTimer);
    entry.idleTimer = null;
  }
  const { tlsSocket, rawSocket } = entry;
  if (tlsSocket) tlsSocket.on('error', () => {});
  if (rawSocket) rawSocket.on('error', () => {});
  detachIdleProxyListeners(entry);
  try {
    if (tlsSocket && !tlsSocket.destroyed) tlsSocket.destroy();
  } catch {}
  try {
    if (rawSocket && !rawSocket.destroyed) rawSocket.destroy();
  } catch {}
}

function evictPooledProxyEntry(poolKey, entry) {
  const list = proxyTunnelPool.get(poolKey);
  if (list) {
    const idx = list.indexOf(entry);
    if (idx >= 0) list.splice(idx, 1);
    if (list.length === 0) proxyTunnelPool.delete(poolKey);
  }
  destroyPoolEntrySockets(entry);
}

function borrowPooledProxyEntry(poolKey) {
  const list = proxyTunnelPool.get(poolKey);
  if (!list || list.length === 0) return null;
  while (list.length > 0) {
    const entry = list.pop();
    if (entry.idleTimer) {
      clearTimeout(entry.idleTimer);
      entry.idleTimer = null;
    }
    detachIdleProxyListeners(entry);
    const s = entry.tlsSocket;
    const raw = entry.rawSocket;
    const healthy =
      s &&
      !s.destroyed &&
      s.readable &&
      s.writable &&
      !s.readableEnded &&
      !s.writableEnded &&
      (!raw || !raw.destroyed);
    if (!healthy) {
      destroyPoolEntrySockets(entry);
      continue;
    }
    if (list.length === 0) proxyTunnelPool.delete(poolKey);
    try {
      if (raw && typeof raw.ref === 'function') raw.ref();
      if (typeof s.ref === 'function') s.ref();
      s.setTimeout(0);
    } catch {}
    return entry;
  }
  proxyTunnelPool.delete(poolKey);
  return null;
}

function returnPooledProxySocket(poolKey, { tlsSocket, rawSocket }) {
  if (
    !tlsSocket ||
    tlsSocket.destroyed ||
    !tlsSocket.readable ||
    !tlsSocket.writable ||
    tlsSocket.readableEnded ||
    tlsSocket.writableEnded ||
    (rawSocket && rawSocket.destroyed)
  ) {
    destroyPoolEntrySockets({ tlsSocket, rawSocket });
    return;
  }

  let list = proxyTunnelPool.get(poolKey);
  if (!list) {
    list = [];
    proxyTunnelPool.set(poolKey, list);
  }
  while (list.length >= MAX_IDLE_PER_KEY) {
    const oldest = list.shift();
    destroyPoolEntrySockets(oldest);
  }

  const entry = {
    poolKey,
    tlsSocket,
    rawSocket,
    idleTimer: null,
    idleListeners: null
  };
  const evict = () => evictPooledProxyEntry(poolKey, entry);
  const idleListeners = {
    onTlsError: evict,
    onTlsClose: evict,
    onTlsEnd: evict,
    onTlsData: evict,
    onRawError: evict,
    onRawClose: evict
  };
  entry.idleListeners = idleListeners;

  tlsSocket.on('error', idleListeners.onTlsError);
  tlsSocket.on('close', idleListeners.onTlsClose);
  tlsSocket.on('end', idleListeners.onTlsEnd);
  tlsSocket.on('data', idleListeners.onTlsData);
  if (rawSocket) {
    rawSocket.on('error', idleListeners.onRawError);
    rawSocket.on('close', idleListeners.onRawClose);
  }

  try {
    tlsSocket.setTimeout(0);
    if (typeof tlsSocket.unref === 'function') tlsSocket.unref();
    if (rawSocket && typeof rawSocket.unref === 'function') rawSocket.unref();
  } catch {}

  entry.idleTimer = setTimeout(evict, IDLE_TTL_MS);
  if (typeof entry.idleTimer.unref === 'function') {
    entry.idleTimer.unref();
  }
  list.push(entry);
}

function clearProxyKeepAlivePool() {
  for (const list of proxyTunnelPool.values()) {
    for (const entry of list) {
      destroyPoolEntrySockets(entry);
    }
  }
  proxyTunnelPool.clear();
}

function getProxyPoolStats() {
  const keys = {};
  let totalIdle = 0;
  for (const [k, list] of proxyTunnelPool.entries()) {
    keys[k] = list.length;
    totalIdle += list.length;
  }
  return { totalIdle, keyCount: proxyTunnelPool.size, keys };
}

function requestHttpsDirect(targetUrl, { method = 'GET', headers = {}, body = null, timeoutMs = 15000 } = {}) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let reqRef = null;
    const finish = (err, val) => {
      if (settled) return;
      settled = true;
      clearTimeout(hardTimer);
      if (err) {
        try {
          if (reqRef) reqRef.destroy();
        } catch {}
        reject(err);
      } else {
        resolve(val);
      }
    };

    const hardTimer = setTimeout(() => {
      finish(new Error('HTTPS request timed out'));
    }, Math.max(1000, Number(timeoutMs) || 15000));

    const req = https.request(
      targetUrl,
      {
        method,
        headers,
        agent: directKeepAliveAgent,
        timeout: timeoutMs
      },
      (res) => {
        let rx = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          rx += chunk;
        });
        res.on('end', () => {
          finish(null, { statusCode: res.statusCode || 0, headers: res.headers, body: rx });
        });
        res.on('aborted', () => finish(new Error('HTTPS response aborted')));
        res.on('error', finish);
      }
    );
    reqRef = req;
    req.on('timeout', () => finish(new Error('HTTPS request timed out')));
    req.on('error', finish);
    req.on('close', () => {
      setImmediate(() => {
        if (!settled) finish(new Error('HTTPS connection closed before response completed'));
      });
    });
    if (body) req.write(body);
    req.end();
  });
}

function sendHttpsOverTunnelSocket({
  targetUrl,
  targetPort,
  method,
  headers,
  body,
  effectiveTimeoutMs,
  poolKey,
  tlsSocket,
  rawSocket,
  isSettled,
  clearHardTimer,
  detachPerRequestListeners,
  destroyTunnelRefs,
  onHeadersArrived,
  onReqCreated,
  onSuccess,
  onFailure
}) {
  if (isSettled()) return;
  const tunnelAgent = new https.Agent({ keepAlive: true, maxSockets: 1, maxFreeSockets: 1 });
  tunnelAgent.removeAllListeners('free');
  tunnelAgent.createConnection = () => tlsSocket;

  const reqHeaders = { ...headers };
  delete reqHeaders.connection;
  reqHeaders.Host = reqHeaders.Host || reqHeaders.host || targetUrl.host;
  reqHeaders.Connection = 'keep-alive';

  const req = https.request(
    {
      hostname: targetUrl.hostname,
      port: targetPort,
      path: `${targetUrl.pathname}${targetUrl.search || ''}`,
      method,
      headers: reqHeaders,
      agent: tunnelAgent,
      timeout: effectiveTimeoutMs
    },
    (httpsRes) => {
      onHeadersArrived();
      let rx = '';
      httpsRes.setEncoding('utf8');
      httpsRes.on('data', (chunk) => {
        rx += chunk;
      });
      httpsRes.on('end', () => {
        if (isSettled()) return;
        const isClose = /close/i.test(String(httpsRes.headers?.connection || ''));
        clearHardTimer();
        if (!isClose) {
          detachPerRequestListeners();
          returnPooledProxySocket(poolKey, { tlsSocket, rawSocket });
        } else {
          destroyTunnelRefs();
        }
        onSuccess({ statusCode: httpsRes.statusCode || 0, headers: httpsRes.headers, body: rx });
      });
      httpsRes.on('aborted', () => onFailure(new Error('Proxied HTTPS response aborted')));
      httpsRes.on('error', (e) => onFailure(e));
    }
  );
  onReqCreated(req);
  req.on('timeout', () => onFailure(new Error('Proxied HTTPS request timed out'), true));
  req.on('error', (e) => onFailure(e));
  req.on('close', () => {
    setImmediate(() => {
      if (!isSettled()) {
        onFailure(new Error('Proxied HTTPS request closed before response completed'));
      }
    });
  });
  if (body) req.write(body);
  req.end();
}

function requestHttpsViaHttpConnectProxy(
  rawTargetUrl,
  proxyUrlStr,
  options = {},
  _isRetry = false
) {
  const {
    method = 'GET',
    headers = {},
    body = null,
    timeoutMs = 15000,
    rejectUnauthorized = true
  } = options || {};

  return new Promise((resolve, reject) => {
    const targetUrl = rawTargetUrl instanceof URL ? rawTargetUrl : new URL(String(rawTargetUrl));
    const proxyUrl = new URL(proxyUrlStr);
    const targetPort = Number(targetUrl.port) || 443;
    const poolKey = `${proxyUrl.origin}|${targetUrl.hostname}:${targetPort}|${rejectUnauthorized ? 1 : 0}`;
    const borrowed = _isRetry ? null : borrowPooledProxyEntry(poolKey);
    const reusedSocket = Boolean(borrowed);

    let settled = false;
    let rawSocketRef = borrowed ? borrowed.rawSocket : null;
    let tlsSocketRef = borrowed ? borrowed.tlsSocket : null;
    let connectReqRef = null;
    let reqRef = null;
    let connectHandshakeDone = reusedSocket;
    let responseHeadersArrived = false;

    let onRawError = null;
    let onTlsError = null;
    let onTlsClose = null;
    let onTlsSecureConnect = null;

    const detachPerRequestListeners = () => {
      try {
        if (tlsSocketRef) tlsSocketRef.emit('agentRemove');
      } catch {}
      if (rawSocketRef && onRawError) rawSocketRef.removeListener('error', onRawError);
      if (tlsSocketRef) {
        if (onTlsError) tlsSocketRef.removeListener('error', onTlsError);
        if (onTlsClose) tlsSocketRef.removeListener('close', onTlsClose);
        if (onTlsSecureConnect) tlsSocketRef.removeListener('secureConnect', onTlsSecureConnect);
      }
    };

    const destroyTunnelRefs = () => {
      try {
        if (connectReqRef && !connectHandshakeDone) connectReqRef.destroy();
      } catch {}
      try {
        if (reqRef) reqRef.destroy();
      } catch {}
      if (tlsSocketRef) tlsSocketRef.on('error', () => {});
      if (rawSocketRef) rawSocketRef.on('error', () => {});
      detachPerRequestListeners();
      try {
        if (tlsSocketRef && !tlsSocketRef.destroyed) tlsSocketRef.destroy();
      } catch {}
      try {
        if (rawSocketRef && !rawSocketRef.destroyed) rawSocketRef.destroy();
      } catch {}
    };

    const onFailure = (err, isTimeout = false) => {
      if (settled) return;
      settled = true;
      clearTimeout(hardTimer);
      destroyTunnelRefs();
      if (reusedSocket && !_isRetry && !responseHeadersArrived && !isTimeout) {
        resolve(requestHttpsViaHttpConnectProxy(targetUrl, proxyUrlStr, options, true));
        return;
      }
      reject(err);
    };

    const effectiveTimeoutMs = Number(timeoutMs) > 0 ? Math.max(50, Number(timeoutMs)) : 15000;
    const hardTimer = setTimeout(() => {
      onFailure(new Error('Proxied HTTPS request timed out'), true);
    }, effectiveTimeoutMs);

    const startOverTunnel = (tlsSocket, rawSocket) =>
      sendHttpsOverTunnelSocket({
        targetUrl,
        targetPort,
        method,
        headers,
        body,
        effectiveTimeoutMs,
        poolKey,
        tlsSocket,
        rawSocket,
        isSettled: () => settled,
        clearHardTimer: () => {
          settled = true;
          clearTimeout(hardTimer);
        },
        detachPerRequestListeners,
        destroyTunnelRefs,
        onHeadersArrived: () => {
          responseHeadersArrived = true;
        },
        onReqCreated: (req) => {
          reqRef = req;
        },
        onSuccess: (val) => resolve(val),
        onFailure
      });

    const attachSocketListeners = (tlsSocket, rawSocket) => {
      onRawError = (e) => onFailure(e);
      onTlsError = (e) => onFailure(e);
      onTlsClose = () => {
        setImmediate(() => {
          if (!settled) onFailure(new Error('Proxied TLS connection closed before response completed'));
        });
      };
      if (rawSocket) rawSocket.on('error', onRawError);
      tlsSocket.on('error', onTlsError);
      tlsSocket.on('close', onTlsClose);
    };

    if (reusedSocket) {
      attachSocketListeners(tlsSocketRef, rawSocketRef);
      startOverTunnel(tlsSocketRef, rawSocketRef);
      return;
    }

    const proxyHeaders = { Host: `${targetUrl.hostname}:${targetPort}` };
    if (proxyUrl.username || proxyUrl.password) {
      const auth = Buffer.from(
        `${decodeURIComponent(proxyUrl.username)}:${decodeURIComponent(proxyUrl.password)}`,
        'utf8'
      ).toString('base64');
      proxyHeaders['Proxy-Authorization'] = `Basic ${auth}`;
    }

    const connectReq = http.request({
      host: proxyUrl.hostname,
      port: Number(proxyUrl.port) || 80,
      method: 'CONNECT',
      path: `${targetUrl.hostname}:${targetPort}`,
      headers: proxyHeaders,
      timeout: Math.min(effectiveTimeoutMs, 6000)
    });
    connectReqRef = connectReq;

    connectReq.on('connect', (res, rawSocket, head) => {
      connectHandshakeDone = true;
      rawSocketRef = rawSocket;
      if (settled) {
        try {
          if (rawSocket && !rawSocket.destroyed) rawSocket.destroy();
        } catch {}
        return;
      }
      if (res.statusCode !== 200) {
        onFailure(new Error(`Proxy CONNECT failed with status ${res.statusCode}`));
        return;
      }
      // Clear connectReq's socket timeout before upgrading to TLS
      rawSocket.setTimeout(0);
      if (head && head.length > 0) rawSocket.unshift(head);

      const tlsSocket = tls.connect({
        socket: rawSocket,
        servername: targetUrl.hostname,
        ALPNProtocols: ['http/1.1'],
        rejectUnauthorized
      });
      tlsSocketRef = tlsSocket;
      attachSocketListeners(tlsSocket, rawSocket);
      onTlsSecureConnect = () => startOverTunnel(tlsSocket, rawSocket);
      tlsSocket.once('secureConnect', onTlsSecureConnect);
    });

    connectReq.on('timeout', () => {
      if (!connectHandshakeDone) {
        connectReq.destroy(new Error('Proxy CONNECT timeout'));
        onFailure(new Error('Proxy CONNECT timeout'), true);
      }
    });
    connectReq.on('error', (e) => onFailure(e));
    connectReq.on('close', () => {
      if (!connectHandshakeDone && !settled) {
        onFailure(new Error('Proxy CONNECT socket closed before tunnel established'));
      }
    });
    connectReq.end();
  });
}

async function requestHttps(rawUrl, options = {}) {
  const targetUrl = rawUrl instanceof URL ? rawUrl : new URL(String(rawUrl));
  const cfg = readConfig();
  const activeProxy = resolveActiveProxyUrl(cfg.proxyUrl);

  if (activeProxy && /^http:/i.test(activeProxy)) {
    let lastProxyErr = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        return await requestHttpsViaHttpConnectProxy(targetUrl, activeProxy, options);
      } catch (err) {
        lastProxyErr = err;
        // If local proxy port itself is closed (ECONNREFUSED), break immediately to direct fallback
        if (err && (err.code === 'ECONNREFUSED' || /ECONNREFUSED/i.test(String(err.message)))) {
          break;
        }
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 250));
        }
      }
    }
    try {
      return await requestHttpsDirect(targetUrl, {
        ...options,
        timeoutMs: Math.min(Number(options.timeoutMs) || 15000, 6500)
      });
    } catch {
      throw lastProxyErr || new Error('HTTPS request failed');
    }
  }
  return requestHttpsDirect(targetUrl, options);
}

async function exchangeOrRefreshGoogleToken(formParams) {
  const bodyStr = new URLSearchParams(formParams).toString();
  const res = await requestHttps('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Content-Length': Buffer.byteLength(bodyStr, 'utf8')
    },
    body: bodyStr,
    timeoutMs: 15000
  });

  let parsed = {};
  try {
    parsed = JSON.parse(res.body || '{}');
  } catch {}

  if (res.statusCode < 200 || res.statusCode >= 300 || !parsed.access_token) {
    const errCode = parsed.error || `HTTP_${res.statusCode}`;
    const errDesc = parsed.error_description || res.body?.slice(0, 160) || 'Token exchange failed';
    const err = new Error(`${errCode}: ${errDesc}`);
    err.oauthError = errCode;
    err.statusCode = res.statusCode;
    throw err;
  }

  const expiresIn = Number(parsed.expires_in) || 3599;
  return {
    accessToken: String(parsed.access_token),
    refreshToken: parsed.refresh_token ? String(parsed.refresh_token) : '',
    idToken: parsed.id_token ? String(parsed.id_token) : '',
    expiresIn,
    expiryMs: Date.now() + expiresIn * 1000
  };
}

async function refreshAccountAccessToken(tokenBundle, recoveryContext = {}) {
  const refreshToken = String(tokenBundle?.refreshToken || '').trim();
  if (!refreshToken) {
    throw new Error('Missing refresh_token for account');
  }

  const primaryType = tokenBundle.clientType === 'gcp' ? 'gcp' : 'consumer';
  const secondaryType = primaryType === 'consumer' ? 'gcp' : 'consumer';

  for (const clientType of [primaryType, secondaryType]) {
    const client = OAUTH_CLIENTS[clientType];
    try {
      const refreshed = await exchangeOrRefreshGoogleToken({
        client_id: client.clientId,
        client_secret: client.clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token'
      });
      const rotated = Boolean(refreshed.refreshToken && refreshed.refreshToken !== refreshToken);
      const rotatedAt = rotated ? Date.now() : Number(tokenBundle.rotatedAt) || 0;
      const nextBundle = {
        ...tokenBundle,
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken || refreshToken,
        idToken: refreshed.idToken || tokenBundle.idToken || '',
        expiresIn: refreshed.expiresIn,
        expiryMs: refreshed.expiryMs,
        clientType,
        ...(rotated ? { rotatedAt } : {})
      };
      if (rotated) {
        try {
          recordOAuthRecoveryEntry({
            accountId: recoveryContext.accountId || '',
            email: recoveryContext.email || decodeJwtEmailFromToken(nextBundle.idToken) || '',
            tokenBundle: nextBundle,
            previousFingerprint: hashTokenFingerprint(refreshToken),
            rotatedAt
          });
        } catch {}
      }
      return nextBundle;
    } catch (err) {
      if (clientType === primaryType && /unauthorized_client|invalid_client/i.test(String(err.oauthError))) {
        continue;
      }
      throw err;
    }
  }
  throw new Error('Failed to refresh OAuth token');
}

async function fetchGoogleUserProfile(accessToken) {
  const res = await requestHttps('https://www.googleapis.com/oauth2/v2/userinfo', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    timeoutMs: 12000
  });
  if (res.statusCode < 200 || res.statusCode >= 300) {
    throw new Error(`Google userinfo failed (HTTP ${res.statusCode})`);
  }
  const info = JSON.parse(res.body || '{}');
  const email = String(info.email || '').trim();
  const fullName =
    String(info.name || '').trim() ||
    [info.given_name, info.family_name].filter(Boolean).join(' ').trim() ||
    email;
  return {
    email,
    name: fullName,
    picture: typeof info.picture === 'string' ? info.picture.trim() : ''
  };
}

function normalizeTierLabel(loadResp) {
  const paid = loadResp?.paidTier;
  const current = loadResp?.currentTier;
  const ineligible = Array.isArray(loadResp?.ineligibleTiers) && loadResp.ineligibleTiers.length > 0;
  const defaultAllowed = Array.isArray(loadResp?.allowedTiers)
    ? loadResp.allowedTiers.find((t) => t && (t.isDefault || t.is_default))
    : null;

  const candidates = [paid, !ineligible ? current : null, defaultAllowed].filter(Boolean);
  for (const item of candidates) {
    const raw = `${item.id || ''} ${item.name || ''} ${item.slug || ''}`.toLowerCase();
    if (raw.includes('ultra')) {
      return { tier: 'ULTRA', tierName: item.name || 'Google AI Ultra' };
    }
    if (
      raw.includes('gcp_ge_paygo_tier') ||
      raw.includes('paygo') ||
      raw.includes('pay-as-you-go') ||
      raw.includes('pay_as_you_go')
    ) {
      return { tier: 'PAYGO', tierName: item.name || 'Pay-as-you-go' };
    }
    if (raw.includes('enterprise') || raw.includes('business')) {
      return { tier: 'ENTERPRISE', tierName: item.name || 'Enterprise' };
    }
    if (raw.includes('pro')) {
      return { tier: 'PRO', tierName: item.name || 'Google AI Pro' };
    }
    if (raw.includes('g1-plus-tier') || /(?:^|[\s_-])plus(?:$|[\s_-])/.test(raw)) {
      return { tier: 'PLUS', tierName: item.name || 'Google AI Plus' };
    }
  }
  return {
    tier: 'FREE',
    tierName: current?.name || defaultAllowed?.name || 'Free'
  };
}

function normalizeThinkingLevelValue(raw) {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return '';
    if (raw === 100) return 'xhigh';
    if (raw === 0) return 'none';
    return String(raw);
  }
  if (typeof raw === 'string') {
    const clean = raw.trim().toLowerCase();
    if (!clean) return '';
    if (clean === '100' || clean === 'xhigh' || clean === 'thinking_level_xhigh') return 'xhigh';
    if (clean.startsWith('thinking_level_')) return clean.slice('thinking_level_'.length);
    return clean;
  }
  if (typeof raw === 'object') {
    if (raw.level !== undefined) return normalizeThinkingLevelValue(raw.level);
    if (raw.value !== undefined) return normalizeThinkingLevelValue(raw.value);
    if (raw.name !== undefined) return normalizeThinkingLevelValue(raw.name);
  }
  return '';
}

function sanitizeHttpsAppealUrl(rawUrl) {
  const cleaned = String(rawUrl || '')
    .replace(/\\u0026/g, '&')
    .trim();
  if (!cleaned || /[\r\n\0]/.test(cleaned)) return '';
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:') return '';
    return parsed.href;
  } catch {
    return '';
  }
}

function isLikelyAppealOrValidationUrl(rawUrl) {
  const safeUrl = sanitizeHttpsAppealUrl(rawUrl);
  if (!safeUrl) return false;
  try {
    const parsed = new URL(safeUrl);
    const host = parsed.hostname.toLowerCase();
    const pathAndQuery = `${parsed.pathname}${parsed.search}`.toLowerCase();
    if (
      (host === 'cloud.google.com' || host === 'developers.google.com') &&
      (/\/docs\//.test(pathAndQuery) || /request-license/.test(pathAndQuery))
    ) {
      return false;
    }
    if (
      host === 'forms.gle' ||
      host === 'accounts.google.com' ||
      host === 'myaccount.google.com' ||
      (host === 'support.google.com' &&
        /\/(legal|accounts|troubleshooter|contact)\b/.test(pathAndQuery))
    ) {
      return true;
    }
    return /(?:troubleshooter|appeal|verify|verification|validation|reauth|challenge|unlock|restore)/.test(
      pathAndQuery
    );
  } catch {
    return false;
  }
}

function extractForbiddenUrlInfo(errJson) {
  const errObj = errJson?.error || errJson || {};
  const details = Array.isArray(errObj?.details) ? errObj.details : [];
  const explicitAppeal = [];
  const explicitValidation = [];
  const genericLinks = [];

  for (const d of details) {
    if (d?.metadata) {
      explicitAppeal.push(d.metadata.appeal_url, d.metadata.appealUrl);
      explicitValidation.push(d.metadata.validation_url, d.metadata.validationUrl);
      if (d.metadata.help_url) genericLinks.push(d.metadata.help_url);
    }
    if (Array.isArray(d?.links)) {
      for (const link of d.links) {
        if (link?.url) genericLinks.push(link.url);
      }
    }
    explicitAppeal.push(d?.appeal_url, d?.appealUrl);
    explicitValidation.push(d?.validation_url, d?.validationUrl);
  }

  explicitAppeal.push(errObj?.appealUrl, errObj?.appeal_url);
  explicitValidation.push(errObj?.validationUrl, errObj?.validation_url);
  if (typeof errObj?.message === 'string') {
    const inlineMatch = errObj.message.match(/https:\/\/[^\s"'<>)+]+/i);
    if (inlineMatch) genericLinks.push(inlineMatch[0].replace(/[.,;]+$/, ''));
  }

  let appealUrl = '';
  for (const candidate of explicitAppeal) {
    const safeUrl = sanitizeHttpsAppealUrl(candidate);
    if (safeUrl) {
      appealUrl = safeUrl;
      break;
    }
  }

  let validationUrl = '';
  for (const candidate of explicitValidation) {
    const safeUrl = sanitizeHttpsAppealUrl(candidate);
    if (safeUrl) {
      validationUrl = safeUrl;
      break;
    }
  }

  if (!appealUrl && !validationUrl) {
    for (const candidate of genericLinks) {
      const safeUrl = sanitizeHttpsAppealUrl(candidate);
      if (safeUrl && isLikelyAppealOrValidationUrl(safeUrl)) {
        if (/(?:verify|verification|validation|challenge|reauth)/i.test(safeUrl)) {
          validationUrl = safeUrl;
        } else {
          appealUrl = safeUrl;
        }
        break;
      }
    }
  }

  return { appealUrl, validationUrl };
}

function extractValidationAppealUrl(errJson) {
  const { appealUrl, validationUrl } = extractForbiddenUrlInfo(errJson);
  return appealUrl || validationUrl || '';
}

function classifyUpstreamForbiddenError(errJson, statusCode = 403) {
  const errObj = errJson?.error || errJson || {};
  const rawMessage = String(errObj?.message || 'HTTP 403 Permission Denied').trim();
  const details = Array.isArray(errObj?.details) ? errObj.details : [];
  const urlInfo = extractForbiddenUrlInfo(errJson);

  const reasonTokens = [
    errObj?.reason,
    errObj?.status,
    ...details.map((d) => d?.reason),
    ...details.map((d) => d?.metadata?.reason),
    ...details.map((d) => d?.metadata?.violation_type)
  ]
    .filter(Boolean)
    .map((s) => String(s).trim());

  const combinedText = `${reasonTokens.join(' ')} ${rawMessage}`;
  const isUnsupportedLocation =
    /\bUNSUPPORTED_LOCATION\b|\bLOCATION_NOT_SUPPORTED\b|\bREGION_NOT_SUPPORTED\b|\bGEO_RESTRICTED\b|not\s+available\s+in\s+your\s+(?:country|region|location)|unsupported\s+(?:country|region|location)/i.test(
      combinedText
    );
  const isSecurityPolicyViolated =
    /\bSECURITY_POLICY_VIOLATED\b|\bVPC_SC\b|\bACCESS_CONTEXT_MANAGER\b|security\s+policy\s+violated|blocked\s+by\s+(?:your\s+)?organization(?:'s)?\s+security\s+policy/i.test(
      combinedText
    );
  const isSubscriptionOrLicenseError =
    /\bSUBSCRIPTION_REQUIRED\b|\bLICENSE_REQUIRED\b|\bNO_VALID_LICENSE\b|valid\s+license\s+of\s+this\s+product|#3501/i.test(
      combinedText
    );

  if (statusCode === 403 && isUnsupportedLocation) {
    const statusMessage = !rawMessage.toUpperCase().includes('UNSUPPORTED_LOCATION')
      ? `UNSUPPORTED_LOCATION: ${rawMessage}`
      : rawMessage;
    return {
      isTosDisabled: false,
      healthStatus: 'location_ineligible',
      reason: 'UNSUPPORTED_LOCATION',
      appealUrl: '',
      statusMessage
    };
  }

  if (statusCode === 403 && isSecurityPolicyViolated) {
    const statusMessage = !rawMessage.toUpperCase().includes('SECURITY_POLICY_VIOLATED')
      ? `SECURITY_POLICY_VIOLATED: ${rawMessage}`
      : rawMessage;
    return {
      isTosDisabled: false,
      healthStatus: 'security_policy_violated',
      reason: 'SECURITY_POLICY_VIOLATED',
      appealUrl: '',
      statusMessage
    };
  }

  let matchedCode = '';
  if (/TOS_VIOLATION|TERMS_OF_SERVICE|violat(?:ed|ion).*terms/i.test(combinedText)) {
    matchedCode = 'TOS_VIOLATION';
  } else if (/ORG_RESTRICTION_VIOLATION|ORG_RESTRICTION/i.test(combinedText)) {
    matchedCode = 'ORG_RESTRICTION_VIOLATION';
  } else if (/SERVICE_DISABLED|ACCOUNT_DISABLED|USER_DISABLED|SUSPENDED/i.test(combinedText)) {
    matchedCode = 'SERVICE_DISABLED';
  }

  const isTosDisabled =
    statusCode === 403 && !isSubscriptionOrLicenseError && Boolean(matchedCode || urlInfo.appealUrl);
  const isValidationBlocked =
    statusCode === 403 &&
    !isTosDisabled &&
    !isSubscriptionOrLicenseError &&
    (/\bVALIDATION_REQUIRED\b|\bACCOUNT_VERIFICATION_REQUIRED\b/i.test(combinedText) ||
      Boolean(urlInfo.validationUrl));

  const healthStatus = isTosDisabled
    ? 'tos_disabled'
    : isValidationBlocked
    ? 'validation_blocked'
    : 'forbidden';
  const reason =
    matchedCode ||
    (isSubscriptionOrLicenseError
      ? 'SUBSCRIPTION_REQUIRED'
      : isValidationBlocked
      ? 'VALIDATION_REQUIRED'
      : urlInfo.appealUrl
      ? 'APPEAL_REQUIRED'
      : 'PERMISSION_DENIED');
  const appealUrl = isTosDisabled
    ? urlInfo.appealUrl || urlInfo.validationUrl || DEFAULT_TOS_APPEAL_URL
    : isValidationBlocked
    ? urlInfo.validationUrl || urlInfo.appealUrl
    : '';
  const statusMessage =
    matchedCode && !rawMessage.toUpperCase().includes(matchedCode)
      ? `${matchedCode}: ${rawMessage}`
      : rawMessage;

  return {
    isTosDisabled,
    healthStatus,
    reason,
    appealUrl,
    statusMessage
  };
}

function parseCloudResetMs(resetVal) {
  if (!resetVal) return 0;
  if (typeof resetVal === 'string') {
    const parsed = Date.parse(resetVal);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof resetVal === 'object' && resetVal.seconds !== undefined) {
    const sec = Number(resetVal.seconds);
    return Number.isFinite(sec) && sec > 0 ? sec * 1000 : 0;
  }
  return 0;
}

function mergePoolBucketCandidate(existing, incoming) {
  if (!existing) return incoming;
  if (!incoming) return existing;

  // If primary (non-Argon) Gemini bucket and retired Argon bucket disagree on disabled state, primary wins.
  if (existing._fromArgon !== incoming._fromArgon && existing.disabled !== incoming.disabled) {
    return existing._fromArgon ? incoming : existing;
  }

  const nextDisabled =
    existing.disabled === incoming.disabled
      ? existing.disabled
      : existing.disabled && incoming.disabled;
  const pickLowerPct =
    incoming.pct < existing.pct ||
    (incoming.pct === existing.pct && incoming.resetMs > 0 && (!existing.resetMs || incoming.resetMs < existing.resetMs));
  const chosen = pickLowerPct ? incoming : existing;
  const activeResetCandidates = [existing.resetMs, incoming.resetMs].filter((r) => Number(r) > 0);
  const resetMs = activeResetCandidates.length > 0 ? Math.min(...activeResetCandidates) : 0;

  return {
    bucketId: chosen.bucketId || existing.bucketId,
    window: existing.window,
    isFiveHour: existing.isFiveHour,
    pct: Math.min(existing.pct, incoming.pct),
    resetMs,
    hasActiveReset: Boolean(existing.hasActiveReset || incoming.hasActiveReset),
    disabled: Boolean(nextDisabled),
    _fromArgon: Boolean(existing._fromArgon && incoming._fromArgon)
  };
}

function finalizeNormalizedQuotaGroup(id, displayName, rawBuckets) {
  const buckets = rawBuckets.map((b) => ({
    bucketId: b.bucketId,
    window: b.window,
    isFiveHour: Boolean(b.isFiveHour),
    pct: b.pct,
    resetMs: Number(b.resetMs) || 0,
    hasActiveReset: Boolean(b.hasActiveReset),
    disabled: Boolean(b.disabled)
  }));

  const b5h = buckets.find((b) => b.isFiveHour) || null;
  const bWeek = buckets.find((b) => !b.isFiveHour) || null;
  const fiveHourDisabled = Boolean(b5h && b5h.disabled);

  // Display priority: active buckets first; when 5h is disabled and weekly exists, weekly leads.
  buckets.sort((a, b) => {
    if (a.disabled !== b.disabled) return a.disabled ? 1 : -1;
    if (a.isFiveHour !== b.isFiveHour) return a.isFiveHour ? -1 : 1;
    return 0;
  });

  let effectivePct = 0;
  if (fiveHourDisabled && bWeek) {
    effectivePct = bWeek.pct <= 2 ? 0 : bWeek.pct;
  } else if (fiveHourDisabled && !bWeek) {
    effectivePct = 0;
  } else if (bWeek && bWeek.pct <= 2) {
    effectivePct = 0;
  } else if (buckets.length > 0) {
    const activeBuckets = buckets.filter((b) => !b.disabled);
    const pool = activeBuckets.length > 0 ? activeBuckets : buckets;
    effectivePct = Math.min(...pool.map((b) => b.pct));
  }

  const primaryWindow =
    fiveHourDisabled && bWeek
      ? 'weekly'
      : b5h
      ? '5h'
      : bWeek
      ? 'weekly'
      : '';

  return {
    id,
    displayName: displayName || (id === 'gemini' ? 'Gemini' : 'Claude / GPT'),
    effectivePct,
    fiveHourPct: b5h ? b5h.pct : null,
    fiveHourResetMs: b5h ? b5h.resetMs : 0,
    fiveHourDisabled,
    weeklyPct: bWeek ? bWeek.pct : null,
    weeklyResetMs: bWeek ? bWeek.resetMs : 0,
    primaryWindow,
    buckets
  };
}

function normalizeCloudQuotaSummary(summaryJson, modelsJson, nowMs = Date.now()) {
  const groups = [];
  const rawGroups = Array.isArray(summaryJson?.groups) ? summaryJson.groups : [];
  const fiveHourThresholdMs = (5 * 3600 + 600) * 1000;

  if (rawGroups.length > 0) {
    const mergedById = new Map();
    const order = [];

    for (const g of rawGroups) {
      const displayName = String(g?.displayName || '').trim();
      const lower = displayName.toLowerCase();
      const isArgonGroup = lower.includes('argon');
      // Retired Argon pool is consolidated into the unified gemini pool
      const id = lower.includes('gemini') || isArgonGroup ? 'gemini' : 'third-party';

      let accGroup = mergedById.get(id);
      if (!accGroup) {
        accGroup = {
          id,
          displayName: '',
          byWindow: new Map()
        };
        mergedById.set(id, accGroup);
        order.push(id);
      }

      if (id === 'gemini') {
        if (!isArgonGroup && displayName && !accGroup.displayName) {
          accGroup.displayName = displayName;
        }
      } else if (displayName && !accGroup.displayName) {
        accGroup.displayName = displayName;
      }

      for (const b of Array.isArray(g?.buckets) ? g.buckets : []) {
        // Proto3 omits remainingFraction when exhausted (0.0); ConnectRPC wraps remaining.value
        const frac =
          typeof b?.remainingFraction === 'number'
            ? b.remainingFraction
            : b?.remaining?.case === 'remainingFraction'
            ? Number(b.remaining.value) || 0
            : 0;
        const pct = Math.max(0, Math.min(100, Math.round(frac * 10000) / 100));
        const win = String(b?.window || '').toLowerCase();
        const isFiveHour = win === '5h' || /5h|five/i.test(String(b?.bucketId || b?.displayName || ''));
        const windowKey = isFiveHour ? '5h' : 'weekly';
        const rawResetMs = parseCloudResetMs(b?.resetTime);
        // Official Antigravity Rpa(a) suppresses reset timers on unused 100% rolling windows where description === ""
        const hasActiveReset = Boolean((b?.description && String(b.description).trim()) || pct < 100);
        const resetMs = hasActiveReset && rawResetMs > nowMs ? rawResetMs : 0;
        const disabled = Boolean(b?.disabled);

        const parsedBucket = {
          bucketId: String(b?.bucketId || win || windowKey),
          window: windowKey,
          isFiveHour,
          pct,
          resetMs,
          hasActiveReset,
          disabled,
          _fromArgon: isArgonGroup
        };

        const prevBucket = accGroup.byWindow.get(windowKey) || null;
        accGroup.byWindow.set(windowKey, mergePoolBucketCandidate(prevBucket, parsedBucket));
      }
    }

    for (const id of order) {
      const accGroup = mergedById.get(id);
      const displayName =
        accGroup.displayName || (id === 'gemini' ? 'Gemini' : 'Claude / GPT');
      groups.push(
        finalizeNormalizedQuotaGroup(id, displayName, Array.from(accGroup.byWindow.values()))
      );
    }
  } else if (modelsJson && typeof modelsJson === 'object') {
    const rawModelsSource = Array.isArray(modelsJson.models)
      ? modelsJson.models
      : modelsJson.models && typeof modelsJson.models === 'object'
      ? Object.values(modelsJson.models)
      : Array.isArray(modelsJson.clientModelConfigs)
      ? modelsJson.clientModelConfigs
      : [];
    const entries = rawModelsSource.filter((m) => m && typeof m === 'object');

    // Safely normalize server model thinkingLevel fields (e.g. integer 100 or string 'xhigh') without throwing.
    for (const m of entries) {
      if (m.thinkingLevel !== undefined) normalizeThinkingLevelValue(m.thinkingLevel);
      if (m.defaultThinkingLevel !== undefined) normalizeThinkingLevelValue(m.defaultThinkingLevel);
      if (Array.isArray(m.supportedThinkingLevels)) {
        for (const lvl of m.supportedThinkingLevels) normalizeThinkingLevelValue(lvl);
      }
    }

    const getModelLabel = (m) =>
      String(m?.displayName || m?.label || m?.model || m?.modelOrAlias?.model || '').trim();
    const geminiModel =
      entries.find((m) => /gemini/i.test(getModelLabel(m)) && !/argon/i.test(getModelLabel(m)) && m?.quotaInfo) ||
      entries.find((m) => /gemini|argon/i.test(getModelLabel(m)) && m?.quotaInfo);
    const claudeModel = entries.find((m) => /claude|gpt/i.test(getModelLabel(m)) && m?.quotaInfo);
    for (const [id, m, title] of [
      ['gemini', geminiModel, 'Gemini'],
      ['third-party', claudeModel, 'Claude / GPT']
    ]) {
      if (!m || !m.quotaInfo) continue;
      const frac = typeof m.quotaInfo.remainingFraction === 'number' ? m.quotaInfo.remainingFraction : 0;
      const pct = Math.max(0, Math.min(100, Math.round(frac * 10000) / 100));
      const rawResetMs = parseCloudResetMs(m.quotaInfo.resetTime);
      const isWeeklyFallback = rawResetMs > nowMs + fiveHourThresholdMs;
      const resetMs = pct < 100 && rawResetMs > nowMs ? rawResetMs : 0;
      const disabled = Boolean(m.quotaInfo.disabled);
      groups.push(
        finalizeNormalizedQuotaGroup(id, title, [
          {
            bucketId: `${id}-${isWeeklyFallback ? 'weekly' : '5h'}`,
            window: isWeeklyFallback ? 'weekly' : '5h',
            isFiveHour: !isWeeklyFallback,
            pct,
            resetMs,
            hasActiveReset: pct < 100 && resetMs > 0,
            disabled
          }
        ])
      );
    }
  }

  const gem = groups.find((g) => g.id === 'gemini') || null;
  const third = groups.find((g) => g.id === 'third-party') || null;
  const geminiFiveHourDisabled = Boolean(gem?.fiveHourDisabled);
  const claudeFiveHourDisabled = Boolean(third?.fiveHourDisabled);
  return {
    updatedAt: nowMs,
    status: 'ok',
    statusMessage: '',
    appealUrl: '',
    gemini5hPct: gem ? gem.fiveHourPct : null,
    gemini5hResetMs: gem ? gem.fiveHourResetMs : 0,
    geminiFiveHourDisabled,
    geminiWeekPct: gem ? gem.weeklyPct : null,
    geminiWeekResetMs: gem ? gem.weeklyResetMs : 0,
    geminiEffectivePct: gem ? gem.effectivePct : null,
    claude5hPct: third ? third.fiveHourPct : null,
    claude5hResetMs: third ? third.fiveHourResetMs : 0,
    claudeFiveHourDisabled,
    claudeWeekPct: third ? third.weeklyPct : null,
    claudeWeekResetMs: third ? third.weeklyResetMs : 0,
    claudeEffectivePct: third ? third.effectivePct : null,
    fiveHourDisabled: Boolean(geminiFiveHourDisabled || claudeFiveHourDisabled),
    groups
  };
}

function applyQuotaWindowRollover(quota, nowMs = Date.now()) {
  if (!quota || typeof quota !== 'object' || quota.status !== 'ok') {
    return quota;
  }
  let rolled = false;
  let cleanedUnused = false;
  let weeklyRolled = false;
  let maxExpiredWeeklyResetMs = Number(quota.lastExpiredWeeklyResetMs) || 0;
  const next = { ...quota };

  const gemGroupOrig = Array.isArray(quota.groups) ? quota.groups.find((g) => g && g.id === 'gemini') : null;
  const cldGroupOrig = Array.isArray(quota.groups) ? quota.groups.find((g) => g && g.id === 'third-party') : null;
  const gem5hDisabled = Boolean(quota.geminiFiveHourDisabled || gemGroupOrig?.fiveHourDisabled);
  const cld5hDisabled = Boolean(quota.claudeFiveHourDisabled || cldGroupOrig?.fiveHourDisabled);

  const rollPair = (pctKey, resetKey, isWeekly = false, isDisabled = false) => {
    if (isDisabled) return;
    const p = next[pctKey];
    const r = Number(next[resetKey]) || 0;
    if (typeof p !== 'number' || Number.isNaN(p)) return;
    if (r > 0 && nowMs >= r) {
      next[pctKey] = 100;
      next[resetKey] = 0;
      rolled = true;
      if (isWeekly) {
        weeklyRolled = true;
        maxExpiredWeeklyResetMs = Math.max(maxExpiredWeeklyResetMs, r);
      }
    } else if (p >= 100 && r > 0) {
      next[resetKey] = 0;
      cleanedUnused = true;
    }
  };

  rollPair('gemini5hPct', 'gemini5hResetMs', false, gem5hDisabled);
  rollPair('geminiWeekPct', 'geminiWeekResetMs', true, false);
  rollPair('claude5hPct', 'claude5hResetMs', false, cld5hDisabled);
  rollPair('claudeWeekPct', 'claudeWeekResetMs', true, false);

  if (Array.isArray(next.groups)) {
    next.groups = next.groups.map((grp) => {
      if (!grp || typeof grp !== 'object') return grp;
      const gCopy = { ...grp };
      if (Array.isArray(gCopy.buckets)) {
        gCopy.buckets = gCopy.buckets.map((b) => {
          if (!b || typeof b !== 'object' || typeof b.pct !== 'number') return b;
          if (b.disabled) return b;
          const r = Number(b.resetMs) || 0;
          if (r > 0 && nowMs >= r) {
            rolled = true;
            if (!b.isFiveHour) {
              weeklyRolled = true;
              maxExpiredWeeklyResetMs = Math.max(maxExpiredWeeklyResetMs, r);
            }
            return { ...b, pct: 100, resetMs: 0 };
          }
          if (b.pct >= 100 && r > 0 && !b.hasActiveReset) {
            cleanedUnused = true;
            return { ...b, resetMs: 0 };
          }
          return b;
        });
      }
      if (gCopy.id === 'gemini') {
        if (typeof next.gemini5hPct === 'number') {
          gCopy.fiveHourPct = next.gemini5hPct;
          gCopy.fiveHourResetMs = next.gemini5hResetMs;
        }
        if (typeof next.geminiWeekPct === 'number') {
          gCopy.weeklyPct = next.geminiWeekPct;
          gCopy.weeklyResetMs = next.geminiWeekResetMs;
        }
      } else if (gCopy.id === 'third-party') {
        if (typeof next.claude5hPct === 'number') {
          gCopy.fiveHourPct = next.claude5hPct;
          gCopy.fiveHourResetMs = next.claude5hResetMs;
        }
        if (typeof next.claudeWeekPct === 'number') {
          gCopy.weeklyPct = next.claudeWeekPct;
          gCopy.weeklyResetMs = next.claudeWeekResetMs;
        }
      }
      return gCopy;
    });
  }

  if (rolled) {
    const computeEff = (p5, pw, p5Disabled) => {
      if (p5Disabled) {
        if (typeof pw === 'number' && !Number.isNaN(pw)) {
          return pw <= 2 ? 0 : pw;
        }
        return 0;
      }
      const vals = [p5, pw].filter((v) => typeof v === 'number' && !Number.isNaN(v));
      if (vals.length === 0) return null;
      if (typeof pw === 'number' && pw <= 2) return 0;
      return Math.min(...vals);
    };
    const gemEff = computeEff(next.gemini5hPct, next.geminiWeekPct, gem5hDisabled);
    if (gemEff !== null) next.geminiEffectivePct = gemEff;
    const cldEff = computeEff(next.claude5hPct, next.claudeWeekPct, cld5hDisabled);
    if (cldEff !== null) next.claudeEffectivePct = cldEff;
    if (Array.isArray(next.groups)) {
      next.groups = next.groups.map((grp) => {
        if (!grp || typeof grp !== 'object') return grp;
        if (grp.id === 'gemini' && gemEff !== null) return { ...grp, effectivePct: gemEff };
        if (grp.id === 'third-party' && cldEff !== null) return { ...grp, effectivePct: cldEff };
        return grp;
      });
    }
    next.expiredWindowRolledOver = true;
    if (weeklyRolled) {
      next.weeklyCatchupDue = true;
      next.lastExpiredWeeklyResetMs = maxExpiredWeeklyResetMs;
    }
  }

  return rolled || cleanedUnused ? next : quota;
}

async function callCloudCodeEndpoint(verb, accessToken, bodyObj) {
  const bodyStr = JSON.stringify(bodyObj || {});
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    'User-Agent': getHubUserAgent(),
    'Content-Length': Buffer.byteLength(bodyStr, 'utf8')
  };

  const isAssistVerb = verb === 'loadCodeAssist' || verb === 'onboardUser';
  const hostPool = resolveCloudCodeHostsForVerb(verb);
  const preferred = isAssistVerb ? preferredAssistHost : preferredQuotaHost;
  const hostsToTry =
    preferred && hostPool.includes(preferred)
      ? [preferred, ...hostPool.filter((h) => h !== preferred)]
      : hostPool;

  let lastRes = null;
  for (const host of hostsToTry) {
    try {
      const res = await requestHttps(`${host}/v1internal:${verb}`, {
        method: 'POST',
        headers,
        body: bodyStr,
        timeoutMs: 12000
      });
      lastRes = res;
      if (res.statusCode >= 200 && res.statusCode < 300) {
        if (isAssistVerb) {
          preferredAssistHost = host;
        } else {
          preferredQuotaHost = host;
        }
        return { ok: true, statusCode: res.statusCode, data: JSON.parse(res.body || '{}') };
      }
      if (res.statusCode === 403 || res.statusCode === 401) {
        let errJson = {};
        try {
          errJson = JSON.parse(res.body || '{}');
        } catch {}
        return { ok: false, statusCode: res.statusCode, errorJson: errJson };
      }
    } catch (err) {
      lastRes = { statusCode: 0, error: err };
    }
  }

  return {
    ok: false,
    statusCode: lastRes?.statusCode || 0,
    errorJson: {}
  };
}

function extractCloudCompanionProjectId(raw) {
  if (!raw) return '';
  if (typeof raw === 'string') return raw.trim();
  if (typeof raw === 'object' && raw.id) return String(raw.id).trim();
  return '';
}

async function ensureCloudCodeAccountOnboarded(loadData, accessToken, hostVer) {
  let activeLoadData = loadData || {};
  let projectId = extractCloudCompanionProjectId(activeLoadData?.cloudaicompanionProject);
  if (projectId) {
    return { projectId, loadData: activeLoadData };
  }

  const allowedTiers = Array.isArray(activeLoadData?.allowedTiers)
    ? activeLoadData.allowedTiers
    : [];
  if (allowedTiers.length === 0) {
    return { projectId: '', loadData: activeLoadData };
  }

  const defaultTier =
    allowedTiers.find((t) => t && (t.isDefault || t.is_default)) || allowedTiers[0] || null;
  const tierId = String(defaultTier?.id || 'free-tier').trim();

  try {
    const onboardRes = await callCloudCodeEndpoint('onboardUser', accessToken, {
      tierId,
      metadata: {
        ideType: 'ANTIGRAVITY',
        ide_type: 'ANTIGRAVITY',
        platform: 'PLATFORM_UNSPECIFIED',
        pluginType: 'GEMINI',
        ide_version: hostVer,
        ide_name: 'antigravity'
      }
    });
    if (onboardRes.ok && onboardRes.data) {
      projectId =
        extractCloudCompanionProjectId(onboardRes.data?.response?.cloudaicompanionProject) ||
        extractCloudCompanionProjectId(onboardRes.data?.cloudaicompanionProject);
      if (!projectId || !onboardRes.data.done) {
        await new Promise((r) => setTimeout(r, 650));
        const reloadRes = await callCloudCodeEndpoint('loadCodeAssist', accessToken, {
          metadata: {
            ideType: 'ANTIGRAVITY',
            ide_type: 'ANTIGRAVITY',
            ide_version: hostVer,
            ide_name: 'antigravity'
          }
        });
        if (reloadRes.ok && reloadRes.data) {
          activeLoadData = reloadRes.data;
          projectId =
            extractCloudCompanionProjectId(activeLoadData?.cloudaicompanionProject) || projectId;
        }
      }
    }
  } catch {}

  return { projectId, loadData: activeLoadData };
}

function buildRemoteForbiddenOutcome(projectId, tierInfo, cls, fallbackStatus, loadCodeAssistRan) {
  const qStatus = cls
    ? cls.healthStatus || (cls.isTosDisabled ? 'tos_disabled' : 'forbidden')
    : 'error';
  const appealUrl = cls ? cls.appealUrl : '';
  const statusMessage = cls ? cls.statusMessage : `HTTP ${fallbackStatus || 'ERR'}`;
  return {
    projectId,
    tier: tierInfo?.tier || '',
    tierName: tierInfo?.tierName || '',
    loadCodeAssistRan: Boolean(loadCodeAssistRan),
    healthStatus: qStatus,
    appealUrl,
    statusMessage,
    quota: {
      updatedAt: Date.now(),
      status: qStatus,
      healthStatus: qStatus,
      ...(cls?.reason ? { reason: cls.reason } : {}),
      statusMessage,
      appealUrl,
      groups: []
    }
  };
}

async function pollSingleAccountRemoteState(
  accessToken,
  knownProjectId = '',
  { knownTier = '', knownTierName = '', skipLoadCodeAssist = false } = {}
) {
  const cleanKnownProjectId = String(knownProjectId || '').trim();
  const knownTierInfo = { tier: knownTier || '', tierName: knownTierName || '' };
  let summaryRes = null;

  const isImmediateForbiddenOutcome = (cls) =>
    Boolean(
      cls &&
        (cls.isTosDisabled ||
          cls.healthStatus === 'location_ineligible' ||
          cls.healthStatus === 'security_policy_violated')
    );

  if (cleanKnownProjectId && skipLoadCodeAssist === true) {
    summaryRes = await callCloudCodeEndpoint('retrieveUserQuotaSummary', accessToken, {
      project: cleanKnownProjectId
    });
    if (!summaryRes.ok && summaryRes.statusCode === 403) {
      const sumCls = classifyUpstreamForbiddenError(summaryRes.errorJson, 403);
      if (isImmediateForbiddenOutcome(sumCls)) {
        return buildRemoteForbiddenOutcome(cleanKnownProjectId, knownTierInfo, sumCls, 403, false);
      }
    }
    if (summaryRes.ok && Array.isArray(summaryRes.data?.groups) && summaryRes.data.groups.length > 0) {
      return {
        projectId: cleanKnownProjectId,
        ...knownTierInfo,
        loadCodeAssistRan: false,
        healthStatus: 'healthy',
        appealUrl: '',
        statusMessage: '',
        quota: normalizeCloudQuotaSummary(summaryRes.data, null)
      };
    }
  }

  const hostVer = getInstalledAntigravityVersion();
  const loadRes = await callCloudCodeEndpoint('loadCodeAssist', accessToken, {
    metadata: {
      ideType: 'ANTIGRAVITY',
      ide_type: 'ANTIGRAVITY',
      ide_version: hostVer,
      ide_name: 'antigravity'
    }
  });

  if (!loadRes.ok && loadRes.statusCode === 403) {
    const cls = classifyUpstreamForbiddenError(loadRes.errorJson, 403);
    return buildRemoteForbiddenOutcome(cleanKnownProjectId, { tier: '', tierName: '' }, cls, 403, false);
  }

  let effectiveLoadData = loadRes.data || {};
  let projectId =
    extractCloudCompanionProjectId(effectiveLoadData?.cloudaicompanionProject) || cleanKnownProjectId;
  if (loadRes.ok && !projectId) {
    const onboarded = await ensureCloudCodeAccountOnboarded(effectiveLoadData, accessToken, hostVer);
    effectiveLoadData = onboarded.loadData || effectiveLoadData;
    projectId = onboarded.projectId || projectId;
  }
  const tierInfo = loadRes.ok ? normalizeTierLabel(effectiveLoadData) : knownTierInfo;
  const loadCodeAssistRan = Boolean(loadRes.ok);

  if (!summaryRes || (!summaryRes.ok && (projectId !== cleanKnownProjectId || summaryRes.statusCode === 403))) {
    summaryRes = await callCloudCodeEndpoint(
      'retrieveUserQuotaSummary',
      accessToken,
      projectId ? { project: projectId } : {}
    );
    if (!summaryRes.ok && summaryRes.statusCode === 403) {
      const sumCls = classifyUpstreamForbiddenError(summaryRes.errorJson, 403);
      if (isImmediateForbiddenOutcome(sumCls)) {
        return buildRemoteForbiddenOutcome(projectId, tierInfo, sumCls, 403, loadCodeAssistRan);
      }
      if (projectId) {
        const retrySummaryRes = await callCloudCodeEndpoint('retrieveUserQuotaSummary', accessToken, {});
        if (retrySummaryRes.ok) {
          summaryRes = retrySummaryRes;
        } else if (retrySummaryRes.statusCode === 403) {
          const retryCls = classifyUpstreamForbiddenError(retrySummaryRes.errorJson, 403);
          if (isImmediateForbiddenOutcome(retryCls)) {
            return buildRemoteForbiddenOutcome(projectId, tierInfo, retryCls, 403, loadCodeAssistRan);
          }
        }
      }
    }
  }

  let modelsData = null;
  let modRes = null;
  if (!summaryRes.ok || !Array.isArray(summaryRes.data?.groups) || summaryRes.data.groups.length === 0) {
    modRes = await callCloudCodeEndpoint(
      'fetchAvailableModels',
      accessToken,
      projectId ? { project: projectId } : {}
    );
    if (!modRes.ok && modRes.statusCode === 403) {
      const modCls = classifyUpstreamForbiddenError(modRes.errorJson, 403);
      if (isImmediateForbiddenOutcome(modCls)) {
        return buildRemoteForbiddenOutcome(projectId, tierInfo, modCls, 403, loadCodeAssistRan);
      }
      if (projectId) {
        const retryModRes = await callCloudCodeEndpoint('fetchAvailableModels', accessToken, {});
        if (retryModRes.ok) {
          modRes = retryModRes;
        } else if (retryModRes.statusCode === 403) {
          const retryModCls = classifyUpstreamForbiddenError(retryModRes.errorJson, 403);
          if (isImmediateForbiddenOutcome(retryModCls)) {
            return buildRemoteForbiddenOutcome(projectId, tierInfo, retryModCls, 403, loadCodeAssistRan);
          }
        }
      }
    }
    if (modRes.ok) modelsData = modRes.data;
  }

  if (!summaryRes.ok && !modelsData) {
    const errSource =
      summaryRes.statusCode === 403
        ? summaryRes
        : modRes?.statusCode === 403
        ? modRes
        : summaryRes;
    const fallbackCls =
      errSource.statusCode === 403
        ? classifyUpstreamForbiddenError(errSource.errorJson, 403)
        : null;
    return buildRemoteForbiddenOutcome(
      projectId,
      tierInfo,
      fallbackCls,
      errSource.statusCode,
      loadCodeAssistRan
    );
  }

  return {
    projectId,
    ...tierInfo,
    loadCodeAssistRan,
    healthStatus: 'healthy',
    appealUrl: '',
    statusMessage: '',
    quota: normalizeCloudQuotaSummary(summaryRes.data, modelsData)
  };
}

function isLegacyMisclassifiedTosRecord(acc) {
  if (!acc || typeof acc !== 'object') return false;
  const rawTos = Boolean(
    acc.healthStatus === 'tos_disabled' ||
      acc.quota?.status === 'tos_disabled' ||
      acc.quota?.healthStatus === 'tos_disabled'
  );
  if (!rawTos) return false;
  const reason = String(acc.quota?.reason || '').trim().toUpperCase();
  if (
    reason === 'TOS_VIOLATION' ||
    reason === 'ORG_RESTRICTION_VIOLATION' ||
    reason === 'SERVICE_DISABLED'
  ) {
    return false;
  }
  const msg = String(acc.statusMessage || acc.quota?.statusMessage || '');
  const url = String(acc.appealUrl || acc.quota?.appealUrl || '');
  if (
    /TOS_VIOLATION|TERMS_OF_SERVICE|violat(?:ed|ion).*terms|ORG_RESTRICTION|SERVICE_DISABLED|ACCOUNT_DISABLED|USER_DISABLED|SUSPENDED/i.test(
      msg
    )
  ) {
    return false;
  }
  const isLicenseErr =
    /\bSUBSCRIPTION_REQUIRED\b|\bLICENSE_REQUIRED\b|\bNO_VALID_LICENSE\b|valid\s+license\s+of\s+this\s+product|#3501/i.test(
      `${reason} ${msg}`
    );
  const isDocOnlyUrl = Boolean(url) && !isLikelyAppealOrValidationUrl(url);
  return isLicenseErr || (reason === 'APPEAL_REQUIRED' && isDocOnlyUrl);
}

function isAccountTosDisabled(acc) {
  if (!acc) return false;
  if (isLegacyMisclassifiedTosRecord(acc)) return false;
  return Boolean(
    acc.healthStatus === 'tos_disabled' ||
      acc.quota?.status === 'tos_disabled' ||
      acc.quota?.healthStatus === 'tos_disabled'
  );
}

function computeSharedProjectHash(projectId) {
  const clean = String(projectId || '').trim();
  if (!clean) return '';
  return crypto.createHash('sha256').update(clean, 'utf8').digest('hex').slice(0, 8);
}

function buildSharedProjectContext(accounts) {
  const byHash = new Map();
  for (const acc of Array.isArray(accounts) ? accounts : []) {
    if (!acc || typeof acc !== 'object') continue;
    const hash = computeSharedProjectHash(acc.projectId) || String(acc.sharedProjectHash || '').trim();
    if (!hash) continue;
    let bucket = byHash.get(hash);
    if (!bucket) {
      bucket = [];
      byHash.set(hash, bucket);
    }
    bucket.push(acc);
  }
  const sharedProjectGroups = [];
  for (const [sharedProjectHash, members] of byHash.entries()) {
    if (members.length > 1) {
      sharedProjectGroups.push({
        sharedProjectHash,
        count: members.length,
        accountIds: members.map((m) => m.id),
        emails: members.map((m) => m.email || m.name || m.id)
      });
    }
  }
  return { byHash, sharedProjectGroups };
}

function isAccountQuotaStatusBlocked(q, acc) {
  const blocked = new Set([
    'tos_disabled',
    'forbidden',
    'validation_blocked',
    'expired',
    'security_policy_violated',
    'location_ineligible'
  ]);
  if (q && blocked.has(q.status)) return true;
  if (acc && blocked.has(acc.healthStatus)) return true;
  return false;
}

function computeTierScoreBonus(tierRaw) {
  const tier = String(tierRaw || '').toUpperCase();
  if (tier === 'ULTRA') return 120;
  if (tier === 'PRO' || tier === 'ENTERPRISE' || tier === 'PAYGO') return 70;
  if (tier === 'PLUS') return 45;
  return 0;
}

function scoreAccountCandidate(acc) {
  if (!acc || acc.disabled || isAccountTosDisabled(acc)) return -1;
  const q = applyQuotaWindowRollover(acc.quota);
  if (isAccountQuotaStatusBlocked(q, acc)) {
    return -1;
  }

  const gemEff = typeof q?.geminiEffectivePct === 'number' ? q.geminiEffectivePct : 50;
  const claudeEff = typeof q?.claudeEffectivePct === 'number' ? q.claudeEffectivePct : gemEff;
  const blended = gemEff * 0.55 + claudeEff * 0.45;
  if (q && gemEff <= 2 && claudeEff <= 2) {
    return 0;
  }

  let score = blended + computeTierScoreBonus(acc.tier);

  // Prefer burning quota whose weekly or 5h reset window expires soonest while still healthy
  const now = Date.now();
  const weekResets = [q?.geminiWeekResetMs, q?.claudeWeekResetMs].filter((t) => t && t > now);
  if (weekResets.length > 0 && blended >= 15) {
    const nearestWeekHrs = Math.min(...weekResets.map((t) => (t - now) / 3600000));
    if (nearestWeekHrs <= 24) {
      score += 180 + Math.max(0, 24 - nearestWeekHrs) * 2;
    }
  }
  const fiveResets = [
    q?.geminiFiveHourDisabled ? 0 : q?.gemini5hResetMs,
    q?.claudeFiveHourDisabled ? 0 : q?.claude5hResetMs
  ].filter((t) => t && t > now);
  if (fiveResets.length > 0 && blended >= 15) {
    const nearest5hMins = Math.min(...fiveResets.map((t) => (t - now) / 60000));
    if (nearest5hMins <= 90) {
      score += 45;
    }
  }
  return Math.round(score * 10) / 10;
}

function scoreAccountForPool(acc, pool = 'gemini', nowMs = Date.now()) {
  if (!acc || acc.disabled || isAccountTosDisabled(acc)) {
    return { score: -1, effectivePct: null };
  }
  const q = applyQuotaWindowRollover(acc.quota, nowMs);
  if (isAccountQuotaStatusBlocked(q, acc)) {
    return { score: -1, effectivePct: null };
  }

  const isClaude = pool === 'claude' || pool === 'third-party';
  const hasGem = typeof q?.geminiEffectivePct === 'number' && !Number.isNaN(q.geminiEffectivePct);
  const hasClaude = typeof q?.claudeEffectivePct === 'number' && !Number.isNaN(q.claudeEffectivePct);

  let eff;
  if (isClaude) {
    eff = hasClaude ? q.claudeEffectivePct : hasGem ? 0 : 50;
  } else {
    eff = hasGem ? q.geminiEffectivePct : hasClaude ? 0 : 50;
  }

  if (q && eff <= 2) {
    return { score: 0, effectivePct: eff };
  }

  let score = eff + computeTierScoreBonus(acc.tier);
  const weekReset = isClaude ? q?.claudeWeekResetMs : q?.geminiWeekResetMs;
  if (weekReset && weekReset > nowMs && eff >= 15) {
    const hrs = (weekReset - nowMs) / 3600000;
    if (hrs <= 24) {
      score += 180 + Math.max(0, 24 - hrs) * 2;
    }
  }
  const fiveDisabled = isClaude ? Boolean(q?.claudeFiveHourDisabled) : Boolean(q?.geminiFiveHourDisabled);
  const fiveReset = fiveDisabled ? 0 : isClaude ? q?.claude5hResetMs : q?.gemini5hResetMs;
  if (fiveReset && fiveReset > nowMs && eff >= 15) {
    const mins = (fiveReset - nowMs) / 60000;
    if (mins <= 90) {
      score += 45;
    }
  }

  return {
    score: Math.round(score * 10) / 10,
    effectivePct: eff
  };
}

function recommendBestAccountsByPool(accounts, { nowMs = Date.now() } = {}) {
  const list = Array.isArray(accounts) ? accounts : [];
  const geminiRanked = [];
  const claudeRanked = [];

  for (const acc of list) {
    if (!acc || !acc.id) continue;
    const gRes = scoreAccountForPool(acc, 'gemini', nowMs);
    if (gRes.score >= 10) {
      geminiRanked.push({ acc, score: gRes.score, effectivePct: gRes.effectivePct });
    }
    const cRes = scoreAccountForPool(acc, 'claude', nowMs);
    if (cRes.score >= 10) {
      claudeRanked.push({ acc, score: cRes.score, effectivePct: cRes.effectivePct });
    }
  }

  geminiRanked.sort((a, b) => b.score - a.score);
  claudeRanked.sort((a, b) => b.score - a.score);

  let geminiPick = geminiRanked[0] || null;
  let claudePick = claudeRanked[0] || null;
  let deconflicted = false;

  if (geminiPick && claudePick && geminiPick.acc.id === claudePick.acc.id) {
    const gAlt = geminiRanked.find((item) => item.acc.id !== geminiPick.acc.id) || null;
    const cAlt = claudeRanked.find((item) => item.acc.id !== claudePick.acc.id) || null;
    if (gAlt && cAlt) {
      const keepGemTotal = geminiPick.score + cAlt.score;
      const keepClaudeTotal = gAlt.score + claudePick.score;
      if (keepGemTotal >= keepClaudeTotal) {
        claudePick = cAlt;
      } else {
        geminiPick = gAlt;
      }
      deconflicted = true;
    } else if (cAlt) {
      claudePick = cAlt;
      deconflicted = true;
    } else if (gAlt) {
      geminiPick = gAlt;
      deconflicted = true;
    }
  }

  const formatPick = (entry) =>
    entry
      ? {
          accountId: entry.acc.id,
          email: entry.acc.email || '',
          name: entry.acc.name || entry.acc.email || 'Account',
          tier: entry.acc.tier || '',
          effectivePct: entry.effectivePct,
          score: entry.score
        }
      : null;

  return {
    geminiAccountId: geminiPick ? geminiPick.acc.id : '',
    claudeAccountId: claudePick ? claudePick.acc.id : '',
    gemini: formatPick(geminiPick),
    claude: formatPick(claudePick),
    deconflicted
  };
}

function getAccountsDueWeeklyCatchup(accounts, nowMs = Date.now()) {
  const tsNow = Number(nowMs) > 0 ? Number(nowMs) : Date.now();
  const due = [];

  for (const acc of Array.isArray(accounts) ? accounts : []) {
    if (!acc || !acc.id || acc.disabled || isAccountTosDisabled(acc)) continue;
    const q = acc.quota;
    if (!q || typeof q !== 'object') continue;
    if (isAccountQuotaStatusBlocked(q, acc)) continue;

    const updatedAt = Number(q.updatedAt) || 0;
    const duePools = [];
    const dueResetTimes = [];

    const checkReset = (poolName, resetMs) => {
      const r = Number(resetMs) || 0;
      if (r > 0 && r <= tsNow && updatedAt < r) {
        if (!duePools.includes(poolName)) duePools.push(poolName);
        dueResetTimes.push(r);
      }
    };

    checkReset('gemini', q.geminiWeekResetMs);
    checkReset('claude', q.claudeWeekResetMs);

    if (Array.isArray(q.groups)) {
      for (const grp of q.groups) {
        if (!grp || typeof grp !== 'object') continue;
        const poolName = grp.id === 'third-party' ? 'claude' : 'gemini';
        checkReset(poolName, grp.weeklyResetMs);
        for (const b of Array.isArray(grp.buckets) ? grp.buckets : []) {
          if (b && !b.isFiveHour) {
            checkReset(poolName, b.resetMs);
          }
        }
      }
    }

    // Also support accounts whose in-memory quota was already processed by applyQuotaWindowRollover
    if (
      dueResetTimes.length === 0 &&
      q.weeklyCatchupDue === true &&
      Number(q.lastExpiredWeeklyResetMs) > 0 &&
      Number(q.lastExpiredWeeklyResetMs) <= tsNow &&
      updatedAt < Number(q.lastExpiredWeeklyResetMs)
    ) {
      duePools.push('weekly');
      dueResetTimes.push(Number(q.lastExpiredWeeklyResetMs));
    }

    if (dueResetTimes.length > 0) {
      const earliestResetMs = Math.min(...dueResetTimes);
      const latestResetMs = Math.max(...dueResetTimes);
      due.push({
        id: acc.id,
        accountId: acc.id,
        email: acc.email || '',
        pools: duePools,
        earliestResetMs,
        latestResetMs,
        overdueMs: Math.max(0, tsNow - earliestResetMs),
        lastUpdatedAt: updatedAt
      });
    }
  }

  due.sort((a, b) => a.earliestResetMs - b.earliestResetMs);
  return due;
}

function computeSmartRecommendation(accounts, activeDesktopId) {
  let best = null;
  let bestScore = -1;
  for (const acc of accounts) {
    const s = scoreAccountCandidate(acc);
    acc._recommendScore = s;
    if (s > bestScore && s >= 10) {
      bestScore = s;
      best = acc;
    }
  }

  let bestSwitchAlt = null;
  let bestAltScore = -1;
  for (const acc of accounts) {
    if (acc.id === activeDesktopId) continue;
    const s = typeof acc._recommendScore === 'number' ? acc._recommendScore : scoreAccountCandidate(acc);
    if (s > bestAltScore && s >= 10) {
      bestAltScore = s;
      bestSwitchAlt = acc;
    }
  }

  const dualPoolRecommendation = recommendBestAccountsByPool(accounts);
  const target = bestSwitchAlt || best;
  if (!target) {
    return { recommendedAccountId: '', switchCandidateId: '', dualPoolRecommendation };
  }
  return {
    recommendedAccountId: best ? best.id : '',
    switchCandidateId: bestSwitchAlt ? bestSwitchAlt.id : '',
    dualPoolRecommendation
  };
}

function resolveAccountHealthFields(record) {
  if (!record) {
    return { healthStatus: 'healthy', appealUrl: '', statusMessage: '' };
  }
  const q = record.quota || null;
  const appealUrl = sanitizeHttpsAppealUrl(record.appealUrl || q?.appealUrl || '');
  const statusMessage = String(record.statusMessage || q?.statusMessage || '').trim();

  if (isLegacyMisclassifiedTosRecord(record)) {
    return { healthStatus: 'forbidden', appealUrl: '', statusMessage };
  }
  if (isAccountTosDisabled(record)) {
    return {
      healthStatus: 'tos_disabled',
      appealUrl: appealUrl || DEFAULT_TOS_APPEAL_URL,
      statusMessage
    };
  }
  if (record.disabled) {
    return { healthStatus: 'disabled', appealUrl, statusMessage };
  }
  if (q?.status === 'expired' || record.healthStatus === 'expired') {
    return { healthStatus: 'expired', appealUrl, statusMessage };
  }
  const statusCandidate = q?.status || record.healthStatus || '';
  if (
    statusCandidate === 'forbidden' ||
    statusCandidate === 'validation_blocked' ||
    statusCandidate === 'location_ineligible' ||
    statusCandidate === 'security_policy_violated'
  ) {
    return {
      healthStatus: statusCandidate,
      appealUrl: statusCandidate === 'validation_blocked' ? appealUrl : '',
      statusMessage
    };
  }
  if (q?.status === 'error' || record.healthStatus === 'error') {
    return { healthStatus: 'error', appealUrl, statusMessage };
  }
  return { healthStatus: 'healthy', appealUrl: '', statusMessage: '' };
}

function upsertVaultAccount({
  email,
  name,
  picture,
  tokenBundle,
  projectId,
  tier,
  tierName,
  tierCheckedAt = 0,
  quota,
  consent,
  source = 'oauth'
}) {
  const vault = readRawVault();
  const cleanEmail = String(email || '').trim();
  const fp = hashTokenFingerprint(tokenBundle.refreshToken);

  let idx = vault.accounts.findIndex(
    (a) =>
      (cleanEmail && String(a.email || '').toLowerCase() === cleanEmail.toLowerCase()) ||
      (fp && a.tokenFingerprint === fp)
  );

  const now = Date.now();
  const prev = idx >= 0 ? vault.accounts[idx] : null;
  const id = prev?.id || crypto.randomBytes(8).toString('hex');
  const prevConfirmedTos = Boolean(prev && isAccountTosDisabled(prev));
  let mergedQuota = quota || prev?.quota || null;

  let nextHealthStatus = prev?.healthStatus || 'healthy';
  let nextAppealUrl = prev?.appealUrl || '';
  let nextStatusMessage = prev?.statusMessage || '';

  if (quota) {
    if (quota.status === 'tos_disabled' || quota.healthStatus === 'tos_disabled') {
      nextHealthStatus = 'tos_disabled';
      nextAppealUrl = sanitizeHttpsAppealUrl(quota.appealUrl) || DEFAULT_TOS_APPEAL_URL;
      nextStatusMessage = String(quota.statusMessage || '').trim();
    } else if (prevConfirmedTos) {
      // Control-plane 200 OK (or transient errors) must NEVER auto-clear confirmed tos_disabled.
      // Only explicit clearAccountTosDisabled(id) can remove a confirmed ban state.
      nextHealthStatus = 'tos_disabled';
      nextAppealUrl =
        sanitizeHttpsAppealUrl(prev?.appealUrl || prev?.quota?.appealUrl) || DEFAULT_TOS_APPEAL_URL;
      nextStatusMessage = String(prev?.statusMessage || prev?.quota?.statusMessage || '').trim();
      mergedQuota = {
        ...(prev?.quota || {}),
        updatedAt: Number(quota.updatedAt) || now,
        status: 'tos_disabled',
        healthStatus: 'tos_disabled',
        reason: prev?.quota?.reason || 'TOS_VIOLATION',
        appealUrl: nextAppealUrl,
        statusMessage: nextStatusMessage
      };
    } else if (quota.status === 'ok') {
      nextHealthStatus = 'healthy';
      nextAppealUrl = '';
      nextStatusMessage = '';
    } else {
      nextHealthStatus = String(quota.status || 'error');
      nextAppealUrl = sanitizeHttpsAppealUrl(quota.appealUrl);
      nextStatusMessage = String(quota.statusMessage || '').trim();
    }
  } else if (prevConfirmedTos) {
    nextHealthStatus = 'tos_disabled';
    nextAppealUrl =
      sanitizeHttpsAppealUrl(prev?.appealUrl || prev?.quota?.appealUrl) || DEFAULT_TOS_APPEAL_URL;
    nextStatusMessage = String(prev?.statusMessage || prev?.quota?.statusMessage || '').trim();
  }

  const resolvedProjectId = String(projectId || prev?.projectId || '').trim();
  const resolvedSharedProjectHash =
    computeSharedProjectHash(resolvedProjectId) || String(prev?.sharedProjectHash || '').trim();
  const tokenChanged = Boolean(fp && prev?.tokenFingerprint && fp !== prev.tokenFingerprint);

  const record = {
    id,
    email: cleanEmail || prev?.email || '',
    name: String(name || prev?.name || cleanEmail || 'Account').trim(),
    picture: String(picture || prev?.picture || '').trim(),
    label: String(prev?.label || '').trim(),
    disabled: Boolean(prev?.disabled),
    healthStatus: nextHealthStatus,
    appealUrl: sanitizeHttpsAppealUrl(nextAppealUrl),
    statusMessage: nextStatusMessage,
    authMethod: 'consumer',
    projectId: resolvedProjectId,
    sharedProjectHash: resolvedSharedProjectHash,
    tier: String(tier || prev?.tier || '').trim(),
    tierName: String(tierName || prev?.tierName || '').trim(),
    tierCheckedAt: Number(tierCheckedAt) || Number(prev?.tierCheckedAt || 0),
    tokenFingerprint: fp || prev?.tokenFingerprint || '',
    tokenRotatedAt: Number(tokenBundle?.rotatedAt) || (tokenChanged ? now : Number(prev?.tokenRotatedAt || 0)),
    encryptedTokens: encryptTokenBundle(tokenBundle),
    quota: mergedQuota,
    consent: consent || prev?.consent || null,
    source: prev?.source || source,
    createdAt: prev?.createdAt || now,
    updatedAt: now
  };

  if (idx >= 0) {
    vault.accounts[idx] = record;
  } else {
    vault.accounts.unshift(record);
  }
  writeRawVault(vault);
  return record;
}

async function syncActiveSystemAccountIntoVault({ enrichRemote = false } = {}) {
  const sysCred = readDesktopSystemCredential();
  const cliCred = readCliCredential({ sysCredSnapshot: sysCred });
  const consent = snapshotDesktopConsent();
  const vault = readRawVault();

  if (sysCred && sysCred.refreshToken) {
    const existing = vault.accounts.find(
      (a) =>
        (a.tokenFingerprint && a.tokenFingerprint === sysCred.fingerprint) ||
        (sysCred.email && String(a.email || '').toLowerCase() === sysCred.email.toLowerCase())
    );

    if (!existing || existing.tokenFingerprint !== sysCred.fingerprint || (!existing.email && sysCred.email)) {
      let profile = {
        email: sysCred.email || existing?.email || consent?.email || '',
        name: existing?.name || sysCred.email || '',
        picture: existing?.picture || ''
      };
      let tokenBundle = {
        accessToken: sysCred.accessToken,
        refreshToken: sysCred.refreshToken,
        idToken: sysCred.idToken || '',
        expiryMs: sysCred.expiryMs || 0,
        clientType: 'consumer'
      };
      let remoteMeta = null;

      if (!profile.email || enrichRemote) {
        try {
          if (!tokenBundle.accessToken || tokenBundle.expiryMs < Date.now() + 120000) {
            tokenBundle = await refreshAccountAccessToken(tokenBundle, {
              accountId: existing?.id || '',
              email: profile.email || ''
            });
          }
          profile = await fetchGoogleUserProfile(tokenBundle.accessToken);
          if (enrichRemote) {
            remoteMeta = await pollSingleAccountRemoteState(
              tokenBundle.accessToken,
              sysCred.projectId || existing?.projectId || ''
            );
          }
        } catch {}
      }

      upsertVaultAccount({
        email: profile.email,
        name: profile.name,
        picture: profile.picture,
        tokenBundle,
        projectId: remoteMeta?.projectId || sysCred.projectId || existing?.projectId || '',
        tier: remoteMeta?.tier || existing?.tier || '',
        tierName: remoteMeta?.tierName || existing?.tierName || '',
        tierCheckedAt: remoteMeta?.loadCodeAssistRan ? Date.now() : 0,
        quota: remoteMeta?.quota || existing?.quota || null,
        consent:
          consent && (!profile.email || consent.email.toLowerCase() === profile.email.toLowerCase())
            ? consent
            : existing?.consent || null,
        source: 'local-auto'
      });
    } else if (
      consent &&
      existing.email &&
      consent.email.toLowerCase() === existing.email.toLowerCase() &&
      (!existing.consent || existing.consent.isGcpTos !== consent.isGcpTos)
    ) {
      existing.consent = consent;
      writeRawVault(vault);
    }
  }

  return { sysCred, cliCred };
}

function isRecordActiveInDesktop(record, activeState = {}) {
  if (!record || activeState.desktopSignedOut) return false;
  if (activeState.liveDesktopEmail) {
    return Boolean(
      record.email && record.email.toLowerCase() === activeState.liveDesktopEmail.toLowerCase()
    );
  }
  return (
    Boolean(activeState.desktopFp && record.tokenFingerprint === activeState.desktopFp) ||
    Boolean(
      !activeState.desktopFp &&
        activeState.desktopEmail &&
        record.email &&
        record.email.toLowerCase() === activeState.desktopEmail.toLowerCase()
    )
  );
}

function toPublicAccountView(record, activeState = {}) {
  const isDesktop = isRecordActiveInDesktop(record, activeState);
  const isCli =
    Boolean(activeState.cliFp && record.tokenFingerprint === activeState.cliFp) ||
    Boolean(
      !activeState.cliFp &&
        activeState.cliEmail &&
        record.email &&
        record.email.toLowerCase() === activeState.cliEmail.toLowerCase()
    );

  const health = resolveAccountHealthFields(record);
  let effectiveQuota = record.quota ? applyQuotaWindowRollover(record.quota) : null;
  if (effectiveQuota && isLegacyMisclassifiedTosRecord(record)) {
    const isLicenseErr =
      /\bSUBSCRIPTION_REQUIRED\b|\bLICENSE_REQUIRED\b|\bNO_VALID_LICENSE\b|valid\s+license\s+of\s+this\s+product|#3501/i.test(
        String(effectiveQuota.statusMessage || record.statusMessage || '')
      );
    effectiveQuota = {
      ...effectiveQuota,
      status: 'forbidden',
      healthStatus: 'forbidden',
      reason: isLicenseErr ? 'SUBSCRIPTION_REQUIRED' : 'PERMISSION_DENIED',
      appealUrl: ''
    };
  }

  const sharedProjectHash =
    computeSharedProjectHash(record.projectId) || String(record.sharedProjectHash || '').trim();
  const sharedMembers =
    sharedProjectHash && activeState.sharedProjectMap instanceof Map
      ? activeState.sharedProjectMap.get(sharedProjectHash) || []
      : null;
  const sharedProjectCount = sharedProjectHash
    ? sharedMembers
      ? sharedMembers.length
      : 1
    : 0;
  const sharedProjectPeers = sharedMembers
    ? sharedMembers
        .filter((m) => m && m.id !== record.id)
        .map((m) => m.email || m.name || m.id)
    : [];

  return {
    id: record.id,
    email: record.email || '',
    name: record.name || record.email || 'Account',
    picture: record.picture || '',
    label: record.label || '',
    disabled: Boolean(record.disabled),
    healthStatus: health.healthStatus,
    appealUrl: health.appealUrl,
    statusMessage: health.statusMessage,
    tier: record.tier || '',
    tierName: record.tierName || '',
    projectId: record.projectId || '',
    sharedProjectHash,
    sharedProjectCount,
    sharedProjectPeers,
    activeInDesktop: isDesktop,
    activeInCli: isCli,
    hasDedicatedCliToken: Boolean(activeState.dedicatedCliFile),
    quota: effectiveQuota,
    recommendScore: typeof record._recommendScore === 'number' ? record._recommendScore : 0,
    createdAt: record.createdAt || 0,
    updatedAt: record.updatedAt || 0
  };
}

async function listVaultAccounts({ syncCurrent = true, activeDesktopEmail = '' } = {}) {
  let sysCred = null;
  let cliCred = null;
  if (syncCurrent) {
    const synced = await syncActiveSystemAccountIntoVault({ enrichRemote: false });
    sysCred = synced.sysCred;
    cliCred = synced.cliCred;
  } else {
    sysCred = readDesktopSystemCredential();
    cliCred = readCliCredential({ sysCredSnapshot: sysCred });
  }

  const hintRaw = String(activeDesktopEmail || '').trim();
  const desktopSignedOut = hintRaw === '__signed_out__';
  const liveDesktopEmail = !desktopSignedOut && hintRaw.includes('@') ? hintRaw.toLowerCase() : '';

  const vault = readRawVault();
  const hasLiveMatchInVault = liveDesktopEmail
    ? vault.accounts.some((a) => a.email && a.email.toLowerCase() === liveDesktopEmail)
    : false;

  const sharedProjectCtx = buildSharedProjectContext(vault.accounts);
  const activeState = {
    desktopSignedOut,
    liveDesktopEmail: hasLiveMatchInVault ? liveDesktopEmail : '',
    desktopFp: sysCred?.fingerprint || '',
    desktopEmail: sysCred?.email || '',
    cliFp: cliCred?.fingerprint || '',
    cliEmail: cliCred?.email || '',
    dedicatedCliFile: Boolean(cliCred?.dedicatedCliFile),
    sharedProjectMap: sharedProjectCtx.byHash
  };

  const activeDesktopAcc = vault.accounts.find((a) => isRecordActiveInDesktop(a, activeState));
  const recommendation = computeSmartRecommendation(vault.accounts, activeDesktopAcc?.id || '');
  const weeklyCatchupDue = getAccountsDueWeeklyCatchup(vault.accounts);
  const accounts = vault.accounts.map((r) => toPublicAccountView(r, activeState));

  // Keep active desktop account first, healthy accounts ahead of disabled/quarantined, then highest score
  accounts.sort((a, b) => {
    if (a.activeInDesktop !== b.activeInDesktop) return a.activeInDesktop ? -1 : 1;
    const aQuarantined = Boolean(a.disabled || a.healthStatus === 'tos_disabled');
    const bQuarantined = Boolean(b.disabled || b.healthStatus === 'tos_disabled');
    if (aQuarantined !== bQuarantined) return aQuarantined ? 1 : -1;
    return (b.recommendScore || 0) - (a.recommendScore || 0);
  });

  return {
    accounts,
    recommendedAccountId: recommendation.recommendedAccountId,
    switchCandidateId: recommendation.switchCandidateId,
    dualPoolRecommendation: recommendation.dualPoolRecommendation,
    sharedProjectGroups: sharedProjectCtx.sharedProjectGroups,
    weeklyCatchupDue,
    runningCliProcesses: listRunningAgyCliProcesses()
  };
}

async function enrollAccountFromRefreshToken(rawRefreshToken, hints = {}) {
  const refreshToken = String(rawRefreshToken || '').trim();
  if (!refreshToken) throw new Error('Refresh token is empty');

  const refreshed = await refreshAccountAccessToken(
    {
      refreshToken,
      clientType: hints.clientType || 'consumer'
    },
    { email: hints.email || '' }
  );
  const profile = await fetchGoogleUserProfile(refreshed.accessToken);
  const remote = await pollSingleAccountRemoteState(refreshed.accessToken, hints.projectId || '');

  const record = upsertVaultAccount({
    email: profile.email || hints.email || '',
    name: profile.name || hints.name || '',
    picture: profile.picture || hints.picture || '',
    tokenBundle: refreshed,
    projectId: remote.projectId || hints.projectId || '',
    tier: remote.tier || hints.tier || '',
    tierName: remote.tierName || hints.tierName || '',
    tierCheckedAt: remote.loadCodeAssistRan ? Date.now() : 0,
    quota: remote.quota,
    source: hints.source || 'import'
  });

  if (hints.label) {
    updateAccountMetadata(record.id, { label: hints.label });
  }
  return record;
}

function renderOAuthCallbackHtml(ok, detailText) {
  const color = ok ? '#34d399' : '#fc413d';
  const title = ok ? '账号已安全添加至 AGY+' : 'AGY+ 账号授权失败';
  const sub = ok
    ? `已成功绑定 ${detailText}（未影响任何已打开窗口），您现在可以关闭此浏览器标签页返回客户端。`
    : String(detailText || '授权校验未通过，请返回 AGY+ 重试。');
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>AGY+ OAuth</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b0f19;color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;padding:20px;box-sizing:border-box;}.box{max-width:400px;width:100%;background:#111827;border:1px solid rgba(148,163,184,.2);border-radius:16px;padding:28px 24px;text-align:center;box-shadow:0 24px 54px rgba(0,0,0,.55);}.dot{width:42px;height:42px;border-radius:9999px;margin:0 auto 14px;display:flex;align-items:center;justify-content:center;background:${color}22;color:${color};font-size:20px;font-weight:700;}h1{margin:0 0 8px;font-size:17px;font-weight:600;}p{margin:0;font-size:13px;color:#94a3b8;line-height:1.6;word-break:break-word;}</style></head><body><div class="box"><div class="dot">${
    ok ? '✓' : '!'
  }</div><h1>${title}</h1><p>${sub}</p></div></body></html>`;
}

async function finalizeOAuthCodeExchange(session, code, stateParam) {
  if (stateParam && session.state && stateParam !== session.state) {
    throw new Error('OAuth CSRF state mismatch');
  }
  const client = OAUTH_CLIENTS.consumer;
  const exchanged = await exchangeOrRefreshGoogleToken({
    client_id: client.clientId,
    client_secret: client.clientSecret,
    code,
    redirect_uri: session.redirectUri,
    grant_type: 'authorization_code',
    ...(session.codeVerifier ? { code_verifier: session.codeVerifier } : {})
  });
  if (!exchanged.refreshToken) {
    throw new Error('Google did not return a refresh_token (please ensure prompt=consent was completed)');
  }
  const profile = await fetchGoogleUserProfile(exchanged.accessToken);
  const remote = await pollSingleAccountRemoteState(exchanged.accessToken, '');
  const saved = upsertVaultAccount({
    email: profile.email,
    name: profile.name,
    picture: profile.picture,
    tokenBundle: { ...exchanged, clientType: 'consumer' },
    projectId: remote.projectId,
    tier: remote.tier,
    tierName: remote.tierName,
    tierCheckedAt: remote.loadCodeAssistRan ? Date.now() : 0,
    quota: remote.quota,
    source: 'oauth'
  });
  session.status = 'completed';
  session.accountEmail = saved.email;
  session.accountId = saved.id;
  session.cleanup();
  return saved;
}

function pruneStaleOAuthSessions() {
  const now = Date.now();
  for (const [id, sess] of activeOAuthSessions.entries()) {
    if (now > Number(sess?.retainUntil || 0)) {
      try {
        sess.cleanup?.();
      } catch {}
      activeOAuthSessions.delete(id);
    }
  }
}

function startOAuthLoginSession() {
  pruneStaleOAuthSessions();
  return new Promise((resolve, reject) => {
    const sessionId = crypto.randomBytes(12).toString('hex');
    const csrfState = crypto.randomBytes(16).toString('hex');
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
    const servers = [];
    const now = Date.now();

    const session = {
      sessionId,
      state: csrfState,
      codeVerifier,
      codeChallenge,
      status: 'pending',
      error: '',
      accountId: '',
      accountEmail: '',
      redirectUri: '',
      authUrl: '',
      createdAt: now,
      expiresAt: now + 10 * 60 * 1000,
      retainUntil: now + 30 * 60 * 1000,
      cleanup() {
        clearTimeout(session.timer);
        for (const srv of servers) {
          try {
            srv.close();
          } catch {}
        }
      }
    };

    const handler = async (req, res) => {
      try {
        const parsed = new URL(req.url || '/', 'http://localhost');
        if (parsed.pathname !== '/auth/callback' && parsed.pathname !== '/oauth-callback') {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not Found');
          return;
        }
        const oauthErr = parsed.searchParams.get('error');
        if (oauthErr) {
          session.status = 'error';
          session.error = oauthErr;
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(renderOAuthCallbackHtml(false, oauthErr));
          session.cleanup();
          return;
        }
        const code = parsed.searchParams.get('code');
        const stateParam = parsed.searchParams.get('state');
        if (!code) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(renderOAuthCallbackHtml(false, 'Missing authorization code'));
          return;
        }
        const saved = await finalizeOAuthCodeExchange(session, code, stateParam);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(renderOAuthCallbackHtml(true, saved.email));
      } catch (err) {
        session.status = 'error';
        session.error = err.message || String(err);
        res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(renderOAuthCallbackHtml(false, session.error));
        session.cleanup();
      }
    };

    const v4Server = http.createServer(handler);
    servers.push(v4Server);

    v4Server.once('error', reject);
    v4Server.listen(0, '127.0.0.1', () => {
      const port = v4Server.address().port;
      // Also bind IPv6 loopback on the exact same port so localhost resolves cleanly on dual-stack OSes
      const v6Server = http.createServer(handler);
      v6Server.on('error', () => {});
      try {
        v6Server.listen(port, '::1');
        servers.push(v6Server);
      } catch {}

      session.redirectUri = `http://localhost:${port}/auth/callback`;
      const authParams = new URLSearchParams({
        client_id: OAUTH_CLIENTS.consumer.clientId,
        redirect_uri: session.redirectUri,
        response_type: 'code',
        scope: OAUTH_SCOPES,
        access_type: 'offline',
        prompt: 'consent',
        include_granted_scopes: 'true',
        state: csrfState,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256'
      });
      session.authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${authParams.toString()}`;
      session.timer = setTimeout(() => {
        if (session.status === 'pending') {
          session.status = 'expired';
          session.cleanup();
        }
      }, 10 * 60 * 1000);
      if (session.timer.unref) session.timer.unref();

      activeOAuthSessions.set(sessionId, session);
      resolve({
        sessionId,
        authUrl: session.authUrl,
        redirectUri: session.redirectUri,
        expiresAt: session.expiresAt
      });
    });
  });
}

function getOAuthSessionStatus(sessionId) {
  const session = activeOAuthSessions.get(String(sessionId || ''));
  if (!session) {
    return { status: 'not_found' };
  }
  return {
    sessionId: session.sessionId,
    status: session.status,
    error: session.error || '',
    accountId: session.accountId || '',
    accountEmail: session.accountEmail || '',
    expiresAt: session.expiresAt
  };
}

function cancelOAuthLoginSession(sessionId) {
  const id = String(sessionId || '');
  const session = activeOAuthSessions.get(id);
  if (!session) return { ok: true, found: false };
  try {
    session.cleanup?.();
  } catch {}
  if (session.status === 'pending') {
    session.status = 'canceled';
  }
  activeOAuthSessions.delete(id);
  return { ok: true, found: true };
}

function resolveRedeemableOAuthSession(sessionId = '', stateParam = '') {
  pruneStaleOAuthSessions();
  let session = sessionId ? activeOAuthSessions.get(String(sessionId)) : null;
  if (session && stateParam && session.state && session.state !== stateParam) {
    session = null;
  }
  if (!session && stateParam) {
    for (const candidate of activeOAuthSessions.values()) {
      if (candidate.state === stateParam) {
        session = candidate;
        break;
      }
    }
  }
  if (!session && !stateParam) {
    let latest = null;
    for (const candidate of activeOAuthSessions.values()) {
      if (candidate.status !== 'pending' && candidate.status !== 'expired') continue;
      if (!latest || (candidate.createdAt || 0) > (latest.createdAt || 0)) {
        latest = candidate;
      }
    }
    session = latest;
  }
  return session || null;
}

async function completeManualOAuthOrImport(rawPayload, sessionId = '') {
  const trimmed = String(rawPayload || '').trim();
  if (!trimmed) {
    throw new Error('Input payload is empty');
  }

  // Case 1a: Pasted localhost OAuth callback URL containing ?code=...
  if (/^https?:\/\//i.test(trimmed) && trimmed.includes('code=')) {
    const parsedUrl = new URL(trimmed);
    const code = parsedUrl.searchParams.get('code');
    const stateParam = parsedUrl.searchParams.get('state') || '';
    let session = resolveRedeemableOAuthSession(sessionId, stateParam);
    if (!session) {
      const originPort = parsedUrl.port ? `:${parsedUrl.port}` : '';
      session = {
        state: stateParam,
        redirectUri: `${parsedUrl.protocol}//${parsedUrl.hostname}${originPort}${parsedUrl.pathname}`,
        status: 'pending',
        cleanup() {}
      };
    }
    const saved = await finalizeOAuthCodeExchange(session, code, stateParam);
    return { importedCount: 1, emails: [saved.email] };
  }

  // Case 1b: Pasted query fragment ("?code=4/...&state=...") or bare Google authorization code ("4/...")
  if (
    (/^\??(?:[^=\s]+=.+&)*code=4\//.test(trimmed) || /^4\/[0-9A-Za-z_-]{10,}$/.test(trimmed)) &&
    !trimmed.startsWith('{') &&
    !trimmed.startsWith('[')
  ) {
    let code = trimmed;
    let stateParam = '';
    if (trimmed.includes('code=')) {
      const qs = new URLSearchParams(trimmed.startsWith('?') ? trimmed.slice(1) : trimmed);
      code = qs.get('code') || '';
      stateParam = qs.get('state') || '';
    }
    const session = resolveRedeemableOAuthSession(sessionId, stateParam);
    if (!session || !session.redirectUri) {
      throw new Error(
        'No active OAuth login session found for this authorization code; start OAuth login first or paste the full callback URL'
      );
    }
    const saved = await finalizeOAuthCodeExchange(session, code, stateParam || session.state);
    return { importedCount: 1, emails: [saved.email] };
  }

  // Case 2: Raw Google refresh token ("1//...")
  if (trimmed.startsWith('1//') && !trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    const saved = await enrollAccountFromRefreshToken(trimmed, { source: 'token-paste' });
    return { importedCount: 1, emails: [saved.email] };
  }

  // Case 3: JSON (single host envelope, AGY+ export bundle, or array of account objects)
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error('Unrecognized format: paste a callback URL, a 1// refresh_token, or valid JSON');
  }

  const singleHostEnv = parseHostTokenEnvelope(trimmed);
  if (singleHostEnv && singleHostEnv.refreshToken && !Array.isArray(parsed) && !Array.isArray(parsed.accounts)) {
    const saved = await enrollAccountFromRefreshToken(singleHostEnv.refreshToken, {
      email: singleHostEnv.email,
      projectId: singleHostEnv.projectId,
      source: 'json-import'
    });
    return { importedCount: 1, emails: [saved.email] };
  }

  const rawItems = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.accounts)
    ? parsed.accounts
    : [parsed];

  const emails = [];
  for (const item of rawItems) {
    if (!item || typeof item !== 'object') continue;
    const rt = String(
      item.refresh_token ||
        item.refreshToken ||
        item.token?.refresh_token ||
        item.token?.refreshToken ||
        item.tokens?.refresh_token ||
        ''
    ).trim();
    if (!rt) continue;
    const saved = await enrollAccountFromRefreshToken(rt, {
      email: item.email || item.id_token_email || '',
      name: item.name || '',
      picture: item.picture || item.avatar_url || '',
      label: item.label || item.note || '',
      projectId: item.projectId || item.project_id || '',
      source: 'json-import'
    });
    emails.push(saved.email);
  }

  if (emails.length === 0) {
    throw new Error('No valid refresh_token found in JSON payload');
  }
  return { importedCount: emails.length, emails };
}

function casUpdateVaultAccount(accountId, expectedTokenState = null, mutator) {
  const latestVault = readRawVault();
  const idx = latestVault.accounts.findIndex((a) => a.id === String(accountId || ''));
  if (idx < 0) {
    return { committed: false, reason: 'deleted' };
  }
  const curAcc = latestVault.accounts[idx];
  if (expectedTokenState) {
    if (
      ('tokenFingerprint' in expectedTokenState &&
        (curAcc.tokenFingerprint || '') !== (expectedTokenState.tokenFingerprint || '')) ||
      ('encryptedTokens' in expectedTokenState &&
        (curAcc.encryptedTokens || '') !== (expectedTokenState.encryptedTokens || ''))
    ) {
      return { committed: false, reason: 'token_changed' };
    }
  }
  mutator(curAcc);
  curAcc.updatedAt = Date.now();
  writeRawVault(latestVault);
  return { committed: true, account: curAcc };
}

let inFlightBulkRefresh = null;

async function refreshAccountsQuotaImpl({
  accountId = '',
  activeDesktopEmail = '',
  forceAll = false
} = {}) {
  await syncActiveSystemAccountIntoVault({ enrichRemote: false });
  const initialVault = readRawVault();
  const activeEmailLower =
    activeDesktopEmail && activeDesktopEmail !== '__signed_out__' && activeDesktopEmail.includes('@')
      ? String(activeDesktopEmail).trim().toLowerCase()
      : '';
  const nowMs = Date.now();
  const shouldSkipFreshActive = (acc) => {
    if (accountId || forceAll || !activeEmailLower) return false;
    if (String(acc.email || '').trim().toLowerCase() !== activeEmailLower) return false;
    const q = acc.quota;
    return Boolean(
      q &&
        q.status === 'ok' &&
        Array.isArray(q.groups) &&
        q.groups.length > 0 &&
        nowMs - Number(q.updatedAt || 0) < 90000
    );
  };

  const targetIds = (
    accountId
      ? initialVault.accounts.filter((a) => a.id === accountId)
      : initialVault.accounts.filter(
          (a) => !a.disabled && !isAccountTosDisabled(a) && !shouldSkipFreshActive(a)
        )
  ).map((a) => a.id);

  const refreshSingleTarget = async (targetId) => {
    const preVault = readRawVault();
    const accSnapshot = preVault.accounts.find((a) => a.id === targetId);
    if (!accSnapshot) return;
    if (!accountId && isAccountTosDisabled(accSnapshot)) return;
    if (!accountId && accSnapshot.disabled) return;

    const expectedState = {
      tokenFingerprint: accSnapshot.tokenFingerprint || '',
      encryptedTokens: accSnapshot.encryptedTokens || ''
    };
    const bundle = decryptTokenBundle(expectedState.encryptedTokens);
    if (!bundle || !bundle.refreshToken) return;

    try {
      let activeBundle = bundle;
      let refreshedEncrypted = '';
      let refreshedFingerprint = '';
      if (!activeBundle.accessToken || Number(activeBundle.expiryMs || 0) < Date.now() + 180000) {
        activeBundle = await refreshAccountAccessToken(activeBundle, {
          accountId: accSnapshot.id,
          email: accSnapshot.email || ''
        });
        refreshedEncrypted = encryptTokenBundle(activeBundle);
        refreshedFingerprint = hashTokenFingerprint(activeBundle.refreshToken);
      }

      let fetchedProfile = null;
      if (!accSnapshot.email || !accSnapshot.picture) {
        try {
          fetchedProfile = await fetchGoogleUserProfile(activeBundle.accessToken);
        } catch {}
      }

      const skipLoadCodeAssist = Boolean(
        accSnapshot.projectId &&
          accSnapshot.tier &&
          Date.now() - Number(accSnapshot.tierCheckedAt || 0) < 12 * 3600 * 1000
      );
      const remote = await pollSingleAccountRemoteState(
        activeBundle.accessToken,
        accSnapshot.projectId,
        {
          knownTier: accSnapshot.tier || '',
          knownTierName: accSnapshot.tierName || '',
          skipLoadCodeAssist
        }
      );

      casUpdateVaultAccount(targetId, expectedState, (curAcc) => {
        const wasConfirmedTos = isAccountTosDisabled(curAcc);
        if (refreshedEncrypted) {
          curAcc.encryptedTokens = refreshedEncrypted;
          curAcc.tokenFingerprint = refreshedFingerprint;
          if (activeBundle.rotatedAt) {
            curAcc.tokenRotatedAt = activeBundle.rotatedAt;
          }
        }
        if (fetchedProfile) {
          if (fetchedProfile.email) curAcc.email = fetchedProfile.email;
          if (fetchedProfile.name) curAcc.name = fetchedProfile.name;
          if (fetchedProfile.picture) curAcc.picture = fetchedProfile.picture;
        }
        if (remote.projectId) {
          curAcc.projectId = remote.projectId;
          curAcc.sharedProjectHash = computeSharedProjectHash(remote.projectId);
        }
        if (remote.tier) curAcc.tier = remote.tier;
        if (remote.tierName) curAcc.tierName = remote.tierName;
        if (remote.loadCodeAssistRan) {
          curAcc.tierCheckedAt = Date.now();
        }
        if (remote.healthStatus === 'tos_disabled' || remote.quota?.status === 'tos_disabled') {
          curAcc.quota = remote.quota;
          curAcc.healthStatus = 'tos_disabled';
          curAcc.appealUrl =
            sanitizeHttpsAppealUrl(remote.appealUrl || remote.quota?.appealUrl) || DEFAULT_TOS_APPEAL_URL;
          curAcc.statusMessage = String(
            remote.statusMessage || remote.quota?.statusMessage || ''
          ).trim();
        } else if (wasConfirmedTos) {
          // Control-plane 200 OK (or transient errors) must NEVER auto-clear confirmed tos_disabled.
          const preservedAppeal =
            sanitizeHttpsAppealUrl(curAcc.appealUrl || curAcc.quota?.appealUrl) || DEFAULT_TOS_APPEAL_URL;
          const preservedMessage = String(curAcc.statusMessage || curAcc.quota?.statusMessage || '').trim();
          curAcc.healthStatus = 'tos_disabled';
          curAcc.appealUrl = preservedAppeal;
          curAcc.statusMessage = preservedMessage;
          curAcc.quota = {
            ...(curAcc.quota || {}),
            updatedAt: Number(remote.quota?.updatedAt) || Date.now(),
            status: 'tos_disabled',
            healthStatus: 'tos_disabled',
            reason: curAcc.quota?.reason || 'TOS_VIOLATION',
            appealUrl: preservedAppeal,
            statusMessage: preservedMessage
          };
        } else if (remote.quota?.status === 'ok') {
          curAcc.quota = remote.quota;
          curAcc.healthStatus = 'healthy';
          curAcc.appealUrl = '';
          curAcc.statusMessage = '';
        } else {
          curAcc.quota = remote.quota;
          curAcc.healthStatus = String(remote.healthStatus || remote.quota?.status || 'error');
          curAcc.appealUrl = sanitizeHttpsAppealUrl(remote.appealUrl || remote.quota?.appealUrl);
          curAcc.statusMessage = String(
            remote.statusMessage || remote.quota?.statusMessage || ''
          ).trim();
        }
      });
    } catch (err) {
      const isInvalidGrant = /invalid_grant/i.test(String(err.oauthError || err.message));
      const errStatus = isInvalidGrant ? 'expired' : 'error';
      const errMessage = err.message || String(err);
      casUpdateVaultAccount(targetId, expectedState, (curAcc) => {
        if (isAccountTosDisabled(curAcc)) {
          return;
        }
        curAcc.healthStatus = errStatus;
        curAcc.statusMessage = errMessage;
        curAcc.quota = {
          ...(curAcc.quota || {}),
          updatedAt: Date.now(),
          status: errStatus,
          statusMessage: errMessage,
          groups: curAcc.quota?.groups || []
        };
      });
    }
  };

  const POOL_CONCURRENCY = 4;
  const workerCount = Math.min(POOL_CONCURRENCY, targetIds.length);
  const staggerWorkers = targetIds.length > 4;
  let nextIdx = 0;
  if (workerCount > 0) {
    await Promise.all(
      Array.from({ length: workerCount }, async (_, workerIdx) => {
        if (staggerWorkers && workerIdx > 0) {
          await new Promise((r) => setTimeout(r, 60 * workerIdx));
        }
        while (nextIdx < targetIds.length) {
          const idx = nextIdx;
          nextIdx += 1;
          await refreshSingleTarget(targetIds[idx]);
        }
      })
    );
  }

  return listVaultAccounts({ syncCurrent: false, activeDesktopEmail });
}

async function refreshAccountsQuota(options = {}) {
  const accountId = String(options?.accountId || '').trim();
  const activeDesktopEmail = String(options?.activeDesktopEmail || '').trim();
  const forceAll = Boolean(options?.forceAll);
  if (!accountId) {
    if (inFlightBulkRefresh && !forceAll) {
      const res = await inFlightBulkRefresh;
      if (activeDesktopEmail) {
        return listVaultAccounts({ syncCurrent: false, activeDesktopEmail });
      }
      return res;
    }
    const run = refreshAccountsQuotaImpl({ ...options, forceAll }).finally(() => {
      if (inFlightBulkRefresh === run) inFlightBulkRefresh = null;
    });
    inFlightBulkRefresh = run;
    return run;
  }
  return refreshAccountsQuotaImpl({ ...options, forceAll });
}

const refreshAllAccountsQuota = refreshAccountsQuota;

function convertLiveRendererQuotaToVaultQuota(liveQuota, prevQuota = null) {
  if (!liveQuota || !Array.isArray(liveQuota.groups) || liveQuota.groups.length === 0) {
    return null;
  }
  const gem =
    liveQuota.groups.find(
      (g) => g.id === 'gemini' || (/gemini/i.test(g.zhTitle || g.enTitle || g.displayName || '') && !/argon/i.test(g.displayName || ''))
    ) ||
    liveQuota.groups.find(
      (g) => /gemini|argon/i.test(g.zhTitle || g.enTitle || g.displayName || '')
    );
  const cld = liveQuota.groups.find(
    (g) =>
      g.id === 'third-party' || /claude|gpt/i.test(g.zhTitle || g.enTitle || g.displayName || '')
  );
  const pick = (grp) => {
    if (!grp || !Array.isArray(grp.buckets)) {
      return { p5: null, r5: 0, pw: null, rw: 0, eff: null, fiveHourDisabled: false };
    }
    const b5 = grp.buckets.find((b) => b.isFiveHour) || null;
    const bw = grp.buckets.find((b) => !b.isFiveHour) || null;
    const p5 = b5 && typeof b5.pct === 'number' ? b5.pct : null;
    const pw = bw && typeof bw.pct === 'number' ? bw.pct : null;
    const fiveHourDisabled = Boolean((b5 && b5.disabled) || grp.fiveHourDisabled);
    let eff = null;
    if (fiveHourDisabled && pw !== null) {
      eff = pw <= 2 ? 0 : pw;
    } else if (fiveHourDisabled && pw === null) {
      eff = 0;
    } else if (pw !== null && pw <= 2) {
      eff = 0;
    } else {
      const vals = [p5, pw].filter((v) => typeof v === 'number');
      eff = vals.length > 0 ? Math.min(...vals) : null;
    }
    return {
      p5,
      r5: b5 ? Number(b5.resetMs) || 0 : 0,
      pw,
      rw: bw ? Number(bw.resetMs) || 0 : 0,
      eff,
      fiveHourDisabled
    };
  };
  const g = pick(gem);
  const c = pick(cld);
  const geminiFiveHourDisabled = gem ? g.fiveHourDisabled : Boolean(prevQuota?.geminiFiveHourDisabled);
  const claudeFiveHourDisabled = cld ? c.fiveHourDisabled : Boolean(prevQuota?.claudeFiveHourDisabled);
  return applyQuotaWindowRollover({
    ...(prevQuota || {}),
    updatedAt: Number(liveQuota.updatedAt) || Date.now(),
    status: 'ok',
    statusMessage: '',
    appealUrl: '',
    gemini5hPct: g.p5 !== null ? g.p5 : (prevQuota?.gemini5hPct ?? null),
    gemini5hResetMs: g.p5 !== null ? g.r5 : (prevQuota?.gemini5hResetMs || 0),
    geminiFiveHourDisabled,
    geminiWeekPct: g.pw !== null ? g.pw : (prevQuota?.geminiWeekPct ?? null),
    geminiWeekResetMs: g.pw !== null ? g.rw : (prevQuota?.geminiWeekResetMs || 0),
    geminiEffectivePct: g.eff !== null ? g.eff : (prevQuota?.geminiEffectivePct ?? null),
    claude5hPct: c.p5 !== null ? c.p5 : (prevQuota?.claude5hPct ?? null),
    claude5hResetMs: c.p5 !== null ? c.r5 : (prevQuota?.claude5hResetMs || 0),
    claudeFiveHourDisabled,
    claudeWeekPct: c.pw !== null ? c.pw : (prevQuota?.claudeWeekPct ?? null),
    claudeWeekResetMs: c.pw !== null ? c.rw : (prevQuota?.claudeWeekResetMs || 0),
    claudeEffectivePct: c.eff !== null ? c.eff : (prevQuota?.claudeEffectivePct ?? null),
    fiveHourDisabled: Boolean(geminiFiveHourDisabled || claudeFiveHourDisabled)
  });
}

async function syncLiveDesktopQuota({ activeEmail = '', liveQuota = null } = {}) {
  const hintRaw = String(activeEmail || liveQuota?.accountEmail || '').trim();
  const emailLower = hintRaw !== '__signed_out__' && hintRaw.includes('@') ? hintRaw.toLowerCase() : '';
  if (emailLower && liveQuota && Array.isArray(liveQuota.groups) && liveQuota.groups.length > 0) {
    const vault = readRawVault();
    const acc = vault.accounts.find((a) => a.email && a.email.toLowerCase() === emailLower);
    if (acc) {
      casUpdateVaultAccount(acc.id, null, (curAcc) => {
        if (isAccountTosDisabled(curAcc)) {
          return;
        }
        const merged = convertLiveRendererQuotaToVaultQuota(liveQuota, curAcc.quota);
        if (merged) {
          curAcc.quota = merged;
          if (curAcc.healthStatus === 'error') {
            curAcc.healthStatus = 'healthy';
            curAcc.statusMessage = '';
          }
        }
      });
    }
  }
  return listVaultAccounts({ syncCurrent: false, activeDesktopEmail: hintRaw });
}

async function switchActiveAccount(
  accountId,
  {
    target = 'both',
    outgoingQuota = null,
    closeCliProcesses = false,
    cliPids = null,
    activeDesktopEmail = '',
    requireCleanCli = false
  } = {}
) {
  if (requireCleanCli && !closeCliProcesses && target !== 'cli') {
    const processes = listRunningAgyCliProcesses();
    if (processes.length > 0) {
      return { ok: true, requiresCliConfirmation: true, processes };
    }
  }

  // Always snapshot the currently active account first so manual logins are never lost
  const { sysCred, cliCred } = await syncActiveSystemAccountIntoVault({ enrichRemote: false });

  let closedCliCount = 0;
  if (closeCliProcesses && target !== 'cli') {
    const cliTerm = terminateAgyCliProcesses(cliPids);
    closedCliCount = cliTerm.closedCount || 0;
  }

  const vault = readRawVault();
  if (outgoingQuota && outgoingQuota.accountEmail) {
    const outLower = String(outgoingQuota.accountEmail).trim().toLowerCase();
    const outAcc = vault.accounts.find(
      (a) => a.email && String(a.email).trim().toLowerCase() === outLower
    );
    if (outAcc) {
      const mergedOut = convertLiveRendererQuotaToVaultQuota(outgoingQuota, outAcc.quota);
      if (mergedOut) {
        outAcc.quota = mergedOut;
        outAcc.updatedAt = Date.now();
        writeRawVault(vault);
      }
    }
  }

  const acc = vault.accounts.find((a) => a.id === String(accountId || ''));
  if (!acc) {
    throw new Error('Target account not found in vault');
  }

  const bundle = decryptTokenBundle(acc.encryptedTokens);
  if (!bundle || !bundle.refreshToken) {
    throw new Error('Stored credential for this account is missing or unreadable');
  }

  const expectedSwitchState = {
    tokenFingerprint: acc.tokenFingerprint || '',
    encryptedTokens: acc.encryptedTokens || ''
  };
  let freshBundle = bundle;
  let refreshedSwitchEncrypted = '';
  let refreshedSwitchFp = '';
  if (!freshBundle.accessToken || Number(freshBundle.expiryMs || 0) < Date.now() + 300000) {
    freshBundle = await refreshAccountAccessToken(freshBundle, {
      accountId: acc.id,
      email: acc.email || ''
    });
    refreshedSwitchEncrypted = encryptTokenBundle(freshBundle);
    refreshedSwitchFp = hashTokenFingerprint(freshBundle.refreshToken);
  }

  let switchFetchedProf = null;
  if (!acc.email) {
    try {
      switchFetchedProf = await fetchGoogleUserProfile(freshBundle.accessToken);
      acc.email = switchFetchedProf.email;
      acc.name = switchFetchedProf.name || acc.name;
      acc.picture = switchFetchedProf.picture || acc.picture;
    } catch {}
  }

  let switchOnboardedRemote = null;
  if (!acc.projectId) {
    try {
      switchOnboardedRemote = await pollSingleAccountRemoteState(freshBundle.accessToken, '');
      if (switchOnboardedRemote.projectId) acc.projectId = switchOnboardedRemote.projectId;
      if (switchOnboardedRemote.tier) acc.tier = switchOnboardedRemote.tier;
      if (switchOnboardedRemote.tierName) acc.tierName = switchOnboardedRemote.tierName;
    } catch {}
  }

  casUpdateVaultAccount(acc.id, expectedSwitchState, (curAcc) => {
    if (refreshedSwitchEncrypted) {
      curAcc.encryptedTokens = refreshedSwitchEncrypted;
      curAcc.tokenFingerprint = refreshedSwitchFp;
      if (freshBundle.rotatedAt) {
        curAcc.tokenRotatedAt = freshBundle.rotatedAt;
      }
    }
    if (switchFetchedProf) {
      if (switchFetchedProf.email) curAcc.email = switchFetchedProf.email;
      if (switchFetchedProf.name && !curAcc.name) curAcc.name = switchFetchedProf.name;
      if (switchFetchedProf.picture && !curAcc.picture) curAcc.picture = switchFetchedProf.picture;
    }
    if (switchOnboardedRemote) {
      if (switchOnboardedRemote.projectId) {
        curAcc.projectId = switchOnboardedRemote.projectId;
        curAcc.sharedProjectHash = computeSharedProjectHash(switchOnboardedRemote.projectId);
      }
      if (switchOnboardedRemote.tier && !curAcc.tier) curAcc.tier = switchOnboardedRemote.tier;
      if (switchOnboardedRemote.tierName && !curAcc.tierName) {
        curAcc.tierName = switchOnboardedRemote.tierName;
      }
      if (switchOnboardedRemote.loadCodeAssistRan) {
        curAcc.tierCheckedAt = Date.now();
      }
      if (switchOnboardedRemote.quota?.status === 'ok' && !isAccountTosDisabled(curAcc)) {
        curAcc.quota = switchOnboardedRemote.quota;
      }
    }
    curAcc.lastSwitchedAt = Date.now();
  });

  const tokenPayload = {
    accessToken: freshBundle.accessToken,
    refreshToken: freshBundle.refreshToken,
    expiryMs: freshBundle.expiryMs,
    expiresIn: freshBundle.expiresIn,
    idToken: freshBundle.idToken || '',
    projectId: acc.projectId || '',
    tier: acc.tier || '',
    email: acc.email || '',
    authMethod: 'consumer'
  };

  const cfg = readConfig();
  if (target === 'cli') {
    writeCliCredential(tokenPayload, { forceCreateFile: true });
    const view = await listVaultAccounts({ syncCurrent: false, activeDesktopEmail });
    return { ok: true, target: 'cli', switchedEmail: acc.email, ...view };
  }

  const switchRes = await performHotAccountSwitch(tokenPayload, {
    syncCli: target === 'both',
    savedConsent: acc.consent || null,
    cdpPort: cfg.cdpPort || 9229,
    prevSysCred: sysCred,
    prevCliCred: cliCred
  });

  if (switchRes && (switchRes.syncedProfile || switchRes.liveQuota)) {
    const postVault = readRawVault();
    const postAcc = postVault.accounts.find((a) => a.id === acc.id);
    if (postAcc) {
      let touched = false;
      if (switchRes.syncedProfile) {
        if (switchRes.syncedProfile.picture && switchRes.syncedProfile.picture !== postAcc.picture) {
          postAcc.picture = switchRes.syncedProfile.picture;
          touched = true;
        }
        if (switchRes.syncedProfile.name && !postAcc.name) {
          postAcc.name = switchRes.syncedProfile.name;
          touched = true;
        }
        if (switchRes.syncedProfile.tierName && !postAcc.tierName) {
          postAcc.tierName = switchRes.syncedProfile.tierName;
          touched = true;
        }
      }
      if (switchRes.liveQuota && !isAccountTosDisabled(postAcc)) {
        const mergedTarget = convertLiveRendererQuotaToVaultQuota(switchRes.liveQuota, postAcc.quota);
        if (mergedTarget) {
          postAcc.quota = mergedTarget;
          touched = true;
        }
      }
      if (touched) {
        postAcc.updatedAt = Date.now();
        writeRawVault(postVault);
      }
    }
  }

  const view = await listVaultAccounts({ syncCurrent: false, activeDesktopEmail: acc.email });
  return {
    ...switchRes,
    target,
    switchedEmail: acc.email,
    closedCliCount,
    ...view
  };
}

async function clearAccountTosDisabled(accountId, options = {}) {
  const cleanId = String(accountId || '').trim();
  if (!cleanId) {
    throw new Error('Account ID is required');
  }

  const vault = readRawVault();
  const acc = vault.accounts.find((a) => a.id === cleanId);
  if (!acc) {
    throw new Error('Account not found');
  }

  const hasTosMarker = Boolean(
    acc.healthStatus === 'tos_disabled' ||
      acc.quota?.status === 'tos_disabled' ||
      acc.quota?.healthStatus === 'tos_disabled'
  );

  if (hasTosMarker) {
    casUpdateVaultAccount(cleanId, null, (curAcc) => {
      curAcc.healthStatus = 'healthy';
      curAcc.appealUrl = '';
      curAcc.statusMessage = '';
      curAcc.tosClearedAt = Date.now();
      if (curAcc.quota && typeof curAcc.quota === 'object') {
        const hasValidGroups = Array.isArray(curAcc.quota.groups) && curAcc.quota.groups.length > 0;
        if (
          curAcc.quota.status === 'tos_disabled' ||
          curAcc.quota.healthStatus === 'tos_disabled'
        ) {
          curAcc.quota = hasValidGroups
            ? {
                ...curAcc.quota,
                status: 'ok',
                healthStatus: 'healthy',
                reason: '',
                appealUrl: '',
                statusMessage: ''
              }
            : null;
        }
      }
    });
  }

  if (options?.refreshAfter === true) {
    const refreshed = await refreshAccountsQuota({
      accountId: cleanId,
      activeDesktopEmail: options?.activeDesktopEmail || ''
    });
    return { cleared: hasTosMarker, wasTosDisabled: hasTosMarker, accountId: cleanId, ...refreshed };
  }

  const view = await listVaultAccounts({
    syncCurrent: false,
    activeDesktopEmail: options?.activeDesktopEmail || ''
  });
  return { cleared: hasTosMarker, wasTosDisabled: hasTosMarker, accountId: cleanId, ...view };
}

function updateAccountMetadata(accountId, patch = {}, options = {}) {
  const vault = readRawVault();
  const acc = vault.accounts.find((a) => a.id === String(accountId || ''));
  if (!acc) {
    throw new Error('Account not found');
  }
  if ('label' in patch) {
    acc.label = String(patch.label || '').trim().slice(0, 32);
  }
  if ('disabled' in patch) {
    acc.disabled = Boolean(patch.disabled);
  }
  acc.updatedAt = Date.now();
  writeRawVault(vault);
  return listVaultAccounts({
    syncCurrent: false,
    activeDesktopEmail: options?.activeDesktopEmail || ''
  });
}

function deleteVaultAccount(accountId, options = {}) {
  const vault = readRawVault();
  const targetId = String(accountId || '');
  const removedAcc = vault.accounts.find((a) => a.id === targetId) || null;
  const before = vault.accounts.length;
  vault.accounts = vault.accounts.filter((a) => a.id !== targetId);
  if (vault.accounts.length !== before) {
    writeRawVault(vault);
    removeOAuthRecoveryEntry({ accountId: targetId, email: removedAcc?.email || '' });
  }
  return listVaultAccounts({
    syncCurrent: false,
    activeDesktopEmail: options?.activeDesktopEmail || ''
  });
}

function exportVaultBackup({ includeTokens = false } = {}) {
  const vault = readRawVault();
  const exported = vault.accounts.map((acc) => {
    const item = {
      email: acc.email || '',
      name: acc.name || '',
      picture: acc.picture || '',
      label: acc.label || '',
      tier: acc.tier || '',
      tierName: acc.tierName || '',
      projectId: acc.projectId || ''
    };
    if (includeTokens) {
      const bundle = decryptTokenBundle(acc.encryptedTokens);
      if (bundle?.refreshToken) {
        item.refresh_token = bundle.refreshToken;
      }
    }
    return item;
  });

  return {
    format: 'agy-plus-accounts-v1',
    includesCredentials: Boolean(includeTokens),
    exportedAt: new Date().toISOString(),
    accounts: exported
  };
}

module.exports = {
  VAULT_FILE,
  OAUTH_RECOVERY_FILE,
  DEFAULT_TOS_APPEAL_URL,
  CLOUD_CODE_HOSTS,
  CLOUD_CODE_QUOTA_HOSTS,
  CLOUD_CODE_ASSIST_HOSTS,
  resolveCloudCodeHostsForVerb,
  readRawVault,
  writeRawVault,
  backupCorruptVaultSync,
  readOAuthRecoveryLog,
  recordOAuthRecoveryEntry,
  replayOAuthRecoveryLog,
  resolveOAuthClient,
  DEFAULT_HOST_VERSION_FALLBACK,
  resolveDefaultHostVersionFallback,
  getInstalledAntigravityVersion,
  requestHttpsViaHttpConnectProxy,
  clearProxyKeepAlivePool,
  getProxyPoolStats,
  pollSingleAccountRemoteState,
  normalizeTierLabel,
  normalizeThinkingLevelValue,
  sanitizeHttpsAppealUrl,
  isLikelyAppealOrValidationUrl,
  classifyUpstreamForbiddenError,
  isLegacyMisclassifiedTosRecord,
  isAccountTosDisabled,
  clearAccountTosDisabled,
  computeSharedProjectHash,
  casUpdateVaultAccount,
  encryptTokenBundle,
  decryptTokenBundle,
  scoreAccountCandidate,
  scoreAccountForPool,
  recommendBestAccountsByPool,
  getAccountsDueWeeklyCatchup,
  computeSmartRecommendation,
  normalizeCloudQuotaSummary,
  applyQuotaWindowRollover,
  toPublicAccountView,
  syncActiveSystemAccountIntoVault,
  listVaultAccounts,
  startOAuthLoginSession,
  getOAuthSessionStatus,
  cancelOAuthLoginSession,
  completeManualOAuthOrImport,
  refreshAccountsQuota,
  refreshAllAccountsQuota,
  syncLiveDesktopQuota,
  switchActiveAccount,
  updateAccountMetadata,
  deleteVaultAccount,
  exportVaultBackup
};
