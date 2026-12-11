const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const https = require('https');
const net = require('net');
const os = require('os');
const path = require('path');
const { fileURLToPath } = require('url');
const { spawn, execFile, execFileSync } = require('child_process');
const { discoverInspectablePages } = require('./cdp-client');

function isExistingFile(filePath) {
  if (!filePath) return false;
  try {
    return fs.existsSync(filePath) && fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function expandWindowsEnvVars(rawPath) {
  return String(rawPath || '').replace(/%([^%]+)%/g, (full, name) => {
    const val = process.env[name];
    return val !== undefined ? val : full;
  });
}

function normalizeRegistryExeValue(rawValue) {
  let cleaned = String(rawValue || '').trim();
  if (!cleaned) return '';
  cleaned = cleaned.replace(/,\s*-?\d+\s*$/, '').trim();
  cleaned = cleaned.replace(/^"+|"+$/g, '').trim();
  return expandWindowsEnvVars(cleaned);
}

const SHALLOW_SCAN_SKIP_DIRS = new Set([
  'windows',
  'system volume information',
  '$recycle.bin',
  'recovery',
  'perflogs',
  'node_modules',
  'msocache',
  'boot'
]);

function scanDriveForAntigravity(driveRoot, addCandidate, deadlineMs) {
  try {
    if (!fs.existsSync(driveRoot)) return;
  } catch {
    return;
  }

  addCandidate(path.join(driveRoot, 'Antigravity.exe'));

  let level1 = [];
  try {
    level1 = fs.readdirSync(driveRoot, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry1 of level1) {
    if (Date.now() > deadlineMs) break;
    if (!entry1 || !entry1.isDirectory()) continue;
    const name1 = entry1.name;
    if (!name1 || name1.startsWith('.') || name1.startsWith('$')) continue;
    if (SHALLOW_SCAN_SKIP_DIRS.has(name1.toLowerCase())) continue;

    const dir1 = path.join(driveRoot, name1);
    addCandidate(path.join(dir1, 'Antigravity.exe'));

    let level2 = [];
    try {
      level2 = fs.readdirSync(dir1, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry2 of level2) {
      if (Date.now() > deadlineMs) break;
      if (!entry2 || !entry2.isDirectory()) continue;
      const name2 = entry2.name;
      if (!name2 || name2.startsWith('.') || name2.startsWith('$')) continue;
      if (SHALLOW_SCAN_SKIP_DIRS.has(name2.toLowerCase())) continue;

      const dir2 = path.join(dir1, name2);
      addCandidate(path.join(dir2, 'Antigravity.exe'));
    }
  }
}

function probeWindowsAntigravityInstallPaths() {
  if (process.platform !== 'win32') return [];

  const found = [];
  const seen = new Set();
  const addCandidate = (candidatePath) => {
    const normalized = String(candidatePath || '').trim();
    if (!normalized) return;
    const resolved = path.resolve(normalized);
    const key = resolved.toLowerCase();
    if (seen.has(key)) return;
    if (isExistingFile(resolved)) {
      seen.add(key);
      found.push(resolved);
    }
  };

  const regOpts = {
    encoding: 'utf8',
    timeout: 1200,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'ignore']
  };

  const appPathKeys = [
    'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\Antigravity.exe',
    'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\Antigravity.exe'
  ];
  for (const regKey of appPathKeys) {
    try {
      const out = execFileSync('reg.exe', ['query', regKey, '/ve'], regOpts);
      for (const line of String(out || '').split(/\r?\n/)) {
        const m = line.match(/REG_(?:EXPAND_)?SZ\s+(.+)$/i);
        if (m && m[1]) {
          addCandidate(normalizeRegistryExeValue(m[1]));
        }
      }
    } catch {}
  }

  const uninstallRoots = [
    'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
    'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
    'HKLM\\Software\\WOW6432Node\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall'
  ];

  const extractCandidatesFromRegOutput = (regOutput) => {
    const matchedSubkeys = [];
    for (const rawLine of String(regOutput || '').split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      if (/^HKEY_/i.test(line)) {
        matchedSubkeys.push(line);
        continue;
      }
      const iconMatch = line.match(/^DisplayIcon\s+REG_(?:EXPAND_)?SZ\s+(.+)$/i);
      if (iconMatch && iconMatch[1]) {
        const exe = normalizeRegistryExeValue(iconMatch[1]);
        if (/antigravity\.exe$/i.test(exe)) {
          addCandidate(exe);
        }
        continue;
      }
      const locMatch = line.match(/^InstallLocation\s+REG_(?:EXPAND_)?SZ\s+(.+)$/i);
      if (locMatch && locMatch[1]) {
        const dir = normalizeRegistryExeValue(locMatch[1]);
        if (dir) {
          addCandidate(path.join(dir, 'Antigravity.exe'));
        }
        continue;
      }
      const uninstMatch = line.match(/^UninstallString\s+REG_(?:EXPAND_)?SZ\s+(.+)$/i);
      if (uninstMatch && uninstMatch[1]) {
        const rawUninst = String(uninstMatch[1]).trim();
        const exeToken = rawUninst.startsWith('"')
          ? rawUninst.slice(1, rawUninst.indexOf('"', 1))
          : rawUninst.split(/\s+/)[0];
        const uninstExe = normalizeRegistryExeValue(exeToken);
        if (uninstExe) {
          addCandidate(path.join(path.dirname(uninstExe), 'Antigravity.exe'));
        }
      }
    }
    return matchedSubkeys;
  };

  const visitedSubkeys = new Set();
  for (const root of uninstallRoots) {
    try {
      const out = execFileSync('reg.exe', ['query', root, '/s', '/f', 'Antigravity'], regOpts);
      const subkeys = extractCandidatesFromRegOutput(out);
      for (const subkey of subkeys.slice(0, 6)) {
        const subLower = subkey.toLowerCase();
        if (visitedSubkeys.has(subLower)) continue;
        visitedSubkeys.add(subLower);
        try {
          const detailOut = execFileSync('reg.exe', ['query', subkey], {
            ...regOpts,
            timeout: 1000
          });
          extractCandidatesFromRegOutput(detailOut);
        } catch {}
      }
    } catch {}
  }

  const scanDeadline = Date.now() + 1500;
  for (const driveRoot of ['D:\\', 'E:\\', 'F:\\']) {
    if (Date.now() > scanDeadline) break;
    scanDriveForAntigravity(driveRoot, addCandidate, scanDeadline);
  }

  return found;
}

function resolveAntigravityBinary(configuredPath) {
  if (configuredPath && isExistingFile(configuredPath)) {
    return configuredPath;
  }

  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || '';
    const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
    const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';

    const winCandidates = [
      path.join(localAppData, 'Programs', 'Antigravity', 'Antigravity.exe'),
      path.join(localAppData, 'Programs', 'antigravity', 'Antigravity.exe'),
      path.join(localAppData, 'Antigravity', 'Antigravity.exe'),
      path.join(programFiles, 'Antigravity', 'Antigravity.exe'),
      path.join(programFilesX86, 'Antigravity', 'Antigravity.exe')
    ];

    for (const candidate of winCandidates) {
      if (candidate && isExistingFile(candidate)) {
        return candidate;
      }
    }

    const probedPaths = probeWindowsAntigravityInstallPaths();
    for (const candidate of probedPaths) {
      if (candidate && isExistingFile(candidate)) {
        return candidate;
      }
    }
  } else if (process.platform === 'darwin') {
    const macCandidates = [
      '/Applications/Antigravity.app/Contents/MacOS/Antigravity',
      path.join(os.homedir(), 'Applications', 'Antigravity.app', 'Contents', 'MacOS', 'Antigravity')
    ];
    for (const candidate of macCandidates) {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  } else {
    const linuxCandidates = [
      '/usr/bin/antigravity',
      '/usr/local/bin/antigravity',
      '/opt/Antigravity/antigravity',
      path.join(os.homedir(), '.local', 'bin', 'antigravity')
    ];
    for (const candidate of linuxCandidates) {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  }

  return '';
}

let cachedSystemProxyDetails = { value: null, expiresAt: 0 };

const REQUIRED_NO_PROXY_ENTRIES = ['localhost', '127.0.0.1', '::1', '127.0.0.0/8'];
const COMMON_LOCAL_PROXY_PORTS = [7897, 7890, 7891, 10808, 10809, 2080, 17890, 8889];

function mergeNoProxy(existing = '') {
  const parts = String(existing || '')
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const seen = new Set(parts.map((s) => s.toLowerCase()));
  for (const entry of REQUIRED_NO_PROXY_ENTRIES) {
    if (!seen.has(entry.toLowerCase())) {
      parts.push(entry);
      seen.add(entry.toLowerCase());
    }
  }
  return parts.join(',');
}

function normalizeProxyServerToken(rawServer) {
  let raw = String(rawServer || '').trim();
  if (!raw) return '';
  if (raw.includes(';')) {
    const httpMatch = raw.match(/https?=\s*([^;]+)/i);
    if (httpMatch) {
      raw = httpMatch[1].trim();
    } else {
      const socksMatch = raw.match(/socks=\s*([^;]+)/i);
      if (socksMatch) raw = `socks5://${socksMatch[1].trim().replace(/^socks5?:\/\//i, '')}`;
    }
  }
  if (!raw) return '';
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
    raw = `http://${raw}`;
  }
  return raw.replace(/\/+$/, '');
}

function parseWindowsProxyRegistryDetails(regOutput) {
  const text = String(regOutput || '');
  const enableMatch = text.match(/ProxyEnable\s+REG_DWORD\s+(0x[0-9a-f]+|\d+)/i);
  const enabled = enableMatch ? Number(enableMatch[1]) !== 0 : true;
  const serverMatch = text.match(/ProxyServer\s+REG_SZ\s+([^\r\n]+)/i);
  const pacMatch = text.match(/AutoConfigURL\s+REG_(?:EXPAND_)?SZ\s+([^\r\n]+)/i);
  const savedProxyUrl = serverMatch && serverMatch[1] ? normalizeProxyServerToken(serverMatch[1]) : '';
  const pacUrl = pacMatch && pacMatch[1] ? pacMatch[1].trim() : '';
  return {
    enabled: Boolean(enabled && savedProxyUrl),
    proxyUrl: enabled ? savedProxyUrl : '',
    savedProxyUrl,
    pacUrl
  };
}

function parseWindowsProxyRegistryOutput(regOutput) {
  return parseWindowsProxyRegistryDetails(regOutput).proxyUrl;
}

function parseMacScutilProxyOutput(scutilOutput) {
  const text = String(scutilOutput || '');
  const getVal = (key) => {
    const m = text.match(new RegExp(`^\\s*${key}\\s*:\\s*(.+)$`, 'mi'));
    return m && m[1] ? m[1].trim() : '';
  };
  const httpEnable = getVal('HTTPEnable') === '1';
  const httpProxy = getVal('HTTPProxy');
  const httpPort = getVal('HTTPPort');
  const httpsEnable = getVal('HTTPSEnable') === '1';
  const httpsProxy = getVal('HTTPSProxy');
  const httpsPort = getVal('HTTPSPort');
  const pacEnable = getVal('ProxyAutoConfigEnable') === '1';
  const pacUrl = pacEnable ? getVal('ProxyAutoConfigURLString') : '';

  let proxyUrl = '';
  if (httpEnable && httpProxy && httpPort) {
    proxyUrl = `http://${httpProxy}:${httpPort}`;
  } else if (httpsEnable && httpsProxy && httpsPort) {
    proxyUrl = `http://${httpsProxy}:${httpsPort}`;
  }
  return {
    enabled: Boolean(proxyUrl),
    proxyUrl,
    pacUrl
  };
}

function inspectSystemProxyDetails({ bypassCache = false } = {}) {
  const envProxyUrl = normalizeProxyServerToken(
    process.env.HTTP_PROXY ||
      process.env.http_proxy ||
      process.env.HTTPS_PROXY ||
      process.env.https_proxy ||
      ''
  );
  const now = Date.now();
  if (!bypassCache && cachedSystemProxyDetails.value && now < cachedSystemProxyDetails.expiresAt) {
    return { ...cachedSystemProxyDetails.value, envProxyUrl };
  }

  let systemProxyUrl = '';
  let savedWinProxyServer = '';
  let pacUrl = '';

  if (process.platform === 'win32') {
    try {
      const output = execFileSync(
        'reg.exe',
        ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings'],
        { encoding: 'utf8', timeout: 1500, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }
      );
      const details = parseWindowsProxyRegistryDetails(output);
      systemProxyUrl = details.proxyUrl;
      savedWinProxyServer = details.savedProxyUrl;
      pacUrl = details.pacUrl;
    } catch {}
  } else if (process.platform === 'darwin') {
    try {
      const output = execFileSync('scutil', ['--proxy'], {
        encoding: 'utf8',
        timeout: 1500,
        stdio: ['ignore', 'pipe', 'ignore']
      });
      const details = parseMacScutilProxyOutput(output);
      systemProxyUrl = details.proxyUrl;
      pacUrl = details.pacUrl;
    } catch {}
  }

  const snap = { systemProxyUrl, savedWinProxyServer, pacUrl };
  cachedSystemProxyDetails = { value: snap, expiresAt: now + 3000 };
  return { ...snap, envProxyUrl };
}

function detectSystemProxyUrl() {
  const details = inspectSystemProxyDetails();
  return details.envProxyUrl || details.systemProxyUrl || '';
}

function resolveActiveProxyUrl(configuredProxyUrl) {
  if (configuredProxyUrl && String(configuredProxyUrl).trim()) {
    return normalizeProxyServerToken(configuredProxyUrl);
  }
  return detectSystemProxyUrl();
}

function parseProxyHostPort(proxyUrl) {
  const normalized = normalizeProxyServerToken(proxyUrl);
  if (!normalized) return null;
  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname;
    const port = Number(parsed.port) || (parsed.protocol === 'https:' ? 443 : 80);
    if (!host || !Number.isInteger(port) || port < 1 || port > 65535) return null;
    return { url: normalized, host, port };
  } catch {
    return null;
  }
}

function probeTcpEndpoint(host, port, timeoutMs = 260) {
  return new Promise((resolve) => {
    const h = String(host || '').trim();
    const p = Number(port);
    if (!h || !Number.isInteger(p) || p < 1 || p > 65535) {
      resolve({ reachable: false, latencyMs: 0 });
      return;
    }
    const start = Date.now();
    let settled = false;
    const sock = net.connect({ host: h, port: p });
    const done = (reachable) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        sock.destroy();
      } catch {}
      resolve({ reachable, latencyMs: Math.max(0, Date.now() - start) });
    };
    const timer = setTimeout(() => done(false), Math.max(80, Number(timeoutMs) || 260));
    if (typeof timer.unref === 'function') timer.unref();
    sock.once('connect', () => done(true));
    sock.once('error', () => done(false));
  });
}

async function detectLocalProxies(extraUrls = [], options = {}) {
  const timeoutMs = Math.max(80, Number(options.timeoutMs) || 220);
  const probeFn = typeof options._probe === 'function' ? options._probe : probeTcpEndpoint;
  const candidates = [];
  const seen = new Set();

  const addCandidate = (rawUrl) => {
    const parsed = parseProxyHostPort(rawUrl);
    if (!parsed) return;
    const key = `${parsed.host.toLowerCase()}:${parsed.port}`;
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push(parsed);
  };

  for (const extra of Array.isArray(extraUrls) ? extraUrls : []) {
    if (extra) addCandidate(extra);
  }
  for (const port of COMMON_LOCAL_PROXY_PORTS) {
    addCandidate(`http://127.0.0.1:${port}`);
  }

  const results = await Promise.all(
    candidates.map(async (item) => {
      const res = await Promise.resolve(probeFn(item.host, item.port, timeoutMs));
      if (res && res.reachable) {
        return {
          url: item.url,
          host: item.host,
          port: item.port,
          latencyMs: Number(res.latencyMs) || 0
        };
      }
      return null;
    })
  );

  return results.filter(Boolean);
}

