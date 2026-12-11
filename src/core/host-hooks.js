'use strict';

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const MANAGED_REHYDRATE_KEY = 'agyplus-rehydrate';
const MANAGED_SAFETY_KEY = 'agyplus-safety-guard';
const VALID_SAFETY_MODES = new Set(['smart', 'strict', 'guard_only']);
const LOCK_ERROR_CODES = new Set(['EBUSY', 'EPERM', 'EACCES']);

function resolveHooksFilePath(options = {}) {
  const explicit = String(options.hooksFilePath || '').trim();
  if (explicit) return path.resolve(explicit);
  return path.join(os.homedir(), '.gemini', 'config', 'hooks.json');
}

function resolveHookScriptPaths(options = {}) {
  const hooksDir = options.hooksDir
    ? path.resolve(String(options.hooksDir))
    : path.resolve(__dirname, '..', 'hooks');
  return {
    rehydrateScriptPath: path.join(hooksDir, 'rehydrate-hook.js'),
    safetyGuardScriptPath: path.join(hooksDir, 'safety-guard-hook.js')
  };
}

function normalizeSafetyHookMode(rawMode) {
  const s = String(rawMode || '').trim().toLowerCase();
  if (VALID_SAFETY_MODES.has(s)) return s;
  return 'smart';
}

function sanitizeNodeExecPath(nodeExecPath) {
  const candidate = String(nodeExecPath || process.execPath || 'node').trim();
  if (!candidate || /[\0\r\n<>|&;]/.test(candidate)) {
    return 'node';
  }
  return candidate;
}

