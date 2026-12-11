#!/usr/bin/env node
// AGY+ Web & Mobile Gateway (`http://<LAN-IP>:47836/`):
// Opt-in LAN reverse proxy with mandatory access-token authentication (`?token=...` -> HttpOnly cookie).
const http = require('http');
const https = require('https');
const net = require('net');
const tls = require('tls');
const os = require('os');
const crypto = require('crypto');
const zlib = require('zlib');
const { readConfig, readBridgeToken } = require('../src/core/config-store');
const { discoverInspectablePages, executeCdpBatch } = require('../src/core/cdp-client');
const { readModuleBundle, buildRuntimePayload } = require('../src/injector/runtime-payload');
const { buildUserscript, resolveUserscriptOutputPath } = require('./build-userscript');
const { buildExtension, resolveExtensionOutputPaths } = require('./build-extension');
const { renderInstallGuideHtml } = require('../src/bridge/install-guide-page');

const argPort = process.argv.indexOf('--port');
const PORT = Number(argPort > -1 ? process.argv[argPort + 1] : 47836) || 47836;
const COOKIE_NAME = 'agyplus_gw_session';

let cachedWorkbenchOrigin = null;
let cachedWorkbenchWsUrl = null;
let cachedWorkbenchCsrfToken = '';
let lastDiscoveryAt = 0;
let lastCsrfFetchAt = 0;
let csrfFetchPromise = null;
let mainServer = null;
let shardServers = [];
let activeShardPorts = [];
let fallbackFromPort = null;
let gatewayStartPromise = null;
let gatewayLifecycleSeq = 0;
const trackedSockets = new Set();
const trackedUpstreams = new Set();
const trackedResponses = new Set();
let gatewayStarted = false;
let activeGatewayPort = PORT;
let activeBindHost = '0.0.0.0';
let activeTokenOverride = '';
let activeSilent = false;

function safeEqualStr(a, b) {
  const s1 = String(a || '');
  const s2 = String(b || '');
  if (!s1 || !s2) return false;
  const b1 = Buffer.from(s1, 'utf8');
  const b2 = Buffer.from(s2, 'utf8');
  if (b1.length !== b2.length) return false;
  return crypto.timingSafeEqual(b1, b2);
}

function computeSessionTicket(rawGatewayToken) {
  const token = String(rawGatewayToken || '').trim();
  if (!token) return '';
  return crypto
    .createHmac('sha256', 'agyplus-lan-gateway-v1')
    .update(token)
    .digest('base64url')
    .slice(0, 28);
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function derivePublicInstallKey(rawToken) {
  const tok = String(rawToken || '').trim();
  if (!tok) return '';
  return crypto
    .createHmac('sha256', tok)
    .update('agyplus-public-install-v1')
    .digest('base64url')
    .slice(0, 18);
}

function inspectGatewayAuth(req) {
  const config = readConfig();
  const expectedToken = String(activeTokenOverride || config.lanGatewayToken || '').trim();
  const expectedTicket = computeSessionTicket(expectedToken);
  if (!expectedToken || !expectedTicket) {
    return { authorized: false, viaQueryToken: false, ticket: '' };
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
  } catch {
    return { authorized: false, viaQueryToken: false, ticket: expectedTicket };
  }

  const pathMatch = parsedUrl.pathname.match(/^\/install\/([^/]+)\/agy-plus\.user\.js$/);
  if (pathMatch) {
    const pathToken = decodeURIComponent(pathMatch[1] || '').trim();
    const expectedInstallKey = derivePublicInstallKey(expectedToken);
    if (
      pathToken &&
      (safeEqualStr(pathToken, expectedToken) ||
        (expectedInstallKey && safeEqualStr(pathToken, expectedInstallKey)))
    ) {
      return {
        authorized: true,
        viaQueryToken: false,
        viaPathToken: true,
        ticket: expectedTicket
      };
    }
  }

  const queryToken = parsedUrl.searchParams.get('token');
  if (queryToken && safeEqualStr(queryToken.trim(), expectedToken)) {
    parsedUrl.searchParams.delete('token');
    const cleanTarget = `${parsedUrl.pathname}${parsedUrl.search}` || '/';
    return {
      authorized: true,
      viaQueryToken: true,
      cleanTarget,
      ticket: expectedTicket
    };
  }

  const shardTicket = parsedUrl.searchParams.get('_agy_gw');
  if (shardTicket && safeEqualStr(shardTicket, expectedTicket)) {
    return { authorized: true, viaQueryToken: false, ticket: expectedTicket };
  }

  const cookies = parseCookies(req.headers.cookie);
  if (cookies[COOKIE_NAME] && safeEqualStr(cookies[COOKIE_NAME], expectedTicket)) {
    return { authorized: true, viaQueryToken: false, ticket: expectedTicket };
  }

  return { authorized: false, viaQueryToken: false, ticket: expectedTicket };
}

function renderUnauthorizedResponse(req, res) {
  const clearCookie = `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
  const accept = String(req.headers.accept || '');
  const rawUrl = String(req.url || '/');
  const pathname = rawUrl.split('?')[0];
  const isRevoked = /[?&]revoked=1(?:&|$)/.test(rawUrl);
  let focusHiddenInput = '';
  try {
    const parsedReqUrl = new URL(rawUrl, 'http://127.0.0.1');
    const rawFocus = String(parsedReqUrl.searchParams.get('focus') || '').trim();
    if (/^[A-Za-z0-9_-]{4,128}$/.test(rawFocus)) {
      focusHiddenInput = `<input type="hidden" name="focus" value="${rawFocus}" />`;
    }
  } catch {}
  if (
    req.method === 'GET' &&
    pathname !== '/__agyplus__/auth-check' &&
    (accept.includes('text/html') || pathname === '/' || pathname.startsWith('/c/'))
  ) {
    const noticeHtml = isRevoked
      ? '<div class="notice">访问密钥已更换，当前设备登录态已失效，请重新验证。</div>'
      : '';
    const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>AGY+ 跨端访问验证</title>
  <style>
    body{margin:0;min-height:100dvh;display:flex;align-items:center;justify-content:center;background:#0b0f19;color:#e2e8f0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;padding:16px;box-sizing:border-box;}
    .card{width:100%;max-width:348px;background:#111827;border:1px solid rgba(148,163,184,.2);border-radius:16px;padding:24px;box-shadow:0 20px 50px rgba(0,0,0,.5);}
    h1{margin:0 0 8px;font-size:17px;font-weight:600;}
    p{margin:0 0 16px;font-size:12.5px;color:#94a3b8;line-height:1.55;}
    .notice{margin:0 0 14px;padding:8px 10px;border-radius:8px;background:rgba(251,188,4,.12);border:1px solid rgba(251,188,4,.32);color:#fbbf24;font-size:12px;line-height:1.45;}
    input{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid rgba(148,163,184,.28);background:#0b0f19;color:#f8fafc;font-size:13px;font-family:ui-monospace,monospace;outline:none;margin-bottom:12px;}
    input:focus{border-color:#38bdf8;}
    button{width:100%;padding:10px;border:none;border-radius:10px;background:linear-gradient(90deg,#3186ff,#8b5cf6);color:#fff;font-weight:600;font-size:13px;cursor:pointer;}
  </style>
</head>
<body>
  <form class="card" method="GET" action="/">
    <h1>AGY+ 跨端访问验证</h1>
    ${noticeHtml}
    <p>请在电脑端「AGY+ → 跨端连接」扫码直连，或输入面板中的访问密钥：</p>
    ${focusHiddenInput}
    <input type="password" name="token" placeholder="输入访问密钥 (Access Key)" required autofocus />
    <button type="submit">验证并进入工作台</button>
  </form>
</body>
</html>`;
    res.writeHead(401, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'Set-Cookie': clearCookie,
      'X-AGYPlus-Gateway-Auth': 'required',
      Connection: 'close'
    });
    res.end(html);
    return;
  }

  const unauthHeaders = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'Set-Cookie': clearCookie,
    'X-AGYPlus-Gateway-Auth': 'required',
    Connection: 'close'
  };
  const reqOrigin = req.headers.origin;
  if (reqOrigin && req.headers.host) {
    try {
      const originUrl = new URL(reqOrigin);
      const hostOnly = String(req.headers.host).replace(/:\d+$/, '').toLowerCase();
      if (originUrl.hostname.toLowerCase() === hostOnly) {
        unauthHeaders['Access-Control-Allow-Origin'] = reqOrigin;
        unauthHeaders['Access-Control-Allow-Credentials'] = 'true';
        unauthHeaders['Access-Control-Expose-Headers'] = 'X-AGYPlus-Gateway-Auth';
        unauthHeaders.Vary = 'Origin';
      }
    } catch {}
  }
  res.writeHead(401, unauthHeaders);
  res.end(JSON.stringify({ ok: false, error: 'Unauthorized: valid gateway access key required' }));
}

