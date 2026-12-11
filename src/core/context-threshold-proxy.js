'use strict';

const http = require('http');
const https = require('https');
const tls = require('tls');
const zlib = require('zlib');

let processLauncher = null;
try {
  processLauncher = require('./process-launcher');
} catch {
  processLauncher = null;
}

const DEFAULT_UPSTREAM_URL = 'https://daily-cloudcode-pa.googleapis.com';
const MIN_CONTEXT_TOKENS = 262144;
const MAX_CONTEXT_TOKENS = 983040;
const DEFAULT_CONTEXT_TOKENS = 524288;
const MAX_INTERCEPT_BODY_BYTES = 16 * 1024 * 1024;
const MAX_DECOMPRESSED_BYTES = 32 * 1024 * 1024;
const DEFAULT_MAX_CONSECUTIVE_FAILURES = 2;
const DEFAULT_PROBE_TIMEOUT_MS = 5000;
const DEFAULT_REQUEST_TIMEOUT_MS = 120000;
const LOOP_GUARD_HEADER = 'x-agyplus-context-proxy-hop';

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'proxy-connection',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade'
]);

function clampContextThresholdTokens(val, fallback = DEFAULT_CONTEXT_TOKENS) {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.max(MIN_CONTEXT_TOKENS, Math.min(MAX_CONTEXT_TOKENS, Math.round(num)));
}

function isLoopbackHostname(hostname) {
  const h = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  return h === '127.0.0.1' || h === 'localhost' || h === '::1';
}

function validateUpstreamUrl(rawUrl, options = {}) {
  const raw = String(rawUrl || DEFAULT_UPSTREAM_URL).trim().replace(/\/+$/, '');
  if (!raw || /[\0\r\n\s<>'"]/.test(raw)) {
    throw new Error('Invalid upstream Cloud Code URL');
  }
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`Malformed upstream Cloud Code URL: ${raw}`);
  }
  if (!parsed.hostname) {
    throw new Error('Upstream URL missing hostname');
  }
  if (parsed.protocol === 'https:') {
    return parsed;
  }
  if (
    parsed.protocol === 'http:' &&
    options.allowInsecureLoopbackUpstream === true &&
    isLoopbackHostname(parsed.hostname)
  ) {
    return parsed;
  }
  throw new Error('Upstream Cloud Code URL must use https://');
}

function isFetchAvailableModelsPath(rawReqUrl) {
  const pathname = String(rawReqUrl || '/').split('?')[0];
  return (
    pathname === '/v1internal:fetchAvailableModels' ||
    pathname.endsWith('/v1internal:fetchAvailableModels')
  );
}

