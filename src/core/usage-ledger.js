const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { CONFIG_DIR } = require('./config-store');
const { fileUriToLocalPath } = require('./process-launcher');
const {
  readConversationDbTelemetry,
  deriveProjectNameFromUriOrPath
} = require('./sqlite-telemetry');

const LEDGER_SCHEMA_VERSION = 1;
const PRO_MONTHLY_SUBSCRIPTION_USD = 19.99;
const DEFAULT_LEDGER_FILE = path.join(CONFIG_DIR, 'usage-ledger.json');

// Multi-vendor API public standard pricing table (USD per 1M tokens)
const MODEL_PRICING_TIERS = {
  'claude-opus-5-5': {
    family: 'claude',
    tiers: [{ input: 5.0, output: 25.0, cacheRead: 0.5, cacheWrite: 6.25 }]
  },
  'claude-sonnet-5-5': {
    family: 'claude',
    tiers: [{ input: 3.0, output: 15.0, cacheRead: 0.3, cacheWrite: 3.75 }]
  },
  'claude-opus-4-6': {
    family: 'claude',
    tiers: [{ input: 5.0, output: 25.0, cacheRead: 0.5, cacheWrite: 6.25 }]
  },
  'claude-opus-4': {
    family: 'claude',
    tiers: [{ input: 15.0, output: 75.0, cacheRead: 1.5, cacheWrite: 18.75 }]
  },
  'claude-sonnet-4': {
    family: 'claude',
    tiers: [{ input: 3.0, output: 15.0, cacheRead: 0.3, cacheWrite: 3.75 }]
  },
  'claude-haiku': {
    family: 'claude',
    tiers: [{ input: 1.0, output: 5.0, cacheRead: 0.1, cacheWrite: 1.25 }]
  },
  'gemini-4-neon': {
    family: 'gemini',
    tiers: [{ input: 3.0, output: 15.0, cacheRead: 0.3, cacheWrite: 3.0 }]
  },
  'gemini-4-carbon': {
    family: 'gemini',
    tiers: [{ input: 2.0, output: 10.0, cacheRead: 0.1, cacheWrite: 2.0 }]
  },
  'gemini-4-argon': {
    family: 'gemini',
    tiers: [{ input: 2.0, output: 10.0, cacheRead: 0.1, cacheWrite: 2.0 }]
  },
  'gemini-4-hydrogen': {
    family: 'gemini',
    tiers: [{ input: 1.5, output: 7.5, cacheRead: 0.075, cacheWrite: 1.5 }]
  },
  'gemini-3.1-pro': {
    family: 'gemini',
    tiers: [
      { maxPrompt: 200000, input: 2.0, output: 12.0, cacheRead: 0.2, cacheWrite: 2.0 },
      { input: 4.0, output: 18.0, cacheRead: 0.4, cacheWrite: 4.0 }
    ]
  },
  'gemini-2.5-pro': {
    family: 'gemini',
    tiers: [
      { maxPrompt: 200000, input: 1.25, output: 10.0, cacheRead: 0.125, cacheWrite: 1.25 },
      { input: 2.5, output: 15.0, cacheRead: 0.25, cacheWrite: 2.5 }
    ]
  },
  'gemini-3-flash': {
    family: 'gemini',
    tiers: [{ input: 0.5, output: 3.0, cacheRead: 0.05, cacheWrite: 0.5 }]
  },
  'gemini-2.5-flash': {
    family: 'gemini',
    tiers: [{ input: 0.3, output: 2.5, cacheRead: 0.03, cacheWrite: 0.3 }]
  },
  'gpt-oss-120b': {
    family: 'gpt',
    tiers: [{ input: 0.15, output: 0.6, cacheRead: 0.075, cacheWrite: 0.15 }]
  },
  'gpt-4.1': {
    family: 'gpt',
    tiers: [{ input: 2.0, output: 8.0, cacheRead: 0.5, cacheWrite: 2.0 }]
  },
  'baseline-default': {
    family: 'baseline',
    isFallback: true,
    tiers: [{ input: 1.25, output: 8.0, cacheRead: 0.125, cacheWrite: 1.25 }]
  }
};

function normalizeModelPricingKey(rawModel) {
  if (!rawModel || typeof rawModel !== 'string') return '';
  const s = rawModel.trim().toLowerCase();
  if (!s) return '';

  // Antigravity internal enum placeholders (exact & prefix-compatible)
  const placeholderMatch = s.match(/(?:^|[/:])(?:model_placeholder_)?m(\d+)(?:$|[_\s-].*)/);
  if (placeholderMatch) {
    const num = Number(placeholderMatch[1]);
    if (num === 26) return 'claude-opus-4-6';
    if (num === 35) return 'claude-sonnet-4';
    if (num === 36 || num === 37) return 'gemini-3.1-pro';
    if (num === 18 || num === 47 || (num >= 318 && num <= 320)) return 'gemini-3-flash';
    if (num === 12) return 'gpt-oss-120b';
    if (num >= 525 && num <= 529) return 'gemini-4-hydrogen';
    if (num >= 532 && num <= 537) return 'gemini-4-neon';
    if (num === 427 || num === 437 || num === 438 || num === 667) return 'gemini-4-carbon';
    if ((num >= 417 && num <= 419) || num === 681) return 'gemini-4-argon';
    if (num >= 400 && num <= 402) return 'claude-opus-5-5';
    if (num >= 403 && num <= 405) return 'claude-sonnet-5-5';
  }

  if (s.includes('opus')) {
    if (/opus[\s_-]*5[._-]?5/.test(s)) return 'claude-opus-5-5';
    if (/opus[\s_-]*4[._-]?[56]/.test(s)) return 'claude-opus-4-6';
    return 'claude-opus-4';
  }
  if (s.includes('sonnet')) {
    if (/sonnet[\s_-]*5[._-]?5/.test(s)) return 'claude-sonnet-5-5';
    return 'claude-sonnet-4';
  }
  if (s.includes('haiku')) return 'claude-haiku';
  if (s.includes('claude')) return 'claude-sonnet-4';

  if (/4[\s_-]*neon|\bneon\b/.test(s)) return 'gemini-4-neon';
  if (/4[\s_-]*carbon|\bcarbon\b/.test(s)) return 'gemini-4-carbon';
  if (/4[\s_-]*argon|\bargon\b/.test(s)) return 'gemini-4-argon';
  if (/4[\s_-]*hydrogen|\bhydrogen\b/.test(s)) return 'gemini-4-hydrogen';
  if (/3[._-]1[\s_-]*pro|3[\s_-]*pro/.test(s)) {
    return 'gemini-3.1-pro';
  }
  if (/2[._-]5[\s_-]*pro/.test(s)) return 'gemini-2.5-pro';
  if (/3(?:[._-]\d+)?[\s_-]*flash/.test(s)) return 'gemini-3-flash';
  if (s.includes('flash')) return 'gemini-2.5-flash';
  if (s.includes('gemini')) return 'gemini-3.1-pro';

  if (s.includes('gpt-oss') || s.includes('120b')) return 'gpt-oss-120b';
  if (/\bgpt\b|\bo3\b|\bo4\b/.test(s)) return 'gpt-4.1';

  return '';
}

function calculateStepApiCost(usage = {}) {
  const inputTokens = Math.max(0, Number(usage.inputTokens ?? usage.input ?? 0) || 0);
  const cacheWriteTokens = Math.max(0, Number(usage.cacheWriteTokens ?? usage.cacheWrite ?? 0) || 0);
  const cacheReadTokens = Math.max(0, Number(usage.cacheReadTokens ?? usage.cacheRead ?? 0) || 0);
  const rawOutput = Math.max(0, Number(usage.outputTokens ?? usage.output ?? 0) || 0);
  const rawThinking = Math.max(0, Number(usage.thinkingTokens ?? usage.thinkingOutputTokens ?? 0) || 0);
  const rawResponse = Math.max(0, Number(usage.responseTokens ?? usage.responseOutputTokens ?? 0) || 0);
  const outputTokens =
    rawResponse > 0 ? Math.max(rawOutput, rawResponse + rawThinking) : Math.max(rawOutput, rawThinking);

  const promptTokens = inputTokens + cacheWriteTokens + cacheReadTokens;
  const totalTokens = promptTokens + outputTokens;

  const exactKey = normalizeModelPricingKey(usage.model || usage.modelName || usage.responseModel || '');
  const pricingKey = exactKey || 'baseline-default';
  const entry = MODEL_PRICING_TIERS[pricingKey] || MODEL_PRICING_TIERS['baseline-default'];

  let selectedTier = entry.tiers[0];
  for (const tier of entry.tiers) {
    if (tier.maxPrompt && promptTokens > tier.maxPrompt) continue;
    if (tier.minPrompt && promptTokens < tier.minPrompt) continue;
    selectedTier = tier;
    break;
  }

  const costUsd =
    (inputTokens * selectedTier.input +
      cacheWriteTokens * selectedTier.cacheWrite +
      cacheReadTokens * selectedTier.cacheRead +
      outputTokens * selectedTier.output) /
    1_000_000;

  return {
    pricingKey,
    family: entry.family,
    exactPriced: !entry.isFallback,
    inputTokens,
    cacheWriteTokens,
    cacheReadTokens,
    outputTokens,
    thinkingTokens: rawThinking,
    promptTokens,
    totalTokens,
    costUsd: Math.round(costUsd * 1e6) / 1e6
  };
}

function formatLocalDateKey(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function createEmptyLedgerState() {
  return {
    version: LEDGER_SCHEMA_VERSION,
    updatedAt: 0,
    conversations: {}
  };
}

const lastKnownGoodLedgerJson = new Map();

function rememberKnownGoodLedgerJson(ledgerFile, jsonStr) {
  const key = path.resolve(ledgerFile);
  if (lastKnownGoodLedgerJson.size >= 16 && !lastKnownGoodLedgerJson.has(key)) {
    const oldest = lastKnownGoodLedgerJson.keys().next().value;
    if (oldest) lastKnownGoodLedgerJson.delete(oldest);
  }
  lastKnownGoodLedgerJson.set(key, jsonStr);
}

function isTransientFsLockError(err) {
  const code = String((err && err.code) || '').toUpperCase();
  return (
    code === 'EBUSY' ||
    code === 'EPERM' ||
    code === 'EACCES' ||
    code === 'EAGAIN' ||
    code === 'EMFILE' ||
    code === 'ENFILE'
  );
}

function readLedgerFromDisk(ledgerFile = DEFAULT_LEDGER_FILE) {
  const resolvedKey = path.resolve(ledgerFile);
  let raw = '';
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      if (!fs.existsSync(ledgerFile)) return createEmptyLedgerState();
      raw = fs.readFileSync(ledgerFile, 'utf8');
      break;
    } catch (ioErr) {
      if (ioErr && ioErr.code === 'ENOENT') return createEmptyLedgerState();
      if (attempt === 2 || !isTransientFsLockError(ioErr)) {
        const cachedJson = lastKnownGoodLedgerJson.get(resolvedKey);
        if (cachedJson) {
          try {
            const fallbackParsed = JSON.parse(cachedJson);
            return {
              version: LEDGER_SCHEMA_VERSION,
              updatedAt: Number(fallbackParsed.updatedAt) || 0,
              conversations: fallbackParsed.conversations || {},
              _transientReadLock: true
            };
          } catch {}
        }
        const emptyLocked = createEmptyLedgerState();
        emptyLocked._transientReadLock = true;
        return emptyLocked;
      }
    }
  }

  if (!raw.trim()) return createEmptyLedgerState();

  try {
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      Array.isArray(parsed) ||
      typeof parsed.conversations !== 'object' ||
      parsed.conversations === null ||
      Array.isArray(parsed.conversations)
    ) {
      throw new Error('Invalid usage ledger schema');
    }
    rememberKnownGoodLedgerJson(ledgerFile, raw);
    return {
      version: LEDGER_SCHEMA_VERSION,
      updatedAt: Number(parsed.updatedAt) || 0,
      conversations: parsed.conversations || {}
    };
  } catch {
    try {
      if (fs.existsSync(ledgerFile)) {
        const suffix = `${Date.now()}.${crypto.randomBytes(3).toString('hex')}`;
        fs.renameSync(ledgerFile, `${ledgerFile}.corrupt.${suffix}`);
      }
    } catch {}
    lastKnownGoodLedgerJson.delete(resolvedKey);
    return createEmptyLedgerState();
  }
}

