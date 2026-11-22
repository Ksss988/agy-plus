const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const DEFAULT_DEBUG_PORT = 9229;
const TARGET_EXE_BASENAME = 'antigravity.exe';
const DEBUG_PORT_FLAG = '--remote-debugging-port';
const POWERSHELL_TIMEOUT_MS = 20000;
const MAX_SCAN_DEPTH = 4;

/**
 * Tokenize a Windows shortcut Arguments string while preserving each token's
 * raw quoted representation.
 *
 * @param {string} argsStr
 * @returns {Array<{ raw: string, unquoted: string }>}
 */
function tokenizeArgs(argsStr) {
  const input = String(argsStr || '');
  const tokens = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    while (i < len && /\s/.test(input[i])) i++;
    if (i >= len) break;

    const start = i;
    let inQuotes = false;
    let unquoted = '';

    while (i < len) {
      const ch = input[i];
      if (ch === '"' && (i === start || input[i - 1] !== '\\')) {
        inQuotes = !inQuotes;
        i++;
        continue;
      }
      if (!inQuotes && /\s/.test(ch)) {
        break;
      }
      unquoted += ch;
      i++;
    }

    const raw = input.slice(start, i);
    tokens.push({ raw, unquoted });
  }

  return tokens;
}

/**
 * Normalize and validate a TCP port number.
 *
 * @param {number|string|undefined|null} port
 * @param {number} [fallback=DEFAULT_DEBUG_PORT]
 * @returns {number}
 */
function normalizePort(port, fallback = DEFAULT_DEBUG_PORT) {
  if (port === undefined || port === null || port === '') {
    return fallback;
  }
  const num = Number(port);
  if (!Number.isInteger(num) || num < 1 || num > 65535) {
    throw new RangeError(`Invalid remote debugging port: ${port}`);
  }
  return num;
}

/**
 * Parse a `--remote-debugging-port` flag from a Windows shortcut Arguments string.
 * Supports both `--remote-debugging-port=9229` and `--remote-debugging-port 9229`.
 *
 * @param {string} argsStr
 * @returns {{ hasDebugPort: boolean, debugPort: number | null }}
 */
function extractDebugPort(argsStr) {
  const tokens = tokenizeArgs(argsStr);
  let hasDebugPort = false;
  let debugPort = null;

  for (let i = 0; i < tokens.length; i++) {
    const val = tokens[i].unquoted;
    const eqMatch = val.match(/^--remote-debugging-port=(.*)$/i);
    if (eqMatch) {
      hasDebugPort = true;
      const parsed = Number(eqMatch[1].trim());
      debugPort = Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535 ? parsed : null;
      continue;
    }
    if (/^--remote-debugging-port$/i.test(val)) {
      hasDebugPort = true;
      const next = tokens[i + 1];
      if (next && !next.unquoted.startsWith('-')) {
        const parsed = Number(next.unquoted.trim());
        debugPort = Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535 ? parsed : null;
        i++;
      } else {
        debugPort = null;
      }
    }
  }

  return { hasDebugPort, debugPort };
}

/**
 * Cleanly strip `--remote-debugging-port` (both `=<port>` and space-separated forms)
 * from an Arguments string while preserving all other arguments verbatim.
 *
 * @param {string} argsStr
 * @returns {string}
 */
function stripDebugPortArg(argsStr) {
  const tokens = tokenizeArgs(argsStr);
  const kept = [];

  for (let i = 0; i < tokens.length; i++) {
    const val = tokens[i].unquoted;
    if (/^--remote-debugging-port=.*$/i.test(val)) {
      continue;
    }
    if (/^--remote-debugging-port$/i.test(val)) {
      const next = tokens[i + 1];
      if (next && !next.unquoted.startsWith('-')) {
        i++;
      }
      continue;
    }
    kept.push(tokens[i].raw);
  }

  return kept.join(' ');
}

/**
 * Idempotently add or update `--remote-debugging-port=<port>` in an Arguments string,
 * preserving all other existing arguments and their order.
 *
 * @param {string} argsStr
 * @param {number} [port=DEFAULT_DEBUG_PORT]
 * @returns {string}
 */
