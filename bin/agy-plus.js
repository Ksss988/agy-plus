#!/usr/bin/env node

const path = require('path');
const { spawn } = require('child_process');
const { readConfig, updateConfig } = require('../src/core/config-store');
const { fetchJson } = require('../src/core/cdp-client');
const { resolveAntigravityBinary, launchAntigravityClient } = require('../src/core/process-launcher');
const { startBridgeServer, syncRendererTargets } = require('../src/bridge/bridge-server');

async function checkBridgeHealth(port) {
  try {
    const res = await fetchJson(`http://127.0.0.1:${port}/api/health`, 800);
    return Boolean(res && res.ok);
  } catch {
    return false;
  }
}

async function checkCdpEndpoint(cdpPort) {
  try {
    const pages = await fetchJson(`http://127.0.0.1:${cdpPort}/json`, 800);
    return Array.isArray(pages);
  } catch {
    return false;
  }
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
    const result = await syncRendererTargets(true);
    if (!result.connected) {
      console.error(`[agy-plus] Could not connect to CDP port ${config.cdpPort}.`);
      process.exit(1);
    }
    console.log(`[agy-plus] Hot-reloaded ${result.injectedCount} target(s) [revision=${result.revision}].`);
    return;
  }

  if (subcommand === 'status') {
    const bridgeAlive = await checkBridgeHealth(config.bridgePort);
    const cdpAlive = await checkCdpEndpoint(config.cdpPort);
    console.log(JSON.stringify({ bridgeAlive, cdpAlive, config }, null, 2));
    return;
  }

  // Default: 'start'
  const bridgeUp = await checkBridgeHealth(config.bridgePort);
  if (!bridgeUp) {
    spawnBackgroundBridge();
    console.log(`[agy-plus] Started background bridge on 127.0.0.1:${config.bridgePort}`);
  } else {
    console.log(`[agy-plus] Background bridge active on 127.0.0.1:${config.bridgePort}`);
  }

  const cdpReady = await checkCdpEndpoint(config.cdpPort);
  if (cdpReady) {
    const status = await syncRendererTargets(true);
    console.log(`[agy-plus] Attached to running Antigravity instance (${status.injectedCount} target(s), rev=${status.revision}).`);
    return;
  }

  const binary = resolveAntigravityBinary(config.executablePath);
  if (!binary) {
    console.log('\n[agy-plus] Antigravity executable not found in standard locations.');
    console.log(`  Run with --exe="C:\\path\\to\\Antigravity.exe" or launch Antigravity with --remote-debugging-port=${config.cdpPort}\n`);
    return;
  }

  if (!config.executablePath) {
    updateConfig({ executablePath: binary });
  }

  const { flags } = launchAntigravityClient(binary, config);
  console.log(`[agy-plus] Launching Antigravity: ${binary} ${flags.join(' ')}`);
}

runCli().catch((err) => {
  console.error('[agy-plus] Error:', err);
  process.exit(1);
});