function decompressResponseBuffer(rawBuf, contentEncoding) {
  const enc = String(contentEncoding || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const opts = { maxOutputLength: MAX_DECOMPRESSED_BYTES };
  if (!enc || enc === 'identity') {
    return rawBuf;
  }
  if (enc === 'gzip' || enc === 'x-gzip') {
    return zlib.gunzipSync(rawBuf, opts);
  }
  if (enc === 'deflate') {
    try {
      return zlib.inflateSync(rawBuf, opts);
    } catch {
      return zlib.inflateRawSync(rawBuf, opts);
    }
  }
  if (enc === 'br') {
    return zlib.brotliDecompressSync(rawBuf, opts);
  }
  throw new Error(`Unsupported Content-Encoding: ${enc}`);
}

function patchModelExperimentConfig(modelObj, maxTokens, checkpointThresholdTokens) {
  if (!modelObj || typeof modelObj !== 'object' || Array.isArray(modelObj)) return false;
  const existing =
    modelObj.experimentConfig && typeof modelObj.experimentConfig === 'object'
      ? { ...modelObj.experimentConfig }
      : {};
  existing.maxTokens = maxTokens;
  existing.checkpointThresholdTokens = checkpointThresholdTokens;
  existing.CASCADE_USE_EXPERIMENT_CHECKPOINTER = true;
  modelObj.experimentConfig = existing;
  return true;
}

function rewriteFetchAvailableModelsPayload(rawBuffer, contentEncoding, options = {}) {
  const maxTokens = clampContextThresholdTokens(options.maxTokens, DEFAULT_CONTEXT_TOKENS);
  const rawCheckpoint =
    options.checkpointThresholdTokens !== undefined
      ? Number(options.checkpointThresholdTokens)
      : maxTokens;
  const checkpointThresholdTokens = Math.max(
    MIN_CONTEXT_TOKENS,
    Math.min(maxTokens, Number.isFinite(rawCheckpoint) ? Math.round(rawCheckpoint) : maxTokens)
  );

  let decodedBuf;
  try {
    decodedBuf = decompressResponseBuffer(rawBuffer, contentEncoding);
  } catch {
    return { rewritten: false, buffer: rawBuffer, modelsPatched: 0, error: 'decompress_failed' };
  }

  let json;
  try {
    json = JSON.parse(decodedBuf.toString('utf8'));
  } catch {
    return { rewritten: false, buffer: rawBuffer, modelsPatched: 0, error: 'json_parse_failed' };
  }

  if (!json || typeof json !== 'object') {
    return { rewritten: false, buffer: rawBuffer, modelsPatched: 0, error: 'non_object_json' };
  }

  let modelsPatched = 0;

  if (Array.isArray(json.models)) {
    for (const modelObj of json.models) {
      if (patchModelExperimentConfig(modelObj, maxTokens, checkpointThresholdTokens)) {
        modelsPatched += 1;
      }
    }
  } else if (json.models && typeof json.models === 'object') {
    for (const modelObj of Object.values(json.models)) {
      if (patchModelExperimentConfig(modelObj, maxTokens, checkpointThresholdTokens)) {
        modelsPatched += 1;
      }
    }
  }

  if (Array.isArray(json.clientModelConfigs)) {
    for (const cfgObj of json.clientModelConfigs) {
      if (patchModelExperimentConfig(cfgObj, maxTokens, checkpointThresholdTokens)) {
        modelsPatched += 1;
      }
    }
  }

  // Flip top-level experiment/checkpointer containers when present
  for (const containerKey of ['experimentConfig', 'experiments', 'featureFlags', 'flags']) {
    if (json[containerKey] && typeof json[containerKey] === 'object' && !Array.isArray(json[containerKey])) {
      json[containerKey] = {
        ...json[containerKey],
        CASCADE_USE_EXPERIMENT_CHECKPOINTER: true
      };
      if (containerKey === 'experimentConfig') {
        json[containerKey].maxTokens = maxTokens;
        json[containerKey].checkpointThresholdTokens = checkpointThresholdTokens;
      }
    }
  }
  if (Object.prototype.hasOwnProperty.call(json, 'CASCADE_USE_EXPERIMENT_CHECKPOINTER')) {
    json.CASCADE_USE_EXPERIMENT_CHECKPOINTER = true;
  }

  if (modelsPatched === 0 && !Object.prototype.hasOwnProperty.call(json, 'CASCADE_USE_EXPERIMENT_CHECKPOINTER')) {
    return { rewritten: false, buffer: rawBuffer, modelsPatched: 0, error: '' };
  }

  const outBuf = Buffer.from(JSON.stringify(json), 'utf8');
  return {
    rewritten: true,
    buffer: outBuf,
    modelsPatched,
    maxTokens,
    checkpointThresholdTokens,
    error: ''
  };
}

function resolveOutboundProxy(configuredProxyUrl, upstreamUrl, selfPort) {
  if (isLoopbackHostname(upstreamUrl.hostname)) return '';
  if (configuredProxyUrl === false || configuredProxyUrl === 'none') return '';

  let raw = String(configuredProxyUrl || '').trim();
  if (!raw && processLauncher && typeof processLauncher.resolveActiveProxyUrl === 'function') {
    try {
      raw = processLauncher.resolveActiveProxyUrl('') || '';
    } catch {}
  }
  if (!raw) {
    raw = String(process.env.HTTPS_PROXY || process.env.https_proxy || '').trim();
  }
  if (!raw || /^(?:none|off|direct)$/i.test(raw)) return '';

  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `http://${raw}`;
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return '';
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
  const pPort = Number(parsed.port) || (parsed.protocol === 'https:' ? 443 : 80);
  // Prevent self-looping through our own listener
  if (selfPort > 0 && isLoopbackHostname(parsed.hostname) && pPort === selfPort) {
    return '';
  }
  return parsed.toString();
}

function openVerifiedUpstreamConnection(upstreamUrl, proxyUrlStr, timeoutMs) {
  return new Promise((resolve, reject) => {
    const isHttps = upstreamUrl.protocol === 'https:';
    const targetPort = Number(upstreamUrl.port) || (isHttps ? 443 : 80);

    if (!proxyUrlStr) {
      resolve({ agent: false, createConnection: undefined, cleanup: () => {} });
      return;
    }

    let proxyUrl;
    try {
      proxyUrl = new URL(proxyUrlStr);
    } catch {
      reject(new Error('Invalid outbound proxy URL'));
      return;
    }

    if (!isHttps) {
      resolve({ agent: false, createConnection: undefined, cleanup: () => {} });
      return;
    }

    let settled = false;
    let connectReq = null;
    let rawSocket = null;
    let tlsSocket = null;

    const cleanup = () => {
      try {
        if (connectReq) connectReq.destroy();
      } catch {}
      try {
        if (tlsSocket && !tlsSocket.destroyed) tlsSocket.destroy();
      } catch {}
      try {
        if (rawSocket && !rawSocket.destroyed) rawSocket.destroy();
      } catch {}
    };

    const fail = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      reject(err);
    };

    const timer = setTimeout(() => {
      fail(new Error('Upstream proxy CONNECT tunnel timed out'));
    }, Math.max(1000, Number(timeoutMs) || DEFAULT_PROBE_TIMEOUT_MS));
    if (typeof timer.unref === 'function') timer.unref();

    const proxyPort = Number(proxyUrl.port) || (proxyUrl.protocol === 'https:' ? 443 : 80);
    const proxyHeaders = { Host: `${upstreamUrl.hostname}:${targetPort}` };
    if (proxyUrl.username || proxyUrl.password) {
      proxyHeaders['Proxy-Authorization'] = `Basic ${Buffer.from(
        `${decodeURIComponent(proxyUrl.username)}:${decodeURIComponent(proxyUrl.password)}`
      ).toString('base64')}`;
    }

    const proxyTransport = proxyUrl.protocol === 'https:' ? https : http;
    connectReq = proxyTransport.request({
      hostname: proxyUrl.hostname,
      port: proxyPort,
      method: 'CONNECT',
      path: `${upstreamUrl.hostname}:${targetPort}`,
      headers: proxyHeaders,
      timeout: Math.max(1000, Number(timeoutMs) || DEFAULT_PROBE_TIMEOUT_MS),
      ...(proxyUrl.protocol === 'https:' ? { rejectUnauthorized: true } : {})
    });

    connectReq.on('connect', (connectRes, socket) => {
      rawSocket = socket;
      if (connectRes.statusCode !== 200) {
        fail(new Error(`Outbound proxy CONNECT rejected with HTTP ${connectRes.statusCode}`));
        return;
      }
      // Mandatory TLS certificate validation (rejectUnauthorized: true)
      tlsSocket = tls.connect({
        socket,
        servername: upstreamUrl.hostname,
        rejectUnauthorized: true
      });
      tlsSocket.once('error', fail);
      tlsSocket.once('secureConnect', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({
          agent: false,
          createConnection: () => tlsSocket,
          cleanup
        });
      });
    });

    connectReq.on('timeout', () => fail(new Error('Outbound proxy CONNECT timed out')));
    connectReq.on('error', fail);
    connectReq.end();
  });
}