function upsertDebugPortArg(argsStr, port = DEFAULT_DEBUG_PORT) {
  const resolvedPort = normalizePort(port);
  const flagToken = `${DEBUG_PORT_FLAG}=${resolvedPort}`;
  const tokens = tokenizeArgs(argsStr);
  const result = [];
  let inserted = false;

  for (let i = 0; i < tokens.length; i++) {
    const val = tokens[i].unquoted;
    if (/^--remote-debugging-port=.*$/i.test(val)) {
      if (!inserted) {
        result.push(flagToken);
        inserted = true;
      }
      continue;
    }
    if (/^--remote-debugging-port$/i.test(val)) {
      const next = tokens[i + 1];
      if (next && !next.unquoted.startsWith('-')) {
        i++;
      }
      if (!inserted) {
        result.push(flagToken);
        inserted = true;
      }
      continue;
    }
    result.push(tokens[i].raw);
  }

  if (!inserted) {
    result.push(flagToken);
  }

  return result.join(' ');
}

/**
 * Return the standard Windows directories where user/system `.lnk` shortcuts live.
 *
 * @returns {Array<{ dir: string, recursive: boolean }>}
 */
function getStandardShortcutDirs() {
  const userProfile = process.env.USERPROFILE || os.homedir();
  const publicDir = process.env.PUBLIC || 'C:\\Users\\Public';
  const appData = process.env.APPDATA || path.join(userProfile, 'AppData', 'Roaming');
  const programData = process.env.PROGRAMDATA || 'C:\\ProgramData';

  const candidates = [
    { dir: path.join(userProfile, 'Desktop'), recursive: false },
    { dir: path.join(publicDir, 'Desktop'), recursive: false },
    { dir: path.join(appData, 'Microsoft', 'Windows', 'Start Menu', 'Programs'), recursive: true },
    { dir: path.join(programData, 'Microsoft', 'Windows', 'Start Menu', 'Programs'), recursive: true },
    {
      dir: path.join(appData, 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned', 'TaskBar'),
      recursive: false
    }
  ];

  // Also include OneDrive redirected Desktop if present and distinct
  const oneDrive = process.env.OneDrive || process.env.OneDriveConsumer;
  if (oneDrive) {
    candidates.push({ dir: path.join(oneDrive, 'Desktop'), recursive: false });
  }

  const seen = new Set();
  const unique = [];
  for (const entry of candidates) {
    if (!entry.dir) continue;
    const resolved = path.resolve(entry.dir);
    const key = resolved.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push({ dir: resolved, recursive: entry.recursive });
  }

  return unique;
}

/**
 * Collect `.lnk` files from a directory (optionally recursing up to MAX_SCAN_DEPTH).
 *
 * @param {string} dir
 * @param {boolean} recursive
 * @param {number} depth
 * @param {Set<string>} seen
 * @param {string[]} out
 */
function collectLnkFilesInDir(dir, recursive, depth, seen, out) {
  if (depth > MAX_SCAN_DEPTH) return;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (recursive) {
        collectLnkFilesInDir(fullPath, true, depth + 1, seen, out);
      }
      continue;
    }
    if (entry.isFile() && entry.name.toLowerCase().endsWith('.lnk')) {
      const key = fullPath.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(fullPath);
      }
    }
  }
}

/**
 * Resolve the Windows PowerShell executable path.
 *
 * @returns {string}
 */
