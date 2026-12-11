'use strict';

const crypto = require('crypto');
const http = require('http');
const https = require('https');
const tls = require('tls');

let processLauncher = null;
try {
  processLauncher = require('./process-launcher');
} catch {
  processLauncher = null;
}

const SUPPORTED_WEBHOOK_TYPES = Object.freeze(['feishu', 'dingtalk', 'wecom', 'bark', 'custom']);
const DEFAULT_TIMEOUT_MS = 8000;
const DEFAULT_DEDUPE_WINDOW_MS = 5000;
const MAX_DEDUPE_ENTRIES = 512;

const SENSITIVE_QUERY_KEYS = new Set([
  'token',
  'secret',
  'key',
  'api_key',
  'apikey',
  'access_token',
  'auth',
  'password',
  'passwd',
  'sign',
  'bridge_token',
  'gateway_token'
]);

const recentEventDedupeMap = new Map();

function normalizeWebhookType(rawType) {
  const s = String(rawType || '').trim().toLowerCase();
  return SUPPORTED_WEBHOOK_TYPES.includes(s) ? s : 'feishu';
}

function validateWebhookUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s || /[\0\r\n\s<>'"]/.test(s)) {
    return { ok: false, url: null, error: 'Webhook URL is empty or contains invalid characters' };
  }
  try {
    const parsed = new URL(s);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, url: null, error: 'Webhook URL must use http:// or https://' };
    }
    if (!parsed.hostname) {
      return { ok: false, url: null, error: 'Webhook URL missing hostname' };
    }
    return { ok: true, url: parsed, error: '' };
  } catch {
    return { ok: false, url: null, error: 'Invalid webhook URL' };
  }
}

function computeFeishuSign(secret, timestampSec) {
  const ts = String(
    timestampSec !== undefined && timestampSec !== null
      ? Math.floor(Number(timestampSec))
      : Math.floor(Date.now() / 1000)
  );
  const stringToSign = `${ts}\n${String(secret || '')}`;
  // Feishu custom bot spec: HMAC-SHA256 with key = `${timestamp}\n${secret}` and empty message
  const sign = crypto.createHmac('sha256', stringToSign).update('').digest('base64');
  return { timestamp: ts, sign };
}

function computeDingTalkSign(secret, timestampMs) {
  const ts = String(
    timestampMs !== undefined && timestampMs !== null ? Math.floor(Number(timestampMs)) : Date.now()
  );
  const stringToSign = `${ts}\n${String(secret || '')}`;
  const hmac = crypto
    .createHmac('sha256', String(secret || ''))
    .update(stringToSign, 'utf8')
    .digest('base64');
  return { timestamp: ts, sign: encodeURIComponent(hmac), rawSign: hmac };
}

function computeCustomSignature(secret, rawBody, timestampSec) {
  const ts = String(
    timestampSec !== undefined && timestampSec !== null
      ? Math.floor(Number(timestampSec))
      : Math.floor(Date.now() / 1000)
  );
  const digest = crypto
    .createHmac('sha256', String(secret || ''))
    .update(String(rawBody || ''), 'utf8')
    .digest('hex');
  return { timestamp: ts, header: `sha256=${digest}`, digest };
}

