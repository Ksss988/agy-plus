const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const tls = require('tls');
const zlib = require('zlib');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const {
  PROJECT_ROOT,
  IS_INSTALLED_IN_NODE_MODULES,
  readConfig,
  normalizeGithubRepo
} = require('./config-store');
const { resolveActiveProxyUrl } = require('./process-launcher');

const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_DOWNLOAD_BYTES = 128 * 1024 * 1024;
const MAX_ZIP_ENTRY_BYTES = 64 * 1024 * 1024;
const MAX_ZIP_TOTAL_BYTES = 256 * 1024 * 1024;

let cachedUpdateEntry = null;

function clearUpdateCache() {
  cachedUpdateEntry = null;
}

function detectInstallMode() {
  return IS_INSTALLED_IN_NODE_MODULES ? 'npm-global' : 'portable';
}

function readLocalPackageJson() {
  try {
    const raw = fs.readFileSync(path.join(PROJECT_ROOT, 'package.json'), 'utf8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function readCurrentVersion() {
  const pkg = readLocalPackageJson();
  return String(pkg.version || '0.1.0').trim() || '0.1.0';
}

function resolvePackageRepositoryCoord() {
  const pkg = readLocalPackageJson();
  const repoField = pkg.repository;
  if (!repoField) return '';
  if (typeof repoField === 'string') {
    return normalizeGithubRepo(repoField);
  }
  if (typeof repoField === 'object' && repoField.url) {
    return normalizeGithubRepo(repoField.url);
  }
  return '';
}

function hasOfficialPackageRepo() {
  return Boolean(resolvePackageRepositoryCoord());
}

function resolveGithubRepo(explicitRepo = '', { allowCustomRepo = true } = {}) {
  const officialCoord = resolvePackageRepositoryCoord();
  if (!allowCustomRepo) {
    if (officialCoord) return officialCoord;
    return normalizeGithubRepo(readConfig().githubRepo);
  }
  const candidates = [
    explicitRepo,
    readConfig().githubRepo,
    process.env.AGYPLUS_GITHUB_REPO,
    officialCoord
  ];
  for (const candidate of candidates) {
    const normalized = normalizeGithubRepo(candidate);
    if (normalized) return normalized;
  }
  return '';
}

function parseSemver(versionStr) {
  const cleaned = String(versionStr ?? '')
    .trim()
    .replace(/^[vV]/, '');
  if (!cleaned) return null;
  const match = cleaned.match(
    /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/
  );
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split('.') : [],
    raw: cleaned
  };
}

function comparePrereleaseIdentifiers(preA, preB) {
  if (preA.length === 0 && preB.length === 0) return 0;
  if (preA.length === 0) return 1;
  if (preB.length === 0) return -1;

  const len = Math.max(preA.length, preB.length);
  for (let i = 0; i < len; i++) {
    if (i >= preA.length) return -1;
    if (i >= preB.length) return 1;
    const idA = preA[i];
    const idB = preB[i];
    if (idA === idB) continue;
    const numA = /^\d+$/.test(idA);
    const numB = /^\d+$/.test(idB);
    if (numA && numB) {
      const diff = Number(idA) - Number(idB);
      if (diff !== 0) return diff > 0 ? 1 : -1;
    } else if (numA && !numB) {
      return -1;
    } else if (!numA && numB) {
      return 1;
    } else {
      return idA > idB ? 1 : -1;
    }
  }
  return 0;
}

function compareSemver(a, b) {
  const va = parseSemver(a);
  const vb = parseSemver(b);
  if (!va && !vb) return 0;
  if (!va) return -1;
  if (!vb) return 1;
  if (va.major !== vb.major) return va.major > vb.major ? 1 : -1;
  if (va.minor !== vb.minor) return va.minor > vb.minor ? 1 : -1;
  if (va.patch !== vb.patch) return va.patch > vb.patch ? 1 : -1;
  return comparePrereleaseIdentifiers(va.prerelease, vb.prerelease);
}

function requestSingleHttpsBufferDirect(
  targetUrl,
  { method = 'GET', headers = {}, timeoutMs = 25000, maxBytes = MAX_DOWNLOAD_BYTES } = {}
) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      targetUrl,
      { method, headers, timeout: timeoutMs },
      (res) => {
        const chunks = [];
        let total = 0;
        res.on('data', (chunk) => {
          total += chunk.length;
          if (total > maxBytes) {
            req.destroy(new Error(`Response exceeded maximum allowed size (${maxBytes} bytes)`));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode || 0,
            headers: res.headers || {},
            bodyBuffer: Buffer.concat(chunks, total)
          });
        });
        res.on('error', reject);
      }
    );
    req.on('timeout', () => req.destroy(new Error('HTTPS request timed out')));
    req.on('error', reject);
    req.end();
  });
}

function requestSingleHttpsBufferViaConnect(
  targetUrl,
  proxyUrlStr,
  { method = 'GET', headers = {}, timeoutMs = 25000, maxBytes = MAX_DOWNLOAD_BYTES } = {}
) {
  return new Promise((resolve, reject) => {
    const proxyUrl = new URL(proxyUrlStr);
    const targetPort = Number(targetUrl.port) || 443;
    const proxyHeaders = {
      Host: `${targetUrl.hostname}:${targetPort}`
    };
    if (proxyUrl.username || proxyUrl.password) {
      const auth = Buffer.from(
        `${decodeURIComponent(proxyUrl.username)}:${decodeURIComponent(proxyUrl.password)}`,
        'utf8'
      ).toString('base64');
      proxyHeaders['Proxy-Authorization'] = `Basic ${auth}`;
    }

    const connectTransport = proxyUrl.protocol === 'https:' ? https : http;
    const connectReq = connectTransport.request({
      host: proxyUrl.hostname,
      port: Number(proxyUrl.port) || (proxyUrl.protocol === 'https:' ? 443 : 80),
      method: 'CONNECT',
      path: `${targetUrl.hostname}:${targetPort}`,
      headers: proxyHeaders,
      timeout: Math.min(timeoutMs, 8000)
    });

    connectReq.on('connect', (res, socket) => {
      if (res.statusCode !== 200) {
        socket.destroy();
        reject(new Error(`Proxy CONNECT failed with HTTP ${res.statusCode}`));
        return;
      }
      const tlsSocket = tls.connect({
        socket,
        servername: targetUrl.hostname
      });
      let settled = false;
      const failOnce = (err) => {
        if (settled) return;
        settled = true;
        try {
          tlsSocket.destroy();
        } catch {}
        reject(err);
      };
      tlsSocket.once('error', failOnce);
      tlsSocket.once('secureConnect', () => {
        const tunnelAgent = new https.Agent({
          keepAlive: false,
          createConnection: () => tlsSocket
        });
        const req = https.request(
          {
            hostname: targetUrl.hostname,
            port: targetPort,
            path: `${targetUrl.pathname}${targetUrl.search || ''}`,
            method,
            headers,
            agent: tunnelAgent,
            timeout: timeoutMs
          },
          (httpsRes) => {
            const chunks = [];
            let total = 0;
            httpsRes.on('data', (chunk) => {
              total += chunk.length;
              if (total > maxBytes) {
                req.destroy(new Error(`Response exceeded maximum allowed size (${maxBytes} bytes)`));
                return;
              }
              chunks.push(chunk);
            });
            httpsRes.on('end', () => {
              if (settled) return;
              settled = true;
              resolve({
                statusCode: httpsRes.statusCode || 0,
                headers: httpsRes.headers || {},
                bodyBuffer: Buffer.concat(chunks, total)
              });
            });
            httpsRes.on('error', failOnce);
          }
        );
        req.on('timeout', () => req.destroy(new Error('Proxied HTTPS request timed out')));
        req.on('error', failOnce);
        req.end();
      });
    });

    connectReq.on('timeout', () => connectReq.destroy(new Error('Proxy CONNECT timeout')));
    connectReq.on('error', reject);
    connectReq.end();
  });
}