function lanAddresses() {
  const realOrVirtual = [];
  const fallbackOnly = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const ni of list || []) {
      if (ni.family === 'IPv4' && !ni.internal) {
        const addr = ni.address;
        const isFakeOrLinkLocal = /^198\.1[89]\.|^169\.254\./.test(addr);
        if (isFakeOrLinkLocal) {
          fallbackOnly.push(addr);
          continue;
        }
        const isVirtual =
          /wsl|hyper-v|vethernet|docker|vbox|vmware|clash|mihomo|sing-box|meta|tun|tap|utun|vpn/i.test(
            name
          );
        const isHomeLan = /^192\.168\.|^10\./.test(addr);
        const rank = isVirtual ? 2 : isHomeLan ? 0 : 1;
        realOrVirtual.push({ address: addr, rank });
      }
    }
  }
  realOrVirtual.sort((a, b) => a.rank - b.rank);
  return realOrVirtual.length ? realOrVirtual.map((x) => x.address) : fallbackOnly;
}

function getBoundGatewayPorts() {
  if (!gatewayStarted) return [];
  return [activeGatewayPort, ...activeShardPorts].filter(
    (p) => Number.isInteger(p) && p > 0
  );
}

function invalidateWorkbenchCsrfCache() {
  cachedWorkbenchCsrfToken = '';
  lastCsrfFetchAt = 0;
}

async function resolveWorkbenchOrigin(force = false) {
  const now = Date.now();
  if (!force && cachedWorkbenchOrigin && now - lastDiscoveryAt < 5000) {
    return cachedWorkbenchOrigin;
  }
  lastDiscoveryAt = now;
  try {
    const config = readConfig();
    const excludePorts = getBoundGatewayPorts();
    if (config.bridgePort) excludePorts.push(Number(config.bridgePort));
    const res = await discoverInspectablePages(config.cdpPort, { excludePorts });
    if (res.connected && Array.isArray(res.pages)) {
      for (const p of res.pages) {
        if (
          p &&
          p.type !== 'iframe' &&
          p.isVerifiedWorkbench !== false &&
          p.url &&
          /^https?:\/\/(127\.0\.0\.1|localhost):\d+/i.test(p.url)
        ) {
          const nextOrigin = new URL(p.url).origin;
          if (nextOrigin !== cachedWorkbenchOrigin) {
            invalidateWorkbenchCsrfCache();
          }
          cachedWorkbenchOrigin = nextOrigin;
          cachedWorkbenchWsUrl = p.webSocketDebuggerUrl || null;
          return cachedWorkbenchOrigin;
        }
      }
      if (force) {
        cachedWorkbenchOrigin = null;
        cachedWorkbenchWsUrl = null;
        invalidateWorkbenchCsrfCache();
      }
    } else if (force) {
      cachedWorkbenchOrigin = null;
      cachedWorkbenchWsUrl = null;
      invalidateWorkbenchCsrfCache();
    }
  } catch {}
  return cachedWorkbenchOrigin;
}

async function resolveWorkbenchCsrfToken(force = false) {
  const now = Date.now();
  if (!force && cachedWorkbenchCsrfToken && now - lastCsrfFetchAt < 15000) {
    return cachedWorkbenchCsrfToken;
  }
  if (!force && csrfFetchPromise) {
    return csrfFetchPromise;
  }
  const run = (async () => {
    try {
      if (force || !cachedWorkbenchWsUrl) {
        await resolveWorkbenchOrigin(true);
      }
      if (!cachedWorkbenchWsUrl) return cachedWorkbenchCsrfToken || '';
      const cdpRes = await executeCdpBatch(
        cachedWorkbenchWsUrl,
        [
          {
            method: 'Runtime.evaluate',
            params: {
              returnByValue: true,
              expression: `(() => {
                try {
                  const cfg = window.__APP_CONFIG__;
                  const c1 = cfg && typeof cfg.csrfToken === 'string' ? cfg.csrfToken.trim() : '';
                  if (c1) return c1;
                  const c2 = window.localStorage ? String(window.localStorage.getItem('agy_session_csrf_token') || '').trim() : '';
                  if (c2) return c2;
                  const m = String(document.cookie || '').match(/(?:^|;\\s*)csrfToken=([^;]+)/);
                  if (m && m[1]) return m[1].trim();
                } catch {}
                return '';
              })()`
            }
          }
        ],
        2500
      );
      const val = String(cdpRes?.[1]?.result?.result?.value || '').trim();
      if (val) {
        cachedWorkbenchCsrfToken = val;
        lastCsrfFetchAt = Date.now();
        return val;
      }
    } catch {}
    return cachedWorkbenchCsrfToken || '';
  })();
  csrfFetchPromise = run;
  try {
    return await run;
  } finally {
    if (csrfFetchPromise === run) csrfFetchPromise = null;
  }
}

function htmlNeedsWorkbenchCsrf(html) {
  const raw = String(html || '');
  if (!raw) return false;
  if (/"?csrfToken"?\s*:\s*""/.test(raw)) return true;
  if (raw.includes('__APP_CONFIG__') && !/"?csrfToken"?\s*:\s*"[^"]+"/.test(raw)) return true;
  return false;
}

function injectWorkbenchCsrfIntoHtml(html, csrfToken) {
  const raw = String(html || '');
  const tok = String(csrfToken || '').trim();
  if (!raw || !tok) return raw;
  const safeVal = JSON.stringify(tok).replace(/</g, '\\u003c');
  if (/"csrfToken"\s*:\s*""/.test(raw)) {
    return raw.replace(/"csrfToken"\s*:\s*""/, () => `"csrfToken":${safeVal}`);
  }
  if (/\bcsrfToken\s*:\s*""/.test(raw)) {
    return raw.replace(/\bcsrfToken\s*:\s*""/, () => `csrfToken:${safeVal}`);
  }
  if (!/"?csrfToken"?\s*:\s*"[^"]+"/.test(raw)) {
    const snippet = `<script>window.__APP_CONFIG__=Object.assign(window.__APP_CONFIG__||{},{"csrfToken":${safeVal}});</script>`;
    if (raw.includes('<head>')) {
      return raw.replace('<head>', () => `<head>\n${snippet}`);
    }
    return `${snippet}\n${raw}`;
  }
  return raw;
}

function decodeHtmlBuffer(rawBuf, contentEncoding) {
  const enc = String(contentEncoding || '').toLowerCase().trim();
  try {
    if (enc === 'gzip') return zlib.gunzipSync(rawBuf).toString('utf8');
    if (enc === 'deflate') return zlib.inflateSync(rawBuf).toString('utf8');
    if (enc === 'br' && typeof zlib.brotliDecompressSync === 'function') {
      return zlib.brotliDecompressSync(rawBuf).toString('utf8');
    }
  } catch {}
  return rawBuf.toString('utf8');
}