function sanitizeGatewayDeepLink(rawGatewayUrl, conversationId = '') {
  const raw = String(rawGatewayUrl || '').trim();
  if (!raw || /[\0\r\n\s<>'"]/.test(raw)) return '';
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return '';
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
  if (!parsed.hostname) return '';

  // Never expose embedded credentials or install/token paths
  parsed.username = '';
  parsed.password = '';
  if (/^\/install\/[^/]+/i.test(parsed.pathname)) {
    parsed.pathname = '/';
  }

  for (const key of Array.from(parsed.searchParams.keys())) {
    const lower = key.toLowerCase();
    if (SENSITIVE_QUERY_KEYS.has(lower) || /token|secret|key|auth|pass/i.test(lower)) {
      parsed.searchParams.delete(key);
    }
  }

  const convoId = String(conversationId || '').trim();
  if (convoId && /^[A-Za-z0-9_./@-]{1,128}$/.test(convoId)) {
    parsed.searchParams.set('focus', convoId);
  }

  return parsed.toString();
}

function maskSecretToken(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.length <= 6) return '***';
  return `${s.slice(0, 2)}***${s.slice(-2)}`;
}

function maskWebhookUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  let parsed;
  try {
    parsed = new URL(s);
  } catch {
    return '***';
  }
  if (parsed.username) parsed.username = '***';
  if (parsed.password) parsed.password = '***';

  for (const key of Array.from(parsed.searchParams.keys())) {
    if (/token|key|secret|sign|auth|pass/i.test(key)) {
      parsed.searchParams.set(key, maskSecretToken(parsed.searchParams.get(key)));
    }
  }

  const parts = parsed.pathname.split('/');
  const maskedParts = parts.map((seg, idx) => {
    if (!seg) return seg;
    // Mask trailing webhook hook UUIDs or Bark device keys (long opaque path segments)
    const isLast = idx === parts.length - 1;
    const prev = idx > 0 ? parts[idx - 1].toLowerCase() : '';
    if (
      prev === 'hook' ||
      prev === 'hooks' ||
      (isLast && seg.length >= 12 && !/^(?:push|send|webhook|notify)$/i.test(seg))
    ) {
      return maskSecretToken(seg);
    }
    return seg;
  });
  parsed.pathname = maskedParts.join('/');
  return parsed.toString();
}

function maskWebhookConfig(config = {}) {
  const src = config && typeof config === 'object' ? config : {};
  const events = src.webhookEvents && typeof src.webhookEvents === 'object' ? src.webhookEvents : {};
  return {
    webhookEnabled: Boolean(src.webhookEnabled),
    webhookType: normalizeWebhookType(src.webhookType),
    webhookUrl: maskWebhookUrl(src.webhookUrl || ''),
    hasWebhookUrl: Boolean(String(src.webhookUrl || '').trim()),
    webhookSecret: maskSecretToken(src.webhookSecret || ''),
    hasWebhookSecret: Boolean(String(src.webhookSecret || '').trim()),
    webhookEvents: {
      complete: events.complete !== false,
      error: events.error !== false,
      approval: events.approval !== false
    },
    webhookIncludeGatewayLink: Boolean(src.webhookIncludeGatewayLink)
  };
}

function formatEventSummary(event = {}) {
  const eventType = String(event.type || event.eventType || 'complete').trim().toLowerCase();
  const labelMap = {
    complete: '任务已完成',
    error: '任务异常中断',
    approval: '等待安全审批',
    test: 'Webhook 连通性测试'
  };
  const label = labelMap[eventType] || 'AGY+ 通知';
  const title = String(event.title || `AGY+ · ${label}`).trim().slice(0, 140);
  const projectName = String(event.projectName || '').trim().slice(0, 80);
  const conversationId = String(event.conversationId || '').trim().slice(0, 128);
  const status = String(event.status || eventType).trim().slice(0, 48);
  const message = String(
    event.message || event.summary || event.body || `${label}${projectName ? ` (${projectName})` : ''}`
  )
    .trim()
    .slice(0, 1800);
  const timestampIso = event.timestamp
    ? new Date(event.timestamp).toISOString()
    : new Date().toISOString();

  return { eventType, label, title, projectName, conversationId, status, message, timestampIso };
}

