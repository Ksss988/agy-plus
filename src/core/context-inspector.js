const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ALLOWED_CONTEXT_EXTENSIONS = new Set(['.md', '.json', '.txt']);
const MAX_READ_BYTES = 1024 * 1024; // 1 MB hard cap
const MAX_REGISTRY_ENTRIES = 1000;
const ITEM_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_SCAN_DEPTH = 4;
const MAX_FILES_PER_ROOT = 200;

const OAUTH_CLIENT_SECRET_PREFIX = ['GOCS', 'PX-'].join('');

const SENSITIVE_KEY_RE =
  /(?:^|[_-])(?:api[_-]?key|apikey|secret|client[_-]?secret|token|access[_-]?token|refresh[_-]?token|id[_-]?token|auth[_-]?token|bearer|password|passwd|pwd|authorization|credential|credentials|private[_-]?key|signing[_-]?key|encryption[_-]?key|master[_-]?key|session[_-]?secret|cookie|webhook[_-]?secret|x[_-]?api[_-]?key|pat|jwt|key|auth)$/i;

const SENSITIVE_KEY_CONTAINS_RE =
  /(?:apikey|api_key|api-key|secret|password|passwd|private_key|private-key|access_token|refresh_token|bearer|authorization|credential|client_secret|signing_key|webhook_secret|x-api-key|x_api_key)/i;

const NON_SECRET_KEY_ALLOWLIST = new Set([
  'key',
  'hotkey',
  'shortcutkey',
  'primarykey',
  'sortkey',
  'cachekey',
  'pricingkey',
  'datekey',
  'modelkey',
  'command',
  'type',
  'transport',
  'name',
  'description',
  'version',
  'enabled',
  'disabled'
]);

const contextItemRegistry = new Map();

function normalizeForPrefixCheck(p) {
  const cleaned = path.resolve(p).replace(/[\\/]+$/, '');
  return process.platform === 'win32' ? cleaned.toLowerCase() : cleaned;
}

function isRealPathWithinRoot(targetPath, rootPath) {
  try {
    const realRoot = fs.realpathSync(path.resolve(rootPath));
    const realTarget = fs.realpathSync(path.resolve(targetPath));
    const normRoot = normalizeForPrefixCheck(realRoot);
    const normTarget = normalizeForPrefixCheck(realTarget);
    if (normTarget === normRoot) return true;
    return normTarget.startsWith(`${normRoot}${path.sep}`);
  } catch {
    return false;
  }
}

function pruneExpiredRegistry(now = Date.now()) {
  for (const [id, entry] of contextItemRegistry.entries()) {
    if (!entry || now - entry.createdAt > ITEM_TTL_MS) {
      contextItemRegistry.delete(id);
    }
  }
  while (contextItemRegistry.size >= MAX_REGISTRY_ENTRIES) {
    const oldestKey = contextItemRegistry.keys().next().value;
    if (!oldestKey) break;
    contextItemRegistry.delete(oldestKey);
  }
}

function registerContextItem(record) {
  const now = Date.now();
  pruneExpiredRegistry(now);
  const itemId = crypto.randomBytes(16).toString('hex');
  contextItemRegistry.set(itemId, {
    ...record,
    itemId,
    createdAt: now
  });
  return itemId;
}

function sanitizeHomeDisplayPath(fullPath, homeDir) {
  if (!fullPath) return '';
  const home = homeDir || os.homedir();
  const normFull = fullPath.replace(/\\/g, '/');
  const normHome = home.replace(/\\/g, '/').replace(/\/+$/, '');
  if (normHome) {
    if (process.platform === 'win32') {
      if (normFull.toLowerCase().startsWith(`${normHome.toLowerCase()}/`)) {
        return `~${normFull.slice(normHome.length)}`;
      }
    } else if (normFull.startsWith(`${normHome}/`)) {
      return `~${normFull.slice(normHome.length)}`;
    }
  }
  return path.basename(fullPath);
}