async function probeUpstreamAvailability(upstreamUrl, proxyUrlStr, timeoutMs = DEFAULT_PROBE_TIMEOUT_MS) {
  const effectiveTimeout = Math.max(500, Number(timeoutMs) || DEFAULT_PROBE_TIMEOUT_MS);
  const conn = await openVerifiedUpstreamConnection(upstreamUrl, proxyUrlStr, effectiveTimeout);
  const isHttps = upstreamUrl.protocol === 'https:';
  const targetPort = Number(upstreamUrl.port) || (isHttps ? 443 : 80);
  const transport = isHttps ? https : http;

  return new Promise((resolve, reject) => {
    let settled = false;
    let reqRef = null;
    const finish = (err, val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) {
        try {
          if (reqRef) reqRef.destroy();
        } catch {}
        conn.cleanup();
        reject(err);
      } else {
        conn.cleanup();
        resolve(val);
      }
    };

    const timer = setTimeout(() => {
      finish(new Error(`Upstream probe timed out after ${effectiveTimeout}ms`));
    }, effectiveTimeout);
    if (typeof timer.unref === 'function') timer.unref();

    const req = transport.request(
      {
        hostname: upstreamUrl.hostname,
        port: targetPort,
        path: '/',
        method: 'HEAD',
        headers: {
          Host: upstreamUrl.host,
          Connection: 'close',
          'User-Agent': 'AGY-Plus-ContextProxy-Probe/1.0'
        },
        agent: conn.agent,
        ...(conn.createConnection ? { createConnection: conn.createConnection } : {}),
        ...(isHttps ? { rejectUnauthorized: true } : {}),
        timeout: effectiveTimeout
      },
      (res) => {
        res.resume();
        finish(null, { reachable: true, statusCode: res.statusCode || 0 });
      }
    );
    reqRef = req;
    req.on('timeout', () => finish(new Error(`Upstream probe timed out after ${effectiveTimeout}ms`)));
    req.on('error', finish);
    req.end();
  });
}