function buildWebhookRequest(config = {}, event = {}, options = {}) {
  const type = normalizeWebhookType(config.webhookType);
  const urlCheck = validateWebhookUrl(config.webhookUrl);
  if (!urlCheck.ok) {
    return { ok: false, error: urlCheck.error };
  }

  const secret = String(config.webhookSecret || '').trim();
  const info = formatEventSummary(event);
  const includeLink = Boolean(config.webhookIncludeGatewayLink);
  const rawGateway = includeLink
    ? String(event.gatewayUrl || options.gatewayUrl || config.gatewayUrl || '').trim()
    : '';
  const gatewayUrl = rawGateway ? sanitizeGatewayDeepLink(rawGateway, info.conversationId) : '';

  const targetUrl = new URL(urlCheck.url.toString());
  const headers = {
    'User-Agent': 'AGY-Plus-Webhook/1.0',
    Accept: 'application/json, text/plain, */*'
  };

  const mdLines = [];
  if (info.projectName) mdLines.push(`- **项目**：${info.projectName}`);
  if (info.status) mdLines.push(`- **状态**：${info.status}`);
  if (info.message) mdLines.push(`\n${info.message}`);
  if (gatewayUrl) mdLines.push(`\n[打开局域网移动控制台](${gatewayUrl})`);
  const markdownBody = mdLines.join('\n').trim();

  if (type === 'feishu') {
    const colorMap = { complete: 'green', error: 'red', approval: 'orange', test: 'blue' };
    const cardElements = [
      {
        tag: 'markdown',
        content: markdownBody || info.title
      }
    ];
    if (gatewayUrl) {
      cardElements.push({
        tag: 'note',
        elements: [{ tag: 'plain_text', content: `AGY+ · ${info.timestampIso}` }]
      });
    }
    const payload = {
      msg_type: 'interactive',
      card: {
        header: {
          template: colorMap[info.eventType] || 'blue',
          title: { tag: 'plain_text', content: info.title }
        },
        elements: cardElements
      }
    };
    if (secret) {
      const signed = computeFeishuSign(secret, options.nowSec);
      payload.timestamp = signed.timestamp;
      payload.sign = signed.sign;
    }
    const body = JSON.stringify(payload);
    headers['Content-Type'] = 'application/json; charset=utf-8';
    headers['Content-Length'] = Buffer.byteLength(body, 'utf8');
    return { ok: true, type, method: 'POST', url: targetUrl.toString(), headers, body, gatewayUrl };
  }

  if (type === 'dingtalk') {
    if (secret) {
      const signed = computeDingTalkSign(secret, options.nowMs);
      targetUrl.searchParams.set('timestamp', signed.timestamp);
      // DingTalk expects sign percent-encoded; URLSearchParams encodes rawSign once cleanly
      targetUrl.searchParams.set('sign', signed.rawSign);
    }
    const payload = {
      msgtype: 'markdown',
      markdown: {
        title: info.title,
        text: `### ${info.title}\n\n${markdownBody}`
      }
    };
    const body = JSON.stringify(payload);
    headers['Content-Type'] = 'application/json; charset=utf-8';
    headers['Content-Length'] = Buffer.byteLength(body, 'utf8');
    return { ok: true, type, method: 'POST', url: targetUrl.toString(), headers, body, gatewayUrl };
  }

  if (type === 'wecom') {
    const payload = {
      msgtype: 'markdown',
      markdown: {
        content: `### ${info.title}\n${markdownBody}`
      }
    };
    const body = JSON.stringify(payload);
    headers['Content-Type'] = 'application/json; charset=utf-8';
    headers['Content-Length'] = Buffer.byteLength(body, 'utf8');
    return { ok: true, type, method: 'POST', url: targetUrl.toString(), headers, body, gatewayUrl };
  }

  if (type === 'bark') {
    const method =
      String(options.method || config.barkMethod || 'POST').trim().toUpperCase() === 'GET'
        ? 'GET'
        : 'POST';
    const plainBody = info.projectName ? `[${info.projectName}] ${info.message}` : info.message;

    if (method === 'GET') {
      const basePath = targetUrl.pathname.replace(/\/+$/, '');
      targetUrl.pathname = `${basePath}/${encodeURIComponent(info.title)}/${encodeURIComponent(plainBody.slice(0, 600))}`;
      targetUrl.searchParams.set('group', 'AGY+');
      if (gatewayUrl) targetUrl.searchParams.set('url', gatewayUrl);
      return { ok: true, type, method: 'GET', url: targetUrl.toString(), headers, body: null, gatewayUrl };
    }

    const payload = {
      title: info.title,
      body: plainBody,
      group: 'AGY+'
    };
    if (gatewayUrl) payload.url = gatewayUrl;
    if (secret && /\/push\/?$/i.test(targetUrl.pathname)) {
      payload.device_key = secret;
    }
    const body = JSON.stringify(payload);
    headers['Content-Type'] = 'application/json; charset=utf-8';
    headers['Content-Length'] = Buffer.byteLength(body, 'utf8');
    return { ok: true, type, method: 'POST', url: targetUrl.toString(), headers, body, gatewayUrl };
  }

  // type === 'custom'
  const payload = {
    source: 'agy-plus',
    eventType: info.eventType,
    title: info.title,
    message: info.message,
    projectName: info.projectName || undefined,
    conversationId: info.conversationId || undefined,
    status: info.status,
    timestamp: info.timestampIso,
    ...(gatewayUrl ? { gatewayUrl } : {}),
    ...(event.meta && typeof event.meta === 'object' ? { meta: event.meta } : {})
  };
  const body = JSON.stringify(payload);
  headers['Content-Type'] = 'application/json; charset=utf-8';
  headers['Content-Length'] = Buffer.byteLength(body, 'utf8');
  if (secret) {
    const sig = computeCustomSignature(secret, body, options.nowSec);
    headers['X-AGYPlus-Timestamp'] = sig.timestamp;
    headers['X-AGYPlus-Signature-256'] = sig.header;
  }
  return { ok: true, type, method: 'POST', url: targetUrl.toString(), headers, body, gatewayUrl };
}