const ALLOWED_UPDATE_EXACT_HOSTS = new Set([
  'github.com',
  'api.github.com',
  'codeload.github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'raw.githubusercontent.com',
  'registry.npmjs.org',
  'registry.npmmirror.com'
]);

function isAllowedUpdateHost(hostname) {
  const host = String(hostname || '')
    .trim()
    .toLowerCase()
    .replace(/\.$/, '');
  if (!host || host.includes('/') || host.includes(':')) return false;
  if (ALLOWED_UPDATE_EXACT_HOSTS.has(host)) return true;
  if (host.endsWith('.githubusercontent.com')) {
    const sub = host.slice(0, -'.githubusercontent.com'.length);
    return /^[a-z0-9-]+(?:\.[a-z0-9-]+)*$/.test(sub);
  }
  return false;
}

function isAllowedGithubReleaseHost(hostname) {
  const host = String(hostname || '')
    .trim()
    .toLowerCase()
    .replace(/\.$/, '');
  if (!host || host.includes('/') || host.includes(':')) return false;
  if (host === 'github.com') return true;
  if (host.endsWith('.githubusercontent.com')) {
    const sub = host.slice(0, -'.githubusercontent.com'.length);
    return /^[a-z0-9-]+(?:\.[a-z0-9-]+)*$/.test(sub);
  }
  return false;
}

function assertAllowedUpdateUrl(urlInput) {
  const parsed = urlInput instanceof URL ? urlInput : new URL(String(urlInput));
  if (parsed.protocol !== 'https:') {
    throw new Error(`Refusing non-HTTPS update URL: ${parsed.protocol}`);
  }
  if (parsed.username || parsed.password) {
    throw new Error('Refusing update URL containing embedded credentials');
  }
  if (!isAllowedUpdateHost(parsed.hostname)) {
    throw new Error(`Refusing untrusted update host: ${parsed.hostname}`);
  }
  return parsed;
}

function assertAllowedGithubAssetUrl(urlInput) {
  const parsed = urlInput instanceof URL ? urlInput : new URL(String(urlInput));
  if (parsed.protocol !== 'https:') {
    throw new Error(`Refusing non-HTTPS GitHub asset URL: ${parsed.protocol}`);
  }
  if (parsed.username || parsed.password) {
    throw new Error('Refusing GitHub asset URL containing embedded credentials');
  }
  if (!isAllowedGithubReleaseHost(parsed.hostname)) {
    throw new Error(`Refusing untrusted GitHub asset host: ${parsed.hostname}`);
  }
  return parsed;
}

