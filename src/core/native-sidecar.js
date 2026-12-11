'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const PLUGIN_DIR_NAME = 'agy-plus-companion';
const SIDECAR_ID = 'panel';
const DEFAULT_BRIDGE_PORT = 47835;

const FALLBACK_LOGO_SVG = [
  '<svg width="128" height="128" viewBox="0 0 128 128" fill="none" xmlns="http://www.w3.org/2000/svg">',
  '  <rect x="8" y="8" width="112" height="112" rx="28" fill="#0F172A"/>',
  '  <rect x="52" y="24" width="24" height="80" rx="12" stroke="#38BDF8" stroke-width="10"/>',
  '  <rect x="24" y="52" width="80" height="24" rx="12" stroke="#F59E0B" stroke-width="10"/>',
  '</svg>',
  ''
].join('\n');

function readPackageMetadata() {
  try {
    const pkgPath = path.join(PROJECT_ROOT, 'package.json');
    const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    return {
      version: String(parsed?.version || '0.3.0').trim(),
      author: typeof parsed?.author === 'string' ? parsed.author : 'Ksss988',
      homepage: String(parsed?.homepage || 'https://github.com/Ksss988/agy-plus#readme').trim()
    };
  } catch {
    return {
      version: '0.3.0',
      author: 'Ksss988',
      homepage: 'https://github.com/Ksss988/agy-plus#readme'
    };
  }
}

function readLogoSvg() {
  try {
    const svgPath = path.join(PROJECT_ROOT, 'assets', 'agy-plus-logo.svg');
    if (fs.existsSync(svgPath)) {
      return fs.readFileSync(svgPath, 'utf8');
    }
  } catch {}
  return FALLBACK_LOGO_SVG;
}

function resolveNativeSidecarDir(options = {}) {
  const explicit = String(options.targetDir || options.pluginDir || '').trim();
  if (explicit) return path.resolve(explicit);
  return path.join(os.homedir(), '.gemini', 'config', 'plugins', PLUGIN_DIR_NAME);
}

function buildPluginManifest(options = {}) {
  const meta = readPackageMetadata();
  const version = String(options.version || meta.version).trim();
  return {
    name: PLUGIN_DIR_NAME,
    displayName: 'AGY+ Companion',
    description:
      'AGY+ native companion panel showing live local bridge connectivity, quota pools, and active session status.',
    version,
    logo: 'assets/logo.svg',
    author: meta.author,
    homepage: meta.homepage
  };
}

function buildSidecarManifest(options = {}) {
  const bridgePort = Math.max(
    1,
    Math.min(65535, Math.round(Number(options.bridgePort) || DEFAULT_BRIDGE_PORT))
  );
  const rawCmd = String(options.nodeExecPath || 'node').trim();
  const command = !rawCmd || /[\0\r\n]/.test(rawCmd) ? 'node' : rawCmd;

  return {
    command,
    args: ['main.mjs'],
    env: {
      AGYPLUS_BRIDGE_PORT: String(bridgePort)
    },
    restart_policy: 'on-failure',
    display_name: 'AGY+ Companion',
    description:
      'Live AGY+ local bridge connectivity, account quota pools, and session status sidecar panel.',
    has_web_ui: true,
    agent_permissions: {
      allows_user_interactions: false
    },
    ui_config: {
      display_name: 'AGY+ Companion',
      views: [
        {
          path: '/',
          entrypoint: 'SIDECAR_UI_ENTRYPOINT_AUX_PANE',
          title: 'AGY+'
        },
        {
          path: '/?view=sidebar',
          entrypoint: 'SIDECAR_UI_ENTRYPOINT_SIDEBAR',
          title: 'AGY+'
        }
      ]
    }
  };
}