function resolvePowerShellExe() {
  const sysRoot = process.env.SystemRoot || 'C:\\Windows';
  const candidate = path.join(sysRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  if (fs.existsSync(candidate)) {
    return candidate;
  }
  return 'powershell.exe';
}

/**
 * Execute a temporary PowerShell script with JSON file I/O, always cleaning up
 * temporary files in a `finally` block.
 *
 * @param {string} psScriptContent
 * @param {any} inputPayload
 * @returns {any}
 */
function runTempPowerShellJson(psScriptContent, inputPayload) {
  const token = `${process.pid}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const tmpDir = os.tmpdir();
  const scriptPath = path.join(tmpDir, `agyplus-shortcut-${token}.ps1`);
  const inputPath = path.join(tmpDir, `agyplus-shortcut-${token}-in.json`);
  const outputPath = path.join(tmpDir, `agyplus-shortcut-${token}-out.json`);

  try {
    // Write .ps1 with UTF-8 BOM so Windows PowerShell 5.1 parses UTF-8 reliably
    fs.writeFileSync(scriptPath, `\uFEFF${psScriptContent}`, 'utf8');
    fs.writeFileSync(inputPath, JSON.stringify(inputPayload), 'utf8');

    execFileSync(
      resolvePowerShellExe(),
      [
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        scriptPath,
        '-InputPath',
        inputPath,
        '-OutputPath',
        outputPath
      ],
      {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
        timeout: POWERSHELL_TIMEOUT_MS
      }
    );

    if (!fs.existsSync(outputPath)) {
      return null;
    }
    const raw = fs.readFileSync(outputPath, 'utf8').replace(/^\uFEFF/, '').trim();
    return raw ? JSON.parse(raw) : null;
  } finally {
    for (const filePath of [scriptPath, inputPath, outputPath]) {
      try {
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      } catch {
        // Ignore cleanup errors on temp files
      }
    }
  }
}

const INSPECT_SHORTCUTS_PS1 = [
  'param(',
  '  [Parameter(Mandatory = $true)][string]$InputPath,',
  '  [Parameter(Mandatory = $true)][string]$OutputPath',
  ')',
  "$ErrorActionPreference = 'Stop'",
  '$utf8NoBom = New-Object System.Text.UTF8Encoding($false)',
  '$rawInput = [System.IO.File]::ReadAllText($InputPath, [System.Text.Encoding]::UTF8)',
  '$payload = ConvertFrom-Json -InputObject $rawInput',
  '$paths = @()',
  'if ($null -ne $payload -and $null -ne $payload.paths) {',
  '  if ($payload.paths -is [string]) { $paths = @($payload.paths) }',
  '  else { $paths = @($payload.paths) }',
  '}',
  '$shell = New-Object -ComObject WScript.Shell',
  '$items = New-Object System.Collections.ArrayList',
  'foreach ($p in $paths) {',
  '  try {',
  '    $sc = $shell.CreateShortcut([string]$p)',
  '    [void]$items.Add([PSCustomObject]@{',
  '      path = [string]$p',
  '      targetPath = [string]$sc.TargetPath',
  '      arguments = [string]$sc.Arguments',
  '      error = $null',
  '    })',
  '  } catch {',
  '    [void]$items.Add([PSCustomObject]@{',
  '      path = [string]$p',
  '      targetPath = ""',
  '      arguments = ""',
  '      error = [string]$_.Exception.Message',
  '    })',
  '  }',
  '}',
  '$outObj = [PSCustomObject]@{ items = @($items) }',
  '$json = ConvertTo-Json -InputObject $outObj -Depth 5 -Compress',
  '[System.IO.File]::WriteAllText($OutputPath, $json, $utf8NoBom)'
].join('\r\n');

const UPDATE_SHORTCUTS_PS1 = [
  'param(',
  '  [Parameter(Mandatory = $true)][string]$InputPath,',
  '  [Parameter(Mandatory = $true)][string]$OutputPath',
  ')',
  "$ErrorActionPreference = 'Stop'",
  '$utf8NoBom = New-Object System.Text.UTF8Encoding($false)',
  '$rawInput = [System.IO.File]::ReadAllText($InputPath, [System.Text.Encoding]::UTF8)',
  '$payload = ConvertFrom-Json -InputObject $rawInput',
  '$updates = @()',
  'if ($null -ne $payload -and $null -ne $payload.updates) {',
  '  $updates = @($payload.updates)',
  '}',
  '$shell = New-Object -ComObject WScript.Shell',
  '$results = New-Object System.Collections.ArrayList',
  'foreach ($u in $updates) {',
  '  try {',
  '    $sc = $shell.CreateShortcut([string]$u.path)',
  '    $sc.Arguments = [string]$u.arguments',
  '    $sc.Save()',
  '    [void]$results.Add([PSCustomObject]@{',
  '      path = [string]$u.path',
  '      ok = $true',
  '      error = $null',
  '    })',
  '  } catch {',
  '    [void]$results.Add([PSCustomObject]@{',
  '      path = [string]$u.path',
  '      ok = $false',
  '      error = [string]$_.Exception.Message',
  '    })',
  '  }',
  '}',
  '$outObj = [PSCustomObject]@{ results = @($results) }',
  '$json = ConvertTo-Json -InputObject $outObj -Depth 5 -Compress',
  '[System.IO.File]::WriteAllText($OutputPath, $json, $utf8NoBom)'
].join('\r\n');

/**
 * Scan standard Windows shortcut locations for `.lnk` files targeting `Antigravity.exe`.
 *
 * @returns {{
 *   ok: boolean,
 *   supported: boolean,
 *   platform: string,
 *   message?: string,
 *   shortcuts: Array<{
 *     path: string,
 *     targetPath: string,
 *     arguments: string,
 *     hasDebugPort: boolean,
 *     debugPort: number | null
 *   }>
 * }}
 */
function findAntigravityShortcuts() {
  if (process.platform !== 'win32') {
    return {
      ok: false,
      supported: false,
      platform: process.platform,
      message: `Windows .lnk shortcut patching is not supported on ${process.platform}.`,
      shortcuts: []
    };
  }

  const dirs = getStandardShortcutDirs();
  const seen = new Set();
  const lnkPaths = [];
  for (const { dir, recursive } of dirs) {
    collectLnkFilesInDir(dir, recursive, 0, seen, lnkPaths);
  }

  if (lnkPaths.length === 0) {
    return {
      ok: true,
      supported: true,
      platform: 'win32',
      shortcuts: []
    };
  }

  const parsed = runTempPowerShellJson(INSPECT_SHORTCUTS_PS1, { paths: lnkPaths });
  const rawItems = parsed && parsed.items ? (Array.isArray(parsed.items) ? parsed.items : [parsed.items]) : [];

  const shortcuts = [];
  for (const item of rawItems) {
    if (!item || item.error || !item.targetPath) continue;
    const baseName = path.win32.basename(String(item.targetPath)).toLowerCase();
    if (baseName !== TARGET_EXE_BASENAME) continue;

    const argsStr = String(item.arguments || '').trim();
    const { hasDebugPort, debugPort } = extractDebugPort(argsStr);
    shortcuts.push({
      path: String(item.path),
      targetPath: String(item.targetPath),
      arguments: argsStr,
      hasDebugPort,
      debugPort
    });
  }

  return {
    ok: true,
    supported: true,
    platform: 'win32',
    shortcuts
  };
}

/**
 * Idempotently add or update `--remote-debugging-port=<port>` in all discovered
 * Windows `.lnk` shortcuts targeting `Antigravity.exe`.
 *
 * @param {{ port?: number, dryRun?: boolean }} [options]
 * @returns {{
 *   ok: boolean,
 *   supported: boolean,
 *   platform: string,
 *   port: number,
 *   dryRun?: boolean,
 *   message?: string,
 *   patched: Array<{ path: string, before: string, after: string }>,
 *   skipped: Array<{ path: string, reason: string }>,
 *   errors: Array<{ path: string, error: string }>
 * }}
 */
function patchAntigravityShortcuts({ port = DEFAULT_DEBUG_PORT, dryRun = false } = {}) {
  let resolvedPort;
  try {
    resolvedPort = normalizePort(port, DEFAULT_DEBUG_PORT);
  } catch (err) {
    return {
      ok: false,
      supported: process.platform === 'win32',
      platform: process.platform,
      port: Number(port) || DEFAULT_DEBUG_PORT,
      dryRun: Boolean(dryRun),
      message: err.message,
      patched: [],
      skipped: [],
      errors: [{ path: '', error: err.message }]
    };
  }

  if (process.platform !== 'win32') {
    return {
      ok: false,
      supported: false,
      platform: process.platform,
      port: resolvedPort,
      dryRun: Boolean(dryRun),
      message: `Windows .lnk shortcut patching is not supported on ${process.platform}.`,
      patched: [],
      skipped: [],
      errors: []
    };
  }

  let found;
  try {
    found = findAntigravityShortcuts();
  } catch (err) {
    return {
      ok: false,
      supported: true,
      platform: 'win32',
      port: resolvedPort,
      dryRun: Boolean(dryRun),
      message: err && err.message ? err.message : String(err),
      patched: [],
      skipped: [],
      errors: [{ path: '', error: err && err.message ? err.message : String(err) }]
    };
  }

  const patched = [];
  const skipped = [];
  const errors = [];
  const pendingUpdates = [];

  for (const sc of found.shortcuts) {
    const before = sc.arguments || '';
    const after = upsertDebugPortArg(before, resolvedPort);
    if (before === after) {
      skipped.push({
        path: sc.path,
        reason: `already configured with ${DEBUG_PORT_FLAG}=${resolvedPort}`
      });
      continue;
    }

    if (dryRun) {
      patched.push({ path: sc.path, before, after });
    } else {
      pendingUpdates.push({ path: sc.path, before, after });
    }
  }

  if (!dryRun && pendingUpdates.length > 0) {
    try {
      const parsed = runTempPowerShellJson(UPDATE_SHORTCUTS_PS1, {
        updates: pendingUpdates.map((u) => ({ path: u.path, arguments: u.after }))
      });
      const results =
        parsed && parsed.results
          ? Array.isArray(parsed.results)
            ? parsed.results
            : [parsed.results]
          : [];
      const resultByPath = new Map(results.map((r) => [String(r.path).toLowerCase(), r]));

      for (const item of pendingUpdates) {
        const res = resultByPath.get(item.path.toLowerCase());
        if (res && res.ok) {
          patched.push({ path: item.path, before: item.before, after: item.after });
        } else {
          errors.push({
            path: item.path,
            error: (res && res.error) || 'Failed to save shortcut via WScript.Shell'
          });
        }
      }
    } catch (err) {
      const errMsg = err && err.message ? err.message : String(err);
      for (const item of pendingUpdates) {
        errors.push({ path: item.path, error: errMsg });
      }
    }
  }

  return {
    ok: errors.length === 0,
    supported: true,
    platform: 'win32',
    port: resolvedPort,
    dryRun: Boolean(dryRun),
    patched,
    skipped,
    errors
  };
}

/**
 * Cleanly strip `--remote-debugging-port` from all discovered Windows `.lnk`
 * shortcuts targeting `Antigravity.exe` while preserving all other arguments.
 *
 * @param {{ dryRun?: boolean }} [options]
 * @returns {{
 *   ok: boolean,
 *   supported: boolean,
 *   platform: string,
 *   dryRun?: boolean,
 *   message?: string,
 *   reverted: Array<{ path: string, before: string, after: string }>,
 *   skipped: Array<{ path: string, reason: string }>,
 *   errors: Array<{ path: string, error: string }>
 * }}
 */
function revertAntigravityShortcuts({ dryRun = false } = {}) {
  if (process.platform !== 'win32') {
    return {
      ok: false,
      supported: false,
      platform: process.platform,
      dryRun: Boolean(dryRun),
      message: `Windows .lnk shortcut patching is not supported on ${process.platform}.`,
      reverted: [],
      skipped: [],
      errors: []
    };
  }

  let found;
  try {
    found = findAntigravityShortcuts();
  } catch (err) {
    return {
      ok: false,
      supported: true,
      platform: 'win32',
      dryRun: Boolean(dryRun),
      message: err && err.message ? err.message : String(err),
      reverted: [],
      skipped: [],
      errors: [{ path: '', error: err && err.message ? err.message : String(err) }]
    };
  }

  const reverted = [];
  const skipped = [];
  const errors = [];
  const pendingUpdates = [];

  for (const sc of found.shortcuts) {
    const before = sc.arguments || '';
    const after = stripDebugPortArg(before);
    if (before === after) {
      skipped.push({
        path: sc.path,
        reason: `no ${DEBUG_PORT_FLAG} argument present`
      });
      continue;
    }

    if (dryRun) {
      reverted.push({ path: sc.path, before, after });
    } else {
      pendingUpdates.push({ path: sc.path, before, after });
    }
  }

  if (!dryRun && pendingUpdates.length > 0) {
    try {
      const parsed = runTempPowerShellJson(UPDATE_SHORTCUTS_PS1, {
        updates: pendingUpdates.map((u) => ({ path: u.path, arguments: u.after }))
      });
      const results =
        parsed && parsed.results
          ? Array.isArray(parsed.results)
            ? parsed.results
            : [parsed.results]
          : [];
      const resultByPath = new Map(results.map((r) => [String(r.path).toLowerCase(), r]));

      for (const item of pendingUpdates) {
        const res = resultByPath.get(item.path.toLowerCase());
        if (res && res.ok) {
          reverted.push({ path: item.path, before: item.before, after: item.after });
        } else {
          errors.push({
            path: item.path,
            error: (res && res.error) || 'Failed to save shortcut via WScript.Shell'
          });
        }
      }
    } catch (err) {
      const errMsg = err && err.message ? err.message : String(err);
      for (const item of pendingUpdates) {
        errors.push({ path: item.path, error: errMsg });
      }
    }
  }

  return {
    ok: errors.length === 0,
    supported: true,
    platform: 'win32',
    dryRun: Boolean(dryRun),
    reverted,
    skipped,
    errors
  };
}

module.exports = {
  DEFAULT_DEBUG_PORT,
  getStandardShortcutDirs,
  extractDebugPort,
  upsertDebugPortArg,
  stripDebugPortArg,
  findAntigravityShortcuts,
  patchAntigravityShortcuts,
  revertAntigravityShortcuts
};