function isLoopbackHost(hostname) {
  const h = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h.startsWith('127.');
}

function shouldBypassProxy(hostname) {
  if (isLoopbackHost(hostname)) return true;
  const noProxy = String(process.env.NO_PROXY || process.env.no_proxy || '').trim();
  if (!noProxy) return false;
  const hostLower = String(hostname || '').toLowerCase();
  const entries = noProxy
    .split(/[,;\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  for (const entry of entries) {
    if (entry === '*') return true;
    const clean = entry.replace(/:\d+$/, '').replace(/^\./, '');
    if (!clean) continue;
    if (hostLower === clean || hostLower.endsWith(`.${clean}`)) return true;
  }
  return false;
}

function resolveWebhookProxyUrl(config = {}, options = {}) {
  if (options.proxyUrl === false || options.proxyUrl === 'none') return '';
  const explicit = String(options.proxyUrl || config.proxyUrl || '').trim();
  if (explicit) {
    if (/^(?:none|off|direct)$/i.test(explicit)) return '';
    return /^[a-z][a-z0-9+.-]*:\/\//i.test(explicit) ? explicit : `http://${explicit}`;
  }
  if (processLauncher && typeof processLauncher.resolveActiveProxyUrl === 'function') {
    try {
      const detected = processLauncher.resolveActiveProxyUrl('');
      if (detected) return detected;
    } catch {}
  }
  const envProxy = String(
    process.env.HTTPS_PROXY ||
      process.env.https_proxy ||
      process.env.HTTP_PROXY ||
      process.env.http_proxy ||
      ''
  ).trim();
  return envProxy;
}

function sendHttpDirect(targetUrl, { method, headers, body, timeoutMs }) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let reqRef = null;
    const isHttps = targetUrl.protocol === 'https:';
    const transport = isHttps ? https : http;
    const effectiveTimeout = Math.max(500, Number(timeoutMs) || DEFAULT_TIMEOUT_MS);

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
      finish(new Error(`Webhook request timed out after ${effectiveTimeout}ms`));
    }, effectiveTimeout);
    if (typeof hardTimer.unref === 'function') hardTimer.unref();

    const req = transport.request(
      targetUrl,
      {
        method,
        headers,
        timeout: effectiveTimeout,
        ...(isHttps ? { rejectUnauthorized: true } : {})
      },
      (res) => {
        const chunks = [];
        let total = 0;
        res.on('data', (chunk) => {
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          total += buf.length;
          if (total <= 256 * 1024) chunks.push(buf);
        });
        res.on('end', () => {
          finish(null, {
            statusCode: res.statusCode || 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8')
          });
        });
        res.on('aborted', () => finish(new Error('Webhook response aborted')));
        res.on('error', finish);
      }
    );
    reqRef = req;
    req.on('timeout', () => finish(new Error(`Webhook request timed out after ${effectiveTimeout}ms`)));
    req.on('error', finish);
    if (body) req.write(body);
    req.end();
  });
}

