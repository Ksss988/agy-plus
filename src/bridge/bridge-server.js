const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { readConfig, updateConfig } = require('../core/config-store');
const { executeCdpBatch, listInspectablePages } = require('../core/cdp-client');
const { MODULES_DIR, readModuleBundle, buildRuntimePayload } = require('../injector/runtime-payload');

const PAYLOAD_ENTRY = path.resolve(__dirname, '..', 'injector', 'runtime-payload.js');
const activeTargets = new Map();
let latestRevision = '';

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

function composeRuntimeScript(config, revision) {
  return buildRuntimePayload({
    fontSize: config.fontSize,
    minFontSize: config.minFontSize,
    maxFontSize: config.maxFontSize,
    defaultFontSize: config.defaultFontSize,
    codeFontSize: config.codeFontSize,
    minCodeFontSize: config.minCodeFontSize,
    maxCodeFontSize: config.maxCodeFontSize,
    defaultCodeFontSize: config.defaultCodeFontSize,
    language: config.language,
    labs: config.labs,
    bridgePort: config.bridgePort,
    cdpPort: config.cdpPort,
    updatedAt: config.updatedAt || 0,
    revision
  });
}

async function syncRendererTargets(forceUpdate = false) {
  const config = readConfig();
  const revision = computePayloadRevision();
  latestRevision = revision;

  let pages;
  try {
    pages = await listInspectablePages(config.cdpPort);
  } catch {
    return { connected: false, injectedCount: 0, revision };
  }

  let injectedCount = 0;
  for (const page of pages) {
    const prevRecord = activeTargets.get(page.id);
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
      const script = composeRuntimeScript(config, revision);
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

      activeTargets.set(page.id, { revision, scriptId });
      injectedCount++;
      console.log(
        `[agy-plus] Synced runtime [${revision}] -> ${page.title || page.id} (ui=${config.fontSize}px, code=${config.codeFontSize}px, lang=${config.language})`
      );
    } catch (err) {
      console.warn(`[agy-plus] Target sync skipped (${page.id}): ${err.message}`);
    }
  }

  return { connected: true, injectedCount, revision };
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
          revision: latestRevision || computePayloadRevision(),
          bundleHash: latestRevision || computePayloadRevision(),
          settings: readConfig()
        })
      );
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
    console.log(`[agy-plus] Local bridge listening on http://127.0.0.1:${port}`);
    console.log(`[agy-plus] Monitoring Antigravity CDP on 127.0.0.1:${config.cdpPort}`);
    attachHotReloadWatcher();
  });

  syncRendererTargets(true);
  setInterval(() => syncRendererTargets(false), 2000);
}

if (require.main === module) {
  startBridgeServer();
}

module.exports = {
  startBridgeServer,
  syncRendererTargets,
  composeRuntimeScript
};