function writeLedgerAtomically(ledgerFile, state) {
  const dir = path.dirname(ledgerFile);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const payload = JSON.stringify(
    {
      version: LEDGER_SCHEMA_VERSION,
      updatedAt: Date.now(),
      conversations: state.conversations || {}
    },
    null,
    2
  );
  JSON.parse(payload);
  const nonce = crypto.randomBytes(4).toString('hex');
  const tmpFile = `${ledgerFile}.tmp.${process.pid}.${Date.now()}.${nonce}`;
  fs.writeFileSync(tmpFile, payload, { encoding: 'utf8', mode: 0o600 });
  try {
    let renamed = false;
    let lastErr = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        fs.renameSync(tmpFile, ledgerFile);
        renamed = true;
        break;
      } catch (err) {
        lastErr = err;
      }
    }
    if (!renamed && lastErr) {
      throw lastErr;
    }
    rememberKnownGoodLedgerJson(ledgerFile, payload);
  } finally {
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {}
  }
}

const transcriptCursorCache = new Map();
const sidecarMetaCache = new Map();
const ledgerSyncStateCache = new Map();
const FULL_DISK_SWEEP_TTL_MS = 60 * 1000;
const LIVE_FAST_PATH_TTL_MS = 30 * 1000;
const HOT_TRANSCRIPT_PROBE_COUNT = 16;

function statFileSignature(filePath) {
  if (!filePath) return '';
  try {
    const st = fs.statSync(filePath);
    if (!st.isFile()) return '';
    return `${st.size}:${st.mtimeMs}`;
  } catch {
    return '';
  }
}

function statDirQuickSignature(dirPath, includeEntryCount = false) {
  if (!dirPath) return 'missing';
  try {
    const st = fs.statSync(dirPath);
    if (!st.isDirectory()) return 'notdir';
    if (!includeEntryCount) return `${st.mtimeMs}`;
    let count = 0;
    try {
      count = fs.readdirSync(dirPath).length;
    } catch {}
    return `${st.mtimeMs}:${count}`;
  } catch {
    return 'missing';
  }
}

function discoverTranscriptFiles({ antigravityDir, cliDir }) {
  const jobs = [];
  const home = os.homedir();
  const deskRoot = antigravityDir || path.join(home, '.gemini', 'antigravity');
  const cliRoot = cliDir || path.join(home, '.gemini', 'antigravity-cli');

  const brainDir = path.join(deskRoot, 'brain');
  try {
    const entries = fs.readdirSync(brainDir, { withFileTypes: true });
    for (const item of entries) {
      if (!item.isDirectory()) continue;
      const taskDir = path.join(brainDir, item.name);
      const tFile = path.join(taskDir, '.system_generated', 'logs', 'transcript.jsonl');
      let st = null;
      try {
        st = fs.statSync(tFile);
      } catch {
        continue;
      }
      if (st && st.isFile() && st.size > 0) {
        jobs.push({
          filePath: tFile,
          taskDir,
          st,
          conversationId: item.name.toLowerCase(),
          convoKey: `desktop:${item.name.toLowerCase()}`,
          source: 'desktop'
        });
      }
    }
  } catch {}

  if (fs.existsSync(cliRoot)) {
    const visitedReal = new Set();
    const walkCli = (dirPath, depth) => {
      if (depth > 5) return;
      let real = '';
      try {
        real = fs.realpathSync(dirPath);
      } catch {
        return;
      }
      const normReal = process.platform === 'win32' ? real.toLowerCase() : real;
      if (visitedReal.has(normReal)) return;
      visitedReal.add(normReal);

      let entries = [];
      try {
        entries = fs.readdirSync(dirPath, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        const full = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === 'node_modules' || entry.name === '.git') continue;
          walkCli(full, depth + 1);
        } else if (entry.isFile() && /\.jsonl$/i.test(entry.name)) {
          if (entry.name === 'transcript_full.jsonl') continue;
          let st = null;
          try {
            st = fs.statSync(full);
          } catch {
            continue;
          }
          if (!st || !st.isFile() || st.size <= 0) continue;
          const relKey = path
            .relative(cliRoot, full)
            .replace(/\\/g, '/')
            .toLowerCase();
          jobs.push({
            filePath: full,
            taskDir: path.dirname(full),
            st,
            conversationId: relKey,
            convoKey: `cli:${relKey}`,
            source: 'cli'
          });
        }
      }
    };
    walkCli(cliRoot, 0);
  }

  return jobs;
}

function detectRecordBillingSource(ev) {
  if (!ev || typeof ev !== 'object') return 'subscription';
  const authMode = String(
    ev.authMode ||
      ev.auth_mode ||
      ev.chatModel?.authMode ||
      ev.chatModel?.auth_mode ||
      ev.chatModel?.metadata?.auth_mode ||
      ''
  )
    .trim()
    .toLowerCase();
  const billing = String(
    ev.billingSource ||
      ev.billing_source ||
      ev.chatModel?.billingSource ||
      ev.chatModel?.metadata?.billing_source ||
      ''
  )
    .trim()
    .toLowerCase();
  const endpoint = String(
    ev.endpoint ||
      ev.apiEndpoint ||
      ev.api_endpoint ||
      ev.chatModel?.endpoint ||
      ''
  )
    .trim()
    .toLowerCase();
  if (
    authMode === 'api_key' ||
    ev.personalApiKeyUsed === true ||
    ev.personal_api_key_used === true ||
    ev.chatModel?.personalApiKeyUsed === true ||
    ev.chatModel?.personal_api_key_used === true ||
    ev.chatModel?.metadata?.personal_api_key_used === 'true' ||
    billing === 'personal_api_key' ||
    billing === 'api_key' ||
    endpoint.includes('generativelanguage.googleapis.com')
  ) {
    return 'personal_api_key';
  }
  return 'subscription';
}

function extractForkParentFromObject(obj) {
  if (!obj || typeof obj !== 'object') return '';
  const raw =
    obj.forkedFromCascadeId ||
    obj.forked_from_cascade_id ||
    obj.forkedFrom ||
    obj.forked_from ||
    obj.parentCascadeId ||
    obj.parent_cascade_id ||
    obj.sourceCascadeId ||
    obj.source_cascade_id ||
    obj.chatModel?.metadata?.forked_from_cascade_id ||
    obj.chatModel?.metadata?.parent_cascade_id ||
    '';
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

function readBrainSidecarMetadata(taskDir) {
  const out = { forkedFrom: '', projectName: '', workspaceUri: '' };
  if (!taskDir) return out;
  let dirMtimeMs = 0;
  try {
    const dirSt = fs.statSync(taskDir);
    if (!dirSt.isDirectory()) return out;
    dirMtimeMs = Math.round(dirSt.mtimeMs || 0);
  } catch {
    return out;
  }
  const cacheKey = `${taskDir}|${dirMtimeMs}`;
  const cached = sidecarMetaCache.get(cacheKey);
  if (cached) return cached;

  const candidates = [
    path.join(taskDir, 'metadata.json'),
    path.join(taskDir, '.system_generated', 'metadata.json')
  ];
  for (const fp of candidates) {
    try {
      const st = fs.statSync(fp);
      if (!st.isFile() || st.size <= 0 || st.size > 512 * 1024) continue;
      const parsed = JSON.parse(fs.readFileSync(fp, 'utf8'));
      if (!out.forkedFrom) out.forkedFrom = extractForkParentFromObject(parsed);
      const ws = parsed.workspaceUri || parsed.workspace_uri || parsed.workspacePath || parsed.workspace_path || parsed.cwd || '';
      if (!out.workspaceUri && ws && typeof ws === 'string') {
        out.workspaceUri = ws.trim();
        out.projectName = deriveProjectNameFromUriOrPath(ws);
      }
      if (!out.projectName && typeof parsed.projectName === 'string' && parsed.projectName.trim()) {
        out.projectName = parsed.projectName.trim();
      }
    } catch {}
  }
  if (sidecarMetaCache.size >= 2000) {
    const oldest = sidecarMetaCache.keys().next().value;
    if (oldest) sidecarMetaCache.delete(oldest);
  }
  sidecarMetaCache.set(cacheKey, out);
  return out;
}

function createEmptyDayBucket() {
  return {
    input: 0,
    cacheWrite: 0,
    cacheRead: 0,
    output: 0,
    thinking: 0,
    steps: 0,
    apiKeyTokens: 0,
    apiKeySteps: 0
  };
}

function parseTranscriptJsonlContent(content, fallbackMtimeMs) {
  const daily = {};
  const steps = [];
  let detectedModel = '';
  let forkedFrom = '';
  let projectName = '';
  let earliestTimestamp = '';
  let sawApiKey = false;
  let sawSubscription = false;
  const lines = String(content || '').split(/\r?\n/);
  const seenSteps = new Set();

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed[0] !== '{') continue;
    let ev = null;
    try {
      ev = JSON.parse(trimmed);
    } catch {
      continue;
    }

    if (!forkedFrom) {
      forkedFrom = extractForkParentFromObject(ev);
    }
    if (!projectName) {
      const ws = ev.workspaceUri || ev.workspace_uri || ev.workspacePath || ev.workspace_path || ev.projectName || ev.cwd || '';
      if (ws && typeof ws === 'string') {
        projectName = ev.projectName ? String(ev.projectName).trim() : deriveProjectNameFromUriOrPath(ws);
      }
    }

    const rowModel =
      ev.chatModel?.responseModel ||
      ev.chatModel?.modelDisplayName ||
      ev.chatModel?.model ||
      ev.response_model ||
      ev.model ||
      ev.modelId ||
      '';
    if (rowModel && typeof rowModel === 'string') {
      detectedModel = rowModel.trim();
    }

    let inTok = 0;
    let cwTok = 0;
    let crTok = 0;
    let outTok = 0;
    let thTok = 0;

    if (
      ev.input_tokens != null ||
      ev.output_tokens != null ||
      ev.cache_read_tokens != null ||
      ev.cache_write_tokens != null
    ) {
      inTok = Math.max(0, Number(ev.input_tokens || 0) || 0);
      cwTok = Math.max(
        0,
        Number(ev.cache_write_tokens ?? ev.cache_creation_input_tokens ?? 0) || 0
      );
      crTok = Math.max(0, Number(ev.cache_read_tokens || 0) || 0);
      outTok = Math.max(0, Number(ev.output_tokens || 0) || 0);
      thTok = Math.max(0, Number(ev.thinking_output_tokens || 0) || 0);
    } else if (ev.chatModel?.usage || ev.usage) {
      const u = ev.chatModel?.usage || ev.usage;
      inTok = Math.max(0, Number(u.inputTokens ?? u.input_tokens ?? 0) || 0);
      cwTok = Math.max(
        0,
        Number(u.cacheWriteTokens ?? u.cache_write_tokens ?? u.cache_creation_input_tokens ?? 0) || 0
      );
      crTok = Math.max(0, Number(u.cacheReadTokens ?? u.cache_read_tokens ?? 0) || 0);
      outTok = Math.max(0, Number(u.outputTokens ?? u.output_tokens ?? 0) || 0);
      thTok = Math.max(0, Number(u.thinkingOutputTokens ?? u.thinking_output_tokens ?? 0) || 0);
    }

    if (inTok + cwTok + crTok + outTok <= 0) continue;

    const messageId = String(
      ev.messageId ||
        ev.message_id ||
        ev.chatModel?.usage?.messageId ||
        ev.chatModel?.usage?.responseId ||
        ev.responseId ||
        ev.callId ||
        ''
    ).trim();

    const dedupeKey =
      messageId ||
      (ev.step_index !== undefined ? `step:${ev.step_index}` : `line:${i}`);
    if (seenSteps.has(dedupeKey)) continue;
    seenSteps.add(dedupeKey);

    const rawCreatedAt = String(ev.created_at || ev.timestamp || '').trim();
    let dateKey = '';
    if (rawCreatedAt) {
      const dt = new Date(rawCreatedAt);
      if (!Number.isNaN(dt.getTime())) {
        dateKey = formatLocalDateKey(dt);
        if (!earliestTimestamp || rawCreatedAt < earliestTimestamp) {
          earliestTimestamp = rawCreatedAt;
        }
      }
    }
    if (!dateKey && fallbackMtimeMs) {
      dateKey = formatLocalDateKey(new Date(fallbackMtimeMs));
    }
    if (!dateKey) continue;

    const stepBillingSource = detectRecordBillingSource(ev);
    if (stepBillingSource === 'personal_api_key') sawApiKey = true;
    else sawSubscription = true;

    const stepModel = (rowModel && typeof rowModel === 'string' ? rowModel.trim() : '') || detectedModel;
    const stepTotal = inTok + cwTok + crTok + outTok;

    steps.push({
      dateKey,
      createdAt: rawCreatedAt,
      stepIndex: ev.step_index !== undefined ? Number(ev.step_index) : i,
      model: stepModel,
      modelKey: normalizeModelPricingKey(stepModel) || stepModel.toLowerCase(),
      messageId,
      inTok,
      cwTok,
      crTok,
      outTok,
      thTok,
      billingSource: stepBillingSource
    });

    if (!daily[dateKey]) {
      daily[dateKey] = createEmptyDayBucket();
    }
    daily[dateKey].input += inTok;
    daily[dateKey].cacheWrite += cwTok;
    daily[dateKey].cacheRead += crTok;
    daily[dateKey].output += outTok;
    daily[dateKey].thinking += thTok;
    daily[dateKey].steps += 1;
    if (stepBillingSource === 'personal_api_key') {
      daily[dateKey].apiKeyTokens += stepTotal;
      daily[dateKey].apiKeySteps += 1;
    }
  }

  let billingSource = 'subscription';
  if (sawApiKey && sawSubscription) billingSource = 'mixed';
  else if (sawApiKey) billingSource = 'personal_api_key';

  return {
    model: detectedModel,
    daily,
    steps,
    forkedFrom,
    billingSource,
    projectName,
    earliestTimestamp
  };
}

