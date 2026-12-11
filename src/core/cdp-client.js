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

function packControlFrame(opcode, payloadBuf = Buffer.alloc(0)) {
  const src = Buffer.isBuffer(payloadBuf) ? payloadBuf : Buffer.from(String(payloadBuf || ''), 'utf8');
  const payload = src.length > 125 ? src.subarray(0, 125) : src;
  const maskKey = crypto.randomBytes(4);
  const header = Buffer.alloc(2);
  header[0] = 0x80 | (opcode & 0x0f);
  header[1] = 0x80 | payload.length;
  const masked = Buffer.alloc(payload.length);
  for (let i = 0; i < payload.length; i++) {
    masked[i] = payload[i] ^ maskKey[i & 3];
  }
  return Buffer.concat([header, maskKey, masked]);
}

function executeCdpBatch(wsEndpoint, commandList, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const targetUrl = new URL(wsEndpoint);
    const secKey = crypto.randomBytes(16).toString('base64');
    const sock = net.connect(Number(targetUrl.port), targetUrl.hostname || '127.0.0.1');

    let settled = false;
    const finishOk = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutHandle);
      sock.destroy();
      resolve(value);
    };
    const finishErr = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutHandle);
      sock.destroy();
      reject(err);
    };

    const timeoutHandle = setTimeout(() => {
      finishErr(new Error('CDP session timeout'));
    }, timeoutMs);

    let upgraded = false;
    let rxBuffer = Buffer.alloc(0);
    let fragParts = [];
    let fragOpcode = 0;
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
      if (settled) return;
      rxBuffer = Buffer.concat([rxBuffer, chunk]);

      if (!upgraded) {
        const boundary = rxBuffer.indexOf('\r\n\r\n');
        if (boundary === -1) return;
        const statusHeader = rxBuffer.slice(0, boundary).toString('utf8');
        if (!statusHeader.startsWith('HTTP/1.1 101')) {
          return finishErr(new Error(`CDP handshake rejected: ${statusHeader.split('\r\n')[0]}`));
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
        const firstByte = rxBuffer[0];
        const secondByte = rxBuffer[1];
        const fin = (firstByte & 0x80) !== 0;
        const opcode = firstByte & 0x0f;
        const masked = (secondByte & 0x80) !== 0;
        let length = secondByte & 0x7f;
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
        const maskLen = masked ? 4 : 0;
        if (rxBuffer.length < cursor + maskLen + length) return;

        let payloadBuf = Buffer.from(rxBuffer.subarray(cursor + maskLen, cursor + maskLen + length));
        if (masked) {
          const maskKey = rxBuffer.subarray(cursor, cursor + 4);
          for (let i = 0; i < payloadBuf.length; i++) {
            payloadBuf[i] ^= maskKey[i & 3];
          }
        }
        rxBuffer = rxBuffer.subarray(cursor + maskLen + length);

        if (opcode === 0x08) {
          return finishErr(new Error('CDP socket closed by peer'));
        }
        if (opcode === 0x09) {
          if (!sock.destroyed) sock.write(packControlFrame(0x0a, payloadBuf));
          continue;
        }
        if (opcode === 0x0a) {
          continue;
        }
        if (opcode === 0x01 || opcode === 0x02) {
          fragOpcode = opcode;
          fragParts = [payloadBuf];
          if (!fin) continue;
        } else if (opcode === 0x00) {
          if (fragParts.length === 0) continue;
          fragParts.push(payloadBuf);
          if (!fin) continue;
        } else {
          continue;
        }

        const fullBuf = fragParts.length === 1 ? fragParts[0] : Buffer.concat(fragParts);
        const isText = fragOpcode === 0x01 || fragOpcode === 0x02;
        fragParts = [];
        fragOpcode = 0;
        if (!isText) continue;

        const messageStr = fullBuf.toString('utf8');
        try {
          const parsed = JSON.parse(messageStr);
          if (parsed.id && awaitingIds.has(parsed.id)) {
            awaitingIds.delete(parsed.id);
            responseMap[parsed.id] = parsed;
            if (awaitingIds.size === 0) {
              return finishOk(responseMap);
            }
          }
        } catch {
          // Ignore non-JSON frames or CDP event broadcasts
        }
      }
    });

    sock.on('close', () => {
      finishErr(new Error('CDP socket closed before all responses arrived'));
    });

    sock.on('error', (err) => {
      finishErr(err);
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

function isSwarmSidecarUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return false;
  return (
    /^sidecar:\/\/swarm(?:--|[/:_-]|$)/i.test(raw) ||
    /^plugin:\/\/swarm(?:--|[/:_-]|$)/i.test(raw) ||
    /[/_-]swarm_board(?:[-/?]|$)/i.test(raw)
  );
}

function scoreTargetCandidate(target) {
  const url = String((target && target.url) || '');
  const title = String((target && target.title) || '');
  const hasAntigravityTitle = /\bAntigravity\b/i.test(title);
  if (url.startsWith('vscode-file://') || url.startsWith('app://')) return 0;
  if (/^https:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(url) && hasAntigravityTitle) {
    return 0;
  }
  if (/^https:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(url)) return 1;
  if (isSwarmSidecarUrl(url)) return 2;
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
    if (!target || !target.webSocketDebuggerUrl) {
      return;
    }
    const url = String(target.url || '');
    const isSwarmSidecar = isSwarmSidecarUrl(url);
    if (target.type !== 'page' && !(isSwarmSidecar && target.type === 'iframe')) {
      return;
    }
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

    if (isSwarmSidecar) {
      matched.push({ target, score: scoreTargetCandidate(target), idx });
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
  if (isSwarmSidecarUrl(url)) {
    return { allowed: true, isVerifiedWorkbench: true, targetKind: 'swarm-sidecar' };
  }
  if (url.startsWith('vscode-file://') || url.startsWith('app://')) {
    return { allowed: true, isVerifiedWorkbench: true, targetKind: 'workbench' };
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

function isLoopbackPortFree(port) {
  return new Promise((resolve) => {
    const p = Number(port);
    if (!Number.isInteger(p) || p <= 0 || p > 65535) {
      resolve(false);
      return;
    }
    const tester = net.createServer();
    if (typeof tester.unref === 'function') tester.unref();
    tester.once('error', () => resolve(false));
    tester.listen(p, '127.0.0.1', () => {
      tester.close(() => resolve(true));
    });
  });
}

async function inspectCdpPortTarget(port, options = {}) {
  const p = Number(port);
  const empty = {
    port: Number.isInteger(p) ? p : 0,
    reachable: false,
    browser: '',
    userAgent: '',
    isAntigravity: false,
    isElectron: false,
    isForeignBrowser: false,
    warning: ''
  };
  if (!Number.isInteger(p) || p <= 0 || p > 65535) {
    return empty;
  }

  const fetchJsonFn = typeof options._fetchJson === 'function' ? options._fetchJson : fetchJson;
  const timeoutMs = Math.max(150, Number(options.timeoutMs) || 700);

  let info;
  try {
    info = await fetchJsonFn(`http://127.0.0.1:${p}/json/version`, timeoutMs);
  } catch {
    return empty;
  }

  if (!info || typeof info !== 'object' || Array.isArray(info)) {
    return empty;
  }

  const browser = String(info.Browser || info.browser || '').trim();
  const userAgent = String(info['User-Agent'] || info.userAgent || '').trim();
  const hasCdpMeta = Boolean(
    browser || userAgent || info['Protocol-Version'] || info.webSocketDebuggerUrl
  );
  if (!hasCdpMeta) {
    return empty;
  }

  const combined = `${browser} ${userAgent}`.trim();
  const isAntigravity = /\bAntigravity\b/i.test(combined);
  const isElectron = /\bElectron\/\d/i.test(combined);

  let foreignLabel = '';
  if (!isAntigravity && !isElectron) {
    if (/\bEdg(?:A|iOS|e)?\//i.test(combined) || /\bEdge\b/i.test(browser)) {
      foreignLabel = 'Microsoft Edge';
    } else if (/\bHeadlessChrome\b/i.test(combined)) {
      foreignLabel = 'Headless Chrome';
    } else if (/\bBrave\b/i.test(combined)) {
      foreignLabel = 'Brave';
    } else if (/\b(?:OPR|Opera)\b/i.test(combined)) {
      foreignLabel = 'Opera';
    } else if (/\bVivaldi\b/i.test(combined)) {
      foreignLabel = 'Vivaldi';
    } else if (/\bFirefox\b/i.test(combined)) {
      foreignLabel = 'Firefox';
    } else if (/\bChrome\b|\bChromium\b/i.test(combined)) {
      foreignLabel = 'Chrome';
    } else if (browser) {
      foreignLabel = browser;
    }
  }

  const isForeignBrowser = Boolean(foreignLabel);
  const browserDetail =
    browser && foreignLabel && foreignLabel !== browser ? `${foreignLabel} (${browser})` : foreignLabel;
  const warning = isForeignBrowser
    ? `CDP 端口 ${p} 正被非 Antigravity 外部浏览器（${browserDetail}）占用，已跳过该端口`
    : '';

  return {
    port: p,
    reachable: true,
    browser,
    userAgent,
    isAntigravity,
    isElectron,
    isForeignBrowser,
    warning
  };
}

async function findAvailableCdpPort(basePort = 9229, span = 10, options = {}) {
  const base =
    Number.isInteger(Number(basePort)) && Number(basePort) > 0 && Number(basePort) <= 65535
      ? Number(basePort)
      : 9229;
  const count = Math.max(1, Math.min(50, Math.round(Number(span) || 10)));
  const maxPort = Math.min(65535, base + count - 1);

  const probeFreeFn =
    typeof options._probePortFree === 'function' ? options._probePortFree : isLoopbackPortFree;
  const fetchJsonFn = typeof options._fetchJson === 'function' ? options._fetchJson : fetchJson;
  const inspectFn =
    typeof options._inspectTarget === 'function'
      ? options._inspectTarget
      : (p) => inspectCdpPortTarget(p, { timeoutMs: 650, _fetchJson: fetchJsonFn });

  const foreignBrowsers = [];
  const occupiedPorts = [];

  const isExistingAntigravityPort = async (p, versionInfo) => {
    if (!versionInfo || !versionInfo.reachable || versionInfo.isForeignBrowser) return false;
    if (versionInfo.isAntigravity) return true;
    if (versionInfo.isElectron) {
      try {
        const targets = await fetchJsonFn(`http://127.0.0.1:${p}/json`, 650);
        if (Array.isArray(targets) && filterInspectablePages(targets, options).length > 0) {
          return true;
        }
      } catch {}
    }
    return false;
  };

  // 1. Check DevToolsActivePort first if present
  const dynamicPort = options.skipActivePortFile ? null : readDevToolsActivePort();
  if (dynamicPort && dynamicPort > 0 && dynamicPort <= 65535) {
    const dynInfo = await inspectFn(dynamicPort);
    if (await isExistingAntigravityPort(dynamicPort, dynInfo)) {
      return {
        port: dynamicPort,
        reusedExisting: true,
        drifted: dynamicPort !== base,
        occupiedPorts,
        foreignBrowsers,
        warning: ''
      };
    }
    if (dynInfo && dynInfo.reachable && dynInfo.isForeignBrowser) {
      foreignBrowsers.push({
        port: dynamicPort,
        browser: dynInfo.browser,
        warning: dynInfo.warning
      });
    }
  }

  // 2. Scan [base .. base + span - 1] for an existing Antigravity instance or first free port
  let firstFreePort = null;
  for (let port = base; port <= maxPort; port++) {
    const free = await Promise.resolve(probeFreeFn(port));
    if (free) {
      if (firstFreePort === null) {
        firstFreePort = port;
      }
      continue;
    }

    occupiedPorts.push(port);
    const info = await inspectFn(port);
    if (await isExistingAntigravityPort(port, info)) {
      return {
        port,
        reusedExisting: true,
        drifted: port !== base,
        occupiedPorts,
        foreignBrowsers,
        warning: foreignBrowsers[0]?.warning || ''
      };
    }
    if (info && info.reachable && info.isForeignBrowser) {
      if (!foreignBrowsers.some((item) => item.port === port)) {
        foreignBrowsers.push({
          port,
          browser: info.browser,
          warning: info.warning
        });
      }
    }
  }

  if (firstFreePort !== null) {
    return {
      port: firstFreePort,
      reusedExisting: false,
      drifted: firstFreePort !== base,
      occupiedPorts,
      foreignBrowsers,
      warning: foreignBrowsers[0]?.warning || ''
    };
  }

  return {
    port: null,
    reusedExisting: false,
    drifted: false,
    exhausted: true,
    occupiedPorts,
    foreignBrowsers,
    warning:
      foreignBrowsers[0]?.warning ||
      `CDP 调试端口区间 ${base}-${maxPort} 均被占用，请释放端口或调整 cdpPort 配置`
  };
}

async function discoverInspectablePages(preferredPort = 9229, options = {}) {
  const basePort = Number(preferredPort) || 9229;
  const dynamicPort = options.skipActivePortFile ? null : readDevToolsActivePort();
  const primaryCandidates = [
    ...new Set([dynamicPort, basePort].filter((p) => Number.isInteger(p) && p > 0 && p <= 65535))
  ];
  const shouldVerify = options.verifyWorkbench !== false;
  const fetchJsonFn = typeof options._fetchJson === 'function' ? options._fetchJson : fetchJson;
  const inspectFn =
    typeof options._inspectTarget === 'function'
      ? options._inspectTarget
      : (p) => inspectCdpPortTarget(p, { timeoutMs: 650, _fetchJson: fetchJsonFn });
  const probeFreeFn =
    typeof options._probePortFree === 'function' ? options._probePortFree : isLoopbackPortFree;

  const foreignBrowsers = [];
  const checkedPorts = new Set();

  const tryProbePort = async (port, isDriftCandidate) => {
    checkedPorts.add(port);
    if (isDriftCandidate) {
      const free = await Promise.resolve(probeFreeFn(port));
      if (free) return null;
    }

    let versionInfo = null;
    try {
      versionInfo = await inspectFn(port);
    } catch {}

    if (versionInfo && versionInfo.reachable && versionInfo.isForeignBrowser) {
      if (!foreignBrowsers.some((item) => item.port === port)) {
        foreignBrowsers.push({
          port,
          browser: versionInfo.browser,
          warning: versionInfo.warning
        });
      }
      return null;
    }

    try {
      const targets = await fetchJsonFn(`http://127.0.0.1:${port}/json`, 900);
      if (Array.isArray(targets)) {
        const candidates = filterInspectablePages(targets, options);
        if (!shouldVerify || candidates.length === 0) {
          if (isDriftCandidate && candidates.length === 0 && !(versionInfo && versionInfo.isAntigravity)) {
            return null;
          }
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
              isVerifiedWorkbench: check.isVerifiedWorkbench,
              targetKind: check.targetKind || 'workbench'
            });
          }
        }
        if (isDriftCandidate && verifiedPages.length === 0 && !(versionInfo && versionInfo.isAntigravity)) {
          return null;
        }
        return {
          connected: true,
          activePort: port,
          pages: verifiedPages
        };
      }
    } catch {}
    return null;
  };

  for (const port of primaryCandidates) {
    const res = await tryProbePort(port, false);
    if (res) {
      return {
        ...res,
        foreignBrowserWarning: foreignBrowsers[0]?.warning || '',
        foreignBrowsers
      };
    }
  }

  const driftSpan = Math.max(1, Math.min(20, Math.round(Number(options.driftSpan) || 10)));
  const explicitScanDrift =
    options.scanDrift === true ||
    (options.driftSpan !== undefined && Number(options.driftSpan) > 1);
  const shouldScanDrift =
    explicitScanDrift || (options.scanDrift !== false && foreignBrowsers.length > 0);

  if (shouldScanDrift) {
    const maxPort = Math.min(65535, basePort + driftSpan - 1);
    for (let port = basePort; port <= maxPort; port++) {
      if (checkedPorts.has(port)) continue;
      const res = await tryProbePort(port, true);
      if (res) {
        return {
          ...res,
          drifted: res.activePort !== basePort,
          foreignBrowserWarning: foreignBrowsers[0]?.warning || '',
          foreignBrowsers
        };
      }
    }
  }

  return {
    connected: false,
    activePort: null,
    pages: [],
    foreignBrowserWarning: foreignBrowsers[0]?.warning || '',
    foreignBrowsers
  };
}

async function listInspectablePages(cdpPort, options = {}) {
  const res = await discoverInspectablePages(cdpPort, options);
  if (!res.connected) {
    throw new Error(`No active CDP endpoint found (checked DevToolsActivePort and ${cdpPort})`);
  }
  return res.pages;
}

function openPersistentCdpSession(
  wsEndpoint,
  { onEvent = null, onClose = null, connectTimeoutMs = 4000 } = {}
) {
  return new Promise((resolve, reject) => {
    const targetUrl = new URL(wsEndpoint);
    const secKey = crypto.randomBytes(16).toString('base64');
    const sock = net.connect(Number(targetUrl.port), targetUrl.hostname || '127.0.0.1');
    if (typeof sock.unref === 'function') sock.unref();

    let upgraded = false;
    let closed = false;
    let settled = false;
    let nextCmdId = 1;
    let rxBuffer = Buffer.alloc(0);
    let fragParts = [];
    const pendingMap = new Map();

    const cleanup = (errMsg = 'CDP session closed') => {
      if (closed) return;
      closed = true;
      clearTimeout(connectTimer);
      for (const entry of pendingMap.values()) {
        clearTimeout(entry.timer);
        entry.reject(new Error(errMsg));
      }
      pendingMap.clear();
      try {
        sock.destroy();
      } catch {}
      if (upgraded && typeof onClose === 'function') {
        try {
          onClose(errMsg);
        } catch {}
      }
    };

    const failOpen = (err) => {
      if (!settled) {
        settled = true;
        cleanup(err.message);
        reject(err);
      } else {
        cleanup(err.message);
      }
    };

    const connectTimer = setTimeout(
      () => failOpen(new Error('CDP persistent connect timeout')),
      Math.max(500, Number(connectTimeoutMs) || 4000)
    );
    if (typeof connectTimer.unref === 'function') connectTimer.unref();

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

    const drainFrames = () => {
      while (!closed && rxBuffer.length >= 2) {
        const b0 = rxBuffer[0];
        const b1 = rxBuffer[1];
        const fin = (b0 & 0x80) !== 0;
        const opcode = b0 & 0x0f;
        const masked = (b1 & 0x80) !== 0;
        let len = b1 & 0x7f;
        let cursor = 2;
        if (len === 126) {
          if (rxBuffer.length < 4) return;
          len = rxBuffer.readUInt16BE(2);
          cursor = 4;
        } else if (len === 127) {
          if (rxBuffer.length < 10) return;
          len = Number(rxBuffer.readBigUInt64BE(2));
          cursor = 10;
        }
        const maskOffset = cursor;
        if (masked) cursor += 4;
        if (rxBuffer.length < cursor + len) return;

        let payload = rxBuffer.subarray(cursor, cursor + len);
        if (masked) {
          const mk = rxBuffer.subarray(maskOffset, maskOffset + 4);
          const unmasked = Buffer.allocUnsafe(len);
          for (let i = 0; i < len; i++) unmasked[i] = payload[i] ^ mk[i & 3];
          payload = unmasked;
        }
        rxBuffer = rxBuffer.subarray(cursor + len);

        if (opcode === 0x09) {
          try {
            sock.write(packControlFrame(0x0a, payload));
          } catch {}
          continue;
        }
        if (opcode === 0x08) {
          cleanup('CDP peer sent close frame');
          return;
        }
        if (opcode === 0x0a) continue;

        if (opcode === 0x01 || opcode === 0x02 || opcode === 0x00) {
          fragParts.push(Buffer.from(payload));
          if (!fin) continue;
          const msgStr = Buffer.concat(fragParts).toString('utf8');
          fragParts = [];
          try {
            const parsed = JSON.parse(msgStr);
            if (parsed.id && pendingMap.has(parsed.id)) {
              const entry = pendingMap.get(parsed.id);
              pendingMap.delete(parsed.id);
              clearTimeout(entry.timer);
              if (parsed.error) {
                entry.reject(new Error(parsed.error.message || JSON.stringify(parsed.error)));
              } else {
                entry.resolve(parsed.result || {});
              }
            } else if (parsed.method && typeof onEvent === 'function') {
              onEvent(parsed);
            }
          } catch {}
        }
      }
    };

    const api = {
      send(method, params = {}, timeoutMs = 8000) {
        if (closed || !upgraded) {
          return Promise.reject(new Error('CDP persistent session not connected'));
        }
        const id = nextCmdId++;
        return new Promise((res, rej) => {
          const timer = setTimeout(() => {
            pendingMap.delete(id);
            rej(new Error(`CDP command timeout: ${method}`));
          }, Math.max(500, Number(timeoutMs) || 8000));
          if (typeof timer.unref === 'function') timer.unref();
          pendingMap.set(id, { resolve: res, reject: rej, timer });
          try {
            sock.write(packClientFrame(JSON.stringify({ id, method, params })));
          } catch (err) {
            clearTimeout(timer);
            pendingMap.delete(id);
            rej(err);
          }
        });
      },
      close() {
        cleanup('Closed locally');
      },
      isClosed() {
        return closed;
      }
    };

    sock.on('data', (chunk) => {
      rxBuffer = Buffer.concat([rxBuffer, chunk]);
      if (!upgraded) {
        const boundary = rxBuffer.indexOf('\r\n\r\n');
        if (boundary === -1) return;
        const hdr = rxBuffer.subarray(0, boundary).toString('utf8');
        if (!hdr.startsWith('HTTP/1.1 101')) {
          failOpen(new Error(`CDP handshake rejected: ${hdr.split('\r\n')[0]}`));
          return;
        }
        upgraded = true;
        clearTimeout(connectTimer);
        rxBuffer = rxBuffer.subarray(boundary + 4);
        if (!settled) {
          settled = true;
          resolve(api);
        }
      }
      drainFrames();
    });

    sock.on('error', (err) => failOpen(err));
    sock.on('close', () => failOpen(new Error('CDP socket closed')));
  });
}

module.exports = {
  fetchJson,
  executeCdpBatch,
  openPersistentCdpSession,
  getDevToolsActivePortFiles,
  readDevToolsActivePort,
  isLoopbackPortFree,
  inspectCdpPortTarget,
  findAvailableCdpPort,
  isSwarmSidecarUrl,
  filterInspectablePages,
  discoverInspectablePages,
  listInspectablePages
};