async function inspectProxyRuntimeHealth(config = {}, options = {}) {
  const bypassCache = options.bypassCache !== false;
  const probeFn = typeof options._probe === 'function' ? options._probe : probeTcpEndpoint;
  const sys =
    typeof options._inspectSystem === 'function'
      ? options._inspectSystem()
      : inspectSystemProxyDetails({ bypassCache });
  const configuredProxyUrl = normalizeProxyServerToken(config && config.proxyUrl);
  const disableProxy = Boolean(config && config.disableProxy);

  let activeProxyUrl = '';
  let activeProxySource = 'none';
  if (disableProxy) {
    activeProxySource = 'disabled';
  } else if (configuredProxyUrl) {
    activeProxyUrl = configuredProxyUrl;
    activeProxySource = 'config';
  } else if (sys.envProxyUrl) {
    activeProxyUrl = sys.envProxyUrl;
    activeProxySource = 'env';
  } else if (sys.systemProxyUrl) {
    activeProxyUrl = sys.systemProxyUrl;
    activeProxySource = 'system';
  }

  let reachable = null;
  let latencyMs = 0;
  if (activeProxyUrl) {
    const parsed = parseProxyHostPort(activeProxyUrl);
    if (parsed) {
      const probe = await Promise.resolve(
        probeFn(parsed.host, parsed.port, Number(options.timeoutMs) || 260)
      );
      reachable = Boolean(probe && probe.reachable);
      latencyMs = Number(probe && probe.latencyMs) || 0;
    } else {
      reachable = false;
    }
  }

  let detectedLocalProxies = [];
  if (options.probeCommon) {
    detectedLocalProxies = await detectLocalProxies([sys.savedWinProxyServer, configuredProxyUrl], {
      timeoutMs: Number(options.timeoutMs) || 220,
      _probe: probeFn
    });
  }

  return {
    configuredProxyUrl,
    systemProxyUrl: sys.systemProxyUrl || '',
    envProxyUrl: sys.envProxyUrl || '',
    savedWinProxyServer: sys.savedWinProxyServer || '',
    pacUrl: sys.pacUrl || '',
    activeProxyUrl,
    activeProxySource,
    reachable,
    latencyMs,
    detectedLocalProxies
  };
}

const LOOPBACK_PROXY_BYPASS_LIST = 'localhost;127.0.0.1;127.0.0.0/8;[::1];<local>';

function buildLaunchFlags(config) {
  const flags = [`--remote-debugging-port=${config.cdpPort}`];
  const activeProxy =
    config && config.disableProxy ? '' : resolveActiveProxyUrl(config && config.proxyUrl);
  if (activeProxy) {
    flags.push(`--proxy-server=${activeProxy}`);
    flags.push(`--proxy-bypass-list=${LOOPBACK_PROXY_BYPASS_LIST}`);
  }
  return flags;
}

function launchAntigravityClient(binaryPath, config) {
  const flags = buildLaunchFlags(config);
  const activeProxy =
    config && config.disableProxy ? '' : resolveActiveProxyUrl(config && config.proxyUrl);

  const childEnv = { ...process.env };
  if (activeProxy) {
    childEnv.HTTP_PROXY = activeProxy;
    childEnv.HTTPS_PROXY = activeProxy;
    childEnv.http_proxy = activeProxy;
    childEnv.https_proxy = activeProxy;
    childEnv.ALL_PROXY = activeProxy;
    childEnv.all_proxy = activeProxy;
    const mergedNoProxy = mergeNoProxy(childEnv.NO_PROXY || childEnv.no_proxy || '');
    childEnv.NO_PROXY = mergedNoProxy;
    childEnv.no_proxy = mergedNoProxy;
  }

  const child = spawn(binaryPath, flags, {
    detached: true,
    stdio: 'ignore',
    env: childEnv
  });
  child.unref();
  return { binaryPath, flags, activeProxy };
}

function runTempPowerShellScript(scriptContent, envOverrides = {}, timeoutMs = 8000) {
  const unique = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const tmpFile = path.join(os.tmpdir(), `agyplus-ps-${unique}.ps1`);
  try {
    fs.writeFileSync(tmpFile, `\ufeff${scriptContent}`, 'utf8');
    return execFileSync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', tmpFile],
      {
        env: { ...process.env, ...envOverrides },
        encoding: 'utf8',
        windowsHide: true,
        timeout: timeoutMs,
        stdio: ['ignore', 'pipe', 'ignore']
      }
    );
  } finally {
    try {
      fs.unlinkSync(tmpFile);
    } catch {}
  }
}

function execFileAsync(file, args = [], options = {}) {
  return new Promise((resolve, reject) => {
    execFile(
      file,
      args,
      {
        encoding: 'utf8',
        windowsHide: true,
        maxBuffer: 4 * 1024 * 1024,
        ...options
      },
      (err, stdout) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(String(stdout || ''));
      }
    );
  });
}

async function runTempPowerShellScriptAsync(scriptContent, envOverrides = {}, timeoutMs = 8000) {
  const unique = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const tmpFile = path.join(os.tmpdir(), `agyplus-ps-${unique}.ps1`);
  try {
    await fs.promises.writeFile(tmpFile, `\ufeff${scriptContent}`, 'utf8');
    return await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', tmpFile],
      {
        env: { ...process.env, ...envOverrides },
        timeout: timeoutMs
      }
    );
  } finally {
    try {
      await fs.promises.unlink(tmpFile);
    } catch {}
  }
}

function hasRemoteDebuggingPortFlag(commandLine) {
  return /(?:^|\s)--remote-debugging-port(?:=|\s|$)/i.test(String(commandLine || ''));
}

function hasProxyServerFlag(commandLine) {
  return /(?:^|\s)--proxy-server(?:=|\s|$)/i.test(String(commandLine || ''));
}

function readHostBinaryStamp(binaryPath = '') {
  const effectiveBinary = String(binaryPath || '').trim() || resolveAntigravityBinary('');
  if (!effectiveBinary) {
    return { exists: false, binaryPath: '', mtimeMs: 0, size: 0, stamp: '' };
  }
  try {
    const st = fs.statSync(effectiveBinary);
    if (!st.isFile()) {
      return { exists: false, binaryPath: effectiveBinary, mtimeMs: 0, size: 0, stamp: '' };
    }
    const mtimeMs = Math.round(Number(st.mtimeMs) || 0);
    const size = Number(st.size) || 0;
    return {
      exists: true,
      binaryPath: effectiveBinary,
      mtimeMs,
      size,
      stamp: `${mtimeMs}:${size}`
    };
  } catch {
    return { exists: false, binaryPath: effectiveBinary, mtimeMs: 0, size: 0, stamp: '' };
  }
}

function resolveHostPendingUpdateDirs(platform = process.platform) {
  const home = os.homedir();
  if (platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    return [path.join(localAppData, 'antigravity-updater', 'pending')];
  }
  if (platform === 'darwin') {
    return [
      path.join(home, 'Library', 'Caches', 'antigravity-updater', 'pending'),
      path.join(home, 'Library', 'Caches', 'com.google.antigravity.ShipIt')
    ];
  }
  const xdgCache = process.env.XDG_CACHE_HOME || path.join(home, '.cache');
  return [path.join(xdgCache, 'antigravity-updater', 'pending')];
}

function inspectHostPendingUpdate(options = {}) {
  const platform = options.platform || process.platform;
  const dirs = Array.isArray(options.pendingDirs)
    ? options.pendingDirs
    : resolveHostPendingUpdateDirs(platform);

  for (const dir of dirs) {
    if (!dir) continue;
    try {
      if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) continue;
      const updateInfoPath = path.join(dir, 'update-info.json');
      if (fs.existsSync(updateInfoPath) && fs.statSync(updateInfoPath).isFile()) {
        const infoStat = fs.statSync(updateInfoPath);
        let fileName = '';
        let sha512 = '';
        try {
          const parsed = JSON.parse(fs.readFileSync(updateInfoPath, 'utf8'));
          if (parsed && typeof parsed === 'object') {
            fileName = String(parsed.fileName || '').trim();
            sha512 = String(parsed.sha512 || '').trim();
          }
        } catch {}
        const mtimeMs = Math.round(Number(infoStat.mtimeMs) || 0);
        const stamp = sha512
          ? `sha512:${sha512.slice(0, 24)}`
          : `info:${fileName || 'pending'}:${mtimeMs}:${Number(infoStat.size) || 0}`;
        return {
          hasPending: true,
          pendingDir: dir,
          fileName,
          sha512,
          mtimeMs,
          stamp
        };
      }

      const entries = fs.readdirSync(dir, { withFileTypes: true });
      const candidates = [];
      for (const entry of entries) {
        if (!entry || !entry.isFile()) continue;
        if (!/\.(?:exe|dmg|zip|pkg|appimage|deb|rpm|nupkg)$/i.test(entry.name)) continue;
        const full = path.join(dir, entry.name);
        try {
          const st = fs.statSync(full);
          if (st.size > 0) {
            candidates.push({
              name: entry.name,
              mtimeMs: Math.round(Number(st.mtimeMs) || 0),
              size: Number(st.size) || 0
            });
          }
        } catch {}
      }
      if (candidates.length > 0) {
        candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
        const latest = candidates[0];
        return {
          hasPending: true,
          pendingDir: dir,
          fileName: latest.name,
          sha512: '',
          mtimeMs: latest.mtimeMs,
          stamp: `file:${latest.name}:${latest.mtimeMs}:${latest.size}`
        };
      }
    } catch {}
  }

  return {
    hasPending: false,
    pendingDir: dirs[0] || '',
    fileName: '',
    sha512: '',
    mtimeMs: 0,
    stamp: ''
  };
}

const HOST_UPDATER_IGNORED_EXECUTABLES = new Set([
  'node',
  'node.exe',
  'powershell',
  'powershell.exe',
  'pwsh',
  'pwsh.exe',
  'cmd',
  'cmd.exe',
  'wmic',
  'wmic.exe',
  'tasklist',
  'tasklist.exe',
  'conhost',
  'conhost.exe',
  'ps',
  'sh',
  'bash',
  'zsh',
  'dash',
  'grep',
  'rg',
  'rg.exe',
  'findstr',
  'findstr.exe'
]);

const DIRECT_UPDATER_EXE_RE =
  /^antigravity-(?:x64|arm64|ia32|x86|win32|setup|installer|updater)(?:[-._a-z0-9]+)?(?:\.exe)?$|^antigravity(?:user)?setup(?:[-._a-z0-9]+)?(?:\.exe)?$|^antigravity[_-]?updater(?:\.exe)?$|^uninstall\s+antigravity(?:\.exe)?$/i;

const AMBIGUOUS_UPDATER_EXE_RE =
  /^(?:installer|setup|update|au_|un_a|nsis[_-]?installer)(?:\.exe)?$/i;

function isHostUpdaterProcessRow(row, platform = process.platform) {
  if (!row || typeof row !== 'object') return false;
  const pid = Number(row.pid);
  if (Number.isInteger(pid) && pid > 0 && (pid === process.pid || pid === process.ppid)) {
    return false;
  }

  const rawName = String(row.name || '').trim();
  const rawExe = String(row.exePath || '').trim();
  const rawCmd = String(row.commandLine || '').trim();
  const inferredExe = rawExe || extractLeadingExecutableFromCommandLine(rawCmd);
  const baseName = String(rawName || (inferredExe ? path.basename(inferredExe) : ''))
    .trim()
    .toLowerCase();

  if (!baseName) return false;
  if (HOST_UPDATER_IGNORED_EXECUTABLES.has(baseName)) return false;
  if (/agy[-_]?plus/i.test(baseName) || /agy[-_]?plus/i.test(rawExe)) return false;

  const isInUpdaterDir = /[\\/]antigravity-updater(?:[\\/]|$)/i.test(inferredExe);
  if ((baseName === 'antigravity.exe' || baseName === 'antigravity') && !isInUpdaterDir) {
    return false;
  }

  if (isInUpdaterDir) {
    return true;
  }

  if (DIRECT_UPDATER_EXE_RE.test(baseName)) {
    return true;
  }

  const contextText = `${inferredExe} ${rawCmd}`;
  if (
    platform === 'win32' &&
    AMBIGUOUS_UPDATER_EXE_RE.test(baseName) &&
    /antigravity/i.test(contextText) &&
    !/agy[-_]?plus/i.test(contextText)
  ) {
    return true;
  }

  if (platform === 'darwin' && baseName === 'shipit' && /antigravity/i.test(contextText)) {
    return true;
  }

  if (
    platform !== 'win32' &&
    /antigravity/i.test(baseName) &&
    /(?:^|\s)--updated(?:\s|$)/i.test(rawCmd)
  ) {
    return true;
  }

  return false;
}

function queryWindowsProcessDetailsByPids(pids) {
  const validPids = (Array.isArray(pids) ? pids : [])
    .map((p) => Number(p))
    .filter((p) => Number.isInteger(p) && p > 0 && p !== process.pid && p !== process.ppid)
    .slice(0, 32);
  if (validPids.length === 0) return [];

  const psScript = [
    '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
    "$ErrorActionPreference = 'Stop'",
    '$rawPids = [string]$env:AGYPLUS_TARGET_PIDS',
    '$ids = @()',
    'foreach ($item in ($rawPids -split ",")) {',
    '  $n = 0',
    '  if ([int]::TryParse($item.Trim(), [ref]$n) -and $n -gt 0) { $ids += $n }',
    '}',
    'if ($ids.Count -eq 0) { Write-Output "[]"; exit 0 }',
    '$filter = ($ids | ForEach-Object { "ProcessId=$_" }) -join " OR "',
    '$procs = @(Get-CimInstance Win32_Process -Filter $filter | ForEach-Object {',
    '  [PSCustomObject]@{',
    '    pid = [int]$_.ProcessId',
    '    name = [string]$_.Name',
    '    exePath = [string]$_.ExecutablePath',
    '    commandLine = [string]$_.CommandLine',
    '  }',
    '})',
    'if ($procs.Count -eq 0) { Write-Output "[]" } else { Write-Output ($procs | ConvertTo-Json -Compress) }'
  ].join('\n');

  try {
    const raw = String(
      runTempPowerShellScript(psScript, { AGYPLUS_TARGET_PIDS: validPids.join(',') }, 5000) || ''
    ).trim();
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    return rows.filter((r) => r && Number.isInteger(Number(r.pid)) && Number(r.pid) > 0);
  } catch {
    return [];
  }
}

function listRunningHostUpdaterProcesses(options = {}) {
  const platform = options.platform || process.platform;
  if (typeof options._listProcesses === 'function') {
    try {
      const rows = options._listProcesses() || [];
      return rows.filter((row) => isHostUpdaterProcessRow(row, platform));
    } catch {
      return [];
    }
  }

  if (platform === 'win32') {
    const excludedPids = new Set([process.pid, process.ppid]);
    try {
      const csvOut = execFileSync('tasklist.exe', ['/FO', 'CSV', '/NH'], {
        encoding: 'utf8',
        windowsHide: true,
        timeout: 3000,
        stdio: ['ignore', 'pipe', 'ignore']
      });
      const directMatches = [];
      const ambiguousPids = [];
      const seenPids = new Set();
      for (const line of String(csvOut || '').split(/\r?\n/)) {
        const m = line.match(/^"([^"]+)","(\d+)"/);
        if (!m) continue;
        const imageName = m[1].trim();
        const pid = Number(m[2]);
        if (!Number.isInteger(pid) || pid <= 0 || excludedPids.has(pid) || seenPids.has(pid)) {
          continue;
        }
        const row = { pid, name: imageName, exePath: '', commandLine: '' };
        if (isHostUpdaterProcessRow(row, 'win32')) {
          seenPids.add(pid);
          directMatches.push(row);
        } else if (AMBIGUOUS_UPDATER_EXE_RE.test(imageName.toLowerCase())) {
          ambiguousPids.push(pid);
        }
      }
      if (ambiguousPids.length === 0) {
        return directMatches;
      }
      const detailed = queryWindowsProcessDetailsByPids(ambiguousPids);
      for (const row of detailed) {
        const pid = Number(row.pid);
        if (seenPids.has(pid)) continue;
        if (isHostUpdaterProcessRow(row, 'win32')) {
          seenPids.add(pid);
          directMatches.push(row);
        }
      }
      return directMatches;
    } catch {
      const fallbackPs = [
        '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
        "$ErrorActionPreference = 'Stop'",
        '$filter = "Name LIKE \'%Antigravity%\' OR Name = \'installer.exe\' OR Name = \'Au_.exe\' OR Name = \'Un_A.exe\'"',
        '$procs = @(Get-CimInstance Win32_Process -Filter $filter | ForEach-Object {',
        '  [PSCustomObject]@{',
        '    pid = [int]$_.ProcessId',
        '    name = [string]$_.Name',
        '    exePath = [string]$_.ExecutablePath',
        '    commandLine = [string]$_.CommandLine',
        '  }',
        '})',
        'if ($procs.Count -eq 0) { Write-Output "[]" } else { Write-Output ($procs | ConvertTo-Json -Compress) }'
      ].join('\n');
      try {
        const raw = String(runTempPowerShellScript(fallbackPs, {}, 6000) || '').trim();
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        const rows = Array.isArray(parsed) ? parsed : [parsed];
        return rows.filter((row) => isHostUpdaterProcessRow(row, 'win32'));
      } catch {
        return [];
      }
    }
  }

  const uid = typeof process.getuid === 'function' ? process.getuid() : null;
  const psArgs = uid !== null ? ['-u', String(uid), '-o', 'pid=,args='] : ['-ax', '-o', 'pid=,args='];
  try {
    const psOut = execFileSync('ps', psArgs, {
      encoding: 'utf8',
      timeout: 4000,
      stdio: ['ignore', 'pipe', 'ignore']
    });
    const matches = [];
    for (const line of String(psOut || '').split(/\r?\n/)) {
      const m = line.match(/^\s*(\d+)\s+(.*)$/);
      if (!m) continue;
      const pid = Number(m[1]);
      const commandLine = m[2].trim();
      if (!pid || !commandLine) continue;
      let exePath = '';
      if (platform === 'linux') {
        try {
          exePath = fs.readlinkSync(`/proc/${pid}/exe`);
        } catch {}
      }
      if (!exePath) {
        exePath = extractLeadingExecutableFromCommandLine(commandLine);
      }
      const name = exePath ? path.basename(exePath) : '';
      const row = { pid, name, exePath, commandLine };
      if (isHostUpdaterProcessRow(row, platform)) {
        matches.push(row);
      }
    }
    return matches;
  } catch {
    return [];
  }
}