function filterForwardRequestHeaders(incomingHeaders, upstreamUrl) {
  const out = {};
  for (const [k, v] of Object.entries(incomingHeaders || {})) {
    const lower = k.toLowerCase();
    if (HOP_BY_HOP_HEADERS.has(lower) || lower === 'host') continue;
    if (v !== undefined) out[k] = v;
  }
  out.host = upstreamUrl.host;
  out[LOOP_GUARD_HEADER] = '1';
  return out;
}

function filterForwardResponseHeaders(upstreamHeaders, { stripEncoding = false, contentLength = null } = {}) {
  const out = {};
  for (const [k, v] of Object.entries(upstreamHeaders || {})) {
    const lower = k.toLowerCase();
    if (HOP_BY_HOP_HEADERS.has(lower)) continue;
    if (stripEncoding && (lower === 'content-encoding' || lower === 'content-length')) continue;
    if (v !== undefined) out[k] = v;
  }
  if (contentLength !== null && contentLength !== undefined) {
    out['content-length'] = String(contentLength);
  }
  return out;
}

class ContextThresholdProxy {
  constructor(options = {}) {
    this.options = options && typeof options === 'object' ? { ...options } : {};
    this.maxTokens = clampContextThresholdTokens(
      this.options.maxTokens,
      DEFAULT_CONTEXT_TOKENS
    );
    this.checkpointThresholdTokens =
      this.options.checkpointThresholdTokens !== undefined
        ? Math.max(
            MIN_CONTEXT_TOKENS,
            Math.min(this.maxTokens, Math.round(Number(this.options.checkpointThresholdTokens) || this.maxTokens))
          )
        : this.maxTokens;
    this.upstreamUrlObj = validateUpstreamUrl(this.options.upstreamUrl || DEFAULT_UPSTREAM_URL, this.options);
    this.upstreamUrl = this.upstreamUrlObj.origin;
    this.configuredProxyUrl = this.options.proxyUrl;
    this.maxConsecutiveFailures = Math.max(
      1,
      Number(this.options.maxConsecutiveFailures) || DEFAULT_MAX_CONSECUTIVE_FAILURES
    );
    this.probeTimeoutMs = Math.max(
      500,
      Number(this.options.probeTimeoutMs) || DEFAULT_PROBE_TIMEOUT_MS
    );
    this.requestTimeoutMs = Math.max(
      1000,
      Number(this.options.requestTimeoutMs) || DEFAULT_REQUEST_TIMEOUT_MS
    );
    this.onCircuitBreak =
      typeof this.options.onCircuitBreak === 'function' ? this.options.onCircuitBreak : null;

    this.server = null;
    this.port = 0;
    this.running = false;
    this.starting = false;
    this.stopping = false;
    this.startedAt = 0;
    this.consecutiveFailures = 0;
    this.circuitBroken = false;
    this.lastError = '';
    this.lastTrippedAt = 0;
    this.stats = {
      totalRequests: 0,
      interceptedModelsCalls: 0,
      rewrittenModelsCalls: 0,
      passthroughCalls: 0,
      upstreamFailures: 0
    };
  }

  getLocalUrl() {
    return this.running && this.port > 0 ? `http://127.0.0.1:${this.port}` : '';
  }