function buildHeadPolyfillScript(basePort, sessionTicket, shardPorts = activeShardPorts) {
  const safeTicket = JSON.stringify(String(sessionTicket || ''));
  const normalizedBase = Number(basePort) || 47836;
  const effectiveShards =
    Array.isArray(shardPorts) && shardPorts.length > 0
      ? shardPorts.map((p) => Number(p)).filter((p) => Number.isInteger(p) && p > 0)
      : [normalizedBase];
  const allowedPorts = [...new Set([normalizedBase, ...effectiveShards])];
  return `<script>
(function agyPlusGatewayPolyfill() {
  const GW_TICKET = ${safeTicket};
  const BASE_PORT = ${normalizedBase};
  const SHARD_PORTS = ${JSON.stringify(effectiveShards)};
  const ALLOWED_PORTS = ${JSON.stringify(allowedPorts)};
  const origFetch = window.fetch;
  let agyRevoking = false;
  let checkInFlight = false;

  function isGatewayEndpoint(rawUrl) {
    try {
      const u = new URL(String(rawUrl || ''), location.origin);
      if (u.hostname !== location.hostname) return false;
      const p = Number(u.port || (u.protocol === 'https:' ? 443 : 80));
      return ALLOWED_PORTS.indexOf(p) !== -1;
    } catch {
      return false;
    }
  }

  function triggerRevokedRedirect() {
    if (agyRevoking) return;
    agyRevoking = true;
    try { window.stop(); } catch {}
    location.replace('/?revoked=1');
  }

  function verifyGatewaySession() {
    if (agyRevoking || checkInFlight || typeof origFetch !== 'function') return;
    checkInFlight = true;
    origFetch
      .call(window, '/__agyplus__/auth-check?_t=' + Date.now(), {
        method: 'GET',
        cache: 'no-store',
        credentials: 'same-origin'
      })
      .then(function(r) {
        if (r && r.status === 401) triggerRevokedRedirect();
      })
      .catch(function() {})
      .finally(function() {
        checkInFlight = false;
      });
  }

  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID !== 'function') {
    crypto.randomUUID = function randomUUID() {
      const b = new Uint8Array(16);
      crypto.getRandomValues(b);
      b[6] = (b[6] & 0x0f) | 0x40;
      b[8] = (b[8] & 0x3f) | 0x80;
      const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
      return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
    };
  }
  if (typeof navigator !== 'undefined' && (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function')) {
    const writeText = function(text) {
      return new Promise((resolve) => {
        const ta = document.createElement('textarea');
        ta.value = String(text ?? '');
        ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        try { document.execCommand('copy'); } catch {}
        ta.remove();
        resolve();
      });
    };
    try {
      navigator.clipboard = { writeText };
    } catch {}
  }
  let streamSeq = 0;
  function rewriteStreamUrl(url) {
    if (typeof url === 'string' && (url.indexOf('Subscribe') !== -1 || url.indexOf('Stream') !== -1)) {
      const shardPort = SHARD_PORTS[streamSeq++ % SHARD_PORTS.length];
      const parsed = new URL(url, location.origin);
      parsed.port = String(shardPort);
      if (GW_TICKET) parsed.searchParams.set('_agy_gw', GW_TICKET);
      return parsed.toString();
    }
    return url;
  }
  function handleGateway401(authHeader) {
    if (String(authHeader || '').toLowerCase() === 'required') {
      triggerRevokedRedirect();
    } else {
      setTimeout(verifyGatewaySession, 150);
    }
  }

  if (typeof XMLHttpRequest !== 'undefined' && XMLHttpRequest.prototype) {
    const origOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function(method, url) {
      const args = Array.prototype.slice.call(arguments);
      const nextUrl = rewriteStreamUrl(url);
      args[1] = nextUrl;
      if (isGatewayEndpoint(nextUrl)) {
        this.addEventListener('readystatechange', function() {
          if (this.readyState >= 2 && this.status === 401) {
            handleGateway401(this.getResponseHeader && this.getResponseHeader('x-agyplus-gateway-auth'));
          }
        });
        this.addEventListener('error', function() {
          setTimeout(verifyGatewaySession, 150);
        });
      }
      return origOpen.apply(this, args);
    };
  }
  if (typeof origFetch === 'function') {
    window.fetch = function(input, init) {
      let url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
      if (typeof input === 'string' && input.indexOf('://127.0.0.1:') !== -1 && input.indexOf('/api/') !== -1) {
        const apiIdx = input.indexOf('/api/');
        url = '/__agyplus_bridge__' + input.slice(apiIdx);
        input = url;
      } else if (url && (url.indexOf('Subscribe') !== -1 || url.indexOf('Stream') !== -1)) {
        const nextUrl = rewriteStreamUrl(url);
        url = nextUrl;
        if (typeof input === 'string' || input instanceof URL) {
          input = nextUrl;
        } else {
          input = new Request(nextUrl, input);
        }
      }
      const p = origFetch.call(this, input, init);
      if (isGatewayEndpoint(url)) {
        p.then(
          function(res) {
            if (res && res.status === 401) {
              handleGateway401(res.headers && res.headers.get && res.headers.get('x-agyplus-gateway-auth'));
            }
          },
          function() {
            setTimeout(verifyGatewaySession, 150);
          }
        );
      }
      return p;
    };
  }
  const OrigWS = window.WebSocket;
  if (typeof OrigWS === 'function') {
    const WrappedWS = function WebSocket(url, protocols) {
      const ws = protocols !== undefined ? new OrigWS(url, protocols) : new OrigWS(url);
      try {
        const u = new URL(String(url || ''), location.origin);
        if (u.hostname === location.hostname) {
          ws.addEventListener('close', function() {
            setTimeout(verifyGatewaySession, 150);
          });
        }
      } catch {}
      return ws;
    };
    WrappedWS.prototype = OrigWS.prototype;
    WrappedWS.CONNECTING = OrigWS.CONNECTING;
    WrappedWS.OPEN = OrigWS.OPEN;
    WrappedWS.CLOSING = OrigWS.CLOSING;
    WrappedWS.CLOSED = OrigWS.CLOSED;
    window.WebSocket = WrappedWS;
  }
  document.addEventListener('visibilitychange', function() {
    if (document.visibilityState === 'visible') verifyGatewaySession();
  });
  setInterval(function() {
    if (document.visibilityState === 'visible') verifyGatewaySession();
  }, 12000);
})();
</script>`;
}