function generateSidecarMainMjs(options = {}) {
  const meta = readPackageMetadata();
  const version = String(options.version || meta.version).trim();
  const defaultBridgePort = Math.max(
    1,
    Math.min(65535, Math.round(Number(options.bridgePort) || DEFAULT_BRIDGE_PORT))
  );

  // Self-contained zero-dependency ESM sidecar server
  return `#!/usr/bin/env node
// AGY+ Native Companion Sidecar Panel (v${version})
// Zero third-party dependencies — built strictly on Node.js built-in modules.
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SIDECAR_VERSION = ${JSON.stringify(version)};
const DEFAULT_BRIDGE_PORT = ${defaultBridgePort};
const BRIDGE_TIMEOUT_MS = 2500;

function parseArgPort(argv) {
  for (let i = 2; i < argv.length; i += 1) {
    const token = String(argv[i] || '');
    if (token === '--port' && argv[i + 1]) {
      const n = Number(argv[i + 1]);
      if (Number.isInteger(n) && n >= 0 && n <= 65535) return n;
    }
    if (token.startsWith('--port=')) {
      const n = Number(token.slice('--port='.length));
      if (Number.isInteger(n) && n >= 0 && n <= 65535) return n;
    }
  }
  return null;
}

function resolveListenPort() {
  const cliPort = parseArgPort(process.argv);
  if (cliPort !== null) return cliPort;
  for (const key of ['ANTIGRAVITY_SIDECAR_WEB_PORT', 'SIDECAR_PORT', 'PORT']) {
    const raw = String(process.env[key] || '').trim();
    if (!raw) continue;
    const n = Number(raw);
    if (Number.isInteger(n) && n >= 0 && n <= 65535) return n;
  }
  return 0;
}

function resolveBridgePort() {
  const raw = Number(process.env.AGYPLUS_BRIDGE_PORT || DEFAULT_BRIDGE_PORT);
  return Number.isInteger(raw) && raw >= 1 && raw <= 65535 ? raw : DEFAULT_BRIDGE_PORT;
}

function discoverBridgeToken() {
  const fromEnv = String(process.env.AGYPLUS_BRIDGE_TOKEN || '').trim();
  if (fromEnv) return fromEnv;
  const home = os.homedir();
  const candidates = [];
  if (process.platform === 'darwin') {
    candidates.push(path.join(home, 'Library', 'Application Support', 'agy-plus', '.bridge-token'));
  } else if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    candidates.push(path.join(appData, 'agy-plus', '.bridge-token'));
  } else {
    const xdg = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
    candidates.push(path.join(xdg, 'agy-plus', '.bridge-token'));
  }
  const extraDir = String(process.env.AGYPLUS_CONFIG_DIR || '').trim();
  if (extraDir) candidates.unshift(path.join(extraDir, '.bridge-token'));

  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const tok = fs.readFileSync(p, 'utf8').trim();
        if (tok) return tok;
      }
    } catch {}
  }
  return '';
}

function parseHostPort(rawAddr) {
  const s = String(rawAddr || '').trim();
  if (!s) return null;
  if (/^https?:\\/\\//i.test(s)) {
    try {
      const u = new URL(s);
      const port = Number(u.port) || (u.protocol === 'https:' ? 443 : 80);
      return u.hostname && port >= 1 && port <= 65535 ? { host: u.hostname, port } : null;
    } catch {
      return null;
    }
  }
  const ipv6Match = s.match(/^\\[([^\\]]+)\\]:(\\d+)$/);
  if (ipv6Match) {
    const port = Number(ipv6Match[2]);
    return port >= 1 && port <= 65535 ? { host: ipv6Match[1], port } : null;
  }
  const idx = s.lastIndexOf(':');
  if (idx <= 0) return null;
  const host = s.slice(0, idx).trim();
  const port = Number(s.slice(idx + 1).trim());
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) return null;
  return { host, port };
}

function probeTcp(host, port, timeoutMs = 1500) {
  return new Promise((resolve) => {
    let settled = false;
    const started = Date.now();
    const sock = net.connect({ host, port });
    const done = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        sock.destroy();
      } catch {}
      resolve({ ok, latencyMs: Math.max(0, Date.now() - started) });
    };
    const timer = setTimeout(() => done(false), Math.max(200, timeoutMs));
    if (typeof timer.unref === 'function') timer.unref();
    sock.once('connect', () => done(true));
    sock.once('error', () => done(false));
  });
}

function fetchBridgeJson(bridgePort, reqPath, token = '') {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const headers = { Accept: 'application/json' };
    if (token) headers['X-AGYPlus-Token'] = token;

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: bridgePort,
        path: reqPath,
        method: 'GET',
        headers,
        timeout: BRIDGE_TIMEOUT_MS
      },
      (res) => {
        const chunks = [];
        let total = 0;
        res.on('data', (c) => {
          const buf = Buffer.isBuffer(c) ? c : Buffer.from(c);
          total += buf.length;
          if (total <= 512 * 1024) chunks.push(buf);
        });
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          if (res.statusCode < 200 || res.statusCode >= 300) {
            finish({ ok: false, statusCode: res.statusCode || 0, data: null });
            return;
          }
          try {
            finish({ ok: true, statusCode: res.statusCode, data: JSON.parse(text) });
          } catch {
            finish({ ok: false, statusCode: res.statusCode, data: null });
          }
        });
        res.on('error', () => finish({ ok: false, statusCode: 0, data: null }));
      }
    );
    const timer = setTimeout(() => {
      try {
        req.destroy();
      } catch {}
      finish({ ok: false, statusCode: 0, data: null });
    }, BRIDGE_TIMEOUT_MS);
    if (typeof timer.unref === 'function') timer.unref();
    req.on('error', () => finish({ ok: false, statusCode: 0, data: null }));
    req.end();
  });
}

function maskEmail(rawEmail) {
  const s = String(rawEmail || '').trim();
  const at = s.indexOf('@');
  if (at <= 1) return s;
  const local = s.slice(0, at);
  const domain = s.slice(at + 1);
  const visible = local.length <= 3 ? local.slice(0, 1) : local.slice(0, 2);
  return visible + '***@' + domain;
}

function summarizeAccounts(accountsResp) {
  const list = Array.isArray(accountsResp?.accounts) ? accountsResp.accounts : [];
  const active = list.find((a) => a && (a.isActive || a.active)) || list[0] || null;
  const pools = [];
  if (active && active.quota && typeof active.quota === 'object') {
    const groups = Array.isArray(active.quota.groups)
      ? active.quota.groups
      : active.quota.pools && typeof active.quota.pools === 'object'
        ? Object.entries(active.quota.pools).map(([k, v]) => ({ id: k, ...(v || {}) }))
        : [];
    for (const g of groups.slice(0, 4)) {
      const pct = Number(g.remainingPct ?? g.effectivePct ?? g.pct);
      pools.push({
        label: String(g.label || g.name || g.id || 'Pool'),
        remainingPct: Number.isFinite(pct) ? Math.max(0, Math.min(100, Math.round(pct))) : null,
        resetAt: String(g.resetAt || g.resetTime || '')
      });
    }
  }
  return {
    totalAccounts: list.length,
    activeEmail: active?.email ? maskEmail(active.email) : '',
    activeTier: String(active?.tier || active?.tierName || ''),
    pools
  };
}

const lsState = {
  configured: false,
  address: '',
  reachable: null,
  consecutiveFailures: 0,
  lastCheckedAt: 0,
  lastLatencyMs: 0,
  sleepJumpResets: 0
};

async function collectLiveStatus() {
  const bridgePort = resolveBridgePort();
  const token = discoverBridgeToken();
  const healthRes = await fetchBridgeJson(bridgePort, '/api/health', token);
  let accountSummary = null;
  if (healthRes.ok && token) {
    const accRes = await fetchBridgeJson(bridgePort, '/api/accounts/list', token);
    if (accRes.ok && accRes.data) {
      accountSummary = summarizeAccounts(accRes.data);
    }
  }
  const h = healthRes.ok && healthRes.data ? healthRes.data : null;
  return {
    ok: true,
    sidecarVersion: SIDECAR_VERSION,
    bridgePort,
    bridgeConnected: Boolean(h && h.ok),
    bridge: h
      ? {
          version: String(h.version || ''),
          protocolVersion: Number(h.protocolVersion || 0),
          pid: Number(h.pid || 0),
          activeCdpPort: h.activeCdpPort || null,
          revision: String(h.revision || '')
        }
      : null,
    accounts: accountSummary,
    session: {
      conversationId: String(process.env.ANTIGRAVITY_CONVERSATION_ID || ''),
      ls: { ...lsState }
    },
    timestamp: new Date().toISOString()
  };
}

const PANEL_HTML = \`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>AGY+ Companion</title>
<style>
  :root {
    color-scheme: light dark;
    --bg: var(--background, #f8fafc);
    --fg: var(--foreground, #0f172a);
    --muted: var(--muted-foreground, #64748b);
    --card-bg: var(--card, #ffffff);
    --bd: var(--border, rgba(15, 23, 42, 0.12));
    --accent: var(--primary, #2563eb);
    --ok: #10b981;
    --warn: #f59e0b;
    --err: #ef4444;
    --radius: 10px;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: var(--background, #0b1120);
      --fg: var(--foreground, #e2e8f0);
      --muted: var(--muted-foreground, #94a3b8);
      --card-bg: var(--card, #111827);
      --bd: var(--border, rgba(148, 163, 184, 0.18));
      --accent: var(--primary, #38bdf8);
    }
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 14px;
    background: var(--bg);
    color: var(--fg);
    font-family: var(--font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
    font-size: 13px;
    line-height: 1.45;
  }
  .wrap { max-width: 640px; margin: 0 auto; display: flex; flex-direction: column; gap: 10px; }
  .header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .brand { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 14px; }
  .badge {
    display: inline-flex; align-items: center; gap: 5px;
    padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 500;
    border: 1px solid var(--bd); background: var(--card-bg);
  }
  .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--muted); }
  .dot.ok { background: var(--ok); }
  .dot.err { background: var(--err); }
  .dot.warn { background: var(--warn); }
  .btn {
    display: inline-flex; align-items: center; gap: 5px;
    border: 1px solid var(--bd); background: var(--card-bg); color: var(--fg);
    border-radius: 7px; padding: 4px 9px; font-size: 12px; cursor: pointer;
  }
  .btn:hover { border-color: var(--accent); }
  .card {
    background: var(--card-bg); border: 1px solid var(--bd);
    border-radius: var(--radius); padding: 11px 12px;
    display: flex; flex-direction: column; gap: 8px;
  }
  .card-title {
    display: flex; align-items: center; gap: 6px;
    font-size: 12px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .04em;
  }
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .kv { display: flex; flex-direction: column; gap: 2px; }
  .k { font-size: 11px; color: var(--muted); }
  .v { font-size: 13px; font-weight: 500; font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bar-row { display: flex; flex-direction: column; gap: 4px; }
  .bar-head { display: flex; justify-content: space-between; font-size: 12px; }
  .bar-track { height: 6px; border-radius: 999px; background: var(--bd); overflow: hidden; }
  .bar-fill { height: 100%; border-radius: 999px; background: var(--accent); transition: width .2s ease; }
  .muted { color: var(--muted); font-size: 12px; }
</style>
</head>
<body>
<div class="wrap">
  <div class="header">
    <div class="brand">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="20" rx="3"/><rect x="2" y="9" width="20" height="6" rx="3"/></svg>
      <span>AGY+</span>
      <span id="status-badge" class="badge"><span id="status-dot" class="dot"></span><span id="status-text">Checking</span></span>
    </div>
    <button id="refresh-btn" class="btn" type="button" aria-label="Refresh">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>
      <span>Refresh</span>
    </button>
  </div>

  <div class="card">
    <div class="card-title">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>
      <span>Bridge</span>
    </div>
    <div class="grid">
      <div class="kv"><span class="k">Version</span><span id="v-ver" class="v">-</span></div>
      <div class="kv"><span class="k">CDP Port</span><span id="v-cdp" class="v">-</span></div>
      <div class="kv"><span class="k">Bridge Port</span><span id="v-bport" class="v">-</span></div>
      <div class="kv"><span class="k">Host LS</span><span id="v-ls" class="v">-</span></div>
    </div>
  </div>

  <div class="card">
    <div class="card-title">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>
      <span>Quota &amp; Account</span>
    </div>
    <div id="acct-meta" class="muted">-</div>
    <div id="pools-box"></div>
  </div>

  <div class="card">
    <div class="card-title">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
      <span>Session</span>
    </div>
    <div class="grid">
      <div class="kv"><span class="k">Conversation</span><span id="v-convo" class="v">-</span></div>
      <div class="kv"><span class="k">Updated</span><span id="v-ts" class="v">-</span></div>
    </div>
  </div>
</div>
<script>
(function () {
  function el(id) { return document.getElementById(id); }
  function render(data) {
    var connected = Boolean(data && data.bridgeConnected);
    el('status-dot').className = 'dot ' + (connected ? 'ok' : 'err');
    el('status-text').textContent = connected ? 'Connected' : 'Offline';
    el('v-ver').textContent = connected && data.bridge ? ('v' + (data.bridge.version || '-') + ' (p' + (data.bridge.protocolVersion || 0) + ')') : '-';
    el('v-cdp').textContent = connected && data.bridge && data.bridge.activeCdpPort ? String(data.bridge.activeCdpPort) : '-';
    el('v-bport').textContent = data ? ('127.0.0.1:' + data.bridgePort) : '-';
    var ls = data && data.session && data.session.ls;
    el('v-ls').textContent = ls && ls.configured ? (ls.reachable ? ('OK ' + ls.lastLatencyMs + 'ms') : ('Fail ' + ls.consecutiveFailures + '/4')) : 'Standalone';
    el('v-convo').textContent = (data && data.session && data.session.conversationId) ? data.session.conversationId.slice(0, 12) : '-';
    el('v-ts').textContent = new Date().toLocaleTimeString();

    var acct = data && data.accounts;
    var poolsBox = el('pools-box');
    poolsBox.textContent = '';
    if (!acct) {
      el('acct-meta').textContent = connected ? 'Vault summary unavailable' : 'Bridge offline';
      return;
    }
    el('acct-meta').textContent = (acct.activeEmail || 'No active account') + (acct.activeTier ? (' · ' + acct.activeTier) : '') + ' · ' + acct.totalAccounts + ' saved';
    (acct.pools || []).forEach(function (p) {
      var row = document.createElement('div');
      row.className = 'bar-row';
      var head = document.createElement('div');
      head.className = 'bar-head';
      var nameEl = document.createElement('span');
      nameEl.textContent = p.label || 'Pool';
      var valEl = document.createElement('span');
      valEl.textContent = p.remainingPct === null ? '-' : (p.remainingPct + '%');
      head.appendChild(nameEl);
      head.appendChild(valEl);
      var track = document.createElement('div');
      track.className = 'bar-track';
      var fill = document.createElement('div');
      fill.className = 'bar-fill';
      fill.style.width = (p.remainingPct === null ? 0 : p.remainingPct) + '%';
      track.appendChild(fill);
      row.appendChild(head);
      row.appendChild(track);
      poolsBox.appendChild(row);
    });
  }
  async function refresh() {
    try {
      var res = await fetch('/api/status', { cache: 'no-store' });
      var data = await res.json();
      render(data);
    } catch {
      render({ bridgeConnected: false, bridgePort: ${defaultBridgePort} });
    }
  }
  el('refresh-btn').addEventListener('click', refresh);
  refresh();
  setInterval(function () { if (!document.hidden) refresh(); }, 15000);
})();
</script>
</body>
</html>\`;

function createServer() {
  return http.createServer(async (req, res) => {
    const pathname = String(req.url || '/').split('?')[0];
    if (pathname === '/healthz' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ok: true, service: 'agy-plus-companion', version: SIDECAR_VERSION }));
      return;
    }
    if (pathname === '/api/status' && req.method === 'GET') {
      try {
        const payload = await collectLiveStatus();
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(payload));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err?.message || String(err) }));
      }
      return;
    }
    if ((pathname === '/' || pathname === '/index.html') && req.method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src data:"
      });
      res.end(PANEL_HTML);
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: 'Not found' }));
  });
}

function startLsLivenessMonitor(onHostGone) {
  const lsAddrRaw = String(process.env.ANTIGRAVITY_LS_ADDRESS || '').trim();
  const parsed = parseHostPort(lsAddrRaw);
  if (!parsed) return null;

  const intervalMs = Math.max(
    100,
    Number(process.env.AGYPLUS_SIDECAR_PROBE_INTERVAL_MS) || 5000
  );
  const sleepJumpMs = Math.max(
    1000,
    Number(process.env.AGYPLUS_SIDECAR_SLEEP_JUMP_MS) || 20000
  );
  const maxFailures = Math.max(
    1,
    Number(process.env.AGYPLUS_SIDECAR_MAX_FAILURES) || 4
  );

  lsState.configured = true;
  lsState.address = parsed.host + ':' + parsed.port;

  let lastTickAt = Date.now();
  let stopped = false;
  let timer = null;

  const scheduleNext = () => {
    if (stopped) return;
    lastTickAt = Date.now();
    timer = setTimeout(runTick, intervalMs);
    if (typeof timer.unref === 'function') timer.unref();
  };

  const runTick = async () => {
    if (stopped) return;
    const now = Date.now();
    const driftMs = now - lastTickAt - intervalMs;

    // Reset failure counter on >20s wall-clock jump (system sleep/hibernation wake)
    if (driftMs > sleepJumpMs) {
      lsState.consecutiveFailures = 0;
      lsState.sleepJumpResets += 1;
      scheduleNext();
      return;
    }

    const res = await probeTcp(parsed.host, parsed.port, Math.min(2000, intervalMs));
    lsState.lastCheckedAt = Date.now();
    lsState.lastLatencyMs = res.latencyMs;
    lsState.reachable = res.ok;

    if (res.ok) {
      lsState.consecutiveFailures = 0;
    } else {
      lsState.consecutiveFailures += 1;
      if (lsState.consecutiveFailures >= maxFailures) {
        stopped = true;
        onHostGone('ls_unreachable');
        return;
      }
    }
    scheduleNext();
  };

  scheduleNext();
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
  };
}

const server = createServer();
let stopMonitor = null;
let shuttingDown = false;

function shutdown(reason) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (stopMonitor) {
    try {
      stopMonitor();
    } catch {}
  }
  try {
    server.closeAllConnections?.();
  } catch {}
  server.close(() => {
    process.exit(0);
  });
  const forceTimer = setTimeout(() => process.exit(0), 500);
  if (typeof forceTimer.unref === 'function') forceTimer.unref();
}

process.on('SIGTERM', () => shutdown('sigterm'));
process.on('SIGINT', () => shutdown('sigint'));

const listenPort = resolveListenPort();
server.listen(listenPort, '127.0.0.1', () => {
  const addr = server.address();
  const actualPort = addr && typeof addr === 'object' ? addr.port : listenPort;
  process.stdout.write(
    JSON.stringify({
      service: 'agy-plus-companion',
      version: SIDECAR_VERSION,
      status: 'ready',
      port: actualPort,
      url: 'http://127.0.0.1:' + actualPort + '/'
    }) + '\\n'
  );
  stopMonitor = startLsLivenessMonitor(shutdown);
});
`;
}