async function requestHttpsBuffer(
  rawUrl,
  {
    method = 'GET',
    headers = {},
    timeoutMs = 25000,
    maxRedirects = 5,
    maxBytes = MAX_DOWNLOAD_BYTES,
    hostValidator = isAllowedUpdateHost
  } = {}
) {
  let currentUrl =
    hostValidator === isAllowedGithubReleaseHost
      ? assertAllowedGithubAssetUrl(rawUrl)
      : assertAllowedUpdateUrl(rawUrl);
  let currentMethod = method;
  let currentHeaders = {
    'User-Agent': `agy-plus/${readCurrentVersion()}`,
    ...headers
  };

  const cfg = readConfig();
  const activeProxy = resolveActiveProxyUrl(cfg.proxyUrl);

  for (let hop = 0; hop <= maxRedirects; hop++) {
    if (!hostValidator(currentUrl.hostname)) {
      throw new Error(`Refusing untrusted update host: ${currentUrl.hostname}`);
    }

    let res = null;
    if (activeProxy && /^https?:/i.test(activeProxy)) {
      try {
        res = await requestSingleHttpsBufferViaConnect(currentUrl, activeProxy, {
          method: currentMethod,
          headers: currentHeaders,
          timeoutMs,
          maxBytes
        });
      } catch {
        res = null;
      }
    }
    if (!res) {
      res = await requestSingleHttpsBufferDirect(currentUrl, {
        method: currentMethod,
        headers: currentHeaders,
        timeoutMs,
        maxBytes
      });
    }

    const code = res.statusCode;
    if (
      (code === 301 || code === 302 || code === 303 || code === 307 || code === 308) &&
      res.headers.location
    ) {
      if (hop === maxRedirects) {
        throw new Error(`Too many HTTPS redirects (>${maxRedirects})`);
      }
      const nextUrl = new URL(String(res.headers.location), currentUrl);
      if (nextUrl.protocol !== 'https:') {
        throw new Error(`Refusing insecure redirect target: ${nextUrl.protocol}`);
      }
      if (!hostValidator(nextUrl.hostname)) {
        throw new Error(`Refusing redirect to untrusted update host: ${nextUrl.hostname}`);
      }
      if (nextUrl.origin !== currentUrl.origin) {
        const sanitized = { ...currentHeaders };
        delete sanitized.Authorization;
        delete sanitized.authorization;
        currentHeaders = sanitized;
      }
      if (code === 303) currentMethod = 'GET';
      currentUrl = nextUrl;
      continue;
    }

    return {
      ...res,
      finalUrl: currentUrl.toString()
    };
  }

  throw new Error('Redirect resolution failed');
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function sha256Hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function verifyAssetSha256(buf, assetName, sha256SumsText) {
  const actualHash = sha256Hex(buf).toLowerCase();
  const sumsRaw = String(sha256SumsText || '').trim();
  if (!sumsRaw) {
    return { verified: false, actualHash, expectedHash: '' };
  }

  const targetBase = path.posix.basename(String(assetName || '').replace(/\\/g, '/'));
  let expectedHash = '';
  for (const line of sumsRaw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = trimmed.match(/^([0-9a-fA-F]{64})\s+\*?(.+?)$/);
    if (!match) continue;
    const listedFile = path.posix.basename(match[2].trim().replace(/\\/g, '/'));
    if (listedFile === targetBase) {
      expectedHash = match[1].toLowerCase();
      break;
    }
  }

  if (!expectedHash) {
    throw new Error(`校验文件 SHA256SUMS.txt 中未找到 ${targetBase} 的哈希记录`);
  }
  if (actualHash !== expectedHash) {
    throw new Error(`更新包 SHA-256 校验失败（期望 ${expectedHash.slice(0, 12)}...，实际 ${actualHash.slice(0, 12)}...）`);
  }
  return { verified: true, actualHash, expectedHash };
}

function validateZipEntryPath(rawEntryName, destDir) {
  const nameStr = String(rawEntryName ?? '');
  if (!nameStr || nameStr.includes('\0')) {
    throw new Error('Unsafe ZIP entry path rejected (Zip-Slip): empty or null byte');
  }
  if (/^[\\/]|^[a-zA-Z]:/.test(nameStr)) {
    throw new Error(`Unsafe ZIP entry path rejected (Zip-Slip): ${nameStr}`);
  }

  const normalizedPosix = nameStr.replace(/\\/g, '/');
  const isDirectory = normalizedPosix.endsWith('/');
  const rawSegments = normalizedPosix.split('/').filter((seg) => seg.length > 0);
  if (rawSegments.length === 0) {
    throw new Error(`Unsafe ZIP entry path rejected (Zip-Slip): ${nameStr}`);
  }
  for (const seg of rawSegments) {
    if (seg === '.' || seg === '..') {
      throw new Error(`Unsafe ZIP entry path rejected (Zip-Slip): ${nameStr}`);
    }
  }

  const resolvedDest = path.resolve(destDir);
  const targetPath = path.resolve(resolvedDest, ...rawSegments);
  const relFromDest = path.relative(resolvedDest, targetPath);
  if (
    !relFromDest ||
    relFromDest.startsWith('..') ||
    path.isAbsolute(relFromDest)
  ) {
    throw new Error(`Unsafe ZIP entry path rejected (Zip-Slip): ${nameStr}`);
  }

  return {
    targetPath,
    relPosix: rawSegments.join('/'),
    isDirectory
  };
}

function locateEocdOffset(zipBuf) {
  if (!Buffer.isBuffer(zipBuf) || zipBuf.length < 22) {
    throw new Error('Invalid ZIP archive: buffer too small');
  }
  const minPos = Math.max(0, zipBuf.length - 65557);
  for (let pos = zipBuf.length - 22; pos >= minPos; pos--) {
    if (zipBuf.readUInt32LE(pos) === 0x06054b50) {
      const commentLen = zipBuf.readUInt16LE(pos + 20);
      if (pos + 22 + commentLen === zipBuf.length) {
        return pos;
      }
    }
  }
  throw new Error('Invalid ZIP archive: End of Central Directory not found');
}

function extractZipBufferToDir(zipBuf, destDir) {
  const eocdOffset = locateEocdOffset(zipBuf);
  const totalEntries = zipBuf.readUInt16LE(eocdOffset + 10);
  const cdSize = zipBuf.readUInt32LE(eocdOffset + 12);
  const cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);

  if (cdOffset + cdSize > eocdOffset) {
    throw new Error('Invalid ZIP archive: Central Directory out of bounds');
  }

  fs.mkdirSync(destDir, { recursive: true });
  let cursor = cdOffset;
  let totalUncompressed = 0;
  const extractedFiles = [];

  for (let i = 0; i < totalEntries; i++) {
    if (cursor + 46 > eocdOffset || zipBuf.readUInt32LE(cursor) !== 0x02014b50) {
      throw new Error('Invalid ZIP archive: malformed Central Directory header');
    }

    const method = zipBuf.readUInt16LE(cursor + 10);
    const expectedCrc = zipBuf.readUInt32LE(cursor + 16);
    const compressedSize = zipBuf.readUInt32LE(cursor + 20);
    const uncompressedSize = zipBuf.readUInt32LE(cursor + 24);
    const nameLen = zipBuf.readUInt16LE(cursor + 28);
    const extraLen = zipBuf.readUInt16LE(cursor + 30);
    const commentLen = zipBuf.readUInt16LE(cursor + 32);
    const externalAttr = zipBuf.readUInt32LE(cursor + 38);
    const localHeaderOffset = zipBuf.readUInt32LE(cursor + 42);

    const nameEnd = cursor + 46 + nameLen;
    if (nameEnd + extraLen + commentLen > eocdOffset) {
      throw new Error('Invalid ZIP archive: truncated Central Directory entry');
    }

    const rawEntryName = zipBuf.subarray(cursor + 46, nameEnd).toString('utf8');
    cursor = nameEnd + extraLen + commentLen;

    const unixMode = (externalAttr >>> 16) & 0xffff;
    if ((unixMode & 0o170000) === 0o120000) {
      throw new Error(`Unsafe ZIP symlink entry rejected: ${rawEntryName}`);
    }

    const { targetPath, relPosix, isDirectory } = validateZipEntryPath(rawEntryName, destDir);
    if (isDirectory) {
      fs.mkdirSync(targetPath, { recursive: true });
      continue;
    }

    if (uncompressedSize > MAX_ZIP_ENTRY_BYTES) {
      throw new Error(`ZIP entry exceeds size limit (${relPosix})`);
    }
    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_ZIP_TOTAL_BYTES) {
      throw new Error('ZIP archive total uncompressed size exceeds safety limit');
    }

    if (localHeaderOffset + 30 > zipBuf.length || zipBuf.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      throw new Error(`Invalid ZIP local header for ${relPosix}`);
    }
    const localNameLen = zipBuf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = zipBuf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > zipBuf.length) {
      throw new Error(`Truncated ZIP entry payload for ${relPosix}`);
    }

    const compressedSlice = zipBuf.subarray(dataStart, dataEnd);
    let rawData;
    if (method === 0) {
      rawData = Buffer.from(compressedSlice);
    } else if (method === 8) {
      rawData = zlib.inflateRawSync(compressedSlice, { maxOutputLength: MAX_ZIP_ENTRY_BYTES });
    } else {
      throw new Error(`Unsupported ZIP compression method (${method}) for ${relPosix}`);
    }

    if (rawData.length !== uncompressedSize) {
      throw new Error(`ZIP size mismatch for ${relPosix}`);
    }
    if (crc32(rawData) !== expectedCrc) {
      throw new Error(`ZIP CRC-32 checksum mismatch for ${relPosix}`);
    }

    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    const isExec =
      (unixMode & 0o111) !== 0 ||
      relPosix.endsWith('.command') ||
      relPosix.endsWith('bin/agy-plus.js');
    fs.writeFileSync(targetPath, rawData, isExec ? { mode: 0o755 } : undefined);
    extractedFiles.push(relPosix);
  }

  return extractedFiles;
}

function findReleaseAssets(assets) {
  const list = Array.isArray(assets) ? assets : [];
  const portableAsset =
    list.find(
      (a) =>
        a &&
        typeof a.name === 'string' &&
        /^agy-plus-v.*-portable\.zip$/i.test(a.name) &&
        typeof a.browser_download_url === 'string'
    ) ||
    list.find(
      (a) =>
        a &&
        typeof a.name === 'string' &&
        /portable\.zip$/i.test(a.name) &&
        typeof a.browser_download_url === 'string'
    ) ||
    null;

  const checksumAsset =
    list.find(
      (a) =>
        a &&
        typeof a.name === 'string' &&
        /^SHA256SUMS\.txt$/i.test(a.name) &&
        typeof a.browser_download_url === 'string'
    ) || null;

  return { portableAsset, checksumAsset };
}