function mergeConversationSnapshot(ledger, convoKey, source, model, incomingDaily, meta = {}) {
  const existing = ledger.conversations[convoKey] || {
    source,
    model: '',
    project: '',
    billingSource: 'subscription',
    forkedFrom: '',
    dedupedSteps: 0,
    updatedAt: 0,
    daily: {}
  };
  const chosenModel =
    (model && normalizeModelPricingKey(model) ? model : '') ||
    (existing.model && normalizeModelPricingKey(existing.model) ? existing.model : '') ||
    model ||
    existing.model ||
    '';

  let changed = false;
  if (chosenModel && chosenModel !== existing.model) {
    existing.model = chosenModel;
    changed = true;
  }
  if (source && existing.source !== source) {
    existing.source = source;
    changed = true;
  }
  if (meta.project && meta.project !== existing.project) {
    existing.project = meta.project;
    changed = true;
  }
  if (meta.forkedFrom && meta.forkedFrom !== existing.forkedFrom) {
    existing.forkedFrom = meta.forkedFrom;
    changed = true;
  }
  if (meta.billingSource && meta.billingSource !== existing.billingSource) {
    if (
      existing.billingSource === 'mixed' ||
      (existing.billingSource &&
        existing.billingSource !== meta.billingSource &&
        !meta.authoritativeReset &&
        Object.keys(existing.daily || {}).length > 0)
    ) {
      existing.billingSource = 'mixed';
    } else {
      existing.billingSource = meta.billingSource;
    }
    changed = true;
  }
  if (Number.isFinite(meta.dedupedSteps) && meta.dedupedSteps !== (existing.dedupedSteps || 0)) {
    existing.dedupedSteps = Math.max(0, Number(meta.dedupedSteps) || 0);
    changed = true;
  }
  if (typeof meta.txSig === 'string' && meta.txSig && meta.txSig !== existing.txSig) {
    existing.txSig = meta.txSig;
    changed = true;
  }
  if (meta.sqliteChecked === true && existing.sqliteChecked !== true) {
    existing.sqliteChecked = true;
    changed = true;
  }

  // When cross-session fork deduplication trims duplicated ancestor steps from an active disk transcript,
  // authoritatively replace stale pre-dedupe daily totals for this forked conversation so 52-week stats never double-count.
  if (meta.authoritativeReset) {
    const nextDailyMap = {};
    for (const [dateKey, inc] of Object.entries(incomingDaily || {})) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !inc) continue;
      nextDailyMap[dateKey] = {
        input: Math.max(0, Number(inc.input) || 0),
        cacheWrite: Math.max(0, Number(inc.cacheWrite) || 0),
        cacheRead: Math.max(0, Number(inc.cacheRead) || 0),
        output: Math.max(0, Number(inc.output) || 0),
        thinking: Math.max(0, Number(inc.thinking) || 0),
        steps: Math.max(0, Number(inc.steps) || 0),
        apiKeyTokens: Math.max(0, Number(inc.apiKeyTokens) || 0),
        apiKeySteps: Math.max(0, Number(inc.apiKeySteps) || 0)
      };
    }
    if (JSON.stringify(existing.daily || {}) !== JSON.stringify(nextDailyMap)) {
      existing.daily = nextDailyMap;
      changed = true;
    }
    if (changed || !ledger.conversations[convoKey]) {
      existing.updatedAt = Date.now();
      ledger.conversations[convoKey] = existing;
      return true;
    }
    return false;
  }

  const allDates = new Set([
    ...Object.keys(existing.daily || {}),
    ...Object.keys(incomingDaily || {})
  ]);

  for (const dateKey of allDates) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
    const prev = existing.daily[dateKey] || createEmptyDayBucket();
    const inc = incomingDaily?.[dateKey] || createEmptyDayBucket();

    const prevFresh = (Number(prev.input) || 0) + (Number(prev.cacheWrite) || 0);
    const incFresh = (Number(inc.input) || 0) + (Number(inc.cacheWrite) || 0);
    const nextFresh = Math.max(prevFresh, incFresh);
    const nextCacheWrite = Math.min(
      nextFresh,
      Math.max(Number(prev.cacheWrite) || 0, Number(inc.cacheWrite) || 0)
    );
    const nextInput = Math.max(0, nextFresh - nextCacheWrite);
    const nextCacheRead = Math.max(Number(prev.cacheRead) || 0, Number(inc.cacheRead) || 0);
    const nextOutput = Math.max(Number(prev.output) || 0, Number(inc.output) || 0);
    const nextTotal = nextInput + nextCacheWrite + nextCacheRead + nextOutput;
    const nextApiKeyTokens = Math.min(
      nextTotal,
      Math.max(Number(prev.apiKeyTokens) || 0, Number(inc.apiKeyTokens) || 0)
    );
    const nextSteps = Math.max(Number(prev.steps) || 0, Number(inc.steps) || 0);
    const nextApiKeySteps = Math.min(
      nextSteps,
      Math.max(Number(prev.apiKeySteps) || 0, Number(inc.apiKeySteps) || 0)
    );

    const nextDay = {
      input: nextInput,
      cacheWrite: nextCacheWrite,
      cacheRead: nextCacheRead,
      output: nextOutput,
      thinking: Math.max(Number(prev.thinking) || 0, Number(inc.thinking) || 0),
      steps: nextSteps
    };
    if (nextApiKeyTokens > 0 || nextApiKeySteps > 0) {
      nextDay.apiKeyTokens = nextApiKeyTokens;
      nextDay.apiKeySteps = nextApiKeySteps;
    }

    if (
      !existing.daily[dateKey] ||
      nextDay.input !== (Number(prev.input) || 0) ||
      nextDay.cacheWrite !== (Number(prev.cacheWrite) || 0) ||
      nextDay.cacheRead !== (Number(prev.cacheRead) || 0) ||
      nextDay.output !== (Number(prev.output) || 0) ||
      nextDay.thinking !== (Number(prev.thinking) || 0) ||
      nextDay.steps !== (Number(prev.steps) || 0) ||
      (nextDay.apiKeyTokens || 0) !== (Number(prev.apiKeyTokens) || 0) ||
      (nextDay.apiKeySteps || 0) !== (Number(prev.apiKeySteps) || 0)
    ) {
      existing.daily[dateKey] = nextDay;
      changed = true;
    }
  }

  if (changed) {
    existing.updatedAt = Date.now();
    ledger.conversations[convoKey] = existing;
  }
  return changed;
}

function matchesDateFilter(dateKey, filterSpec, now = new Date()) {
  if (!filterSpec || filterSpec === 'all') return true;
  if (typeof filterSpec === 'string') {
    const trimmed = filterSpec.trim();
    if (!trimmed || trimmed.toLowerCase() === 'all') return true;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return dateKey === trimmed;
    if (/^\d{4}-\d{2}$/.test(trimmed)) return dateKey.startsWith(trimmed);
    return dateKey === trimmed;
  }
  if (typeof filterSpec === 'object') {
    const from = String(filterSpec.from || filterSpec.startDate || '').trim();
    const to = String(filterSpec.to || filterSpec.endDate || '').trim();
    if (from && dateKey < from) return false;
    if (to && dateKey > to) return false;
    if (!from && !to && Number(filterSpec.days) > 0) {
      const days = Math.max(1, Number(filterSpec.days));
      const startDt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
      const cutoff = formatLocalDateKey(startDt);
      return dateKey >= cutoff;
    }
    return true;
  }
  return true;
}