function buildMobileApprovalEnhancerScript() {
  return `(function agyPlusMobileApprovalEnhancer() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (typeof window.__AGYPLUS_MOBILE_APPROVAL_CLEANUP__ === 'function') {
    try { window.__AGYPLUS_MOBILE_APPROVAL_CLEANUP__(); } catch {}
  }

  const BAR_ATTR = 'mobile-approval-bar';
  const FOCUS_ATTR = 'gateway-focus-toast';
  const STYLE_ID = 'agyplus-mobile-approval-style';

  const APPROVE_RE = /^(?:allow(?:\\s+(?:once|this\\s+time|always|for\\s+this\\s+conversation|command))?|run(?:\\s+command)?|approve|accept|confirm|yes|允许(?:本次|一次|始终)?|批准|执行|运行|确认|同意)$/i;
  const APPROVE_ALWAYS_RE = /(?:always|始终)/i;
  const REJECT_STRONG_RE = /^(?:reject|deny|decline|don't\\s+allow|拒绝|不允许|驳回)$/i;
  const REJECT_WEAK_RE = /^(?:cancel|dismiss|no|取消)$/i;
  const STOP_RE = /^(?:stop(?:\\s+generating)?|cancel\\s+generation|abort|停止(?:生成)?|中止)$/i;

  const SVG_CHECK = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
  const SVG_X = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  const SVG_STOP = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2.5"/></svg>';
  const SVG_LINK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';

  function isEnglishUi() {
    const lang = (window.__AGYPLUS_CTX__ && window.__AGYPLUS_CTX__.state && window.__AGYPLUS_CTX__.state.language) || '';
    return lang === 'en-US';
  }
  function mT(zh, en) {
    return isEnglishUi() ? en : zh;
  }

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '[data-agyplus-ext="mobile-approval-bar"]{position:fixed;left:10px;right:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:2147483640;display:flex;flex-direction:column;gap:8px;padding:10px 12px;border-radius:14px;background:color-mix(in srgb,var(--background,#0f172a) 92%,transparent);color:var(--foreground,#f8fafc);border:1px solid var(--border,rgba(148,163,184,0.28));box-shadow:0 14px 36px -8px rgba(0,0,0,0.48);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;box-sizing:border-box;touch-action:manipulation;}',
      '@media(min-width:769px){[data-agyplus-ext="mobile-approval-bar"]{display:none !important;}}',
      '[data-agyplus-ext="mobile-approval-bar"] .agyplus-mab-head{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;font-weight:600;line-height:1.3;min-width:0;}',
      '[data-agyplus-ext="mobile-approval-bar"] .agyplus-mab-status{display:inline-flex;align-items:center;gap:6px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '[data-agyplus-ext="mobile-approval-bar"] .agyplus-mab-dot{width:7px;height:7px;border-radius:999px;flex-shrink:0;background:#10b981;animation:agyplusMabPulse 1.4s ease-in-out infinite;}',
      '[data-agyplus-ext="mobile-approval-bar"] .agyplus-mab-dot.is-warn{background:#f59e0b;}',
      '[data-agyplus-ext="mobile-approval-bar"] .agyplus-mab-actions{display:flex;align-items:center;gap:8px;width:100%;}',
      '[data-agyplus-ext="mobile-approval-bar"] .agyplus-mab-btn{flex:1;min-height:42px;padding:0 12px;border-radius:10px;border:1px solid transparent;font-size:13.5px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;outline:none;user-select:none;-webkit-tap-highlight-color:transparent;transition:transform 90ms ease,opacity 120ms ease;}',
      '[data-agyplus-ext="mobile-approval-bar"] .agyplus-mab-btn:active{transform:scale(0.97);}',
      '[data-agyplus-ext="mobile-approval-bar"] .agyplus-mab-btn[disabled]{opacity:0.6;pointer-events:none;}',
      '[data-agyplus-ext="mobile-approval-bar"] .agyplus-mab-btn.is-approve{background:#10b981;color:#ffffff;}',
      '[data-agyplus-ext="mobile-approval-bar"] .agyplus-mab-btn.is-reject{background:color-mix(in srgb,#ef4444 16%,var(--background,#0f172a));color:#ef4444;border-color:color-mix(in srgb,#ef4444 42%,transparent);}',
      '[data-agyplus-ext="mobile-approval-bar"] .agyplus-mab-btn.is-stop{background:color-mix(in srgb,#f59e0b 16%,var(--background,#0f172a));color:#f59e0b;border-color:color-mix(in srgb,#f59e0b 40%,transparent);flex:0 0 auto;min-width:84px;}',
      '[data-agyplus-ext="mobile-approval-bar"] .agyplus-mab-btn.is-stop-full{flex:1;}',
      '[data-agyplus-ext="mobile-approval-bar"] .agyplus-mab-feedback{font-size:12px;font-weight:600;color:#10b981;text-align:center;padding:4px 0;}',
      '[data-agyplus-ext="gateway-focus-toast"]{position:fixed;top:calc(12px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);z-index:2147483641;max-width:calc(100vw - 24px);display:inline-flex;align-items:center;gap:8px;padding:8px 12px;border-radius:12px;background:color-mix(in srgb,var(--background,#0f172a) 94%,transparent);color:var(--foreground,#f8fafc);border:1px solid var(--border,rgba(148,163,184,0.32));box-shadow:0 12px 30px -8px rgba(0,0,0,0.45);backdrop-filter:blur(12px);font-size:12.5px;line-height:1.4;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;}',
      '[data-agyplus-ext="gateway-focus-toast"] button{border:1px solid var(--border,rgba(148,163,184,0.35));background:transparent;color:inherit;border-radius:7px;padding:3px 8px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;}',
      '@keyframes agyplusMabPulse{0%,100%{opacity:1;}50%{opacity:0.35;}}'
    ].join('');
    (document.head || document.documentElement).appendChild(style);
  }

  function isNarrowViewport() {
    try {
      if (typeof window.matchMedia === 'function') {
        return window.matchMedia('(max-width: 768px)').matches;
      }
    } catch {}
    return (window.innerWidth || 0) > 0 && window.innerWidth <= 768;
  }

  function isVisibleButton(el) {
    if (!el || el.tagName !== 'BUTTON') return false;
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') return false;
    if (typeof el.closest === 'function' && el.closest('[data-agyplus-ext]')) return false;
    try {
      const st = window.getComputedStyle ? window.getComputedStyle(el) : null;
      if (st && (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0)) {
        return false;
      }
      if (typeof el.getBoundingClientRect === 'function') {
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return false;
      }
    } catch {}
    return true;
  }

  function getButtonLabel(btn) {
    const txt = String(btn.textContent || '').replace(/\\s+/g, ' ').trim();
    if (txt) return txt;
    return String(btn.getAttribute('aria-label') || btn.getAttribute('title') || '')
      .replace(/\\s+/g, ' ')
      .trim();
  }

  function scanApprovalTargets() {
    const takeoverCard = document.querySelector('[data-testid="interaction-takeover-card"]');
    const scopes = [];
    if (takeoverCard) scopes.push(takeoverCard);
    document
      .querySelectorAll('[role="dialog"], [role="alertdialog"], [data-testid="conversation-view"]')
      .forEach((node) => {
        if (node && scopes.indexOf(node) === -1) scopes.push(node);
      });
    if (scopes.length === 0 && document.body) scopes.push(document.body);

    let approveBtn = null;
    let rejectBtn = null;
    let approveContainer = null;

    for (const scope of scopes) {
      const buttons = Array.from(scope.querySelectorAll('button')).filter(isVisibleButton);
      let candidateApprove = null;
      let candidateAlwaysApprove = null;
      let candidateStrongReject = null;

      for (const btn of buttons) {
        const label = getButtonLabel(btn);
        if (!label || label.length > 48) continue;
        if (APPROVE_RE.test(label)) {
          if (APPROVE_ALWAYS_RE.test(label)) {
            if (!candidateAlwaysApprove) candidateAlwaysApprove = btn;
          } else if (!candidateApprove) {
            candidateApprove = btn;
          }
        } else if (REJECT_STRONG_RE.test(label)) {
          if (!candidateStrongReject) candidateStrongReject = btn;
        }
      }

      const chosenApprove = candidateApprove || candidateAlwaysApprove;
      if (chosenApprove || candidateStrongReject) {
        approveBtn = chosenApprove;
        rejectBtn = candidateStrongReject;
        approveContainer =
          (chosenApprove && chosenApprove.closest && chosenApprove.closest('[data-testid="interaction-takeover-card"], [role="dialog"], [role="alertdialog"]')) ||
          (chosenApprove && chosenApprove.parentElement) ||
          scope;
        if (!rejectBtn && approveContainer) {
          const sibButtons = Array.from(approveContainer.querySelectorAll('button')).filter(isVisibleButton);
          for (const btn of sibButtons) {
            if (btn === approveBtn) continue;
            const label = getButtonLabel(btn);
            if (REJECT_STRONG_RE.test(label) || REJECT_WEAK_RE.test(label)) {
              rejectBtn = btn;
              break;
            }
          }
        }
        break;
      }
    }

    let stopBtn = document.querySelector('[data-testid="input-cancel-button"]');
    if (stopBtn && !isVisibleButton(stopBtn)) stopBtn = null;
    if (!stopBtn) {
      const allBtns = Array.from(document.querySelectorAll('button')).filter(isVisibleButton);
      for (const btn of allBtns) {
        if (btn === approveBtn || btn === rejectBtn) continue;
        const label = getButtonLabel(btn);
        if (label && label.length <= 36 && STOP_RE.test(label)) {
          stopBtn = btn;
          break;
        }
      }
    }

    let hint = '';
    if (takeoverCard) {
      const editor = takeoverCard.querySelector('[data-testid="permission-target-editor"], code, pre');
      const rawHint = editor
        ? String(editor.value || editor.textContent || '')
        : '';
      hint = rawHint.replace(/\\s+/g, ' ').trim().slice(0, 40);
    }

    return { approveBtn, rejectBtn, stopBtn, hint };
  }

  let currentTargets = { approveBtn: null, rejectBtn: null, stopBtn: null, hint: '' };
  let activeFeedbackText = '';
  let feedbackTimer = null;
  let lastRenderSig = '';
  let scanScheduled = false;

  function removeBar() {
    const existing = document.querySelector('[data-agyplus-ext="' + BAR_ATTR + '"]');
    if (existing) existing.remove();
    lastRenderSig = '';
  }

  function triggerProxyAction(kind) {
    const target =
      kind === 'approve'
        ? currentTargets.approveBtn
        : kind === 'reject'
          ? currentTargets.rejectBtn
          : currentTargets.stopBtn;
    if (!target || !target.isConnected || target.disabled) {
      scheduleScan();
      return;
    }
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(15);
      }
    } catch {}
    try {
      target.click();
    } catch {}
    activeFeedbackText =
      kind === 'approve'
        ? mT('已触发批准', 'Approved')
        : kind === 'reject'
          ? mT('已触发拒绝', 'Rejected')
          : mT('已请求停止', 'Stop requested');
    if (feedbackTimer) clearTimeout(feedbackTimer);
    renderBar();
    feedbackTimer = setTimeout(() => {
      feedbackTimer = null;
      activeFeedbackText = '';
      renderBar();
    }, 1100);
  }

  function renderBar() {
    if (
      !isNarrowViewport() ||
      (window.__AGYPLUS_CTX__ &&
        window.__AGYPLUS_CTX__.state &&
        window.__AGYPLUS_CTX__.state.nativePreviewMode)
    ) {
      removeBar();
      return;
    }

    currentTargets = scanApprovalTargets();
    const hasApproval = Boolean(currentTargets.approveBtn || currentTargets.rejectBtn);
    const hasStop = Boolean(currentTargets.stopBtn);

    if (!hasApproval && !hasStop && !activeFeedbackText) {
      removeBar();
      return;
    }

    const sig = [
      hasApproval ? '1' : '0',
      currentTargets.approveBtn ? '1' : '0',
      currentTargets.rejectBtn ? '1' : '0',
      hasStop ? '1' : '0',
      currentTargets.hint,
      activeFeedbackText,
      isEnglishUi() ? 'en' : 'zh'
    ].join('|');

    let bar = document.querySelector('[data-agyplus-ext="' + BAR_ATTR + '"]');
    if (bar && sig === lastRenderSig) return;
    lastRenderSig = sig;

    ensureStyle();
    if (!bar) {
      bar = document.createElement('div');
      bar.setAttribute('data-agyplus-ext', BAR_ATTR);
      bar.setAttribute('translate', 'no');
      bar.setAttribute('role', 'region');
      bar.setAttribute('aria-label', mT('移动端快捷审批栏', 'Mobile Quick Approval Bar'));
      document.body.appendChild(bar);
    }

    bar.textContent = '';

    if (activeFeedbackText) {
      const fb = document.createElement('div');
      fb.className = 'agyplus-mab-feedback';
      fb.textContent = activeFeedbackText;
      bar.appendChild(fb);
      return;
    }

    const head = document.createElement('div');
    head.className = 'agyplus-mab-head';
    const status = document.createElement('span');
    status.className = 'agyplus-mab-status';
    const dot = document.createElement('span');
    dot.className = 'agyplus-mab-dot' + (hasApproval ? ' is-warn' : '');
    const labelSpan = document.createElement('span');
    if (hasApproval) {
      labelSpan.textContent = currentTargets.hint
        ? mT('待审批：', 'Approval: ') + currentTargets.hint
        : mT('等待确认操作', 'Action requires approval');
    } else {
      labelSpan.textContent = mT('任务运行中', 'Task running');
    }
    status.appendChild(dot);
    status.appendChild(labelSpan);
    head.appendChild(status);
    bar.appendChild(head);

    const actions = document.createElement('div');
    actions.className = 'agyplus-mab-actions';

    if (currentTargets.approveBtn) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'agyplus-mab-btn is-approve';
      btn.setAttribute('data-agyplus-mobile-action', 'approve');
      btn.innerHTML = SVG_CHECK;
      const txt = document.createElement('span');
      txt.textContent = mT('批准', 'Approve');
      btn.appendChild(txt);
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        triggerProxyAction('approve');
      });
      actions.appendChild(btn);
    }

    if (currentTargets.rejectBtn) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'agyplus-mab-btn is-reject';
      btn.setAttribute('data-agyplus-mobile-action', 'reject');
      btn.innerHTML = SVG_X;
      const txt = document.createElement('span');
      txt.textContent = mT('拒绝', 'Reject');
      btn.appendChild(txt);
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        triggerProxyAction('reject');
      });
      actions.appendChild(btn);
    }

    if (currentTargets.stopBtn) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'agyplus-mab-btn is-stop' + (hasApproval ? '' : ' is-stop-full');
      btn.setAttribute('data-agyplus-mobile-action', 'stop');
      btn.innerHTML = SVG_STOP;
      const txt = document.createElement('span');
      txt.textContent = mT('停止', 'Stop');
      btn.appendChild(txt);
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        triggerProxyAction('stop');
      });
      actions.appendChild(btn);
    }

    bar.appendChild(actions);
  }

  function scheduleScan() {
    if (scanScheduled) return;
    scanScheduled = true;
    const run = () => {
      scanScheduled = false;
      renderBar();
    };
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(run);
    } else {
      setTimeout(run, 16);
    }
  }

  // Deep-link ?focus=<conversationId> handler for Webhook notifications
  let focusTimer = null;
  let focusDismissTimer = null;

  function removeFocusToast() {
    const existing = document.querySelector('[data-agyplus-ext="' + FOCUS_ATTR + '"]');
    if (existing) existing.remove();
  }

  function showFocusToast(message, actionLabel, onAction) {
    ensureStyle();
    let toast = document.querySelector('[data-agyplus-ext="' + FOCUS_ATTR + '"]');
    if (!toast) {
      toast = document.createElement('div');
      toast.setAttribute('data-agyplus-ext', FOCUS_ATTR);
      toast.setAttribute('translate', 'no');
      toast.setAttribute('role', 'status');
      document.body.appendChild(toast);
    }
    toast.textContent = '';
    const icon = document.createElement('span');
    icon.style.cssText = 'display:inline-flex;align-items:center;flex-shrink:0;';
    icon.innerHTML = SVG_LINK;
    toast.appendChild(icon);

    const textEl = document.createElement('span');
    textEl.textContent = message;
    toast.appendChild(textEl);

    if (actionLabel && typeof onAction === 'function') {
      const actBtn = document.createElement('button');
      actBtn.type = 'button';
      actBtn.textContent = actionLabel;
      actBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        onAction();
      });
      toast.appendChild(actBtn);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', mT('关闭', 'Close'));
    closeBtn.textContent = '×';
    closeBtn.style.cssText = 'border:none;padding:0 4px;font-size:15px;opacity:0.75;';
    closeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      removeFocusToast();
    });
    toast.appendChild(closeBtn);
  }

  function initFocusDeepLink() {
    let focusId = '';
    try {
      const u = new URL(location.href);
      const raw = String(u.searchParams.get('focus') || '').trim();
      if (/^[A-Za-z0-9_-]{4,128}$/.test(raw)) {
        focusId = raw;
      }
    } catch {}
    if (!focusId) return;

    const shortId = focusId.length > 10 ? focusId.slice(0, 8) + '…' : focusId;
    const cleanFocusFromUrl = () => {
      try {
        const u = new URL(location.href);
        if (u.searchParams.has('focus')) {
          u.searchParams.delete('focus');
          history.replaceState(history.state, '', u.pathname + u.search + u.hash);
        }
      } catch {}
    };

    const locateTargetEl = () => {
      const selectors = [
        'a[href*="' + focusId + '"]',
        '[data-cascade-id="' + focusId + '"]',
        '[data-conversation-id="' + focusId + '"]',
        '[data-thread-id="' + focusId + '"]',
        '[data-id="' + focusId + '"]'
      ];
      for (const sel of selectors) {
        try {
          const el = document.querySelector(sel);
          if (el) return el;
        } catch {}
      }
      return null;
    };

    let located = false;
    const finishLocated = () => {
      if (located) return;
      located = true;
      if (focusTimer) {
        clearInterval(focusTimer);
        focusTimer = null;
      }
      cleanFocusFromUrl();
      showFocusToast(mT('已定位至通知会话 ' + shortId, 'Focused conversation ' + shortId));
      if (focusDismissTimer) clearTimeout(focusDismissTimer);
      focusDismissTimer = setTimeout(removeFocusToast, 2500);
    };

    if (String(location.pathname || '').indexOf(focusId) !== -1) {
      finishLocated();
      return;
    }

    showFocusToast(mT('正在定位通知会话 ' + shortId + '…', 'Locating conversation ' + shortId + '…'));

    let attempts = 0;
    const tryLocate = () => {
      if (located) return;
      attempts += 1;
      if (String(location.pathname || '').indexOf(focusId) !== -1) {
        finishLocated();
        return;
      }
      const el = locateTargetEl();
      if (el) {
        try {
          if (typeof el.scrollIntoView === 'function') {
            el.scrollIntoView({ block: 'center', behavior: 'smooth' });
          }
          el.click();
        } catch {}
        finishLocated();
        return;
      }
      if (attempts === 6) {
        const hasConvoLinks = Boolean(document.querySelector('a[href*="/c/"]'));
        showFocusToast(
          mT('会话 ' + shortId + ' 暂未在当前列表展开', 'Conversation ' + shortId + ' not visible yet'),
          hasConvoLinks ? mT('直达会话', 'Open') : '',
          hasConvoLinks
            ? () => {
                location.assign('/c/' + encodeURIComponent(focusId));
              }
            : null
        );
      }
      if (attempts >= 25) {
        if (focusTimer) {
          clearInterval(focusTimer);
          focusTimer = null;
        }
        cleanFocusFromUrl();
        if (focusDismissTimer) clearTimeout(focusDismissTimer);
        focusDismissTimer = setTimeout(removeFocusToast, 6000);
      }
    };

    tryLocate();
    if (!located && focusTimer === null) {
      focusTimer = setInterval(tryLocate, 450);
    }
  }

  let observer = null;
  let pollTimer = null;

  const onResize = () => scheduleScan();
  window.addEventListener('resize', onResize, { passive: true });

  const start = () => {
    renderBar();
    initFocusDeepLink();
    if (typeof MutationObserver === 'function' && document.body) {
      observer = new MutationObserver(() => scheduleScan());
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['disabled', 'aria-disabled', 'style', 'class', 'hidden']
      });
    }
    pollTimer = setInterval(() => {
      if (document.visibilityState !== 'hidden') renderBar();
    }, 800);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }

  window.__AGYPLUS_MOBILE_APPROVAL_CLEANUP__ = () => {
    window.removeEventListener('resize', onResize);
    if (observer) {
      try { observer.disconnect(); } catch {}
      observer = null;
    }
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    if (feedbackTimer) {
      clearTimeout(feedbackTimer);
      feedbackTimer = null;
    }
    if (focusTimer) {
      clearInterval(focusTimer);
      focusTimer = null;
    }
    if (focusDismissTimer) {
      clearTimeout(focusDismissTimer);
      focusDismissTimer = null;
    }
    removeBar();
    removeFocusToast();
  };
})();`;
}