async function fetchNpmLatestMetadata({ packageName = 'agy-plus', timeoutMs = 10000 } = {}) {
  const cleanPkg = String(packageName || 'agy-plus').trim() || 'agy-plus';
  const encodedPkg = encodeURIComponent(cleanPkg);
  const registries = ['registry.npmjs.org', 'registry.npmmirror.com'];
  let lastError = null;

  for (const registryHost of registries) {
    const url = `https://${registryHost}/${encodedPkg}/latest`;
    let res;
    try {
      res = await requestHttpsBuffer(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs,
        maxRedirects: 3,
        maxBytes: 1024 * 1024
      });
    } catch (err) {
      lastError = err;
      continue;
    }

    if (res.statusCode === 404) {
      return {
        ok: true,
        found: false,
        notFound: true,
        statusCode: 404,
        version: '',
        repo: '',
        registry: registryHost,
        error: ''
      };
    }

    if (res.statusCode < 200 || res.statusCode >= 300) {
      lastError = new Error(`npm registry (${registryHost}) HTTP ${res.statusCode}`);
      if (res.statusCode >= 500 || res.statusCode === 429) {
        continue;
      }
      break;
    }

    let data = {};
    try {
      data = JSON.parse(res.bodyBuffer.toString('utf8') || '{}');
    } catch (err) {
      lastError = new Error(`Invalid JSON from ${registryHost}: ${err.message}`);
      continue;
    }

    const parsedVer = parseSemver(data.version);
    if (!parsedVer) {
      lastError = new Error(`Invalid semver version in npm metadata: ${data.version}`);
      continue;
    }

    const rawRepo =
      data.repository && typeof data.repository === 'object'
        ? data.repository.url || ''
        : data.repository || '';
    return {
      ok: true,
      found: true,
      notFound: false,
      statusCode: res.statusCode,
      version: parsedVer.raw,
      repo: normalizeGithubRepo(rawRepo),
      registry: registryHost,
      error: ''
    };
  }

  return {
    ok: false,
    found: false,
    notFound: false,
    statusCode: 0,
    version: '',
    repo: '',
    registry: '',
    error: lastError ? lastError.message || String(lastError) : 'npm metadata fetch failed'
  };
}

function parseSha256SumsManifest(sumsText) {
  const raw = String(sumsText || '').trim();
  if (!raw) {
    return {
      ok: false,
      version: '',
      parsedVersion: null,
      portableAssetName: '',
      assets: []
    };
  }

  const assets = [];
  const seen = new Set();
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = trimmed.match(/^([0-9a-fA-F]{64})\s+\*?(.+?)$/);
    if (!match) continue;
    const sha256 = match[1].toLowerCase();
    const rawFile = match[2].trim().replace(/\\/g, '/');
    if (!rawFile || rawFile.includes('\0')) continue;
    const name = path.posix.basename(rawFile);
    if (!name || name === '.' || name === '..' || seen.has(name)) continue;
    seen.add(name);
    assets.push({ name, sha256 });
  }

  const portableEntry =
    assets.find((a) => /^agy-plus-v[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?-portable\.zip$/i.test(a.name)) ||
    assets.find((a) => /portable\.zip$/i.test(a.name)) ||
    null;

  let parsedVersion = null;
  const extractFromName = (name) => {
    const mPortable = String(name || '').match(
      /^agy-plus-v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)-portable\.zip$/i
    );
    if (mPortable) return parseSemver(mPortable[1]);
    const mAsset = String(name || '').match(
      /(?:^|[-_])v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)(?=[-._]|$)/i
    );
    if (mAsset) return parseSemver(mAsset[1]);
    return null;
  };

  if (portableEntry) {
    parsedVersion = extractFromName(portableEntry.name);
  }
  if (!parsedVersion) {
    for (const entry of assets) {
      const candidate = extractFromName(entry.name);
      if (candidate) {
        parsedVersion = candidate;
        break;
      }
    }
  }

  return {
    ok: Boolean(parsedVersion),
    version: parsedVersion ? parsedVersion.raw : '',
    parsedVersion: parsedVersion || null,
    portableAssetName: portableEntry ? portableEntry.name : '',
    assets
  };
}

async function fetchGithubLatestReleaseViaChecksums(repo, options = {}) {
  const cleanRepo = normalizeGithubRepo(repo);
  if (!cleanRepo) {
    return {
      ok: false,
      notFound: false,
      rateLimitedOrNetwork: false,
      statusCode: 0,
      source: 'github-checksums',
      error: 'Invalid GitHub repository coordinate'
    };
  }

  const latestSumsUrl = `https://github.com/${cleanRepo}/releases/latest/download/SHA256SUMS.txt`;
  assertAllowedGithubAssetUrl(latestSumsUrl);
  const reqFn = typeof options._request === 'function' ? options._request : requestHttpsBuffer;

  let res;
  try {
    res = await reqFn(latestSumsUrl, {
      method: 'GET',
      headers: { Accept: 'text/plain, application/octet-stream' },
      timeoutMs: Math.max(2000, Number(options.timeoutMs) || 18000),
      maxRedirects: 5,
      maxBytes: 512 * 1024,
      hostValidator: isAllowedGithubReleaseHost
    });
  } catch (err) {
    return {
      ok: false,
      notFound: false,
      rateLimitedOrNetwork: true,
      statusCode: 0,
      source: 'github-checksums',
      error: err.message || String(err)
    };
  }

  if (res.statusCode === 404) {
    return {
      ok: true,
      notFound: true,
      rateLimitedOrNetwork: false,
      statusCode: 404,
      source: 'github-checksums'
    };
  }

  if (res.statusCode < 200 || res.statusCode >= 300) {
    return {
      ok: false,
      notFound: false,
      rateLimitedOrNetwork: res.statusCode === 429 || res.statusCode >= 500,
      statusCode: res.statusCode,
      source: 'github-checksums',
      error: `GitHub SHA256SUMS.txt HTTP ${res.statusCode}`
    };
  }

  const sumsText = Buffer.isBuffer(res.bodyBuffer)
    ? res.bodyBuffer.toString('utf8')
    : String(res.bodyBuffer || '');
  const manifest = parseSha256SumsManifest(sumsText);

  let parsedLatest = manifest.parsedVersion;
  if (!parsedLatest && res.finalUrl) {
    const tagMatch = String(res.finalUrl).match(
      /\/releases\/download\/v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\//i
    );
    if (tagMatch) {
      parsedLatest = parseSemver(tagMatch[1]);
    }
  }

  if (!parsedLatest) {
    return {
      ok: false,
      notFound: false,
      rateLimitedOrNetwork: false,
      statusCode: res.statusCode,
      source: 'github-checksums',
      error: 'Unable to parse latest release version from SHA256SUMS.txt'
    };
  }

  const latestVersion = parsedLatest.raw;
  const tagName = `v${latestVersion}`;
  const assetName = manifest.portableAssetName || '';
  const portableAssetUrl = assetName
    ? `https://github.com/${cleanRepo}/releases/download/${tagName}/${encodeURIComponent(assetName)}`
    : '';
  const checksumAssetUrl = `https://github.com/${cleanRepo}/releases/download/${tagName}/SHA256SUMS.txt`;
  assertAllowedGithubAssetUrl(checksumAssetUrl);
  if (portableAssetUrl) {
    assertAllowedGithubAssetUrl(portableAssetUrl);
  }

  return {
    ok: true,
    notFound: false,
    rateLimitedOrNetwork: false,
    statusCode: res.statusCode,
    source: 'github-checksums',
    latestVersion,
    parsedLatest,
    releaseUrl: `https://github.com/${cleanRepo}/releases/tag/${tagName}`,
    releaseNotes: '',
    publishedAt: '',
    assetName,
    assets: manifest.assets,
    portableAssetUrl,
    checksumAssetUrl
  };
}