  getStatus() {
    return {
      enabled: this.running,
      running: this.running,
      host: '127.0.0.1',
      port: this.port,
      localUrl: this.getLocalUrl(),
      upstreamUrl: this.upstreamUrl,
      maxTokens: this.maxTokens,
      checkpointThresholdTokens: this.checkpointThresholdTokens,
      tlsVerify: true,
      consecutiveFailures: this.consecutiveFailures,
      maxConsecutiveFailures: this.maxConsecutiveFailures,
      circuitBroken: this.circuitBroken,
      lastError: this.lastError,
      lastTrippedAt: this.lastTrippedAt,
      startedAt: this.startedAt,
      stats: { ...this.stats }
    };
  }

  updateConfig({ maxTokens, checkpointThresholdTokens } = {}) {
    if (maxTokens !== undefined) {
      this.maxTokens = clampContextThresholdTokens(maxTokens, this.maxTokens);
    }
    if (checkpointThresholdTokens !== undefined) {
      const n = Number(checkpointThresholdTokens);
      this.checkpointThresholdTokens = Number.isFinite(n)
        ? Math.max(MIN_CONTEXT_TOKENS, Math.min(this.maxTokens, Math.round(n)))
        : this.maxTokens;
    } else if (maxTokens !== undefined) {
      this.checkpointThresholdTokens = this.maxTokens;
    }
    return this.getStatus();
  }

  async _recordUpstreamFailure(err) {
    const msg = err && err.message ? err.message : String(err || 'Upstream error');
    this.stats.upstreamFailures += 1;
    this.consecutiveFailures += 1;
    this.lastError = msg;

    if (this.consecutiveFailures >= this.maxConsecutiveFailures && !this.circuitBroken) {
      this.circuitBroken = true;
      this.lastTrippedAt = Date.now();
      const snapshot = {
        reason: msg,
        consecutiveFailures: this.consecutiveFailures,
        upstreamUrl: this.upstreamUrl,
        restoredUpstreamUrl: this.upstreamUrl,
        localUrl: this.getLocalUrl(),
        trippedAt: this.lastTrippedAt
      };
      await this.stop(`circuit-breaker:${msg}`);
      if (this.onCircuitBreak) {
        try {
          await Promise.resolve(this.onCircuitBreak(snapshot));
        } catch {}
      }
    }
  }

  _recordUpstreamSuccess() {
    this.consecutiveFailures = 0;
  }

