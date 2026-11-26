const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { CONFIG_DIR } = require('./config-store');
const { fileUriToLocalPath } = require('./process-launcher');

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

  // Antigravity internal enum placeholders when raw enum string leaks
  if (s === 'model_placeholder_m26') return 'claude-opus-4-6';
  if (s === 'model_placeholder_m35') return 'claude-sonnet-4';
  if (s === 'model_placeholder_m36' || s === 'model_placeholder_m37') return 'gemini-3.1-pro';
  if (s === 'model_placeholder_m18' || s === 'model_placeholder_m47') return 'gemini-3-flash';
  if (s === 'model_placeholder_m12') return 'gpt-oss-120b';
  if (/^model_placeholder_m52[5-8]$/.test(s)) return 'gemini-4-hydrogen';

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

function discoverTranscriptFiles({ antigravityDir, cliDir }) {
  const jobs = [];
  const home = os.homedir();
  const deskRoot = antigravityDir || path.join(home, '.gemini', 'antigravity');
  const cliRoot = cliDir || path.join(home, '.gemini', 'antigravity-cli');

  const brainDir = path.join(deskRoot, 'brain');
  if (fs.existsSync(brainDir)) {
    try {
      const entries = fs.readdirSync(brainDir, { withFileTypes: true });
      for (const item of entries) {
        if (!item.isDirectory()) continue;
        const tFile = path.join(brainDir, item.name, '.system_generated', 'logs', 'transcript.jsonl');
        if (fs.existsSync(tFile)) {
          jobs.push({
            filePath: tFile,
            convoKey: `desktop:${item.name.toLowerCase()}`,
            source: 'desktop'
          });
        }
      }
    } catch {}
  }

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
          const relKey = path
            .relative(cliRoot, full)
            .replace(/\\/g, '/')
            .toLowerCase();
          jobs.push({
            filePath: full,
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

function parseTranscriptJsonlContent(content, fallbackMtimeMs) {
  const daily = {};
  let detectedModel = '';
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

    const dedupeKey =
      ev.callId ||
      ev.responseId ||
      (ev.step_index !== undefined ? `step:${ev.step_index}` : `line:${i}`);
    if (seenSteps.has(dedupeKey)) continue;
    seenSteps.add(dedupeKey);

    let dateKey = '';
    if (ev.created_at || ev.timestamp) {
      const dt = new Date(ev.created_at || ev.timestamp);
      if (!Number.isNaN(dt.getTime())) {
        dateKey = formatLocalDateKey(dt);
      }
    }
    if (!dateKey && fallbackMtimeMs) {
      dateKey = formatLocalDateKey(new Date(fallbackMtimeMs));
    }
    if (!dateKey) continue;

    if (!daily[dateKey]) {
      daily[dateKey] = {
        input: 0,
        cacheWrite: 0,
        cacheRead: 0,
        output: 0,
        thinking: 0,
        steps: 0
      };
    }
    daily[dateKey].input += inTok;
    daily[dateKey].cacheWrite += cwTok;
    daily[dateKey].cacheRead += crTok;
    daily[dateKey].output += outTok;
    daily[dateKey].thinking += thTok;
    daily[dateKey].steps += 1;
  }

  return { model: detectedModel, daily };
}

function mergeConversationSnapshot(ledger, convoKey, source, model, incomingDaily) {
  const existing = ledger.conversations[convoKey] || {
    source,
    model: '',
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

  const allDates = new Set([
    ...Object.keys(existing.daily || {}),
    ...Object.keys(incomingDaily || {})
  ]);

  for (const dateKey of allDates) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
    const prev = existing.daily[dateKey] || {
      input: 0,
      cacheWrite: 0,
      cacheRead: 0,
      output: 0,
      thinking: 0,
      steps: 0
    };
    const inc = incomingDaily?.[dateKey] || {
      input: 0,
      cacheWrite: 0,
      cacheRead: 0,
      output: 0,
      thinking: 0,
      steps: 0
    };

    const prevFresh = (Number(prev.input) || 0) + (Number(prev.cacheWrite) || 0);
    const incFresh = (Number(inc.input) || 0) + (Number(inc.cacheWrite) || 0);
    const nextFresh = Math.max(prevFresh, incFresh);
    const nextCacheWrite = Math.min(
      nextFresh,
      Math.max(Number(prev.cacheWrite) || 0, Number(inc.cacheWrite) || 0)
    );
    const nextInput = Math.max(0, nextFresh - nextCacheWrite);

    const nextDay = {
      input: nextInput,
      cacheWrite: nextCacheWrite,
      cacheRead: Math.max(Number(prev.cacheRead) || 0, Number(inc.cacheRead) || 0),
      output: Math.max(Number(prev.output) || 0, Number(inc.output) || 0),
      thinking: Math.max(Number(prev.thinking) || 0, Number(inc.thinking) || 0),
      steps: Math.max(Number(prev.steps) || 0, Number(inc.steps) || 0)
    };

    if (
      !existing.daily[dateKey] ||
      nextDay.input !== prev.input ||
      nextDay.cacheWrite !== prev.cacheWrite ||
      nextDay.cacheRead !== prev.cacheRead ||
      nextDay.output !== prev.output ||
      nextDay.thinking !== prev.thinking ||
      nextDay.steps !== prev.steps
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

function buildLedgerSummary(ledger, now = new Date()) {
  const todayKey = formatLocalDateKey(now);
  const monthPrefix = todayKey.slice(0, 7);

  const dayAgg = {};
  let desktopTokens = 0;
  let cliTokens = 0;
  let desktopCostUsd = 0;
  let cliCostUsd = 0;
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
          cliTotal: 0
        };
      }
      const bucket = dayAgg[dateKey];
      bucket.total += dayTotal;
      bucket.input += Number(rec.input) || 0;
      bucket.cacheWrite += Number(rec.cacheWrite) || 0;
      bucket.cacheRead += Number(rec.cacheRead) || 0;
      bucket.output += outTotal;
      bucket.steps += Number(rec.steps) || 0;
      bucket.costUsd += dayCostUsd;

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
        exactPricedSteps += Number(rec.steps) || 0;
      } else {
        fallbackPricedSteps += Number(rec.steps) || 0;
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
      cliTotal: 0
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
      cliTotal: Math.round(b.cliTotal)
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
      cliTotal: b ? Math.round(b.cliTotal) : 0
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
      totalInputTokens: Math.round(totalInputTokens),
      totalCacheWriteTokens: Math.round(totalCacheWriteTokens),
      totalCacheReadTokens: Math.round(totalCacheReadTokens),
      totalOutputTokens: Math.round(totalOutputTokens),
      totalSteps,
      conversationCount: convos.length
    },
    pricing: {
      todayCostUsd: roundUsd(todayCostUsd),
      monthCostUsd: roundUsd(monthCostUsd),
      totalCostUsd: roundUsd(totalCostUsd),
      desktopCostUsd: roundUsd(desktopCostUsd),
      cliCostUsd: roundUsd(cliCostUsd),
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
    recent14Days,
    heatmap52Weeks
  };
}

function syncUsageLedger(options = {}) {
  const ledgerFile = options.ledgerFile || DEFAULT_LEDGER_FILE;
  const ledger = readLedgerFromDisk(ledgerFile);
  let dirty = false;

  const jobs = discoverTranscriptFiles({
    antigravityDir: options.antigravityDir || '',
    cliDir: options.cliDir || ''
  });

  for (const job of jobs) {
    try {
      const st = fs.statSync(job.filePath);
      if (!st.isFile() || st.size <= 0) continue;
      const cacheKey = `${ledgerFile}|${job.filePath}`;
      const cached = transcriptCursorCache.get(cacheKey);
      let parsed = null;
      if (cached && cached.size === st.size && cached.mtimeMs === st.mtimeMs) {
        parsed = cached.parsed;
      } else {
        const content = fs.readFileSync(job.filePath, 'utf8');
        parsed = parseTranscriptJsonlContent(content, st.mtimeMs);
        if (transcriptCursorCache.size > 1200) {
          const firstKey = transcriptCursorCache.keys().next().value;
          if (firstKey) transcriptCursorCache.delete(firstKey);
        }
        transcriptCursorCache.set(cacheKey, {
          size: st.size,
          mtimeMs: st.mtimeMs,
          parsed
        });
      }
      if (parsed && Object.keys(parsed.daily).length > 0) {
        if (mergeConversationSnapshot(ledger, job.convoKey, job.source, parsed.model, parsed.daily)) {
          dirty = true;
        }
      }
    } catch {}
  }

  if (options.liveConversation && typeof options.liveConversation === 'object') {
    const lc = options.liveConversation;
    const rawId = String(lc.conversationId || lc.convoId || '').trim().toLowerCase();
    if (rawId) {
      const convoKey = rawId.startsWith('desktop:') || rawId.startsWith('cli:') ? rawId : `desktop:${rawId}`;
      const incomingDaily = {};
      if (Array.isArray(lc.turns)) {
        for (const t of lc.turns) {
          if (!t) continue;
          const tsMs = (Number(t.endSec || t.startSec) || 0) * 1000;
          const dKey = formatLocalDateKey(tsMs > 0 ? new Date(tsMs) : new Date());
          if (!incomingDaily[dKey]) {
            incomingDaily[dKey] = {
              input: 0,
              cacheWrite: 0,
              cacheRead: 0,
              output: 0,
              thinking: 0,
              steps: 0
            };
          }
          const cw = Math.max(0, Number(t.cacheWriteTokens) || 0);
          const freshTotal = Math.max(0, Number(t.freshInputTokens) || 0);
          const pureIn = Math.max(0, freshTotal - cw);
          incomingDaily[dKey].input += pureIn;
          incomingDaily[dKey].cacheWrite += cw;
          incomingDaily[dKey].cacheRead += Math.max(0, Number(t.cacheReadTokens) || 0);
          incomingDaily[dKey].output += Math.max(0, Number(t.outputTokens) || 0);
          incomingDaily[dKey].thinking += Math.max(0, Number(t.thinkingTokens) || 0);
          incomingDaily[dKey].steps += Math.max(0, Number(t.llmCalls || t.stepCount) || 0);
        }
      } else if (lc.daily && typeof lc.daily === 'object') {
        Object.assign(incomingDaily, lc.daily);
      }
      const modelStr = String(lc.responseModel || lc.modelName || lc.model || '').trim();
      if (mergeConversationSnapshot(ledger, convoKey, 'desktop', modelStr, incomingDaily)) {
        dirty = true;
      }
    }
  }

  if (dirty && !ledger._transientReadLock) {
    try {
      writeLedgerAtomically(ledgerFile, ledger);
    } catch {}
  }

  return buildLedgerSummary(ledger, options.now instanceof Date ? options.now : new Date());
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
  parseTranscriptJsonlContent,
  syncUsageLedger,
  parseImageHeaderDimensions,
  estimateGeminiImageTokens,
  inspectZipOpenXmlBuffer,
  inspectAttachmentFile,
  inspectAttachments
};
