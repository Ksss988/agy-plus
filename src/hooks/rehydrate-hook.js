#!/usr/bin/env node
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');

const MAX_INJECT_BYTES = 40 * 1024;
const DEFAULT_SOFT_BUDGET_MS = 6000;
const MAX_STATE_FILES = 200;
const MAX_RECENT_GOALS = 5;
const MAX_RECENT_FILES = 36;
const MAX_SPEC_REFS = 20;
const OAUTH_CLIENT_SECRET_PREFIX = ['GOCS', 'PX-'].join('');

const SENSITIVE_PATH_PATTERNS = [
  /(?:^|[\\/])\.env(?:\.[^\\/]+)?$/i,
  /\.env$/i,
  /(?:^|[\\/])\.ssh(?:[\\/]|$)/i,
  /(?:^|[\\/])id_(?:rsa|dsa|ecdsa|ed25519)(?:\.[^\\/]+)?$/i,
  /\.(?:pem|key|p12|pfx|jks|kdbx|ppk)$/i,
  /(?:^|[\\/])(?:keychain|credentials|secrets?)(?:\.[^\\/]+)?$/i,
  /keychain/i,
  /credentials/i,
  /(?:^|[\\/])\.(?:aws|gnupg|kube|npmrc|netrc|pypirc|docker)(?:[\\/]|$)/i,
  /(?:^|[\\/])\.(?:vault-key|bridge-token|oauth-recovery(?:\.enc)?)$/i,
  /(?:^|[\\/])(?:accounts\.json|antigravity-oauth-token|jetski-standalone-oauth-token)$/i,
  /(?:^|[\\/])(?:shadow|gshadow|master\.passwd|ntds\.dit|SAM)$/i
];

const SPEC_OR_SKILL_RE =
  /(?:^|[\\/])(?:SKILL\.md|AGENTS\.md|GEMINI\.md|RULES\.md|PRD\.md|ARCHITECTURE\.md|DESIGN\.md|TASKS\.md|PROGRESS\.md|PLAN\.md|SPEC\.md|CLAUDE\.md|implementation_plan\.md|task\.md|walkthrough\.md)$/i;

const SPEC_DIR_RE = /(?:^|[\\/])(?:\.agents|\.agent|skills|rules|docs)[\\/][^\\/]+\.(?:md|txt|json)$/i;

const READ_TOOLS = new Set([
  'read_file',
  'view_file',
  'view_file_outline',
  'view_code_item',
  'read_resource'
]);

const WRITE_TOOLS = new Set([
  'write_file',
  'edit_file',
  'write_to_file',
  'replace_file_content',
  'multi_replace_file_content',
  'create_file',
  'delete_file',
  'move_file'
]);

function getHookStateDir(overrideDir) {
  const custom = String(overrideDir || process.env.AGYPLUS_HOOK_STATE_DIR || '').trim();
  if (custom) return path.resolve(custom);
  return path.join(os.homedir(), '.gemini', 'antigravity', 'agyplus-hook-state');
}

function computeDigest(text) {
  const input = Buffer.isBuffer(text) ? text : Buffer.from(String(text || ''), 'utf8');
  try {
    return crypto.createHash('blake2s256').update(input).digest('hex');
  } catch {
    return crypto.createHash('sha256').update(input).digest('hex');
  }
}

function sha256Short(text, len = 24) {
  return crypto.createHash('sha256').update(String(text || ''), 'utf8').digest('hex').slice(0, len);
}

function isSensitiveFilePath(rawPath) {
  const cleaned = String(rawPath || '').trim();
  if (!cleaned) return false;
  const normalized = cleaned.replace(/\\/g, '/');
  for (const re of SENSITIVE_PATH_PATTERNS) {
    if (re.test(normalized) || re.test(cleaned)) return true;
  }
  return false;
}