function buildSidecarBundleFiles(options = {}) {
  const pluginManifest = buildPluginManifest(options);
  const sidecarManifest = buildSidecarManifest(options);
  const panelPackageJson = {
    name: 'agy-plus-companion-panel',
    version: pluginManifest.version,
    type: 'module',
    private: true
  };
  const logoSvg = readLogoSvg();
  const mainMjs = generateSidecarMainMjs(options);

  return [
    { relPath: 'plugin.json', content: `${JSON.stringify(pluginManifest, null, 2)}\n` },
    { relPath: path.join('assets', 'logo.svg'), content: logoSvg },
    {
      relPath: path.join('sidecars', SIDECAR_ID, 'sidecar.json'),
      content: `${JSON.stringify(sidecarManifest, null, 2)}\n`
    },
    {
      relPath: path.join('sidecars', SIDECAR_ID, 'package.json'),
      content: `${JSON.stringify(panelPackageJson, null, 2)}\n`
    },
    {
      relPath: path.join('sidecars', SIDECAR_ID, 'main.mjs'),
      content: mainMjs,
      executable: true
    }
  ];
}

function getNativeSidecarStatus(options = {}) {
  const pluginDir = resolveNativeSidecarDir(options);
  const manifestPath = path.join(pluginDir, 'plugin.json');
  const sidecarManifestPath = path.join(pluginDir, 'sidecars', SIDECAR_ID, 'sidecar.json');
  const entryPath = path.join(pluginDir, 'sidecars', SIDECAR_ID, 'main.mjs');
  const logoPath = path.join(pluginDir, 'assets', 'logo.svg');
  const currentVersion = readPackageMetadata().version;

  let installedVersion = '';
  let manifestValid = false;
  try {
    if (fs.existsSync(manifestPath)) {
      const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (parsed && parsed.name === PLUGIN_DIR_NAME) {
        manifestValid = true;
        installedVersion = String(parsed.version || '').trim();
      }
    }
  } catch {}

  let entrypoints = [];
  let bridgePort = DEFAULT_BRIDGE_PORT;
  let sidecarManifestValid = false;
  try {
    if (fs.existsSync(sidecarManifestPath)) {
      const parsed = JSON.parse(fs.readFileSync(sidecarManifestPath, 'utf8'));
      if (parsed && parsed.has_web_ui === true && parsed.ui_config && Array.isArray(parsed.ui_config.views)) {
        sidecarManifestValid = true;
        entrypoints = parsed.ui_config.views
          .map((v) => String(v?.entrypoint || '').trim())
          .filter(Boolean);
        const envPort = Number(parsed?.env?.AGYPLUS_BRIDGE_PORT);
        if (Number.isInteger(envPort) && envPort >= 1 && envPort <= 65535) {
          bridgePort = envPort;
        }
      }
    }
  } catch {}

  const entryExists = fs.existsSync(entryPath);
  const logoExists = fs.existsSync(logoPath);
  const filesOk = manifestValid && sidecarManifestValid && entryExists && logoExists;

  return {
    installed: filesOk,
    pluginId: PLUGIN_DIR_NAME,
    sidecarId: `${PLUGIN_DIR_NAME}/${SIDECAR_ID}`,
    pluginDir,
    manifestPath,
    sidecarManifestPath,
    entryPath,
    version: currentVersion,
    installedVersion,
    matchesCurrentVersion: Boolean(filesOk && installedVersion === currentVersion),
    filesOk,
    entrypoints,
    bridgePort
  };
}