function isLikelySensitiveKey(keyName) {
  const raw = String(keyName || '').trim();
  if (!raw) return false;
  const lower = raw.toLowerCase();
  if (NON_SECRET_KEY_ALLOWLIST.has(lower)) return false;
  if (SENSITIVE_KEY_CONTAINS_RE.test(raw)) return true;
  if (SENSITIVE_KEY_RE.test(raw)) return true;
  // Uppercase env var names like OPENAI_API_KEY, GITHUB_TOKEN, SLACK_BOT_TOKEN, DB_PASS
  if (/^[A-Z0-9_]+$/.test(raw) && /(?:KEY|TOKEN|SECRET|PASS|PWD|AUTH|CRED|COOKIE|CERT|DSN)$/.test(raw)) {
    return true;
  }
  return false;
}

function redactInlineSecretPatterns(str) {
  let out = String(str);
  let hits = 0;
  const replaceWithCount = (regex, replacement) => {
    out = out.replace(regex, (...args) => {
      hits += 1;
      if (typeof replacement === 'function') return replacement(...args);
      return replacement;
    });
  };

  replaceWithCount(
    /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
    '[REDACTED_PRIVATE_KEY]'
  );
  replaceWithCount(
    new RegExp(`${OAUTH_CLIENT_SECRET_PREFIX}[A-Za-z0-9_-]{8,}`, 'g'),
    '[REDACTED]'
  );
  replaceWithCount(/\b(?:ya29\.[A-Za-z0-9._-]{12,}|1\/\/[A-Za-z0-9._-]{12,})\b/g, '[REDACTED]');
  replaceWithCount(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED]');
  replaceWithCount(/\b(?:sk|pk|rk)-(?:proj-|live-|test-)?[A-Za-z0-9_-]{12,}\b/g, '[REDACTED]');
  replaceWithCount(/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{16,}\b/g, '[REDACTED]');
  replaceWithCount(/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, '[REDACTED]');
  replaceWithCount(/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g, '[REDACTED]');
  replaceWithCount(/\bAKIA[0-9A-Z]{16}\b/g, '[REDACTED]');
  replaceWithCount(/\b(Bearer\s+)[A-Za-z0-9._~+/-]{8,}=*/gi, (_m, prefix) => `${prefix}[REDACTED]`);
  replaceWithCount(/\b(Basic\s+)[A-Za-z0-9+/=]{10,}/gi, (_m, prefix) => `${prefix}[REDACTED]`);
  replaceWithCount(
    /([?&](?:api[_-]?key|token|access_token|secret|key|auth)=)([^&\s"']+)/gi,
    (_m, prefix) => `${prefix}[REDACTED]`
  );
  replaceWithCount(
    /(--?(?:api[_-]?key|token|secret|password|auth)\s*[= ]\s*)([^\s"']+)/gi,
    (_m, prefix) => `${prefix}[REDACTED]`
  );
  replaceWithCount(
    /([a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:)([^/\s@]+)(@)/gi,
    (_m, p1, _secret, p3) => `${p1}[REDACTED]${p3}`
  );

  return { text: out, count: hits };
}

function redactJsonValueRecursive(val, parentKey, counter) {
  if (val === null || val === undefined) return val;
  if (Array.isArray(val)) {
    return val.map((item) => redactJsonValueRecursive(item, '', counter));
  }
  if (typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (isLikelySensitiveKey(k)) {
        if (typeof v === 'string' && v.trim() && v !== '[REDACTED]') {
          counter.count += 1;
          out[k] = '[REDACTED]';
          continue;
        }
        if (typeof v === 'number') {
          counter.count += 1;
          out[k] = '[REDACTED]';
          continue;
        }
      }
      out[k] = redactJsonValueRecursive(v, k, counter);
    }
    return out;
  }
  if (typeof val === 'string') {
    if (parentKey && isLikelySensitiveKey(parentKey) && val.trim() && val !== '[REDACTED]') {
      counter.count += 1;
      return '[REDACTED]';
    }
    const inlineRes = redactInlineSecretPatterns(val);
    if (inlineRes.count > 0) {
      counter.count += inlineRes.count;
      return inlineRes.text;
    }
    return val;
  }
  return val;
}

function redactJsonContent(rawText) {
  const text = String(rawText || '');
  if (!text.trim()) return { content: text, redacted: false, redactedCount: 0 };
  const counter = { count: 0 };
  try {
    const parsed = JSON.parse(text);
    const sanitized = redactJsonValueRecursive(parsed, '', counter);
    return {
      content: JSON.stringify(sanitized, null, 2),
      redacted: counter.count > 0,
      redactedCount: counter.count
    };
  } catch {
    // Fallback regex redaction for truncated or non-strict JSON
    let fallbackText = text;
    fallbackText = fallbackText.replace(
      /("([^"\\]{1,120})"\s*:\s*")([^"\\]*(?:\\.[^"\\]*)*)(")/g,
      (full, prefix, keyName, value, suffix) => {
        if (isLikelySensitiveKey(keyName) && value.trim() && value !== '[REDACTED]') {
          counter.count += 1;
          return `${prefix}[REDACTED]${suffix}`;
        }
        return full;
      }
    );
    const inlineRes = redactInlineSecretPatterns(fallbackText);
    counter.count += inlineRes.count;
    return {
      content: inlineRes.text,
      redacted: counter.count > 0,
      redactedCount: counter.count
    };
  }
}

function scanSingleAllowedFile({
  filePath,
  allowedRoot,
  category,
  scope,
  sourceLabel,
  displayPrefix,
  seenRealPaths,
  bucket
}) {
  if (!filePath || !allowedRoot) return;
  const rawExt = path.extname(filePath).toLowerCase();
  if (!ALLOWED_CONTEXT_EXTENSIONS.has(rawExt)) return;

  let realPath = '';
  let stat = null;
  try {
    if (!fs.existsSync(filePath)) return;
    realPath = fs.realpathSync(filePath);
    if (!isRealPathWithinRoot(realPath, allowedRoot)) return;
    stat = fs.statSync(realPath);
  } catch {
    return;
  }

  if (!stat || !stat.isFile()) return;
  const realExt = path.extname(realPath).toLowerCase();
  if (!ALLOWED_CONTEXT_EXTENSIONS.has(realExt)) return;

  const dedupeKey = process.platform === 'win32' ? realPath.toLowerCase() : realPath;
  if (seenRealPaths.has(dedupeKey)) return;
  seenRealPaths.add(dedupeKey);

  const fileName = path.basename(realPath);
  const displayPath = displayPrefix ? `${displayPrefix}/${fileName}` : fileName;

  const itemId = registerContextItem({
    originalPath: path.resolve(filePath),
    realPath,
    allowedRoot: path.resolve(allowedRoot),
    category,
    scope,
    sourceLabel,
    name: fileName,
    displayPath,
    ext: realExt,
    size: stat.size || 0,
    mtimeMs: Math.round(stat.mtimeMs || 0)
  });

  bucket.push({
    itemId,
    name: fileName,
    displayPath,
    category,
    scope,
    sourceLabel,
    ext: realExt,
    size: stat.size || 0,
    mtimeMs: Math.round(stat.mtimeMs || 0)
  });
}

function scanAllowedDirectory({
  rootDir,
  allowedRoot,
  defaultCategory,
  scope,
  sourceLabel,
  displayPrefix,
  classifyFile,
  seenRealPaths,
  groups
}) {
  if (!rootDir || !fs.existsSync(rootDir)) return;
  let realRoot = '';
  try {
    realRoot = fs.realpathSync(rootDir);
    if (!fs.statSync(realRoot).isDirectory()) return;
    if (!isRealPathWithinRoot(realRoot, allowedRoot)) return;
  } catch {
    return;
  }

  const visitedDirs = new Set();
  let scannedCount = 0;

  const walk = (dirPath, depth) => {
    if (depth > MAX_SCAN_DEPTH || scannedCount >= MAX_FILES_PER_ROOT) return;
    let realDir = '';
    try {
      realDir = fs.realpathSync(dirPath);
      if (!isRealPathWithinRoot(realDir, allowedRoot)) return;
    } catch {
      return;
    }
    const dirKey = process.platform === 'win32' ? realDir.toLowerCase() : realDir;
    if (visitedDirs.has(dirKey)) return;
    visitedDirs.add(dirKey);

    let entries = [];
    try {
      entries = fs.readdirSync(dirPath, { withFileTypes: true });
    } catch {
      return;
    }

    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      if (scannedCount >= MAX_FILES_PER_ROOT) break;
      if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
      const fullPath = path.join(dirPath, entry.name);
      let st = null;
      try {
        st = fs.lstatSync(fullPath);
      } catch {
        continue;
      }

      if (st.isSymbolicLink()) {
        // Resolve symlink target strictly; skip any symlink escaping allowedRoot
        let targetReal = '';
        let targetStat = null;
        try {
          targetReal = fs.realpathSync(fullPath);
          if (!isRealPathWithinRoot(targetReal, allowedRoot)) continue;
          targetStat = fs.statSync(targetReal);
        } catch {
          continue;
        }
        if (targetStat.isDirectory()) {
          walk(fullPath, depth + 1);
          continue;
        }
        if (!targetStat.isFile()) continue;
      } else if (st.isDirectory()) {
        walk(fullPath, depth + 1);
        continue;
      } else if (!st.isFile()) {
        continue;
      }

      const ext = path.extname(entry.name).toLowerCase();
      if (!ALLOWED_CONTEXT_EXTENSIONS.has(ext)) continue;

      let realFile = '';
      let fileStat = null;
      try {
        realFile = fs.realpathSync(fullPath);
        if (!isRealPathWithinRoot(realFile, allowedRoot)) continue;
        fileStat = fs.statSync(realFile);
      } catch {
        continue;
      }
      if (!fileStat.isFile()) continue;
      const realExt = path.extname(realFile).toLowerCase();
      if (!ALLOWED_CONTEXT_EXTENSIONS.has(realExt)) continue;

      const dedupeKey = process.platform === 'win32' ? realFile.toLowerCase() : realFile;
      if (seenRealPaths.has(dedupeKey)) continue;
      seenRealPaths.add(dedupeKey);
      scannedCount += 1;

      const relPath = path.relative(realRoot, realFile).replace(/\\/g, '/');
      const category =
        typeof classifyFile === 'function' ? classifyFile(relPath, entry.name) : defaultCategory;
      const targetBucket = groups[category] || groups.rules;
      const displayPath = displayPrefix ? `${displayPrefix}/${relPath}` : relPath;

      // For skills/<skillName>/SKILL.md, present skillName nicely as item name
      let itemName = entry.name;
      if (category === 'skills' && /^skill\.md$/i.test(entry.name)) {
        const parentDir = path.basename(path.dirname(realFile));
        if (parentDir && parentDir.toLowerCase() !== 'skills') {
          itemName = `${parentDir}/${entry.name}`;
        }
      }

      const itemId = registerContextItem({
        originalPath: path.resolve(fullPath),
        realPath: realFile,
        allowedRoot: path.resolve(allowedRoot),
        category,
        scope,
        sourceLabel,
        name: itemName,
        displayPath,
        ext: realExt,
        size: fileStat.size || 0,
        mtimeMs: Math.round(fileStat.mtimeMs || 0)
      });

      targetBucket.push({
        itemId,
        name: itemName,
        displayPath,
        category,
        scope,
        sourceLabel,
        ext: realExt,
        size: fileStat.size || 0,
        mtimeMs: Math.round(fileStat.mtimeMs || 0)
      });
    }
  };

  walk(rootDir, 0);
}

function inspectActiveContext(workspacePath = '', options = {}) {
  const homeDir = options.homeDir ? path.resolve(options.homeDir) : os.homedir();
  const geminiRoot = options.geminiDir
    ? path.resolve(options.geminiDir)
    : path.join(homeDir, '.gemini');
  const configRoot = path.join(geminiRoot, 'config');
  const antigravityRoot = options.antigravityDir
    ? path.resolve(options.antigravityDir)
    : path.join(geminiRoot, 'antigravity');

  const groups = {
    rules: [],
    skills: [],
    mcp: []
  };
  const seenRealPaths = new Set();

  // 1. Global Rules: ~/.gemini/config/rules + ~/.gemini/config/GEMINI.md
  const globalRulesDir = path.join(configRoot, 'rules');
  scanAllowedDirectory({
    rootDir: globalRulesDir,
    allowedRoot: globalRulesDir,
    defaultCategory: 'rules',
    scope: 'global',
    sourceLabel: 'Global Rules',
    displayPrefix: '~/.gemini/config/rules',
    seenRealPaths,
    groups
  });
  scanSingleAllowedFile({
    filePath: path.join(configRoot, 'GEMINI.md'),
    allowedRoot: configRoot,
    category: 'rules',
    scope: 'global',
    sourceLabel: 'Global Rules',
    displayPrefix: '~/.gemini/config',
    seenRealPaths,
    bucket: groups.rules
  });

  // 2. Global Skills: ~/.gemini/config/skills
  const globalSkillsDir = path.join(configRoot, 'skills');
  scanAllowedDirectory({
    rootDir: globalSkillsDir,
    allowedRoot: globalSkillsDir,
    defaultCategory: 'skills',
    scope: 'global',
    sourceLabel: 'Global Skills',
    displayPrefix: '~/.gemini/config/skills',
    seenRealPaths,
    groups
  });

  // 3. Global MCP Configs: ~/.gemini/antigravity/mcp_config.json & ~/.gemini/config/mcp_config.json
  scanSingleAllowedFile({
    filePath: path.join(antigravityRoot, 'mcp_config.json'),
    allowedRoot: antigravityRoot,
    category: 'mcp',
    scope: 'global',
    sourceLabel: 'Global MCP',
    displayPrefix: '~/.gemini/antigravity',
    seenRealPaths,
    bucket: groups.mcp
  });
  scanSingleAllowedFile({
    filePath: path.join(configRoot, 'mcp_config.json'),
    allowedRoot: configRoot,
    category: 'mcp',
    scope: 'global',
    sourceLabel: 'Global MCP',
    displayPrefix: '~/.gemini/config',
    seenRealPaths,
    bucket: groups.mcp
  });

  // 4. Workspace Context: <workspacePath>/AGENTS.md and <workspacePath>/.agents/
  let resolvedWorkspace = '';
  const rawWs = String(workspacePath || '').trim();
  if (rawWs) {
    try {
      const wsReal = fs.realpathSync(path.resolve(rawWs));
      if (fs.statSync(wsReal).isDirectory()) {
        resolvedWorkspace = wsReal;
        scanSingleAllowedFile({
          filePath: path.join(wsReal, 'AGENTS.md'),
          allowedRoot: wsReal,
          category: 'rules',
          scope: 'workspace',
          sourceLabel: 'Workspace Instructions',
          displayPrefix: path.basename(wsReal),
          seenRealPaths,
          bucket: groups.rules
        });

        const wsAgentsDir = path.join(wsReal, '.agents');
        scanAllowedDirectory({
          rootDir: wsAgentsDir,
          allowedRoot: wsReal,
          defaultCategory: 'rules',
          scope: 'workspace',
          sourceLabel: 'Workspace .agents',
          displayPrefix: `${path.basename(wsReal)}/.agents`,
          classifyFile: (relPath, fileName) => {
            const lowerRel = relPath.toLowerCase();
            const lowerName = fileName.toLowerCase();
            if (lowerRel.startsWith('skills/') || lowerName === 'skill.md') return 'skills';
            if (lowerName.includes('mcp') && lowerName.endsWith('.json')) return 'mcp';
            return 'rules';
          },
          seenRealPaths,
          groups
        });

        scanSingleAllowedFile({
          filePath: path.join(wsReal, '.mcp.json'),
          allowedRoot: wsReal,
          category: 'mcp',
          scope: 'workspace',
          sourceLabel: 'Workspace MCP',
          displayPrefix: path.basename(wsReal),
          seenRealPaths,
          bucket: groups.mcp
        });
      }
    } catch {}
  }

  return {
    ok: true,
    scannedAt: Date.now(),
    workspaceName: resolvedWorkspace ? path.basename(resolvedWorkspace) : '',
    workspaceDisplayPath: resolvedWorkspace ? sanitizeHomeDisplayPath(resolvedWorkspace, homeDir) : '',
    counts: {
      rules: groups.rules.length,
      skills: groups.skills.length,
      mcp: groups.mcp.length,
      total: groups.rules.length + groups.skills.length + groups.mcp.length
    },
    groups,
    rules: groups.rules,
    skills: groups.skills,
    mcp: groups.mcp
  };
}

function readContextItemById(itemId) {
  const id = String(itemId || '').trim();
  if (!id || !/^[a-f0-9]{16,64}$/i.test(id)) {
    return {
      ok: false,
      code: 'INVALID_ID',
      error: 'Invalid context itemId'
    };
  }

  pruneExpiredRegistry(Date.now());
  const entry = contextItemRegistry.get(id);
  if (!entry) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      error: 'Context item not found or expired'
    };
  }

  // Re-verify realpathSync against whitelisted root at read time (prevents symlink/junction TOCTOU escape)
  let currentReal = '';
  let stat = null;
  try {
    currentReal = fs.realpathSync(entry.originalPath);
    if (!isRealPathWithinRoot(currentReal, entry.allowedRoot)) {
      contextItemRegistry.delete(id);
      return {
        ok: false,
        code: 'ACCESS_DENIED',
        error: 'Target path escaped whitelisted context root'
      };
    }
    stat = fs.statSync(currentReal);
  } catch {
    return {
      ok: false,
      code: 'NOT_FOUND',
      error: 'Context file is no longer accessible'
    };
  }

  if (!stat.isFile()) {
    return {
      ok: false,
      code: 'ACCESS_DENIED',
      error: 'Context target is not a regular file'
    };
  }

  const ext = path.extname(currentReal).toLowerCase();
  if (!ALLOWED_CONTEXT_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      code: 'UNSUPPORTED_EXTENSION',
      error: 'File extension is not permitted for context inspection'
    };
  }

  const totalSize = stat.size || 0;
  const bytesToRead = Math.min(totalSize, MAX_READ_BYTES);
  const truncated = totalSize > MAX_READ_BYTES;

  let rawText = '';
  let readBytes = 0;
  let fd = null;
  try {
    fd = fs.openSync(currentReal, 'r');
    const buf = Buffer.alloc(bytesToRead);
    if (bytesToRead > 0) {
      readBytes = fs.readSync(fd, buf, 0, bytesToRead, 0);
    }
    rawText = buf.subarray(0, readBytes).toString('utf8');
  } catch {
    return {
      ok: false,
      code: 'READ_ERROR',
      error: 'Failed to read context file'
    };
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {}
    }
  }

  let content = rawText;
  let redacted = false;
  let redactedCount = 0;

  if (ext === '.json') {
    const redRes = redactJsonContent(rawText);
    content = redRes.content;
    redacted = redRes.redacted;
    redactedCount = redRes.redactedCount;
  }

  return {
    ok: true,
    itemId: id,
    name: entry.name,
    displayPath: entry.displayPath,
    category: entry.category,
    scope: entry.scope,
    sourceLabel: entry.sourceLabel,
    ext,
    size: totalSize,
    readBytes,
    mtimeMs: Math.round(stat.mtimeMs || 0),
    truncated,
    redacted,
    redactedCount,
    content
  };
}

function clearContextInspectorRegistry() {
  contextItemRegistry.clear();
}

function getContextInspectorRegistrySize() {
  pruneExpiredRegistry(Date.now());
  return contextItemRegistry.size;
}

module.exports = {
  ALLOWED_CONTEXT_EXTENSIONS,
  MAX_READ_BYTES,
  ITEM_TTL_MS,
  inspectActiveContext,
  readContextItemById,
  redactJsonContent,
  isRealPathWithinRoot,
  clearContextInspectorRegistry,
  getContextInspectorRegistrySize
};
