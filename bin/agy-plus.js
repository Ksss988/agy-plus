#!/usr/bin/env node

var _nodeMajor = Number(String((process.versions && process.versions.node) || '0').split('.')[0]);
if (isNaN(_nodeMajor) || _nodeMajor < 18) {
  console.error(
    '[agy-plus] Error: Node.js >= 18.0.0 is required (detected ' +
      String(process.version || 'unknown') +
      '). Please upgrade Node.js from https://nodejs.org/'
  );
  process.exit(1);
}

const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn, execSync, execFileSync } = require('child_process');
const pkg = require('../package.json');
const {
  PROJECT_ROOT,
  CONFIG_DIR,
  readConfig,
  updateConfig,
  readBridgeToken,
  maskSensitiveConfig
} = require('../src/core/config-store');
const { getAutoStartStatus, setAutoStart } = require('../src/core/autostart');
const { fetchJson, executeCdpBatch, discoverInspectablePages } = require('../src/core/cdp-client');
const processLauncher = require('../src/core/process-launcher');
const { resolveAntigravityBinary, launchAntigravityClient } = processLauncher;
const { checkForUpdates, applyUpdate } = require('../src/core/updater');
const {
  BRIDGE_PROTOCOL_VERSION,
  BRIDGE_LOG_PATH,
  redactBridgeLogText,
  readBridgeLogTail,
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
    const token = readBridgeToken();
    const headers = token ? { 'X-AGYPlus-Token': token } : {};
    const req = http.request(
      `http://127.0.0.1:${port}${route}`,
      { method: 'POST', headers, timeout: 1500 },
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
  if (process.platform === 'win32') {
    const sysRoot = process.env.SystemRoot || 'C:\\Windows';
    const conhost = path.join(sysRoot, 'System32', 'conhost.exe');
    const hasConhost = fs.existsSync(conhost);
    // Break out of Antigravity's Windows Job Object (KILL_ON_JOB_CLOSE) via WMI Win32_Process.Create
    // so closing or restarting Antigravity never terminates the resident AGY+ bridge daemon.
    try {
      const psCmd = hasConhost
        ? '$cmd = """$env:AGYPLUS_CONHOST"" --headless ""$env:AGYPLUS_NODE"" ""$env:AGYPLUS_BRIDGE"""; Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $cmd } | Out-Null'
        : '$cmd = """$env:AGYPLUS_NODE"" ""$env:AGYPLUS_BRIDGE"""; Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $cmd } | Out-Null';
      execFileSync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', psCmd],
        {
          env: {
            ...process.env,
            AGYPLUS_CONHOST: conhost,
            AGYPLUS_NODE: process.execPath,
            AGYPLUS_BRIDGE: bridgeScript
          },
          windowsHide: true,
          timeout: 6000,
          stdio: 'ignore'
        }
      );
      return;
    } catch {
      // Fallback to direct detached spawn if WMI is unavailable
    }
    if (hasConhost) {
      const child = spawn(conhost, ['--headless', process.execPath, bridgeScript], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true
      });
      child.unref();
      return;
    }
  }
  const child = spawn(process.execPath, [bridgeScript], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true
  });
  child.unref();
}

async function waitForBridgeReady(port, minVersion = 1, maxWaitMs = 4000) {
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    const h = await getBridgeHealth(port);
    if (h && (h.protocolVersion || 1) >= minVersion) {
      return h;
    }
    await sleep(180);
  }
  return getBridgeHealth(port);
}

