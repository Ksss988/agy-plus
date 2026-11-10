const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const { readConfig, updateConfig } = require('../core/config-store');
const { executeCdpBatch, discoverInspectablePages } = require('../core/cdp-client');
const { MODULES_DIR, readModuleBundle, buildRuntimePayload } = require('../injector/runtime-payload');

const BRIDGE_PROTOCOL_VERSION = 4;
const PAYLOAD_ENTRY = path.resolve(__dirname, '..', 'injector', 'runtime-payload.js');
const activeTargets = new Map();
let latestRevision = '';
let lastConnectedPort = null;
let syncInFlight = null;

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

function composeRuntimeScript(config, revision, activePort) {
  return buildRuntimePayload({
    ...config,
    cdpPort: activePort || config.cdpPort,
    updatedAt: config.updatedAt || 0,
    revision
  });
}

async function syncRendererTargets(forceUpdate = false) {
  if (syncInFlight && !forceUpdate) return syncInFlight;
  const run = syncRendererTargetsImpl(forceUpdate);
  syncInFlight = run.finally(() => {
    if (syncInFlight === run) syncInFlight = null;
  });
  return syncInFlight;
}

async function syncRendererTargetsImpl(forceUpdate = false) {
  const config = readConfig();
  const revision = computePayloadRevision();
  latestRevision = revision;

  const discovery = await discoverInspectablePages(config.cdpPort);
  if (!discovery.connected) {
    lastConnectedPort = null;
    return { connected: false, activePort: null, injectedCount: 0, revision };
  }

  const { activePort, pages } = discovery;
  lastConnectedPort = activePort;

  let injectedCount = 0;
  for (const page of pages) {
    const targetKey = `${activePort}:${page.id}`;
    const prevRecord = activeTargets.get(targetKey);
    if (!forceUpdate && prevRecord && prevRecord.revision === revision) {
      try {
        const probe = await executeCdpBatch(page.webSocketDebuggerUrl, [
          {
            method: 'Runtime.evaluate',
            params: {
              expression: `Boolean(window.__AGYPLUS_REVISION__ === "${revision}" && document.getElementById("agyplus-theme-patch"))`,
              returnByValue: true
            }
          }
        ]);
        if (probe[1]?.result?.result?.value === true) {
          injectedCount++;
          continue;
        }
      } catch {
        // Re-inject when target inspection fails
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

      const responses = await executeCdpBatch(page.webSocketDebuggerUrl, commands);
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

function resolveChatCompletionsUrl(rawBaseUrl) {
  const trimmed = String(rawBaseUrl || 'https://api.openai.com/v1')
    .trim()
    .replace(/\/+$/, '');
  if (!trimmed) return 'https://api.openai.com/v1/chat/completions';
  if (/\/chat\/completions$/i.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const p = parsed.pathname.replace(/\/+$/, '');
    if (!p || p === '') {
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

function requestCustomPromptOptimization({ text, contextHint, baseUrl, apiKey, model }) {
  return new Promise((resolve, reject) => {
    const endpoint = resolveChatCompletionsUrl(baseUrl);
    let targetUrl;
    try {
      targetUrl = new URL(endpoint);
    } catch {
      reject(new Error(`Invalid API Base URL: ${baseUrl}`));
      return;
    }

    const userContent = contextHint
      ? `<CONVERSATION_CONTEXT>\n${String(contextHint).slice(0, 1200)}\n</CONVERSATION_CONTEXT>\n\n<DRAFT_TO_OPTIMIZE>\n${text}\n</DRAFT_TO_OPTIMIZE>`
      : `<DRAFT_TO_OPTIMIZE>\n${text}\n</DRAFT_TO_OPTIMIZE>`;

    const payload = JSON.stringify({
      model: model || 'gpt-4o-mini',
      temperature: 0.3,
      stream: false,
      messages: [
        { role: 'system', content: OPTIMIZER_SYSTEM_PROMPT },
        { role: 'user', content: userContent }
      ]
    });

    const isHttps = targetUrl.protocol === 'https:';
    const transport = isHttps ? https : http;
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload, 'utf8')
    };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }

    const req = transport.request(
      targetUrl,
      {
        method: 'POST',
        headers,
        timeout: 30000
      },
      (res) => {
        let rx = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          rx += chunk;
        });
        res.on('end', () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            let errMsg = `HTTP ${res.statusCode}`;
            try {
              const parsedErr = JSON.parse(rx);
              errMsg = parsedErr?.error?.message || parsedErr?.message || errMsg;
            } catch {
              if (rx) errMsg = `${errMsg}: ${rx.slice(0, 180)}`;
            }
            reject(new Error(errMsg));
            return;
          }
          try {
            const data = JSON.parse(rx);
            const rawContent =
              data?.choices?.[0]?.message?.content ?? data?.choices?.[0]?.text ?? '';
            const cleaned = cleanOptimizedPromptOutput(rawContent);
            if (!cleaned) {
              reject(new Error('Empty response from custom model endpoint'));
              return;
            }
            resolve(cleaned);
          } catch (err) {
            reject(new Error(`Invalid JSON response: ${err.message}`));
          }
        });
      }
    );

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Custom API request timed out (30s)'));
    });
    req.on('error', (err) => reject(err));
    req.write(payload);
    req.end();
  });
}