function isHostUpdaterRunning(options = {}) {
  try {
    return listRunningHostUpdaterProcesses(options).length > 0;
  } catch {
    return false;
  }
}

async function queryWindowsProcessDetailsByPidsAsync(pids) {
  const validPids = (Array.isArray(pids) ? pids : [])
    .map((p) => Number(p))
    .filter((p) => Number.isInteger(p) && p > 0 && p !== process.pid && p !== process.ppid)
    .slice(0, 32);
  if (validPids.length === 0) return [];

  const psScript = [
    '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
    "$ErrorActionPreference = 'Stop'",
    '$rawPids = [string]$env:AGYPLUS_TARGET_PIDS',
    '$ids = @()',
    'foreach ($item in ($rawPids -split ",")) {',
    '  $n = 0',
    '  if ([int]::TryParse($item.Trim(), [ref]$n) -and $n -gt 0) { $ids += $n }',
    '}',
    'if ($ids.Count -eq 0) { Write-Output "[]"; exit 0 }',
    '$filter = ($ids | ForEach-Object { "ProcessId=$_" }) -join " OR "',
    '$procs = @(Get-CimInstance Win32_Process -Filter $filter | ForEach-Object {',
    '  [PSCustomObject]@{',
    '    pid = [int]$_.ProcessId',
    '    name = [string]$_.Name',
    '    exePath = [string]$_.ExecutablePath',
    '    commandLine = [string]$_.CommandLine',
    '  }',
    '})',
    'if ($procs.Count -eq 0) { Write-Output "[]" } else { Write-Output ($procs | ConvertTo-Json -Compress) }'
  ].join('\n');

  try {
    const raw = String(
      (await runTempPowerShellScriptAsync(psScript, { AGYPLUS_TARGET_PIDS: validPids.join(',') }, 5000)) ||
        ''
    ).trim();
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    return rows.filter((r) => r && Number.isInteger(Number(r.pid)) && Number(r.pid) > 0);
  } catch {
    return [];
  }
}

async function listRunningHostUpdaterProcessesAsync(options = {}) {
  const platform = options.platform || process.platform;
  if (typeof options._listProcesses === 'function') {
    try {
      const rows = (await Promise.resolve(options._listProcesses())) || [];
      return rows.filter((row) => isHostUpdaterProcessRow(row, platform));
    } catch {
      return [];
    }
  }

  if (platform === 'win32') {
    const excludedPids = new Set([process.pid, process.ppid]);
    try {
      const csvOut = await execFileAsync('tasklist.exe', ['/FO', 'CSV', '/NH'], { timeout: 3000 });
      const directMatches = [];
      const ambiguousPids = [];
      const seenPids = new Set();
      for (const line of String(csvOut || '').split(/\r?\n/)) {
        const m = line.match(/^"([^"]+)","(\d+)"/);
        if (!m) continue;
        const imageName = m[1].trim();
        const pid = Number(m[2]);
        if (!Number.isInteger(pid) || pid <= 0 || excludedPids.has(pid) || seenPids.has(pid)) {
          continue;
        }
        const row = { pid, name: imageName, exePath: '', commandLine: '' };
        if (isHostUpdaterProcessRow(row, 'win32')) {
          seenPids.add(pid);
          directMatches.push(row);
        } else if (AMBIGUOUS_UPDATER_EXE_RE.test(imageName.toLowerCase())) {
          ambiguousPids.push(pid);
        }
      }
      if (ambiguousPids.length === 0) {
        return directMatches;
      }
      const detailed = await queryWindowsProcessDetailsByPidsAsync(ambiguousPids);
      for (const row of detailed) {
        const pid = Number(row.pid);
        if (seenPids.has(pid)) continue;
        if (isHostUpdaterProcessRow(row, 'win32')) {
          seenPids.add(pid);
          directMatches.push(row);
        }
      }
      return directMatches;
    } catch {
      const fallbackPs = [
        '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
        "$ErrorActionPreference = 'Stop'",
        '$filter = "Name LIKE \'%Antigravity%\' OR Name = \'installer.exe\' OR Name = \'Au_.exe\' OR Name = \'Un_A.exe\'"',
        '$procs = @(Get-CimInstance Win32_Process -Filter $filter | ForEach-Object {',
        '  [PSCustomObject]@{',
        '    pid = [int]$_.ProcessId',
        '    name = [string]$_.Name',
        '    exePath = [string]$_.ExecutablePath',
        '    commandLine = [string]$_.CommandLine',
        '  }',
        '})',
        'if ($procs.Count -eq 0) { Write-Output "[]" } else { Write-Output ($procs | ConvertTo-Json -Compress) }'
      ].join('\n');
      try {
        const raw = String((await runTempPowerShellScriptAsync(fallbackPs, {}, 6000)) || '').trim();
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        const rows = Array.isArray(parsed) ? parsed : [parsed];
        return rows.filter((row) => isHostUpdaterProcessRow(row, 'win32'));
      } catch {
        return [];
      }
    }
  }

  const uid = typeof process.getuid === 'function' ? process.getuid() : null;
  const psArgs = uid !== null ? ['-u', String(uid), '-o', 'pid=,args='] : ['-ax', '-o', 'pid=,args='];
  try {
    const psOut = await execFileAsync('ps', psArgs, { timeout: 4000 });
    const matches = [];
    for (const line of String(psOut || '').split(/\r?\n/)) {
      const m = line.match(/^\s*(\d+)\s+(.*)$/);
      if (!m) continue;
      const pid = Number(m[1]);
      const commandLine = m[2].trim();
      if (!pid || !commandLine) continue;
      let exePath = '';
      if (platform === 'linux') {
        try {
          exePath = fs.readlinkSync(`/proc/${pid}/exe`);
        } catch {}
      }
      if (!exePath) {
        exePath = extractLeadingExecutableFromCommandLine(commandLine);
      }
      const name = exePath ? path.basename(exePath) : '';
      const row = { pid, name, exePath, commandLine };
      if (isHostUpdaterProcessRow(row, platform)) {
        matches.push(row);
      }
    }
    return matches;
  } catch {
    return [];
  }
}

async function isHostUpdaterRunningAsync(options = {}) {
  try {
    return (await listRunningHostUpdaterProcessesAsync(options)).length > 0;
  } catch {
    return false;
  }
}

function isChildHostProcessCommandLine(commandLine) {
  const cmd = String(commandLine || '');
  return /(?:^|\s)--type=/i.test(cmd) || /(?:^|\s)--import=/i.test(cmd);
}

function extractLeadingExecutableFromCommandLine(commandLine) {
  const trimmed = String(commandLine || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('"')) {
    const closeIdx = trimmed.indexOf('"', 1);
    return closeIdx > 1 ? trimmed.slice(1, closeIdx) : trimmed.slice(1);
  }
  if (trimmed.startsWith("'")) {
    const closeIdx = trimmed.indexOf("'", 1);
    return closeIdx > 1 ? trimmed.slice(1, closeIdx) : trimmed.slice(1);
  }
  const flagIdx = trimmed.search(/\s+--/);
  if (flagIdx > 0) {
    return trimmed.slice(0, flagIdx).trim();
  }
  return trimmed.split(/\s+/)[0] || '';
}

function normalizePathForCompare(rawPath, caseInsensitive) {
  const str = String(rawPath || '').trim();
  if (!str) return '';
  let resolved;
  try {
    resolved = path.resolve(str);
  } catch {
    resolved = str;
  }
  return caseInsensitive ? resolved.toLowerCase() : resolved;
}

function matchesHostBinary(row, binaryPath, targetExeName, platform = process.platform) {
  if (!row) return false;
  const pid = Number(row.pid);
  if (!Number.isInteger(pid) || pid <= 0 || pid === process.pid || pid === process.ppid) {
    return false;
  }
  const cmdLine = String(row.commandLine || '').trim();
  if (!cmdLine) return false;

  const caseInsensitive = platform === 'win32' || platform === 'darwin';
  const expectedBase = String(
    targetExeName || (platform === 'win32' ? 'Antigravity.exe' : 'Antigravity')
  ).toLowerCase();

  const rowExe =
    String(row.exePath || '').trim() || extractLeadingExecutableFromCommandLine(cmdLine);
  const rowName = String(row.name || (rowExe ? path.basename(rowExe) : '')).trim();

  if (binaryPath && path.isAbsolute(binaryPath) && rowExe) {
    const targetNorm = normalizePathForCompare(binaryPath, caseInsensitive);
    const actualNorm = normalizePathForCompare(rowExe, caseInsensitive);
    if (actualNorm === targetNorm) return true;
    try {
      const targetReal = normalizePathForCompare(fs.realpathSync(binaryPath), caseInsensitive);
      const actualReal = normalizePathForCompare(fs.realpathSync(rowExe), caseInsensitive);
      if (actualReal === targetReal) return true;
    } catch {}
    return false;
  }

  return rowName.toLowerCase() === expectedBase;
}

function parseWmicProcessListOutput(rawText, defaultName) {
  const rows = [];
  let current = {};
  const flush = () => {
    const pid = Number(current.ProcessId);
    if (Number.isInteger(pid) && pid > 0) {
      rows.push({
        pid,
        name: defaultName || 'Antigravity.exe',
        exePath: String(current.ExecutablePath || '').trim(),
        commandLine: String(current.CommandLine || '').trim()
      });
    }
    current = {};
  };

  for (const rawLine of String(rawText || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      if (Object.keys(current).length > 0) flush();
      continue;
    }
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim();
    if (key === 'ProcessId' || key === 'ExecutablePath' || key === 'CommandLine') {
      current[key] = val;
    }
  }
  if (Object.keys(current).length > 0) flush();
  return rows;
}