function quoteCommandToken(token) {
  const s = String(token || '');
  if (process.platform === 'win32') {
    const escaped = s.replace(/"/g, '\\"');
    return `"${escaped}"`;
  }
  const escaped = s.replace(/(["\\$`])/g, '\\$1');
  return `"${escaped}"`;
}

function buildRehydrateCommand(nodeExecPath, scriptPath) {
  return `${quoteCommandToken(sanitizeNodeExecPath(nodeExecPath))} ${quoteCommandToken(scriptPath)}`;
}

function buildSafetyGuardCommand(nodeExecPath, scriptPath, mode) {
  const normalizedMode = normalizeSafetyHookMode(mode);
  return `${quoteCommandToken(sanitizeNodeExecPath(nodeExecPath))} ${quoteCommandToken(scriptPath)} --mode ${normalizedMode}`;
}

function isManagedRehydrateHandler(handler) {
  if (!handler || typeof handler !== 'object') return false;
  const cmd = String(handler.command || '');
  if (/(?:^|[\\/"'\s])rehydrate-hook\.js(?:["'\s]|$)/i.test(cmd)) return true;
  if (handler.__agyplusManaged === true && /rehydrate/i.test(cmd)) return true;
  return false;
}

function isManagedSafetyHandler(handler) {
  if (!handler || typeof handler !== 'object') return false;
  const cmd = String(handler.command || '');
  if (/(?:^|[\\/"'\s])safety-guard-hook\.js(?:["'\s]|$)/i.test(cmd)) return true;
  if (handler.__agyplusManaged === true && /safety-guard/i.test(cmd)) return true;
  return false;
}

function isAnyManagedHandler(handler) {
  if (!handler || typeof handler !== 'object') return false;
  return (
    handler.__agyplusManaged === true ||
    isManagedRehydrateHandler(handler) ||
    isManagedSafetyHandler(handler)
  );
}

function parseSafetyModeFromCommand(cmd) {
  const s = String(cmd || '');
  let m = s.match(/--mode(?:=|\s+)(smart|strict|guard_only)\b/i);
  if (m && m[1]) return normalizeSafetyHookMode(m[1]);
  m = s.match(/AGYPLUS_HOOK_GUARD_MODE=(smart|strict|guard_only)\b/i);
  if (m && m[1]) return normalizeSafetyHookMode(m[1]);
  return 'smart';
}

function readHooksJsonSafe(hooksFilePath) {
  if (!fs.existsSync(hooksFilePath)) {
    return { exists: false, corrupt: false, data: {}, raw: '', error: '' };
  }
  let raw = '';
  try {
    raw = fs.readFileSync(hooksFilePath, 'utf8');
  } catch (err) {
    return { exists: true, corrupt: true, data: null, raw: '', error: err.message || String(err) };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { exists: true, corrupt: false, data: {}, raw, error: '' };
  }
  try {
    const parsed = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        exists: true,
        corrupt: true,
        data: null,
        raw,
        error: 'hooks.json root must be a JSON object'
      };
    }
    return { exists: true, corrupt: false, data: parsed, raw, error: '' };
  } catch (err) {
    return {
      exists: true,
      corrupt: true,
      data: null,
      raw,
      error: err.message || String(err)
    };
  }
}

function inspectHooksObject(hooksObj) {
  let rehydrateInstalled = false;
  let rehydrateEnabled = false;
  let rehydrateCommand = '';
  let safetyInstalled = false;
  let safetyEnabled = false;
  let safetyCommand = '';
  let safetyMode = 'smart';
  const userHookNames = [];

  if (!hooksObj || typeof hooksObj !== 'object') {
    return {
      rehydrateInstalled,
      rehydrateEnabled,
      rehydrateCommand,
      safetyInstalled,
      safetyEnabled,
      safetyCommand,
      safetyMode,
      userHookNames
    };
  }

  for (const [hookName, spec] of Object.entries(hooksObj)) {
    if (!spec || typeof spec !== 'object') {
      userHookNames.push(hookName);
      continue;
    }

    const groupEnabled = spec.enabled !== false;
    let groupHasUserHandler = false;

    const preInv = Array.isArray(spec.PreInvocation) ? spec.PreInvocation : [];
    for (const h of preInv) {
      if (isManagedRehydrateHandler(h)) {
        rehydrateInstalled = true;
        if (groupEnabled) rehydrateEnabled = true;
        rehydrateCommand = String(h.command || '');
      } else if (!isAnyManagedHandler(h)) {
        groupHasUserHandler = true;
      }
    }

    const preTool = Array.isArray(spec.PreToolUse) ? spec.PreToolUse : [];
    for (const entry of preTool) {
      if (!entry || typeof entry !== 'object') continue;
      if (Array.isArray(entry.hooks)) {
        for (const h of entry.hooks) {
          if (isManagedSafetyHandler(h)) {
            safetyInstalled = true;
            if (groupEnabled) safetyEnabled = true;
            safetyCommand = String(h.command || '');
            safetyMode = parseSafetyModeFromCommand(safetyCommand);
          } else if (!isAnyManagedHandler(h)) {
            groupHasUserHandler = true;
          }
        }
      } else if (isManagedSafetyHandler(entry)) {
        safetyInstalled = true;
        if (groupEnabled) safetyEnabled = true;
        safetyCommand = String(entry.command || '');
        safetyMode = parseSafetyModeFromCommand(safetyCommand);
      } else if (!isAnyManagedHandler(entry)) {
        groupHasUserHandler = true;
      }
    }

    const otherEventKeys = ['SessionStart', 'PostToolUse', 'PostInvocation', 'Stop'];
    for (const evKey of otherEventKeys) {
      if (Array.isArray(spec[evKey]) && spec[evKey].length > 0) {
        groupHasUserHandler = true;
      }
    }

    if (
      hookName !== MANAGED_REHYDRATE_KEY &&
      hookName !== MANAGED_SAFETY_KEY &&
      spec.__agyplusManaged !== true
    ) {
      if (groupHasUserHandler || (preInv.length === 0 && preTool.length === 0)) {
        userHookNames.push(hookName);
      }
    }
  }

  return {
    rehydrateInstalled,
    rehydrateEnabled,
    rehydrateCommand,
    safetyInstalled,
    safetyEnabled,
    safetyCommand,
    safetyMode,
    userHookNames
  };
}

function stripManagedEntriesFromClone(hooksObj) {
  const next = {};
  if (!hooksObj || typeof hooksObj !== 'object') return next;

  for (const [hookName, rawSpec] of Object.entries(hooksObj)) {
    if (hookName === MANAGED_REHYDRATE_KEY || hookName === MANAGED_SAFETY_KEY) {
      continue;
    }
    if (!rawSpec || typeof rawSpec !== 'object' || Array.isArray(rawSpec)) {
      next[hookName] = rawSpec;
      continue;
    }
    if (rawSpec.__agyplusManaged === true) {
      continue;
    }

    const spec = { ...rawSpec };

    if (Array.isArray(spec.PreInvocation)) {
      const kept = spec.PreInvocation.filter((h) => !isAnyManagedHandler(h));
      if (kept.length > 0) spec.PreInvocation = kept;
      else delete spec.PreInvocation;
    }

    if (Array.isArray(spec.PreToolUse)) {
      const keptGroups = [];
      for (const entry of spec.PreToolUse) {
        if (!entry || typeof entry !== 'object') {
          keptGroups.push(entry);
          continue;
        }
        if (entry.__agyplusManaged === true) continue;
        if (Array.isArray(entry.hooks)) {
          const keptHandlers = entry.hooks.filter((h) => !isAnyManagedHandler(h));
          if (keptHandlers.length > 0) {
            keptGroups.push({ ...entry, hooks: keptHandlers });
          }
        } else if (!isAnyManagedHandler(entry)) {
          keptGroups.push(entry);
        }
      }
      if (keptGroups.length > 0) spec.PreToolUse = keptGroups;
      else delete spec.PreToolUse;
    }

    next[hookName] = spec;
  }

  return next;
}

function sleepSyncMs(ms) {
  try {
    const sab = new SharedArrayBuffer(4);
    Atomics.wait(new Int32Array(sab), 0, 0, ms);
  } catch {
    const end = Date.now() + ms;
    while (Date.now() < end) {}
  }
}

function backupHooksFile(hooksFilePath, suffix = 'agyplus.bak') {
  if (!fs.existsSync(hooksFilePath)) return '';
  const backupPath = `${hooksFilePath}.${suffix}`;
  try {
    fs.copyFileSync(hooksFilePath, backupPath);
    try {
      fs.chmodSync(backupPath, 0o600);
    } catch {}
    return backupPath;
  } catch {
    return '';
  }
}

function writeFileAtomicSync(targetPath, content) {
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${targetPath}.agyplus.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, content, { encoding: 'utf8', mode: 0o600 });

  let lastErr = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      fs.renameSync(tmpPath, targetPath);
      return;
    } catch (err) {
      lastErr = err;
      if (err && LOCK_ERROR_CODES.has(err.code) && attempt < 3) {
        sleepSyncMs(40 * (attempt + 1));
        continue;
      }
      break;
    }
  }

  try {
    fs.copyFileSync(tmpPath, targetPath);
    try {
      fs.unlinkSync(tmpPath);
    } catch {}
  } catch (copyErr) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {}
    throw lastErr || copyErr;
  }
}

function getHostHooksStatus(options = {}) {
  const hooksFilePath = resolveHooksFilePath(options);
  const scripts = resolveHookScriptPaths(options);
  const parsed = readHooksJsonSafe(hooksFilePath);
  const info = parsed.corrupt ? inspectHooksObject(null) : inspectHooksObject(parsed.data);

  return {
    hooksFilePath,
    exists: parsed.exists,
    corrupt: parsed.corrupt,
    error: parsed.error || '',
    postCompactRehydrateInstalled: info.rehydrateInstalled,
    postCompactRehydrateEnabled: info.rehydrateEnabled,
    rehydrateCommand: info.rehydrateCommand,
    rehydrateScriptExists: fs.existsSync(scripts.rehydrateScriptPath),
    preToolSafetyHookInstalled: info.safetyInstalled,
    preToolSafetyHookEnabled: info.safetyEnabled,
    preToolSafetyHookMode: info.safetyMode,
    safetyCommand: info.safetyCommand,
    safetyScriptExists: fs.existsSync(scripts.safetyGuardScriptPath),
    userHookCount: info.userHookNames.length,
    userHookNames: info.userHookNames
  };
}

function syncHostHooks(options = {}) {
  const {
    postCompactRehydrateEnabled = false,
    preToolSafetyHookEnabled = false,
    preToolSafetyHookMode = 'smart',
    nodeExecPath = process.execPath
  } = options || {};

  const hooksFilePath = resolveHooksFilePath(options);
  const scripts = resolveHookScriptPaths(options);
  const wantRehydrate = Boolean(postCompactRehydrateEnabled);
  const wantSafety = Boolean(preToolSafetyHookEnabled);
  const safetyMode = normalizeSafetyHookMode(preToolSafetyHookMode);

  const readRes = readHooksJsonSafe(hooksFilePath);
  let backupPath = '';

  if (readRes.corrupt) {
    backupPath = backupHooksFile(hooksFilePath, `corrupt-${Date.now()}.bak`);
    if (!options.forceRecover) {
      return {
        ok: false,
        changed: false,
        hooksFilePath,
        backupPath,
        error: `Existing hooks.json is malformed (${readRes.error}); backed up without overwriting`,
        status: getHostHooksStatus(options)
      };
    }
  }

  // Avoid creating an empty hooks.json if file does not exist and both hooks are disabled
  if (!readRes.exists && !wantRehydrate && !wantSafety) {
    return {
      ok: true,
      changed: false,
      hooksFilePath,
      backupPath: '',
      status: getHostHooksStatus(options)
    };
  }

  const baseObj = readRes.corrupt ? {} : readRes.data || {};
  const merged = stripManagedEntriesFromClone(baseObj);

  if (wantRehydrate) {
    merged[MANAGED_REHYDRATE_KEY] = {
      enabled: true,
      PreInvocation: [
        {
          type: 'command',
          command: buildRehydrateCommand(nodeExecPath, scripts.rehydrateScriptPath),
          timeout: 10
        }
      ]
    };
  }

  if (wantSafety) {
    merged[MANAGED_SAFETY_KEY] = {
      enabled: true,
      PreToolUse: [
        {
          matcher: '*',
          hooks: [
            {
              type: 'command',
              command: buildSafetyGuardCommand(
                nodeExecPath,
                scripts.safetyGuardScriptPath,
                safetyMode
              ),
              timeout: 10
            }
          ]
        }
      ]
    };
  }

  const serialized = `${JSON.stringify(merged, null, 2)}\n`;
  const changed = !readRes.exists || readRes.corrupt || readRes.raw !== serialized;

  if (changed) {
    if (readRes.exists && !backupPath) {
      backupPath = backupHooksFile(hooksFilePath, 'agyplus.bak');
    }
    writeFileAtomicSync(hooksFilePath, serialized);
  }

  return {
    ok: true,
    changed,
    hooksFilePath,
    backupPath,
    status: getHostHooksStatus(options)
  };
}

module.exports = {
  MANAGED_REHYDRATE_KEY,
  MANAGED_SAFETY_KEY,
  VALID_SAFETY_MODES,
  resolveHooksFilePath,
  resolveHookScriptPaths,
  normalizeSafetyHookMode,
  isManagedRehydrateHandler,
  isManagedSafetyHandler,
  getHostHooksStatus,
  syncHostHooks
};