function buildGatewayRuntimeJs() {
  const config = readConfig();
  const installKey = derivePublicInstallKey(config.lanGatewayToken);
  const safeBootConfig = { ...config, autoAcceptSafe: false };
  delete safeBootConfig.promptOptimizerApiKey;
  delete safeBootConfig.lanGatewayToken;
  delete safeBootConfig.webhookSecret;
  delete safeBootConfig.executablePath;
  delete safeBootConfig.proxyUrl;
  const rev = crypto.createHash('sha1').update(readModuleBundle()).digest('hex').slice(0, 10);
  const payload = buildRuntimePayload({
    ...safeBootConfig,
    hostMode: 'web',
    updatedAt: config.updatedAt || Date.now(),
    revision: `gw-${rev}`
  });
  return `window.__AGYPLUS_GATEWAY_ACTIVE__ = true;\nwindow.__AGYPLUS_GATEWAY_INSTALL_KEY__ = ${JSON.stringify(
    installKey
  )};\n${payload}\n${buildMobileApprovalEnhancerScript()}\n`;
}

function isAllowedGatewayBridgeRequest(cleanRoute, method) {
  if (cleanRoute === '/api/health' && method === 'GET') return true;
  if (cleanRoute === '/api/optimize-prompt' && method === 'POST') return true;
  return false;
}