function listHostProcessCandidates(binaryPath) {
  const targetExeName = binaryPath
    ? path.basename(binaryPath)
    : process.platform === 'win32'
      ? 'Antigravity.exe'
      : 'Antigravity';

  if (process.platform === 'win32') {
    const psScript = [
      '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
      "$ErrorActionPreference = 'Stop'",
      '$targetName = [string]$env:AGYPLUS_TARGET_EXE_NAME',
      "if ([string]::IsNullOrWhiteSpace($targetName)) { $targetName = 'Antigravity.exe' }",
      "$safeName = $targetName -replace \"'\", \"''\"",
      '$procs = @(Get-CimInstance Win32_Process -Filter ("Name=\'" + $safeName + "\'") | ForEach-Object {',
      '  [PSCustomObject]@{',
      '    pid = [int]$_.ProcessId',
      '    name = [string]$_.Name',
      '    exePath = [string]$_.ExecutablePath',
      '    commandLine = [string]$_.CommandLine',
      '  }',
      '})',
      "if ($procs.Count -eq 0) { Write-Output '[]' } else { Write-Output ($procs | ConvertTo-Json -Compress) }"
    ].join('\n');

    try {
      const raw = String(
        runTempPowerShellScript(psScript, { AGYPLUS_TARGET_EXE_NAME: targetExeName }, 7000) || ''
      ).trim();
      if (raw) {
        const parsed = JSON.parse(raw);
        const rows = Array.isArray(parsed) ? parsed : [parsed];
        return rows.filter((r) => r && Number.isInteger(Number(r.pid)) && Number(r.pid) > 0);
      }
      return [];
    } catch {
      // Fallback to WMIC if PowerShell/CIM is unavailable
      try {
        const safeName = targetExeName.replace(/'/g, '');
        const wmicOut = execFileSync(
          'wmic.exe',
          [
            'process',
            'where',
            `name='${safeName}'`,
            'get',
            'ProcessId,ExecutablePath,CommandLine',
            '/format:list'
          ],
          {
            encoding: 'utf8',
            windowsHide: true,
            timeout: 5000,
            stdio: ['ignore', 'pipe', 'ignore']
          }
        );
        return parseWmicProcessListOutput(wmicOut, targetExeName);
      } catch {
        return [];
      }
    }
  }

  // POSIX (macOS / Linux)
  const uid = typeof process.getuid === 'function' ? process.getuid() : null;
  const psArgs = uid !== null ? ['-u', String(uid), '-o', 'pid=,args='] : ['-ax', '-o', 'pid=,args='];
  try {
    const psOut = execFileSync('ps', psArgs, {
      encoding: 'utf8',
      timeout: 4000,
      stdio: ['ignore', 'pipe', 'ignore']
    });
    const rows = [];
    for (const line of String(psOut || '').split(/\r?\n/)) {
      const m = line.match(/^\s*(\d+)\s+(.*)$/);
      if (!m) continue;
      const pid = Number(m[1]);
      const commandLine = m[2].trim();
      if (!pid || !commandLine) continue;

      let exePath = '';
      if (process.platform === 'linux') {
        try {
          exePath = fs.readlinkSync(`/proc/${pid}/exe`);
        } catch {}
      }
      if (!exePath) {
        if (binaryPath && commandLine.toLowerCase().startsWith(binaryPath.toLowerCase())) {
          exePath = commandLine.slice(0, binaryPath.length);
        } else {
          exePath = extractLeadingExecutableFromCommandLine(commandLine);
        }
      }
      const name = exePath ? path.basename(exePath) : '';
      rows.push({ pid, name, exePath, commandLine });
    }
    return rows;
  } catch {
    return [];
  }
}

function summarizeHostFlagInspection(candidates, effectiveBinary, targetExeName) {
  const runningPids = [];
  const cdpPids = [];
  const flaglessPids = [];
  const commandLines = [];
  const seen = new Set();
  let runningWithProxyFlag = false;

  for (const row of Array.isArray(candidates) ? candidates : []) {
    if (!matchesHostBinary(row, effectiveBinary, targetExeName)) continue;
    if (isChildHostProcessCommandLine(row.commandLine)) continue;
    const pid = Number(row.pid);
    if (seen.has(pid)) continue;
    seen.add(pid);
    const cmd = String(row.commandLine || '').trim();
    runningPids.push(pid);
    commandLines.push(cmd);
    if (hasRemoteDebuggingPortFlag(cmd)) {
      cdpPids.push(pid);
    } else {
      flaglessPids.push(pid);
    }
    if (hasProxyServerFlag(cmd)) {
      runningWithProxyFlag = true;
    }
  }

  return {
    runningPids,
    cdpPids,
    flaglessPids,
    runningWithoutCdp: flaglessPids.length > 0,
    runningWithCdp: cdpPids.length > 0,
    runningWithProxyFlag,
    commandLines
  };
}

function emptyHostFlagInspection() {
  return {
    runningPids: [],
    cdpPids: [],
    flaglessPids: [],
    runningWithoutCdp: false,
    runningWithCdp: false,
    runningWithProxyFlag: false,
    commandLines: []
  };
}

async function listHostProcessCandidatesAsync(binaryPath) {
  const targetExeName = binaryPath
    ? path.basename(binaryPath)
    : process.platform === 'win32'
      ? 'Antigravity.exe'
      : 'Antigravity';

  if (process.platform === 'win32') {
    const psScript = [
      '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
      "$ErrorActionPreference = 'Stop'",
      '$targetName = [string]$env:AGYPLUS_TARGET_EXE_NAME',
      "if ([string]::IsNullOrWhiteSpace($targetName)) { $targetName = 'Antigravity.exe' }",
      "$safeName = $targetName -replace \"'\", \"''\"",
      '$procs = @(Get-CimInstance Win32_Process -Filter ("Name=\'" + $safeName + "\'") | ForEach-Object {',
      '  [PSCustomObject]@{',
      '    pid = [int]$_.ProcessId',
      '    name = [string]$_.Name',
      '    exePath = [string]$_.ExecutablePath',
      '    commandLine = [string]$_.CommandLine',
      '  }',
      '})',
      "if ($procs.Count -eq 0) { Write-Output '[]' } else { Write-Output ($procs | ConvertTo-Json -Compress) }"
    ].join('\n');

    try {
      const raw = String(
        (await runTempPowerShellScriptAsync(psScript, { AGYPLUS_TARGET_EXE_NAME: targetExeName }, 7000)) ||
          ''
      ).trim();
      if (raw) {
        const parsed = JSON.parse(raw);
        const rows = Array.isArray(parsed) ? parsed : [parsed];
        return rows.filter((r) => r && Number.isInteger(Number(r.pid)) && Number(r.pid) > 0);
      }
      return [];
    } catch {
      try {
        const safeName = targetExeName.replace(/'/g, '');
        const wmicOut = await execFileAsync(
          'wmic.exe',
          [
            'process',
            'where',
            `name='${safeName}'`,
            'get',
            'ProcessId,ExecutablePath,CommandLine',
            '/format:list'
          ],
          { timeout: 5000 }
        );
        return parseWmicProcessListOutput(wmicOut, targetExeName);
      } catch {
        return [];
      }
    }
  }

  const uid = typeof process.getuid === 'function' ? process.getuid() : null;
  const psArgs = uid !== null ? ['-u', String(uid), '-o', 'pid=,args='] : ['-ax', '-o', 'pid=,args='];
  try {
    const psOut = await execFileAsync('ps', psArgs, { timeout: 4000 });
    const rows = [];
    for (const line of String(psOut || '').split(/\r?\n/)) {
      const m = line.match(/^\s*(\d+)\s+(.*)$/);
      if (!m) continue;
      const pid = Number(m[1]);
      const commandLine = m[2].trim();
      if (!pid || !commandLine) continue;

      let exePath = '';
      if (process.platform === 'linux') {
        try {
          exePath = fs.readlinkSync(`/proc/${pid}/exe`);
        } catch {}
      }
      if (!exePath) {
        if (binaryPath && commandLine.toLowerCase().startsWith(binaryPath.toLowerCase())) {
          exePath = commandLine.slice(0, binaryPath.length);
        } else {
          exePath = extractLeadingExecutableFromCommandLine(commandLine);
        }
      }
      const name = exePath ? path.basename(exePath) : '';
      rows.push({ pid, name, exePath, commandLine });
    }
    return rows;
  } catch {
    return [];
  }
}

function inspectRunningHostFlags(binaryPath = '', cdpPort = 9229) {
  try {
    const effectiveBinary = String(binaryPath || '').trim() || resolveAntigravityBinary('');
    const targetExeName = effectiveBinary
      ? path.basename(effectiveBinary)
      : process.platform === 'win32'
        ? 'Antigravity.exe'
        : 'Antigravity';
    const candidates = listHostProcessCandidates(effectiveBinary);
    return summarizeHostFlagInspection(candidates, effectiveBinary, targetExeName);
  } catch {
    return emptyHostFlagInspection();
  }
}

async function inspectRunningHostFlagsAsync(binaryPath = '', cdpPort = 9229) {
  try {
    const effectiveBinary = String(binaryPath || '').trim() || resolveAntigravityBinary('');
    const targetExeName = effectiveBinary
      ? path.basename(effectiveBinary)
      : process.platform === 'win32'
        ? 'Antigravity.exe'
        : 'Antigravity';
    const candidates = await listHostProcessCandidatesAsync(effectiveBinary);
    return summarizeHostFlagInspection(candidates, effectiveBinary, targetExeName);
  } catch {
    return emptyHostFlagInspection();
  }
}

function detectRunningHostWithoutCdp(binaryPath = '', cdpPort = 9229) {
  const inspected = inspectRunningHostFlags(binaryPath, cdpPort);
  const flaglessSet = new Set(inspected.flaglessPids);
  const flaglessCmds = [];
  for (let i = 0; i < inspected.runningPids.length; i++) {
    if (flaglessSet.has(inspected.runningPids[i])) {
      flaglessCmds.push(inspected.commandLines[i]);
    }
  }
  return {
    runningWithoutCdp: inspected.flaglessPids.length > 0,
    pids: inspected.flaglessPids,
    commandLines: flaglessCmds
  };
}

function requestGracefulHostExit(pids) {
  const validPids = (Array.isArray(pids) ? pids : [])
    .map((p) => Number(p))
    .filter((p) => Number.isInteger(p) && p > 0 && p !== process.pid && p !== process.ppid);
  if (validPids.length === 0) return;

  if (process.platform === 'win32') {
    const psScript = [
      '$raw = [string]$env:AGYPLUS_TARGET_PIDS',
      'foreach ($item in ($raw -split ",")) {',
      '  $id = 0',
      '  if (-not [int]::TryParse($item.Trim(), [ref]$id) -or $id -le 0) { continue }',
      '  try {',
      '    $p = Get-Process -Id $id -ErrorAction SilentlyContinue',
      '    if ($p) {',
      '      $closed = $p.CloseMainWindow()',
      '      if (-not $closed) {',
      '        & taskkill.exe /PID $id 2>$null | Out-Null',
      '      }',
      '    }',
      '  } catch {}',
      '}'
    ].join('\n');
    try {
      runTempPowerShellScript(psScript, { AGYPLUS_TARGET_PIDS: validPids.join(',') }, 5000);
      return;
    } catch {
      for (const pid of validPids) {
        try {
          execFileSync('taskkill.exe', ['/PID', String(pid)], {
            windowsHide: true,
            timeout: 3000,
            stdio: 'ignore'
          });
        } catch {}
      }
      return;
    }
  }

  for (const pid of validPids) {
    try {
      process.kill(pid, 'SIGTERM');
    } catch {}
  }
}

function forceKillHostProcesses(pids) {
  const validPids = (Array.isArray(pids) ? pids : [])
    .map((p) => Number(p))
    .filter((p) => Number.isInteger(p) && p > 0 && p !== process.pid && p !== process.ppid);
  if (validPids.length === 0) return;

  if (process.platform === 'win32') {
    for (const pid of validPids) {
      try {
        execFileSync('taskkill.exe', ['/T', '/F', '/PID', String(pid)], {
          windowsHide: true,
          timeout: 4000,
          stdio: 'ignore'
        });
      } catch {}
    }
    return;
  }

  for (const pid of validPids) {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {}
  }
}

async function requestGracefulHostExitAsync(pids) {
  const validPids = (Array.isArray(pids) ? pids : [])
    .map((p) => Number(p))
    .filter((p) => Number.isInteger(p) && p > 0 && p !== process.pid && p !== process.ppid);
  if (validPids.length === 0) return;

  if (process.platform === 'win32') {
    const psScript = [
      '$raw = [string]$env:AGYPLUS_TARGET_PIDS',
      'foreach ($item in ($raw -split ",")) {',
      '  $id = 0',
      '  if (-not [int]::TryParse($item.Trim(), [ref]$id) -or $id -le 0) { continue }',
      '  try {',
      '    $p = Get-Process -Id $id -ErrorAction SilentlyContinue',
      '    if ($p) {',
      '      $closed = $p.CloseMainWindow()',
      '      if (-not $closed) {',
      '        & taskkill.exe /PID $id 2>$null | Out-Null',
      '      }',
      '    }',
      '  } catch {}',
      '}'
    ].join('\n');
    try {
      await runTempPowerShellScriptAsync(psScript, { AGYPLUS_TARGET_PIDS: validPids.join(',') }, 5000);
      return;
    } catch {
      for (const pid of validPids) {
        try {
          await execFileAsync('taskkill.exe', ['/PID', String(pid)], { timeout: 3000 });
        } catch {}
      }
      return;
    }
  }

  for (const pid of validPids) {
    try {
      process.kill(pid, 'SIGTERM');
    } catch {}
  }
}

async function forceKillHostProcessesAsync(pids) {
  const validPids = (Array.isArray(pids) ? pids : [])
    .map((p) => Number(p))
    .filter((p) => Number.isInteger(p) && p > 0 && p !== process.pid && p !== process.ppid);
  if (validPids.length === 0) return;

  if (process.platform === 'win32') {
    for (const pid of validPids) {
      try {
        await execFileAsync('taskkill.exe', ['/T', '/F', '/PID', String(pid)], { timeout: 4000 });
      } catch {}
    }
    return;
  }

  for (const pid of validPids) {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {}
  }
}

async function relaunchHostWithCdp(binaryPath, config = {}, options = {}) {
  const effectiveConfig = { cdpPort: 9229, ...(config || {}) };
  const effectiveBinary =
    String(binaryPath || '').trim() || resolveAntigravityBinary(effectiveConfig.executablePath);
  if (!effectiveBinary) {
    return {
      ok: false,
      relaunched: false,
      terminatedPids: [],
      error: 'Antigravity executable not found'
    };
  }

  const timeoutMs = Math.max(1000, Number(options.timeoutMs) || 10000);
  const pollIntervalMs = Math.max(50, Number(options.pollIntervalMs) || 250);
  const gracefulTimeoutMs = Math.max(
    500,
    Math.min(timeoutMs - 500, Number(options.gracefulTimeoutMs) || 5000)
  );

  const includeAllHosts = Boolean(options.includeAllHosts);
  const detectFn =
    typeof options._detect === 'function'
      ? options._detect
      : includeAllHosts
        ? async (bin, port) => {
            const inspected = await inspectRunningHostFlagsAsync(bin, port);
            return {
              runningWithoutCdp: inspected.runningPids.length > 0,
              pids: inspected.runningPids,
              commandLines: inspected.commandLines
            };
          }
        : async (bin, port) => {
            const inspected = await inspectRunningHostFlagsAsync(bin, port);
            const flaglessSet = new Set(inspected.flaglessPids);
            const flaglessCmds = [];
            for (let i = 0; i < inspected.runningPids.length; i++) {
              if (flaglessSet.has(inspected.runningPids[i])) {
                flaglessCmds.push(inspected.commandLines[i]);
              }
            }
            return {
              runningWithoutCdp: inspected.flaglessPids.length > 0,
              pids: inspected.flaglessPids,
              commandLines: flaglessCmds
            };
          };
  const launchFn =
    typeof options._launch === 'function' ? options._launch : launchAntigravityClient;
  const sleepFn =
    typeof options._sleep === 'function'
      ? options._sleep
      : (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const gracefulStopFn =
    typeof options._gracefulStop === 'function'
      ? options._gracefulStop
      : requestGracefulHostExitAsync;
  const forceStopFn =
    typeof options._forceStop === 'function' ? options._forceStop : forceKillHostProcessesAsync;
  const cleanupOrphansFn =
    typeof options._cleanupOrphans === 'function'
      ? options._cleanupOrphans
      : options.skipOrphanCleanup
        ? null
        : (bin, port) => cleanupOrphanHostProcesses(bin, { cdpPort: port });

  const initial = await Promise.resolve(detectFn(effectiveBinary, effectiveConfig.cdpPort));
  const terminatedPids = [];

  if (
    options.requireRunningTarget &&
    (!initial || !initial.runningWithoutCdp || !Array.isArray(initial.pids) || initial.pids.length === 0)
  ) {
    return {
      ok: false,
      relaunched: false,
      skipped: true,
      reason: 'no-running-target',
      terminatedPids: []
    };
  }

  if (initial && initial.runningWithoutCdp && Array.isArray(initial.pids) && initial.pids.length > 0) {
    terminatedPids.push(...initial.pids);
    await Promise.resolve(gracefulStopFn(initial.pids));

    const startTime = Date.now();
    const gracefulDeadline = startTime + gracefulTimeoutMs;
    const hardDeadline = startTime + timeoutMs;
    let forced = false;
    let current = initial;

    while (Date.now() < hardDeadline) {
      await sleepFn(pollIntervalMs);
      current = await Promise.resolve(detectFn(effectiveBinary, effectiveConfig.cdpPort));
      if (!current || !current.runningWithoutCdp || !current.pids || current.pids.length === 0) {
        break;
      }
      if (!forced && Date.now() >= gracefulDeadline) {
        forced = true;
        await Promise.resolve(forceStopFn(current.pids));
      }
    }

    if (current && current.runningWithoutCdp && current.pids && current.pids.length > 0) {
      return {
        ok: false,
        relaunched: false,
        terminatedPids,
        remainingPids: current.pids,
        error: `Timed out waiting for running Antigravity host process (${current.pids.join(', ')}) to exit`
      };
    }

    // Brief settle delay so Electron releases its single-instance lock cleanly
    await sleepFn(Math.min(400, pollIntervalMs * 2));
  }

  let orphansCleaned = 0;
  if (typeof cleanupOrphansFn === 'function') {
    try {
      const safeDir = resolveSafeInstallDir(effectiveBinary);
      if (safeDir) installExeSetCache.delete(safeDir);
      const recovered = await Promise.resolve(
        cleanupOrphansFn(effectiveBinary, effectiveConfig.cdpPort)
      );
      if (recovered && Number(recovered.terminatedCount) > 0) {
        orphansCleaned = Number(recovered.terminatedCount) || 0;
      }
    } catch {}
  }

  const launched = launchFn(effectiveBinary, effectiveConfig);
  return {
    ok: true,
    relaunched: terminatedPids.length > 0,
    terminatedPids,
    orphansCleaned,
    binaryPath: launched.binaryPath,
    flags: launched.flags,
    activeProxy: launched.activeProxy
  };
}

const UNSAFE_SHARED_DIRS = new Set([
  '/',
  '/bin',
  '/sbin',
  '/usr',
  '/usr/bin',
  '/usr/sbin',
  '/usr/local',
  '/usr/local/bin',
  '/opt',
  'c:\\',
  'c:\\windows',
  'c:\\windows\\system32',
  'c:\\program files',
  'c:\\program files (x86)'
]);

function resolveSafeInstallDir(binaryPath) {
  if (!binaryPath || !fs.existsSync(binaryPath)) return '';
  let realBin;
  try {
    realBin = fs.realpathSync(binaryPath);
  } catch {
    realBin = path.resolve(binaryPath);
  }

  let installDir = path.dirname(realBin);
  if (process.platform === 'darwin') {
    const macMatch = realBin.match(/^(.+?\.app\/Contents)\/MacOS\/[^/]+$/i);
    if (macMatch && macMatch[1]) {
      installDir = macMatch[1];
    }
  }

  const normalized = path.resolve(installDir).replace(/[\\/]+$/, '');
  const lower = normalized.toLowerCase();
  const homeNorm = path.resolve(os.homedir()).replace(/[\\/]+$/, '').toLowerCase();
  if (!normalized || UNSAFE_SHARED_DIRS.has(lower) || lower === homeNorm) {
    return '';
  }
  const segments = normalized.split(/[\\/]+/).filter(Boolean);
  if (segments.length < 2) {
    return '';
  }
  if (!/antigravity/i.test(normalized) && !/^antigravity(\.exe)?$/i.test(path.basename(realBin))) {
    return '';
  }
  return normalized;
}

const installExeSetCache = new Map();

function collectInstallExeNames(installDir, maxDepth = 4, depth = 0, out = new Set()) {
  if (depth > maxDepth || !installDir) return out;
  if (depth === 0 && installExeSetCache.has(installDir)) {
    return installExeSetCache.get(installDir);
  }
  try {
    for (const entry of fs.readdirSync(installDir, { withFileTypes: true })) {
      const full = path.join(installDir, entry.name);
      if (entry.isDirectory()) {
        collectInstallExeNames(full, maxDepth, depth + 1, out);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.exe')) {
        out.add(entry.name.toLowerCase());
      }
    }
  } catch {}
  if (depth === 0 && out.size > 0) {
    installExeSetCache.set(installDir, out);
  }
  return out;
}

const WIN_PROC_GUARD_CSHARP = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.IO;
using System.Text;
using System.Security.Principal;
using System.Runtime.InteropServices;

public static class AgyPlusProcGuard {
  private const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
  private const uint PROCESS_TERMINATE = 0x0001;
  private const uint TOKEN_QUERY = 0x0008;

  [DllImport("kernel32.dll", SetLastError = true)]
  private static extern IntPtr OpenProcess(uint access, bool inherit, int pid);

  [DllImport("kernel32.dll", SetLastError = true)]
  private static extern bool CloseHandle(IntPtr h);

  [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
  private static extern bool QueryFullProcessImageNameW(IntPtr hProc, int flags, StringBuilder buf, ref int size);

  [DllImport("kernel32.dll", SetLastError = true)]
  private static extern bool GetProcessTimes(IntPtr hProc, out long creation, out long exit, out long kernel, out long user);

  [DllImport("kernel32.dll", SetLastError = true)]
  private static extern bool TerminateProcess(IntPtr hProc, uint exitCode);

  [DllImport("advapi32.dll", SetLastError = true)]
  private static extern bool OpenProcessToken(IntPtr hProc, uint access, out IntPtr hToken);

  public static bool InspectOwned(int pid, string prefix, string expectedSid, out string exePath, out string creationToken) {
    exePath = "";
    creationToken = "";
    IntPtr hProc = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
    if (hProc == IntPtr.Zero) return false;
    try {
      StringBuilder sb = new StringBuilder(1024);
      int cap = sb.Capacity;
      if (!QueryFullProcessImageNameW(hProc, 0, sb, ref cap)) return false;
      string img = sb.ToString();
      if (!img.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) return false;

      long cTime, eTime, kTime, uTime;
      if (!GetProcessTimes(hProc, out cTime, out eTime, out kTime, out uTime) || cTime <= 0) return false;

      IntPtr hTok;
      if (!OpenProcessToken(hProc, TOKEN_QUERY, out hTok)) return false;
      try {
        using (WindowsIdentity id = new WindowsIdentity(hTok)) {
          if (id.User == null || !string.Equals(id.User.Value, expectedSid, StringComparison.OrdinalIgnoreCase)) return false;
        }
      } finally {
        CloseHandle(hTok);
      }

      exePath = img;
      creationToken = cTime.ToString();
      return true;
    } finally {
      CloseHandle(hProc);
    }
  }

  public static bool VerifyAndTerminate(int pid, string prefix, string expectedSid, string expectedCreation) {
    IntPtr hProc = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_TERMINATE, false, pid);
    if (hProc == IntPtr.Zero) return false;
    try {
      StringBuilder sb = new StringBuilder(1024);
      int cap = sb.Capacity;
      if (!QueryFullProcessImageNameW(hProc, 0, sb, ref cap)) return false;
      if (!sb.ToString().StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) return false;

      long cTime, eTime, kTime, uTime;
      if (!GetProcessTimes(hProc, out cTime, out eTime, out kTime, out uTime)) return false;
      if (cTime.ToString() != expectedCreation) return false;

      IntPtr hTok;
      if (!OpenProcessToken(hProc, TOKEN_QUERY, out hTok)) return false;
      try {
        using (WindowsIdentity id = new WindowsIdentity(hTok)) {
          if (id.User == null || !string.Equals(id.User.Value, expectedSid, StringComparison.OrdinalIgnoreCase)) return false;
        }
      } finally {
        CloseHandle(hTok);
      }

      return TerminateProcess(hProc, 1);
    } finally {
      CloseHandle(hProc);
    }
  }
}
"@
`;

const WIN_LIST_OWNED_PS =
  WIN_PROC_GUARD_CSHARP +
  [
    '$dir = [string]$env:AGYPLUS_INSTALL_DIR',
    '$pidCsv = [string]$env:AGYPLUS_CANDIDATE_PIDS',
    'if ([string]::IsNullOrWhiteSpace($dir) -or [string]::IsNullOrWhiteSpace($pidCsv)) { Write-Output "[]"; exit 0 }',
    '$sep = [System.IO.Path]::DirectorySeparatorChar',
    '$prefix = $dir.TrimEnd($sep) + $sep',
    '$mySid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value',
    '$out = @()',
    'foreach ($rawPid in ($pidCsv -split ",")) {',
    '  $id = 0',
    '  if (-not [int]::TryParse($rawPid, [ref]$id) -or $id -le 0) { continue }',
    '  $exe = ""; $ct = ""',
    '  if ([AgyPlusProcGuard]::InspectOwned($id, $prefix, $mySid, [ref]$exe, [ref]$ct)) {',
    '    $out += [PSCustomObject]@{ pid = $id; ppid = 0; name = [System.IO.Path]::GetFileName($exe); exePath = $exe; creationToken = $ct }',
    '  }',
    '}',
    'if ($out.Count -eq 0) { Write-Output "[]" } else { Write-Output (@($out) | ConvertTo-Json -Compress) }'
  ].join('\n');

const WIN_LIST_OWNED_ENCODED = Buffer.from(WIN_LIST_OWNED_PS, 'utf16le').toString('base64');

function listOwnedInstallProcesses(installDir) {
  if (!installDir) return [];
  const excludedPids = new Set([process.pid, process.ppid]);

  if (process.platform === 'win32') {
    try {
      const exeNames = collectInstallExeNames(installDir);
      if (exeNames.size === 0) return [];
      const csvOut = execFileSync('tasklist.exe', ['/FO', 'CSV', '/NH'], {
        encoding: 'utf8',
        windowsHide: true,
        timeout: 3000,
        stdio: ['ignore', 'pipe', 'ignore']
      });
      const candidatePids = [];
      for (const line of csvOut.split(/\r?\n/)) {
        const m = line.match(/^"([^"]+)","(\d+)"/);
        if (!m) continue;
        const imgLower = m[1].toLowerCase();
        const pid = Number(m[2]);
        if (exeNames.has(imgLower) && pid > 0 && !excludedPids.has(pid) && !/agyplus/i.test(imgLower)) {
          candidatePids.push(pid);
        }
      }
      if (candidatePids.length === 0) return [];

      const raw = execFileSync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', WIN_LIST_OWNED_ENCODED],
        {
          env: {
            ...process.env,
            AGYPLUS_INSTALL_DIR: installDir,
            AGYPLUS_CANDIDATE_PIDS: candidatePids.slice(0, 64).join(',')
          },
          encoding: 'utf8',
          windowsHide: true,
          timeout: 6000,
          stdio: ['ignore', 'pipe', 'ignore']
        }
      ).trim();
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      const rows = Array.isArray(parsed) ? parsed : [parsed];
      return rows
        .filter((r) => r && Number.isInteger(Number(r.pid)) && Number(r.pid) > 0 && r.creationToken)
        .map((r) => ({
          pid: Number(r.pid),
          ppid: Number(r.ppid) || 0,
          name: String(r.name || ''),
          exePath: String(r.exePath || ''),
          creationToken: String(r.creationToken)
        }))
        .filter((r) => !excludedPids.has(r.pid) && !/agyplus/i.test(r.name));
    } catch {
      return [];
    }
  }

  // POSIX (macOS / Linux): filter strictly by current UID + installDir prefix
  const uid = typeof process.getuid === 'function' ? process.getuid() : null;
  if (uid === null) return [];
  const prefix = `${installDir}${path.sep}`;
  try {
    const psOut = execFileSync('ps', ['-u', String(uid), '-o', 'pid=,ppid=,lstart=,args='], {
      encoding: 'utf8',
      timeout: 4000,
      stdio: ['ignore', 'pipe', 'ignore']
    });
    const matches = [];
    for (const line of psOut.split(/\r?\n/)) {
      const m = line.match(
        /^\s*(\d+)\s+(\d+)\s+([A-Za-z]{3}\s+[A-Za-z]{3}\s+\d+\s+\d+:\d+:\d+\s+\d{4})\s+(.*)$/
      );
      if (!m) continue;
      const pid = Number(m[1]);
      const ppid = Number(m[2]);
      const creationToken = m[3].trim();
      const args = m[4].trim();
      if (!pid || excludedPids.has(pid) || !creationToken) continue;

      let exePath = '';
      if (process.platform === 'linux') {
        try {
          exePath = fs.readlinkSync(`/proc/${pid}/exe`);
        } catch {}
      }
      if (!exePath && args.startsWith(prefix)) {
        const rest = args.slice(prefix.length);
        const spaceIdx = rest.indexOf(' --');
        exePath = spaceIdx > 0 ? args.slice(0, prefix.length + spaceIdx) : args.split(/\s+/)[0];
      }
      if (!exePath || !exePath.startsWith(prefix)) continue;
      const name = path.basename(exePath);
      if (/agy-plus|agyplus/i.test(name)) continue;
      matches.push({ pid, ppid, name, exePath, creationToken });
    }
    return matches;
  } catch {
    return [];
  }
}

const WIN_TERMINATE_VERIFIED_PS =
  WIN_PROC_GUARD_CSHARP +
  [
    '$dir = [string]$env:AGYPLUS_INSTALL_DIR',
    '$rawTargets = [string]$env:AGYPLUS_ORPHAN_TARGETS',
    'if ([string]::IsNullOrWhiteSpace($dir) -or [string]::IsNullOrWhiteSpace($rawTargets)) { Write-Output "[]"; exit 0 }',
    '$sep = [System.IO.Path]::DirectorySeparatorChar',
    '$prefix = $dir.TrimEnd($sep) + $sep',
    '$mySid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value',
    '$targets = @($rawTargets | ConvertFrom-Json)',
    '$killed = @()',
    'foreach ($t in $targets) {',
    '  try {',
    '    $pidNum = [int]$t.pid',
    '    $expectedCreation = [string]$t.creationToken',
    '    if ($pidNum -le 0 -or [string]::IsNullOrWhiteSpace($expectedCreation)) { continue }',
    '    if ([AgyPlusProcGuard]::VerifyAndTerminate($pidNum, $prefix, $mySid, $expectedCreation)) {',
    '      $killed += $pidNum',
    '    }',
    '  } catch {}',
    '}',
    'if ($killed.Count -eq 0) { Write-Output "[]" } else { Write-Output (@($killed) | ConvertTo-Json -Compress) }'
  ].join('\n');

const WIN_TERMINATE_VERIFIED_ENCODED = Buffer.from(WIN_TERMINATE_VERIFIED_PS, 'utf16le').toString('base64');

function orderProcessesChildrenFirst(processes) {
  const sidecars = processes.filter((p) => !/^antigravity(\.exe)?$/i.test(p.name));
  const mainProcs = processes.filter((p) => /^antigravity(\.exe)?$/i.test(p.name));
  const orderedMain = [...mainProcs].sort((a, b) =>
    String(b.creationToken).localeCompare(String(a.creationToken))
  );
  return [...sidecars, ...orderedMain];
}

function terminateVerifiedOrphanProcesses(installDir, candidates) {
  const ordered = orderProcessesChildrenFirst(candidates);
  if (!installDir || ordered.length === 0) return [];

  if (process.platform === 'win32') {
    try {
      const payload = JSON.stringify(
        ordered.map((c) => ({ pid: c.pid, creationToken: c.creationToken }))
      );
      const raw = execFileSync(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-ExecutionPolicy',
          'Bypass',
          '-EncodedCommand',
          WIN_TERMINATE_VERIFIED_ENCODED
        ],
        {
          env: {
            ...process.env,
            AGYPLUS_INSTALL_DIR: installDir,
            AGYPLUS_ORPHAN_TARGETS: payload
          },
          encoding: 'utf8',
          windowsHide: true,
          timeout: 8000,
          stdio: ['ignore', 'pipe', 'ignore']
        }
      ).trim();
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return (Array.isArray(parsed) ? parsed : [parsed])
        .map((n) => Number(n))
        .filter((n) => Number.isInteger(n) && n > 0);
    } catch {
      return [];
    }
  }

  const uid = typeof process.getuid === 'function' ? process.getuid() : null;
  if (uid === null) return [];
  const prefix = `${installDir}${path.sep}`;
  const terminated = [];

  for (const item of ordered) {
    try {
      const verifyOut = execFileSync(
        'ps',
        ['-p', String(item.pid), '-o', 'uid=,lstart=,args='],
        { encoding: 'utf8', timeout: 2000, stdio: ['ignore', 'pipe', 'ignore'] }
      ).trim();
      const m = verifyOut.match(
        /^\s*(\d+)\s+([A-Za-z]{3}\s+[A-Za-z]{3}\s+\d+\s+\d+:\d+:\d+\s+\d{4})\s+(.*)$/
      );
      if (!m) continue;
      if (Number(m[1]) !== uid || m[2].trim() !== item.creationToken) continue;
      let exeCheck = m[3].trim();
      if (process.platform === 'linux') {
        try {
          exeCheck = fs.readlinkSync(`/proc/${item.pid}/exe`);
        } catch {}
      }
      if (!exeCheck.startsWith(prefix)) continue;
      process.kill(item.pid, 'SIGTERM');
      terminated.push(item.pid);
    } catch {}
  }
  return terminated;
}

function normalizeConflictArgs(binaryOrOptions, maybeOptions = {}) {
  let rawBinary = '';
  let opts = maybeOptions || {};
  if (binaryOrOptions && typeof binaryOrOptions === 'object') {
    opts = binaryOrOptions;
    rawBinary = String(opts.binaryPath || opts.executablePath || '');
  } else if (typeof binaryOrOptions === 'string') {
    rawBinary = binaryOrOptions;
  }

  let cfgCdpPort = 9229;
  let cfgExe = '';
  try {
    const { readConfig } = require('./config-store');
    const cfg = readConfig();
    cfgCdpPort = Number(cfg.cdpPort) || 9229;
    cfgExe = String(cfg.executablePath || '');
  } catch {}

  const binaryPath = resolveAntigravityBinary(rawBinary || cfgExe);
  const cdpPort = Number(opts.cdpPort) || cfgCdpPort || 9229;
  const probeWorkbench =
    typeof opts._probeWorkbench === 'function'
      ? opts._probeWorkbench
      : (port) => discoverInspectablePages(port);

  return {
    binaryPath,
    cdpPort,
    dryRun: Boolean(opts.dryRun),
    probeWorkbench
  };
}

async function inspectHostProcessConflict(binaryPath, options = {}) {
  const norm = normalizeConflictArgs(binaryPath, options);
  const discovery = await norm.probeWorkbench(norm.cdpPort);
  const workbenchActive = Boolean(
    discovery && discovery.connected && Array.isArray(discovery.pages) && discovery.pages.length > 0
  );

  if (!norm.binaryPath) {
    return {
      ok: true,
      hasConflict: false,
      workbenchActive,
      activeCdpPort: discovery ? discovery.activePort || null : null,
      windowCount: workbenchActive ? discovery.pages.length : 0,
      binaryPath: '',
      installDir: '',
      orphanCount: 0,
      processes: [],
      skippedReason: workbenchActive ? 'workbench-active' : 'binary-not-found'
    };
  }

  const installDir = resolveSafeInstallDir(norm.binaryPath);
  if (workbenchActive) {
    return {
      ok: true,
      hasConflict: false,
      workbenchActive: true,
      activeCdpPort: discovery.activePort || null,
      windowCount: discovery.pages.length,
      binaryPath: norm.binaryPath,
      installDir,
      orphanCount: 0,
      processes: [],
      skippedReason: 'workbench-active'
    };
  }

  if (!installDir) {
    return {
      ok: true,
      hasConflict: false,
      workbenchActive: false,
      activeCdpPort: null,
      windowCount: 0,
      binaryPath: norm.binaryPath,
      installDir: '',
      orphanCount: 0,
      processes: [],
      skippedReason: 'unsafe-install-dir'
    };
  }

  const processes = listOwnedInstallProcesses(installDir);
  return {
    ok: true,
    hasConflict: processes.length > 0,
    workbenchActive: false,
    activeCdpPort: null,
    windowCount: 0,
    binaryPath: norm.binaryPath,
    installDir,
    orphanCount: processes.length,
    processes
  };
}

async function cleanupOrphanHostProcesses(binaryPath, options = {}) {
  const norm = normalizeConflictArgs(binaryPath, options);
  const inspection = await inspectHostProcessConflict(norm.binaryPath, {
    cdpPort: norm.cdpPort,
    _probeWorkbench: norm.probeWorkbench
  });

  if (inspection.workbenchActive) {
    return {
      ok: true,
      cleaned: false,
      hasConflict: false,
      workbenchActive: true,
      activeCdpPort: inspection.activeCdpPort,
      windowCount: inspection.windowCount,
      binaryPath: inspection.binaryPath,
      installDir: inspection.installDir,
      orphanCount: 0,
      terminatedCount: 0,
      terminatedPids: [],
      skippedReason: 'workbench-active',
      message: 'Active Antigravity workbench window detected; skipped orphan process cleanup.'
    };
  }

  if (!inspection.hasConflict || inspection.processes.length === 0) {
    return {
      ok: true,
      cleaned: false,
      hasConflict: false,
      workbenchActive: false,
      binaryPath: inspection.binaryPath,
      installDir: inspection.installDir,
      orphanCount: 0,
      terminatedCount: 0,
      terminatedPids: [],
      skippedReason: inspection.skippedReason || 'no-orphans',
      message: 'No orphan Antigravity background processes found.'
    };
  }

  if (norm.dryRun) {
    return {
      ok: true,
      cleaned: false,
      dryRun: true,
      hasConflict: true,
      workbenchActive: false,
      binaryPath: inspection.binaryPath,
      installDir: inspection.installDir,
      orphanCount: inspection.processes.length,
      candidates: inspection.processes,
      terminatedCount: 0,
      terminatedPids: [],
      message: `Dry-run: ${inspection.processes.length} orphan process(es) matched.`
    };
  }

  // Re-verify CDP reachability immediately before terminating so a freshly opened window is never touched
  const finalCheck = await norm.probeWorkbench(norm.cdpPort);
  if (finalCheck && finalCheck.connected && Array.isArray(finalCheck.pages) && finalCheck.pages.length > 0) {
    return {
      ok: true,
      cleaned: false,
      hasConflict: false,
      workbenchActive: true,
      activeCdpPort: finalCheck.activePort || null,
      windowCount: finalCheck.pages.length,
      binaryPath: inspection.binaryPath,
      installDir: inspection.installDir,
      orphanCount: 0,
      terminatedCount: 0,
      terminatedPids: [],
      skippedReason: 'workbench-active',
      message: 'Antigravity workbench became active; aborted orphan cleanup.'
    };
  }

  const terminatedPids = terminateVerifiedOrphanProcesses(
    inspection.installDir,
    inspection.processes
  );

  return {
    ok: true,
    cleaned: terminatedPids.length > 0,
    hasConflict: inspection.hasConflict,
    workbenchActive: false,
    binaryPath: inspection.binaryPath,
    installDir: inspection.installDir,
    orphanCount: inspection.processes.length,
    terminatedCount: terminatedPids.length,
    terminatedPids,
    message:
      terminatedPids.length > 0
        ? `Terminated ${terminatedPids.length} orphan Antigravity process(es).`
        : 'No verified orphan processes remained at termination time.'
  };
}

function fileUriToLocalPath(rawUriOrPath) {
  if (rawUriOrPath === null || rawUriOrPath === undefined) return '';
  const trimmed = String(rawUriOrPath).trim();
  if (!trimmed || /[\0\r\n]/.test(trimmed)) return '';
  if (/^file:\/\//i.test(trimmed)) {
    try {
      return path.normalize(fileURLToPath(trimmed));
    } catch {
      try {
        const decoded = decodeURIComponent(trimmed.replace(/^file:\/\/\/?/i, ''));
        if (process.platform === 'win32' && /^[a-zA-Z]:/.test(decoded)) {
          return path.normalize(decoded);
        }
        return path.normalize(process.platform === 'win32' ? decoded : `/${decoded}`);
      } catch {
        return '';
      }
    }
  }
  return path.resolve(trimmed);
}

function findExecutableInPath(names) {
  const pathEnv = String(process.env.PATH || process.env.Path || '');
  if (!pathEnv) return '';
  const dirs = pathEnv.split(path.delimiter).filter(Boolean);
  for (const dir of dirs) {
    for (const name of names) {
      const cand = path.join(dir.trim().replace(/^"|"$/g, ''), name);
      try {
        if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
          return cand;
        }
      } catch {}
    }
  }
  return '';
}

function resolveAgyCliBinary(customCliPath = '', configuredHostBinary = '') {
  if (customCliPath && String(customCliPath).trim()) {
    const explicit = fileUriToLocalPath(customCliPath);
    try {
      if (explicit && fs.existsSync(explicit) && fs.statSync(explicit).isFile()) {
        return explicit;
      }
    } catch {}
    return '';
  }

  const home = os.homedir();
  const candidates = [];
  const hostBin = resolveAntigravityBinary(configuredHostBinary);
  if (hostBin) {
    const hostDir = path.dirname(hostBin);
    if (process.platform === 'win32') {
      candidates.push(
        path.join(hostDir, 'bin', 'agy.cmd'),
        path.join(hostDir, 'bin', 'agy.exe'),
        path.join(hostDir, 'resources', 'app', 'bin', 'agy.cmd')
      );
    } else if (process.platform === 'darwin') {
      const contentsDir = path.resolve(hostDir, '..');
      candidates.push(
        path.join(contentsDir, 'Resources', 'app', 'bin', 'agy'),
        path.join(hostDir, 'bin', 'agy')
      );
    } else {
      candidates.push(
        path.join(hostDir, 'bin', 'agy'),
        path.join(hostDir, 'resources', 'app', 'bin', 'agy')
      );
    }
  }

  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
    candidates.push(
      path.join(localAppData, 'agy', 'bin', 'agy.exe'),
      path.join(localAppData, 'agy', 'bin', 'agy.cmd'),
      path.join(home, '.agy', 'bin', 'agy.exe'),
      path.join(home, '.agy', 'bin', 'agy.cmd'),
      path.join(localAppData, 'Programs', 'Antigravity', 'bin', 'agy.cmd'),
      path.join(localAppData, 'Programs', 'Antigravity', 'bin', 'agy.exe'),
      path.join(localAppData, 'Antigravity', 'bin', 'agy.cmd'),
      path.join(programFiles, 'Antigravity', 'bin', 'agy.cmd'),
      path.join(home, '.antigravity', 'bin', 'agy.cmd'),
      path.join(appData, 'npm', 'agy.cmd')
    );
  } else if (process.platform === 'darwin') {
    candidates.push(
      path.join(home, '.agy', 'bin', 'agy'),
      '/Applications/Antigravity.app/Contents/Resources/app/bin/agy',
      path.join(home, 'Applications', 'Antigravity.app', 'Contents', 'Resources', 'app', 'bin', 'agy'),
      '/opt/homebrew/bin/agy',
      '/usr/local/bin/agy',
      path.join(home, '.local', 'bin', 'agy'),
      path.join(home, '.antigravity', 'bin', 'agy')
    );
  } else {
    candidates.push(
      path.join(home, '.agy', 'bin', 'agy'),
      '/usr/share/antigravity/bin/agy',
      '/opt/Antigravity/bin/agy',
      '/usr/local/bin/agy',
      path.join(home, '.local', 'bin', 'agy'),
      path.join(home, '.antigravity', 'bin', 'agy')
    );
  }

  for (const cand of candidates) {
    try {
      if (cand && fs.existsSync(cand) && fs.statSync(cand).isFile()) {
        return cand;
      }
    } catch {}
  }

  const binNames = process.platform === 'win32' ? ['agy.cmd', 'agy.exe', 'agy.bat', 'agy'] : ['agy'];
  return findExecutableInPath(binNames);
}

function extractWorkspaceDirFromTranscript(transcriptFile) {
  try {
    if (!transcriptFile || !fs.existsSync(transcriptFile)) return '';
    const fd = fs.openSync(transcriptFile, 'r');
    let headText = '';
    try {
      const buf = Buffer.alloc(49152);
      const bytesRead = fs.readSync(fd, buf, 0, buf.length, 0);
      headText = buf.subarray(0, bytesRead).toString('utf8');
    } finally {
      fs.closeSync(fd);
    }
    const uriMatches = headText.match(/file:\/\/\/[^\s"'\\<>]+/gi) || [];
    for (const rawUri of uriMatches) {
      if (/\/\.gemini\/|\/AppData\/|\/\.system_generated\//i.test(rawUri)) continue;
      const localPath = fileUriToLocalPath(rawUri);
      if (!localPath) continue;
      try {
        const st = fs.statSync(localPath);
        if (st.isDirectory()) return localPath;
      } catch {}
    }
  } catch {}
  return '';
}

function resolveAgyCliWorkspace({
  workspacePath = '',
  workspaceUri = '',
  cascadeId = '',
  strictWorkspace = false,
  antigravityDir = ''
} = {}) {
  const rawExplicit = String(workspacePath || workspaceUri || '').trim();
  if (rawExplicit) {
    const resolved = fileUriToLocalPath(rawExplicit);
    if (resolved) {
      try {
        if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
          return { ok: true, cwd: resolved, source: 'explicit' };
        }
      } catch {}
    }
    if (strictWorkspace) {
      return {
        ok: false,
        cwd: resolved || rawExplicit,
        source: 'explicit',
        error: `Workspace directory does not exist: ${resolved || rawExplicit}`
      };
    }
  }

  const cleanCascade = String(cascadeId || '').trim().toLowerCase();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(cleanCascade)) {
    const home = os.homedir();
    const baseAgDir = antigravityDir || path.join(home, '.gemini', 'antigravity');
    const transcriptFile = path.join(
      baseAgDir,
      'brain',
      cleanCascade,
      '.system_generated',
      'logs',
      'transcript.jsonl'
    );
    const fromLog = extractWorkspaceDirFromTranscript(transcriptFile);
    if (fromLog) {
      return { ok: true, cwd: fromLog, source: 'conversation_transcript' };
    }
  }

  const fallbackHome = os.homedir();
  return { ok: true, cwd: fallbackHome, source: 'homedir' };
}

function buildAgyCliEnv({ proxyUrl = '' } = {}, baseEnv = process.env) {
  const env = { ...baseEnv };
  for (const key of Object.keys(env)) {
    if (/^(electron_run_as_node|vscode_ipc_hook|vscode_pid)$/i.test(key)) {
      delete env[key];
    }
  }
  env.COLORTERM = env.COLORTERM || 'truecolor';

  const activeProxy = resolveActiveProxyUrl(proxyUrl);
  if (activeProxy) {
    env.HTTP_PROXY = activeProxy;
    env.HTTPS_PROXY = activeProxy;
    env.http_proxy = activeProxy;
    env.https_proxy = activeProxy;
    env.ALL_PROXY = activeProxy;
    env.all_proxy = activeProxy;
    const mergedNoProxy = mergeNoProxy(env.NO_PROXY || env.no_proxy || '');
    env.NO_PROXY = mergedNoProxy;
    env.no_proxy = mergedNoProxy;
  }

  return { env, activeProxy };
}

function escapePosixSingleQuote(val) {
  return `'${String(val ?? '').replace(/'/g, "'\\''")}'`;
}

