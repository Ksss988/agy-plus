const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const net = require('net');
const crypto = require('crypto');

function fetchJson(url, timeoutMs = 2000) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { timeout: timeoutMs }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy(new Error('HTTP request timeout'));
    });
  });
}

function packClientFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const maskKey = crypto.randomBytes(4);
  let header;

  if (payload.length < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81;
    header[1] = 0x80 | payload.length;
  } else if (payload.length < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(payload.length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 0x80 | 127;
    header.writeBigUInt64BE(BigInt(payload.length), 2);
  }

  const maskedPayload = Buffer.alloc(payload.length);
  for (let i = 0; i < payload.length; i++) {
    maskedPayload[i] = payload[i] ^ maskKey[i & 3];
  }
  return Buffer.concat([header, maskKey, maskedPayload]);
}

function executeCdpBatch(wsEndpoint, commandList, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const targetUrl = new URL(wsEndpoint);
    const secKey = crypto.randomBytes(16).toString('base64');
    const sock = net.connect(Number(targetUrl.port), targetUrl.hostname || '127.0.0.1');

    const timeoutHandle = setTimeout(() => {
      sock.destroy();
      reject(new Error('CDP session timeout'));
    }, timeoutMs);

    let upgraded = false;
    let rxBuffer = Buffer.alloc(0);
    const awaitingIds = new Set(commandList.map((_, idx) => idx + 1));
    const responseMap = {};

    sock.on('connect', () => {
      const handshake = [
        `GET ${targetUrl.pathname}${targetUrl.search || ''} HTTP/1.1`,
        `Host: ${targetUrl.host}`,
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Key: ${secKey}`,
        'Sec-WebSocket-Version: 13',
        '',
        ''
      ].join('\r\n');
      sock.write(handshake);
    });

    sock.on('data', (chunk) => {
      rxBuffer = Buffer.concat([rxBuffer, chunk]);

      if (!upgraded) {
        const boundary = rxBuffer.indexOf('\r\n\r\n');
        if (boundary === -1) return;
        const statusHeader = rxBuffer.slice(0, boundary).toString('utf8');
        if (!statusHeader.startsWith('HTTP/1.1 101')) {
          clearTimeout(timeoutHandle);
          sock.destroy();
          return reject(new Error(`CDP handshake rejected: ${statusHeader.split('\r\n')[0]}`));
        }
        upgraded = true;
        rxBuffer = rxBuffer.slice(boundary + 4);

        commandList.forEach((item, index) => {
          const packet = JSON.stringify({
            id: index + 1,
            method: item.method,
            params: item.params || {}
          });
          sock.write(packClientFrame(packet));
        });
      }

      while (rxBuffer.length >= 2) {
        let length = rxBuffer[1] & 0x7f;
        let cursor = 2;
        if (length === 126) {
          if (rxBuffer.length < 4) return;
          length = rxBuffer.readUInt16BE(2);
          cursor = 4;
        } else if (length === 127) {
          if (rxBuffer.length < 10) return;
          length = Number(rxBuffer.readBigUInt64BE(2));
          cursor = 10;
        }
        if (rxBuffer.length < cursor + length) return;

        const messageStr = rxBuffer.slice(cursor, cursor + length).toString('utf8');
        rxBuffer = rxBuffer.slice(cursor + length);

        try {
          const parsed = JSON.parse(messageStr);
          if (parsed.id && awaitingIds.has(parsed.id)) {
            awaitingIds.delete(parsed.id);
            responseMap[parsed.id] = parsed;
            if (awaitingIds.size === 0) {
              clearTimeout(timeoutHandle);
              sock.destroy();
              resolve(responseMap);
              return;
            }
          }
        } catch {
          // Ignore non-JSON frames or CDP event broadcasts
        }
      }
    });

    sock.on('error', (err) => {
      clearTimeout(timeoutHandle);
      reject(err);
    });
  });
}

function getDevToolsActivePortFiles() {
  const home = os.homedir();
  const candidates = [];
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    candidates.push(path.join(appData, 'Antigravity', 'DevToolsActivePort'));
  } else if (process.platform === 'darwin') {
    candidates.push(
      path.join(home, 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort')
    );
  } else {
    const xdg = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
    candidates.push(path.join(xdg, 'Antigravity', 'DevToolsActivePort'));
  }
  return candidates;
}

function readDevToolsActivePort() {
  for (const file of getDevToolsActivePortFiles()) {
    try {
      if (!fs.existsSync(file)) continue;
      const firstLine = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/)[0];
      const port = Number(firstLine);
      if (Number.isInteger(port) && port > 0 && port <= 65535) {
        return port;
      }
    } catch {}
  }
  return null;
}

const targetVerificationCache = new Map();
const NON_WORKBENCH_TTL_MS = 15000;

function scoreTargetCandidate(target) {
  const url = String((target && target.url) || '');
  const title = String((target && target.title) || '');
  const hasAntigravityTitle = /\bAntigravity\b/i.test(title);
  if (url.startsWith('vscode-file://') || url.startsWith('app://')) return 0;
  if (/^https:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(url) && hasAntigravityTitle) {
    return 0;
  }
  if (/^https:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(url)) return 1;
  if (hasAntigravityTitle) return 2;
  return 3;
}

function filterInspectablePages(targets, options = {}) {
  if (!Array.isArray(targets)) return [];
  const excludedPortSet = new Set(
    Array.isArray(options.excludePorts)
      ? options.excludePorts.map((p) => Number(p)).filter((p) => Number.isInteger(p) && p > 0)
      : []
  );

  const matched = [];
  targets.forEach((target, idx) => {
    if (!target || !target.webSocketDebuggerUrl || target.type !== 'page') {
      return;
    }
    const url = String(target.url || '');
    if (
      !url ||
      url.startsWith('devtools://') ||
      url.startsWith('data:') ||
      url.startsWith('about:') ||
      url.startsWith('chrome://') ||
      url.startsWith('edge://') ||
      url.startsWith('blob:')
    ) {
      return;
    }

    if (url.startsWith('vscode-file://') || url.startsWith('app://') || url.includes('workbench')) {
      matched.push({ target, score: scoreTargetCandidate(target), idx });
      return;
    }

    if (/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(url)) {
      try {
        const parsed = new URL(url);
        const portNum = Number(parsed.port || (parsed.protocol === 'https:' ? 443 : 80));
        if (excludedPortSet.has(portNum)) {
          return;
        }
      } catch {
        return;
      }
      matched.push({ target, score: scoreTargetCandidate(target), idx });
    }
  });

  matched.sort((a, b) => a.score - b.score || a.idx - b.idx);
  return matched.map((item) => item.target);
}

function getTargetOriginKey(url) {
  const raw = String(url || '');
  if (raw.startsWith('vscode-file://')) return 'vscode-file://';
  if (raw.startsWith('app://')) return 'app://';
  try {
    return new URL(raw).origin;
  } catch {
    return raw.slice(0, 64);
  }
}

async function detachStaleNonWorkbenchInjection(wsUrl) {
  try {
    await executeCdpBatch(
      wsUrl,
      [
        {
          method: 'Runtime.evaluate',
          params: {
            expression: `(() => {
              try {
                if (window.__AGYPLUS_OBSERVER__) {
                  window.__AGYPLUS_OBSERVER__.disconnect();
                  delete window.__AGYPLUS_OBSERVER__;
                }
                for (const k of [
                  '__AGYPLUS_EFFICIENCY_TIMER__',
                  '__AGYPLUS_QUOTA_TIMER__',
                  '__AGYPLUS_TELEMETRY_TIMER__',
                  '__AGYPLUS_ACCOUNT_OAUTH_TIMER__'
                ]) {
                  if (window[k]) {
                    clearInterval(window[k]);
                    delete window[k];
                  }
                }
                if (window.__AGYPLUS_KEYDOWN__) {
                  window.removeEventListener('keydown', window.__AGYPLUS_KEYDOWN__, true);
                  delete window.__AGYPLUS_KEYDOWN__;
                }
                if (window.__AGYPLUS_PASTE__) {
                  document.removeEventListener('paste', window.__AGYPLUS_PASTE__, true);
                  delete window.__AGYPLUS_PASTE__;
                }
                for (const id of ['agyplus-theme-patch', 'agyplus-svg-defs']) {
                  const el = document.getElementById(id);
                  if (el) el.remove();
                }
                document.querySelectorAll('[data-agyplus-ext]').forEach((el) => el.remove());
                if (document.documentElement) {
                  document.documentElement.removeAttribute('data-agyplus-host');
                }
                delete window.__AGYPLUS_REVISION__;
                delete window.__AGYPLUS_CTX__;
              } catch {}
            })()`,
            returnByValue: true
          }
        }
      ],
      800
    );
  } catch {}
}

async function verifyWorkbenchPageTarget(target) {
  const url = String((target && target.url) || '');
  if (url.startsWith('vscode-file://') || url.startsWith('app://')) {
    return { allowed: true, isVerifiedWorkbench: true };
  }

  const cacheKey = String(target.id || target.webSocketDebuggerUrl || '');
  const originKey = getTargetOriginKey(url);
  const now = Date.now();
  const cached = cacheKey ? targetVerificationCache.get(cacheKey) : null;
  if (cached && cached.originKey === originKey) {
    if (cached.state === 'workbench') {
      return { allowed: true, isVerifiedWorkbench: true };
    }
    if (cached.state === 'non-workbench' && now - cached.ts < NON_WORKBENCH_TTL_MS) {
      return { allowed: false, isVerifiedWorkbench: false };
    }
  }

  try {
    const probeRes = await executeCdpBatch(
      target.webSocketDebuggerUrl,
      [
        {
          method: 'Runtime.evaluate',
          params: {
            expression: `(() => {
              const href = String(location.href || '');
              const isChromeError = href.startsWith('chrome-error://');
              const en = window.electronNative;
              const isWorkbench =
                Boolean(
                  en &&
                    typeof en === 'object' &&
                    (Object.isFrozen(en) ||
                      typeof en.getZoomLevel === 'function' ||
                      typeof en.openExternal === 'function')
                ) ||
                location.protocol === 'vscode-file:' ||
                location.protocol === 'app:';
              const hasStaleAgyPlus = Boolean(
                window.__AGYPLUS_REVISION__ ||
                  (typeof document !== 'undefined' && document.getElementById('agyplus-theme-patch'))
              );
              return { isChromeError, isWorkbench, hasStaleAgyPlus };
            })()`,
            returnByValue: true
          }
        }
      ],
      900
    );
    const val = probeRes[1]?.result?.result?.value;
    if (val && val.isWorkbench) {
      if (cacheKey) {
        if (targetVerificationCache.size > 128) targetVerificationCache.clear();
        targetVerificationCache.set(cacheKey, { originKey, state: 'workbench', ts: now });
      }
      return { allowed: true, isVerifiedWorkbench: true };
    }

    if (val && val.isChromeError) {
      const likelyHostWindow =
        /^https:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(url) ||
        /\bAntigravity\b/i.test(String(target.title || ''));
      return { allowed: likelyHostWindow, isVerifiedWorkbench: false };
    }

    if (val && val.hasStaleAgyPlus) {
      await detachStaleNonWorkbenchInjection(target.webSocketDebuggerUrl);
    }
    if (cacheKey) {
      if (targetVerificationCache.size > 128) targetVerificationCache.clear();
      targetVerificationCache.set(cacheKey, { originKey, state: 'non-workbench', ts: now });
    }
    return { allowed: false, isVerifiedWorkbench: false };
  } catch {
    const likelyHostWindow =
      /^https:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(url) ||
      /\bAntigravity\b/i.test(String(target.title || ''));
    return { allowed: likelyHostWindow, isVerifiedWorkbench: false };
  }
}

async function discoverInspectablePages(preferredPort = 9229, options = {}) {
  const dynamicPort = readDevToolsActivePort();
  const portCandidates = [...new Set([dynamicPort, Number(preferredPort) || 9229].filter(Boolean))];
  const shouldVerify = options.verifyWorkbench !== false;

  for (const port of portCandidates) {
    try {
      const targets = await fetchJson(`http://127.0.0.1:${port}/json`, 900);
      if (Array.isArray(targets)) {
        const candidates = filterInspectablePages(targets, options);
        if (!shouldVerify || candidates.length === 0) {
          return {
            connected: true,
            activePort: port,
            pages: candidates
          };
        }
        const verifiedPages = [];
        for (const candidate of candidates) {
          const check = await verifyWorkbenchPageTarget(candidate);
          if (check.allowed) {
            verifiedPages.push({
              ...candidate,
              isVerifiedWorkbench: check.isVerifiedWorkbench
            });
          }
        }
        return {
          connected: true,
          activePort: port,
          pages: verifiedPages
        };
      }
    } catch {}
  }

  return {
    connected: false,
    activePort: null,
    pages: []
  };
}

async function listInspectablePages(cdpPort, options = {}) {
  const res = await discoverInspectablePages(cdpPort, options);
  if (!res.connected) {
    throw new Error(`No active CDP endpoint found (checked DevToolsActivePort and ${cdpPort})`);
  }
  return res.pages;
}

module.exports = {
  fetchJson,
  executeCdpBatch,
  getDevToolsActivePortFiles,
  readDevToolsActivePort,
  filterInspectablePages,
  discoverInspectablePages,
  listInspectablePages
};