function installNativeSidecar(options = {}) {
  const pluginDir = resolveNativeSidecarDir(options);
  const files = buildSidecarBundleFiles(options);
  const filesWritten = [];

  for (const item of files) {
    const absPath = path.join(pluginDir, item.relPath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, item.content, 'utf8');
    if (item.executable && process.platform !== 'win32') {
      try {
        fs.chmodSync(absPath, 0o755);
      } catch {}
    }
    filesWritten.push(absPath);
  }

  const status = getNativeSidecarStatus({ ...options, targetDir: pluginDir });
  return {
    ok: true,
    pluginId: PLUGIN_DIR_NAME,
    pluginDir,
    version: status.version,
    filesWritten,
    status
  };
}

function uninstallNativeSidecar(options = {}) {
  const pluginDir = resolveNativeSidecarDir(options);
  if (!fs.existsSync(pluginDir)) {
    return {
      ok: true,
      removed: false,
      pluginDir,
      status: getNativeSidecarStatus({ ...options, targetDir: pluginDir })
    };
  }

  // Safety guard: refuse to rm -rf a directory that is not our companion plugin bundle
  const baseName = path.basename(pluginDir);
  const manifestPath = path.join(pluginDir, 'plugin.json');
  let verifiedPluginDir = baseName === PLUGIN_DIR_NAME;
  if (!verifiedPluginDir && fs.existsSync(manifestPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (parsed && parsed.name === PLUGIN_DIR_NAME) {
        verifiedPluginDir = true;
      }
    } catch {}
  }

  if (!verifiedPluginDir) {
    return {
      ok: false,
      removed: false,
      pluginDir,
      error: `Refusing to delete unverified directory: ${pluginDir}`,
      status: getNativeSidecarStatus({ ...options, targetDir: pluginDir })
    };
  }

  fs.rmSync(pluginDir, { recursive: true, force: true });
  return {
    ok: true,
    removed: true,
    pluginDir,
    status: getNativeSidecarStatus({ ...options, targetDir: pluginDir })
  };
}

module.exports = {
  PLUGIN_DIR_NAME,
  SIDECAR_ID,
  DEFAULT_BRIDGE_PORT,
  resolveNativeSidecarDir,
  buildPluginManifest,
  buildSidecarManifest,
  generateSidecarMainMjs,
  buildSidecarBundleFiles,
  getNativeSidecarStatus,
  installNativeSidecar,
  uninstallNativeSidecar
};
