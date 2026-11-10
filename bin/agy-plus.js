#!/usr/bin/env node

const http = require('http');
const path = require('path');
const { spawn, execSync } = require('child_process');
const { readConfig, updateConfig } = require('../src/core/config-store');
const { fetchJson, discoverInspectablePages } = require('../src/core/cdp-client');
const { resolveAntigravityBinary, launchAntigravityClient } = require('../src/core/process-launcher');
const {
  BRIDGE_PROTOCOL_VERSION,
  startBridgeServer,
  syncRendererTargets
} = require('../src/bridge/bridge-server');

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function getBridgeHealth(port) {
  try {
    const res = await fetchJson(`http://127.0.0.1:${port}/api/health`, 800);
    return res && res.ok ? res : null;
  } catch {
    return null;
  }
}

function postBridgeEndpoint(port, route) {
  return new Promise((resolve) => {
    const req = http.request(
      `http://127.0.0.1:${port}${route}`,
      { method: 'POST', timeout: 1200 },
      (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode === 200));
      }
    );
    req.on('error', () => resolve(false));
    req.end();
  });
}

function killLegacyBridgeByPort(port) {
  if (process.platform !== 'win32') {
    try {
      const out = execSync(`lsof -ti tcp:${port}`, { encoding: 'utf8' });
      const pids = out
        .split(/\r?\n/)
        .map((s) => Number(s.trim()))
        .filter((pid) => pid && pid !== process.pid);
      for (const pid of pids) {
        try {
          process.kill(pid, 'SIGTERM');
        } catch {}
      }
    } catch {}
    return;
  }
  try {
    const out = execSync('netstat -ano', { encoding: 'utf8' });
    const token = `127.0.0.1:${port}`;
    const lines = out.split(/\r?\n/).filter((l) => l.includes(token) && l.includes('LISTENING'));
    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      const pid = Number(parts[parts.length - 1]);
      if (pid && pid !== process.pid) {
        try {
          execSync(`taskkill /F /PID ${pid}`, { stdio: 'ignore' });
        } catch {}
      }
    }
  } catch {}
}

function spawnBackgroundBridge() {
  const bridgeScript = path.resolve(__dirname, '..', 'src', 'bridge', 'bridge-server.js');
  const child = spawn(process.execPath, [bridgeScript], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true
  });
  child.unref();
}

async function ensureFreshBackgroundBridge(port) {
  const health = await getBridgeHealth(port);
  if (!health) {
    spawnBackgroundBridge();
    console.log(`[agy-plus] Started background bridge on 127.0.0.1:${port}`);
    return;
  }
  if ((health.protocolVersion || 1) < BRIDGE_PROTOCOL_VERSION) {
    console.log(`[agy-plus] Upgrading background bridge to protocol v${BRIDGE_PROTOCOL_VERSION}...`);
    const stopped = await postBridgeEndpoint(port, '/api/shutdown');
    if (!stopped) {
      killLegacyBridgeByPort(port);
    }
    await sleep(350);
    spawnBackgroundBridge();
    return;
  }
  console.log(`[agy-plus] Background bridge active on 127.0.0.1:${port} (pid=${health.pid || 'bg'})`);
}

async function waitForInjection(maxWaitMs = 15000) {
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    const status = await syncRendererTargets(true);
    if (status.connected && status.injectedCount > 0) {
      return status;
    }
    await sleep(400);
  }
  return syncRendererTargets(true);
}

async function runCli() {
  const args = process.argv.slice(2);
  const subcommand = args.find((a) => !a.startsWith('--')) || 'start';

  for (const arg of args) {
    if (arg.startsWith('--font-size=')) {
      const size = Number(arg.split('=')[1]);
      if (!Number.isNaN(size)) updateConfig({ fontSize: size });
    } else if (arg.startsWith('--code-font-size=')) {
      const size = Number(arg.split('=')[1]);
      if (!Number.isNaN(size)) updateConfig({ codeFontSize: size });
    } else if (arg.startsWith('--lang=')) {
      updateConfig({ language: arg.slice('--lang='.length).trim() });
    } else if (arg.startsWith('--proxy=')) {
      updateConfig({ proxyUrl: arg.slice('--proxy='.length).trim() });
    } else if (arg.startsWith('--exe=')) {
      updateConfig({ executablePath: arg.slice('--exe='.length).replace(/^"|"$/g, '') });
    }
  }

  const config = readConfig();

  if (subcommand === 'daemon') {
    startBridgeServer();
    return;
  }

  if (subcommand === 'reload') {
    const health = await getBridgeHealth(config.bridgePort);
    if (health && (health.protocolVersion || 1) < BRIDGE_PROTOCOL_VERSION) {
      await ensureFreshBackgroundBridge(config.bridgePort);
    }
    const result = await syncRendererTargets(true);
    if (!result.connected) {
      console.error(`[agy-plus] Could not find any active Antigravity CDP endpoint.`);
      process.exit(1);
    }
    console.log(
      `[agy-plus] Hot-reloaded ${result.injectedCount} target(s) on 127.0.0.1:${result.activePort} [revision=${result.revision}].`
    );
    return;
  }

  if (subcommand === 'status') {
    const health = await getBridgeHealth(config.bridgePort);
    const discovery = await discoverInspectablePages(config.cdpPort);
    console.log(
      JSON.stringify(
        {
          bridgeAlive: Boolean(health),
          bridgeProtocol: health ? health.protocolVersion || 1 : null,
          cdpAlive: discovery.connected,
          activeCdpPort: discovery.activePort,
          windowCount: discovery.pages.length,
          config
        },
        null,
        2
      )
    );
    return;
  }

  // Default: 'start'
  await ensureFreshBackgroundBridge(config.bridgePort);

  const discovery = await discoverInspectablePages(config.cdpPort);
  if (discovery.connected) {
    const status = await waitForInjection(3000);
    console.log(
      `[agy-plus] Attached & injected into running Antigravity (${status.injectedCount} window(s), cdp=127.0.0.1:${status.activePort}, rev=${status.revision}).`
    );
    return;
  }

  const binary = resolveAntigravityBinary(config.executablePath);
  if (!binary) {
    console.error('\n[agy-plus] Antigravity executable not found in standard locations.');
    console.error(`  Run with --exe="C:\\path\\to\\Antigravity.exe"\n`);
    process.exit(1);
  }

  if (!config.executablePath) {
    updateConfig({ executablePath: binary });
  }

  const { flags } = launchAntigravityClient(binary, config);
  console.log(`[agy-plus] Launching Antigravity: ${binary} ${flags.join(' ')}`);
  console.log('[agy-plus] Waiting for Antigravity window to initialize...');

  const status = await waitForInjection(15000);
  if (status.connected && status.injectedCount > 0) {
    console.log(
      `[agy-plus] AGY+ successfully injected (${status.injectedCount} window(s), cdp=127.0.0.1:${status.activePort}, rev=${status.revision}).`
    );
  } else {
    console.log('[agy-plus] Background bridge is running and will attach automatically once ready.');
  }
}

runCli().catch((err) => {
  console.error('[agy-plus] Error:', err);
  process.exit(1);
});