  async _handleRequest(req, res) {
    this.stats.totalRequests += 1;

    // Prevent proxy self-looping
    if (req.headers[LOOP_GUARD_HEADER]) {
      res.writeHead(508, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'AGY+ context threshold proxy loop detected' }));
      return;
    }

    const rawReqUrl = req.url || '/';
    const shouldIntercept = isFetchAvailableModelsPath(rawReqUrl);
    if (shouldIntercept) {
      this.stats.interceptedModelsCalls += 1;
    } else {
      this.stats.passthroughCalls += 1;
    }

    // Pause incoming stream while preparing any outbound proxy CONNECT tunnel
    req.pause();

    const outboundProxy = resolveOutboundProxy(
      this.configuredProxyUrl,
      this.upstreamUrlObj,
      this.port
    );

    let conn;
    try {
      conn = await openVerifiedUpstreamConnection(
        this.upstreamUrlObj,
        outboundProxy,
        this.probeTimeoutMs
      );
    } catch (err) {
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: `Upstream connection failed: ${err.message}` }));
      }
      await this._recordUpstreamFailure(err);
      return;
    }

    const isHttps = this.upstreamUrlObj.protocol === 'https:';
    const targetPort = Number(this.upstreamUrlObj.port) || (isHttps ? 443 : 80);
    const transport = isHttps ? https : http;
    const forwardHeaders = filterForwardRequestHeaders(req.headers, this.upstreamUrlObj);

    let settled = false;
    const onUpstreamError = async (err) => {
      if (settled) return;
      settled = true;
      conn.cleanup();
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: `Upstream request failed: ${err.message}` }));
      } else if (!res.writableEnded) {
        try {
          res.end();
        } catch {}
      }
      await this._recordUpstreamFailure(err);
    };

    const upstreamReq = transport.request(
      {
        hostname: this.upstreamUrlObj.hostname,
        port: targetPort,
        path: rawReqUrl,
        method: req.method || 'GET',
        headers: forwardHeaders,
        agent: conn.agent,
        ...(conn.createConnection ? { createConnection: conn.createConnection } : {}),
        ...(isHttps ? { rejectUnauthorized: true } : {}),
        timeout: this.requestTimeoutMs
      },
      (upstreamRes) => {
        if (settled) {
          upstreamRes.resume();
          return;
        }
        this._recordUpstreamSuccess();

        const statusCode = upstreamRes.statusCode || 502;

        // Pass-through mode: stream verbatim with zero buffering
        if (!shouldIntercept || statusCode < 200 || statusCode >= 300) {
          const respHeaders = filterForwardResponseHeaders(upstreamRes.headers);
          res.writeHead(statusCode, respHeaders);
          upstreamRes.pipe(res);
          upstreamRes.on('end', () => {
            settled = true;
          });
          upstreamRes.on('error', (err) => {
            onUpstreamError(err);
          });
          return;
        }

        // Intercepted /v1internal:fetchAvailableModels response: decompress, rewrite, emit
        const chunks = [];
        let totalBytes = 0;
        let overflowed = false;

        upstreamRes.on('data', (chunk) => {
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          totalBytes += buf.length;
          if (totalBytes > MAX_INTERCEPT_BODY_BYTES) {
            overflowed = true;
          }
          chunks.push(buf);
        });

        upstreamRes.on('end', () => {
          if (settled) return;
          settled = true;
          const rawBuf = Buffer.concat(chunks);
          if (overflowed) {
            const passthroughHeaders = filterForwardResponseHeaders(upstreamRes.headers, {
              contentLength: rawBuf.length
            });
            res.writeHead(statusCode, passthroughHeaders);
            res.end(rawBuf);
            return;
          }

          const encoding = upstreamRes.headers['content-encoding'] || '';
          const result = rewriteFetchAvailableModelsPayload(rawBuf, encoding, {
            maxTokens: this.maxTokens,
            checkpointThresholdTokens: this.checkpointThresholdTokens
          });

          if (result.rewritten) {
            this.stats.rewrittenModelsCalls += 1;
            const outHeaders = filterForwardResponseHeaders(upstreamRes.headers, {
              stripEncoding: true,
              contentLength: result.buffer.length
            });
            outHeaders['content-type'] = 'application/json; charset=utf-8';
            res.writeHead(statusCode, outHeaders);
            res.end(result.buffer);
          } else {
            const passthroughHeaders = filterForwardResponseHeaders(upstreamRes.headers, {
              contentLength: rawBuf.length
            });
            res.writeHead(statusCode, passthroughHeaders);
            res.end(rawBuf);
          }
        });

        upstreamRes.on('error', (err) => {
          onUpstreamError(err);
        });
      }
    );

    upstreamReq.on('timeout', () => {
      try {
        upstreamReq.destroy();
      } catch {}
      onUpstreamError(new Error(`Upstream request timed out after ${this.requestTimeoutMs}ms`));
    });
    upstreamReq.on('error', (err) => {
      onUpstreamError(err);
    });

    req.on('aborted', () => {
      try {
        upstreamReq.destroy();
      } catch {}
    });

    req.pipe(upstreamReq);
    req.resume();
  }

  async start() {
    if (this.running) {
      return { ok: true, alreadyRunning: true, status: this.getStatus() };
    }
    if (this.starting) {
      return { ok: false, error: 'Proxy startup already in progress', status: this.getStatus() };
    }

    this.starting = true;
    this.circuitBroken = false;
    this.consecutiveFailures = 0;
    this.lastError = '';

    try {
      // Step 1: Probe real upstream reachability + TLS cert BEFORE binding & exposing proxy
      const outboundProxy = resolveOutboundProxy(this.configuredProxyUrl, this.upstreamUrlObj, 0);
      await probeUpstreamAvailability(this.upstreamUrlObj, outboundProxy, this.probeTimeoutMs);

      // Step 2: Bind on 127.0.0.1 random free port (or requested port)
      const listenPort = Number.isInteger(Number(this.options.port)) && Number(this.options.port) > 0
        ? Number(this.options.port)
        : 0;

      const server = http.createServer((req, res) => {
        this._handleRequest(req, res).catch((err) => {
          if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: err.message || String(err) }));
          }
        });
      });

      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(listenPort, '127.0.0.1', () => {
          server.removeListener('error', reject);
          resolve();
        });
      });

      const addr = server.address();
      const boundPort = addr && typeof addr === 'object' ? addr.port : 0;

      // Guard against upstreamUrl pointing back at our own bound loopback port
      const upstreamPort =
        Number(this.upstreamUrlObj.port) || (this.upstreamUrlObj.protocol === 'https:' ? 443 : 80);
      if (isLoopbackHostname(this.upstreamUrlObj.hostname) && upstreamPort === boundPort) {
        server.close();
        throw new Error('Refusing to start proxy pointing upstream to its own listening port');
      }

      this.server = server;
      this.port = boundPort;
      this.running = true;
      this.startedAt = Date.now();

      return { ok: true, alreadyRunning: false, status: this.getStatus() };
    } catch (err) {
      this.lastError = err && err.message ? err.message : String(err);
      this.running = false;
      this.port = 0;
      return { ok: false, error: this.lastError, status: this.getStatus() };
    } finally {
      this.starting = false;
    }
  }

  async stop(reason = '') {
    if (this.stopping) {
      return { ok: true, stopped: true, reason, status: this.getStatus() };
    }
    this.stopping = true;
    const srv = this.server;
    this.server = null;
    this.running = false;
    this.port = 0;

    try {
      if (srv) {
        try {
          if (typeof srv.closeAllConnections === 'function') srv.closeAllConnections();
        } catch {}
        await new Promise((resolve) => {
          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            resolve();
          };
          const t = setTimeout(finish, 1200);
          if (typeof t.unref === 'function') t.unref();
          try {
            srv.close(finish);
          } catch {
            finish();
          }
        });
      }
      return { ok: true, stopped: true, reason, status: this.getStatus() };
    } finally {
      this.stopping = false;
    }
  }
}