async function fetchGithubLatestRelease(repo, options = {}) {
  const apiUrl = `https://api.github.com/repos/${repo}/releases/latest`;
  const reqFn = typeof options._request === 'function' ? options._request : requestHttpsBuffer;
  let res;
  try {
    res = await reqFn(apiUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28'
      },
      timeoutMs: Math.max(2000, Number(options.timeoutMs) || 18000),
      maxBytes: 4 * 1024 * 1024
    });
  } catch (err) {
    return {
      ok: false,
      notFound: false,
      rateLimitedOrNetwork: true,
      statusCode: 0,
      error: err.message || String(err),
      message: `检查更新失败：${err.message || '网络请求异常'}`
    };
  }

  if (res.statusCode === 404) {
    return { ok: true, notFound: true, rateLimitedOrNetwork: false, statusCode: 404 };
  }

  let data = {};
  try {
    data = JSON.parse(res.bodyBuffer.toString('utf8') || '{}');
  } catch {}

  if (res.statusCode === 403 || res.statusCode === 429) {
    const checksumFallback = await fetchGithubLatestReleaseViaChecksums(repo, options);
    if (checksumFallback && checksumFallback.ok && !checksumFallback.notFound && checksumFallback.latestVersion) {
      return {
        ...checksumFallback,
        rateLimitFallback: true,
        apiStatusCode: res.statusCode
      };
    }
  }

  if (res.statusCode < 200 || res.statusCode >= 300) {
    const apiErr = String(data.message || `GitHub API HTTP ${res.statusCode}`).trim();
    return {
      ok: false,
      notFound: false,
      rateLimitedOrNetwork: res.statusCode === 403 || res.statusCode === 429 || res.statusCode >= 500,
      statusCode: res.statusCode,
      error: apiErr,
      message: `GitHub API 响应异常 (${res.statusCode})：${apiErr}`
    };
  }

  const rawTag = String(data.tag_name || '').trim();
  const parsedLatest = parseSemver(rawTag);
  const latestVersion = parsedLatest ? parsedLatest.raw : rawTag.replace(/^[vV]/, '');
  const { portableAsset, checksumAsset } = findReleaseAssets(data.assets);
  const releaseUrl =
    typeof data.html_url === 'string' && /^https:\/\//i.test(data.html_url)
      ? data.html_url
      : `https://github.com/${repo}/releases`;

  return {
    ok: true,
    notFound: false,
    rateLimitedOrNetwork: false,
    statusCode: res.statusCode,
    latestVersion: latestVersion || null,
    parsedLatest,
    releaseUrl,
    releaseNotes: String(data.body || '').slice(0, 16384),
    publishedAt: String(data.published_at || ''),
    assetName: portableAsset ? String(portableAsset.name) : '',
    portableAssetUrl: portableAsset ? String(portableAsset.browser_download_url) : '',
    checksumAssetUrl: checksumAsset ? String(checksumAsset.browser_download_url) : ''
  };
}

function isVersionNewer(latestVersion, currentVersion) {
  const parsedLatest = parseSemver(latestVersion);
  return Boolean(
    parsedLatest &&
      parseSemver(currentVersion) &&
      compareSemver(parsedLatest.raw, currentVersion) > 0
  );
}

function buildGithubUpdateResult(gh, { repo, currentVersion, installMode, officialRepoLocked }) {
  if (gh.notFound) {
    return {
      publicView: {
        ok: true,
        configured: true,
        officialRepoLocked,
        channel: 'github',
        repo,
        currentVersion,
        latestVersion: null,
        hasUpdate: false,
        releaseUrl: `https://github.com/${repo}/releases`,
        releaseNotes: '',
        publishedAt: '',
        assetName: '',
        installMode,
        message: '该仓库暂无已发布的正式版 Release'
      },
      internal: null
    };
  }
  const hasUpdate = Boolean(
    gh.parsedLatest &&
      parseSemver(currentVersion) &&
      compareSemver(gh.parsedLatest.raw, currentVersion) > 0
  );
  return {
    publicView: {
      ok: true,
      configured: true,
      officialRepoLocked,
      channel: gh.source === 'github-checksums' ? 'github-cdn' : 'github',
      repo,
      currentVersion,
      latestVersion: gh.latestVersion || null,
      hasUpdate,
      releaseUrl: gh.releaseUrl,
      releaseNotes: gh.releaseNotes,
      publishedAt: gh.publishedAt,
      assetName: gh.assetName,
      installMode,
      message: hasUpdate
        ? `发现新版本 v${gh.latestVersion}（当前 v${currentVersion}）`
        : `当前已是最新版本 (v${currentVersion})`
    },
    internal: {
      portableAssetUrl: gh.portableAssetUrl,
      checksumAssetUrl: gh.checksumAssetUrl
    }
  };
}

function buildUnconfiguredResult({ currentVersion, installMode, officialRepoLocked }) {
  return {
    ok: true,
    configured: false,
    officialRepoLocked,
    channel: 'unconfigured',
    repo: '',
    currentVersion,
    latestVersion: null,
    hasUpdate: false,
    releaseUrl: '',
    releaseNotes: '',
    publishedAt: '',
    assetName: '',
    installMode,
    message: '首发版本就绪（待官方源发布或绑定 GitHub 仓库）'
  };
}