function redactSensitiveText(input) {
  let text = String(input == null ? '' : input);
  if (!text) return '';

  text = text.replace(
    /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
    '[REDACTED_PRIVATE_KEY]'
  );
  text = text.replace(
    new RegExp(`${OAUTH_CLIENT_SECRET_PREFIX}[A-Za-z0-9_-]{8,}`, 'g'),
    '[REDACTED_OAUTH_SECRET]'
  );
  text = text
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, 'AIza[REDACTED]')
    .replace(/\bya29\.[A-Za-z0-9._-]{16,}/g, 'ya29.[REDACTED]')
    .replace(/1\/\/[A-Za-z0-9._-]{16,}/g, '1//[REDACTED]')
    .replace(/\bsk-(?:ant-|proj-|live-|test-)?[A-Za-z0-9_-]{12,}/g, 'sk-[REDACTED]')
    .replace(/\bgh[pousr]_[A-Za-z0-9_]{16,}\b/g, 'gh_[REDACTED]')
    .replace(/\bgithub_pat_[A-Za-z0-9_]{16,}\b/g, 'github_pat_[REDACTED]')
    .replace(/\bglpat-[A-Za-z0-9_-]{16,}\b/g, 'glpat-[REDACTED]')
    .replace(/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g, 'xox-[REDACTED]')
    .replace(/\bAKIA[0-9A-Z]{16}\b/g, 'AKIA[REDACTED]')
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[REDACTED_JWT]')
    .replace(/\b(Bearer\s+)[A-Za-z0-9._~+/-]{12,}=*/gi, '$1[REDACTED]')
    .replace(/\b(Basic\s+)[A-Za-z0-9+/=]{12,}/gi, '$1[REDACTED]')
    .replace(
      /(\b(?:api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|private[_-]?key|webhook[_-]?secret|auth[_-]?token|x-agyplus-token|password|passwd|secret)\s*[:=]\s*["']?)([^\s"',;}{`]{6,})(["']?)/gi,
      '$1[REDACTED]$3'
    )
    .replace(/([?&](?:token|key|secret|access_token|api_key|sign)=)[^&\s"'`]+/gi, '$1[REDACTED]');

  return text;
}

function isSafeConversationId(convoId) {
  const id = String(convoId || '').trim();
  if (!id || id.length > 256) return false;
  if (id.includes('..') || id.includes('\0') || /[<>:"|?*]/.test(id)) return false;
  return /^[A-Za-z0-9_./@-]+$/.test(id);
}

function resolveTranscriptPaths(payload = {}) {
  const candidates = [];

  const explicitTranscript = String(payload.transcriptPath || '').trim();
  if (explicitTranscript) {
    candidates.push(path.resolve(explicitTranscript));
  }

  const artifactDir = String(payload.artifactDirectoryPath || '').trim();
  if (artifactDir) {
    candidates.push(path.resolve(artifactDir, '.system_generated', 'logs', 'transcript.jsonl'));
  }

  const convoId = String(payload.conversationId || '').trim();
  if (isSafeConversationId(convoId)) {
    const home = os.homedir();
    const parts = convoId.split('/').filter(Boolean);
    for (const product of ['antigravity', 'antigravity-cli', 'antigravity-ide']) {
      const brainRoot = path.resolve(home, '.gemini', product, 'brain');
      const convoDir = path.resolve(brainRoot, ...parts);
      const prefix = brainRoot.endsWith(path.sep) ? brainRoot : brainRoot + path.sep;
      if (convoDir.startsWith(prefix)) {
        candidates.push(path.join(convoDir, '.system_generated', 'logs', 'transcript.jsonl'));
      }
    }
  }

  let transcriptPath = '';
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        transcriptPath = candidate;
        break;
      }
    } catch {}
  }

  if (!transcriptPath) {
    return { transcriptPath: '', fullTranscriptPath: '' };
  }

  const dir = path.dirname(transcriptPath);
  const fullCandidate = path.join(dir, 'transcript_full.jsonl');
  let fullTranscriptPath = transcriptPath;
  try {
    if (fs.existsSync(fullCandidate) && fs.statSync(fullCandidate).isFile()) {
      fullTranscriptPath = fullCandidate;
    }
  } catch {}

  return { transcriptPath, fullTranscriptPath };
}

function getStateFilePath(stateDir, conversationKey) {
  return path.join(stateDir, `rehydrate-${sha256Short(conversationKey, 24)}.json`);
}

