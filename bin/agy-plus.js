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
const {
  fetchJson,
  executeCdpBatch,
  discoverInspectablePages,
  inspectCdpPortTarget,
  findAvailableCdpPort
} = require('../src/core/cdp-client');
const { readRawVault, decryptTokenBundle } = require('../src/core/account-vault');
const {
  getNativeSidecarStatus,
  installNativeSidecar,
  uninstallNativeSidecar
} = require('../src/core/native-sidecar');
const processLauncher = require('../src/core/process-launcher');
const {
  resolveAntigravityBinary,
  launchAntigravityClient,
  inspectRunningHostFlags,
  detectRunningHostWithoutCdp,
  relaunchHostWithCdp
} = processLauncher;
const { checkForUpdates, applyUpdate } = require('../src/core/updater');
const {
  BRIDGE_PROTOCOL_VERSION,
  BRIDGE_LOG_PATH,
  redactBridgeLogText,
  readBridgeLogTail,
  startBridgeServer,
  syncRendererTargets,
  runConfigDoctorChecks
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

function readCliFlagValue(args, names) {
  const list = Array.isArray(names) ? names : [names];
  for (let i = 0; i < args.length; i++) {
    const arg = String(args[i] || '');
    for (const name of list) {
      const eqPrefix = `${name}=`;
      if (arg.startsWith(eqPrefix)) {
        return arg.slice(eqPrefix.length).replace(/^"|"$/g, '').trim();
      }
      if (arg === name && i + 1 < args.length && !String(args[i + 1]).startsWith('-')) {
        return String(args[i + 1] || '').replace(/^"|"$/g, '').trim();
      }
    }
  }
  return '';
}

function printHelp() {
  console.log(`
AGY+ (agy-plus) v${pkg.version} — Non-invasive CDP companion for Antigravity

Usage:
  agy-plus [command] [options]

Commands:
  start [--relaunch]    Start background bridge and attach/launch Antigravity (default)
  stop                  Stop the running background bridge daemon
  reload                Hot-reload injector modules into active Antigravity windows
  off / on              Pause or restore AGY+ UI (Native Comparison Mode)
  patch-shortcut        Patch Windows Antigravity shortcuts (.lnk) with --remote-debugging-port
  sidecar [install|uninstall|status]
                        Manage official native AGY+ Sidecar companion plugin
  launch-isolated       Launch an isolated CLI or Desktop session for a vaulted account
  update [--check]      Check and install updates (npm Registry + GitHub Releases)
  recover               Clean up orphan Antigravity background/sidecar processes
  autostart [on|off]    Enable, disable, or inspect silent OS login auto-start
  status                Print masked JSON diagnostics for bridge, CDP, and auto-start
  doctor [--json]       Run deterministic Config Doctor checks (safe for bug reports)
  daemon                Run bridge server in foreground
  spawn-daemon          Ensure background bridge daemon is running and up to date

Options:
  --relaunch            Gracefully restart running flagless Antigravity with CDP (with 'start')
  --patch-shortcut      Also patch Windows Antigravity shortcuts during 'start --relaunch'
  --enable-auto-heal    Enable automatic shortcut self-heal after client updates
  --no-auto-heal        Patch shortcuts without enabling automatic post-update self-heal
  --revert              Remove --remote-debugging-port from shortcuts (with 'patch-shortcut')
  --dry-run             Preview changes without modifying shortcuts or spawning processes
  --port=<port>         Override CDP port for 'patch-shortcut' or 'launch-isolated'
  --account=<email|id>  Vaulted account email or ID (with 'launch-isolated')
  --mode=cli|desktop    Isolated launch mode (default: cli, with 'launch-isolated')
  --workspace=<path>    Workspace directory path (with 'launch-isolated')
  --json                Emit redacted structured JSON (with 'doctor' or 'sidecar')
  --lang=zh-CN|en-US    Set display language
  --font-size=<12..20>  Set UI & chat font size
  --code-font-size=<px> Set code & terminal font size
  --proxy=<url|auto>    Set local proxy URL (or 'auto' to follow system proxy)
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

  if (subcommand === 'sidecar') {
    const action = String(positional[1] || 'status').toLowerCase();
    const asJson = args.includes('--json');
    if (action === 'install' || action === 'update' || action === 'enable') {
      const res = installNativeSidecar({
        bridgePort: Number(config.bridgePort) || 47835,
        nodeExecPath: process.execPath
      });
      if (asJson) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(
          `[agy-plus] Installed native sidecar companion (${res.pluginId} v${res.version}) to ${res.pluginDir}`
        );
        if (res.status && Array.isArray(res.status.entrypoints) && res.status.entrypoints.length > 0) {
          console.log(`[agy-plus] Entrypoints: ${res.status.entrypoints.join(', ')}`);
        }
        console.log(
          '[agy-plus] Restart Antigravity or reload plugins to activate the native AGY+ sidecar panel.'
        );
      }
      return;
    }
    if (action === 'uninstall' || action === 'remove' || action === 'disable') {
      const res = uninstallNativeSidecar();
      if (asJson) {
        console.log(JSON.stringify(res, null, 2));
      } else if (!res.ok) {
        console.error(`[agy-plus] Failed to uninstall native sidecar: ${res.error || 'unknown error'}`);
      } else if (res.removed) {
        console.log(`[agy-plus] Uninstalled native sidecar companion from ${res.pluginDir}.`);
      } else {
        console.log('[agy-plus] Native sidecar companion is not installed.');
      }
      if (!res.ok) {
        process.exit(1);
      }
      return;
    }
    if (action === 'status') {
      const st = getNativeSidecarStatus();
      console.log(JSON.stringify(st, null, 2));
      return;
    }
    console.error(`[agy-plus] Unknown sidecar action "${action}". Usage: agy-plus sidecar [install|uninstall|status]`);
    process.exit(1);
  }

  if (subcommand === 'launch-isolated') {
    const accountSelector =
      readCliFlagValue(args, ['--account', '--id']) ||
      (positional[1] && !positional[1].startsWith('-') ? String(positional[1]).trim() : '');
    const rawMode = readCliFlagValue(args, ['--mode']) || 'cli';
    const mode = rawMode.toLowerCase() === 'desktop' ? 'desktop' : 'cli';
    const workspacePath = readCliFlagValue(args, ['--workspace', '--cwd']);
    const rawPort = readCliFlagValue(args, ['--port', '--cdp-port']);
    const cdpPort = rawPort ? Number(rawPort) : 0;
    const dryRun = args.includes('--dry-run');
    const asJson = args.includes('--json');

    if (rawMode && rawMode.toLowerCase() !== 'cli' && rawMode.toLowerCase() !== 'desktop') {
      console.error(`[agy-plus] Invalid --mode "${rawMode}". Expected "cli" or "desktop".`);
      process.exit(1);
    }
    if (rawPort && (!Number.isInteger(cdpPort) || cdpPort < 1 || cdpPort > 65535)) {
      console.error(`[agy-plus] Invalid --port value: ${rawPort}`);
      process.exit(1);
    }
    if (!accountSelector) {
      console.error(
        '[agy-plus] Missing --account=<email|id>. Usage: agy-plus launch-isolated --account=<email|id> [--mode=cli|desktop] [--workspace=<path>]'
      );
      process.exit(1);
    }

    const vault = readRawVault();
    const accounts = Array.isArray(vault && vault.accounts) ? vault.accounts : [];
    const selectorLower = accountSelector.toLowerCase();
    const matched = accounts.find(
      (a) =>
        a &&
        (String(a.id || '') === accountSelector ||
          String(a.email || '').toLowerCase() === selectorLower ||
          String(a.label || '').toLowerCase() === selectorLower)
    );
    if (!matched) {
      console.error(`[agy-plus] Account "${accountSelector}" was not found in the local vault.`);
      if (accounts.length > 0) {
        const available = accounts
          .map((a) => `${a.email || a.name || 'unknown'} (id=${a.id})`)
          .join(', ');
        console.error(`[agy-plus] Available accounts: ${available}`);
      }
      process.exit(1);
    }

    const bundle = decryptTokenBundle(matched.encryptedTokens);
    if (!bundle || (!bundle.refreshToken && !bundle.accessToken)) {
      console.error(
        `[agy-plus] Vaulted account "${matched.email || matched.id}" does not have usable OAuth credentials.`
      );
      process.exit(1);
    }

    const outcome = processLauncher.launchIsolatedAccountSession({
      account: {
        id: matched.id,
        email: matched.email || '',
        projectId: matched.projectId || '',
        authMethod: bundle.authMethod || 'consumer',
        accessToken: bundle.accessToken || '',
        refreshToken: bundle.refreshToken || '',
        idToken: bundle.idToken || '',
        expiryMs: bundle.expiryMs || 0,
        expiresIn: bundle.expiresIn || 0
      },
      workspacePath,
      mode,
      proxyUrl: config.proxyUrl || '',
      executablePath: config.executablePath || '',
      cdpPort,
      strictWorkspace: Boolean(workspacePath),
      dryRun
    });

    const safeOut = {
      ok: Boolean(outcome && outcome.ok),
      mode: (outcome && outcome.mode) || mode,
      accountId: matched.id,
      email: matched.email || '',
      profileHash: (outcome && outcome.profileHash) || '',
      cwd: (outcome && outcome.cwd) || '',
      workspaceSource: (outcome && outcome.workspaceSource) || '',
      ...(outcome && outcome.dryRun ? { dryRun: true } : {}),
      ...(outcome && outcome.terminal ? { terminal: outcome.terminal } : {}),
      ...(outcome && outcome.code ? { code: outcome.code } : {}),
      ...(outcome && outcome.error ? { error: redactBridgeLogText(outcome.error) } : {})
    };

    if (!safeOut.ok) {
      if (asJson) {
        console.log(JSON.stringify(safeOut, null, 2));
      } else {
        console.error(`[agy-plus] Isolated launch failed: ${safeOut.error || 'unknown error'}`);
      }
      process.exit(1);
    }

    if (asJson) {
      console.log(JSON.stringify(safeOut, null, 2));
    } else {
      const prefix = dryRun ? '[agy-plus] [dry-run]' : '[agy-plus]';
      console.log(
        `${prefix} Launched isolated ${safeOut.mode} session for ${safeOut.email || safeOut.accountId} (profile=${safeOut.profileHash}, cwd=${safeOut.cwd || 'default'}).`
      );
    }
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
    const asJson = args.includes('--json');
    const health = await getBridgeHealth(config.bridgePort);
    const discovery = await discoverInspectablePages(config.cdpPort);
    const binary = resolveAntigravityBinary(config.executablePath);
    const autoStart = getAutoStartStatus();
    const isPortable = path.resolve(CONFIG_DIR).startsWith(path.resolve(PROJECT_ROOT));
    const logTail = readBridgeLogTail(15);
    const proxyHealth =
      typeof processLauncher.inspectProxyRuntimeHealth === 'function'
        ? await processLauncher
            .inspectProxyRuntimeHealth(config, { probeCommon: false, bypassCache: true })
            .catch(() => null)
        : null;
    const doctor = await runConfigDoctorChecks(config, { discovery, proxyHealth });
    let shortcutStatusLine = 'n/a (non-Windows)';
    if (process.platform === 'win32') {
      try {
        const { findAntigravityShortcuts } = require('../src/core/shortcut-patcher');
        const scan = findAntigravityShortcuts();
        const list = Array.isArray(scan && scan.shortcuts) ? scan.shortcuts : [];
        const patchedCount = list.filter(
          (sc) => sc && sc.hasDebugPort && Number(sc.debugPort) === (Number(config.cdpPort) || 9229)
        ).length;
        const autoHealTag = config.autoHealShortcuts ? 'auto-heal: on' : 'auto-heal: off';
        shortcutStatusLine =
          list.length === 0
            ? `none found (${autoHealTag})`
            : patchedCount === list.length
              ? `protected ${patchedCount}/${list.length} (${autoHealTag})`
              : `unpatched ${list.length - patchedCount}/${list.length} (${autoHealTag}; run agy-plus patch-shortcut)`;
      } catch {
        shortcutStatusLine = 'unavailable';
      }
    }
    let proxyStatusLine = 'direct (no proxy detected)';
    if (proxyHealth) {
      if (proxyHealth.activeProxyUrl) {
        const reachTag =
          proxyHealth.reachable === true
            ? `reachable ${proxyHealth.latencyMs}ms`
            : proxyHealth.reachable === false
              ? 'UNREACHABLE'
              : 'unknown';
        proxyStatusLine = `${proxyHealth.activeProxyUrl} (source=${proxyHealth.activeProxySource}, ${reachTag})`;
      } else if (proxyHealth.pacUrl) {
        proxyStatusLine = `PAC detected (${proxyHealth.pacUrl}); configure a fixed local HTTP proxy or system proxy for Go backend without TUN`;
      }
    }
    let cdpEndpointStatus;
    if (discovery.connected) {
      const driftTag = discovery.drifted ? ', drifted' : '';
      const foreignTag = discovery.foreignBrowserWarning ? ` — WARNING: ${discovery.foreignBrowserWarning}` : '';
      cdpEndpointStatus = `connected (127.0.0.1:${discovery.activePort}${driftTag}, ${discovery.pages.length} inspectable window(s))${foreignTag}`;
    } else if (doctor.targetInspection && doctor.targetInspection.isForeignBrowser) {
      cdpEndpointStatus = `PORT OCCUPIED BY FOREIGN BROWSER (${doctor.targetInspection.browser || 'External Browser'} on 127.0.0.1:${config.cdpPort}; run agy-plus start to drift or close external browser debug port)`;
    } else {
      const hostFlags =
        typeof inspectRunningHostFlags === 'function'
          ? inspectRunningHostFlags(binary, config.cdpPort)
          : (() => {
              const fallback =
                typeof detectRunningHostWithoutCdp === 'function'
                  ? detectRunningHostWithoutCdp(binary, config.cdpPort)
                  : { runningWithoutCdp: false, pids: [], commandLines: [] };
              return {
                runningPids: fallback.pids || [],
                cdpPids: [],
                flaglessPids: fallback.pids || [],
                runningWithoutCdp: Boolean(fallback.runningWithoutCdp),
                runningWithCdp: false
              };
            })();
      if (hostFlags.runningWithoutCdp) {
        cdpEndpointStatus =
          'not connected (client running without --remote-debugging-port; run agy-plus start --relaunch or agy-plus patch-shortcut)';
      } else if (hostFlags.runningWithCdp || (hostFlags.runningPids && hostFlags.runningPids.length > 0)) {
        cdpEndpointStatus =
          'not connected (client running with --remote-debugging-port but CDP port is unreachable — common after update; run agy-plus start --relaunch)';
      } else {
        cdpEndpointStatus = 'not connected (client not running or starting up)';
      }
    }

    if (asJson) {
      console.log(
        JSON.stringify(
          {
            ok: true,
            version: pkg.version,
            platform: process.platform,
            arch: process.arch,
            osRelease: os.release(),
            nodeVersion: process.version,
            sqliteSupported: doctor.sqliteSupported,
            bridgeOnline: Boolean(health),
            bridgeProtocol: health ? health.protocolVersion || 1 : null,
            cdp: {
              configuredPort: config.cdpPort,
              connected: discovery.connected,
              activePort: discovery.activePort,
              drifted: Boolean(discovery.drifted),
              windowCount: discovery.pages.length,
              foreignBrowserWarning: String(
                discovery.foreignBrowserWarning || doctor.targetInspection?.warning || ''
              ),
              targetInspection: doctor.targetInspection
            },
            hooks: doctor.hooksStatus,
            sidecar: doctor.sidecarStatus,
            checks: doctor.checks,
            doctorSummary: doctor.doctorSummary,
            settings: maskSensitiveConfig(config)
          },
          null,
          2
        )
      );
      return;
    }

    const hooksSummaryLine = doctor.hooksStatus?.corrupt
      ? `corrupt (${doctor.hooksStatus.error || 'malformed JSON'})`
      : `rehydrate=${doctor.hooksStatus?.postCompactRehydrateEnabled ? 'on' : 'off'}, safety=${doctor.hooksStatus?.preToolSafetyHookEnabled ? `on(${doctor.hooksStatus.preToolSafetyHookMode || 'smart'})` : 'off'}, userHooks=${Number(doctor.hooksStatus?.userHookCount) || 0}`;
    const sidecarSummaryLine = doctor.sidecarStatus?.installed
      ? `installed (v${doctor.sidecarStatus.installedVersion || '?'}, match=${doctor.sidecarStatus.matchesCurrentVersion ? 'yes' : 'outdated'})`
      : 'not installed (run agy-plus sidecar install)';
    const sqliteSummaryLine = doctor.sqliteSupported
      ? `available (native node:sqlite via ${process.version})`
      : `fallback mode (transcript tail; Node 22.5+ recommended, detected ${process.version})`;

    const lines = [
      `AGY+ Doctor Report (v${pkg.version})`,
      `----------------------------------------`,
      `Platform       : ${process.platform} (${process.arch}) / ${os.release()}`,
      `Node.js        : ${process.version}`,
      `SQLite Engine  : ${sqliteSummaryLine}`,
      `Storage Mode   : ${isPortable ? 'portable (./config)' : `user-os-dir (${redactPath(CONFIG_DIR)})`}`,
      `Client Binary  : ${binary ? `found (${redactPath(binary)})` : 'not found in default paths (pass --exe=<path>)'}`,
      `Local Bridge   : ${
        health
          ? `online (127.0.0.1:${config.bridgePort}, protocol v${health.protocolVersion || 1})`
          : `offline (127.0.0.1:${config.bridgePort})`
      }`,
      `CDP Endpoint   : ${cdpEndpointStatus}`,
      `Host Shortcuts : ${shortcutStatusLine}`,
      `Network Proxy  : ${proxyStatusLine}`,
      `Official Hooks : ${hooksSummaryLine}`,
      `Native Sidecar : ${sidecarSummaryLine}`,
      `Login AutoStart: ${autoStart.enabled ? 'enabled' : 'disabled'} (${redactPath(autoStart.target)})`,
      `LAN Gateway    : ${config.lanGatewayEnabled ? 'enabled (authenticated)' : 'disabled (default safe mode)'}`,
      `Bridge Log     : ${redactPath(logTail.path || BRIDGE_LOG_PATH)}${
        logTail.exists ? ` (${logTail.sizeBytes} bytes, ${logTail.lines.length} recent line(s))` : ' (not created yet)'
      }`,
      '',
      `Config Doctor Checks (${doctor.doctorSummary.ok} ok, ${doctor.doctorSummary.warn} warn, ${doctor.doctorSummary.error} error, ${doctor.doctorSummary.info} info):`
    ];
    for (const check of doctor.checks) {
      const tag = String(check.status || 'info').toUpperCase().padEnd(5, ' ');
      lines.push(`  [${tag}] ${check.name}: ${check.summary}`);
      if (check.suggestion) {
        lines.push(`          -> ${check.suggestion}`);
      }
    }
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

  if (subcommand === 'patch-shortcut') {
    const {
      findAntigravityShortcuts,
      patchAntigravityShortcuts,
      revertAntigravityShortcuts
    } = require('../src/core/shortcut-patcher');
    const isRevert = args.includes('--revert');
    const dryRun = args.includes('--dry-run');
    const isList =
      args.includes('--list') ||
      String(positional[1] || '').toLowerCase() === 'list' ||
      String(positional[1] || '').toLowerCase() === 'status';

    let port = Number(config.cdpPort) || 9229;
    const portArg = args.find((a) => a.startsWith('--port='));
    if (portArg) {
      const parsedPort = Number(portArg.slice('--port='.length).trim());
      if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
        console.error(`[agy-plus] Invalid --port value: ${portArg.slice('--port='.length)}`);
        process.exit(1);
      }
      port = parsedPort;
    }

    if (isList) {
      const scan = findAntigravityShortcuts();
      if (!scan.supported) {
        console.error(
          `[agy-plus] Shortcut scanning is only supported on Windows (current platform: ${scan.platform}).`
        );
        process.exit(1);
      }
      if (!scan.shortcuts || scan.shortcuts.length === 0) {
        console.log('[agy-plus] No Antigravity shortcuts (.lnk) found.');
        return;
      }
      console.log(`[agy-plus] Found ${scan.shortcuts.length} Antigravity shortcut(s):`);
      for (const sc of scan.shortcuts) {
        const statusTag = sc.hasDebugPort
          ? `cdp=${sc.debugPort || 'enabled'}`
          : 'no --remote-debugging-port';
        console.log(`  - ${sc.path} [${statusTag}]`);
        if (sc.arguments) {
          console.log(`      args: ${sc.arguments}`);
        }
      }
      return;
    }

    const prefix = dryRun ? '[agy-plus] [dry-run]' : '[agy-plus]';
    if (isRevert) {
      const res = revertAntigravityShortcuts({ dryRun });
      if (!res.supported) {
        console.error(
          `[agy-plus] Shortcut patching is only supported on Windows (current platform: ${res.platform}).`
        );
        process.exit(1);
      }
      const reverted = Array.isArray(res.reverted) ? res.reverted : [];
      const skipped = Array.isArray(res.skipped) ? res.skipped : [];
      const errors = Array.isArray(res.errors) ? res.errors : [];
      if (reverted.length === 0 && skipped.length === 0 && errors.length === 0) {
        console.log(`${prefix} No Antigravity shortcuts (.lnk) found.`);
        return;
      }
      for (const item of reverted) {
        console.log(`${prefix} Reverted: ${item.path}`);
        console.log(`    before: ${item.before || '(none)'}`);
        console.log(`    after : ${item.after || '(none)'}`);
      }
      for (const item of skipped) {
        console.log(`${prefix} Skipped : ${item.path} (${item.reason})`);
      }
      for (const item of errors) {
        console.error(`${prefix} Error   : ${item.path} (${item.error})`);
      }
      console.log(
        `${prefix} Summary: ${reverted.length} reverted, ${skipped.length} skipped, ${errors.length} error(s).`
      );
      if (!dryRun && res.ok) {
        updateConfig({ autoHealShortcuts: false });
      }
      if (!res.ok) {
        process.exit(1);
      }
      return;
    }

    const res = patchAntigravityShortcuts({ port, dryRun });
    if (!res.supported) {
      console.error(
        `[agy-plus] Shortcut patching is only supported on Windows (current platform: ${res.platform}).`
      );
      process.exit(1);
    }
    const patched = Array.isArray(res.patched) ? res.patched : [];
    const skipped = Array.isArray(res.skipped) ? res.skipped : [];
    const errors = Array.isArray(res.errors) ? res.errors : [];
    if (patched.length === 0 && skipped.length === 0 && errors.length === 0) {
      console.log(`${prefix} No Antigravity shortcuts (.lnk) found.`);
      if (!dryRun && args.includes('--enable-auto-heal') && !args.includes('--no-auto-heal')) {
        updateConfig({ autoHealShortcuts: true });
      }
      return;
    }
    for (const item of patched) {
      console.log(`${prefix} Patched : ${item.path}`);
      console.log(`    before: ${item.before || '(none)'}`);
      console.log(`    after : ${item.after || '(none)'}`);
    }
    for (const item of skipped) {
      console.log(`${prefix} Skipped : ${item.path} (${item.reason})`);
    }
    for (const item of errors) {
      console.error(`${prefix} Error   : ${item.path} (${item.error})`);
    }
    console.log(
      `${prefix} Summary: ${patched.length} patched (port=${res.port || port}), ${skipped.length} skipped, ${errors.length} error(s).`
    );
    if (!dryRun && res.ok && !args.includes('--no-auto-heal')) {
      updateConfig({ autoHealShortcuts: true });
      console.log(
        `[agy-plus] Post-update shortcut auto-heal enabled; launching Antigravity from its shortcut will keep --remote-debugging-port=${res.port || port}.`
      );
    } else if (patched.length > 0 && !dryRun) {
      console.log(
        `[agy-plus] Launching Antigravity from its shortcut will now enable --remote-debugging-port=${res.port || port} automatically.`
      );
    }
    if (!res.ok) {
      process.exit(1);
    }
    return;
  }

  // Default: 'start'
  await ensureFreshBackgroundBridge(config.bridgePort);

  const discovery = await discoverInspectablePages(config.cdpPort);
  if (discovery.connected) {
    if (discovery.foreignBrowserWarning) {
      console.warn(`[agy-plus] Warning: ${discovery.foreignBrowserWarning}`);
    }
    const status = await waitForInjection(3000);
    console.log(
      `[agy-plus] Attached & injected into running Antigravity (${status.injectedCount} window(s), cdp=127.0.0.1:${status.activePort}, rev=${status.revision}).`
    );
    return;
  }

  let effectiveCdpPort = Number(config.cdpPort) || 9229;
  const targetPortInfo = await inspectCdpPortTarget(effectiveCdpPort).catch(() => null);
  if ((targetPortInfo && targetPortInfo.isForeignBrowser) || discovery.foreignBrowserWarning) {
    const warnMsg =
      (targetPortInfo && targetPortInfo.warning) ||
      discovery.foreignBrowserWarning ||
      `CDP port ${effectiveCdpPort} is occupied by a foreign browser.`;
    console.warn(`[agy-plus] Warning: ${warnMsg}`);
    const portPlan = await findAvailableCdpPort(effectiveCdpPort, 10).catch(() => null);
    if (portPlan && portPlan.reusedExisting && portPlan.port) {
      const driftedDiscovery = await discoverInspectablePages(portPlan.port);
      if (driftedDiscovery.connected) {
        const status = await waitForInjection(3000);
        console.log(
          `[agy-plus] Attached & injected into running Antigravity on drifted port (${status.injectedCount} window(s), cdp=127.0.0.1:${status.activePort}, rev=${status.revision}).`
        );
        return;
      }
    } else if (portPlan && portPlan.port && portPlan.port !== effectiveCdpPort) {
      effectiveCdpPort = portPlan.port;
      console.log(
        `[agy-plus] Target CDP port ${config.cdpPort} is occupied by ${(targetPortInfo && targetPortInfo.browser) || 'an external browser'}; drifting launch CDP port to ${effectiveCdpPort}.`
      );
    } else if (portPlan && portPlan.exhausted) {
      console.error(
        `[agy-plus] Error: ${portPlan.warning || `CDP port range starting at ${effectiveCdpPort} is exhausted.`}`
      );
      process.exit(4);
    }
  }
  const launchConfig =
    effectiveCdpPort !== config.cdpPort ? { ...config, cdpPort: effectiveCdpPort } : config;

  const binary = resolveAntigravityBinary(config.executablePath);
  if (!binary) {
    console.error('\n[agy-plus] Antigravity executable not found in standard locations.');
    console.error('  Run with --exe="C:\\path\\to\\Antigravity.exe"\n');
    process.exit(3);
  }

  if (!config.executablePath || config.executablePath !== binary) {
    updateConfig({ executablePath: binary });
  }

  const inspectedHost =
    typeof inspectRunningHostFlags === 'function'
      ? inspectRunningHostFlags(binary, config.cdpPort)
      : (() => {
          const fallback =
            typeof detectRunningHostWithoutCdp === 'function'
              ? detectRunningHostWithoutCdp(binary, config.cdpPort)
              : { runningWithoutCdp: false, pids: [], commandLines: [] };
          return {
            runningPids: fallback.pids || [],
            cdpPids: [],
            flaglessPids: fallback.pids || [],
            runningWithoutCdp: Boolean(fallback.runningWithoutCdp),
            runningWithCdp: false,
            commandLines: fallback.commandLines || []
          };
        })();

  if (inspectedHost.runningWithCdp && !inspectedHost.runningWithoutCdp) {
    // Give a freshly-launched CDP host one short grace retry before treating CDP as dead
    await sleep(1500);
    const retryDiscovery = await discoverInspectablePages(config.cdpPort);
    if (retryDiscovery.connected) {
      const status = await waitForInjection(3000);
      console.log(
        `[agy-plus] Attached & injected into running Antigravity (${status.injectedCount} window(s), cdp=127.0.0.1:${status.activePort}, rev=${status.revision}).`
      );
      return;
    }
  }

  const unreachablePids =
    Array.isArray(inspectedHost.runningPids) && inspectedHost.runningPids.length > 0
      ? inspectedHost.runningPids
      : Array.isArray(inspectedHost.flaglessPids)
        ? inspectedHost.flaglessPids
        : [];
  const hasUnreachableRunningHost = Boolean(
    inspectedHost.runningWithoutCdp || inspectedHost.runningWithCdp || unreachablePids.length > 0
  );
  const isDeadCdpHost = Boolean(!inspectedHost.runningWithoutCdp && inspectedHost.runningWithCdp);

  if (hasUnreachableRunningHost) {
    if (args.includes('--relaunch')) {
      if (args.includes('--patch-shortcut') && process.platform === 'win32') {
        try {
          const { patchAntigravityShortcuts } = require('../src/core/shortcut-patcher');
          const patchRes = patchAntigravityShortcuts({ port: config.cdpPort });
          const patchedCount = Array.isArray(patchRes && patchRes.patched)
            ? patchRes.patched.length
            : 0;
          if (!args.includes('--no-auto-heal')) {
            updateConfig({ autoHealShortcuts: true });
          }
          if (patchedCount > 0) {
            console.log(
              `[agy-plus] Patched ${patchedCount} Antigravity shortcut(s) and enabled post-update auto-heal.`
            );
          }
        } catch {}
      }
      console.log(
        isDeadCdpHost
          ? `[agy-plus] Antigravity is running (PID: ${unreachablePids.join(', ')}) with unresponsive CDP port ${config.cdpPort}. Gracefully relaunching with CDP port ${effectiveCdpPort}...`
          : `[agy-plus] Antigravity is running without --remote-debugging-port (PID: ${unreachablePids.join(', ')}). Gracefully relaunching with CDP port ${effectiveCdpPort}...`
      );
      const relaunchRes =
        effectiveCdpPort !== config.cdpPort
          ? await relaunchHostWithCdp(binary, launchConfig, { includeAllHosts: true })
          : await relaunchHostWithCdp(binary, config, { includeAllHosts: true });
      if (!relaunchRes.ok) {
        console.error(`[agy-plus] Failed to relaunch Antigravity: ${relaunchRes.error || 'unknown error'}`);
        process.exit(1);
      }
      if (relaunchRes.orphansCleaned > 0) {
        console.log(
          `[agy-plus] Cleaned up ${relaunchRes.orphansCleaned} orphan Antigravity background process(es).`
        );
      }
      console.log(
        `[agy-plus] Relaunched Antigravity: ${relaunchRes.binaryPath} ${(relaunchRes.flags || []).join(' ')}`
      );
      if (relaunchRes.activeProxy) {
        console.log(
          `[agy-plus] Injected child process network proxy: ${relaunchRes.activeProxy} (protecting Go backend from cold start timeout)`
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
      return;
    }

    console.error(
      isDeadCdpHost
        ? `\n[agy-plus] Detected running Antigravity (PID: ${unreachablePids.join(', ')}) with unresponsive CDP port ${config.cdpPort} (common after a client update restart).`
        : `\n[agy-plus] Detected running Antigravity (PID: ${unreachablePids.join(', ')}) without --remote-debugging-port.`
    );
    console.error(
      isDeadCdpHost
        ? '  Because Antigravity is already holding the single-instance lock without an active CDP endpoint, AGY+ must restart it to re-attach.'
        : '  Antigravity 2.33+ disabled the default local debug port on startup, so AGY+ cannot attach to an already-running flagless window.'
    );
    console.error('  To connect now or permanently:');
    console.error(
      `    1. Run: agy-plus start --relaunch   (gracefully restarts Antigravity with --remote-debugging-port=${config.cdpPort})`
    );
    console.error(
      '    2. Run: agy-plus patch-shortcut     (patches your official Antigravity shortcut so clicking the icon enables CDP automatically)\n'
    );
    process.exit(2);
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

  const { flags, activeProxy } = launchAntigravityClient(binary, launchConfig);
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