async function checkForUpdates({
  force = false,
  repo: repoOverride = '',
  allowCustomRepo = true
} = {}) {
  const currentVersion = readCurrentVersion();
  const installMode = detectInstallMode();
  const officialRepoLocked = hasOfficialPackageRepo();
  const repo = resolveGithubRepo(repoOverride, { allowCustomRepo });
  const cacheKey = `${repo}|${currentVersion}|${installMode}`;

  if (
    !force &&
    cachedUpdateEntry &&
    cachedUpdateEntry.key === cacheKey &&
    Date.now() - cachedUpdateEntry.checkedAt < CACHE_TTL_MS
  ) {
    return { ...cachedUpdateEntry.publicView };
  }

  if (installMode === 'npm-global') {
    const npmMeta = await fetchNpmLatestMetadata();
    const effectiveRepo = repo || npmMeta.repo || '';

    if (npmMeta.ok && npmMeta.found) {
      const hasUpdate = isVersionNewer(npmMeta.version, currentVersion);
      let releaseUrl = effectiveRepo
        ? `https://github.com/${effectiveRepo}/releases`
        : 'https://www.npmjs.com/package/agy-plus';
      let releaseNotes = '';
      let publishedAt = '';

      if (effectiveRepo) {
        try {
          const gh = await fetchGithubLatestRelease(effectiveRepo);
          if (gh.ok && !gh.notFound) {
            releaseUrl = gh.releaseUrl;
            if (!gh.latestVersion || compareSemver(gh.latestVersion, npmMeta.version) === 0) {
              releaseNotes = gh.releaseNotes;
              publishedAt = gh.publishedAt;
            }
          }
        } catch {}
      }

      const publicView = {
        ok: true,
        configured: true,
        officialRepoLocked,
        channel: 'npm',
        repo: effectiveRepo,
        currentVersion,
        latestVersion: npmMeta.version,
        hasUpdate,
        releaseUrl,
        releaseNotes,
        publishedAt,
        assetName: '',
        installMode,
        message: hasUpdate
          ? `发现新版本 v${npmMeta.version}（当前 v${currentVersion}）`
          : `当前已是最新版本 (v${currentVersion})`
      };
      cachedUpdateEntry = { key: cacheKey, checkedAt: Date.now(), publicView, internal: null };
      return { ...publicView };
    }

    if (effectiveRepo) {
      const gh = await fetchGithubLatestRelease(effectiveRepo);
      if (gh.ok) {
        const built = buildGithubUpdateResult(gh, {
          repo: effectiveRepo,
          currentVersion,
          installMode,
          officialRepoLocked
        });
        cachedUpdateEntry = { key: cacheKey, checkedAt: Date.now(), ...built };
        return { ...built.publicView };
      }
      return {
        ok: false,
        configured: true,
        officialRepoLocked,
        channel: 'github',
        repo: effectiveRepo,
        currentVersion,
        latestVersion: null,
        hasUpdate: false,
        releaseUrl: `https://github.com/${effectiveRepo}/releases`,
        releaseNotes: '',
        publishedAt: '',
        assetName: '',
        installMode,
        error: gh.error,
        message: gh.message
      };
    }

    if (npmMeta.notFound) {
      return buildUnconfiguredResult({ currentVersion, installMode, officialRepoLocked });
    }
    return {
      ok: false,
      configured: false,
      officialRepoLocked,
      channel: 'npm',
      repo: '',
      currentVersion,
      latestVersion: null,
      hasUpdate: false,
      releaseUrl: 'https://www.npmjs.com/package/agy-plus',
      releaseNotes: '',
      publishedAt: '',
      assetName: '',
      installMode,
      error: npmMeta.error,
      message: `检查更新失败：${npmMeta.error || 'npm 源请求异常'}`
    };
  }

  let npmMeta = null;
  let effectiveRepo = repo;
  if (!effectiveRepo) {
    npmMeta = await fetchNpmLatestMetadata();
    effectiveRepo = npmMeta.repo || '';
  }

  if (!effectiveRepo) {
    if (npmMeta && npmMeta.found) {
      const hasUpdate = isVersionNewer(npmMeta.version, currentVersion);
      const publicView = {
        ok: true,
        configured: true,
        officialRepoLocked,
        channel: 'npm',
        repo: '',
        currentVersion,
        latestVersion: npmMeta.version,
        hasUpdate,
        releaseUrl: 'https://www.npmjs.com/package/agy-plus',
        releaseNotes: '',
        publishedAt: '',
        assetName: '',
        installMode,
        message: hasUpdate
          ? `发现新版本 v${npmMeta.version}（当前 v${currentVersion}）`
          : `当前已是最新版本 (v${currentVersion})`
      };
      cachedUpdateEntry = { key: cacheKey, checkedAt: Date.now(), publicView, internal: null };
      return { ...publicView };
    }
    if (!npmMeta || npmMeta.notFound) {
      return buildUnconfiguredResult({ currentVersion, installMode, officialRepoLocked });
    }
    return {
      ok: false,
      configured: false,
      officialRepoLocked,
      channel: 'unconfigured',
      repo: '',
      currentVersion,
      latestVersion: null,
      hasUpdate: false,
      releaseUrl: '',
      releaseNotes: '',
      publishedAt: '',
      assetName: '',
      installMode,
      error: npmMeta.error,
      message: `检查更新失败：${npmMeta.error || '网络请求异常'}`
    };
  }

  const gh = await fetchGithubLatestRelease(effectiveRepo);
  if (gh.ok) {
    const built = buildGithubUpdateResult(gh, {
      repo: effectiveRepo,
      currentVersion,
      installMode,
      officialRepoLocked
    });
    cachedUpdateEntry = { key: cacheKey, checkedAt: Date.now(), ...built };
    return { ...built.publicView };
  }

  if (gh.rateLimitedOrNetwork) {
    if (!npmMeta) npmMeta = await fetchNpmLatestMetadata();
    if (npmMeta && npmMeta.found) {
      const ver = npmMeta.version;
      const hasUpdate = isVersionNewer(ver, currentVersion);
      const assetName = `agy-plus-v${ver}-portable.zip`;
      const portableAssetUrl = `https://github.com/${effectiveRepo}/releases/download/v${ver}/${assetName}`;
      const checksumAssetUrl = `https://github.com/${effectiveRepo}/releases/download/v${ver}/SHA256SUMS.txt`;
      const publicView = {
        ok: true,
        configured: true,
        officialRepoLocked,
        channel: 'npm+github-cdn',
        repo: effectiveRepo,
        currentVersion,
        latestVersion: ver,
        hasUpdate,
        releaseUrl: `https://github.com/${effectiveRepo}/releases/tag/v${ver}`,
        releaseNotes: '',
        publishedAt: '',
        assetName,
        installMode,
        message: hasUpdate
          ? `发现新版本 v${ver}（当前 v${currentVersion}）`
          : `当前已是最新版本 (v${currentVersion})`
      };
      cachedUpdateEntry = {
        key: cacheKey,
        checkedAt: Date.now(),
        publicView,
        internal: { portableAssetUrl, checksumAssetUrl }
      };
      return { ...publicView };
    }
  }

  return {
    ok: false,
    configured: true,
    officialRepoLocked,
    channel: 'github',
    repo: effectiveRepo,
    currentVersion,
    latestVersion: null,
    hasUpdate: false,
    releaseUrl: `https://github.com/${effectiveRepo}/releases`,
    releaseNotes: '',
    publishedAt: '',
    assetName: '',
    installMode,
    error: gh.error,
    message: gh.message
  };
}

function assertSafeProjectUpdateTarget(destAbsPath, rootDir = PROJECT_ROOT) {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedDest = path.resolve(destAbsPath);
  const rel = path.relative(resolvedRoot, resolvedDest).replace(/\\/g, '/');
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Refusing out-of-root update write: ${rel}`);
  }
  const topSeg = rel.split('/')[0];
  if (topSeg === 'config' || topSeg.startsWith('.') || topSeg === 'node_modules') {
    throw new Error(`Refusing update write into protected user/workspace path: ${rel}`);
  }
}

function atomicWriteCopySync(srcFile, destFile, executable = false, rootDir = PROJECT_ROOT) {
  assertSafeProjectUpdateTarget(destFile, rootDir);
  fs.mkdirSync(path.dirname(destFile), { recursive: true });
  const data = fs.readFileSync(srcFile);
  const tmpPath = `${destFile}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, data, executable ? { mode: 0o755 } : undefined);
  fs.renameSync(tmpPath, destFile);
  if (executable && process.platform !== 'win32') {
    try {
      fs.chmodSync(destFile, 0o755);
    } catch {}
  }
}

function copyAllowedRuntimeDirectorySync(srcDir, relDirName, rootDir = PROJECT_ROOT) {
  if (!fs.existsSync(srcDir)) return;
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const item of entries) {
    if (item.name.startsWith('.') || item.name === 'config') continue;
    const srcPath = path.join(srcDir, item.name);
    const relChild = `${relDirName}/${item.name}`;
    const destPath = path.join(rootDir, relChild);
    if (item.isDirectory()) {
      copyAllowedRuntimeDirectorySync(srcPath, relChild, rootDir);
    } else if (item.isFile()) {
      const isExec = item.name.endsWith('.command') || relChild === 'bin/agy-plus.js';
      atomicWriteCopySync(srcPath, destPath, isExec, rootDir);
    }
  }
}