function proxyToBridge(req, res, subPath) {
  const cleanRoute = String(subPath || '').split('?')[0];
  if (!isAllowedGatewayBridgeRequest(cleanRoute, req.method)) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: 'Endpoint restricted to local desktop host' }));
    return;
  }

  const config = readConfig();
  const bridgePort = Number(config.bridgePort) || 47835;
  const bridgeToken = readBridgeToken();
  const fwdHeaders = { ...req.headers, host: `127.0.0.1:${bridgePort}` };
  delete fwdHeaders.origin;
  if (bridgeToken) {
    fwdHeaders['x-agyplus-token'] = bridgeToken;
  }

  const proxyReq = http.request(
    {
      hostname: '127.0.0.1',
      port: bridgePort,
      path: subPath,
      method: req.method,
      headers: fwdHeaders
    },
    (proxyRes) => {
      if (cleanRoute === '/api/health' && req.method === 'GET') {
        let rx = '';
        proxyRes.setEncoding('utf8');
        proxyRes.on('data', (c) => {
          rx += c;
        });
        proxyRes.on('end', () => {
          try {
            const parsed = JSON.parse(rx);
            delete parsed.gateway;
            delete parsed.autoStart;
            if (parsed.settings && typeof parsed.settings === 'object') {
              delete parsed.settings.promptOptimizerApiKey;
              delete parsed.settings.lanGatewayToken;
              delete parsed.settings.webhookSecret;
              delete parsed.settings.executablePath;
              delete parsed.settings.proxyUrl;
            }
            const out = JSON.stringify(parsed);
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
            res.end(out);
          } catch {
            res.writeHead(proxyRes.statusCode || 200, proxyRes.headers);
            res.end(rx);
          }
        });
        return;
      }
      res.writeHead(proxyRes.statusCode || 200, proxyRes.headers);
      proxyRes.pipe(res);
    }
  );
  proxyReq.on('error', (err) => {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: err.message }));
  });
  res.on('close', () => {
    proxyReq.destroy();
  });
  req.pipe(proxyReq);
}

function stripGatewayQueryParam(rawUrl) {
  if (!rawUrl || !rawUrl.includes('_agy_gw=')) return rawUrl;
  try {
    const u = new URL(rawUrl, 'http://127.0.0.1');
    u.searchParams.delete('_agy_gw');
    return `${u.pathname}${u.search}` || '/';
  } catch {
    return rawUrl;
  }
}

async function proxyToWorkbench(req, res, sessionTicket, isRetry = false) {
  const origin = await resolveWorkbenchOrigin(isRetry);
  if (!origin) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('未检测到运行中的 Antigravity 客户端，请先在电脑上打开 Antigravity。');
    return;
  }

  const upstream = new URL(origin);
  const reqOrigin = req.headers.origin;
  if (req.method === 'OPTIONS') {
    const corsHeaders = {
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': req.headers['access-control-request-headers'] || 'Content-Type',
      'Access-Control-Max-Age': '86400'
    };
    if (reqOrigin) {
      corsHeaders['Access-Control-Allow-Origin'] = reqOrigin;
      corsHeaders['Access-Control-Allow-Credentials'] = 'true';
      corsHeaders.Vary = 'Origin';
    }
    res.writeHead(204, corsHeaders);
    res.end();
    return;
  }

  const upstreamPath = stripGatewayQueryParam(req.url || '/');
  const headers = { ...req.headers };
  headers.host = upstream.host;
  headers.origin = upstream.origin;
  headers.referer = `${upstream.origin}${upstreamPath}`;
  const accept = String(req.headers.accept || '');
  const isLikelyStaticAsset = /\.(?:js|mjs|cjs|css|map|wasm|png|jpe?g|gif|webp|svg|ico|woff2?|ttf|otf|eot|mp3|wav|ogg|mp4|webm|json)(?:\?|$)/i.test(
    String(upstreamPath || '')
  );
  if (
    accept.includes('text/html') ||
    upstreamPath === '/' ||
    String(upstreamPath).startsWith('/c/') ||
    (req.method === 'GET' && !isLikelyStaticAsset)
  ) {
    headers['accept-encoding'] = 'identity';
  }

  trackedResponses.add(res);
  res.on('close', () => trackedResponses.delete(res));

  const client = upstream.protocol === 'https:' ? https : http;
  const proxyReq = client.request(
    {
      hostname: upstream.hostname,
      port: upstream.port,
      path: upstreamPath,
      method: req.method,
      headers,
      agent: false,
      rejectUnauthorized: false
    },
    (proxyRes) => {
      if (proxyRes.statusCode === 401) {
        invalidateWorkbenchCsrfCache();
      }
      const ct = String(proxyRes.headers['content-type'] || '');
      const outHeaders = { ...proxyRes.headers };
      delete outHeaders['content-security-policy'];
      delete outHeaders['content-security-policy-report-only'];
      delete outHeaders['cross-origin-opener-policy'];
      delete outHeaders['cross-origin-embedder-policy'];
      if (reqOrigin) {
        outHeaders['access-control-allow-origin'] = reqOrigin;
        outHeaders['access-control-allow-credentials'] = 'true';
        outHeaders['access-control-expose-headers'] = '*';
        outHeaders.vary = 'Origin';
      }

      if (ct.includes('text/html')) {
        const chunks = [];
        proxyRes.on('data', (c) => chunks.push(c));
        proxyRes.on('end', async () => {
          let html = decodeHtmlBuffer(Buffer.concat(chunks), outHeaders['content-encoding']);
          if (htmlNeedsWorkbenchCsrf(html)) {
            let csrfToken = await resolveWorkbenchCsrfToken(false);
            if (!csrfToken) {
              csrfToken = await resolveWorkbenchCsrfToken(true);
            }
            if (csrfToken) {
              html = injectWorkbenchCsrfIntoHtml(html, csrfToken);
            }
          }
          const headScript = buildHeadPolyfillScript(activeGatewayPort, sessionTicket);
          if (html.includes('<head>')) {
            html = html.replace('<head>', () => `<head>\n${headScript}`);
          } else {
            html = headScript + html;
          }
          if (html.includes('</body>')) {
            html = html.replace(
              '</body>',
              () => '<script defer src="/__agyplus__/runtime.js"></script>\n</body>'
            );
          } else {
            html += '\n<script defer src="/__agyplus__/runtime.js"></script>';
          }
          const buf = Buffer.from(html, 'utf8');
          delete outHeaders['content-encoding'];
          delete outHeaders['transfer-encoding'];
          delete outHeaders.etag;
          delete outHeaders['last-modified'];
          outHeaders['cache-control'] = 'no-store, no-cache, must-revalidate';
          outHeaders.pragma = 'no-cache';
          outHeaders['content-length'] = String(buf.length);
          if (!res.writableEnded && !res.destroyed) {
            res.writeHead(proxyRes.statusCode || 200, outHeaders);
            res.end(buf);
          }
        });
        return;
      }

      res.writeHead(proxyRes.statusCode || 200, outHeaders);
      proxyRes.pipe(res);
    }
  );
  trackedUpstreams.add(proxyReq);
  proxyReq.on('close', () => trackedUpstreams.delete(proxyReq));

  proxyReq.on('error', async (err) => {
    cachedWorkbenchOrigin = null;
    cachedWorkbenchWsUrl = null;
    invalidateWorkbenchCsrfCache();
    if (!isRetry && !res.headersSent && (req.method === 'GET' || req.method === 'HEAD')) {
      return proxyToWorkbench(req, res, sessionTicket, true);
    }
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`Gateway proxy error: ${err.message}`);
    }
  });

  res.on('close', () => {
    proxyReq.destroy();
  });
  req.pipe(proxyReq);
}