function sendViaHttpProxy(targetUrl, proxyUrlStr, { method, headers, body, timeoutMs }) {
  return new Promise((resolve, reject) => {
    let proxyUrl;
    try {
      proxyUrl = new URL(proxyUrlStr);
    } catch {
      reject(new Error('Invalid proxy URL'));
      return;
    }

    if (proxyUrl.protocol !== 'http:' && proxyUrl.protocol !== 'https:') {
      // Fallback to direct if proxy scheme is unsupported by native HTTP CONNECT
      sendHttpDirect(targetUrl, { method, headers, body, timeoutMs }).then(resolve, reject);
      return;
    }

    const effectiveTimeout = Math.max(500, Number(timeoutMs) || DEFAULT_TIMEOUT_MS);
    const proxyPort = Number(proxyUrl.port) || (proxyUrl.protocol === 'https:' ? 443 : 80);
    const proxyAuth =
      proxyUrl.username || proxyUrl.password
        ? `Basic ${Buffer.from(
            `${decodeURIComponent(proxyUrl.username)}:${decodeURIComponent(proxyUrl.password)}`
          ).toString('base64')}`
        : '';

    // Plain HTTP target over HTTP proxy: standard absolute-URI proxy request
    if (targetUrl.protocol === 'http:') {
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
      const hardTimer = setTimeout(
        () => finish(new Error(`Webhook proxy request timed out after ${effectiveTimeout}ms`)),
        effectiveTimeout
      );
      if (typeof hardTimer.unref === 'function') hardTimer.unref();

      const proxyHeaders = { ...headers, Host: targetUrl.host };
      if (proxyAuth) proxyHeaders['Proxy-Authorization'] = proxyAuth;
      const proxyTransport = proxyUrl.protocol === 'https:' ? https : http;
      const req = proxyTransport.request(
        {
          hostname: proxyUrl.hostname,
          port: proxyPort,
          path: targetUrl.toString(),
          method,
          headers: proxyHeaders,
          timeout: effectiveTimeout
        },
        (res) => {
          const chunks = [];
          let total = 0;
          res.on('data', (c) => {
            const buf = Buffer.isBuffer(c) ? c : Buffer.from(c);
            total += buf.length;
            if (total <= 256 * 1024) chunks.push(buf);
          });
          res.on('end', () => {
            finish(null, {
              statusCode: res.statusCode || 0,
              headers: res.headers,
              body: Buffer.concat(chunks).toString('utf8')
            });
          });
          res.on('error', finish);
        }
      );
      reqRef = req;
      req.on('timeout', () => finish(new Error(`Webhook proxy request timed out after ${effectiveTimeout}ms`)));
      req.on('error', finish);
      if (body) req.write(body);
      req.end();
      return;
    }

    // HTTPS target over HTTP CONNECT tunnel + verified TLS
    let settled = false;
    let connectReqRef = null;
    let rawSocketRef = null;
    let tlsSocketRef = null;
    let reqRef = null;

    const cleanup = () => {
      try {
        if (reqRef) reqRef.destroy();
      } catch {}
      try {
        if (connectReqRef) connectReqRef.destroy();
      } catch {}
      try {
        if (tlsSocketRef && !tlsSocketRef.destroyed) tlsSocketRef.destroy();
      } catch {}
      try {
        if (rawSocketRef && !rawSocketRef.destroyed) rawSocketRef.destroy();
      } catch {}
    };

    const finish = (err, val) => {
      if (settled) return;
      settled = true;
      clearTimeout(hardTimer);
      cleanup();
      if (err) reject(err);
      else resolve(val);
    };

    const hardTimer = setTimeout(
      () => finish(new Error(`Webhook proxied HTTPS request timed out after ${effectiveTimeout}ms`)),
      effectiveTimeout
    );
    if (typeof hardTimer.unref === 'function') hardTimer.unref();

    const targetPort = Number(targetUrl.port) || 443;
    const connectHeaders = { Host: `${targetUrl.hostname}:${targetPort}` };
    if (proxyAuth) connectHeaders['Proxy-Authorization'] = proxyAuth;
    const proxyTransport = proxyUrl.protocol === 'https:' ? https : http;

    const connectReq = proxyTransport.request({
      hostname: proxyUrl.hostname,
      port: proxyPort,
      method: 'CONNECT',
      path: `${targetUrl.hostname}:${targetPort}`,
      headers: connectHeaders,
      timeout: effectiveTimeout
    });
    connectReqRef = connectReq;

    connectReq.on('connect', (connectRes, socket) => {
      rawSocketRef = socket;
      if (connectRes.statusCode !== 200) {
        finish(new Error(`Proxy CONNECT failed with HTTP ${connectRes.statusCode}`));
        return;
      }

      const tlsSocket = tls.connect({
        socket,
        servername: targetUrl.hostname,
        rejectUnauthorized: true
      });
      tlsSocketRef = tlsSocket;
      tlsSocket.on('error', finish);

      tlsSocket.once('secureConnect', () => {
        if (settled) return;
        const reqHeaders = { ...headers, Host: targetUrl.host, Connection: 'close' };
        const req = https.request(
          {
            hostname: targetUrl.hostname,
            port: targetPort,
            path: `${targetUrl.pathname}${targetUrl.search || ''}`,
            method,
            headers: reqHeaders,
            createConnection: () => tlsSocket,
            agent: false,
            timeout: effectiveTimeout
          },
          (res) => {
            const chunks = [];
            let total = 0;
            res.on('data', (c) => {
              const buf = Buffer.isBuffer(c) ? c : Buffer.from(c);
              total += buf.length;
              if (total <= 256 * 1024) chunks.push(buf);
            });
            res.on('end', () => {
              finish(null, {
                statusCode: res.statusCode || 0,
                headers: res.headers,
                body: Buffer.concat(chunks).toString('utf8')
              });
            });
            res.on('aborted', () => finish(new Error('Proxied webhook response aborted')));
            res.on('error', finish);
          }
        );
        reqRef = req;
        req.on('timeout', () => finish(new Error(`Webhook request timed out after ${effectiveTimeout}ms`)));
        req.on('error', finish);
        if (body) req.write(body);
        req.end();
      });
    });

    connectReq.on('timeout', () => finish(new Error('Proxy CONNECT timed out')));
    connectReq.on('error', finish);
    connectReq.end();
  });
}