function replaceLauncherExecutableSync(srcExePath, destExePath, rootDir = PROJECT_ROOT) {
  assertSafeProjectUpdateTarget(destExePath, rootDir);
  const stagedNew = `${destExePath}.new`;
  fs.copyFileSync(srcExePath, stagedNew);

  const oldPath = `${destExePath}.old`;
  if (fs.existsSync(oldPath)) {
    try {
      fs.unlinkSync(oldPath);
    } catch {}
  }

  try {
    fs.renameSync(stagedNew, destExePath);
    return;
  } catch (err) {
    if (process.platform !== 'win32' || !fs.existsSync(destExePath)) {
      try {
        fs.unlinkSync(stagedNew);
      } catch {}
      throw err;
    }
    // Windows locks running executables against overwrite, but allows renaming the active binary aside
    const backupTarget = fs.existsSync(oldPath) ? `${destExePath}.old.${Date.now()}` : oldPath;
    fs.renameSync(destExePath, backupTarget);
    fs.renameSync(stagedNew, destExePath);
  }
}

function syncWindowsUninstallRegistryVersion(targetRoot, newVersion) {
  if (process.platform !== 'win32') return false;
  const cleanVer = String(newVersion || '').trim();
  if (!cleanVer) return false;
  const regKey =
    'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\{8E6F2B4D-9C31-4F7A-B51E-2D84C709A1F3}_is1';
  try {
    const out = execFileSync('reg.exe', ['query', regKey, '/v', 'InstallLocation'], {
      encoding: 'utf8',
      timeout: 3000,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore']
    });
    const m = out.match(/InstallLocation\s+REG_SZ\s+([^\r\n]+)/i);
    if (!m || !m[1]) return false;
    const regLoc = path.resolve(m[1].trim());
    const curLoc = path.resolve(targetRoot);
    if (regLoc.toLowerCase() !== curLoc.toLowerCase()) return false;
    execFileSync(
      'reg.exe',
      ['add', regKey, '/v', 'DisplayVersion', '/t', 'REG_SZ', '/d', cleanVer, '/f'],
      {
        encoding: 'utf8',
        timeout: 3000,
        windowsHide: true,
        stdio: 'ignore'
      }
    );
    return true;
  } catch {
    return false;
  }
}