function getLedgerSankeyBreakdown(ledgerInput, filterDate = '') {
  let ledger = null;
  if (ledgerInput && typeof ledgerInput === 'object' && ledgerInput.conversations) {
    ledger = ledgerInput;
  } else if (typeof ledgerInput === 'string' && ledgerInput.trim()) {
    ledger = readLedgerFromDisk(ledgerInput.trim());
  } else if (ledgerInput && typeof ledgerInput === 'object' && typeof ledgerInput.ledgerFile === 'string') {
    ledger = readLedgerFromDisk(ledgerInput.ledgerFile);
  } else {
    ledger = readLedgerFromDisk(DEFAULT_LEDGER_FILE);
  }

  const now = new Date();
  const projectMap = new Map();
  const modelMap = new Map();
  const sourceMap = new Map();
  const billingMap = new Map();
  const projToModel = new Map();
  const modelToSource = new Map();

  let totalTokens = 0;
  let totalCostUsd = 0;
  let totalSteps = 0;

  const addAgg = (map, key, base, tokens, costUsd, steps) => {
    if (!map.has(key)) {
      map.set(key, { ...base, tokens: 0, costUsd: 0, steps: 0 });
    }
    const b = map.get(key);
    b.tokens += tokens;
    b.costUsd += costUsd;
    b.steps += steps;
  };

  for (const convo of Object.values(ledger.conversations || {})) {
    if (!convo || typeof convo.daily !== 'object') continue;
    const baseSource = convo.source === 'cli' ? 'cli' : 'desktop';
    const projectName = String(convo.project || '').trim() || 'Unassigned';
    const convoModel = String(convo.model || '').trim();

    for (const [dateKey, rec] of Object.entries(convo.daily)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !rec) continue;
      if (!matchesDateFilter(dateKey, filterDate, now)) continue;

      const inTotal = (Number(rec.input) || 0) + (Number(rec.cacheWrite) || 0) + (Number(rec.cacheRead) || 0);
      const outTotal = Number(rec.output) || 0;
      const dayTotal = inTotal + outTotal;
      if (dayTotal <= 0) continue;

      const stepCount = Math.max(1, Number(rec.steps) || 1);
      const avgStepCost = calculateStepApiCost({
        model: convoModel,
        inputTokens: (Number(rec.input) || 0) / stepCount,
        cacheWriteTokens: (Number(rec.cacheWrite) || 0) / stepCount,
        cacheReadTokens: (Number(rec.cacheRead) || 0) / stepCount,
        outputTokens: outTotal / stepCount,
        thinkingTokens: (Number(rec.thinking) || 0) / stepCount
      });
      const dayCostUsd = avgStepCost.costUsd * stepCount;
      const pricingKey = avgStepCost.pricingKey;
      const family = avgStepCost.family;

      // Split day tokens cleanly between personal_api_key and subscription if mixed or tagged
      const apiKeyTok =
        convo.billingSource === 'personal_api_key' && !(Number(rec.apiKeyTokens) > 0)
          ? dayTotal
          : Math.min(dayTotal, Math.max(0, Number(rec.apiKeyTokens) || 0));
      const subTok = Math.max(0, dayTotal - apiKeyTok);
      const apiKeyRatio = dayTotal > 0 ? apiKeyTok / dayTotal : 0;
      const apiKeyCost = dayCostUsd * apiKeyRatio;
      const subCost = dayCostUsd - apiKeyCost;
      const apiKeySteps =
        convo.billingSource === 'personal_api_key' && !(Number(rec.apiKeySteps) > 0)
          ? Number(rec.steps) || 0
          : Math.min(Number(rec.steps) || 0, Math.max(0, Number(rec.apiKeySteps) || 0));
      const subSteps = Math.max(0, (Number(rec.steps) || 0) - apiKeySteps);

      totalTokens += dayTotal;
      totalCostUsd += dayCostUsd;
      totalSteps += Number(rec.steps) || 0;

      addAgg(projectMap, projectName, { name: projectName }, dayTotal, dayCostUsd, Number(rec.steps) || 0);
      addAgg(
        modelMap,
        pricingKey,
        { key: pricingKey, name: pricingKey, family },
        dayTotal,
        dayCostUsd,
        Number(rec.steps) || 0
      );
      addAgg(
        projToModel,
        `${projectName}>>>${pricingKey}`,
        { project: projectName, model: pricingKey },
        dayTotal,
        dayCostUsd,
        Number(rec.steps) || 0
      );

      if (subTok > 0) {
        const srcKey = baseSource;
        const srcLabel = baseSource === 'cli' ? 'CLI' : 'Desktop';
        addAgg(
          sourceMap,
          srcKey,
          { key: srcKey, name: srcLabel, billingSource: 'subscription' },
          subTok,
          subCost,
          subSteps
        );
        addAgg(
          billingMap,
          'subscription',
          { key: 'subscription', name: 'Subscription' },
          subTok,
          subCost,
          subSteps
        );
        addAgg(
          modelToSource,
          `${pricingKey}>>>${srcKey}`,
          { model: pricingKey, source: srcKey },
          subTok,
          subCost,
          subSteps
        );
      }

      if (apiKeyTok > 0) {
        const srcKey = `${baseSource}:api_key`;
        const srcLabel = baseSource === 'cli' ? 'CLI (API Key)' : 'Desktop (API Key)';
        addAgg(
          sourceMap,
          srcKey,
          { key: srcKey, name: srcLabel, billingSource: 'personal_api_key' },
          apiKeyTok,
          apiKeyCost,
          apiKeySteps
        );
        addAgg(
          billingMap,
          'personal_api_key',
          { key: 'personal_api_key', name: 'Personal API Key' },
          apiKeyTok,
          apiKeyCost,
          apiKeySteps
        );
        addAgg(
          modelToSource,
          `${pricingKey}>>>${srcKey}`,
          { model: pricingKey, source: srcKey },
          apiKeyTok,
          apiKeyCost,
          apiKeySteps
        );
      }
    }
  }

  const roundUsd = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const sharePct = (tok) => (totalTokens > 0 ? Math.round((tok / totalTokens) * 10000) / 100 : 0);

  const byProject = Array.from(projectMap.values())
    .sort((a, b) => b.tokens - a.tokens)
    .map((x) => ({
      name: x.name,
      tokens: Math.round(x.tokens),
      costUsd: roundUsd(x.costUsd),
      steps: x.steps,
      sharePct: sharePct(x.tokens)
    }));

  const byModel = Array.from(modelMap.values())
    .sort((a, b) => b.tokens - a.tokens)
    .map((x) => ({
      key: x.key,
      name: x.name,
      family: x.family,
      tokens: Math.round(x.tokens),
      costUsd: roundUsd(x.costUsd),
      steps: x.steps,
      sharePct: sharePct(x.tokens)
    }));

  const bySource = Array.from(sourceMap.values())
    .sort((a, b) => b.tokens - a.tokens)
    .map((x) => ({
      key: x.key,
      name: x.name,
      billingSource: x.billingSource,
      tokens: Math.round(x.tokens),
      costUsd: roundUsd(x.costUsd),
      steps: x.steps,
      sharePct: sharePct(x.tokens)
    }));

  const byBillingSource = Array.from(billingMap.values())
    .sort((a, b) => b.tokens - a.tokens)
    .map((x) => ({
      key: x.key,
      name: x.name,
      tokens: Math.round(x.tokens),
      costUsd: roundUsd(x.costUsd),
      steps: x.steps,
      sharePct: sharePct(x.tokens)
    }));

  const nodes = [
    ...byProject.map((p) => ({
      id: `project:${p.name}`,
      name: p.name,
      column: 0,
      type: 'project',
      tokens: p.tokens,
      costUsd: p.costUsd,
      steps: p.steps
    })),
    ...byModel.map((m) => ({
      id: `model:${m.key}`,
      name: m.name,
      family: m.family,
      column: 1,
      type: 'model',
      tokens: m.tokens,
      costUsd: m.costUsd,
      steps: m.steps
    })),
    ...bySource.map((s) => ({
      id: `source:${s.key}`,
      name: s.name,
      billingSource: s.billingSource,
      column: 2,
      type: 'source',
      tokens: s.tokens,
      costUsd: s.costUsd,
      steps: s.steps
    }))
  ];

  const links = [
    ...Array.from(projToModel.values())
      .filter((l) => l.tokens > 0)
      .sort((a, b) => b.tokens - a.tokens)
      .map((l) => ({
        source: `project:${l.project}`,
        target: `model:${l.model}`,
        value: Math.round(l.tokens),
        tokens: Math.round(l.tokens),
        costUsd: roundUsd(l.costUsd),
        steps: l.steps
      })),
    ...Array.from(modelToSource.values())
      .filter((l) => l.tokens > 0)
      .sort((a, b) => b.tokens - a.tokens)
      .map((l) => ({
        source: `model:${l.model}`,
        target: `source:${l.source}`,
        value: Math.round(l.tokens),
        tokens: Math.round(l.tokens),
        costUsd: roundUsd(l.costUsd),
        steps: l.steps
      }))
  ];

  const filterLabel =
    typeof filterDate === 'string'
      ? filterDate.trim() || 'all'
      : filterDate && typeof filterDate === 'object'
        ? JSON.stringify(filterDate)
        : 'all';

  return {
    ok: true,
    filterDate: filterLabel,
    totalTokens: Math.round(totalTokens),
    totalCostUsd: roundUsd(totalCostUsd),
    totalSteps,
    nodes,
    links,
    byProject,
    byModel,
    bySource,
    byBillingSource
  };
}