function buildPosixCliShellLine({ cliBinary, cwd, env, activeProxy, extraExports = null }) {
  const exportsParts = [
    'unset ELECTRON_RUN_AS_NODE VSCODE_IPC_HOOK VSCODE_PID',
    'export COLORTERM=truecolor'
  ];
  if (extraExports && typeof extraExports === 'object') {
    const extraPairs = [];
    for (const [k, v] of Object.entries(extraExports)) {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) continue;
      if (v === undefined || v === null || v === '') continue;
      extraPairs.push(`${k}=${escapePosixSingleQuote(String(v))}`);
    }
    if (extraPairs.length > 0) {
      exportsParts.push(`export ${extraPairs.join(' ')}`);
    }
  }
  if (activeProxy) {
    const qProxy = escapePosixSingleQuote(activeProxy);
    const qNoProxy = escapePosixSingleQuote((env && env.NO_PROXY) || 'localhost,127.0.0.1,::1');
    exportsParts.push(
      `export HTTP_PROXY=${qProxy} HTTPS_PROXY=${qProxy} http_proxy=${qProxy} https_proxy=${qProxy} NO_PROXY=${qNoProxy} no_proxy=${qNoProxy}`
    );
  }
  return `${exportsParts.join('; ')}; cd ${escapePosixSingleQuote(
    cwd
  )} && exec ${escapePosixSingleQuote(cliBinary)}`;
}