function applyPortableArchiveToRoot(
  zipBuf,
  { assetName = '', sha256SumsText = '', targetRoot = PROJECT_ROOT, allowUnsigned = false } = {}
) {
  if (!allowUnsigned) {
    const cleanSums = String(sha256SumsText || '').trim();
    const cleanAsset = String(assetName || '').trim();
    if (!cleanSums || !cleanAsset) {
      throw new Error('缺少 SHA256SUMS.txt 完整性校验清单，已拒绝应用未签名校验的更新包');
    }
    const verifyRes = verifyAssetSha256(zipBuf, cleanAsset, cleanSums);
    if (!verifyRes || !verifyRes.verified) {
      throw new Error('更新包 SHA-256 完整性校验未通过');
    }
  } else if (sha256SumsText) {
    verifyAssetSha256(zipBuf, assetName, sha256SumsText);
  }

  const resolvedRoot = path.resolve(targetRoot);
  const stagingBase = fs.mkdtempSync(path.join(os.tmpdir(), 'agyplus-upd-'));
  try {
    const extractDir = path.join(stagingBase, 'extract');
    extractZipBufferToDir(zipBuf, extractDir);

    const nestedRoot = path.join(extractDir, 'agy-plus');
    const pkgRoot = fs.existsSync(path.join(nestedRoot, 'package.json'))
      ? nestedRoot
      : fs.existsSync(path.join(extractDir, 'package.json'))
      ? extractDir
      : '';
    if (!pkgRoot) {
      throw new Error('更新包结构无效：未找到 agy-plus/package.json');
    }

    const stagedPkg = JSON.parse(fs.readFileSync(path.join(pkgRoot, 'package.json'), 'utf8'));
    if (!stagedPkg || stagedPkg.name !== 'agy-plus' || !parseSemver(stagedPkg.version)) {
      throw new Error('更新包校验未通过：package.json 元数据不合法');
    }

    const allowedDirs = ['bin', 'src', 'assets', 'docs', 'scripts', 'web-companion'];
    for (const dirName of allowedDirs) {
      copyAllowedRuntimeDirectorySync(path.join(pkgRoot, dirName), dirName, resolvedRoot);
    }

    const managedPruneDirs = [
      'bin',
      'src/bridge',
      'src/core',
      'src/injector',
      'src/injector/modules',
      'scripts'
    ];
    for (const subDir of managedPruneDirs) {
      const stagedSubDir = path.join(pkgRoot, ...subDir.split('/'));
      const destSubDir = path.join(resolvedRoot, ...subDir.split('/'));
      if (!fs.existsSync(stagedSubDir) || !fs.existsSync(destSubDir)) continue;
      let stagedStat;
      let destStat;
      try {
        stagedStat = fs.statSync(stagedSubDir);
        destStat = fs.statSync(destSubDir);
      } catch {
        continue;
      }
      if (!stagedStat.isDirectory() || !destStat.isDirectory()) continue;
      const stagedJsFiles = new Set(
        fs
          .readdirSync(stagedSubDir, { withFileTypes: true })
          .filter((e) => e.isFile() && e.name.endsWith('.js'))
          .map((e) => e.name)
      );
      for (const entry of fs.readdirSync(destSubDir, { withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.endsWith('.js')) continue;
        if (stagedJsFiles.has(entry.name)) continue;
        const obsoleteFile = path.join(destSubDir, entry.name);
        assertSafeProjectUpdateTarget(obsoleteFile, resolvedRoot);
        fs.unlinkSync(obsoleteFile);
      }
    }

    const stagedExe = path.join(pkgRoot, 'AGYPlus.exe');
    if (fs.existsSync(stagedExe)) {
      replaceLauncherExecutableSync(stagedExe, path.join(resolvedRoot, 'AGYPlus.exe'), resolvedRoot);
    }

    const rootEntries = fs.readdirSync(pkgRoot, { withFileTypes: true });
    for (const entry of rootEntries) {
      if (!entry.isFile()) continue;
      const name = entry.name;
      const isAllowedRootFile =
        name === 'package.json' ||
        name === 'start-agy-plus.command' ||
        name === 'CHANGELOG.md' ||
        name === 'SECURITY.md' ||
        name === 'LICENSE' ||
        /^README(?:\.[A-Za-z0-9_-]+)?\.md$/i.test(name);
      if (!isAllowedRootFile) continue;
      atomicWriteCopySync(
        path.join(pkgRoot, name),
        path.join(resolvedRoot, name),
        name === 'start-agy-plus.command',
        resolvedRoot
      );
    }

    if (resolvedRoot === path.resolve(PROJECT_ROOT)) {
      if (fs.existsSync(path.join(resolvedRoot, 'dist', 'chrome-extension', 'manifest.json'))) {
        const extScript = path.join(resolvedRoot, 'scripts', 'build-extension.js');
        if (fs.existsSync(extScript)) {
          try {
            execFileSync(process.execPath, [extScript], {
              cwd: resolvedRoot,
              timeout: 30000,
              windowsHide: true,
              stdio: 'ignore'
            });
          } catch {}
        }
      }
      if (fs.existsSync(path.join(resolvedRoot, 'dist', 'agy-plus.user.js'))) {
        const userScript = path.join(resolvedRoot, 'scripts', 'build-userscript.js');
        if (fs.existsSync(userScript)) {
          try {
            execFileSync(process.execPath, [userScript], {
              cwd: resolvedRoot,
              timeout: 30000,
              windowsHide: true,
              stdio: 'ignore'
            });
          } catch {}
        }
      }
      syncWindowsUninstallRegistryVersion(resolvedRoot, stagedPkg.version);
    }

    return String(stagedPkg.version).trim();
  } finally {
    try {
      fs.rmSync(stagingBase, { recursive: true, force: true });
    } catch {}
  }
}

async function applyUpdate({ force = true, repo: repoOverride = '', allowCustomRepo = false } = {}) {
  const lockedRepo = allowCustomRepo ? repoOverride : '';
  const check = await checkForUpdates({
    force: Boolean(force),
    repo: lockedRepo,
    allowCustomRepo: Boolean(allowCustomRepo)
  });
  if (!check.ok) {
    return {
      ok: false,
      updated: false,
      installMode: check.installMode,
      currentVersion: check.currentVersion,
      updatedVersion: null,
      restarting: false,
      error: check.error || check.message,
      message: check.message
    };
  }
  if (!check.configured) {
    return {
      ok: false,
      updated: false,
      installMode: check.installMode,
      currentVersion: check.currentVersion,
      updatedVersion: null,
      restarting: false,
      error: check.message,
      message: check.message
    };
  }
  if (!check.hasUpdate || !check.latestVersion) {
    return {
      ok: true,
      updated: false,
      alreadyUpToDate: true,
      installMode: check.installMode,
      currentVersion: check.currentVersion,
      updatedVersion: check.currentVersion,
      restarting: false,
      message: check.message
    };
  }

  const parsedTarget = parseSemver(check.latestVersion);
  if (!parsedTarget) {
    return {
      ok: false,
      updated: false,
      installMode: check.installMode,
      currentVersion: check.currentVersion,
      updatedVersion: null,
      restarting: false,
      error: `Invalid release version: ${check.latestVersion}`,
      message: `远端版本号格式无效 (${check.latestVersion})`
    };
  }

  if (check.installMode === 'npm-global') {
    const spec = `agy-plus@${parsedTarget.raw}`;
    const cliCmd = `npm install -g ${spec}`;
    const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    try {
      execFileSync(npmBin, ['install', '-g', spec], {
        encoding: 'utf8',
        timeout: 120000,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      });
      clearUpdateCache();
      return {
        ok: true,
        updated: true,
        installMode: 'npm-global',
        currentVersion: check.currentVersion,
        updatedVersion: parsedTarget.raw,
        restarting: true,
        command: cliCmd,
        manualCommand: cliCmd,
        message: `已通过 npm 全局升级至 v${parsedTarget.raw}`
      };
    } catch (err) {
      const msg = String(err.stderr || err.message || err);
      const isPerm = /EACCES|EPERM|permission denied/i.test(msg);
      return {
        ok: false,
        updated: false,
        installMode: 'npm-global',
        currentVersion: check.currentVersion,
        updatedVersion: null,
        restarting: false,
        command: cliCmd,
        manualCommand: cliCmd,
        error: isPerm ? `Permission denied. Run: ${cliCmd}` : msg.slice(0, 240),
        message: isPerm
          ? `全局目录权限不足，请在终端执行：${cliCmd}`
          : `npm 全局更新失败，请手动执行：${cliCmd}`
      };
    }
  }

  const internalUrls = cachedUpdateEntry?.internal || {};
  const portableUrl = internalUrls.portableAssetUrl || '';
  const checksumUrl = internalUrls.checksumAssetUrl || '';
  if (!portableUrl || !check.assetName) {
    return {
      ok: false,
      updated: false,
      installMode: 'portable',
      currentVersion: check.currentVersion,
      updatedVersion: null,
      restarting: false,
      error: 'Portable ZIP asset not found in GitHub Release',
      message: '该 GitHub Release 未提供便携版更新包 (agy-plus-v*-portable.zip)'
    };
  }
  if (!checksumUrl) {
    return {
      ok: false,
      updated: false,
      installMode: 'portable',
      currentVersion: check.currentVersion,
      updatedVersion: null,
      restarting: false,
      error: 'SHA256SUMS.txt asset missing in GitHub Release',
      message: '该 GitHub Release 缺少 SHA256SUMS.txt 签名校验清单，已拒绝应用未校验更新'
    };
  }

  assertAllowedGithubAssetUrl(checksumUrl);
  assertAllowedGithubAssetUrl(portableUrl);

  const sumsRes = await requestHttpsBuffer(checksumUrl, {
    method: 'GET',
    headers: { Accept: 'text/plain, application/octet-stream' },
    timeoutMs: 20000,
    maxRedirects: 5,
    maxBytes: 512 * 1024,
    hostValidator: isAllowedGithubReleaseHost
  });
  if (sumsRes.statusCode < 200 || sumsRes.statusCode >= 300) {
    throw new Error(`下载 SHA256SUMS.txt 失败 (HTTP ${sumsRes.statusCode})`);
  }
  const sumsText = sumsRes.bodyBuffer.toString('utf8').trim();
  if (!sumsText) {
    throw new Error('SHA256SUMS.txt 内容为空，已拒绝应用更新');
  }

  const zipRes = await requestHttpsBuffer(portableUrl, {
    method: 'GET',
    headers: { Accept: 'application/octet-stream' },
    timeoutMs: 90000,
    maxRedirects: 5,
    maxBytes: MAX_DOWNLOAD_BYTES,
    hostValidator: isAllowedGithubReleaseHost
  });
  if (zipRes.statusCode < 200 || zipRes.statusCode >= 300) {
    throw new Error(`下载便携版更新包失败 (HTTP ${zipRes.statusCode})`);
  }

  const installedVersion = applyPortableArchiveToRoot(zipRes.bodyBuffer, {
    assetName: check.assetName,
    sha256SumsText: sumsText
  });
  clearUpdateCache();

  return {
    ok: true,
    updated: true,
    installMode: 'portable',
    currentVersion: check.currentVersion,
    updatedVersion: installedVersion || parsedTarget.raw,
    restarting: true,
    message: `已更新至 v${installedVersion || parsedTarget.raw}，正在热重载组件...`
  };
}

module.exports = {
  parseSemver,
  compareSemver,
  detectInstallMode,
  hasOfficialPackageRepo,
  resolveGithubRepo,
  isAllowedUpdateHost,
  isAllowedGithubReleaseHost,
  assertAllowedUpdateUrl,
  assertAllowedGithubAssetUrl,
  fetchNpmLatestMetadata,
  parseSha256SumsManifest,
  fetchGithubLatestReleaseViaChecksums,
  fetchGithubLatestRelease,
  validateZipEntryPath,
  extractZipBufferToDir,
  verifyAssetSha256,
  syncWindowsUninstallRegistryVersion,
  applyPortableArchiveToRoot,
  clearUpdateCache,
  checkForUpdates,
  applyUpdate
};