function trackServerSockets(srv) {
  srv.on('connection', (sock) => {
    trackedSockets.add(sock);
    sock.on('close', () => trackedSockets.delete(sock));
  });
}

function createMainGatewayServer() {
  const srv = http.createServer(async (req, res) => {
    const rawUrl = req.url || '/';
    const pathname = rawUrl.split('?')[0];
    const isUserscriptPath =
      pathname === '/install/agy-plus.user.js' ||
      /^\/install\/[^/]+\/agy-plus\.user\.js$/.test(pathname);

    if (req.method === 'OPTIONS' && (isUserscriptPath || pathname === '/agy-plus-extension.zip')) {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': req.headers.origin || '*',
        'Access-Control-Allow-Private-Network': 'true',
        'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Accept'
      });
      res.end();
      return;
    }

    const auth = inspectGatewayAuth(req);
    if (!auth.authorized) {
      renderUnauthorizedResponse(req, res);
      return;
    }

    if (req.method === 'GET' && pathname === '/agy-plus-extension.zip') {
      const { zipBuf } = buildExtension();
      const zipHeaders = {
        'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename="agy-plus-extension.zip"',
        'Content-Length': zipBuf.length,
        'Access-Control-Allow-Origin': req.headers.origin || '*',
        'Access-Control-Allow-Private-Network': 'true',
        'Cache-Control': 'no-store'
      };
      if (auth.viaQueryToken && auth.ticket) {
        zipHeaders['Set-Cookie'] = `${COOKIE_NAME}=${encodeURIComponent(auth.ticket)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`;
      }
      res.writeHead(200, zipHeaders);
      res.end(zipBuf);
      return;
    }

    if ((req.method === 'GET' || req.method === 'HEAD') && isUserscriptPath) {
      const { code } = buildUserscript();
      const isDownload = /[?&]download=1(?:&|$)/.test(rawUrl);
      const jsHeaders = {
        'Content-Type': 'text/javascript; charset=utf-8',
        'Access-Control-Allow-Origin': req.headers.origin || '*',
        'Access-Control-Allow-Private-Network': 'true',
        'Cache-Control': 'no-store'
      };
      if (isDownload) {
        jsHeaders['Content-Disposition'] = 'attachment; filename="agy-plus.user.js"';
      }
      if (auth.viaQueryToken && auth.ticket) {
        jsHeaders['Set-Cookie'] = `${COOKIE_NAME}=${encodeURIComponent(auth.ticket)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`;
      }
      res.writeHead(200, jsHeaders);
      res.end(req.method === 'HEAD' ? undefined : code);
      return;
    }

    if (auth.viaQueryToken) {
      res.writeHead(302, {
        'Set-Cookie': `${COOKIE_NAME}=${encodeURIComponent(auth.ticket)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`,
        Location: auth.cleanTarget || '/',
        'Cache-Control': 'no-store'
      });
      res.end();
      return;
    }

    if (req.method === 'GET' && (pathname === '/guide' || pathname === '/install/guide')) {
      const host = req.headers.host || `127.0.0.1:${activeGatewayPort}`;
      const gwToken = String(readConfig().lanGatewayToken || '').trim();
      const installKey = derivePublicInstallKey(gwToken);
      const encKey = installKey ? encodeURIComponent(installKey) : '';
      const scriptUrl = encKey
        ? `http://${host}/install/${encKey}/agy-plus.user.js`
        : `http://${host}/install/agy-plus.user.js`;
      const downloadScriptUrl = encKey
        ? `http://${host}/install/${encKey}/agy-plus.user.js?download=1`
        : `http://${host}/install/agy-plus.user.js?download=1`;
      const html = renderInstallGuideHtml({
        scriptUrl,
        downloadScriptUrl,
        zipUrl: '/agy-plus-extension.zip'
      });
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(html);
      return;
    }

    if (pathname === '/__agyplus__/auth-check') {
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate'
      });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (pathname === '/__agyplus__/runtime.js') {
      const js = buildGatewayRuntimeJs();
      res.writeHead(200, {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(js);
      return;
    }

    if (pathname.startsWith('/__agyplus_bridge__/')) {
      const subPath = rawUrl.replace(/^\/__agyplus_bridge__/, '');
      proxyToBridge(req, res, subPath);
      return;
    }

    await proxyToWorkbench(req, res, auth.ticket);
  });

  srv.on('upgrade', async (req, clientSocket, head) => {
    const auth = inspectGatewayAuth(req);
    if (!auth.authorized) {
      try {
        clientSocket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
      } catch {}
      clientSocket.destroy();
      return;
    }

    const origin = await resolveWorkbenchOrigin();
    if (!origin) {
      clientSocket.destroy();
      return;
    }
    const upstream = new URL(origin);
    const isSecure = upstream.protocol === 'https:';
    const upstreamSocket = isSecure
      ? tls.connect({ host: upstream.hostname, port: Number(upstream.port), rejectUnauthorized: false })
      : net.connect(Number(upstream.port), upstream.hostname);
    trackedUpstreams.add(upstreamSocket);
    upstreamSocket.on('close', () => {
      trackedUpstreams.delete(upstreamSocket);
      clientSocket.destroy();
    });
    clientSocket.on('close', () => upstreamSocket.destroy());

    upstreamSocket.on('connect', () => {
      const cleanPath = stripGatewayQueryParam(req.url || '/');
      const lines = [`${req.method} ${cleanPath} HTTP/${req.httpVersion}`];
      for (let i = 0; i < req.rawHeaders.length; i += 2) {
        const k = req.rawHeaders[i];
        const v = req.rawHeaders[i + 1];
        if (/^host$/i.test(k)) {
          lines.push(`Host: ${upstream.host}`);
        } else if (/^origin$/i.test(k)) {
          lines.push(`Origin: ${upstream.origin}`);
        } else {
          lines.push(`${k}: ${v}`);
        }
      }
      lines.push('', '');
      upstreamSocket.write(lines.join('\r\n'));
      if (head && head.length) upstreamSocket.write(head);
      clientSocket.pipe(upstreamSocket).pipe(clientSocket);
    });

    upstreamSocket.on('error', () => clientSocket.destroy());
    clientSocket.on('error', () => upstreamSocket.destroy());
  });

  trackServerSockets(srv);
  return srv;
}

function probeHostPortFree(port, host) {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.unref();
    tester.once('error', (err) => {
      if (err && (err.code === 'EADDRNOTAVAIL' || err.code === 'EAFNOSUPPORT')) {
        resolve(true);
        return;
      }
      resolve(false);
    });
    tester.listen(port, host, () => {
      tester.close(() => resolve(true));
    });
  });
}

async function isPortCompletelyFree(port) {
  if (!Number.isInteger(port) || port <= 0 || port > 65535) return false;
  const v4LoopbackFree = await probeHostPortFree(port, '127.0.0.1');
  if (!v4LoopbackFree) return false;
  const v6LoopbackFree = await probeHostPortFree(port, '::1');
  if (!v6LoopbackFree) return false;
  return true;
}

async function tryListenOnWildcard(srv, port, bindHost = '0.0.0.0') {
  const loopbackFree = await isPortCompletelyFree(port);
  if (!loopbackFree) {
    try {
      srv.close();
    } catch {}
    return { ok: false, code: 'EADDRINUSE' };
  }

  return new Promise((resolve) => {
    let settled = false;
    const onErr = (err) => {
      if (settled) return;
      settled = true;
      srv.removeListener('listening', onListening);
      try {
        srv.close();
      } catch {}
      resolve({ ok: false, code: (err && err.code) || 'ERROR', error: err });
    };
    const onListening = () => {
      if (settled) return;
      settled = true;
      srv.removeListener('error', onErr);
      srv.on('error', (err) => {
        console.warn('[gateway] Server error:', err.message);
      });
      resolve({ ok: true, port });
    };
    srv.once('error', onErr);
    srv.once('listening', onListening);
    try {
      srv.listen(port, bindHost);
    } catch (err) {
      onErr(err);
    }
  });
}