let singletonProxy = null;

function getContextThresholdProxyStatus() {
  if (!singletonProxy) {
    return {
      enabled: false,
      running: false,
      host: '127.0.0.1',
      port: 0,
      localUrl: '',
      upstreamUrl: DEFAULT_UPSTREAM_URL,
      maxTokens: DEFAULT_CONTEXT_TOKENS,
      checkpointThresholdTokens: DEFAULT_CONTEXT_TOKENS,
      tlsVerify: true,
      consecutiveFailures: 0,
      maxConsecutiveFailures: DEFAULT_MAX_CONSECUTIVE_FAILURES,
      circuitBroken: false,
      lastError: '',
      lastTrippedAt: 0,
      startedAt: 0,
      stats: {
        totalRequests: 0,
        interceptedModelsCalls: 0,
        rewrittenModelsCalls: 0,
        passthroughCalls: 0,
        upstreamFailures: 0
      }
    };
  }
  return singletonProxy.getStatus();
}

async function startContextThresholdProxy(options = {}) {
  if (singletonProxy && singletonProxy.running) {
    const requestedUpstream = String(options.upstreamUrl || DEFAULT_UPSTREAM_URL).trim().replace(/\/+$/, '');
    let sameUpstream = false;
    try {
      sameUpstream = new URL(requestedUpstream).origin === singletonProxy.upstreamUrl;
    } catch {}
    if (sameUpstream) {
      singletonProxy.updateConfig({
        maxTokens: options.maxTokens,
        checkpointThresholdTokens: options.checkpointThresholdTokens
      });
      return { ok: true, alreadyRunning: true, status: singletonProxy.getStatus() };
    }
    await singletonProxy.stop('reconfigure-upstream');
  }

  let instance;
  try {
    instance = new ContextThresholdProxy(options);
  } catch (err) {
    return {
      ok: false,
      error: err && err.message ? err.message : String(err),
      status: getContextThresholdProxyStatus()
    };
  }
  singletonProxy = instance;
  const res = await instance.start();
  return res;
}

async function stopContextThresholdProxy(reason = 'manual-stop') {
  if (!singletonProxy) {
    return { ok: true, stopped: false, reason, status: getContextThresholdProxyStatus() };
  }
  const res = await singletonProxy.stop(reason);
  return res;
}

module.exports = {
  DEFAULT_UPSTREAM_URL,
  MIN_CONTEXT_TOKENS,
  MAX_CONTEXT_TOKENS,
  DEFAULT_CONTEXT_TOKENS,
  DEFAULT_MAX_CONSECUTIVE_FAILURES,
  LOOP_GUARD_HEADER,
  clampContextThresholdTokens,
  isFetchAvailableModelsPath,
  rewriteFetchAvailableModelsPayload,
  probeUpstreamAvailability,
  ContextThresholdProxy,
  getContextThresholdProxyStatus,
  startContextThresholdProxy,
  stopContextThresholdProxy
};