function buildCliTerminalLaunchSpec({
  cliBinary,
  cwd,
  env,
  activeProxy,
  platform = process.platform,
  extraExports = null
}) {
  if (platform === 'win32') {
    const winEnv = { ...env, AGYPLUS_CLI_BIN: String(cliBinary || '') };
    const verbatimCmd =
      '"start "AGY+ CLI" cmd.exe /v:on /d /k chcp 65001 ^>nul ^& call "!AGYPLUS_CLI_BIN!""';
    return {
      terminal: 'cmd-console',
      command: process.env.ComSpec || 'cmd.exe',
      args: ['/d', '/s', '/c', verbatimCmd],
      spawnOptions: {
        cwd,
        env: winEnv,
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
        windowsVerbatimArguments: true
      }
    };
  }

  const posixShellLine = buildPosixCliShellLine({ cliBinary, cwd, env, activeProxy, extraExports });

  if (platform === 'darwin') {
    const appleEscaped = posixShellLine.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    return {
      terminal: 'macos-terminal',
      command: 'osascript',
      args: [
        '-e',
        'tell application "Terminal"',
        '-e',
        'activate',
        '-e',
        `do script "${appleEscaped}"`,
        '-e',
        'end tell'
      ],
      spawnOptions: {
        cwd,
        env,
        detached: true,
        stdio: 'ignore'
      }
    };
  }

  const linuxCandidates = [
    { bin: 'x-terminal-emulator', buildArgs: (line) => ['-e', '/bin/sh', '-c', line] },
    { bin: 'gnome-terminal', buildArgs: (line) => ['--working-directory', cwd, '--', '/bin/sh', '-c', line] },
    { bin: 'konsole', buildArgs: (line) => ['--workdir', cwd, '-e', '/bin/sh', '-c', line] },
    { bin: 'xfce4-terminal', buildArgs: (line) => ['--working-directory', cwd, '-x', '/bin/sh', '-c', line] },
    { bin: 'kitty', buildArgs: (line) => ['--directory', cwd, '/bin/sh', '-c', line] },
    { bin: 'alacritty', buildArgs: (line) => ['--working-directory', cwd, '-e', '/bin/sh', '-c', line] }
  ];
  let chosen = linuxCandidates[0];
  for (const item of linuxCandidates) {
    if (findExecutableInPath([item.bin])) {
      chosen = item;
      break;
    }
  }
  return {
    terminal: chosen.bin,
    command: chosen.bin,
    args: chosen.buildArgs(posixShellLine),
    spawnOptions: {
      cwd,
      env,
      detached: true,
      stdio: 'ignore'
    }
  };
}

function launchAgyCliTerminal(options = {}) {
  const cliBinary = resolveAgyCliBinary(options.cliPath || '', options.executablePath || '');
  if (!cliBinary && !options.dryRun) {
    return {
      ok: false,
      code: 'CLI_NOT_FOUND',
      error: '未检测到本地 agy CLI 可执行文件，请确认已安装 Antigravity CLI 工具'
    };
  }

  const wsRes = resolveAgyCliWorkspace({
    workspacePath: options.workspacePath || '',
    workspaceUri: options.workspaceUri || '',
    cascadeId: options.cascadeId || '',
    strictWorkspace: Boolean(options.strictWorkspace),
    antigravityDir: options.antigravityDir || ''
  });
  if (!wsRes.ok) {
    return {
      ok: false,
      code: 'WORKSPACE_NOT_FOUND',
      error: wsRes.error || '指定的工作区目录不存在'
    };
  }

  const { env, activeProxy } = buildAgyCliEnv(
    { proxyUrl: options.proxyUrl || '' },
    options.baseEnv || process.env
  );
  const effectiveCliBinary = cliBinary || (process.platform === 'win32' ? 'agy.cmd' : 'agy');
  const launchSpec = buildCliTerminalLaunchSpec({
    cliBinary: effectiveCliBinary,
    cwd: wsRes.cwd,
    env,
    activeProxy,
    platform: options.platform || process.platform
  });

  if (options.dryRun) {
    return {
      ok: true,
      dryRun: true,
      cliBinary: effectiveCliBinary,
      cwd: wsRes.cwd,
      workspaceSource: wsRes.source,
      activeProxy,
      terminal: launchSpec.terminal,
      launchSpec
    };
  }

  const child = spawn(launchSpec.command, launchSpec.args, launchSpec.spawnOptions);
  child.on('error', () => {});
  child.unref();

  return {
    ok: true,
    cliBinary: effectiveCliBinary,
    cwd: wsRes.cwd,
    workspaceSource: wsRes.source,
    activeProxy,
    terminal: launchSpec.terminal
  };
}

// === Isolated Multi-Account Session Launcher ===