function inspectChannelResponse(type, statusCode, bodyText) {
  if (statusCode < 200 || statusCode >= 300) {
    return { ok: false, error: `HTTP ${statusCode}` };
  }
  const raw = String(bodyText || '').trim();
  if (!raw || raw[0] !== '{') {
    return { ok: true, error: '' };
  }
  let json;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: true, error: '' };
  }

  if (type === 'feishu') {
    const code = json.code ?? json.StatusCode;
    if (code !== undefined && Number(code) !== 0) {
      return { ok: false, error: `Feishu error ${code}: ${json.msg || json.StatusMessage || ''}`.trim() };
    }
  } else if (type === 'dingtalk' || type === 'wecom') {
    if (json.errcode !== undefined && Number(json.errcode) !== 0) {
      return { ok: false, error: `${type} error ${json.errcode}: ${json.errmsg || ''}`.trim() };
    }
  } else if (type === 'bark') {
    if (json.code !== undefined && Number(json.code) !== 200) {
      return { ok: false, error: `Bark error ${json.code}: ${json.message || ''}`.trim() };
    }
  }
  return { ok: true, error: '' };
}

function pruneDedupeCache(nowMs) {
  for (const [k, exp] of recentEventDedupeMap.entries()) {
    if (exp <= nowMs) recentEventDedupeMap.delete(k);
  }
  while (recentEventDedupeMap.size > MAX_DEDUPE_ENTRIES) {
    const oldest = recentEventDedupeMap.keys().next().value;
    if (oldest) recentEventDedupeMap.delete(oldest);
    else break;
  }
}

function buildDedupeKey(type, webhookUrl, event) {
  const urlHash = crypto.createHash('sha256').update(String(webhookUrl || '')).digest('hex').slice(0, 12);
  const eventType = String(event?.type || event?.eventType || 'complete').toLowerCase();
  const convo = String(event?.conversationId || '');
  const specific = String(event?.dedupeKey || `${event?.title || ''}|${event?.message || event?.summary || ''}`);
  const msgHash = crypto.createHash('sha256').update(specific).digest('hex').slice(0, 16);
  return `${type}:${urlHash}:${eventType}:${convo}:${msgHash}`;
}

function resetWebhookDedupeCache() {
  recentEventDedupeMap.clear();
}