function buildLedgerSummary(ledger, now = new Date()) {
  const todayKey = formatLocalDateKey(now);
  const monthPrefix = todayKey.slice(0, 7);

  const dayAgg = {};
  let desktopTokens = 0;
  let cliTokens = 0;
  let desktopCostUsd = 0;
  let cliCostUsd = 0;
  let personalApiKeyTokens = 0;
  let personalApiKeyCostUsd = 0;
  let personalApiKeySteps = 0;
  let subscriptionTokens = 0;
  let subscriptionCostUsd = 0;
  let subscriptionSteps = 0;
  let dedupedForkSteps = 0;
  let forkedConversationCount = 0;
  let exactPricedSteps = 0;
  let fallbackPricedSteps = 0;
  const byFamily = {
    gemini: { tokens: 0, costUsd: 0 },
    claude: { tokens: 0, costUsd: 0 },
    gpt: { tokens: 0, costUsd: 0 },
    baseline: { tokens: 0, costUsd: 0 }
  };

  const convos = Object.values(ledger.conversations || {});
  for (const convo of convos) {
    if (!convo || typeof convo.daily !== 'object') continue;
    if (convo.forkedFrom || (Number(convo.dedupedSteps) || 0) > 0) {
      forkedConversationCount += 1;
      dedupedForkSteps += Number(convo.dedupedSteps) || 0;
    }
    const isCli = convo.source === 'cli';
    const convoModel = convo.model || '';
    for (const [dateKey, rec] of Object.entries(convo.daily)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !rec) continue;
      const stepCount = Math.max(1, Number(rec.steps) || 1);
      // Average prompt size per step so >200k tiered Gemini pricing is evaluated per-call rather than per-day sum
      const avgStepCost = calculateStepApiCost({
        model: convoModel,
        inputTokens: (Number(rec.input) || 0) / stepCount,
        cacheWriteTokens: (Number(rec.cacheWrite) || 0) / stepCount,
        cacheReadTokens: (Number(rec.cacheRead) || 0) / stepCount,
        outputTokens: (Number(rec.output) || 0) / stepCount,
        thinkingTokens: (Number(rec.thinking) || 0) / stepCount
      });
      const dayCostUsd = avgStepCost.costUsd * stepCount;
      const inTotal = (Number(rec.input) || 0) + (Number(rec.cacheWrite) || 0) + (Number(rec.cacheRead) || 0);
      const outTotal = Number(rec.output) || 0;
      const dayTotal = inTotal + outTotal;
      if (dayTotal <= 0) continue;

      const recSteps = Number(rec.steps) || 0;
      const apiKeyTok =
        convo.billingSource === 'personal_api_key' && !(Number(rec.apiKeyTokens) > 0)
          ? dayTotal
          : Math.min(dayTotal, Math.max(0, Number(rec.apiKeyTokens) || 0));
      const subTok = Math.max(0, dayTotal - apiKeyTok);
      const apiKeyRatio = dayTotal > 0 ? apiKeyTok / dayTotal : 0;
      const apiKeyCost = dayCostUsd * apiKeyRatio;
      const subCost = dayCostUsd - apiKeyCost;
      const apiKeyRecSteps =
        convo.billingSource === 'personal_api_key' && !(Number(rec.apiKeySteps) > 0)
          ? recSteps
          : Math.min(recSteps, Math.max(0, Number(rec.apiKeySteps) || 0));
      const subRecSteps = Math.max(0, recSteps - apiKeyRecSteps);

      personalApiKeyTokens += apiKeyTok;
      personalApiKeyCostUsd += apiKeyCost;
      personalApiKeySteps += apiKeyRecSteps;
      subscriptionTokens += subTok;
      subscriptionCostUsd += subCost;
      subscriptionSteps += subRecSteps;

      if (!dayAgg[dateKey]) {
        dayAgg[dateKey] = {
          total: 0,
          input: 0,
          cacheWrite: 0,
          cacheRead: 0,
          output: 0,
          steps: 0,
          costUsd: 0,
          desktopTotal: 0,
          cliTotal: 0,
          apiKeyTotal: 0
        };
      }
      const bucket = dayAgg[dateKey];
      bucket.total += dayTotal;
      bucket.input += Number(rec.input) || 0;
      bucket.cacheWrite += Number(rec.cacheWrite) || 0;
      bucket.cacheRead += Number(rec.cacheRead) || 0;
      bucket.output += outTotal;
      bucket.steps += recSteps;
      bucket.costUsd += dayCostUsd;
      bucket.apiKeyTotal += apiKeyTok;

      if (isCli) {
        bucket.cliTotal += dayTotal;
        cliTokens += dayTotal;
        cliCostUsd += dayCostUsd;
      } else {
        bucket.desktopTotal += dayTotal;
        desktopTokens += dayTotal;
        desktopCostUsd += dayCostUsd;
      }

      if (avgStepCost.exactPriced) {
        exactPricedSteps += recSteps;
      } else {
        fallbackPricedSteps += recSteps;
      }
      const famBucket = byFamily[avgStepCost.family] || byFamily.baseline;
      famBucket.tokens += dayTotal;
      famBucket.costUsd += dayCostUsd;
    }
  }

  let totalTokens = 0;
  let totalInputTokens = 0;
  let totalCacheWriteTokens = 0;
  let totalCacheReadTokens = 0;
  let totalOutputTokens = 0;
  let totalSteps = 0;
  let totalCostUsd = 0;
  let todayTokens = 0;
  let todayCostUsd = 0;
  let monthTokens = 0;
  let monthCostUsd = 0;

  for (const [dateKey, b] of Object.entries(dayAgg)) {
    totalTokens += b.total;
    totalInputTokens += b.input;
    totalCacheWriteTokens += b.cacheWrite;
    totalCacheReadTokens += b.cacheRead;
    totalOutputTokens += b.output;
    totalSteps += b.steps;
    totalCostUsd += b.costUsd;
    if (dateKey === todayKey) {
      todayTokens += b.total;
      todayCostUsd += b.costUsd;
    }
    if (dateKey.startsWith(monthPrefix)) {
      monthTokens += b.total;
      monthCostUsd += b.costUsd;
    }
  }

  const recent14Days = [];
  let last14dTokens = 0;
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = formatLocalDateKey(d);
    const b = dayAgg[key] || {
      total: 0,
      input: 0,
      cacheWrite: 0,
      cacheRead: 0,
      output: 0,
      steps: 0,
      costUsd: 0,
      desktopTotal: 0,
      cliTotal: 0,
      apiKeyTotal: 0
    };
    last14dTokens += b.total;
    recent14Days.push({
      date: key,
      total: Math.round(b.total),
      inTok: Math.round(b.input + b.cacheWrite + b.cacheRead),
      outTok: Math.round(b.output),
      cacheWrite: Math.round(b.cacheWrite),
      cacheRead: Math.round(b.cacheRead),
      steps: b.steps,
      costUsd: Math.round(b.costUsd * 1000) / 1000,
      desktopTotal: Math.round(b.desktopTotal),
      cliTotal: Math.round(b.cliTotal),
      apiKeyTotal: Math.round(b.apiKeyTotal || 0)
    });
  }

  // Build 52-week (364-day) series ending today with dynamic quartile intensity levels (0..4)
  const rawHeatmap = [];
  let maxDailyHeatmap = 0;
  for (let i = 363; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = formatLocalDateKey(d);
    const b = dayAgg[key];
    const tok = b ? Math.round(b.total) : 0;
    if (tok > maxDailyHeatmap) maxDailyHeatmap = tok;
    rawHeatmap.push({
      date: key,
      dow: d.getDay(),
      total: tok,
      steps: b ? b.steps : 0,
      costUsd: b ? Math.round(b.costUsd * 100) / 100 : 0,
      desktopTotal: b ? Math.round(b.desktopTotal) : 0,
      cliTotal: b ? Math.round(b.cliTotal) : 0,
      apiKeyTotal: b ? Math.round(b.apiKeyTotal || 0) : 0
    });
  }

  const heatmap52Weeks = rawHeatmap.map((cell) => {
    let level = 0;
    if (cell.total > 0 && maxDailyHeatmap > 0) {
      const ratio = cell.total / maxDailyHeatmap;
      if (ratio >= 0.7) level = 4;
      else if (ratio >= 0.4) level = 3;
      else if (ratio >= 0.15) level = 2;
      else level = 1;
    }
    return { ...cell, level };
  });

  const roundUsd = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const monthRoiMultiplier =
    monthCostUsd > 0 ? Math.round((monthCostUsd / PRO_MONTHLY_SUBSCRIPTION_USD) * 100) / 100 : 0;
  const sankey = getLedgerSankeyBreakdown(ledger, '');

  return {
    ok: true,
    todayKey,
    totals: {
      todayTokens: Math.round(todayTokens),
      last14dTokens: Math.round(last14dTokens),
      monthTokens: Math.round(monthTokens),
      totalTokens: Math.round(totalTokens),
      desktopTokens: Math.round(desktopTokens),
      cliTokens: Math.round(cliTokens),
      personalApiKeyTokens: Math.round(personalApiKeyTokens),
      subscriptionTokens: Math.round(subscriptionTokens),
      totalInputTokens: Math.round(totalInputTokens),
      totalCacheWriteTokens: Math.round(totalCacheWriteTokens),
      totalCacheReadTokens: Math.round(totalCacheReadTokens),
      totalOutputTokens: Math.round(totalOutputTokens),
      totalSteps,
      conversationCount: convos.length,
      dedupedForkSteps,
      forkedConversationCount
    },
    pricing: {
      todayCostUsd: roundUsd(todayCostUsd),
      monthCostUsd: roundUsd(monthCostUsd),
      totalCostUsd: roundUsd(totalCostUsd),
      desktopCostUsd: roundUsd(desktopCostUsd),
      cliCostUsd: roundUsd(cliCostUsd),
      personalApiKeyCostUsd: roundUsd(personalApiKeyCostUsd),
      subscriptionCostUsd: roundUsd(subscriptionCostUsd),
      exactPricedSteps,
      fallbackPricedSteps,
      proMonthlyReferenceUsd: PRO_MONTHLY_SUBSCRIPTION_USD,
      monthRoiMultiplier,
      byFamily: {
        gemini: { tokens: Math.round(byFamily.gemini.tokens), costUsd: roundUsd(byFamily.gemini.costUsd) },
        claude: { tokens: Math.round(byFamily.claude.tokens), costUsd: roundUsd(byFamily.claude.costUsd) },
        gpt: { tokens: Math.round(byFamily.gpt.tokens), costUsd: roundUsd(byFamily.gpt.costUsd) },
        baseline: {
          tokens: Math.round(byFamily.baseline.tokens),
          costUsd: roundUsd(byFamily.baseline.costUsd)
        }
      }
    },
    billingSources: {
      subscription: {
        tokens: Math.round(subscriptionTokens),
        costUsd: roundUsd(subscriptionCostUsd),
        steps: subscriptionSteps
      },
      personal_api_key: {
        tokens: Math.round(personalApiKeyTokens),
        costUsd: roundUsd(personalApiKeyCostUsd),
        steps: personalApiKeySteps
      }
    },
    recent14Days,
    heatmap52Weeks,
    sankey
  };
}

const sqliteEnrichMetaCache = new Map();

function computeTopologicalForkDepth(item, itemByConvoId, memo = new Map(), visiting = new Set()) {
  if (!item || !item.forkedFrom) return 0;
  const cid = item.job.conversationId;
  if (memo.has(cid)) return memo.get(cid);
  if (visiting.has(cid)) return 1;
  visiting.add(cid);
  const parent = itemByConvoId.get(item.forkedFrom);
  const depth = parent ? 1 + computeTopologicalForkDepth(parent, itemByConvoId, memo, visiting) : 1;
  visiting.delete(cid);
  memo.set(cid, depth);
  return depth;
}

function mergeLiveConversationIntoLedger(ledger, lc) {
  if (!lc || typeof lc !== 'object') return false;
  const rawId = String(lc.conversationId || lc.convoId || '').trim().toLowerCase();
  if (!rawId) return false;
  const convoKey = rawId.startsWith('desktop:') || rawId.startsWith('cli:') ? rawId : `desktop:${rawId}`;
  const lcBilling = detectRecordBillingSource(lc);
  const lcProject =
    String(lc.projectName || '').trim() ||
    deriveProjectNameFromUriOrPath(lc.workspaceUri || lc.workspacePath || '');
  const lcForkedFrom = extractForkParentFromObject(lc);
  const incomingDaily = {};
  if (Array.isArray(lc.turns)) {
    for (const t of lc.turns) {
      if (!t) continue;
      const tsMs = (Number(t.endSec || t.startSec) || 0) * 1000;
      const dKey = formatLocalDateKey(tsMs > 0 ? new Date(tsMs) : new Date());
      if (!incomingDaily[dKey]) {
        incomingDaily[dKey] = createEmptyDayBucket();
      }
      const cw = Math.max(0, Number(t.cacheWriteTokens) || 0);
      const freshTotal = Math.max(0, Number(t.freshInputTokens) || 0);
      const pureIn = Math.max(0, freshTotal - cw);
      const cr = Math.max(0, Number(t.cacheReadTokens) || 0);
      const out = Math.max(0, Number(t.outputTokens) || 0);
      const turnSteps = Math.max(0, Number(t.llmCalls || t.stepCount) || 0);
      incomingDaily[dKey].input += pureIn;
      incomingDaily[dKey].cacheWrite += cw;
      incomingDaily[dKey].cacheRead += cr;
      incomingDaily[dKey].output += out;
      incomingDaily[dKey].thinking += Math.max(0, Number(t.thinkingTokens) || 0);
      incomingDaily[dKey].steps += turnSteps;
      const turnBilling = detectRecordBillingSource(t);
      if (turnBilling === 'personal_api_key' || lcBilling === 'personal_api_key') {
        incomingDaily[dKey].apiKeyTokens += pureIn + cw + cr + out;
        incomingDaily[dKey].apiKeySteps += turnSteps;
      }
    }
  } else if (lc.daily && typeof lc.daily === 'object') {
    Object.assign(incomingDaily, lc.daily);
  }
  const modelStr = String(lc.responseModel || lc.modelName || lc.model || '').trim();
  return mergeConversationSnapshot(ledger, convoKey, 'desktop', modelStr, incomingDaily, {
    project: lcProject,
    forkedFrom: lcForkedFrom,
    billingSource: lcBilling
  });
}