function startBridgeServer() {
  const config = readConfig();
  const port = config.bridgePort || 47835;

  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.url === '/api/health' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          ok: true,
          service: 'agy-plus',
          protocolVersion: BRIDGE_PROTOCOL_VERSION,
          pid: process.pid,
          activeCdpPort: lastConnectedPort,
          revision: latestRevision || computePayloadRevision(),
          bundleHash: latestRevision || computePayloadRevision(),
          settings: readConfig()
        })
      );
      return;
    }

    if (req.url === '/api/shutdown' && req.method === 'POST') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      setTimeout(() => process.exit(0), 50);
      return;
    }

    if (req.url === '/api/reload' && req.method === 'POST') {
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

    if (req.url === '/api/settings' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(readConfig()));
      return;
    }

    if (req.url === '/api/settings' && req.method === 'POST') {
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        try {
          const patch = JSON.parse(body || '{}');
          const updated = updateConfig(patch);
          latestRevision = computePayloadRevision();
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, revision: latestRevision, settings: updated }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        }
      });
      return;
    }

    if (req.url === '/api/optimize-prompt' && req.method === 'POST') {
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
          const baseUrl = String(input.baseUrl ?? latestCfg.promptOptimizerBaseUrl ?? '').trim();
          const apiKey = String(input.apiKey ?? latestCfg.promptOptimizerApiKey ?? '').trim();
          const model = String(input.model ?? latestCfg.promptOptimizerModel ?? '').trim();
          const optimized = await requestCustomPromptOptimization({
            text: draft,
            contextHint: input.contextHint || '',
            baseUrl,
            apiKey,
            model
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

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not Found' }));
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`[agy-plus] Bridge already active on 127.0.0.1:${port}, triggering hot-reload...`);
      const req = http.request(
        `http://127.0.0.1:${port}/api/reload`,
        { method: 'POST', timeout: 2000 },
        () => process.exit(0)
      );
      req.on('error', () => process.exit(0));
      req.end();
      return;
    }
    console.error('[agy-plus] Bridge server error:', err);
  });

  server.listen(port, '127.0.0.1', () => {
    console.log(`[agy-plus] Local bridge v${BRIDGE_PROTOCOL_VERSION} listening on http://127.0.0.1:${port}`);
    console.log(`[agy-plus] Auto-discovering Antigravity CDP via DevToolsActivePort / fallback ${config.cdpPort}`);
    attachHotReloadWatcher();
  });

  syncRendererTargets(true);
  setInterval(() => syncRendererTargets(false), 2000);
}

if (require.main === module) {
  startBridgeServer();
}

module.exports = {
  BRIDGE_PROTOCOL_VERSION,
  startBridgeServer,
  syncRendererTargets,
  composeRuntimeScript
};