async function sendWebhookNotification(config = {}, event = {}, options = {}) {
  const bypassEnabledCheck = Boolean(options.bypassEnabledCheck);
  const bypassDedupe = Boolean(options.bypassDedupe);
  const type = normalizeWebhookType(config.webhookType);

  if (!bypassEnabledCheck && !config.webhookEnabled) {
    return { ok: true, skipped: true, reason: 'disabled', type };
  }

  const eventType = String(event?.type || event?.eventType || 'complete').trim().toLowerCase();
  const allowedEvents = config.webhookEvents && typeof config.webhookEvents === 'object' ? config.webhookEvents : null;
  if (
    !bypassEnabledCheck &&
    allowedEvents &&
    ['complete', 'error', 'approval'].includes(eventType) &&
    allowedEvents[eventType] === false
  ) {
    return { ok: true, skipped: true, reason: 'event_filtered', type, eventType };
  }

  const built = buildWebhookRequest(config, event, options);
  if (!built.ok) {
    return { ok: false, skipped: false, type, error: built.error };
  }

  const dedupeWindowMs = Math.max(
    0,
    Number(options.dedupeWindowMs ?? DEFAULT_DEDUPE_WINDOW_MS)
  );
  const nowMs = Date.now();
  const dedupeKey = buildDedupeKey(type, config.webhookUrl, event);

  if (!bypassDedupe && dedupeWindowMs > 0) {
    pruneDedupeCache(nowMs);
    const expiresAt = recentEventDedupeMap.get(dedupeKey) || 0;
    if (expiresAt > nowMs) {
      return { ok: true, skipped: true, reason: 'deduplicated', type, eventType };
    }
    // Claim dedupe window immediately to collapse concurrent duplicates
    recentEventDedupeMap.set(dedupeKey, nowMs + dedupeWindowMs);
  }

  const targetUrl = new URL(built.url);
  const timeoutMs = Math.max(500, Math.min(30000, Number(options.timeoutMs) || DEFAULT_TIMEOUT_MS));
  const proxyUrl = shouldBypassProxy(targetUrl.hostname)
    ? ''
    : resolveWebhookProxyUrl(config, options);

  const startedAt = Date.now();
  try {
    const resp = proxyUrl
      ? await sendViaHttpProxy(targetUrl, proxyUrl, {
          method: built.method,
          headers: built.headers,
          body: built.body,
          timeoutMs
        })
      : await sendHttpDirect(targetUrl, {
          method: built.method,
          headers: built.headers,
          body: built.body,
          timeoutMs
        });

    const channelCheck = inspectChannelResponse(type, resp.statusCode, resp.body);
    return {
      ok: channelCheck.ok,
      skipped: false,
      type,
      eventType,
      statusCode: resp.statusCode,
      latencyMs: Date.now() - startedAt,
      viaProxy: Boolean(proxyUrl),
      gatewayLinkIncluded: Boolean(built.gatewayUrl),
      error: channelCheck.error || ''
    };
  } catch (err) {
    // Allow immediate retry if delivery failed at transport layer
    if (!bypassDedupe) {
      recentEventDedupeMap.delete(dedupeKey);
    }
    return {
      ok: false,
      skipped: false,
      type,
      eventType,
      statusCode: 0,
      latencyMs: Date.now() - startedAt,
      viaProxy: Boolean(proxyUrl),
      gatewayLinkIncluded: Boolean(built.gatewayUrl),
      error: err && err.message ? err.message : String(err)
    };
  }
}

async function sendTestWebhook(config = {}, options = {}) {
  const testEvent = {
    type: 'test',
    title: 'AGY+ Webhook 连通性测试',
    projectName: options.projectName || 'AGY+ Control Center',
    status: 'connected',
    message: '这是一条来自 AGY+ 的测试通知。长任务完成、异常中断或待安全审批事件将推送到此渠道。',
    conversationId: options.conversationId || '',
    gatewayUrl: options.gatewayUrl || ''
  };
  return sendWebhookNotification(config, testEvent, {
    ...options,
    bypassEnabledCheck: true,
    bypassDedupe: true
  });
}

module.exports = {
  SUPPORTED_WEBHOOK_TYPES,
  DEFAULT_TIMEOUT_MS,
  DEFAULT_DEDUPE_WINDOW_MS,
  normalizeWebhookType,
  validateWebhookUrl,
  computeFeishuSign,
  computeDingTalkSign,
  computeCustomSignature,
  sanitizeGatewayDeepLink,
  maskWebhookConfig,
  buildWebhookRequest,
  resetWebhookDedupeCache,
  sendWebhookNotification,
  sendTestWebhook
};