function writePrivateAtomicFileSync(filePath, contentStr) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}`;
  try {
    fs.writeFileSync(tmpPath, contentStr, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, filePath);
  } finally {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {}
  }
}

function extractIsolatedAccountTokenInput(account) {
  if (!account || typeof account !== 'object') return null;

  let decrypted = null;
  if (typeof account.encryptedTokens === 'string' && account.encryptedTokens.startsWith('enc:v1:')) {
    try {
      const { decryptTokenBundle } = require('./account-vault');
      if (typeof decryptTokenBundle === 'function') {
        decrypted = decryptTokenBundle(account.encryptedTokens);
      }
    } catch {}
  }

  const nested =
    (account.tokens && typeof account.tokens === 'object' ? account.tokens : null) ||
    (account.token && typeof account.token === 'object' ? account.token : null) ||
    decrypted ||
    {};

  const refreshToken = String(
    account.refreshToken ||
      account.refresh_token ||
      nested.refreshToken ||
      nested.refresh_token ||
      ''
  ).trim();
  const accessToken = String(
    account.accessToken ||
      account.access_token ||
      nested.accessToken ||
      nested.access_token ||
      ''
  ).trim();

  if (!refreshToken && !accessToken) return null;

  const rawExpiry =
    account.expiryMs || nested.expiryMs || nested.expiry_date || (nested.expiry ? Date.parse(nested.expiry) : 0);
  const expiryMs = Number.isFinite(Number(rawExpiry)) && Number(rawExpiry) > 0 ? Number(rawExpiry) : 0;

  return {
    accountId: String(account.id || '').trim(),
    email: String(account.email || nested.email || account.id_token_email || '').trim(),
    projectId: String(account.projectId || nested.projectId || nested.project_id || '').trim(),
    authMethod: String(account.authMethod || nested.authMethod || account.auth_method || 'consumer').trim() || 'consumer',
    idToken: String(account.idToken || nested.idToken || nested.id_token || '').trim(),
    accessToken,
    refreshToken,
    expiryMs,
    expiresIn: Number(account.expiresIn || nested.expiresIn || nested.expires_in || 0) || 0
  };
}

function buildIsolatedTokenEnvelope(tokenInput) {
  try {
    const { buildHostTokenEnvelope } = require('./credential-store');
    if (typeof buildHostTokenEnvelope === 'function') {
      return buildHostTokenEnvelope(tokenInput);
    }
  } catch {}

  const expiryMs = Number(tokenInput.expiryMs) > 0 ? Number(tokenInput.expiryMs) : Date.now() + 3500 * 1000;
  const expiresIn = Math.max(
    1,
    Math.round(Number(tokenInput.expiresIn) || Math.max(60, (expiryMs - Date.now()) / 1000))
  );
  const isoExpiry = new Date(expiryMs).toISOString().replace(/\.(\d{3})Z$/, '.$1000Z');
  const envelope = {
    token: {
      access_token: String(tokenInput.accessToken || '').trim(),
      token_type: 'Bearer',
      refresh_token: String(tokenInput.refreshToken || '').trim(),
      expiry: isoExpiry,
      expires_in: expiresIn
    },
    auth_method: String(tokenInput.authMethod || 'consumer').trim() || 'consumer',
    writer_id: crypto.randomBytes(32).toString('base64url')
  };
  if (tokenInput.projectId) {
    envelope.token.project_id = String(tokenInput.projectId).trim();
  }
  if (tokenInput.email) {
    envelope.id_token_email = String(tokenInput.email).trim();
  }
  return envelope;
}

function launchIsolatedAccountSession({
  account,
  workspacePath = '',
  workspaceUri = '',
  mode = 'cli',
  proxyUrl = '',
  executablePath = '',
  cliPath = '',
  cdpPort = 0,
  strictWorkspace = false,
  dryRun = false,
  skipProfileWrite = false,
  platform = process.platform,
  antigravityDir = '',
  baseEnv = process.env
} = {}) {
  const tokenInput = extractIsolatedAccountTokenInput(account);
  if (!tokenInput) {
    return {
      ok: false,
      code: 'MISSING_ACCOUNT_TOKEN',
      error: '缺少有效的账号 OAuth 凭据（refreshToken / accessToken），无法启动隔离工作区'
    };
  }

  const normalizedMode = String(mode || 'cli').trim().toLowerCase() === 'desktop' ? 'desktop' : 'cli';
  const identitySeed =
    tokenInput.accountId ||
    tokenInput.email.toLowerCase() ||
    tokenInput.refreshToken ||
    tokenInput.accessToken;
  const profileHash = crypto
    .createHash('sha256')
    .update(`agyplus-isolated:${identitySeed}`)
    .digest('hex')
    .slice(0, 16);

  const baseAgDir = antigravityDir || path.join(os.homedir(), '.gemini', 'antigravity');
  const profileDir = path.join(baseAgDir, 'agyplus-isolated-profiles', profileHash);
  const isolatedHome = path.join(profileDir, 'home');
  const userDataDir = path.join(profileDir, 'user-data');
  const isolatedGeminiDir = path.join(isolatedHome, '.gemini');
  const standaloneTokenFile = path.join(isolatedGeminiDir, 'jetski-standalone-oauth-token');
  const cliTokenFile = path.join(isolatedGeminiDir, 'antigravity-cli', 'antigravity-oauth-token');
  const desktopFallbackTokenFile = path.join(isolatedGeminiDir, 'antigravity', 'antigravity-oauth-token');

  const wsRes = resolveAgyCliWorkspace({
    workspacePath,
    workspaceUri,
    strictWorkspace: Boolean(strictWorkspace),
    antigravityDir
  });
  if (!wsRes.ok) {
    return {
      ok: false,
      code: 'WORKSPACE_NOT_FOUND',
      error: wsRes.error || '指定的工作区目录不存在'
    };
  }

  if (!skipProfileWrite) {
    const envelope = buildIsolatedTokenEnvelope(tokenInput);
    const tokenJson = JSON.stringify(envelope, null, 2);
    writePrivateAtomicFileSync(standaloneTokenFile, tokenJson);
    writePrivateAtomicFileSync(cliTokenFile, tokenJson);
    writePrivateAtomicFileSync(desktopFallbackTokenFile, tokenJson);
    if (normalizedMode === 'desktop') {
      fs.mkdirSync(userDataDir, { recursive: true });
    }
    try {
      const meta = {
        profileHash,
        accountId: tokenInput.accountId,
        email: tokenInput.email,
        mode: normalizedMode,
        updatedAt: Date.now()
      };
      writePrivateAtomicFileSync(path.join(profileDir, 'profile.json'), JSON.stringify(meta, null, 2));
    } catch {}
  }

  const { env: baseCliEnv, activeProxy } = buildAgyCliEnv({ proxyUrl }, baseEnv);
  const isolatedEnv = {
    ...baseCliEnv,
    AGY_CLI_FORCE_FILE_TOKEN_STORAGE: '1',
    AGYPLUS_ISOLATED_PROFILE: profileHash,
    HOME: isolatedHome
  };
  const envOverrides = {
    AGY_CLI_FORCE_FILE_TOKEN_STORAGE: '1',
    HOME: isolatedHome
  };
  if (platform === 'win32') {
    isolatedEnv.USERPROFILE = isolatedHome;
    envOverrides.USERPROFILE = isolatedHome;
  } else {
    isolatedEnv.XDG_CONFIG_HOME = path.join(isolatedHome, '.config');
    isolatedEnv.XDG_CACHE_HOME = path.join(isolatedHome, '.cache');
    envOverrides.XDG_CONFIG_HOME = isolatedEnv.XDG_CONFIG_HOME;
    envOverrides.XDG_CACHE_HOME = isolatedEnv.XDG_CACHE_HOME;
  }

  const tokenFiles = {
    standaloneTokenFile,
    cliTokenFile,
    desktopFallbackTokenFile
  };

  if (normalizedMode === 'desktop') {
    const binaryPath = resolveAntigravityBinary(executablePath);
    if (!binaryPath && !dryRun) {
      return {
        ok: false,
        code: 'HOST_BINARY_NOT_FOUND',
        error: '未检测到本地 Antigravity 客户端可执行文件'
      };
    }
    const effectiveBinary =
      binaryPath || (platform === 'win32' ? 'Antigravity.exe' : 'Antigravity');
    const flags = [`--user-data-dir=${userDataDir}`];
    const requestedCdpPort = Number(cdpPort);
    if (Number.isInteger(requestedCdpPort) && requestedCdpPort > 0 && requestedCdpPort <= 65535) {
      flags.push(`--remote-debugging-port=${requestedCdpPort}`);
    }
    if (activeProxy) {
      flags.push(`--proxy-server=${activeProxy}`);
      flags.push(`--proxy-bypass-list=${LOOPBACK_PROXY_BYPASS_LIST}`);
    }
    if (wsRes.source === 'explicit' && wsRes.cwd) {
      flags.push(wsRes.cwd);
    }

    const spawnOptions = {
      cwd: wsRes.cwd,
      env: isolatedEnv,
      detached: true,
      stdio: 'ignore'
    };
    const launchSpec = {
      command: effectiveBinary,
      args: flags,
      spawnOptions
    };

    if (dryRun) {
      return {
        ok: true,
        dryRun: true,
        mode: 'desktop',
        profileHash,
        profileDir,
        isolatedHome,
        userDataDir,
        tokenFiles,
        cwd: wsRes.cwd,
        workspaceSource: wsRes.source,
        binaryPath: effectiveBinary,
        flags,
        activeProxy,
        envOverrides,
        launchSpec
      };
    }

    const child = spawn(launchSpec.command, launchSpec.args, launchSpec.spawnOptions);
    child.on('error', () => {});
    child.unref();

    return {
      ok: true,
      mode: 'desktop',
      profileHash,
      profileDir,
      isolatedHome,
      userDataDir,
      tokenFiles,
      cwd: wsRes.cwd,
      workspaceSource: wsRes.source,
      binaryPath: effectiveBinary,
      flags,
      activeProxy,
      envOverrides
    };
  }

  // CLI isolated mode
  const cliBinary = resolveAgyCliBinary(cliPath, executablePath);
  if (!cliBinary && !dryRun) {
    return {
      ok: false,
      code: 'CLI_NOT_FOUND',
      error: '未检测到本地 agy CLI 可执行文件，请确认已安装 Antigravity CLI 工具'
    };
  }

  const effectiveCliBinary = cliBinary || (platform === 'win32' ? 'agy.cmd' : 'agy');
  const launchSpec = buildCliTerminalLaunchSpec({
    cliBinary: effectiveCliBinary,
    cwd: wsRes.cwd,
    env: isolatedEnv,
    activeProxy,
    platform,
    extraExports: envOverrides
  });

  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      mode: 'cli',
      profileHash,
      profileDir,
      isolatedHome,
      tokenFiles,
      cwd: wsRes.cwd,
      workspaceSource: wsRes.source,
      cliBinary: effectiveCliBinary,
      activeProxy,
      terminal: launchSpec.terminal,
      envOverrides,
      launchSpec
    };
  }

  const child = spawn(launchSpec.command, launchSpec.args, launchSpec.spawnOptions);
  child.on('error', () => {});
  child.unref();

  return {
    ok: true,
    mode: 'cli',
    profileHash,
    profileDir,
    isolatedHome,
    tokenFiles,
    cwd: wsRes.cwd,
    workspaceSource: wsRes.source,
    cliBinary: effectiveCliBinary,
    activeProxy,
    terminal: launchSpec.terminal,
    envOverrides
  };
}

// === Local Hub Daemon Discovery & Direct GetModelResponse RPC ===

const HUB_DAEMON_META_MAX_BYTES = 4096;

function isProcessPidAlive(pid) {
  const num = Number(pid);
  if (!Number.isInteger(num) || num <= 0) return false;
  try {
    process.kill(num, 0);
    return true;
  } catch (err) {
    return Boolean(err && err.code === 'EPERM');
  }
}

function discoverLocalHubDaemon(options = {}) {
  const daemonDir =
    options.daemonDir || path.join(os.homedir(), '.gemini', 'antigravity', 'daemon');
  const isPidAliveFn =
    typeof options._isPidAlive === 'function' ? options._isPidAlive : isProcessPidAlive;

  let entries;
  try {
    if (!fs.existsSync(daemonDir)) return null;
    entries = fs.readdirSync(daemonDir, { withFileTypes: true });
  } catch {
    return null;
  }

  const candidates = [];
  for (const entry of entries) {
    if (!entry || !/^hub_[^\\/]+\.json$/i.test(entry.name)) continue;
    const fullPath = path.join(daemonDir, entry.name);
    let st;
    try {
      st = fs.lstatSync(fullPath);
    } catch {
      continue;
    }
    if (!st.isFile() || st.isSymbolicLink()) continue;
    if (st.size <= 0 || st.size > HUB_DAEMON_META_MAX_BYTES) continue;

    let parsed;
    try {
      const raw = fs.readFileSync(fullPath, 'utf8');
      parsed = JSON.parse(raw);
    } catch {
      continue;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) continue;

    const pid = Number(parsed.pid);
    if (!Number.isInteger(pid) || pid <= 0) continue;
    if (!isPidAliveFn(pid)) continue;

    const csrfToken = String(parsed.csrfToken || parsed.csrf_token || '').trim();
    if (!csrfToken) continue;

    const httpPort = Number(parsed.httpPort || parsed.http_port || 0);
    const httpsPort = Number(parsed.httpsPort || parsed.https_port || 0);
    const genericPort = Number(parsed.port || 0);
    const validHttp = Number.isInteger(httpPort) && httpPort > 0 && httpPort <= 65535 ? httpPort : 0;
    const validHttps = Number.isInteger(httpsPort) && httpsPort > 0 && httpsPort <= 65535 ? httpsPort : 0;
    const validGeneric =
      Number.isInteger(genericPort) && genericPort > 0 && genericPort <= 65535 ? genericPort : 0;

    let port = 0;
    let protocol = 'http';
    if (validHttp) {
      port = validHttp;
      protocol = 'http';
    } else if (validHttps) {
      port = validHttps;
      protocol = 'https';
    } else if (validGeneric) {
      port = validGeneric;
      protocol = String(parsed.protocol || '').trim().toLowerCase() === 'https' ? 'https' : 'http';
    } else {
      continue;
    }

    candidates.push({
      port,
      csrfToken,
      pid,
      protocol,
      httpPort: validHttp,
      httpsPort: validHttps,
      lsVersion: String(parsed.lsVersion || parsed.ls_version || '').trim(),
      filePath: fullPath,
      mtimeMs: Number(st.mtimeMs) || 0
    });
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.mtimeMs - a.mtimeMs || b.pid - a.pid);
  const best = candidates[0];
  return {
    port: best.port,
    csrfToken: best.csrfToken,
    pid: best.pid,
    protocol: best.protocol,
    httpPort: best.httpPort,
    httpsPort: best.httpsPort,
    lsVersion: best.lsVersion,
    filePath: best.filePath
  };
}

function sendLoopbackJsonPost({ protocol, port, rpcPath, headers, bodyObj, timeoutMs }) {
  return new Promise((resolve, reject) => {
    const payloadStr = JSON.stringify(bodyObj || {});
    const payloadBuf = Buffer.from(payloadStr, 'utf8');
    const isHttps = protocol === 'https';
    const transport = isHttps ? https : http;
    const maxBytes = 4 * 1024 * 1024;
    let settled = false;

    const doneErr = (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    };
    const doneOk = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };

    const req = transport.request(
      {
        hostname: '127.0.0.1',
        port,
        path: rpcPath,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': String(payloadBuf.length),
          ...headers
        },
        timeout: timeoutMs,
        ...(isHttps ? { rejectUnauthorized: false } : {})
      },
      (res) => {
        const chunks = [];
        let total = 0;
        res.on('data', (chunk) => {
          total += chunk.length;
          if (total > maxBytes) {
            req.destroy(new Error('Local RPC response exceeded size limit'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          doneOk({
            statusCode: res.statusCode || 0,
            headers: res.headers || {},
            bodyText: Buffer.concat(chunks, total).toString('utf8')
          });
        });
        res.on('error', doneErr);
      }
    );
    req.on('timeout', () => req.destroy(new Error(`Local RPC timeout after ${timeoutMs}ms`)));
    req.on('error', doneErr);
    req.write(payloadBuf);
    req.end();
  });
}

function extractModelResponseTextAndUsage(data) {
  if (!data || typeof data !== 'object') {
    return { text: '', usage: null };
  }

  let text = '';
  const directFields = [
    data.response,
    data.text,
    data.content,
    data.output,
    data.message && typeof data.message === 'object' ? data.message.content : '',
    data.result && typeof data.result === 'object' ? data.result.response || data.result.text : ''
  ];
  for (const cand of directFields) {
    if (typeof cand === 'string' && cand.trim()) {
      text = cand.trim();
      break;
    }
  }

  if (!text && Array.isArray(data.candidates) && data.candidates[0]?.content?.parts) {
    const partsText = data.candidates[0].content.parts
      .filter((p) => p && !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('');
    if (partsText.trim()) text = partsText.trim();
  }

  if (!text && Array.isArray(data.choices) && typeof data.choices[0]?.message?.content === 'string') {
    text = data.choices[0].message.content.trim();
  }

  const rawUsage = data.usage || data.modelUsage || data.tokenUsage || data.usageMetadata || null;
  let usage = null;
  if (rawUsage && typeof rawUsage === 'object') {
    const inputTokens =
      Number(rawUsage.inputTokens ?? rawUsage.promptTokens ?? rawUsage.promptTokenCount ?? 0) || 0;
    const outputTokens =
      Number(
        rawUsage.outputTokens ?? rawUsage.completionTokens ?? rawUsage.candidatesTokenCount ?? 0
      ) || 0;
    const cacheReadTokens =
      Number(rawUsage.cacheReadTokens ?? rawUsage.cachedContentTokenCount ?? 0) || 0;
    const totalTokens =
      Number(rawUsage.totalTokens ?? rawUsage.totalTokenCount ?? 0) || inputTokens + outputTokens;
    usage = {
      inputTokens,
      outputTokens,
      cacheReadTokens,
      totalTokens
    };
  }

  return { text, usage };
}

async function callLocalModelResponseRpc({
  prompt,
  systemPrompt = '',
  model = '',
  maxTokens = 0,
  timeoutMs = 20000,
  daemonDir = '',
  _discoverDaemon = null,
  _isPidAlive = null,
  _request = null
} = {}) {
  const cleanPrompt = String(prompt ?? '').trim();
  if (!cleanPrompt) {
    return {
      ok: false,
      fallbackRequired: true,
      statusCode: 0,
      rateLimited: false,
      error: 'Prompt must not be empty'
    };
  }

  const daemon =
    typeof _discoverDaemon === 'function'
      ? _discoverDaemon()
      : discoverLocalHubDaemon({ daemonDir, _isPidAlive });
  if (!daemon || !daemon.port || !daemon.csrfToken) {
    return {
      ok: false,
      fallbackRequired: true,
      statusCode: 0,
      rateLimited: false,
      error: 'No active local Antigravity hub daemon found'
    };
  }

  const cleanSystem = String(systemPrompt ?? '').trim();
  const effectivePrompt = cleanSystem ? `${cleanSystem}\n\n${cleanPrompt}` : cleanPrompt;
  const effectiveTimeoutMs = Math.max(1000, Math.min(60000, Number(timeoutMs) || 20000));
  const rpcPath = '/exa.language_server_pb.LanguageServerService/GetModelResponse';
  const headers = {
    'Connect-Protocol-Version': '1',
    'x-codeium-csrf-token': daemon.csrfToken
  };

  const payload = { prompt: effectivePrompt };
  const trimmedModel = model !== undefined && model !== null ? String(model).trim() : '';
  if (trimmedModel) {
    payload.model = /^\d+$/.test(trimmedModel) ? Number(trimmedModel) : trimmedModel;
  }
  const cleanMaxTokens = Number(maxTokens);
  if (Number.isInteger(cleanMaxTokens) && cleanMaxTokens > 0) {
    payload.maxTokens = Math.min(32768, cleanMaxTokens);
  }

  const endpoints = [{ protocol: daemon.protocol || 'http', port: daemon.port }];
  if (daemon.httpsPort && (daemon.protocol !== 'https' || daemon.httpsPort !== daemon.port)) {
    endpoints.push({ protocol: 'https', port: daemon.httpsPort });
  } else if (daemon.httpPort && (daemon.protocol !== 'http' || daemon.httpPort !== daemon.port)) {
    endpoints.push({ protocol: 'http', port: daemon.httpPort });
  }

  const requestFn = typeof _request === 'function' ? _request : sendLoopbackJsonPost;
  const startedAt = Date.now();
  let lastError = 'Local GetModelResponse RPC unavailable';
  let lastStatusCode = 0;

  for (const ep of endpoints) {
    let res;
    try {
      res = await requestFn({
        protocol: ep.protocol,
        port: ep.port,
        rpcPath,
        headers,
        bodyObj: payload,
        timeoutMs: effectiveTimeoutMs
      });
    } catch (err) {
      lastError = err && err.message ? err.message : String(err);
      continue;
    }

    lastStatusCode = Number(res && res.statusCode) || 0;
    const rawBody = String((res && res.bodyText) || '');

    // If the local LS rejects optional fields (e.g., maxTokens) with unknown_field 400, retry once with minimal payload
    if (
      lastStatusCode === 400 &&
      /unknown\s+field/i.test(rawBody) &&
      ('maxTokens' in payload || 'model' in payload)
    ) {
      try {
        const minimalPayload = { prompt: effectivePrompt };
        if (payload.model !== undefined && !/unknown\s+field\s+"?model"?/i.test(rawBody)) {
          minimalPayload.model = payload.model;
        }
        res = await requestFn({
          protocol: ep.protocol,
          port: ep.port,
          rpcPath,
          headers,
          bodyObj: minimalPayload,
          timeoutMs: effectiveTimeoutMs
        });
        lastStatusCode = Number(res && res.statusCode) || 0;
      } catch (err) {
        lastError = err && err.message ? err.message : String(err);
        break;
      }
    }

    const bodyStr = String((res && res.bodyText) || '');
    let parsed = null;
    try {
      parsed = bodyStr ? JSON.parse(bodyStr) : {};
    } catch {
      parsed = null;
    }

    if (lastStatusCode >= 200 && lastStatusCode < 300) {
      const { text, usage } = extractModelResponseTextAndUsage(parsed);
      if (text) {
        return {
          ok: true,
          fallbackRequired: false,
          text,
          usage,
          model: String(parsed?.model || parsed?.responseModel || trimmedModel || '').trim(),
          daemonPid: daemon.pid,
          daemonPort: ep.port,
          protocol: ep.protocol,
          latencyMs: Math.max(0, Date.now() - startedAt)
        };
      }
      lastError = 'Local GetModelResponse returned empty text';
      break;
    }

    const rpcErrMsg =
      (parsed && (parsed.message || parsed.error?.message || parsed.code)) ||
      bodyStr.slice(0, 200) ||
      `HTTP ${lastStatusCode}`;
    lastError = String(rpcErrMsg).trim();
    break;
  }

  return {
    ok: false,
    fallbackRequired: true,
    statusCode: lastStatusCode,
    rateLimited:
      lastStatusCode === 429 || /resource_exhausted|rate[_\s-]*limit|too\s+many\s+requests/i.test(lastError),
    error: lastError
  };
}

// === Workspace Project File Search (git ls-files + safe fuzzy match) ===

const PROJECT_FILE_IGNORED_SEGMENTS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  '.nuxt',
  'out',
  'coverage',
  '__pycache__',
  '.venv',
  'venv',
  'target'
]);

const PROJECT_FILE_BINARY_EXTS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.bmp', '.tiff', '.psd',
  '.mp3', '.wav', '.ogg', '.mp4', '.mov', '.avi', '.webm',
  '.woff', '.woff2', '.ttf', '.otf', '.eot',
  '.pdf', '.zip', '.tar', '.gz', '.tgz', '.7z', '.rar',
  '.exe', '.dll', '.so', '.dylib', '.bin', '.dat', '.asar',
  '.db', '.db-wal', '.db-shm', '.sqlite', '.sqlite3', '.pb',
  '.class', '.jar', '.pyc', '.o', '.obj', '.a', '.lib', '.wasm', '.node',
  '.dmg', '.pkg', '.nupkg', '.msi', '.iso', '.map'
]);

function isIgnoredProjectRelPath(relPosixPath) {
  const clean = String(relPosixPath || '').replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!clean || clean.includes('\0')) return true;
  const segments = clean.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..') return true;
    if (PROJECT_FILE_IGNORED_SEGMENTS.has(seg.toLowerCase())) return true;
  }
  const base = segments[segments.length - 1].toLowerCase();
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx > 0) {
    const ext = base.slice(dotIdx);
    if (PROJECT_FILE_BINARY_EXTS.has(ext)) return true;
  }
  if (base.endsWith('.db-wal') || base.endsWith('.db-shm')) return true;
  return false;
}

function walkWorkspaceFilesFallback(rootDir, { maxFiles = 2500, maxDepth = 6, budgetMs = 1500 } = {}) {
  const results = [];
  const deadline = Date.now() + budgetMs;
  const queue = [{ abs: rootDir, rel: '', depth: 0 }];

  while (queue.length > 0 && results.length < maxFiles && Date.now() < deadline) {
    const cur = queue.shift();
    let entries;
    try {
      entries = fs.readdirSync(cur.abs, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (results.length >= maxFiles || Date.now() >= deadline) break;
      if (!entry || !entry.name || entry.isSymbolicLink()) continue;
      const lowerName = entry.name.toLowerCase();
      if (PROJECT_FILE_IGNORED_SEGMENTS.has(lowerName)) continue;
      const nextRel = cur.rel ? `${cur.rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (cur.depth + 1 <= maxDepth) {
          queue.push({ abs: path.join(cur.abs, entry.name), rel: nextRel, depth: cur.depth + 1 });
        }
      } else if (entry.isFile()) {
        if (!isIgnoredProjectRelPath(nextRel)) {
          results.push(nextRel);
        }
      }
    }
  }
  return results;
}