function createShardGatewayServer() {
  const shard = http.createServer((req, res) => {
    if (req.method === 'OPTIONS') {
      return proxyToWorkbench(req, res, '');
    }
    const auth = inspectGatewayAuth(req);
    if (!auth.authorized) {
      renderUnauthorizedResponse(req, res);
      return;
    }
    return proxyToWorkbench(req, res, auth.ticket);
  });
  trackServerSockets(shard);
  return shard;
}

function startGatewayServer(customPort = PORT, options = {}) {
  if (gatewayStarted && mainServer) {
    return Promise.resolve(getGatewayInfo(activeGatewayPort, { includeToken: true }));
  }
  if (gatewayStartPromise) {
    return gatewayStartPromise;
  }

  const preferredPort = Number(customPort) || PORT;
  const bindHost = String(options.bindHost || '0.0.0.0').trim() || '0.0.0.0';
  const tokenOverride = String(options.tokenOverride || '').trim();
  const silent = Boolean(options.silent);
  const skipBuild = Boolean(options.skipBuild);
  activeBindHost = bindHost;
  activeTokenOverride = tokenOverride;
  activeSilent = silent;
  const mySeq = ++gatewayLifecycleSeq;

  gatewayStartPromise = (async () => {
    try {
      if (!skipBuild) {
        try {
          buildUserscript();
          buildExtension();
        } catch {}
      }

      const cfg = readConfig();
      const reservedBridgePort = Number(cfg.bridgePort) || 47835;

      let boundMain = null;
      let chosenPort = null;
      for (let offset = 0; offset < 48; offset++) {
        const candidate = preferredPort + offset;
        if (candidate > 65535) break;
        if (candidate === reservedBridgePort) continue;
        const candidateServer = createMainGatewayServer();
        const res = await tryListenOnWildcard(candidateServer, candidate, bindHost);
        if (mySeq !== gatewayLifecycleSeq) {
          try {
            candidateServer.close();
          } catch {}
          return getGatewayInfo(activeGatewayPort, { includeToken: true });
        }
        if (res.ok) {
          boundMain = candidateServer;
          chosenPort = candidate;
          break;
        }
      }

      if (!boundMain || !chosenPort) {
        gatewayStarted = false;
        if (!silent) {
          console.warn(
            `[gateway] Failed to start LAN Gateway: no free port found starting from ${preferredPort}.`
          );
        }
        return getGatewayInfo(preferredPort, { includeToken: true });
      }

      mainServer = boundMain;
      activeGatewayPort = chosenPort;
      fallbackFromPort = chosenPort !== preferredPort ? preferredPort : null;

      const boundShards = [];
      const boundShardPorts = [];
      for (
        let shardCandidate = chosenPort + 1, scanned = 0;
        boundShards.length < 12 && scanned < 48 && shardCandidate <= 65535;
        shardCandidate++, scanned++
      ) {
        if (shardCandidate === reservedBridgePort) continue;
        const shardSrv = createShardGatewayServer();
        const shardRes = await tryListenOnWildcard(shardSrv, shardCandidate, bindHost);
        if (mySeq !== gatewayLifecycleSeq) {
          try {
            shardSrv.close();
          } catch {}
          for (const s of boundShards) {
            try {
              s.close();
            } catch {}
          }
          try {
            boundMain.close();
          } catch {}
          mainServer = null;
          return getGatewayInfo(activeGatewayPort, { includeToken: true });
        }
        if (shardRes.ok) {
          boundShards.push(shardSrv);
          boundShardPorts.push(shardCandidate);
        }
      }

      shardServers = boundShards;
      activeShardPorts = boundShardPorts;
      gatewayStarted = true;

      const origin = await resolveWorkbenchOrigin(true);
      const info = getGatewayInfo(activeGatewayPort, { includeToken: true });
      if (!silent) {
        if (fallbackFromPort) {
          console.log(
            `[gateway] Port ${fallbackFromPort} was already in use; automatically bound LAN Gateway on port ${activeGatewayPort}.`
          );
        }
        console.log(
          `[gateway] AGY+ Authenticated LAN Gateway active on :${activeGatewayPort} (shards=${activeShardPorts.length}, upstream=${origin || 'discovering'}):`
        );
        for (const url of info.lanUrls) {
          console.log(`  Authorized URL: ${url}`);
        }
      }
      return info;
    } finally {
      gatewayStartPromise = null;
    }
  })();

  return gatewayStartPromise;
}

function revokeGatewaySessions() {
  const closedCount = trackedSockets.size;
  for (const res of trackedResponses) {
    try {
      res.destroy();
    } catch {}
  }
  trackedResponses.clear();
  for (const up of trackedUpstreams) {
    try {
      up.destroy();
    } catch {}
  }
  trackedUpstreams.clear();
  for (const sock of trackedSockets) {
    try {
      sock.destroy();
    } catch {}
  }
  trackedSockets.clear();
  return { closedCount };
}

function stopGatewayServer() {
  gatewayLifecycleSeq++;
  gatewayStartPromise = null;
  const wasStarted = gatewayStarted || Boolean(mainServer) || shardServers.length > 0;
  gatewayStarted = false;
  for (const shard of shardServers) {
    try {
      shard.close();
    } catch {}
  }
  shardServers = [];
  activeShardPorts = [];
  fallbackFromPort = null;
  if (mainServer) {
    try {
      mainServer.close();
    } catch {}
    mainServer = null;
  }
  revokeGatewaySessions();
  const quietStop = activeSilent;
  activeBindHost = '0.0.0.0';
  activeTokenOverride = '';
  activeSilent = false;
  cachedWorkbenchOrigin = null;
  cachedWorkbenchWsUrl = null;
  invalidateWorkbenchCsrfCache();
  if (wasStarted && !quietStop) {
    console.log('[gateway] AGY+ LAN Gateway stopped.');
  }
}

function isGatewayRunning() {
  return gatewayStarted;
}

function getGatewayInfo(customPort = activeGatewayPort, { includeToken = false } = {}) {
  const cfg = readConfig();
  const ips = activeBindHost === '127.0.0.1' ? ['127.0.0.1'] : lanAddresses();
  const primaryIp = ips[0] || '127.0.0.1';
  const token = includeToken ? String(activeTokenOverride || cfg.lanGatewayToken || '').trim() : '';
  const encTok = token ? encodeURIComponent(token) : '';
  const tokenSuffix = encTok ? `?token=${encTok}` : '';
  const lanUrls = ips.length
    ? ips.map((ip) => `http://${ip}:${customPort}/${tokenSuffix}`)
    : [`http://127.0.0.1:${customPort}/${tokenSuffix}`];
  const bridgePort = Number(cfg.bridgePort) || 47835;

  const extPaths = resolveExtensionOutputPaths();
  const resolvedUserscriptFile = resolveUserscriptOutputPath();

  return {
    enabled: Boolean(cfg.lanGatewayEnabled),
    running: gatewayStarted,
    port: customPort,
    fallbackFromPort: gatewayStarted ? fallbackFromPort : null,
    shardPorts: gatewayStarted ? [...activeShardPorts] : [],
    defaultIp: primaryIp,
    lanIps: ips,
    token: includeToken ? token : undefined,
    primaryUrl: `http://${primaryIp}:${customPort}/${tokenSuffix}`,
    lanUrls,
    userscriptUrl: gatewayStarted
      ? encTok
        ? `http://${primaryIp}:${customPort}/install/${encTok}/agy-plus.user.js`
        : `http://${primaryIp}:${customPort}/install/agy-plus.user.js`
      : `http://127.0.0.1:${bridgePort}/api/userscript.user.js`,
    guideUrl: gatewayStarted
      ? `http://${primaryIp}:${customPort}/guide${tokenSuffix}`
      : `http://127.0.0.1:${bridgePort}/api/userscript-guide`,
    extensionZipUrl: `http://127.0.0.1:${bridgePort}/api/extension.zip`,
    extensionDir: extPaths.extDir,
    extensionZipFile: extPaths.zipFile,
    userscriptFile: resolvedUserscriptFile
  };
}

module.exports = {
  startGatewayServer,
  stopGatewayServer,
  revokeGatewaySessions,
  isGatewayRunning,
  getBoundGatewayPorts,
  isPortCompletelyFree,
  isAllowedGatewayBridgeRequest,
  derivePublicInstallKey,
  htmlNeedsWorkbenchCsrf,
  injectWorkbenchCsrfIntoHtml,
  buildHeadPolyfillScript,
  buildMobileApprovalEnhancerScript,
  getGatewayInfo,
  buildUserscript,
  buildExtension
};

if (require.main === module) {
  startGatewayServer(PORT).catch((err) => {
    console.error('[gateway] Startup error:', err);
    process.exit(1);
  });
}