function loadParsedTranscriptCached(ledgerFile, job) {
  const st = job.st;
  const cacheKey = `${ledgerFile}|${job.filePath}`;
  const cached = transcriptCursorCache.get(cacheKey);
  if (cached && cached.size === st.size && cached.mtimeMs === st.mtimeMs) {
    return cached.parsed;
  }
  const content = fs.readFileSync(job.filePath, 'utf8');
  const parsed = parseTranscriptJsonlContent(content, st.mtimeMs);
  if (transcriptCursorCache.size > 1500) {
    const firstKey = transcriptCursorCache.keys().next().value;
    if (firstKey) transcriptCursorCache.delete(firstKey);
  }
  transcriptCursorCache.set(cacheKey, {
    size: st.size,
    mtimeMs: st.mtimeMs,
    parsed
  });
  return parsed;
}

function isQuickDiskProbeUnchanged(cachedState, ledgerFile, deskRoot, cliRoot) {
  if (!cachedState) return false;
  const ledgerSig = statFileSignature(ledgerFile);
  if (ledgerSig !== cachedState.ledgerFileSig) return false;

  const brainDir = path.join(deskRoot, 'brain');
  if (statDirQuickSignature(brainDir, true) !== cachedState.brainDirSig) return false;
  if (statDirQuickSignature(cliRoot, false) !== cachedState.cliDirSig) return false;

  // Verify hot (or all, when <= 64) tracked transcript files in-place
  for (const probe of cachedState.hotProbes) {
    if (statFileSignature(probe.filePath) !== probe.sig) return false;
  }
  return true;
}

function buildHotProbesFromJobs(jobs) {
  if (!Array.isArray(jobs) || jobs.length === 0) return [];
  const selected =
    jobs.length <= 64
      ? jobs
      : [...jobs]
          .sort((a, b) => (b.st.mtimeMs || 0) - (a.st.mtimeMs || 0))
          .slice(0, HOT_TRANSCRIPT_PROBE_COUNT);
  return selected.map((j) => ({
    filePath: j.filePath,
    sig: `${j.st.size}:${j.st.mtimeMs}`
  }));
}

function buildDiskManifestSignature(jobs) {
  if (!Array.isArray(jobs) || jobs.length === 0) return 'empty';
  const sorted = [...jobs].sort((a, b) => a.convoKey.localeCompare(b.convoKey));
  const hash = crypto.createHash('sha1');
  for (const j of sorted) {
    hash.update(j.convoKey);
    hash.update('|');
    hash.update(String(j.st.size));
    hash.update(':');
    hash.update(String(j.st.mtimeMs));
    hash.update('\n');
  }
  return `${sorted.length}:${hash.digest('hex')}`;
}

function rememberLedgerSyncState(scopeKey, state) {
  if (ledgerSyncStateCache.size >= 16 && !ledgerSyncStateCache.has(scopeKey)) {
    const oldest = ledgerSyncStateCache.keys().next().value;
    if (oldest) ledgerSyncStateCache.delete(oldest);
  }
  ledgerSyncStateCache.set(scopeKey, state);
}