function normalizeFuzzyCompact(str) {
  return String(str || '').toLowerCase().replace(/[\\/_.\-\s]+/g, '');
}

function scoreSubsequence(needle, haystack) {
  if (!needle || !haystack || needle.length > haystack.length) return 0;
  let ni = 0;
  let consecutive = 0;
  let bonus = 0;
  for (let hi = 0; hi < haystack.length && ni < needle.length; hi++) {
    if (haystack[hi] === needle[ni]) {
      ni += 1;
      consecutive += 1;
      bonus += consecutive > 1 ? 2 : 1;
    } else {
      consecutive = 0;
    }
  }
  if (ni !== needle.length) return 0;
  return 12 + Math.min(24, bonus);
}

function scoreWorkspaceFileMatch(relPath, rawQuery) {
  const q = String(rawQuery || '').trim();
  if (!q) return 1;

  const lowerPath = relPath.toLowerCase();
  const baseName = path.posix.basename(relPath);
  const lowerBase = baseName.toLowerCase();
  const compactPath = normalizeFuzzyCompact(relPath);
  const compactBase = normalizeFuzzyCompact(baseName);
  const lowerQ = q.toLowerCase();
  const compactQ = normalizeFuzzyCompact(q);

  let score = 0;
  if (lowerPath === lowerQ || lowerBase === lowerQ) {
    score = 160;
  } else if (compactBase && compactBase === compactQ) {
    score = 140;
  } else if (compactBase && compactQ && compactBase.startsWith(compactQ)) {
    score = 105;
  } else if (compactBase && compactQ && compactBase.includes(compactQ)) {
    score = 85;
  } else if (compactPath && compactQ && compactPath.includes(compactQ)) {
    score = 65;
  }

  const tokens = lowerQ
    .split(/[\s/\\_-]+/)
    .map((t) => normalizeFuzzyCompact(t))
    .filter(Boolean);
  if (tokens.length > 0) {
    let matchedTokens = 0;
    let baseTokenHits = 0;
    for (const tok of tokens) {
      if (compactBase.includes(tok)) {
        matchedTokens += 1;
        baseTokenHits += 1;
      } else if (compactPath.includes(tok)) {
        matchedTokens += 1;
      }
    }
    if (matchedTokens === tokens.length) {
      score = Math.max(score, 50 + matchedTokens * 8 + baseTokenHits * 6);
    } else if (tokens.length > 1 && matchedTokens > 0 && score === 0) {
      // Partial token hit only if at least half of meaningful tokens match
      if (matchedTokens >= Math.ceil(tokens.length * 0.6)) {
        score = 20 + matchedTokens * 6 + baseTokenHits * 4;
      }
    }
  }

  if (score === 0 && compactQ.length >= 2) {
    const baseSub = scoreSubsequence(compactQ, compactBase);
    const pathSub = baseSub ? 0 : scoreSubsequence(compactQ, compactPath);
    if (baseSub > 0) score = baseSub + 10;
    else if (pathSub > 0) score = pathSub;
  }

  return score;
}

function buildWorkspaceFilesSummary(allFiles, matchedFiles, query) {
  const dirCounts = new Map();
  for (const rel of allFiles) {
    const slashIdx = rel.indexOf('/');
    const top = slashIdx === -1 ? '(root)' : `${rel.slice(0, slashIdx)}/`;
    dirCounts.set(top, (dirCounts.get(top) || 0) + 1);
  }
  const topDirs = [...dirCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([dir, count]) => `${dir}(${count})`)
    .join(', ');

  const header = query
    ? `Matched ${matchedFiles.length}/${allFiles.length} files for "${query}" | Layout: ${topDirs}`
    : `Indexed ${allFiles.length} files | Layout: ${topDirs}`;
  const lines = [header];
  let totalLen = header.length;
  for (const rel of matchedFiles) {
    if (totalLen + rel.length + 3 > 1800) break;
    lines.push(`- ${rel}`);
    totalLen += rel.length + 3;
  }
  return lines.join('\n');
}

async function listWorkspaceProjectFiles(workspacePath, query = '', limit = 40, options = {}) {
  const cleanQuery = String(query ?? '').trim().slice(0, 200);
  const maxResults = Math.max(1, Math.min(200, Math.round(Number(limit) || 40)));
  const rawInput = String(workspacePath ?? '').trim();

  if (!rawInput || /[\0\r\n]/.test(rawInput)) {
    return {
      ok: false,
      root: '',
      source: '',
      query: cleanQuery,
      totalIndexed: 0,
      matchedCount: 0,
      files: [],
      summary: '',
      error: 'Invalid workspace directory path'
    };
  }

  const localPath = fileUriToLocalPath(rawInput);
  if (!localPath) {
    return {
      ok: false,
      root: '',
      source: '',
      query: cleanQuery,
      totalIndexed: 0,
      matchedCount: 0,
      files: [],
      summary: '',
      error: 'Unable to resolve workspace directory path'
    };
  }

  let root = '';
  try {
    if (!fs.existsSync(localPath) || !fs.statSync(localPath).isDirectory()) {
      return {
        ok: false,
        root: localPath,
        source: '',
        query: cleanQuery,
        totalIndexed: 0,
        matchedCount: 0,
        files: [],
        summary: '',
        error: `Workspace directory does not exist: ${localPath}`
      };
    }
    root = fs.realpathSync(localPath);
  } catch {
    return {
      ok: false,
      root: localPath,
      source: '',
      query: cleanQuery,
      totalIndexed: 0,
      matchedCount: 0,
      files: [],
      summary: '',
      error: `Workspace directory is inaccessible: ${localPath}`
    };
  }

  let rawPaths = [];
  let source = 'git';
  const timeoutMs = Math.max(500, Math.min(5000, Number(options.timeoutMs) || 3000));

  try {
    const gitOut =
      typeof options._execGit === 'function'
        ? await Promise.resolve(options._execGit(root, timeoutMs))
        : await execFileAsync(
            'git',
            ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
            {
              cwd: root,
              timeout: timeoutMs,
              maxBuffer: 8 * 1024 * 1024
            }
          );
    rawPaths = String(gitOut || '')
      .split('\0')
      .map((s) => s.replace(/\\/g, '/').trim())
      .filter(Boolean);
  } catch {
    source = 'fs';
    rawPaths = walkWorkspaceFilesFallback(root);
  }

  const deduped = [];
  const seen = new Set();
  for (const rel of rawPaths) {
    if (isIgnoredProjectRelPath(rel)) continue;
    if (seen.has(rel)) continue;
    seen.add(rel);
    deduped.push(rel);
  }

  let matched;
  if (!cleanQuery) {
    matched = [...deduped].sort((a, b) => {
      const da = a.split('/').length;
      const db = b.split('/').length;
      if (da !== db) return da - db;
      return a.localeCompare(b);
    });
  } else {
    const scored = [];
    for (const rel of deduped) {
      const sc = scoreWorkspaceFileMatch(rel, cleanQuery);
      if (sc > 0) {
        scored.push({ rel, score: sc, depth: rel.split('/').length });
      }
    }
    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.depth !== b.depth) return a.depth - b.depth;
      if (a.rel.length !== b.rel.length) return a.rel.length - b.rel.length;
      return a.rel.localeCompare(b.rel);
    });
    matched = scored.map((item) => item.rel);
  }

  const files = matched.slice(0, maxResults);
  const summary = buildWorkspaceFilesSummary(deduped, files, cleanQuery);

  return {
    ok: true,
    root,
    source,
    query: cleanQuery,
    totalIndexed: deduped.length,
    matchedCount: matched.length,
    files,
    summary
  };
}

module.exports = {
  LOOPBACK_PROXY_BYPASS_LIST,
  REQUIRED_NO_PROXY_ENTRIES,
  COMMON_LOCAL_PROXY_PORTS,
  mergeNoProxy,
  probeWindowsAntigravityInstallPaths,
  resolveAntigravityBinary,
  parseWindowsProxyRegistryDetails,
  parseWindowsProxyRegistryOutput,
  parseMacScutilProxyOutput,
  inspectSystemProxyDetails,
  detectSystemProxyUrl,
  resolveActiveProxyUrl,
  parseProxyHostPort,
  probeTcpEndpoint,
  detectLocalProxies,
  inspectProxyRuntimeHealth,
  buildLaunchFlags,
  launchAntigravityClient,
  readHostBinaryStamp,
  resolveHostPendingUpdateDirs,
  inspectHostPendingUpdate,
  isHostUpdaterProcessRow,
  listRunningHostUpdaterProcesses,
  listRunningHostUpdaterProcessesAsync,
  isHostUpdaterRunning,
  isHostUpdaterRunningAsync,
  inspectRunningHostFlags,
  inspectRunningHostFlagsAsync,
  detectRunningHostWithoutCdp,
  relaunchHostWithCdp,
  resolveSafeInstallDir,
  inspectHostProcessConflict,
  cleanupOrphanHostProcesses,
  fileUriToLocalPath,
  resolveAgyCliBinary,
  resolveAgyCliWorkspace,
  buildAgyCliEnv,
  buildCliTerminalLaunchSpec,
  launchAgyCliTerminal,
  launchIsolatedAccountSession,
  isProcessPidAlive,
  discoverLocalHubDaemon,
  callLocalModelResponseRpc,
  listWorkspaceProjectFiles
};