async function ensureFreshBackgroundBridge(port) {
  const health = await getBridgeHealth(port);
  if (!health) {
    spawnBackgroundBridge();
    await waitForBridgeReady(port, BRIDGE_PROTOCOL_VERSION, 4500);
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
    await waitForBridgeReady(port, BRIDGE_PROTOCOL_VERSION, 4500);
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

function printHelp() {
  console.log(`
AGY+ (agy-plus) v${pkg.version} — Non-invasive CDP companion for Antigravity

Usage:
  agy-plus [command] [options]

Commands:
  start                 Start background bridge and attach/launch Antigravity (default)
  stop                  Stop the running background bridge daemon
  reload                Hot-reload injector modules into active Antigravity windows
  off / on              Pause or restore AGY+ UI (Native Comparison Mode)
  update [--check]      Check and install updates (npm Registry + GitHub Releases)
  recover               Clean up orphan Antigravity background/sidecar processes
  autostart [on|off]    Enable, disable, or inspect silent OS login auto-start
  status                Print masked JSON diagnostics for bridge, CDP, and auto-start
  doctor                Run environment, binary, bridge & CDP health check (safe for bug reports)
  daemon                Run bridge server in foreground
  spawn-daemon          Ensure background bridge daemon is running and up to date

Options:
  --lang=zh-CN|en-US    Set display language
  --font-size=<12..20>  Set UI & chat font size
  --code-font-size=<px> Set code & terminal font size
  --proxy=<url>         Set network proxy URL for launched client subprocess
  --repo=<owner/repo>   Configure or override GitHub repository for release updates
  --check               Check for available updates without installing (used with 'update')
  --exe=<path>          Explicit path to Antigravity executable
  --lan / --no-lan      Enable or disable authenticated LAN Web Gateway (port 47836)
  -v, --version         Print version
  -h, --help            Print this help message
`);
}

async function runCli() {
  const args = process.argv.slice(2);
  if (args.includes('--version') || args.includes('-v') || args[0] === 'version') {
    console.log(pkg.version);
    return;
  }
  if (args.includes('--help') || args.includes('-h') || args[0] === 'help') {
    printHelp();
    return;
  }

  const positional = args.filter((a) => !a.startsWith('-'));
  const subcommand = positional[0] || 'start';
  let repoOverride = '';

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
    } else if (arg.startsWith('--repo=')) {
      repoOverride = arg.slice('--repo='.length).trim();
      if (repoOverride) updateConfig({ githubRepo: repoOverride });
    } else if (arg.startsWith('--exe=')) {
      const exeArg = arg.slice('--exe='.length).replace(/^"|"$/g, '').trim();
      if (exeArg) {
        updateConfig({ executablePath: exeArg });
      }
    } else if (arg === '--lan') {
      updateConfig({ lanGatewayEnabled: true });
    } else if (arg === '--no-lan') {
      updateConfig({ lanGatewayEnabled: false });
    } else if (arg === '--autostart') {
      setAutoStart(true);
    }
  }

  const config = readConfig();

  if (subcommand === 'daemon') {
    startBridgeServer();
    return;
  }

  if (subcommand === 'spawn-daemon') {
    await ensureFreshBackgroundBridge(config.bridgePort);
    return;
  }

  if (subcommand === 'stop') {
    const health = await getBridgeHealth(config.bridgePort);
    if (!health) {
      console.log('[agy-plus] Background bridge is already stopped.');
      return;
    }
    const stopped = await postBridgeEndpoint(config.bridgePort, '/api/shutdown');
    if (!stopped) {
      killLegacyBridgeByPort(config.bridgePort);
    }
    console.log(`[agy-plus] Stopped background bridge on 127.0.0.1:${config.bridgePort}.`);
    return;
  }

  if (subcommand === 'autostart') {
    const mode = String(positional[1] || 'status').toLowerCase();
    if (mode === 'on' || mode === 'enable') {
      const st = setAutoStart(true);
      await ensureFreshBackgroundBridge(config.bridgePort);
      console.log(`[agy-plus] Auto-start enabled (${st.target}). Background companion will run silently on login.`);
      return;
    }
    if (mode === 'off' || mode === 'disable') {
      const st = setAutoStart(false);
      console.log(`[agy-plus] Auto-start disabled (${st.target}).`);
      return;
    }
    console.log(JSON.stringify(getAutoStartStatus(), null, 2));
    return;
  }

  if (subcommand === 'reload') {
    const health = await getBridgeHealth(config.bridgePort);
    if (health && (health.protocolVersion || 1) >= BRIDGE_PROTOCOL_VERSION) {
      const reloadedViaDaemon = await postBridgeEndpoint(config.bridgePort, '/api/reload');
      if (reloadedViaDaemon) {
        console.log(
          `[agy-plus] Hot-reloaded active target(s) via running bridge on 127.0.0.1:${config.bridgePort}.`
        );
        return;
      }
    }
    if (health && (health.protocolVersion || 1) < BRIDGE_PROTOCOL_VERSION) {
      await ensureFreshBackgroundBridge(config.bridgePort);
    }
    const result = await syncRendererTargets(true);
    if (!result.connected) {
      console.error('[agy-plus] Could not find any active Antigravity CDP endpoint.');
      process.exit(1);
    }
    console.log(
      `[agy-plus] Hot-reloaded ${result.injectedCount} target(s) on 127.0.0.1:${result.activePort} [revision=${result.revision}].`
    );
    return;
  }

  if (subcommand === 'off' || subcommand === 'on') {
    const isOff = subcommand === 'off';
    if (!isOff) {
      await syncRendererTargets(true);
    }
    const discovery = await discoverInspectablePages(config.cdpPort);
    if (!discovery.connected) {
      console.error('[agy-plus] Could not find any active Antigravity CDP endpoint.');
      process.exit(1);
    }
    for (const page of discovery.pages) {
      try {
        await executeCdpBatch(page.webSocketDebuggerUrl, [
          {
            method: 'Runtime.evaluate',
            params: {
              expression: `typeof window.__AGYPLUS_SET_NATIVE_PREVIEW__ === "function" && window.__AGYPLUS_SET_NATIVE_PREVIEW__(${isOff})`,
              returnByValue: true
            }
          }
        ]);
      } catch {}
    }
    console.log(
      isOff
        ? `[agy-plus] Paused AGY+ on ${discovery.pages.length} window(s) (Native Comparison Mode active). Run 'npm run on' or press Alt+N to restore.`
        : `[agy-plus] Restored all AGY+ features on ${discovery.pages.length} window(s).`
    );
    return;
  }

  if (subcommand === 'status') {
    const health = await getBridgeHealth(config.bridgePort);
    const discovery = await discoverInspectablePages(config.cdpPort);
    console.log(
      JSON.stringify(
        {
          version: pkg.version,
          bridgeAlive: Boolean(health),
          bridgeProtocol: health ? health.protocolVersion || 1 : null,
          cdpAlive: discovery.connected,
          activeCdpPort: discovery.activePort,
          windowCount: discovery.pages.length,
          autoStart: getAutoStartStatus(),
          config: maskSensitiveConfig(config)
        },
        null,
        2
      )
    );
    return;
  }

  if (subcommand === 'doctor') {
    const home = os.homedir();
    const redactPath = (p) => {
      if (!p) return null;
      const str = String(p);
      if (home && str.toLowerCase().startsWith(home.toLowerCase())) {
        return `~${str.slice(home.length)}`;
      }
      return str;
    };
    const health = await getBridgeHealth(config.bridgePort);
    const discovery = await discoverInspectablePages(config.cdpPort);
    const binary = resolveAntigravityBinary(config.executablePath);
    const autoStart = getAutoStartStatus();
    const isPortable = path.resolve(CONFIG_DIR).startsWith(path.resolve(PROJECT_ROOT));
    const logTail = readBridgeLogTail(15);

    const lines = [
      `AGY+ Doctor Report (v${pkg.version})`,
      `----------------------------------------`,
      `Platform       : ${process.platform} (${process.arch}) / ${os.release()}`,
      `Node.js        : ${process.version}`,
      `Storage Mode   : ${isPortable ? 'portable (./config)' : `user-os-dir (${redactPath(CONFIG_DIR)})`}`,
      `Client Binary  : ${binary ? `found (${redactPath(binary)})` : 'not found in default paths (pass --exe=<path>)'}`,
      `Local Bridge   : ${
        health
          ? `online (127.0.0.1:${config.bridgePort}, protocol v${health.protocolVersion || 1})`
          : `offline (127.0.0.1:${config.bridgePort})`
      }`,
      `CDP Endpoint   : ${
        discovery.connected
          ? `connected (127.0.0.1:${discovery.activePort}, ${discovery.pages.length} inspectable window(s))`
          : 'not connected (client not running or starting up)'
      }`,
      `Login AutoStart: ${autoStart.enabled ? 'enabled' : 'disabled'} (${redactPath(autoStart.target)})`,
      `LAN Gateway    : ${config.lanGatewayEnabled ? 'enabled (authenticated)' : 'disabled (default safe mode)'}`,
      `Bridge Log     : ${redactPath(logTail.path || BRIDGE_LOG_PATH)}${
        logTail.exists ? ` (${logTail.sizeBytes} bytes, ${logTail.lines.length} recent line(s))` : ' (not created yet)'
      }`
    ];
    if (logTail.exists && logTail.lines.length > 0) {
      lines.push('');
      lines.push('Recent Bridge Log (redacted tail):');
      for (const logLine of logTail.lines) {
        lines.push(`  ${redactBridgeLogText(logLine)}`);
      }
    }
    console.log(lines.join('\n'));
    return;
  }

  if (subcommand === 'update') {
    const checkOnly = args.includes('--check') || args.includes('-c');
    const info = await checkForUpdates({ force: true, repo: repoOverride });
    const channelLabel = info.channel ? ` [${info.channel}]` : '';
    console.log(
      `[agy-plus] Version: v${info.currentVersion} (${info.installMode})${channelLabel}${
        info.repo ? ` | Repo: ${info.repo}` : ''
      }`
    );
    if (!info.ok) {
      console.error(`[agy-plus] ${info.message}`);
      process.exit(1);
    }
    if (!info.configured || checkOnly || !info.hasUpdate) {
      console.log(`[agy-plus] ${info.message}`);
      if (info.hasUpdate && info.releaseUrl) {
        console.log(`[agy-plus] Release: ${info.releaseUrl}`);
      }
      return;
    }

    console.log(`[agy-plus] Downloading and applying update v${info.latestVersion}...`);
    const applied = await applyUpdate({ force: true, repo: repoOverride, allowCustomRepo: true });
    const manualCmd = applied.manualCommand || applied.command;
    if (!applied.ok) {
      console.error(`[agy-plus] ${applied.message || applied.error}`);
      if (manualCmd) {
        console.error(`  Run: ${manualCmd}`);
      }
      process.exit(1);
    }

    console.log(`[agy-plus] ${applied.message}`);
    if (manualCmd) {
      console.log(`[agy-plus] Command: ${manualCmd}`);
    }
    const health = await getBridgeHealth(config.bridgePort);
    if (health) {
      const stopped = await postBridgeEndpoint(config.bridgePort, '/api/shutdown');
      if (!stopped) {
        killLegacyBridgeByPort(config.bridgePort);
      }
      await sleep(350);
      spawnBackgroundBridge();
      await waitForBridgeReady(config.bridgePort, 1, 4500);
      await syncRendererTargets(true).catch(() => {});
      console.log('[agy-plus] Restarted background bridge and synced active windows.');
    }
    return;
  }

  if (subcommand === 'recover') {
    const binary = resolveAntigravityBinary(config.executablePath);
    if (typeof processLauncher.cleanupOrphanHostProcesses !== 'function') {
      console.error('[agy-plus] Host process recovery helper is not available.');
      process.exit(1);
    }
    const outcome = await Promise.resolve(
      processLauncher.cleanupOrphanHostProcesses(binary, {
        cdpPort: config.cdpPort,
        dryRun: args.includes('--dry-run')
      })
    );
    console.log(JSON.stringify({ ok: true, binary: binary || null, ...outcome }, null, 2));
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
    console.error('  Run with --exe="C:\\path\\to\\Antigravity.exe"\n');
    process.exit(3);
  }

  if (!config.executablePath || config.executablePath !== binary) {
    updateConfig({ executablePath: binary });
  }

  if (typeof processLauncher.cleanupOrphanHostProcesses === 'function') {
    try {
      const recovered = await Promise.resolve(processLauncher.cleanupOrphanHostProcesses(binary));
      if (recovered && recovered.terminatedCount > 0) {
        console.log(
          `[agy-plus] Cleaned up ${recovered.terminatedCount} orphan Antigravity background process(es) before launch.`
        );
      }
    } catch {}
  }

  const { flags, activeProxy } = launchAntigravityClient(binary, config);
  console.log(`[agy-plus] Launching Antigravity: ${binary} ${flags.join(' ')}`);
  if (activeProxy) {
    console.log(
      `[agy-plus] Injected child process network proxy: ${activeProxy} (protecting Go backend from cold start timeout)`
    );
  }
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