function readHookState(stateFile) {
  try {
    if (!fs.existsSync(stateFile)) return null;
    const raw = fs.readFileSync(stateFile, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function pruneOldStateFiles(stateDir) {
  try {
    const entries = fs
      .readdirSync(stateDir, { withFileTypes: true })
      .filter((e) => e.isFile() && /^rehydrate-[0-9a-f]+\.json$/i.test(e.name));
    if (entries.length <= MAX_STATE_FILES) return;
    const withMtime = entries
      .map((e) => {
        const full = path.join(stateDir, e.name);
        let mtimeMs = 0;
        try {
          mtimeMs = fs.statSync(full).mtimeMs || 0;
        } catch {}
        return { full, mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
    for (const stale of withMtime.slice(MAX_STATE_FILES)) {
      try {
        fs.unlinkSync(stale.full);
      } catch {}
    }
  } catch {}
}

function writeHookStateAtomic(stateDir, stateFile, stateObj) {
  try {
    fs.mkdirSync(stateDir, { recursive: true });
    const tmp = `${stateFile}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(stateObj), { encoding: 'utf8', mode: 0o600 });
    try {
      fs.renameSync(tmp, stateFile);
    } catch {
      fs.copyFileSync(tmp, stateFile);
      try {
        fs.unlinkSync(tmp);
      } catch {}
    }
    pruneOldStateFiles(stateDir);
  } catch {}
}

function scanTranscriptDeltaForCheckpoint(transcriptPath, prevState) {
  let stat;
  try {
    stat = fs.statSync(transcriptPath);
  } catch {
    return { hasNewCheckpoint: false, size: 0, mtimeMs: 0, latestCheckpoint: null };
  }

  const size = Number(stat.size) || 0;
  const mtimeMs = Number(stat.mtimeMs) || 0;

  if (
    prevState &&
    Number(prevState.lastSize) === size &&
    Math.abs(Number(prevState.lastMtimeMs || 0) - mtimeMs) < 1
  ) {
    return { hasNewCheckpoint: false, size, mtimeMs, latestCheckpoint: null };
  }

  let startOffset = Number(prevState?.lastOffset) || 0;
  if (startOffset < 0 || startOffset > size) {
    startOffset = 0;
  }

  const bytesToRead = size - startOffset;
  if (bytesToRead <= 0) {
    return { hasNewCheckpoint: false, size, mtimeMs, latestCheckpoint: null };
  }

  // Fast bounded tail scan for delta (cap delta window to 4 MiB on initial catch-up)
  const MAX_DELTA_READ = 4 * 1024 * 1024;
  const readFrom = bytesToRead > MAX_DELTA_READ ? size - MAX_DELTA_READ : startOffset;
  const readLen = size - readFrom;

  let fd = null;
  let chunkText = '';
  try {
    fd = fs.openSync(transcriptPath, 'r');
    const buf = Buffer.allocUnsafe(readLen);
    const actualRead = fs.readSync(fd, buf, 0, readLen, readFrom);
    chunkText = buf.subarray(0, actualRead).toString('utf8');
  } catch {
    return { hasNewCheckpoint: false, size, mtimeMs, latestCheckpoint: null };
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {}
    }
  }

  // Millisecond fast-path: if CHECKPOINT literal is absent in the delta, exit immediately
  if (!chunkText.includes('CHECKPOINT')) {
    return { hasNewCheckpoint: false, size, mtimeMs, latestCheckpoint: null };
  }

  let latestCheckpoint = null;
  const lines = chunkText.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line || line[0] !== '{' || !line.includes('CHECKPOINT')) continue;
    let row;
    try {
      row = JSON.parse(line);
    } catch {
      continue;
    }
    const rowType = String(row.type || row.step_type || '').toUpperCase();
    if (rowType === 'CHECKPOINT' || rowType === 'CORTEX_STEP_TYPE_CHECKPOINT') {
      const stepIndex = Number.isFinite(Number(row.step_index ?? row.stepIndex))
        ? Number(row.step_index ?? row.stepIndex)
        : -1;
      const content = String(row.content || row.summary || '');
      const createdAt = String(row.created_at || row.timestamp || '');
      const hash = computeDigest(`${stepIndex}|${createdAt}|${content.slice(0, 512)}`);
      latestCheckpoint = { stepIndex, createdAt, hash };
    }
  }

  if (!latestCheckpoint) {
    return { hasNewCheckpoint: false, size, mtimeMs, latestCheckpoint: null };
  }

  const prevIdx = Number.isFinite(Number(prevState?.lastCheckpointIndex))
    ? Number(prevState.lastCheckpointIndex)
    : -1;
  const prevHash = String(prevState?.lastCheckpointHash || '');
  const isNew =
    latestCheckpoint.hash !== prevHash &&
    (latestCheckpoint.stepIndex < 0 || latestCheckpoint.stepIndex > prevIdx || !prevHash);

  return { hasNewCheckpoint: isNew, size, mtimeMs, latestCheckpoint };
}

function normalizePathForDisplay(rawPath, workspacePaths = []) {
  const cleaned = String(rawPath || '').trim().replace(/^["']|["']$/g, '');
  if (!cleaned) return '';
  if (isSensitiveFilePath(cleaned)) return '';

  const normalizedTarget = cleaned.replace(/\\/g, '/');
  for (const ws of Array.isArray(workspacePaths) ? workspacePaths : []) {
    const wsNorm = String(ws || '').trim().replace(/\\/g, '/').replace(/\/+$/, '');
    if (!wsNorm) continue;
    const isWin = process.platform === 'win32';
    const cmpTarget = isWin ? normalizedTarget.toLowerCase() : normalizedTarget;
    const cmpWs = isWin ? wsNorm.toLowerCase() : wsNorm;
    if (cmpTarget.startsWith(`${cmpWs}/`)) {
      return normalizedTarget.slice(wsNorm.length + 1);
    }
  }
  const home = os.homedir().replace(/\\/g, '/').replace(/\/+$/, '');
  if (home) {
    const isWin = process.platform === 'win32';
    const cmpTarget = isWin ? normalizedTarget.toLowerCase() : normalizedTarget;
    const cmpHome = isWin ? home.toLowerCase() : home;
    if (cmpTarget.startsWith(`${cmpHome}/`)) {
      return `~/${normalizedTarget.slice(home.length + 1)}`;
    }
  }
  return normalizedTarget;
}

function isWorkspaceOrSpecFile(rawPath, workspacePaths = []) {
  const cleaned = String(rawPath || '').trim();
  if (!cleaned || isSensitiveFilePath(cleaned)) return false;
  if (SPEC_OR_SKILL_RE.test(cleaned) || SPEC_DIR_RE.test(cleaned)) return true;
  const normalizedTarget = cleaned.replace(/\\/g, '/');
  const isWin = process.platform === 'win32';
  const cmpTarget = isWin ? normalizedTarget.toLowerCase() : normalizedTarget;
  for (const ws of Array.isArray(workspacePaths) ? workspacePaths : []) {
    const wsNorm = String(ws || '').trim().replace(/\\/g, '/').replace(/\/+$/, '');
    if (!wsNorm) continue;
    const cmpWs = isWin ? wsNorm.toLowerCase() : wsNorm;
    if (cmpTarget === cmpWs || cmpTarget.startsWith(`${cmpWs}/`)) {
      return true;
    }
  }
  return workspacePaths.length === 0;
}

function extractPathArgsFromToolCall(toolCall) {
  if (!toolCall || typeof toolCall !== 'object') return [];
  const args = toolCall.args && typeof toolCall.args === 'object' ? toolCall.args : toolCall.arguments || {};
  const found = [];
  const keys = ['Path', 'TargetFile', 'AbsolutePath', 'path', 'file_path', 'filePath', 'Destination', 'TargetPath'];
  for (const k of keys) {
    if (typeof args[k] === 'string' && args[k].trim()) {
      found.push(args[k].trim());
    }
  }
  if (Array.isArray(args.Paths)) {
    for (const p of args.Paths) {
      if (typeof p === 'string' && p.trim()) found.push(p.trim());
    }
  }
  return found;
}

function extractSpecMentionsFromText(text, specRefsMap) {
  const src = String(text || '');
  if (!src) return;
  const re =
    /(?:[A-Za-z]:[\\/]|~[\\/]|\/|\.?[\\/])?[\w./\\-]*?(?:SKILL\.md|AGENTS\.md|GEMINI\.md|RULES\.md|PRD\.md|ARCHITECTURE\.md|DESIGN\.md|TASKS\.md|PROGRESS\.md|PLAN\.md|SPEC\.md|implementation_plan\.md|task\.md|walkthrough\.md)\b/gi;
  let m;
  let count = 0;
  while ((m = re.exec(src)) !== null && count < 12) {
    count += 1;
    const candidate = m[0].trim();
    if (!candidate || isSensitiveFilePath(candidate)) continue;
    specRefsMap.set(candidate.toLowerCase(), candidate);
  }
}

function recordFileActivity(filePath, op, workspacePaths, fileMap, specRefsMap) {
  if (!filePath || isSensitiveFilePath(filePath)) return;
  const display = normalizePathForDisplay(filePath, workspacePaths);
  if (!display || isSensitiveFilePath(display)) return;

  if (SPEC_OR_SKILL_RE.test(filePath) || SPEC_DIR_RE.test(filePath)) {
    specRefsMap.set(display.toLowerCase(), display);
  }
  if (!isWorkspaceOrSpecFile(filePath, workspacePaths)) return;

  const key = display.toLowerCase();
  const prev = fileMap.get(key);
  const ops = prev ? new Set(prev.ops) : new Set();
  ops.add(op);
  fileMap.delete(key);
  fileMap.set(key, { path: display, ops });
  if (fileMap.size > MAX_RECENT_FILES * 2) {
    const oldest = fileMap.keys().next().value;
    if (oldest) fileMap.delete(oldest);
  }
}

function extractUserText(row) {
  const raw =
    row.content ??
    row.text ??
    row.message ??
    row.user_input ??
    row.userInput ??
    (Array.isArray(row.parts)
      ? row.parts
          .map((p) => (typeof p === 'string' ? p : p && typeof p.text === 'string' ? p.text : ''))
          .join('\n')
      : '');
  return String(raw || '').trim();
}

async function streamExtractFullTranscript(fullTranscriptPath, workspacePaths, options = {}) {
  const startMs = Number(options.startMs) || Date.now();
  const budgetMs = Math.max(
    300,
    Number(options.budgetMs ?? process.env.AGYPLUS_REHYDRATE_BUDGET_MS) || DEFAULT_SOFT_BUDGET_MS
  );
  const deadlineMs = startMs + budgetMs;

  const userGoals = [];
  const fileMap = new Map();
  const specRefsMap = new Map();
  let linesScanned = 0;
  let budgetExceeded = false;

  if (!fullTranscriptPath || !fs.existsSync(fullTranscriptPath)) {
    return { userGoals, recentFiles: [], specRefs: [], linesScanned: 0, budgetExceeded: false };
  }

  const stream = fs.createReadStream(fullTranscriptPath, { encoding: 'utf8', highWaterMark: 64 * 1024 });
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

  try {
    for await (const rawLine of rl) {
      linesScanned += 1;
      if ((linesScanned & 63) === 0 && Date.now() >= deadlineMs) {
        budgetExceeded = true;
        break;
      }

      const trimmed = rawLine.trim();
      if (!trimmed || trimmed[0] !== '{') continue;

      let row;
      try {
        row = JSON.parse(trimmed);
      } catch {
        continue;
      }

      const rowType = String(row.type || row.step_type || '').toUpperCase();
      const rowSource = String(row.source || '').toUpperCase();

      if (
        rowType === 'USER_INPUT' ||
        rowType === 'CORTEX_STEP_TYPE_USER_INPUT' ||
        (rowSource === 'USER' && rowType !== 'SYSTEM_MESSAGE')
      ) {
        const txt = extractUserText(row);
        if (txt) {
          const cleaned = redactSensitiveText(txt).replace(/\s+/g, ' ').trim();
          if (cleaned) {
            userGoals.push(cleaned.slice(0, 1200));
            extractSpecMentionsFromText(cleaned, specRefsMap);
          }
        }
        continue;
      }

      const toolCalls = Array.isArray(row.tool_calls)
        ? row.tool_calls
        : Array.isArray(row.toolCalls)
          ? row.toolCalls
          : row.toolCall
            ? [row.toolCall]
            : [];

      for (const tc of toolCalls) {
        const toolName = String(tc?.name || tc?.toolName || '').toLowerCase();
        const op = WRITE_TOOLS.has(toolName) ? 'write' : READ_TOOLS.has(toolName) ? 'read' : '';
        const paths = extractPathArgsFromToolCall(tc);
        for (const p of paths) {
          recordFileActivity(p, op || 'ref', workspacePaths, fileMap, specRefsMap);
        }
      }

      if (rowType === 'CHECKPOINT' || rowType === 'CORTEX_STEP_TYPE_CHECKPOINT') {
        const content = String(row.content || '');
        if (content) extractSpecMentionsFromText(content, specRefsMap);
      }
    }
  } catch {
    // Graceful stop on stream abort/close
  } finally {
    try {
      rl.close();
    } catch {}
    try {
      stream.destroy();
    } catch {}
  }

  const recentFiles = Array.from(fileMap.values())
    .slice(-MAX_RECENT_FILES)
    .reverse()
    .map((entry) => ({
      path: entry.path,
      ops: Array.from(entry.ops).sort()
    }));

  const specRefs = Array.from(specRefsMap.values()).slice(-MAX_SPEC_REFS);

  return { userGoals, recentFiles, specRefs, linesScanned, budgetExceeded };
}

function truncateUtf8ToBytes(str, maxBytes) {
  const buf = Buffer.from(String(str || ''), 'utf8');
  if (buf.length <= maxBytes) return String(str || '');
  let end = maxBytes;
  // Walk back past UTF-8 continuation bytes (10xxxxxx) to avoid corrupting multi-byte chars
  while (end > 0 && (buf[end] & 0xc0) === 0x80) {
    end -= 1;
  }
  return buf.subarray(0, end).toString('utf8');
}

function buildRehydrationMessage({
  userGoals = [],
  lastUserInput = '',
  specRefs = [],
  recentFiles = [],
  checkpointStepIndex = -1,
  budgetExceeded = false,
  maxBytes = MAX_INJECT_BYTES
} = {}) {
  const goals = [];
  const seenGoal = new Set();

  const pushGoal = (raw) => {
    const clean = redactSensitiveText(String(raw || '').replace(/\s+/g, ' ').trim());
    if (!clean) return;
    const key = clean.slice(0, 160).toLowerCase();
    if (seenGoal.has(key)) return;
    seenGoal.add(key);
    goals.push(clean);
  };

  if (userGoals.length > 0) {
    // Always preserve initial objective + most recent user goals
    pushGoal(userGoals[0]);
    const tailStart = Math.max(1, userGoals.length - (MAX_RECENT_GOALS - 1));
    for (let i = tailStart; i < userGoals.length; i += 1) {
      pushGoal(userGoals[i]);
    }
  }
  if (lastUserInput) {
    pushGoal(lastUserInput);
  }

  const safeSpecs = specRefs
    .map((p) => redactSensitiveText(p))
    .filter((p) => p && !isSensitiveFilePath(p));

  const safeFiles = recentFiles
    .filter((f) => f && f.path && !isSensitiveFilePath(f.path))
    .map((f) => ({
      path: redactSensitiveText(f.path),
      ops: Array.isArray(f.ops) ? f.ops : []
    }));

  if (goals.length === 0 && safeSpecs.length === 0 && safeFiles.length === 0) {
    return '';
  }

  const sections = [];
  sections.push(
    `[AGY+ Post-Compaction Context Rehydration${checkpointStepIndex >= 0 ? ` · Checkpoint #${checkpointStepIndex}` : ''}]`
  );
  sections.push(
    'Context compaction was detected. The following sanitized working memory was recovered from the session transcript:'
  );

  if (goals.length > 0) {
    sections.push('');
    sections.push('## Recent User Goals');
    for (let i = 0; i < goals.length; i += 1) {
      sections.push(`${i + 1}. ${goals[i]}`);
    }
  }

  if (safeSpecs.length > 0) {
    sections.push('');
    sections.push('## Active SKILL / PLAN / SPEC References');
    for (const ref of safeSpecs) {
      sections.push(`- ${ref}`);
    }
  }

  if (safeFiles.length > 0) {
    sections.push('');
    sections.push('## Recently Accessed Workspace Files');
    for (const item of safeFiles) {
      const tag = item.ops.length > 0 ? `[${item.ops.join('/')}] ` : '';
      sections.push(`- ${tag}${item.path}`);
    }
  }

  if (budgetExceeded) {
    sections.push('');
    sections.push('_Note: Partial transcript recovery completed within the 6s hook latency budget._');
  }

  let body = redactSensitiveText(sections.join('\n'));
  const cap = Math.max(1024, Math.min(MAX_INJECT_BYTES, Number(maxBytes) || MAX_INJECT_BYTES));
  if (Buffer.byteLength(body, 'utf8') > cap) {
    const suffix = '\n... [truncated to 40 KiB AGY+ safety limit]';
    const suffixBytes = Buffer.byteLength(suffix, 'utf8');
    body = truncateUtf8ToBytes(body, Math.max(256, cap - suffixBytes)) + suffix;
  }
  return body;
}

async function processRehydrateEvent(payload, options = {}) {
  const startMs = Date.now();
  if (!payload || typeof payload !== 'object') {
    return {};
  }

  const workspacePaths = Array.isArray(payload.workspacePaths)
    ? payload.workspacePaths
    : payload.cwd
      ? [payload.cwd]
      : [];

  const { transcriptPath, fullTranscriptPath } = resolveTranscriptPaths(payload);
  if (!transcriptPath) {
    return {};
  }

  const stateDir = getHookStateDir(options.stateDir);
  const convoKey = String(payload.conversationId || transcriptPath);
  const stateFile = getStateFilePath(stateDir, convoKey);
  const prevState = readHookState(stateFile);

  const delta = scanTranscriptDeltaForCheckpoint(transcriptPath, prevState);

  if (!delta.hasNewCheckpoint) {
    // Advance cursor on file growth so subsequent turns scan 0 bytes
    if (!prevState || Number(prevState.lastOffset) !== delta.size) {
      writeHookStateAtomic(stateDir, stateFile, {
        conversationId: String(payload.conversationId || ''),
        lastOffset: delta.size,
        lastSize: delta.size,
        lastMtimeMs: delta.mtimeMs,
        lastCheckpointIndex: Number.isFinite(Number(prevState?.lastCheckpointIndex))
          ? Number(prevState.lastCheckpointIndex)
          : -1,
        lastCheckpointHash: String(prevState?.lastCheckpointHash || ''),
        lastInjectedDigest: String(prevState?.lastInjectedDigest || ''),
        updatedAt: Date.now()
      });
    }
    return {};
  }

  const extracted = await streamExtractFullTranscript(fullTranscriptPath, workspacePaths, {
    startMs,
    budgetMs: options.budgetMs
  });

  const message = buildRehydrationMessage({
    userGoals: extracted.userGoals,
    lastUserInput: payload.lastUserInput || '',
    specRefs: extracted.specRefs,
    recentFiles: extracted.recentFiles,
    checkpointStepIndex: delta.latestCheckpoint ? delta.latestCheckpoint.stepIndex : -1,
    budgetExceeded: extracted.budgetExceeded,
    maxBytes: options.maxBytes || MAX_INJECT_BYTES
  });

  const injectedDigest = computeDigest(
    `${delta.latestCheckpoint?.hash || ''}|${message}`
  );

  const nextState = {
    conversationId: String(payload.conversationId || ''),
    lastOffset: delta.size,
    lastSize: delta.size,
    lastMtimeMs: delta.mtimeMs,
    lastCheckpointIndex: delta.latestCheckpoint ? delta.latestCheckpoint.stepIndex : -1,
    lastCheckpointHash: delta.latestCheckpoint ? delta.latestCheckpoint.hash : '',
    lastInjectedDigest: injectedDigest,
    updatedAt: Date.now()
  };

  if (!message || injectedDigest === String(prevState?.lastInjectedDigest || '')) {
    writeHookStateAtomic(stateDir, stateFile, nextState);
    return {};
  }

  writeHookStateAtomic(stateDir, stateFile, nextState);

  // Strict official Antigravity PreInvocationHookResult protojson schema
  return {
    injectSteps: [
      {
        systemMessage: {
          systemMessage: message
        }
      }
    ]
  };
}

function readStdinText(maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve) => {
    let total = 0;
    const chunks = [];
    process.stdin.on('data', (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
      total += buf.length;
      if (total <= maxBytes) {
        chunks.push(buf);
      }
    });
    process.stdin.on('end', () => {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    process.stdin.on('error', () => resolve(''));
    if (process.stdin.isTTY) {
      resolve('');
    }
  });
}

async function runCli() {
  try {
    const raw = await readStdinText();
    if (!raw || !raw.trim()) {
      process.stdout.write('{}\n');
      process.exit(0);
      return;
    }
    const payload = JSON.parse(raw);
    const result = await processRehydrateEvent(payload);
    process.stdout.write(`${JSON.stringify(result || {})}\n`);
    process.exit(0);
  } catch {
    process.stdout.write('{}\n');
    process.exit(0);
  }
}

module.exports = {
  MAX_INJECT_BYTES,
  DEFAULT_SOFT_BUDGET_MS,
  getHookStateDir,
  computeDigest,
  isSensitiveFilePath,
  redactSensitiveText,
  resolveTranscriptPaths,
  scanTranscriptDeltaForCheckpoint,
  streamExtractFullTranscript,
  buildRehydrationMessage,
  processRehydrateEvent
};

if (require.main === module) {
  runCli();
}