function syncUsageLedger(options = {}) {
  const ledgerFile = options.ledgerFile || DEFAULT_LEDGER_FILE;
  const home = os.homedir();
  const deskRoot = options.antigravityDir || path.join(home, '.gemini', 'antigravity');
  const cliRoot = options.cliDir || path.join(home, '.gemini', 'antigravity-cli');
  const nowDate = options.now instanceof Date ? options.now : new Date();
  const todayKey = formatLocalDateKey(nowDate);
  const nowMs = Date.now();
  const disableSqlite = options.disableSqliteEnrichment === true || options._forceDisableSqlite === true;
  const maxSqliteEnrich =
    options.maxSqliteEnrichPerSync === undefined ? 12 : Number(options.maxSqliteEnrichPerSync);

  const scopeKey = `${path.resolve(ledgerFile)}|${path.resolve(deskRoot)}|${path.resolve(cliRoot)}`;
  const cachedState = ledgerSyncStateCache.get(scopeKey);
  const hasLive = Boolean(options.liveConversation && typeof options.liveConversation === 'object');

  // Fast Path 1: No liveConversation & disk unchanged -> < 5ms short-circuit return
  if (
    !hasLive &&
    !options.forceDiskRescan &&
    cachedState &&
    cachedState.todayKey === todayKey &&
    cachedState.disableSqlite === disableSqlite &&
    (cachedState.totalJobs <= 64 || nowMs - cachedState.lastFullSweepAt < FULL_DISK_SWEEP_TTL_MS)
  ) {
    if (isQuickDiskProbeUnchanged(cachedState, ledgerFile, deskRoot, cliRoot)) {
      return cachedState.summary;
    }
  }

  // Fast Path 2: liveConversation-only incremental merge without re-scanning 900+ disk transcripts
  if (
    hasLive &&
    !options.forceDiskRescan &&
    cachedState &&
    cachedState.todayKey === todayKey &&
    nowMs - cachedState.lastFullSweepAt < LIVE_FAST_PATH_TTL_MS
  ) {
    const currentLedgerSig = statFileSignature(ledgerFile);
    if (currentLedgerSig === cachedState.ledgerFileSig) {
      const liveDirty = mergeLiveConversationIntoLedger(cachedState.ledger, options.liveConversation);
      if (liveDirty && !cachedState.ledger._transientReadLock) {
        try {
          writeLedgerAtomically(ledgerFile, cachedState.ledger);
        } catch {}
        cachedState.ledgerFileSig = statFileSignature(ledgerFile);
        cachedState.summary = buildLedgerSummary(cachedState.ledger, nowDate);
      }
      return cachedState.summary;
    }
  }

  const ledger = readLedgerFromDisk(ledgerFile);
  let dirty = false;

  const jobs = discoverTranscriptFiles({
    antigravityDir: options.antigravityDir || '',
    cliDir: options.cliDir || ''
  });
  const fullManifestSig = buildDiskManifestSignature(jobs);
  const currentLedgerSig = statFileSignature(ledgerFile);
  const brainDirSig = statDirQuickSignature(path.join(deskRoot, 'brain'), true);
  const cliDirSig = statDirQuickSignature(cliRoot, false);

  // Full-sweep manifest short-circuit: nothing on disk actually changed since last scan
  if (
    !hasLive &&
    !options.forceDiskRescan &&
    !ledger._transientReadLock &&
    cachedState &&
    cachedState.fullManifestSig === fullManifestSig &&
    cachedState.ledgerFileSig === currentLedgerSig &&
    cachedState.todayKey === todayKey &&
    cachedState.disableSqlite === disableSqlite
  ) {
    cachedState.lastFullSweepAt = nowMs;
    cachedState.brainDirSig = brainDirSig;
    cachedState.cliDirSig = cliDirSig;
    cachedState.hotProbes = buildHotProbesFromJobs(jobs);
    return cachedState.summary;
  }

  // Phase 1: Partition transcripts into unchanged-archived vs dirty/new (skip reading unchanged historical logs!)
  const jobByConvoId = new Map();
  for (const job of jobs) {
    jobByConvoId.set(job.conversationId, job);
  }

  const changedJobs = [];
  const sqliteBackfillOnlyJobs = [];

  for (const job of jobs) {
    const curTxSig = `${job.st.size}:${Math.round(job.st.mtimeMs || 0)}`;
    const existing = ledger.conversations[job.convoKey];
    const alreadyArchived = Boolean(
      existing &&
        (existing.txSig === curTxSig ||
          (!existing.txSig && existing.updatedAt > 0 && (job.st.mtimeMs || 0) < existing.updatedAt - 5000))
    );

    if (alreadyArchived) {
      if (!existing.txSig) {
        existing.txSig = curTxSig;
        dirty = true;
      }
      // If an already-archived desktop conversation still has never been SQLite-checked and lacks model or project,
      // allow bounded incremental backfill without re-parsing its transcript.jsonl.
      if (!disableSqlite && job.source === 'desktop' && existing.sqliteChecked !== true) {
        const hasExactModel = Boolean(existing.model && normalizeModelPricingKey(existing.model));
        if (hasExactModel && existing.project) {
          existing.sqliteChecked = true;
          dirty = true;
        } else {
          sqliteBackfillOnlyJobs.push({ job, existing, curTxSig });
        }
      }
      continue;
    }

    changedJobs.push({ job, existing, curTxSig });
  }

  // Phase 1b: Parse only changed/new transcripts + gather fork-deduplication peer transcripts
  const activeJobMap = new Map(); // convoKey -> loadedItem
  const loadJobItem = (job, curTxSig, isChanged) => {
    if (activeJobMap.has(job.convoKey)) return activeJobMap.get(job.convoKey);
    try {
      const parsed = loadParsedTranscriptCached(ledgerFile, job);
      const sidecar =
        job.source === 'desktop'
          ? readBrainSidecarMetadata(job.taskDir)
          : { forkedFrom: '', projectName: '' };
      const existing = ledger.conversations[job.convoKey];
      const model = parsed.model || existing?.model || '';
      const forkedFrom = parsed.forkedFrom || sidecar.forkedFrom || existing?.forkedFrom || '';
      const project = parsed.projectName || sidecar.projectName || existing?.project || '';
      const item = {
        job,
        st: job.st,
        curTxSig,
        existing,
        isChanged,
        parsed,
        model,
        forkedFrom,
        project,
        billingSource: parsed.billingSource || 'subscription',
        markSqliteChecked: Boolean(existing?.sqliteChecked)
      };
      activeJobMap.set(job.convoKey, item);
      return item;
    } catch {
      return null;
    }
  };

  for (const entry of changedJobs) {
    loadJobItem(entry.job, entry.curTxSig, true);
  }

  // Phase 2: Bounded SQLite metadata enrichment (NEVER re-probe solely because !forkedFrom!)
  let freshDbReads = 0;
  if (!disableSqlite) {
    const runSqliteEnrich = (conversationId, curTxSig, target) => {
      const dbPath = path.join(deskRoot, 'conversations', `${conversationId}.db`);
      let dbSt = null;
      try {
        dbSt = fs.statSync(dbPath);
      } catch {
        target.markSqliteChecked = true;
        return null;
      }
      if (!dbSt || !dbSt.isFile()) {
        target.markSqliteChecked = true;
        return null;
      }
      const enrichKey = `${dbPath}|${dbSt.size}|${Math.round(dbSt.mtimeMs || 0)}`;
      let dbMeta = sqliteEnrichMetaCache.get(enrichKey);
      if (!dbMeta) {
        if (maxSqliteEnrich > 0 && freshDbReads >= maxSqliteEnrich) return null;
        freshDbReads += 1;
        try {
          const telem = readConversationDbTelemetry(conversationId, {
            antigravityDir: deskRoot,
            limit: 1,
            _forceDisableSqlite: options._forceDisableSqlite
          });
          dbMeta = {
            model: telem.responseModel || telem.modelDisplayName || telem.modelEnumName || '',
            project: telem.projectName || '',
            parentCascadeId: telem.parentCascadeId || '',
            billingSource: telem.billingSource || 'subscription'
          };
          if (sqliteEnrichMetaCache.size > 1500) {
            const oldest = sqliteEnrichMetaCache.keys().next().value;
            if (oldest) sqliteEnrichMetaCache.delete(oldest);
          }
          sqliteEnrichMetaCache.set(enrichKey, dbMeta);
        } catch {
          target.markSqliteChecked = true;
          return null;
        }
      }
      target.markSqliteChecked = true;
      return dbMeta;
    };

    // Enrich changed desktop items first (prioritize most recently modified)
    const activeEnrichCandidates = Array.from(activeJobMap.values())
      .filter((item) => {
        if (item.job.source !== 'desktop') return false;
        const hasExactModel = Boolean(item.model && normalizeModelPricingKey(item.model));
        if (hasExactModel && item.project) {
          item.markSqliteChecked = true;
          return false;
        }
        return !item.existing?.sqliteChecked || item.isChanged;
      })
      .sort((a, b) => (b.st.mtimeMs || 0) - (a.st.mtimeMs || 0));

    for (const item of activeEnrichCandidates) {
      const dbMeta = runSqliteEnrich(item.job.conversationId, item.curTxSig, item);
      if (!dbMeta) continue;
      if (dbMeta.model && (!item.model || !normalizeModelPricingKey(item.model))) {
        item.model = dbMeta.model;
      }
      if (dbMeta.project && !item.project) {
        item.project = dbMeta.project;
      }
      if (dbMeta.parentCascadeId && !item.forkedFrom && dbMeta.parentCascadeId !== item.job.conversationId) {
        item.forkedFrom = dbMeta.parentCascadeId;
      }
      if (dbMeta.billingSource === 'personal_api_key' && item.billingSource === 'subscription') {
        item.billingSource = 'personal_api_key';
      }
    }

    // Use a small bounded slice of SQLite budget to gradually backfill older archived sessions missing model/project
    const maxBackfill = maxSqliteEnrich > 0 ? Math.min(4, Math.max(0, maxSqliteEnrich - freshDbReads)) : Infinity;
    if (sqliteBackfillOnlyJobs.length > 0 && maxBackfill > 0) {
      sqliteBackfillOnlyJobs.sort((a, b) => (b.job.st.mtimeMs || 0) - (a.job.st.mtimeMs || 0));
      let backfillDone = 0;
      for (const bf of sqliteBackfillOnlyJobs) {
        if (backfillDone >= maxBackfill) break;
        backfillDone += 1;
        const target = { markSqliteChecked: false };
        const dbMeta = runSqliteEnrich(bf.job.conversationId, bf.curTxSig, target);
        if (dbMeta) {
          if (dbMeta.model && (!bf.existing.model || !normalizeModelPricingKey(bf.existing.model))) {
            bf.existing.model = dbMeta.model;
            dirty = true;
          }
          if (dbMeta.project && !bf.existing.project) {
            bf.existing.project = dbMeta.project;
            dirty = true;
          }
          if (
            dbMeta.parentCascadeId &&
            !bf.existing.forkedFrom &&
            dbMeta.parentCascadeId !== bf.job.conversationId
          ) {
            bf.existing.forkedFrom = dbMeta.parentCascadeId;
            dirty = true;
          }
        }
        if (target.markSqliteChecked && bf.existing.sqliteChecked !== true) {
          bf.existing.sqliteChecked = true;
          dirty = true;
        }
      }
    }
  }

  // Pull in fork-dedupe peer transcripts ONLY when there are changed/new jobs (so incremental forks still dedupe against archived parents!)
  if (changedJobs.length > 0 && activeJobMap.size < jobs.length) {
    const peerIdsToLoad = new Set();
    for (const item of activeJobMap.values()) {
      if (item.forkedFrom && jobByConvoId.has(item.forkedFrom)) {
        peerIdsToLoad.add(item.forkedFrom);
      }
    }
    // Also pull up to 24 peer conversations modified within 48h of any changed job (catches implicit forks lacking forkedFromCascadeId)
    let minChangedMtime = Infinity;
    let maxChangedMtime = 0;
    for (const entry of changedJobs) {
      const mt = entry.job.st.mtimeMs || 0;
      if (mt < minChangedMtime) minChangedMtime = mt;
      if (mt > maxChangedMtime) maxChangedMtime = mt;
    }
    const peerWindowMs = 48 * 3600 * 1000;
    const nearbyPeers = jobs
      .filter((j) => {
        if (activeJobMap.has(j.convoKey) || peerIdsToLoad.has(j.conversationId)) return false;
        const mt = j.st.mtimeMs || 0;
        return mt >= minChangedMtime - peerWindowMs && mt <= maxChangedMtime + peerWindowMs;
      })
      .sort((a, b) => (b.st.mtimeMs || 0) - (a.st.mtimeMs || 0))
      .slice(0, 24);
    for (const pj of nearbyPeers) peerIdsToLoad.add(pj.conversationId);

    for (const pid of peerIdsToLoad) {
      const pJob = jobByConvoId.get(pid);
      if (!pJob || activeJobMap.has(pJob.convoKey)) continue;
      const pSig = `${pJob.st.size}:${Math.round(pJob.st.mtimeMs || 0)}`;
      loadJobItem(pJob, pSig, false);
    }
  }

  // Phase 3 & 4: Topological sort & cross-session fork deduplication ONLY across the active/changed set
  if (activeJobMap.size > 0) {
    const loadedJobs = Array.from(activeJobMap.values());
    const itemByConvoId = new Map();
    for (const item of loadedJobs) {
      itemByConvoId.set(item.job.conversationId, item);
    }
    const depthMemo = new Map();
    for (const item of loadedJobs) {
      item.forkDepth = computeTopologicalForkDepth(item, itemByConvoId, depthMemo);
    }

    loadedJobs.sort((a, b) => {
      if (a.forkDepth !== b.forkDepth) return a.forkDepth - b.forkDepth;
      const tsA = a.parsed.earliestTimestamp || '';
      const tsB = b.parsed.earliestTimestamp || '';
      if (tsA && tsB && tsA !== tsB) return tsA.localeCompare(tsB);
      const birthA = Number(a.st.birthtimeMs || a.st.mtimeMs || 0);
      const birthB = Number(b.st.birthtimeMs || b.st.mtimeMs || 0);
      if (birthA !== birthB) return birthA - birthB;
      return a.job.convoKey.localeCompare(b.job.convoKey);
    });

    const claimedMessageIds = new Set();
    const claimedStepSigs = new Set();
    const claimedForkLooseSigs = new Set();

    for (const item of loadedJobs) {
      const steps = Array.isArray(item.parsed.steps) ? item.parsed.steps : [];
      const jobModelKey = normalizeModelPricingKey(item.model) || String(item.model || '').toLowerCase();
      const hasForkHint = Boolean(item.forkedFrom);

      const dedupedDaily = {};
      const convoMessageIds = [];
      const convoStepSigs = [];
      const convoForkLooseSigs = [];
      let dedupedSteps = 0;
      let sawApiKey = false;
      let sawSubscription = false;

      for (const step of steps) {
        const effModelKey = step.modelKey || jobModelKey;
        const midKey = step.messageId ? `mid:${step.messageId}` : '';
        const sigKey = step.createdAt
          ? `ts:${step.createdAt}|m:${effModelKey}|i:${step.inTok}|cw:${step.cwTok}|cr:${step.crTok}|o:${step.outTok}`
          : '';
        const looseKey = step.createdAt
          ? `loose:${step.createdAt}|i:${step.inTok}|cw:${step.cwTok}|cr:${step.crTok}|o:${step.outTok}`
          : '';

        const isDuplicate =
          (midKey && claimedMessageIds.has(midKey)) ||
          (sigKey && claimedStepSigs.has(sigKey)) ||
          (hasForkHint && looseKey && claimedForkLooseSigs.has(looseKey));

        if (isDuplicate) {
          dedupedSteps += 1;
          continue;
        }

        if (midKey) convoMessageIds.push(midKey);
        if (sigKey) convoStepSigs.push(sigKey);
        if (looseKey) convoForkLooseSigs.push(looseKey);

        if (!dedupedDaily[step.dateKey]) {
          dedupedDaily[step.dateKey] = createEmptyDayBucket();
        }
        const dBucket = dedupedDaily[step.dateKey];
        dBucket.input += step.inTok;
        dBucket.cacheWrite += step.cwTok;
        dBucket.cacheRead += step.crTok;
        dBucket.output += step.outTok;
        dBucket.thinking += step.thTok;
        dBucket.steps += 1;
        const stepTotal = step.inTok + step.cwTok + step.crTok + step.outTok;
        if (step.billingSource === 'personal_api_key') {
          dBucket.apiKeyTokens += stepTotal;
          dBucket.apiKeySteps += 1;
          sawApiKey = true;
        } else {
          sawSubscription = true;
        }
      }

      for (const k of convoMessageIds) claimedMessageIds.add(k);
      for (const k of convoStepSigs) claimedStepSigs.add(k);
      for (const k of convoForkLooseSigs) claimedForkLooseSigs.add(k);

      // Peer transcripts loaded solely to seed claim sets do not need re-merging unless changed
      if (!item.isChanged && dedupedSteps === 0) continue;

      let effectiveBilling = item.billingSource;
      if (sawApiKey && sawSubscription) effectiveBilling = 'mixed';
      else if (sawApiKey) effectiveBilling = 'personal_api_key';
      else if (sawSubscription) effectiveBilling = 'subscription';

      if (Object.keys(dedupedDaily).length > 0 || dedupedSteps > 0) {
        if (
          mergeConversationSnapshot(ledger, item.job.convoKey, item.job.source, item.model, dedupedDaily, {
            project: item.project,
            forkedFrom: item.forkedFrom,
            billingSource: effectiveBilling,
            dedupedSteps,
            txSig: item.curTxSig,
            sqliteChecked: item.markSqliteChecked,
            authoritativeReset: dedupedSteps > 0
          })
        ) {
          dirty = true;
        }
      }
    }
  }

  if (hasLive) {
    if (mergeLiveConversationIntoLedger(ledger, options.liveConversation)) {
      dirty = true;
    }
  }

  if (dirty && !ledger._transientReadLock) {
    try {
      writeLedgerAtomically(ledgerFile, ledger);
    } catch {}
  }

  const summary = buildLedgerSummary(ledger, nowDate);

  if (!ledger._transientReadLock) {
    rememberLedgerSyncState(scopeKey, {
      lastFullSweepAt: Date.now(),
      todayKey,
      disableSqlite,
      totalJobs: jobs.length,
      ledgerFileSig: statFileSignature(ledgerFile),
      brainDirSig,
      cliDirSig,
      fullManifestSig,
      hotProbes: buildHotProbesFromJobs(jobs),
      ledger,
      summary
    });
  }

  return summary;
}

// === Zero-Python Multimodal Attachment Token & Blind-Spot Inspector ===
function parseImageHeaderDimensions(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 10) {
    return { format: '', width: 0, height: 0 };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A + IHDR
  if (
    buf.length >= 24 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return {
      format: 'png',
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20)
    };
  }

  // GIF87a / GIF89a
  if (
    buf.length >= 10 &&
    buf[0] === 0x47 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x38
  ) {
    return {
      format: 'gif',
      width: buf.readUInt16LE(6),
      height: buf.readUInt16LE(8)
    };
  }

  // BMP
  if (buf.length >= 26 && buf[0] === 0x42 && buf[1] === 0x4d) {
    return {
      format: 'bmp',
      width: Math.abs(buf.readInt32LE(18)),
      height: Math.abs(buf.readInt32LE(22))
    };
  }

  // WebP (RIFF....WEBP)
  if (
    buf.length >= 30 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    const chunkType = buf.toString('ascii', 12, 16);
    if (chunkType === 'VP8X' && buf.length >= 30) {
      const w = 1 + buf.readUIntLE(24, 3);
      const h = 1 + buf.readUIntLE(27, 3);
      return { format: 'webp', width: w, height: h };
    }
    if (chunkType === 'VP8L' && buf.length >= 25 && buf[20] === 0x2f) {
      const bits = buf.readUInt32LE(21);
      const w = (bits & 0x3fff) + 1;
      const h = ((bits >>> 14) & 0x3fff) + 1;
      return { format: 'webp', width: w, height: h };
    }
    if (
      chunkType === 'VP8 ' &&
      buf.length >= 30 &&
      buf[23] === 0x9d &&
      buf[24] === 0x01 &&
      buf[25] === 0x2a
    ) {
      const w = buf.readUInt16LE(26) & 0x3fff;
      const h = buf.readUInt16LE(28) & 0x3fff;
      return { format: 'webp', width: w, height: h };
    }
  }

  // JPEG (FF D8 ... SOFn)
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let pos = 2;
    while (pos + 9 < buf.length) {
      if (buf[pos] !== 0xff) {
        pos += 1;
        continue;
      }
      while (pos < buf.length && buf[pos] === 0xff) pos += 1;
      if (pos >= buf.length) break;
      const marker = buf[pos];
      pos += 1;
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;
      if (pos + 2 > buf.length) break;
      const segLen = buf.readUInt16BE(pos);
      if (segLen < 2) break;
      const isSof =
        marker >= 0xc0 &&
        marker <= 0xcf &&
        marker !== 0xc4 &&
        marker !== 0xc8 &&
        marker !== 0xcc;
      if (isSof && pos + 7 <= buf.length) {
        return {
          format: 'jpeg',
          height: buf.readUInt16BE(pos + 3),
          width: buf.readUInt16BE(pos + 5)
        };
      }
      pos += segLen;
    }
  }

  return { format: '', width: 0, height: 0 };
}

function estimateGeminiImageTokens(width, height) {
  const w = Number(width) || 0;
  const h = Number(height) || 0;
  if (w <= 0 || h <= 0) {
    return { tokens: 258, tiles: 1, estimated: true };
  }
  if (w <= 384 && h <= 384) {
    return { tokens: 258, tiles: 1, estimated: false };
  }
  const tiles = Math.ceil(w / 768) * Math.ceil(h / 768);
  return {
    tokens: tiles * 258,
    tiles,
    estimated: false
  };
}

function readZipEntryUtf8(zipBuf, localHeaderOffset, compMethod, compSize) {
  if (localHeaderOffset < 0 || localHeaderOffset + 30 > zipBuf.length) return '';
  if (zipBuf.readUInt32LE(localHeaderOffset) !== 0x04034b50) return '';
  const nameLen = zipBuf.readUInt16LE(localHeaderOffset + 26);
  const extraLen = zipBuf.readUInt16LE(localHeaderOffset + 28);
  const dataStart = localHeaderOffset + 30 + nameLen + extraLen;
  if (dataStart + compSize > zipBuf.length) return '';
  const slice = zipBuf.subarray(dataStart, dataStart + compSize);
  if (compMethod === 0) {
    return slice.toString('utf8');
  }
  if (compMethod === 8) {
    const inflated = zlib.inflateRawSync(slice, { maxOutputLength: 2 * 1024 * 1024 });
    return inflated.toString('utf8');
  }
  return '';
}

function inspectZipOpenXmlBuffer(zipBuf, ext) {
  const result = {
    embeddedMediaCount: 0,
    chartCount: 0,
    hiddenSheets: [],
    xmlUncompressedBytes: 0,
    estimatedTokens: 0,
    blindSpotWarnings: []
  };
  if (!Buffer.isBuffer(zipBuf) || zipBuf.length < 22) return result;

  let eocdOffset = -1;
  const minPos = Math.max(0, zipBuf.length - 65557);
  for (let i = zipBuf.length - 22; i >= minPos; i--) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) return result;

  const totalEntries = zipBuf.readUInt16LE(eocdOffset + 10);
  const cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);
  let ptr = cdOffset;

  for (let idx = 0; idx < totalEntries && ptr + 46 <= zipBuf.length; idx++) {
    if (zipBuf.readUInt32LE(ptr) !== 0x02014b50) break;
    const compMethod = zipBuf.readUInt16LE(ptr + 10);
    const compSize = zipBuf.readUInt32LE(ptr + 20);
    const uncompSize = zipBuf.readUInt32LE(ptr + 24);
    const nameLen = zipBuf.readUInt16LE(ptr + 28);
    const extraLen = zipBuf.readUInt16LE(ptr + 30);
    const commentLen = zipBuf.readUInt16LE(ptr + 32);
    const localHeaderOffset = zipBuf.readUInt32LE(ptr + 42);
    if (ptr + 46 + nameLen > zipBuf.length) break;

    const entryName = zipBuf.toString('utf8', ptr + 46, ptr + 46 + nameLen);
    ptr += 46 + nameLen + extraLen + commentLen;

    if (/^(?:xl|word|ppt)\/media\//i.test(entryName)) {
      result.embeddedMediaCount += 1;
    } else if (/^(?:xl|word|ppt)\/charts\//i.test(entryName)) {
      result.chartCount += 1;
    } else if (
      /^(?:word\/document\.xml|xl\/sharedStrings\.xml|xl\/worksheets\/sheet\d+\.xml|ppt\/slides\/slide\d+\.xml)$/i.test(
        entryName
      )
    ) {
      result.xmlUncompressedBytes += uncompSize;
    }

    if (ext === '.xlsx' && entryName.toLowerCase() === 'xl/workbook.xml' && uncompSize <= 2 * 1024 * 1024) {
      try {
        const wbXml = readZipEntryUtf8(zipBuf, localHeaderOffset, compMethod, compSize);
        const sheetTags = wbXml.match(/<sheet\b[^>]*>/gi) || [];
        for (const tag of sheetTags) {
          const stateMatch = tag.match(/\bstate\s*=\s*["'](hidden|veryHidden)["']/i);
          if (stateMatch) {
            const nameMatch = tag.match(/\bname\s*=\s*["']([^"']+)["']/i);
            result.hiddenSheets.push(nameMatch ? nameMatch[1] : 'HiddenSheet');
          }
        }
      } catch {}
    }
  }

  const approxTextTokens = Math.ceil(result.xmlUncompressedBytes / 14);
  const mediaTokens = result.embeddedMediaCount * 258;
  result.estimatedTokens = Math.max(32, approxTextTokens + mediaTokens);

  if (result.hiddenSheets.length > 0) {
    result.blindSpotWarnings.push(`含 ${result.hiddenSheets.length} 个隐藏工作表 (${result.hiddenSheets.slice(0, 3).join(', ')})`);
  }
  if (result.embeddedMediaCount > 0) {
    result.blindSpotWarnings.push(`内嵌 ${result.embeddedMediaCount} 张媒体图片`);
  }
  if (result.chartCount > 0) {
    result.blindSpotWarnings.push(`内嵌 ${result.chartCount} 个图表对象`);
  }

  return result;
}

const ALLOWED_ATTACHMENT_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.bmp',
  '.xlsx',
  '.docx',
  '.pptx',
  '.pdf'
]);

const attachmentCache = new Map();

function inspectAttachmentFile(rawUriOrPath) {
  const localPath = fileUriToLocalPath(rawUriOrPath);
  if (!localPath) {
    return { ok: false, path: '', error: 'Invalid attachment path' };
  }
  const initialExt = path.extname(localPath).toLowerCase();
  if (!ALLOWED_ATTACHMENT_EXTENSIONS.has(initialExt)) {
    return { ok: false, path: localPath, error: 'Unsupported attachment file type' };
  }
  let realPath = '';
  let stat = null;
  try {
    realPath = fs.realpathSync(localPath);
    stat = fs.statSync(realPath);
  } catch {
    return { ok: false, path: localPath, error: 'Attachment file not found' };
  }
  if (!stat.isFile()) {
    return { ok: false, path: realPath, error: 'Attachment is not a regular file' };
  }
  const ext = path.extname(realPath).toLowerCase() || initialExt;
  if (!ALLOWED_ATTACHMENT_EXTENSIONS.has(ext)) {
    return { ok: false, path: realPath, error: 'Unsupported attachment target type' };
  }

  const cacheKey = `${realPath}|${stat.size}|${stat.mtimeMs}`;
  if (attachmentCache.has(cacheKey)) {
    return attachmentCache.get(cacheKey);
  }

  const baseName = path.basename(realPath);
  let info = null;

  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'].includes(ext)) {
    const fd = fs.openSync(realPath, 'r');
    let headBuf;
    try {
      const readLen = Math.min(stat.size, 65536);
      headBuf = Buffer.alloc(readLen);
      fs.readSync(fd, headBuf, 0, readLen, 0);
    } finally {
      fs.closeSync(fd);
    }
    const dims = parseImageHeaderDimensions(headBuf);
    const tileCalc = estimateGeminiImageTokens(dims.width, dims.height);
    info = {
      ok: true,
      kind: 'image',
      name: baseName,
      ext,
      bytes: stat.size,
      format: dims.format || ext.slice(1),
      width: dims.width,
      height: dims.height,
      tiles: tileCalc.tiles,
      estimatedTokens: tileCalc.tokens,
      blindSpotWarnings: []
    };
  } else if (['.xlsx', '.docx', '.pptx'].includes(ext) && stat.size <= 32 * 1024 * 1024) {
    const zipBuf = fs.readFileSync(realPath);
    const ooxml = inspectZipOpenXmlBuffer(zipBuf, ext);
    info = {
      ok: true,
      kind: 'office',
      name: baseName,
      ext,
      bytes: stat.size,
      embeddedMediaCount: ooxml.embeddedMediaCount,
      hiddenSheets: ooxml.hiddenSheets,
      estimatedTokens: ooxml.estimatedTokens,
      blindSpotWarnings: ooxml.blindSpotWarnings
    };
  } else if (ext === '.pdf') {
    const fd = fs.openSync(realPath, 'r');
    let pdfBuf;
    try {
      const readLen = Math.min(stat.size, 4 * 1024 * 1024);
      pdfBuf = Buffer.alloc(readLen);
      fs.readSync(fd, pdfBuf, 0, readLen, 0);
    } finally {
      fs.closeSync(fd);
    }
    const latin = pdfBuf.toString('latin1');
    const pageMatches = latin.match(/\/Type\s*\/Page\b/g);
    const pageCount = pageMatches && pageMatches.length > 0 ? pageMatches.length : Math.max(1, Math.round(stat.size / 45000));
    const hasImages = /\/Subtype\s*\/Image\b/.test(latin);
    const warnings = [];
    if (hasImages) warnings.push('含扫描图像层');
    info = {
      ok: true,
      kind: 'pdf',
      name: baseName,
      ext,
      bytes: stat.size,
      pages: pageCount,
      estimatedTokens: pageCount * 258,
      blindSpotWarnings: warnings
    };
  } else {
    info = {
      ok: true,
      kind: 'file',
      name: baseName,
      ext,
      bytes: stat.size,
      estimatedTokens: Math.max(1, Math.ceil(Math.min(stat.size, 2 * 1024 * 1024) / 4)),
      blindSpotWarnings: []
    };
  }

  if (attachmentCache.size > 400) {
    const oldest = attachmentCache.keys().next().value;
    if (oldest) attachmentCache.delete(oldest);
  }
  attachmentCache.set(cacheKey, info);
  return info;
}

function inspectAttachments(uris = []) {
  if (!Array.isArray(uris)) return [];
  const unique = Array.from(
    new Set(
      uris
        .map((u) => String(u || '').trim())
        .filter(Boolean)
    )
  ).slice(0, 24);
  return unique.map((u) => inspectAttachmentFile(u));
}

module.exports = {
  PRO_MONTHLY_SUBSCRIPTION_USD,
  MODEL_PRICING_TIERS,
  normalizeModelPricingKey,
  calculateStepApiCost,
  formatLocalDateKey,
  detectRecordBillingSource,
  readLedgerFromDisk,
  parseTranscriptJsonlContent,
  getLedgerSankeyBreakdown,
  syncUsageLedger,
  parseImageHeaderDimensions,
  estimateGeminiImageTokens,
  inspectZipOpenXmlBuffer,
  inspectAttachmentFile,
  inspectAttachments
};
