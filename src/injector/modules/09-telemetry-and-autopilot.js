const TELEMETRY_PILL_ATTR = 'composer-telemetry-pill';
const TELEMETRY_POPOVER_ATTR = 'telemetry-popover';
const SNIPPETS_BTN_ATTR = 'prompt-snippets-btn';
const SNIPPETS_POPOVER_ATTR = 'snippets-popover';
const GUARDRAIL_BANNER_ATTR = 'guardrail-banner';
const AUTORETRY_BANNER_ATTR = 'autoretry-banner';
const CUSTOM_SNIPPETS_STORAGE_KEY = 'agyplus_custom_snippets_v1';
const DAILY_USAGE_STORAGE_KEY = 'agyplus_daily_usage_v1';

const SNIPPETS_BOLT_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" stroke="#f59e0b"/></svg>`;

const BUILTIN_SNIPPETS = [
  {
    id: 'debug',
    zhTitle: '🔍 深度排障定位',
    enTitle: '🔍 Root-Cause Debug',
    zhPrompt:
      '请深入排查当前问题的根本原因：先定位触发异常的具体文件、函数与行号，说明问题成因与调用链路，再实施最小侵入式修复并运行验证测试确保无回归。',
    enPrompt:
      'Investigate the root cause of this issue: pinpoint the exact file, function, and line numbers, explain the failure mechanism, apply a minimal non-breaking fix, and verify with tests.'
  },
  {
    id: 'refactor',
    zhTitle: '🧹 代码重构与精简',
    enTitle: '🧹 Clean Refactor',
    zhPrompt:
      '请在不改变外部接口与既有行为的前提下重构当前模块：消除重复逻辑、改善命名与结构清晰度、保持既有注释完整，并在修改后执行语法与测试自检。',
    enPrompt:
      'Refactor the target module without changing external behavior: eliminate duplication, improve readability and structure, preserve existing comments, and run syntax/test checks afterwards.'
  },
  {
    id: 'tests',
    zhTitle: '🧪 补齐边界测试',
    enTitle: '🧪 Edge-Case Tests',
    zhPrompt:
      '请针对当前核心改动梳理正常路径、边界输入与异常分支，编写可独立运行的自动化验证测试并实际执行，确保所有断言全部通过。',
    enPrompt:
      'Design and run automated tests covering happy paths, boundary conditions, and error branches for the current changes, ensuring all assertions pass.'
  },
  {
    id: 'perf',
    zhTitle: '⚡ 性能与内存剖析',
    enTitle: '⚡ Performance Audit',
    zhPrompt:
      '请全面审查当前流程中的性能瓶颈与内存占用：重点排查高频重渲染、重复遍历计算、未清理的定时器/事件监听或慢查询，并落地可量化的优化方案。',
    enPrompt:
      'Audit the current workflow for performance bottlenecks and memory leaks: check for redundant re-renders, O(N^2) loops, uncleaned listeners/timers, and apply measurable optimizations.'
  },
  {
    id: 'security',
    zhTitle: '🔒 安全与红线审计',
    enTitle: '🔒 Security Review',
    zhPrompt:
      '请对当前代码变更进行安全审计：检查输入校验、命令执行参数转义、权限边界与敏感凭据暴露风险，修复潜在漏洞并给出核查结论。',
    enPrompt:
      'Conduct a security review of the current changes: verify input sanitization, command escaping, permission boundaries, and credential safety, fixing any vulnerabilities found.'
  },
  {
    id: 'precommit',
    zhTitle: '📦 提交前自检收敛',
    enTitle: '📦 Pre-Commit Check',
    zhPrompt:
      '请执行提交前完整自检：运行项目语法与测试检查脚本，核对 git status 与 git diff 确保无调试残留或无关改动，并简明总结本次变更要点。',
    enPrompt:
      'Run a full pre-commit check: execute syntax and test scripts, inspect git status and diff for unintended edits or leftover debug code, and summarize the changes concisely.'
  }
];

const HIGH_RISK_PIPE_RULES = [
  {
    re: /\b(curl|wget|iwr|Invoke-WebRequest|irm|Invoke-RestMethod)\b[^\n|]*\|\s*(sh|bash|zsh|pwsh|powershell|iex|Invoke-Expression)\b/i,
    zh: '远程脚本管道直执 (curl/iwr | sh/iex)',
    en: 'Remote script pipe execution'
  }
];

const HIGH_RISK_RULES = [
  {
    re: /\brm\s+(-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r|--recursive)\b/i,
    zh: '递归强制删除 (rm -rf)',
    en: 'Recursive force delete (rm -rf)'
  },
  {
    re: /\b(del\s+\/[fqs]|(rmdir|rd)\s+\/s|Remove-Item\b[^\n]*(-Recurse|-Force))/i,
    zh: '系统批量强制删除命令',
    en: 'Bulk forced file deletion'
  },
  {
    re: /\b(format\s+[a-zA-Z]:|mkfs|diskpart|fdisk|dd\s+if=|shutdown\b|reboot\b|poweroff\b)/i,
    zh: '磁盘格式化或系统关机指令',
    en: 'Disk format or system power command'
  },
  {
    re: /\bgit\s+(reset\s+--hard|push\s+(--force|-f\b)|clean\s+(-[a-zA-Z]*f|--force\b)|checkout\s+--\s+\.)/i,
    zh: '不可逆 Git 历史或工作区抹除 (reset --hard / push -f / clean -f)',
    en: 'Destructive Git operation (reset --hard / push -f / clean -f)'
  },
  {
    re: /\bgit\s+branch\s+(-D\b|--delete\s+--force\b|-f\s+-d\b)/,
    zh: '强制删除未合并 Git 分支 (branch -D)',
    en: 'Force delete unmerged Git branch (branch -D)'
  },
  {
    re: /\b(DROP\s+(TABLE|DATABASE|SCHEMA)|TRUNCATE\s+TABLE|DELETE\s+FROM\s+\w+\s*(;|$))\b/i,
    zh: '高危数据库删表或清空指令 (DROP / TRUNCATE)',
    en: 'Destructive database query (DROP / TRUNCATE)'
  },
  ...HIGH_RISK_PIPE_RULES,
  {
    re: /(\/etc\/shadow|\/etc\/passwd|\.ssh\/id_(rsa|ed25519)|\.aws\/credentials|\.env\.production)/i,
    zh: '敏感系统密钥或生产凭据访问',
    en: 'Sensitive credential/key file access'
  }
];

const TURN_BADGE_ATTR = 'turn-telemetry-badge';
const LIVE_TURN_BAR_ATTR = 'live-turn-telemetry-bar';

function tmT(zh, en) {
  return ctx.state.language === 'en-US' ? en : zh;
}

function tmEsc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatLocalDayKey(epochMs) {
  const d = new Date(epochMs || Date.now());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getRecent14DayKeys() {
  const out = [];
  const base = new Date();
  base.setHours(12, 0, 0, 0);
  for (let i = 13; i >= 0; i -= 1) {
    out.push(formatLocalDayKey(base.getTime() - i * 86400000));
  }
  return out;
}

function readDailyUsageLedger() {
  try {
    const raw = localStorage.getItem(DAILY_USAGE_STORAGE_KEY);
    if (!raw) return { days: {}, seenTurns: {} };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { days: {}, seenTurns: {} };
    return {
      days: parsed.days && typeof parsed.days === 'object' ? parsed.days : {},
      seenTurns: parsed.seenTurns && typeof parsed.seenTurns === 'object' ? parsed.seenTurns : {}
    };
  } catch {
    return { days: {}, seenTurns: {} };
  }
}

function recordDailyUsageTurns(cascadeId, turns) {
  if (!cascadeId || !Array.isArray(turns) || turns.length === 0) return;
  const ledger = readDailyUsageLedger();
  const validKeys = new Set(getRecent14DayKeys());
  const todayKey = formatLocalDayKey(Date.now());
  let mutated = false;

  for (const t of turns) {
    if (!t || !t.turnIndex) continue;
    const inTok = Math.max(
      0,
      Math.round(Number(t.totalInputTokens || (t.freshInputTokens || 0) + (t.cacheReadTokens || 0)) || 0)
    );
    const outTok = Math.max(0, Math.round(Number(t.outputTokens || 0)));
    if (inTok === 0 && outTok === 0) continue;

    const dedupKey = `${cascadeId}:${t.turnIndex}`;
    const prev = ledger.seenTurns[dedupKey];
    const tsMs =
      Number(t.startSec) > 1700000000
        ? Number(t.startSec) * 1000
        : Number(t.endSec) > 1700000000
        ? Number(t.endSec) * 1000
        : Date.now();
    const dayKey = prev && typeof prev[0] === 'string' ? prev[0] : formatLocalDayKey(tsMs);
    if (!validKeys.has(dayKey)) continue;

    const prevIn = prev ? Number(prev[1]) || 0 : 0;
    const prevOut = prev ? Number(prev[2]) || 0 : 0;
    const deltaIn = Math.max(0, inTok - prevIn);
    const deltaOut = Math.max(0, outTok - prevOut);
    if (prev && deltaIn === 0 && deltaOut === 0) continue;

    const dayRec = ledger.days[dayKey] || { inTok: 0, outTok: 0, turns: 0 };
    dayRec.inTok = Math.max(0, (Number(dayRec.inTok) || 0) + deltaIn);
    dayRec.outTok = Math.max(0, (Number(dayRec.outTok) || 0) + deltaOut);
    if (!prev) {
      dayRec.turns = (Number(dayRec.turns) || 0) + 1;
    }
    ledger.days[dayKey] = dayRec;
    ledger.seenTurns[dedupKey] = [dayKey || todayKey, Math.max(prevIn, inTok), Math.max(prevOut, outTok)];
    mutated = true;
  }

  if (!mutated) return;

  for (const dk of Object.keys(ledger.days)) {
    if (!validKeys.has(dk)) delete ledger.days[dk];
  }
  const seenEntries = Object.entries(ledger.seenTurns).filter(
    ([, val]) => Array.isArray(val) && validKeys.has(val[0])
  );
  if (seenEntries.length > 800) {
    ledger.seenTurns = Object.fromEntries(seenEntries.slice(-800));
  } else {
    ledger.seenTurns = Object.fromEntries(seenEntries);
  }

  try {
    localStorage.setItem(DAILY_USAGE_STORAGE_KEY, JSON.stringify(ledger));
  } catch {}
}

function formatCompactTokens(num) {
  const n = Number(num) || 0;
  if (n >= 1000000) return `${(n / 1000000).toFixed(2)}M`;
  if (n >= 10000) return `${Math.round(n / 1000)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(Math.round(n));
}

function formatDurationHuman(secRaw, compact = false) {
  const sec = Number(secRaw) || 0;
  if (sec <= 0) return '--';
  if (sec < 60) {
    const val = sec < 10 ? sec.toFixed(1) : String(Math.round(sec));
    return compact ? `${val}s` : tmT(`${val}秒`, `${val}s`);
  }
  const totalSec = Math.round(sec);
  if (totalSec < 3600) {
    const mins = Math.floor(totalSec / 60);
    const rem = totalSec % 60;
    if (rem === 0) return compact ? `${mins}m` : tmT(`${mins}分`, `${mins}m`);
    return compact ? `${mins}m${rem}s` : tmT(`${mins}分${rem}秒`, `${mins}m ${rem}s`);
  }
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (mins === 0) return compact ? `${hrs}h` : tmT(`${hrs}小时`, `${hrs}h`);
  return compact ? `${hrs}h${mins}m` : tmT(`${hrs}小时${mins}分`, `${hrs}h ${mins}m`);
}

ctx.formatCompactTokens = formatCompactTokens;
ctx.formatDurationHuman = formatDurationHuman;

function protoTsToSec(ts) {
  if (!ts) return 0;
  const sec = Number(ts.seconds || 0);
  const nanos = Number(ts.nanos || 0);
  return sec > 0 ? sec + nanos / 1e9 : 0;
}

function protoDurationToSec(dur) {
  if (dur === null || dur === undefined) return 0;
  if (typeof dur === 'number') {
    return Number.isFinite(dur) && dur > 0 ? dur : 0;
  }
  if (typeof dur === 'bigint') {
    const n = Number(dur);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }
  if (typeof dur === 'string') {
    const m = dur.trim().match(/^(\d+(?:\.\d+)?)s?$/i);
    return m ? Math.max(0, parseFloat(m[1]) || 0) : 0;
  }
  if (typeof dur === 'object') {
    const sec = Number(dur.seconds || 0);
    const nanos = Number(dur.nanos || 0);
    const val = (Number.isFinite(sec) ? sec : 0) + (Number.isFinite(nanos) ? nanos / 1e9 : 0);
    return val > 0 ? val : 0;
  }
  return 0;
}
ctx.protoDurationToSec = protoDurationToSec;

function unwrapGeneratorChatModel(item) {
  if (!item || typeof item !== 'object') return null;
  if (item.metadata && item.metadata.case === 'chatModel' && item.metadata.value) {
    return item.metadata.value;
  }
  if (item.chatModel && typeof item.chatModel === 'object') {
    return item.chatModel;
  }
  return item;
}

function safeJsonStringifyForTokenEstimate(val) {
  try {
    return (
      JSON.stringify(val, (_k, v) => (typeof v === 'bigint' ? v.toString() : v)) || ''
    );
  } catch {
    return '';
  }
}

function extractGeneratorTimingInfo(genMetaList) {
  if (!Array.isArray(genMetaList) || genMetaList.length === 0) return null;
  let lastCandidate = null;
  const timingsByOutput = [];
  for (let i = 0; i < genMetaList.length; i += 1) {
    const item = genMetaList[i];
    const cm = unwrapGeneratorChatModel(item);
    if (!cm || typeof cm !== 'object') continue;
    const ttftSec = protoDurationToSec(cm.timeToFirstToken);
    const streamingSec = protoDurationToSec(cm.streamingDuration);
    const usage =
      (Array.isArray(cm.retryInfos) && cm.retryInfos.length > 0
        ? cm.retryInfos[cm.retryInfos.length - 1]?.usage
        : null) ||
      cm.usage ||
      item?.modelUsage ||
      null;
    const outTok = Number(usage?.outputTokens || 0);
    const stepIndices = Array.isArray(item?.stepIndices)
      ? item.stepIndices.map((idx) => Number(idx)).filter((idx) => Number.isFinite(idx))
      : [];
    if (ttftSec > 0 || streamingSec > 0) {
      timingsByOutput.push({ stepIndices, outTok, ttftSec, streamingSec });
    }
    if (ttftSec > 0 || streamingSec > 0 || cm.promptSections || cm.systemPrompt || cm.tools) {
      lastCandidate = { cm, ttftSec, streamingSec, outTok };
    }
  }
  if (!lastCandidate && timingsByOutput.length === 0) return null;
  let latest = null;
  if (lastCandidate) {
    const { cm, ttftSec, streamingSec, outTok } = lastCandidate;
    let estSysTokens = 0;
    let estToolsTokens = 0;
    if (Array.isArray(cm.promptSections) && cm.promptSections.length > 0) {
      const joined = cm.promptSections.map((s) => String(s?.content || '')).join('\n');
      estSysTokens = Math.round(estimateDomTextTokens(joined));
    } else if (typeof cm.systemPrompt === 'string' && cm.systemPrompt) {
      estSysTokens = Math.round(estimateDomTextTokens(cm.systemPrompt));
    }
    if (Array.isArray(cm.tools) && cm.tools.length > 0) {
      const toolsJson = safeJsonStringifyForTokenEstimate(cm.tools);
      if (toolsJson) {
        estToolsTokens = Math.round(estimateDomTextTokens(toolsJson));
      }
    }
    latest = {
      ttftSec: Math.round(ttftSec * 100) / 100,
      streamingSec: Math.round(streamingSec * 100) / 100,
      outTok,
      estSysTokens,
      estToolsTokens
    };
  }
  return {
    latest: latest || { ttftSec: 0, streamingSec: 0, outTok: 0, estSysTokens: 0, estToolsTokens: 0 },
    timingsByOutput
  };
}

function extractAttachmentUrisFromSteps(steps) {
  if (!Array.isArray(steps) || steps.length === 0) return [];
  const found = [];
  const seen = new Set();
  const pushUri = (raw) => {
    const s = String(raw || '').trim();
    if (!s || seen.has(s) || /^https?:/i.test(s)) return;
    if (!/\.(?:png|jpe?g|webp|gif|bmp|xlsx|docx|pptx|pdf)$/i.test(s.split('?')[0])) return;
    seen.add(s);
    found.push(s);
  };
  for (let i = 0; i < steps.length; i += 1) {
    const sv = steps[i]?.step?.value;
    if (!sv || typeof sv !== 'object') continue;
    if (Array.isArray(sv.media)) {
      for (const m of sv.media) pushUri(m?.uri || m?.fileUri || m?.path || m?.absolutePathUri);
    }
    if (Array.isArray(sv.images)) {
      for (const img of sv.images) pushUri(img?.uri || img?.fileUri || img?.path || img?.absolutePathUri);
    }
    if (Array.isArray(sv.items)) {
      for (const it of sv.items) {
        const si = it?.chunk?.value?.scopeItem?.value;
        if (si) pushUri(si.uri || si.filePath || si.absolutePath || si.absolutePathUri);
      }
    }
  }
  return found.slice(0, 24);
}

const DEFAULT_CONTEXT_WINDOW_CAP = 256000;

function getContextPressureColor(ctxTokens, maxTokens = DEFAULT_CONTEXT_WINDOW_CAP) {
  const cap = Number(maxTokens) > 0 ? Number(maxTokens) : DEFAULT_CONTEXT_WINDOW_CAP;
  const ratio = (Number(ctxTokens) || 0) / cap;
  if (ratio >= 0.8) return '#f87171';
  if (ratio >= 0.55) return '#fbbf24';
  return '#38bdf8';
}

function buildContextRingSvg(
  ctxTokens,
  color,
  size = 13,
  strokeW = 2.1,
  maxTokens = DEFAULT_CONTEXT_WINDOW_CAP
) {
  const cap = Number(maxTokens) > 0 ? Number(maxTokens) : DEFAULT_CONTEXT_WINDOW_CAP;
  const r = (size - strokeW) / 2;
  const c = size / 2;
  const circ = 2 * Math.PI * r;
  const ratio = Math.min(1, Math.max(ctxTokens > 0 ? 0.08 : 0, (Number(ctxTokens) || 0) / cap));
  const offset = circ * (1 - ratio);
  return `<svg data-agyplus-part="ctx-ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="flex-shrink:0;transform:rotate(-90deg);overflow:visible;display:inline-block;" aria-hidden="true"><circle cx="${c}" cy="${c}" r="${r.toFixed(2)}" fill="none" stroke="currentColor" stroke-opacity="0.24" stroke-width="${strokeW}"></circle><circle cx="${c}" cy="${c}" r="${r.toFixed(2)}" fill="none" stroke="${color}" stroke-width="${strokeW}" stroke-linecap="round" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" style="transition:stroke-dashoffset 240ms ease,stroke 240ms ease;"></circle></svg>`;
}

ctx.getContextPressureColor = getContextPressureColor;
ctx.buildContextRingSvg = buildContextRingSvg;

let cachedTelemetry = null;
const MAX_TRAJECTORY_CACHE_CONVOS = 12;
const fullTrajectoryCacheMap = new Map();
const streamSpeedTracker = {
  convoId: '',
  stepCount: 0,
  stepBaseTok: 0,
  samples: [],
  liveStepTokens: 0,
  liveTokPerSec: 0,
  lastActiveSpd: 0,
  lastActiveMs: 0
};
const MAX_LIVE_RUN_TRACKERS = 40;
const liveRunTrackerMap = new Map();
const lastValidContextMap = new Map();
let activeUsageChartTab = '14d';
const bridgeLedgerCache = {
  data: null,
  fetchedAt: 0,
  inFlight: null,
  lastSyncedSig: ''
};

async function syncBridgeUsageLedger(liveTelem = null, force = false) {
  if (ctx.hostMode === 'web' || !ctx.state || !ctx.state.bridgePort || typeof ctx.bridgeFetch !== 'function') {
    return bridgeLedgerCache.data;
  }
  const now = Date.now();
  const convoSig =
    liveTelem && liveTelem.conversationId
      ? `${liveTelem.conversationId}:${liveTelem.turnCount}:${liveTelem.sessionTotalTokens}:${liveTelem.responseModel || liveTelem.modelName || ''}`
      : '';
  if (
    !force &&
    bridgeLedgerCache.data &&
    now - bridgeLedgerCache.fetchedAt < 15000 &&
    (!convoSig || convoSig === bridgeLedgerCache.lastSyncedSig)
  ) {
    return bridgeLedgerCache.data;
  }
  if (bridgeLedgerCache.inFlight) return bridgeLedgerCache.inFlight;

  bridgeLedgerCache.inFlight = (async () => {
    try {
      const hasLive = Boolean(
        liveTelem &&
          liveTelem.conversationId &&
          Array.isArray(liveTelem.turns) &&
          liveTelem.turns.length > 0
      );
      const resp = hasLive
        ? await ctx.bridgeFetch('/api/telemetry/ledger', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              liveConversation: {
                conversationId: liveTelem.conversationId,
                modelName: liveTelem.modelName || '',
                responseModel: liveTelem.responseModel || '',
                turns: liveTelem.turns
              }
            })
          })
        : await ctx.bridgeFetch('/api/telemetry/ledger', { method: 'GET' });
      if (resp && resp.ok) {
        const parsed = await resp.json();
        if (parsed && parsed.ok) {
          bridgeLedgerCache.data = parsed;
          bridgeLedgerCache.fetchedAt = Date.now();
          if (convoSig) bridgeLedgerCache.lastSyncedSig = convoSig;
          const modal = document.querySelector('[data-agyplus-ext="telemetry-monitor-modal"]');
          if (modal && typeof ctx.syncTelemetryMonitorModal === 'function') {
            ctx.syncTelemetryMonitorModal(true);
          }
        }
      }
    } catch {}
    bridgeLedgerCache.inFlight = null;
    return bridgeLedgerCache.data;
  })();

  return bridgeLedgerCache.inFlight;
}

function resolveActiveConvoId(st, ts) {
  const direct = st?.conversationId || ts?.conversationId || st?.cascadeId || ts?.cascadeId || '';
  if (direct) return String(direct);
  const m = String(window.location?.pathname || '').match(/\/c\/([0-9a-fA-F-]{8,})/);
  return m ? m[1] : '';
}

function getOrCreateTrajectoryCacheEntry(convoId) {
  if (!convoId) return null;
  let entry = fullTrajectoryCacheMap.get(convoId);
  if (entry) {
    fullTrajectoryCacheMap.delete(convoId);
    fullTrajectoryCacheMap.set(convoId, entry);
    return entry;
  }
  if (fullTrajectoryCacheMap.size >= MAX_TRAJECTORY_CACHE_CONVOS) {
    const oldestKey = fullTrajectoryCacheMap.keys().next().value;
    if (oldestKey) fullTrajectoryCacheMap.delete(oldestKey);
  }
  entry = {
    totalSteps: 0,
    fetchedAt: 0,
    inFlight: null,
    turns: [],
    genTiming: null,
    attachmentSig: '',
    attachmentSummary: null
  };
  fullTrajectoryCacheMap.set(convoId, entry);
  return entry;
}

function estimateDomTextTokens(text) {
  if (!text) return 0;
  const len = text.length;
  if (len === 0) return 0;
  const tail = len > 4096 ? text.slice(-4096) : text;
  let cjk = 0;
  for (let i = 0; i < tail.length; i++) {
    const code = tail.charCodeAt(i);
    if (code >= 0x2e80 && code <= 0x9fff) cjk++;
  }
  const cjkRatio = cjk / tail.length;
  const totalCjk = len * cjkRatio;
  return totalCjk * 0.65 + (len - totalCjk) / 3.6;
}

function isConversationActivelyRunning(steps) {
  if (document.querySelector('[data-testid="interaction-takeover-card"]')) {
    return false;
  }
  if (document.querySelector('[data-testid="input-cancel-button"]')) {
    return true;
  }
  if (!document.querySelector('[data-testid="conversation-view"] [data-testid="status-loading-spinner"]')) {
    return false;
  }
  if (document.querySelector('[data-testid="input-box-notification-card"]')) {
    return false;
  }
  if (Array.isArray(steps) && steps.length > 0 && steps[steps.length - 1]?.step?.case === 'errorMessage') {
    return false;
  }
  return true;
}

function extractUserInputPromptText(stepVal) {
  const items = stepVal?.items || [];
  const parts = [];
  for (const c of items) {
    if (c?.chunk?.case === 'text') {
      const t = String(c.chunk.value || '').trim();
      if (t) parts.push(t);
    } else if (c?.chunk?.case === 'item') {
      const si = c.chunk.value?.scopeItem;
      if (si?.case === 'slashCommand') {
        const name = si.value?.info?.name || 'command';
        parts.push(`/${name}`);
      } else if (si?.value?.label || si?.value?.uri) {
        const lbl = si.value.label || String(si.value.uri).split('/').pop() || 'ref';
        parts.push(`@${lbl}`);
      }
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function createEmptyTurnRecord(turnIndex, stepIndex, prompt, startSec, endSec, hasAssist) {
  return {
    turnIndex,
    stepIndex,
    prompt,
    startSec,
    endSec,
    prevActiveEndSec: startSec,
    activeRunSec: 0,
    prevEndedWithError: false,
    _hasAssistStep: hasAssist,
    _lastStepCase: '',
    _lastStepFinished: false,
    stepCount: 0,
    llmCalls: 0,
    toolCalls: 0,
    freshInputTokens: 0,
    cacheWriteTokens: 0,
    cacheReadTokens: 0,
    totalInputTokens: 0,
    outputTokens: 0,
    thinkingTokens: 0,
    responseTokens: 0,
    endContextTokens: 0,
    genDurationSec: 0,
    decodeDurationSec: 0,
    lastStepGenSec: 0,
    lastStepDecodeSec: 0,
    lastStepTtftSec: 0,
    lastStepOutputTokens: 0,
    maxStepTokPerSec: 0
  };
}

function parseStepsIntoTurns(steps, baseOffset = 0, isBusy = false, genTimings = null) {
  const turns = [];
  let curTurn = null;
  const timingPool = Array.isArray(genTimings) ? [...genTimings] : [];

  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    const sc = s?.step?.case || '';
    const cSec = protoTsToSec(s?.metadata?.createdAt);
    const sSec = protoTsToSec(s?.metadata?.startedAt);
    const compSec = protoTsToSec(s?.metadata?.completedAt);
    const finSec = protoTsToSec(s?.metadata?.finishedGeneratingAt);
    const isLastStepOfTurn =
      i === steps.length - 1 || steps[i + 1]?.step?.case === 'userInput';
    const nextStepCreatedSec = !isLastStepOfTurn
      ? protoTsToSec(steps[i + 1]?.metadata?.createdAt)
      : 0;
    const cappedCompSec =
      nextStepCreatedSec > 0 && compSec > nextStepCreatedSec + 5
        ? finSec || nextStepCreatedSec
        : compSec;
    const eSec = Math.max(cappedCompSec, finSec, cSec);

    if (sc === 'userInput') {
      const prompt =
        extractUserInputPromptText(s.step.value) || tmT('系统指令 / 续写', 'System / Continue');
      const turnStartSec = compSec || finSec || cSec;
      curTurn = createEmptyTurnRecord(
        turns.length + 1,
        baseOffset + i,
        prompt,
        turnStartSec,
        turnStartSec,
        false
      );
      turns.push(curTurn);
    } else {
      if (!curTurn) {
        curTurn = createEmptyTurnRecord(
          1,
          baseOffset + i,
          tmT('早期对话片段', 'Earlier Steps'),
          cSec,
          eSec,
          true
        );
        turns.push(curTurn);
      }
      if (!curTurn._hasAssistStep) {
        curTurn._hasAssistStep = true;
        if (cSec > 0 && (!curTurn.startSec || cSec > curTurn.startSec + 3)) {
          curTurn.startSec = cSec;
          curTurn.prevActiveEndSec = cSec;
        }
      }
      if (cSec > 0 && (!curTurn.startSec || cSec < curTurn.startSec)) curTurn.startSec = cSec;
      if (eSec > curTurn.endSec) curTurn.endSec = eSec;
      const prevStepCase = curTurn._lastStepCase;
      curTurn._lastStepCase = sc;
      curTurn._lastStepFinished = Boolean(finSec > 0 || cappedCompSec > 0);
      const mu = s?.metadata?.modelUsage;
      if (sc === 'errorMessage') {
        if (
          !curTurn.prevEndedWithError &&
          curTurn.prevActiveEndSec > 0 &&
          cSec > curTurn.prevActiveEndSec
        ) {
          curTurn.activeRunSec += Math.min(cSec - curTurn.prevActiveEndSec, 10);
        }
        curTurn.prevEndedWithError = true;
        if (eSec > curTurn.prevActiveEndSec) curTurn.prevActiveEndSec = eSec;
      } else {
        curTurn.stepCount++;
        if (sc && sc !== 'plannerResponse' && sc !== 'checkpoint' && sc !== 'systemMessage') {
          curTurn.toolCalls++;
        }
        const stepActualStart =
          mu || sc === 'plannerResponse' ? cSec : sSec > cSec ? sSec : cSec;
        if (curTurn.prevActiveEndSec > 0 && stepActualStart > curTurn.prevActiveEndSec) {
          const gap = stepActualStart - curTurn.prevActiveEndSec;
          const isDirectAsyncWakeup = sc === 'systemMessage' && gap <= 3600;
          if (!curTurn.prevEndedWithError && (gap <= 20 || isDirectAsyncWakeup)) {
            curTurn.activeRunSec += gap;
          }
        }
        const effStart = Math.max(stepActualStart || 0, curTurn.prevActiveEndSec || 0);
        if (effStart > 0 && eSec > effStart) {
          curTurn.activeRunSec += eSec - effStart;
        }
        if (eSec > curTurn.prevActiveEndSec) curTurn.prevActiveEndSec = eSec;
        if (stepActualStart > curTurn.prevActiveEndSec) {
          curTurn.prevActiveEndSec = stepActualStart;
        }
        curTurn.prevEndedWithError = false;
      }

      if (mu) {
        curTurn.llmCalls++;
        const inTok = Number(mu.inputTokens || 0);
        const cwTok = Number(mu.cacheWriteTokens || 0);
        const crTok = Number(mu.cacheReadTokens || 0);
        const stepInTotal = inTok + cwTok + crTok;
        const outTok = Number(mu.outputTokens || 0);
        const thTok = Number(mu.thinkingOutputTokens || 0);
        const respTok = Number(mu.responseOutputTokens || Math.max(0, outTok - thTok));

        curTurn.freshInputTokens += inTok + cwTok;
        curTurn.cacheWriteTokens += cwTok;
        curTurn.cacheReadTokens += crTok;
        curTurn.totalInputTokens += stepInTotal;
        curTurn.outputTokens += outTok;
        curTurn.thinkingTokens += thTok;
        curTurn.responseTokens += respTok;
        curTurn.endContextTokens = stepInTotal + respTok;

        let exactStreamingSec =
          protoDurationToSec(s?.metadata?.streamingDuration) ||
          protoDurationToSec(mu?.streamingDuration);
        let exactTtftSec =
          protoDurationToSec(s?.metadata?.timeToFirstToken) ||
          protoDurationToSec(mu?.timeToFirstToken);
        if (exactStreamingSec <= 0 && outTok > 0 && timingPool.length > 0) {
          const absStepIdx = baseOffset + i;
          let matchIdx = timingPool.findIndex(
            (item) => Array.isArray(item.stepIndices) && item.stepIndices.includes(absStepIdx)
          );
          if (matchIdx < 0) {
            matchIdx = timingPool.findIndex((item) => Math.abs((item.outTok || 0) - outTok) <= 2);
          }
          if (matchIdx >= 0) {
            const matched = timingPool.splice(matchIdx, 1)[0];
            if (matched.streamingSec > 0) exactStreamingSec = matched.streamingSec;
            if (matched.ttftSec > 0) exactTtftSec = matched.ttftSec;
          }
        }

        const genStart = cSec;
        const genEnd = finSec || cappedCompSec || eSec;
        const rawWallDur = genStart > 0 && genEnd > genStart ? genEnd - genStart : 0;
        const stepDur =
          rawWallDur > 0
            ? rawWallDur
            : exactStreamingSec > 0
            ? exactTtftSec + exactStreamingSec
            : 0;
        if (stepDur > 0 || exactStreamingSec > 0.05) {
          let decodeDur = 0;
          if (exactStreamingSec > 0.05) {
            decodeDur = exactStreamingSec;
          } else {
            const estPrefill = Math.min(stepDur * 0.75, (inTok + cwTok) / 9000 + crTok / 100000);
            decodeDur = Math.max(0.25, stepDur - estPrefill);
          }
          curTurn.genDurationSec += stepDur > 0 ? stepDur : decodeDur;
          curTurn.decodeDurationSec += decodeDur;
          curTurn.lastStepGenSec = stepDur > 0 ? stepDur : decodeDur;
          curTurn.lastStepDecodeSec = decodeDur;
          if (exactTtftSec > 0) {
            curTurn.lastStepTtftSec = Math.round(exactTtftSec * 100) / 100;
          }
          curTurn.lastStepOutputTokens = outTok;
          if (decodeDur > 0.08 && outTok > 0) {
            const spd = Math.round((outTok / decodeDur) * 10) / 10;
            if (spd > curTurn.maxStepTokPerSec) curTurn.maxStepTokPerSec = spd;
          }
        }
      }
    }
  }

  const nowSec = Date.now() / 1000;
  for (let i = 0; i < turns.length; i++) {
    const t = turns[i];
    const isLast = i === turns.length - 1;
    const tailGap = t.endSec > 0 ? Math.max(0, nowSec - t.endSec) : 0;
    const alreadyFinishedIdle =
      t._lastStepCase === 'plannerResponse' && t._lastStepFinished && tailGap > 8;
    const endedOnError = t._lastStepCase === 'errorMessage' && tailGap > 3;
    t.isRunning = Boolean(
      isLast && isBusy && tailGap <= 900 && !alreadyFinishedIdle && !endedOnError
    );
    if (t.isRunning) {
      const refEnd = t.prevActiveEndSec || t.startSec;
      const liveTail = refEnd > 0 ? Math.max(0, nowSec - refEnd) : 0;
      t.turnDurationSec = Math.round(Math.max(t.activeRunSec + liveTail, t.genDurationSec) * 10) / 10;
    } else {
      let baseDur = Math.max(t.activeRunSec, t.genDurationSec);
      if (baseDur <= 0 && t.startSec > 0 && t.endSec > t.startSec && !t.prevEndedWithError) {
        baseDur = Math.min(t.endSec - t.startSec, 600);
      }
      t.turnDurationSec = Math.round(baseDur * 10) / 10;
    }
    t.genDurationSec = Math.round(t.genDurationSec * 10) / 10;
    t.decodeDurationSec = Math.round(t.decodeDurationSec * 10) / 10;
    t.tokPerSec =
      t.decodeDurationSec > 0.25 && t.outputTokens > 0
        ? Math.round((t.outputTokens / t.decodeDurationSec) * 10) / 10
        : 0;
    t.lastStepTokPerSec =
      t.lastStepDecodeSec > 0.25 && t.lastStepOutputTokens > 0
        ? Math.round((t.lastStepOutputTokens / t.lastStepDecodeSec) * 10) / 10
        : t.tokPerSec;
    t.netConsumedTokens = t.freshInputTokens + t.outputTokens;
    t.totalThroughputTokens = t.totalInputTokens + t.outputTokens;
  }

  return turns;
}

function findCascadeAgentState() {
  const seeds = [
    document.querySelector('[data-testid="conversation-view"]'),
    document.querySelector('.surface-composer-card')
  ].filter(Boolean);

  for (const el of seeds) {
    const fk = Object.keys(el).find((k) => k.startsWith('__reactFiber$'));
    let cur = fk ? el[fk] : null;
    let hops = 0;
    while (cur && hops++ < 70) {
      const p = cur.memoizedProps;
      const asp =
        p?.cascadeContext?.state?.agentStateProvider ||
        p?.value?.state?.agentStateProvider ||
        p?.agentStateProvider;
      if (asp && typeof asp.getState === 'function') {
        try {
          const st = asp.getState();
          if (st && st.trajectorySlice) return st;
        } catch {}
      }
      cur = cur.return;
    }
  }

  const view = seeds[0];
  if (!view) return null;
  const fk = Object.keys(view).find((k) => k.startsWith('__reactFiber$'));
  if (!fk || !view[fk]) return null;

  const visited = new Set();
  const queue = [view[fk]];
  let bfsSteps = 0;
  while (queue.length > 0 && bfsSteps++ < 480) {
    const n = queue.shift();
    if (!n || visited.has(n)) continue;
    visited.add(n);
    const p = n.memoizedProps;
    if (p && p.trajectorySlice && Array.isArray(p.trajectorySlice.stepsInSlice)) {
      return p;
    }
    if (n.child) queue.push(n.child);
    if (n.sibling) queue.push(n.sibling);
  }
  return null;
}

ctx.navigateToConversationStep = function navigateToConversationStep(stepIndex) {
  const view = document.querySelector('[data-testid="conversation-view"]');
  if (!view) return false;
  const fk = Object.keys(view).find((k) => k.startsWith('__reactFiber$'));
  if (!fk || !view[fk]) return false;
  const visited = new Set();
  const queue = [view[fk]];
  let steps = 0;
  while (queue.length > 0 && steps++ < 450) {
    const n = queue.shift();
    if (!n || visited.has(n)) continue;
    visited.add(n);
    const p = n.memoizedProps;
    if (p && typeof p.navigateTo === 'function') {
      try {
        p.navigateTo(stepIndex);
        return true;
      } catch {}
    }
    if (n.child) queue.push(n.child);
    if (n.sibling) queue.push(n.sibling);
  }
  return false;
};

function resolveCascadeAgentService() {
  if (
    ctx._cascadeTrajectorySvc &&
    typeof ctx._cascadeTrajectorySvc.getCascadeTrajectory === 'function'
  ) {
    return ctx._cascadeTrajectorySvc;
  }
  const existing =
    ctx._quotaAgentSvc ||
    (typeof ctx.getQuotaAgentService === 'function' ? ctx.getQuotaAgentService() : null);
  if (existing && typeof existing.getCascadeTrajectory === 'function') {
    ctx._cascadeTrajectorySvc = existing;
    return existing;
  }

  const seeds = [
    document.querySelector('[data-testid="conversation-view"]'),
    document.querySelector('[data-testid="settings-button"]'),
    document.querySelector('#root'),
    document.body?.firstElementChild
  ].filter(Boolean);
  const visited = new Set();
  const queue = [];
  for (const el of seeds) {
    const fk = Object.keys(el).find(
      (k) =>
        k.startsWith('__reactFiber$') ||
        k.startsWith('__reactContainer$') ||
        k.startsWith('__reactInternalInstance$')
    );
    if (fk && el[fk]) queue.push(el[fk].current || el[fk]);
  }

  let steps = 0;
  while (queue.length > 0 && steps++ < 2400) {
    const n = queue.shift();
    if (!n || visited.has(n)) continue;
    visited.add(n);
    const p = n.memoizedProps;
    if (p && typeof p === 'object') {
      const topCandidates = [p.value, p.cascadeContext, p.client, p.lsClient];
      for (const cand of topCandidates) {
        if (!cand || typeof cand !== 'object') continue;
        if (typeof cand.getCascadeTrajectory === 'function') {
          ctx._cascadeTrajectorySvc = cand;
          return cand;
        }
        const subs = [
          ...Object.values(cand),
          ...(cand.core && typeof cand.core === 'object' ? Object.values(cand.core) : [])
        ];
        for (const sub of subs) {
          if (sub && typeof sub === 'object' && typeof sub.getCascadeTrajectory === 'function') {
            ctx._cascadeTrajectorySvc = sub;
            return sub;
          }
        }
      }
    }
    if (n.return) queue.push(n.return);
    if (n.child) queue.push(n.child);
    if (n.sibling) queue.push(n.sibling);
  }
  return null;
}

function isMeaningfulServedModelId(raw) {
  if (typeof raw !== 'string') return false;
  const s = raw.trim();
  if (s.length < 2 || s.length > 96) return false;
  if (/^(MODEL_PLACEHOLDER|PLACEHOLDER|MODEL_UNSPECIFIED|UNSPECIFIED|UNKNOWN|DEFAULT|NONE|\d+)/i.test(s)) {
    return false;
  }
  return true;
}

function extractServedResponseModel(steps, genList, trajMeta) {
  if (Array.isArray(steps)) {
    for (let i = steps.length - 1; i >= 0; i -= 1) {
      const s = steps[i];
      const m = s?.metadata;
      const sv = s?.step?.value;
      const mu = m?.modelUsage;
      const cands = [
        m?.responseModel,
        m?.servedModel,
        m?.chatStartMetadata?.responseModel,
        m?.chatStartMetadata?.servedModel,
        sv?.responseModel,
        sv?.servedModel,
        sv?.chatStartMetadata?.responseModel,
        mu?.responseModel,
        mu?.servedModel,
        mu?.model
      ];
      for (const c of cands) {
        if (isMeaningfulServedModelId(c)) return c.trim();
      }
    }
  }
  if (Array.isArray(genList)) {
    for (let i = genList.length - 1; i >= 0; i -= 1) {
      const g = genList[i];
      const cm = unwrapGeneratorChatModel(g);
      const cands = [
        cm?.responseModel,
        cm?.servedModel,
        cm?.responseModelFull,
        cm?.chatStartMetadata?.responseModel,
        cm?.chatStartMetadata?.servedModel,
        cm?.modelUsage?.responseModel,
        cm?.modelUsage?.servedModel,
        cm?.modelUsage?.model,
        g?.responseModel,
        g?.servedModel,
        g?.chatStartMetadata?.responseModel,
        g?.chatStartMetadata?.servedModel,
        g?.modelUsage?.responseModel,
        g?.modelUsage?.servedModel,
        g?.modelUsage?.model,
        cm?.modelDisplayName
      ];
      for (const c of cands) {
        if (isMeaningfulServedModelId(c)) return c.trim();
      }
    }
  }
  const metaCands = [
    trajMeta?.chatStartMetadata?.responseModel,
    trajMeta?.chatStartMetadata?.servedModel,
    trajMeta?.responseModel,
    trajMeta?.servedModel
  ];
  for (const c of metaCands) {
    if (isMeaningfulServedModelId(c)) return c.trim();
  }
  return '';
}

ctx.fetchFullConversationTurns = async function fetchFullConversationTurns(force = false) {
  const st = findCascadeAgentState();
  const ts = st?.trajectorySlice;
  const convoId = resolveActiveConvoId(st, ts);
  if (!convoId) return [];

  const cacheEntry = getOrCreateTrajectoryCacheEntry(convoId);
  const totalSteps = Number(ts?.totalStepsLength || ts?.stepsInSlice?.length || 0);
  const now = Date.now();
  if (
    !force &&
    cacheEntry.turns.length > 0 &&
    (cacheEntry.totalSteps === totalSteps || now - cacheEntry.fetchedAt < 2500)
  ) {
    return cacheEntry.turns;
  }
  if (cacheEntry.inFlight) return cacheEntry.inFlight;

  const svc = resolveCascadeAgentService();
  if (!svc || typeof svc.getCascadeTrajectory !== 'function') {
    return cacheEntry.turns;
  }

  cacheEntry.inFlight = (async () => {
    try {
      const resp = await svc.getCascadeTrajectory({ cascadeId: convoId });
      const allSteps = resp?.trajectory?.steps;
      if (Array.isArray(allSteps) && allSteps.length > 0) {
        let genMetaList =
          resp?.trajectory?.generatorMetadatas || resp?.trajectory?.generatorMetadata || [];
        let genTiming = extractGeneratorTimingInfo(genMetaList);
        if (
          (!genTiming || (genTiming.latest.streamingSec === 0 && genTiming.latest.ttftSec === 0)) &&
          typeof svc.getCascadeTrajectoryGeneratorMetadata === 'function'
        ) {
          try {
            const totalGen = Number(
              resp?.numTotalGeneratorMetadata ??
                resp?.trajectory?.numTotalGeneratorMetadata ??
                genMetaList.length
            );
            const gmResp = await svc.getCascadeTrajectoryGeneratorMetadata({
              cascadeId: convoId,
              generatorMetadataOffset: Math.max(0, totalGen - 6),
              includeMessages: false
            });
            const tailMeta = gmResp?.generatorMetadata || gmResp?.generatorMetadatas || [];
            if (Array.isArray(tailMeta) && tailMeta.length > 0) {
              genMetaList = tailMeta;
              genTiming = extractGeneratorTimingInfo(tailMeta) || genTiming;
            }
          } catch {}
        }

        cacheEntry.genTiming = genTiming || cacheEntry.genTiming || null;
        const curActiveId = resolveActiveConvoId(findCascadeAgentState());
        const isBusy = curActiveId === convoId ? isConversationActivelyRunning(allSteps) : false;
        const parsed = parseStepsIntoTurns(
          allSteps,
          0,
          isBusy,
          cacheEntry.genTiming?.timingsByOutput || null
        );
        cacheEntry.totalSteps = allSteps.length;
        cacheEntry.fetchedAt = Date.now();
        cacheEntry.turns = parsed;
        cacheEntry.responseModel =
          extractServedResponseModel(allSteps, genMetaList, resp?.trajectory?.metadata) ||
          cacheEntry.responseModel ||
          '';
        recordDailyUsageTurns(convoId, parsed);

        if (ctx.hostMode !== 'web' && ctx.state?.bridgePort && typeof ctx.bridgeFetch === 'function') {
          const attUris = extractAttachmentUrisFromSteps(allSteps);
          const nextAttSig = attUris.join('|');
          if (attUris.length > 0 && nextAttSig !== cacheEntry.attachmentSig) {
            cacheEntry.attachmentSig = nextAttSig;
            ctx
              .bridgeFetch('/api/telemetry/inspect-attachments', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ uris: attUris })
              })
              .then((r) => (r && r.ok ? r.json() : null))
              .then((attJson) => {
                if (attJson && Array.isArray(attJson.items)) {
                  const okItems = attJson.items.filter((x) => x && x.ok);
                  let estTok = 0;
                  const warnings = [];
                  for (const it of okItems) {
                    estTok += Number(it.estimatedTokens) || 0;
                    if (Array.isArray(it.blindSpotWarnings)) {
                      for (const w of it.blindSpotWarnings) {
                        warnings.push(`${it.name}: ${w}`);
                      }
                    }
                  }
                  cacheEntry.attachmentSummary = {
                    count: okItems.length,
                    estimatedTokens: estTok,
                    warnings: warnings.slice(0, 4)
                  };
                  if (typeof ctx.syncTelemetryMonitorModal === 'function') {
                    ctx.syncTelemetryMonitorModal(true);
                  }
                }
              })
              .catch(() => {});
          }
        }

        if (curActiveId === convoId) {
          if (typeof ctx.syncTurnTelemetryBadges === 'function') ctx.syncTurnTelemetryBadges();
          if (typeof ctx.syncTelemetryMonitorModal === 'function') ctx.syncTelemetryMonitorModal();
        }
      }
      return cacheEntry.turns;
    } catch {
      return cacheEntry.turns;
    } finally {
      cacheEntry.inFlight = null;
    }
  })();

  return cacheEntry.inFlight;
};

ctx.extractConversationTelemetry = function extractConversationTelemetry() {
  const st = findCascadeAgentState();
  if (!st || !st.trajectorySlice || !Array.isArray(st.trajectorySlice.stepsInSlice)) {
    cachedTelemetry = null;
    return null;
  }

  const ts = st.trajectorySlice;
  const convoId = resolveActiveConvoId(st, ts);
  const steps = ts.stepsInSlice;
  const sliceStart = Math.max(0, Number(ts.stepsSlice?.startIndex || 0));
  const totalSteps = Number(ts.totalStepsLength || steps.length || 0);
  const isBusy = isConversationActivelyRunning(steps);
  const nowSec = Date.now() / 1000;

  const hostTurns = Array.isArray(st.turns) ? st.turns : [];
  const lastHostTurn = hostTurns.length > 0 ? hostTurns[hostTurns.length - 1] : null;
  const hostTurnStartStepIdx =
    lastHostTurn && typeof lastHostTurn.startStepIndex === 'number'
      ? lastHostTurn.startStepIndex
      : -1;
  const rawHostTurnStartSec =
    lastHostTurn && Number(lastHostTurn.startTimeMs) > 0
      ? Number(lastHostTurn.startTimeMs) / 1000
      : 0;
  let validHostTurnStartSec = 0;
  if (rawHostTurnStartSec > 0 && nowSec >= rawHostTurnStartSec && nowSec - rawHostTurnStartSec <= 7200) {
    const tailStep = steps.length > 0 ? steps[steps.length - 1] : null;
    const tailStepCase = tailStep?.step?.case || '';
    const tailFinSec =
      protoTsToSec(tailStep?.metadata?.finishedGeneratingAt) ||
      protoTsToSec(tailStep?.metadata?.completedAt);
    const hostTurnAlreadyDone =
      hostTurnStartStepIdx >= 0 &&
      totalSteps > hostTurnStartStepIdx + 1 &&
      tailStepCase === 'plannerResponse' &&
      tailFinSec > 0 &&
      nowSec - tailFinSec > 8;
    if (!hostTurnAlreadyDone) {
      validHostTurnStartSec = rawHostTurnStartSec;
    }
  }

  const cacheEntry = convoId ? fullTrajectoryCacheMap.get(convoId) : null;
  if (
    convoId &&
    (!cacheEntry ||
      cacheEntry.turns.length === 0 ||
      (totalSteps > cacheEntry.totalSteps && Date.now() - cacheEntry.fetchedAt > 2500))
  ) {
    ctx.fetchFullConversationTurns(false);
  }

  let latestUsageStep = null;
  let userInputSteps = 0;
  let toolSteps = 0;

  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    const sc = s?.step?.case || '';
    if (sc === 'userInput') {
      userInputSteps++;
    } else if (sc && sc !== 'plannerResponse' && sc !== 'checkpoint' && sc !== 'systemMessage') {
      toolSteps++;
    }
    const mu = s?.metadata?.modelUsage;
    if (mu && (sc === 'plannerResponse' || !latestUsageStep)) {
      latestUsageStep = s;
    }
  }

  const sliceTurns = parseStepsIntoTurns(steps, sliceStart, isBusy);
  let mergedTurns = sliceTurns;

  if (cacheEntry && cacheEntry.turns.length > 0) {
    const cachedList = cacheEntry.turns.map((t) => ({ ...t }));
    const realSliceTurns = sliceTurns.filter((t) => t.stepIndex > sliceStart || sliceStart === 0);
    if (realSliceTurns.length > 0) {
      const firstSliceStepIdx = realSliceTurns[0].stepIndex;
      const keepBefore = cachedList.filter((t) => t.stepIndex < firstSliceStepIdx);
      mergedTurns = [...keepBefore, ...realSliceTurns].map((t, idx) => ({
        ...t,
        turnIndex: idx + 1,
        isRunning:
          idx === keepBefore.length + realSliceTurns.length - 1 ? Boolean(t.isRunning) : false
      }));
    } else {
      mergedTurns = cachedList;
      if (mergedTurns.length > 0) {
        const lastIdx = mergedTurns.length - 1;
        const lt = { ...mergedTurns[lastIdx] };
        const tailGap = lt.endSec > 0 ? Math.max(0, nowSec - lt.endSec) : 0;
        const alreadyFinishedIdle =
          lt._lastStepCase === 'plannerResponse' && lt._lastStepFinished && tailGap > 8;
        const endedOnError = lt._lastStepCase === 'errorMessage' && tailGap > 3;
        lt.isRunning = Boolean(isBusy && tailGap <= 900 && !alreadyFinishedIdle && !endedOnError);
        if (lt.isRunning) {
          const refEnd = lt.prevActiveEndSec || lt.endSec || lt.startSec;
          const liveTail = refEnd > 0 ? Math.max(0, nowSec - refEnd) : 0;
          lt.turnDurationSec =
            Math.round(Math.max((lt.activeRunSec || 0) + liveTail, lt.genDurationSec || 0) * 10) /
            10;
        }
        mergedTurns[lastIdx] = lt;
      }
    }
  } else if (
    mergedTurns.length === 1 &&
    sliceStart > 0 &&
    mergedTurns[0].stepIndex === sliceStart &&
    hostTurnStartStepIdx >= 0 &&
    hostTurnStartStepIdx < sliceStart &&
    validHostTurnStartSec > 0
  ) {
    const lt = { ...mergedTurns[0] };
    lt.stepIndex = hostTurnStartStepIdx;
    lt.startSec = validHostTurnStartSec;
    if (hostTurns.length > 0) lt.turnIndex = hostTurns.length;
    if (lt.isRunning && !lt.prevEndedWithError) {
      lt.turnDurationSec =
        Math.round(Math.max(lt.turnDurationSec, nowSec - validHostTurnStartSec) * 10) / 10;
    }
    mergedTurns = [lt];
  }

  let sessionOutputTokens = 0;
  let sessionThinkingTokens = 0;
  let sessionFreshInputTokens = 0;
  let sessionCacheReadTokens = 0;
  let sessionTotalInputTokens = 0;
  let sessionActiveDurationSec = 0;
  let sessionGenDurationSec = 0;
  let sessionDecodeDurationSec = 0;
  let peakTokPerSec = 0;

  for (const t of mergedTurns) {
    sessionOutputTokens += t.outputTokens;
    sessionThinkingTokens += t.thinkingTokens;
    sessionFreshInputTokens += t.freshInputTokens;
    sessionCacheReadTokens += t.cacheReadTokens;
    sessionTotalInputTokens += t.totalInputTokens || t.freshInputTokens + t.cacheReadTokens;
    sessionActiveDurationSec += t.turnDurationSec;
    sessionGenDurationSec += t.genDurationSec;
    sessionDecodeDurationSec += t.decodeDurationSec || t.genDurationSec;
    if (t.maxStepTokPerSec > peakTokPerSec) peakTokPerSec = t.maxStepTokPerSec;
    if (t.tokPerSec > peakTokPerSec) peakTokPerSec = t.tokPerSec;
  }

  const mu = latestUsageStep?.metadata?.modelUsage;
  const inputTokens = Number(mu?.inputTokens || 0);
  const cacheWriteTokens = Number(mu?.cacheWriteTokens || 0);
  const cacheReadTokens = Number(mu?.cacheReadTokens || 0);
  const lastOutputTokens = Number(mu?.outputTokens || 0);
  const lastThinkingTokens = Number(mu?.thinkingOutputTokens || 0);
  const lastResponseTokens = Number(
    mu?.responseOutputTokens || Math.max(0, lastOutputTokens - lastThinkingTokens)
  );

  const promptSideTokens = inputTokens + cacheWriteTokens + cacheReadTokens;
  const cwu = st.contextWindowUsage;
  const officialEstimated = Number(cwu?.estimatedTokensUsed || 0);
  let maxContextTokens = Number(cwu?.maxContextTokens || 0) || DEFAULT_CONTEXT_WINDOW_CAP;
  let contextTokens =
    officialEstimated > 0 ? officialEstimated : promptSideTokens + lastResponseTokens;
  let cacheHitPct =
    promptSideTokens > 0 ? Math.round((cacheReadTokens / promptSideTokens) * 1000) / 10 : 0;

  const tailStepObj = steps.length > 0 ? steps[steps.length - 1] : null;
  let tailErrorRaw = '';
  if (tailStepObj?.step?.case === 'errorMessage') {
    const ev = tailStepObj.step.value;
    tailErrorRaw = String(ev?.error?.message || ev?.error || ev?.message || ev?.userErrorMessage || '');
  }
  const tailErrorInfo =
    tailErrorRaw && typeof ctx.classifyConversationError === 'function'
      ? ctx.classifyConversationError(tailErrorRaw)
      : null;

  if (convoId) {
    if (contextTokens > 0 && (!tailErrorInfo || tailErrorInfo.category === 'none')) {
      if (lastValidContextMap.size >= 40 && !lastValidContextMap.has(convoId)) {
        const firstKey = lastValidContextMap.keys().next().value;
        if (firstKey) lastValidContextMap.delete(firstKey);
      }
      lastValidContextMap.set(convoId, {
        contextTokens,
        maxContextTokens,
        cacheHitPct
      });
    } else if (
      contextTokens === 0 &&
      lastValidContextMap.has(convoId) &&
      (!tailErrorInfo || tailErrorInfo.preserveContext !== false)
    ) {
      const prevValid = lastValidContextMap.get(convoId);
      contextTokens = prevValid.contextTokens;
      if (!Number(cwu?.maxContextTokens) && prevValid.maxContextTokens > 0) {
        maxContextTokens = prevValid.maxContextTokens;
      }
      if (cacheHitPct === 0 && prevValid.cacheHitPct > 0) {
        cacheHitPct = prevValid.cacheHitPct;
      }
    } else if (tailErrorInfo && tailErrorInfo.preserveContext === false) {
      lastValidContextMap.delete(convoId);
    }
  }

  const sliceGenList = ts.generatorMetadatasInSlice || [];
  const activeGenTiming =
    extractGeneratorTimingInfo(sliceGenList) || cacheEntry?.genTiming || null;

  const rawGroups = Array.isArray(cwu?.tokenGroups) ? cwu.tokenGroups : [];
  let systemPromptTokens = 0;
  let toolsTokens = 0;
  let chatMessagesTokens = 0;
  for (const g of rawGroups) {
    const name = String(g?.name || '');
    const count = Number(g?.numTokens || 0);
    if (/system/i.test(name) || g?.type === 1) systemPromptTokens += count;
    else if (/tool/i.test(name) || g?.type === 2) toolsTokens += count;
    else chatMessagesTokens += count;
  }
  if (
    systemPromptTokens === 0 &&
    toolsTokens === 0 &&
    activeGenTiming?.latest &&
    (activeGenTiming.latest.estSysTokens > 0 || activeGenTiming.latest.estToolsTokens > 0)
  ) {
    systemPromptTokens = activeGenTiming.latest.estSysTokens || 0;
    toolsTokens = activeGenTiming.latest.estToolsTokens || 0;
    if (contextTokens > systemPromptTokens + toolsTokens) {
      chatMessagesTokens = contextTokens - systemPromptTokens - toolsTokens;
    }
  }

  const compactedCount = Array.isArray(st.compactedAtStepIndices)
    ? st.compactedAtStepIndices.length
    : 0;
  const estimatedAfterCompaction = Boolean(cwu?.estimatedAfterCompaction);

  const startSec = protoTsToSec(latestUsageStep?.metadata?.createdAt);
  const endSec =
    protoTsToSec(latestUsageStep?.metadata?.finishedGeneratingAt) ||
    protoTsToSec(latestUsageStep?.metadata?.completedAt);
  const durationSec =
    startSec > 0 && endSec >= startSec ? Math.round((endSec - startSec) * 10) / 10 : 0;

  const serverStreamSec =
    protoDurationToSec(latestUsageStep?.metadata?.streamingDuration) ||
    (activeGenTiming?.latest?.streamingSec > 0 &&
    (activeGenTiming.latest.outTok === 0 ||
      Math.abs(activeGenTiming.latest.outTok - lastOutputTokens) <= 8)
      ? activeGenTiming.latest.streamingSec
      : 0);
  const serverTtftSec =
    protoDurationToSec(latestUsageStep?.metadata?.timeToFirstToken) ||
    activeGenTiming?.latest?.ttftSec ||
    0;

  const lastEstPrefill =
    durationSec > 0
      ? Math.min(
          durationSec * 0.75,
          (inputTokens + cacheWriteTokens) / 9000 + cacheReadTokens / 100000
        )
      : 0;
  const lastDecodeSec =
    serverStreamSec > 0.05
      ? serverStreamSec
      : durationSec > 0
      ? Math.max(0.25, durationSec - lastEstPrefill)
      : 0;
  let tokPerSec =
    lastDecodeSec > 0.08 && lastOutputTokens > 0
      ? Math.round((lastOutputTokens / lastDecodeSec) * 10) / 10
      : 0;

  // Live streaming speed & token estimator while a turn is actively running
  if (isBusy) {
    const qr = document.querySelector('[data-testid="conversation-view"] [data-quotable-root]');
    const turnsWrap = qr
      ? Array.from(qr.children).find((c) => c.className && c.className.includes('flex-col'))
      : null;
    const lastTurnDom = turnsWrap?.lastElementChild || null;
    const curEstTok = lastTurnDom ? estimateDomTextTokens(lastTurnDom.textContent || '') : 0;
    const nowMs = Date.now();

    if (
      streamSpeedTracker.convoId !== convoId ||
      streamSpeedTracker.stepCount !== totalSteps ||
      curEstTok < streamSpeedTracker.stepBaseTok - 10
    ) {
      streamSpeedTracker.convoId = convoId;
      streamSpeedTracker.stepCount = totalSteps;
      streamSpeedTracker.stepBaseTok = curEstTok;
      streamSpeedTracker.samples = [{ ms: nowMs, tok: curEstTok }];
      streamSpeedTracker.liveStepTokens = 0;
      streamSpeedTracker.liveTokPerSec =
        nowMs - streamSpeedTracker.lastActiveMs <= 2600 ? streamSpeedTracker.lastActiveSpd : 0;
    } else {
      streamSpeedTracker.samples.push({ ms: nowMs, tok: curEstTok });
      while (
        streamSpeedTracker.samples.length > 2 &&
        nowMs - streamSpeedTracker.samples[0].ms > 4500
      ) {
        streamSpeedTracker.samples.shift();
      }
      streamSpeedTracker.liveStepTokens = Math.max(
        0,
        Math.round(curEstTok - streamSpeedTracker.stepBaseTok)
      );
      const refSample = streamSpeedTracker.samples[0];
      const winSec = refSample ? (nowMs - refSample.ms) / 1000 : 0;
      const winDeltaTok = refSample ? curEstTok - refSample.tok : 0;
      if (winSec >= 0.35 && winDeltaTok >= 4) {
        const spd = Math.round((winDeltaTok / winSec) * 10) / 10;
        streamSpeedTracker.liveTokPerSec = spd;
        streamSpeedTracker.lastActiveSpd = spd;
        streamSpeedTracker.lastActiveMs = nowMs;
      } else if (nowMs - streamSpeedTracker.lastActiveMs > 2800) {
        streamSpeedTracker.liveTokPerSec = 0;
      }
    }
    if (streamSpeedTracker.liveTokPerSec > 0) {
      tokPerSec = streamSpeedTracker.liveTokPerSec;
    }
  } else {
    streamSpeedTracker.liveTokPerSec = 0;
    streamSpeedTracker.liveStepTokens = 0;
    streamSpeedTracker.lastActiveSpd = 0;
  }

  const lastTurn = mergedTurns.length > 0 ? mergedTurns[mergedTurns.length - 1] : null;
  let liveBusySec = 0;
  if (convoId) {
    if (isBusy) {
      const prevTracker = liveRunTrackerMap.get(convoId);
      const activeTurnIdx =
        hostTurnStartStepIdx >= 0
          ? hostTurnStartStepIdx
          : lastTurn && lastTurn.isRunning
          ? lastTurn.stepIndex
          : -1;
      const sameTurn =
        Boolean(prevTracker) &&
        (activeTurnIdx < 0 ||
          prevTracker.turnStepIdx < 0 ||
          prevTracker.turnStepIdx === activeTurnIdx);

      let busySinceSec =
        sameTurn && prevTracker.busySinceSec > 0
          ? prevTracker.busySinceSec
          : validHostTurnStartSec ||
            (lastTurn?.isRunning && lastTurn.startSec > 0 ? lastTurn.startSec : nowSec);
      if (validHostTurnStartSec > 0 && validHostTurnStartSec < busySinceSec) {
        busySinceSec = validHostTurnStartSec;
      }

      if (lastTurn && lastTurn.isRunning && !lastTurn.prevEndedWithError) {
        if (
          sameTurn &&
          prevTracker &&
          prevTracker.lastDurSec > 0 &&
          (!cacheEntry || cacheEntry.turns.length === 0)
        ) {
          const awayDelta =
            prevTracker.lastSeenSec > 0 ? Math.max(0, nowSec - prevTracker.lastSeenSec) : 0;
          const estFloor = Math.round((prevTracker.lastDurSec + awayDelta) * 10) / 10;
          if (lastTurn.turnDurationSec < estFloor) {
            sessionActiveDurationSec += estFloor - lastTurn.turnDurationSec;
            lastTurn.turnDurationSec = estFloor;
          }
        }
        liveBusySec = lastTurn.turnDurationSec;
      } else if (sameTurn && prevTracker && prevTracker.lastDurSec > 0) {
        const awayDelta =
          prevTracker.lastSeenSec > 0 ? Math.max(0, nowSec - prevTracker.lastSeenSec) : 0;
        liveBusySec = Math.round((prevTracker.lastDurSec + awayDelta) * 10) / 10;
      } else {
        liveBusySec = Math.round(Math.max(0, nowSec - busySinceSec) * 10) / 10;
      }

      if (liveRunTrackerMap.size >= MAX_LIVE_RUN_TRACKERS && !liveRunTrackerMap.has(convoId)) {
        const oldestKey = liveRunTrackerMap.keys().next().value;
        if (oldestKey) liveRunTrackerMap.delete(oldestKey);
      }
      liveRunTrackerMap.set(convoId, {
        busySinceSec,
        turnStepIdx: activeTurnIdx,
        lastDurSec: liveBusySec,
        lastSeenSec: nowSec
      });
    } else {
      liveRunTrackerMap.delete(convoId);
    }
  }

  const lastTurnTokPerSec = lastTurn?.tokPerSec || tokPerSec;
  const lastTurnDurationSec = lastTurn?.turnDurationSec || (isBusy ? liveBusySec : durationSec);
  const sessionAvgTokPerSec =
    sessionDecodeDurationSec > 0.3 && sessionOutputTokens > 0
      ? Math.round((sessionOutputTokens / sessionDecodeDurationSec) * 10) / 10
      : lastTurnTokPerSec;
  if (tokPerSec === 0 && lastTurnTokPerSec > 0) {
    tokPerSec = lastTurnTokPerSec;
  }

  const genList = ts.generatorMetadatasInSlice || [];
  const rawGenModel =
    genList.length > 0 ? String(genList[genList.length - 1]?.plannerConfig?.modelName || '').trim() : '';
  const lastGenModel = isMeaningfulServedModelId(rawGenModel) ? rawGenModel : '';
  const modelTriggerEl = document.querySelector('[data-testid="model-selector-trigger"]');
  const domModelLabel = modelTriggerEl
    ? String(modelTriggerEl.textContent || '')
        .replace(/\s+/g, ' ')
        .trim()
    : '';
  const uiModelName =
    domModelLabel && domModelLabel.length <= 64 ? domModelLabel : lastGenModel;
  const responseModel =
    extractServedResponseModel(steps, genList, ts.metadata) || cacheEntry?.responseModel || '';

  if (convoId && (sliceStart === 0 || (cacheEntry && cacheEntry.turns.length > 0))) {
    recordDailyUsageTurns(convoId, mergedTurns);
  }

  const turnCount =
    Array.isArray(st.turns) && st.turns.length > 0
      ? Math.max(st.turns.length, mergedTurns.length)
      : Math.max(userInputSteps, mergedTurns.length);
  const avgTurnDurationSec =
    mergedTurns.length > 0
      ? Math.round((sessionActiveDurationSec / mergedTurns.length) * 10) / 10
      : 0;
  const createdSec =
    protoTsToSec(ts.metadata?.createdAt) || (mergedTurns[0]?.startSec || 0);
  const latestEndSec = lastTurn?.endSec || endSec || 0;
  const sessionWallSpanSec =
    createdSec > 0 && latestEndSec >= createdSec ? Math.round(latestEndSec - createdSec) : 0;

  const resolvedTtftSec =
    Math.round((serverTtftSec || lastTurn?.lastStepTtftSec || 0) * 100) / 100;
  const resolvedStreamSec = Math.round((serverStreamSec || 0) * 100) / 100;

  cachedTelemetry = {
    conversationId: convoId,
    isBusy,
    liveBusySec,
    liveStepTokens: isBusy ? streamSpeedTracker.liveStepTokens : 0,
    liveStreamTokPerSec: isBusy ? streamSpeedTracker.liveTokPerSec : 0,
    contextTokens,
    maxContextTokens,
    systemPromptTokens,
    toolsTokens,
    chatMessagesTokens,
    compactedCount,
    estimatedAfterCompaction,
    inputTokens: inputTokens + cacheWriteTokens,
    cacheWriteTokens,
    cacheReadTokens,
    cacheHitPct,
    lastOutputTokens,
    lastThinkingTokens,
    lastResponseTokens,
    durationSec,
    ttftSec: resolvedTtftSec,
    streamingSec: resolvedStreamSec,
    tokPerSec,
    lastTurnTokPerSec,
    sessionAvgTokPerSec,
    peakTokPerSec: Math.max(peakTokPerSec, tokPerSec),
    lastTurnDurationSec,
    sessionActiveDurationSec: Math.round(sessionActiveDurationSec * 10) / 10,
    sessionGenDurationSec: Math.round(sessionGenDurationSec * 10) / 10,
    avgTurnDurationSec,
    sessionWallSpanSec,
    turnCount,
    totalSteps,
    toolSteps,
    sessionFreshInputTokens,
    sessionCacheReadTokens,
    sessionTotalInputTokens,
    sessionOutputTokens,
    sessionThinkingTokens,
    sessionNetConsumedTokens: sessionFreshInputTokens + sessionOutputTokens,
    sessionTotalTokens: sessionTotalInputTokens + sessionOutputTokens,
    turns: mergedTurns,
    lastTurn,
    modelName: uiModelName,
    responseModel,
    tailErrorInfo,
    attachmentSummary: cacheEntry?.attachmentSummary || null
  };

  if (!isBusy && convoId && mergedTurns.length > 0 && (sliceStart === 0 || (cacheEntry && cacheEntry.turns.length > 0))) {
    syncBridgeUsageLedger(cachedTelemetry, false);
  }

  return cachedTelemetry;
};

const TELEMETRY_MODAL_ATTR = 'telemetry-monitor-modal';

function buildTelemetryOverviewHtml(data) {
  if (!data || (data.contextTokens === 0 && data.turnCount === 0)) {
    return `<div style="padding:18px 12px;text-align:center;color:var(--muted-foreground);font-size:13px;">${tmT(
      '当前未处于活跃会话，打开任意对话后即可实时监控 Token 输出速度、每轮来回消耗与会话耗时',
      'Open any conversation to monitor live token output speed, per-turn token usage, and session duration'
    )}</div>`;
  }

  const windowCap = data.maxContextTokens || DEFAULT_CONTEXT_WINDOW_CAP;
  const ctxColor = getContextPressureColor(data.contextTokens, windowCap);
  const rawPct = Math.min(100, Math.round((data.contextTokens / windowCap) * 1000) / 10);
  const barPct = Math.min(100, Math.max(2, Math.round((data.contextTokens / windowCap) * 100)));
  const ringSvg = buildContextRingSvg(data.contextTokens, ctxColor, 16, 2.2, windowCap);

  const lt = data.lastTurn;
  const ltOut = (lt ? lt.outputTokens : data.lastOutputTokens) + (lt?.isRunning ? data.liveStepTokens || 0 : 0);
  const ltThink = lt ? lt.thinkingTokens : data.lastThinkingTokens;
  const ltResp = lt ? lt.responseTokens : data.lastResponseTokens;
  const ltFreshIn = lt ? lt.freshInputTokens : data.inputTokens;
  const ltCacheRead = lt ? lt.cacheReadTokens : data.cacheReadTokens;
  const ltTotalIn = lt
    ? lt.totalInputTokens || ltFreshIn + ltCacheRead
    : ltFreshIn + ltCacheRead;
  const ltTotal = ltTotalIn + ltOut;
  const sessionTotal =
    data.sessionTotalTokens || (data.sessionTotalInputTokens || 0) + (data.sessionOutputTokens || 0);

  const busyDot = data.isBusy
    ? `<span style="display:inline-flex;align-items:center;gap:4px;font-size:10.5px;padding:1px 6px;border-radius:9999px;background:rgba(52,211,153,0.15);color:#34d399;font-weight:600;"><span style="width:6px;height:6px;border-radius:9999px;background:#34d399;"></span>${tmT(
        '实时生成中',
        'Streaming'
      )}</span>`
    : '';

  const makeCard = (titleText, badgeHtml, mainHtml, subHtml) =>
    `<div style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:rgba(148,163,184,0.05);display:flex;flex-direction:column;gap:4px;min-width:0;"><div style="display:flex;align-items:center;justify-content:space-between;gap:6px;"><span style="font-size:11.5px;color:var(--muted-foreground);font-weight:500;">${titleText}</span>${badgeHtml}</div><div style="font-size:15px;font-weight:700;color:var(--foreground);font-variant-numeric:tabular-nums;display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;">${mainHtml}</div><div style="font-size:11px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;line-height:1.4;">${subHtml}</div></div>`;

  const uiModelSafe = tmEsc(data.modelName || data.responseModel || 'Active Model');
  const hasDistinctServed =
    Boolean(data.responseModel) &&
    String(data.responseModel).toLowerCase() !== String(data.modelName || '').toLowerCase();
  const servedBadgeHtml = data.responseModel
    ? `<code data-agyplus-role="tm-response-model" title="${tmEsc(
        tmT(`底层实际响应模型 ID: ${data.responseModel}`, `Served responseModel ID: ${data.responseModel}`)
      )}" style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10px;padding:1px 5px;border-radius:4px;background:rgba(56,189,248,0.12);color:#7dd3fc;border:1px solid rgba(56,189,248,0.24);max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${tmEsc(
        data.responseModel
      )}</code>`
    : '';

  const ttftSuffix =
    Number(data.ttftSec) > 0
      ? tmT(` · 首字 ${data.ttftSec}s`, ` · TTFT ${data.ttftSec}s`)
      : '';
  const speedSubBase =
    tmT(
      `会话平均 ${data.sessionAvgTokPerSec || '--'} tok/s · 历史峰值 ${data.peakTokPerSec || '--'} tok/s`,
      `Session avg ${data.sessionAvgTokPerSec || '--'} tok/s · Peak ${data.peakTokPerSec || '--'} tok/s`
    ) + ttftSuffix;
  const modelSubLine =
    data.modelName || data.responseModel
      ? `<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-top:2px;"><span style="color:var(--foreground);font-weight:500;">${uiModelSafe}</span>${
          hasDistinctServed || !data.modelName ? servedBadgeHtml : ''
        }</div>`
      : '';

  const speedCard = makeCard(
    tmT('⚡ 1. 当前 Token 输出速度', '⚡ 1. Token Output Speed'),
    busyDot ||
      `<span style="font-size:10.5px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${uiModelSafe}</span>`,
    `<span style="color:#38bdf8;">${
      data.tokPerSec > 0 ? `${data.tokPerSec} tok/s` : '--'
    }</span><span style="font-size:11.5px;font-weight:500;color:var(--muted-foreground);">${tmT(
      `本轮均值 ${data.lastTurnTokPerSec || '--'} tok/s`,
      `Turn avg ${data.lastTurnTokPerSec || '--'} tok/s`
    )}</span>`,
    `<div>${speedSubBase}</div>${modelSubLine}`
  );

  const tokenCard = makeCard(
    tmT('🪙 2. 来回对话 Token 消耗', '🪙 2. Round-Trip Token Usage'),
    `<span style="font-size:10.5px;padding:1px 6px;border-radius:9999px;background:rgba(168,85,247,0.14);color:#c084fc;font-weight:600;font-variant-numeric:tabular-nums;">${tmT(
      `会话总消耗 ${formatCompactTokens(sessionTotal)}`,
      `Session Total ${formatCompactTokens(sessionTotal)}`
    )}</span>`,
    `<span>${tmT('本轮总消耗', 'Turn Total')} <strong style="color:#a78bfa;">${formatCompactTokens(
      ltTotal
    )}</strong></span><span style="font-size:11.5px;font-weight:500;color:var(--muted-foreground);">(${tmT(
      '输入',
      'In'
    )} ${formatCompactTokens(ltTotalIn)} · ${tmT('输出', 'Out')} ${formatCompactTokens(ltOut)})</span>`,
    tmT(
      `新增输入 ${formatCompactTokens(ltFreshIn)} · 缓存 ${formatCompactTokens(ltCacheRead)} · 正文 ${formatCompactTokens(ltResp)} / 思考 ${formatCompactTokens(ltThink)}`,
      `Fresh In ${formatCompactTokens(ltFreshIn)} · Cache ${formatCompactTokens(ltCacheRead)} · Resp ${formatCompactTokens(ltResp)} / Think ${formatCompactTokens(ltThink)}`
    )
  );

  const durationCard = makeCard(
    tmT('⏱ 3. 会话耗时监测', '⏱ 3. Session & Turn Duration'),
    `<span style="font-size:10.5px;padding:1px 6px;border-radius:9999px;background:rgba(251,191,36,0.14);color:#fbbf24;font-weight:600;font-variant-numeric:tabular-nums;">${tmT(
      `共 ${data.turnCount} 轮 / ${data.totalSteps} 步`,
      `${data.turnCount} Turns / ${data.totalSteps} Steps`
    )}</span>`,
    `<span style="color:#fbbf24;">${formatDurationHuman(
      data.sessionActiveDurationSec
    )}</span><span style="font-size:11.5px;font-weight:500;color:var(--muted-foreground);">${tmT(
      `最近一轮 ${formatDurationHuman(data.lastTurnDurationSec)}`,
      `Last turn ${formatDurationHuman(data.lastTurnDurationSec)}`
    )}</span>`,
    tmT(
      `平均每轮来回 ${formatDurationHuman(data.avgTurnDurationSec)} · 模型纯生成累计 ${formatDurationHuman(
        data.sessionGenDurationSec
      )}`,
      `Avg turn ${formatDurationHuman(data.avgTurnDurationSec)} · Pure LLM gen ${formatDurationHuman(
        data.sessionGenDurationSec
      )}`
    )
  );

  const att = data.attachmentSummary;
  const attChipHtml =
    att && att.count > 0
      ? ` · <span title="${tmEsc(
          att.warnings && att.warnings.length > 0
            ? att.warnings.join(' | ')
            : tmT('本地多模态图像切片/文档预估开销', 'Multimodal attachment token estimate')
        )}" style="color:${
          att.warnings && att.warnings.length > 0 ? '#fbbf24' : 'var(--foreground)'
        };font-weight:500;">📎 ${att.count} (${formatCompactTokens(att.estimatedTokens)}${
          att.warnings && att.warnings.length > 0 ? ' ⚠' : ''
        })</span>`
      : '';

  const partSum =
    (Number(data.systemPromptTokens) || 0) +
    (Number(data.toolsTokens) || 0) +
    (Number(data.chatMessagesTokens) || 0);
  let ctxProgressInnerHtml = `<div style="width:${barPct}%;height:100%;border-radius:9999px;background:${ctxColor};"></div>`;
  if (partSum > 0 && barPct > 0) {
    const sysPct = Math.round(((Number(data.systemPromptTokens) || 0) / partSum) * 1000) / 10;
    const toolPct = Math.round(((Number(data.toolsTokens) || 0) / partSum) * 1000) / 10;
    const msgPct = Math.max(0, Math.round((100 - sysPct - toolPct) * 10) / 10);
    const partTip = tmEsc(
      tmT(
        `上下文构成占比 · 系统指令 ${sysPct}% / 工具定义 ${toolPct}% / 对话历史 ${msgPct}%`,
        `Context Breakdown · System ${sysPct}% / Tools ${toolPct}% / Messages ${msgPct}%`
      )
    );
    ctxProgressInnerHtml = `<div title="${partTip}" style="width:${barPct}%;height:100%;display:flex;border-radius:9999px;overflow:hidden;"><div style="width:${sysPct}%;height:100%;background:#38bdf8;"></div><div style="width:${toolPct}%;height:100%;background:#f59e0b;"></div><div style="width:${msgPct}%;height:100%;background:#a78bfa;"></div></div>`;
  }

  const ctxCard = makeCard(
    tmT('🍩 上下文窗口与缓存命中', '🍩 Context Window & Cache Hit'),
    `<span style="font-size:10.5px;padding:1px 6px;border-radius:9999px;background:rgba(56,189,248,0.14);color:#38bdf8;font-weight:600;font-variant-numeric:tabular-nums;">${tmT(
      `缓存命中 ${data.cacheHitPct}%`,
      `Cache ${data.cacheHitPct}%`
    )}</span>`,
    `<span style="display:inline-flex;align-items:center;gap:5px;color:${ctxColor};">${ringSvg}${data.contextTokens.toLocaleString()}</span><span style="font-size:11.5px;font-weight:500;color:var(--muted-foreground);">/ ${formatCompactTokens(
      windowCap
    )} (${rawPct}%)</span>`,
    `<div style="width:100%;height:4px;border-radius:9999px;background:rgba(148,163,184,0.18);overflow:hidden;margin:2px 0 3px;">${ctxProgressInnerHtml}</div>` +
      tmT(
        `系统 ${formatCompactTokens(data.systemPromptTokens)} · 工具 ${formatCompactTokens(
          data.toolsTokens
        )} · 消息 ${formatCompactTokens(data.chatMessagesTokens)} · 缓存读取 ${formatCompactTokens(
          data.cacheReadTokens
        )}`,
        `Sys ${formatCompactTokens(data.systemPromptTokens)} · Tools ${formatCompactTokens(
          data.toolsTokens
        )} · Msg ${formatCompactTokens(data.chatMessagesTokens)} · Cache ${formatCompactTokens(
          data.cacheReadTokens
        )}`
      ) +
      attChipHtml
  );

  return `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">${speedCard}${tokenCard}${durationCard}${ctxCard}</div>`;
}

function populateTelemetryTurnsList(listEl, data) {
  listEl.innerHTML = '';
  const turns = Array.isArray(data?.turns) ? [...data.turns].reverse() : [];
  if (turns.length === 0) {
    const empty = document.createElement('div');
    empty.style.cssText =
      'padding:18px 12px;text-align:center;color:var(--muted-foreground);font-size:12.5px;';
    empty.textContent = tmT(
      '暂无对话轮次数据（正在拉取或当前会话尚未开始）',
      'No turn telemetry data yet'
    );
    listEl.appendChild(empty);
    return;
  }

  for (const item of turns) {
    const row = document.createElement('div');
    row.setAttribute('data-agyplus-turn-step', String(item.stepIndex));
    row.setAttribute('data-agyplus-turn-index', String(item.turnIndex));
    row.setAttribute('data-agyplus-turn-start', String(Math.round(Number(item.startSec) || 0)));
    row.setAttribute('data-agyplus-turn-end', String(Math.round(Number(item.endSec) || 0)));
    row.setAttribute('data-agyplus-turn-out', String(item.outputTokens || 0));
    row.className = 'px-3.5 py-2.5 w-full bg-transparent hover:bg-secondary/45 transition-colors cursor-pointer';
    row.style.cssText = 'display:flex;flex-direction:column;gap:4px;';
    row.title = tmT('定位到该轮对话', 'Jump to this turn');

    const topLine = document.createElement('div');
    topLine.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;';

    const leftTitle = document.createElement('div');
    leftTitle.style.cssText = 'display:flex;align-items:center;gap:6px;min-width:0;flex:1;';
    const turnBadge = `<span style="font-size:11px;font-weight:700;padding:1px 6px;border-radius:6px;background:rgba(56,189,248,0.15);color:#38bdf8;font-variant-numeric:tabular-nums;flex-shrink:0;">#${item.turnIndex}</span>`;
    const runBadge = item.isRunning
      ? `<span style="font-size:10px;padding:1px 5px;border-radius:4px;background:rgba(52,211,153,0.16);color:#34d399;font-weight:600;flex-shrink:0;">${tmT(
          '进行中',
          'Running'
        )}</span>`
      : '';
    leftTitle.innerHTML = `${turnBadge}${runBadge}<span class="truncate text-foreground" style="font-size:12.5px;font-weight:500;"></span>`;
    if (leftTitle.lastElementChild) leftTitle.lastElementChild.textContent = item.prompt;

    const itemInTok = Number(
      item.totalInputTokens || (item.freshInputTokens || 0) + (item.cacheReadTokens || 0)
    );
    const itemOutTok = Number(item.outputTokens || 0);
    const itemTotalTok = itemInTok + itemOutTok;
    const rightPills = document.createElement('div');
    rightPills.style.cssText =
      'display:inline-flex;align-items:center;gap:5px;flex-shrink:0;font-variant-numeric:tabular-nums;';
    const totalPill =
      itemTotalTok > 0
        ? `<span style="font-size:11px;padding:1px 6px;border-radius:6px;background:rgba(168,85,247,0.12);color:#c084fc;font-weight:600;">❖ ${formatCompactTokens(
            itemTotalTok
          )}</span>`
        : '';
    const speedPill =
      item.tokPerSec > 0
        ? `<span style="font-size:11px;padding:1px 6px;border-radius:6px;background:rgba(56,189,248,0.12);color:#7dd3fc;font-weight:600;">⚡ ${item.tokPerSec} tok/s</span>`
        : '';
    const durPill = `<span style="font-size:11px;padding:1px 6px;border-radius:6px;background:rgba(251,191,36,0.12);color:#fcd34d;font-weight:600;">⏱ ${formatDurationHuman(
      item.turnDurationSec
    )}</span>`;
    rightPills.innerHTML = `${totalPill}${speedPill}${durPill}`;

    topLine.appendChild(leftTitle);
    topLine.appendChild(rightPills);

    const bottomLine = document.createElement('div');
    bottomLine.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:11px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;';
    bottomLine.innerHTML = `<span>${tmT('输入', 'Input')}: <strong style="color:var(--foreground);">${formatCompactTokens(
      itemInTok
    )}</strong> (${tmT('新增', 'Fresh')} ${formatCompactTokens(item.freshInputTokens)} · ${tmT(
      '缓存',
      'Cache'
    )} ${formatCompactTokens(item.cacheReadTokens)})</span><span>${tmT(
      '输出',
      'Output'
    )}: <strong style="color:#c084fc;">${formatCompactTokens(itemOutTok)}</strong> (${tmT(
      '正文',
      'Resp'
    )} ${formatCompactTokens(item.responseTokens)} / ${tmT('思考', 'Think')} ${formatCompactTokens(
      item.thinkingTokens
    )})</span><span>${tmT('模型耗时', 'LLM Gen')}: <strong style="color:var(--foreground);">${formatDurationHuman(
      item.genDurationSec
    )}</strong> (${item.llmCalls}${tmT('次模型', ' LLM')} / ${item.toolCalls}${tmT(
      '次工具',
      ' Tools'
    )})</span>`;

    row.appendChild(topLine);
    row.appendChild(bottomLine);
    row.addEventListener('click', (e) => {
      e.preventDefault();
      ctx.closeTelemetryMonitorModal();
      if (typeof ctx.navigateToConversationStep === 'function') {
        ctx.navigateToConversationStep(item.stepIndex);
      }
    });
    listEl.appendChild(row);
  }
}

function highlightTurnRowInModal(modal, opts) {
  if (!modal || !opts) return;
  const listEl = modal.querySelector('[data-agyplus-role="tm-turns-list"]');
  if (!listEl) return;
  const rows = Array.from(listEl.querySelectorAll('[data-agyplus-turn-index]'));
  if (rows.length === 0) return;

  let targetRow = null;
  if (opts.highlightTurnIndex) {
    targetRow = rows.find(
      (r) => Number(r.getAttribute('data-agyplus-turn-index')) === Number(opts.highlightTurnIndex)
    );
  }
  if (!targetRow && opts.highlightEndSec > 0) {
    let bestDiff = 15;
    for (const r of rows) {
      const ed = Number(r.getAttribute('data-agyplus-turn-end')) || 0;
      const diff = Math.abs(ed - opts.highlightEndSec);
      if (ed > 0 && diff <= bestDiff) {
        bestDiff = diff;
        targetRow = r;
      }
    }
  }
  if (!targetRow && opts.highlightStartSec > 0) {
    let bestDiff = 30;
    for (const r of rows) {
      const st = Number(r.getAttribute('data-agyplus-turn-start')) || 0;
      const diff = Math.abs(st - opts.highlightStartSec);
      if (st > 0 && diff <= bestDiff) {
        bestDiff = diff;
        targetRow = r;
      }
    }
  }
  if (!targetRow && opts.highlightOutTok > 0) {
    targetRow = rows.find(
      (r) => Math.abs((Number(r.getAttribute('data-agyplus-turn-out')) || 0) - Number(opts.highlightOutTok)) <= 5
    );
  }
  if (!targetRow) return;

  rows.forEach((r) => {
    r.removeAttribute('data-agyplus-highlighted');
    r.style.background = '';
    r.style.boxShadow = '';
  });
  targetRow.setAttribute('data-agyplus-highlighted', 'true');
  targetRow.style.background = 'rgba(56, 189, 248, 0.14)';
  targetRow.style.boxShadow = 'inset 3px 0 0 #38bdf8';
  try {
    targetRow.scrollIntoView({ block: 'center', behavior: 'smooth' });
  } catch {}
}

ctx.closeTelemetryMonitorModal = function closeTelemetryMonitorModal() {
  if (window.__AGYPLUS_TM_ESC_HANDLER__) {
    window.removeEventListener('keydown', window.__AGYPLUS_TM_ESC_HANDLER__, true);
    delete window.__AGYPLUS_TM_ESC_HANDLER__;
  }
  document
    .querySelectorAll(
      `[data-agyplus-ext="${TELEMETRY_MODAL_ATTR}"], [data-agyplus-ext="${TELEMETRY_POPOVER_ATTR}"]`
    )
    .forEach((el) => el.remove());
};
function build14DayUsageTrendHtml() {
  const bData = bridgeLedgerCache.data;
  const localLedger = readDailyUsageLedger();
  const is52w = activeUsageChartTab === '52w';

  const tabBtnStyle = (active) =>
    `padding:2px 8px;border-radius:6px;font-size:11px;font-weight:${
      active ? '600' : '500'
    };border:1px solid ${
      active ? 'rgba(56,189,248,0.36)' : 'transparent'
    };background:${
      active ? 'rgba(56,189,248,0.14)' : 'transparent'
    };color:${
      active ? '#38bdf8' : 'var(--muted-foreground)'
    };cursor:pointer;line-height:1.35;outline:none;`;

  const tabsHtml = `<div style="display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:8px;background:rgba(148,163,184,0.08);border:1px solid var(--border);"><button type="button" data-agyplus-tm-tab="14d" style="${tabBtnStyle(
    !is52w
  )}">${tmT('📊 近 14 天', '📊 14 Days')}</button><button type="button" data-agyplus-tm-tab="52w" style="${tabBtnStyle(
    is52w
  )}">${tmT('🟩 52 周热力图', '🟩 52w Heatmap')}</button></div>`;

  let crossEndHtml = '';
  if (bData && bData.totals && bData.pricing) {
    const deskTok = Number(bData.totals.desktopTokens) || 0;
    const cliTok = Number(bData.totals.cliTokens) || 0;
    const mUsd = Number(bData.pricing.monthCostUsd) || 0;
    const roi = Number(bData.pricing.monthRoiMultiplier) || 0;
    const fam = bData.pricing.byFamily || {};
    const priceTip = tmEsc(
      tmT(
        `跨端持久化账本 (清理历史不回退) · 标准官方 API 等效折算 (含 cacheWriteTokens 写入成本)\nGemini $${(
          Number(fam.gemini?.costUsd) || 0
        ).toFixed(2)} · Claude $${(Number(fam.claude?.costUsd) || 0).toFixed(2)} · GPT $${(
          Number(fam.gpt?.costUsd) || 0
        ).toFixed(2)}${
          Number(fam.baseline?.costUsd) > 0
            ? ` · 未标模型历史基线 $${Number(fam.baseline.costUsd).toFixed(2)}`
            : ''
        }\n累计折算 $${(Number(bData.pricing.totalCostUsd) || 0).toFixed(2)} (参考月费 $${
          bData.pricing.proMonthlyReferenceUsd || 19.99
        })`,
        `Persistent cross-end ledger (survives cache cleanup) · Official API value incl. cacheWriteTokens\nGemini $${(
          Number(fam.gemini?.costUsd) || 0
        ).toFixed(2)} · Claude $${(Number(fam.claude?.costUsd) || 0).toFixed(2)} · GPT $${(
          Number(fam.gpt?.costUsd) || 0
        ).toFixed(2)}\nAll-time $${(Number(bData.pricing.totalCostUsd) || 0).toFixed(2)}`
      )
    );
    const roiBadge =
      roi >= 1
        ? ` <span style="padding:0 5px;border-radius:4px;background:rgba(52,211,153,0.16);color:#34d399;font-weight:600;font-size:10px;">${roi.toFixed(
            1
          )}x</span>`
        : '';
    crossEndHtml = `<span title="${priceTip}" style="display:inline-flex;align-items:center;gap:6px;padding:1px 7px;border-radius:6px;background:rgba(148,163,184,0.08);border:1px solid var(--border);font-size:10.5px;color:var(--muted-foreground);cursor:help;"><span>Desktop <strong style="color:var(--foreground);">${formatCompactTokens(
      deskTok
    )}</strong> · CLI <strong style="color:var(--foreground);">${formatCompactTokens(
      cliTok
    )}</strong></span><span style="opacity:0.4;">|</span><span>${tmT(
      '本月折算',
      'Mo. Value'
    )} <strong style="color:#34d399;">$${mUsd.toFixed(2)}</strong>${roiBadge}</span></span>`;
  }

  if (is52w) {
    let cells = [];
    if (bData && Array.isArray(bData.heatmap52Weeks) && bData.heatmap52Weeks.length === 364) {
      cells = bData.heatmap52Weeks;
    } else {
      const base = new Date();
      base.setHours(12, 0, 0, 0);
      let maxTok = 0;
      const raw = [];
      for (let i = 363; i >= 0; i -= 1) {
        const key = formatLocalDayKey(base.getTime() - i * 86400000);
        const rec = localLedger.days[key] || {};
        const tot = Math.max(0, Math.round((Number(rec.inTok) || 0) + (Number(rec.outTok) || 0)));
        if (tot > maxTok) maxTok = tot;
        raw.push({
          date: key,
          total: tot,
          steps: Math.max(0, Math.round(Number(rec.turns) || 0)),
          costUsd: 0,
          desktopTotal: tot,
          cliTotal: 0
        });
      }
      cells = raw.map((c) => {
        let level = 0;
        if (c.total > 0 && maxTok > 0) {
          const r = c.total / maxTok;
          level = r >= 0.7 ? 4 : r >= 0.4 ? 3 : r >= 0.15 ? 2 : 1;
        }
        return { ...c, level };
      });
    }

    const levelPalette = [
      'rgba(148,163,184,0.14)',
      'rgba(56,189,248,0.26)',
      'rgba(56,189,248,0.48)',
      'rgba(56,189,248,0.74)',
      '#38bdf8'
    ];
    const gridCellsHtml = cells
      .map((c, idx) => {
        const bg = levelPalette[Math.min(4, Math.max(0, Number(c.level) || 0))];
        const isToday = idx === cells.length - 1;
        const costPart = c.costUsd > 0 ? ` · $${Number(c.costUsd).toFixed(2)}` : '';
        const splitPart =
          c.cliTotal > 0
            ? ` (Desktop ${formatCompactTokens(c.desktopTotal)} / CLI ${formatCompactTokens(
                c.cliTotal
              )})`
            : '';
        const tip = tmEsc(
          tmT(
            `${c.date} · 总计 ${formatCompactTokens(c.total)}${splitPart}${costPart}`,
            `${c.date} · Total ${formatCompactTokens(c.total)}${splitPart}${costPart}`
          )
        );
        const ring = isToday ? 'box-shadow:0 0 0 1px #f8fafc;' : '';
        return `<div title="${tip}" style="width:100%;height:8px;border-radius:2px;background:${bg};${ring}"></div>`;
      })
      .join('');

    const allTok = bData?.totals?.totalTokens ?? cells.reduce((s, c) => s + (c.total || 0), 0);
    const allUsd = Number(bData?.pricing?.totalCostUsd) || 0;
    const convoCnt = Number(bData?.totals?.conversationCount) || 0;
    const summaryRight = `<div style="display:inline-flex;align-items:center;gap:8px;font-size:11px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;">${crossEndHtml}<span>${tmT(
      '累计',
      'All-Time'
    )} <strong style="color:var(--foreground);">${formatCompactTokens(allTok)}</strong>${
      allUsd > 0 ? ` · <strong style="color:#34d399;">$${allUsd.toFixed(2)}</strong>` : ''
    }${convoCnt > 0 ? ` · ${convoCnt} ${tmT('会话', 'convos')}` : ''}</span></div>`;

    const legendHtml = `<div style="display:flex;align-items:center;justify-content:space-between;font-size:10px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;"><span>${tmEsc(
      cells[0]?.date || ''
    )} — ${tmEsc(cells[cells.length - 1]?.date || '')}</span><span style="display:inline-flex;align-items:center;gap:3px;"><span>${tmT(
      '少',
      'Less'
    )}</span>${levelPalette
      .map(
        (col) =>
          `<span style="width:7px;height:7px;border-radius:1.5px;background:${col};display:inline-block;"></span>`
      )
      .join('')}<span>${tmT('多', 'More')}</span></span></div>`;

    return `<div style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:rgba(148,163,184,0.04);display:flex;flex-direction:column;gap:8px;"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">${tabsHtml}${summaryRight}</div><div data-agyplus-role="tm-heatmap-grid" style="display:grid;grid-template-columns:repeat(52,minmax(0,1fr));grid-template-rows:repeat(7,8px);grid-auto-flow:column;gap:2px;">${gridCellsHtml}</div>${legendHtml}</div>`;
  }

  let sumIn = 0;
  let sumOut = 0;
  let maxDay = 1;
  let rows = [];

  if (bData && Array.isArray(bData.recent14Days) && bData.recent14Days.length === 14) {
    rows = bData.recent14Days.map((d) => {
      const inTok = Math.max(0, Math.round(Number(d.inTok) || 0));
      const outTok = Math.max(0, Math.round(Number(d.outTok) || 0));
      const total = Math.max(0, Math.round(Number(d.total) || inTok + outTok));
      const steps = Math.max(0, Math.round(Number(d.steps) || 0));
      const costUsd = Number(d.costUsd) || 0;
      const cliTotal = Math.max(0, Math.round(Number(d.cliTotal) || 0));
      sumIn += inTok;
      sumOut += outTok;
      if (total > maxDay) maxDay = total;
      return {
        key: d.date,
        shortLabel: String(d.date || '').slice(5),
        inTok,
        outTok,
        total,
        turns: steps,
        costUsd,
        cliTotal,
        isSteps: true
      };
    });
  } else {
    const keys = getRecent14DayKeys();
    rows = keys.map((k) => {
      const rec = localLedger.days[k] || {};
      const inTok = Math.max(0, Math.round(Number(rec.inTok) || 0));
      const outTok = Math.max(0, Math.round(Number(rec.outTok) || 0));
      const total = inTok + outTok;
      const turns = Math.max(0, Math.round(Number(rec.turns) || 0));
      sumIn += inTok;
      sumOut += outTok;
      if (total > maxDay) maxDay = total;
      return {
        key: k,
        shortLabel: k.slice(5),
        inTok,
        outTok,
        total,
        turns,
        costUsd: 0,
        cliTotal: 0,
        isSteps: false
      };
    });
  }

  const sumAll = sumIn + sumOut;
  const barsHtml = rows
    .map((r, idx) => {
      const totalH = r.total > 0 ? Math.max(6, Math.round((r.total / maxDay) * 50)) : 2;
      const outRatio = r.total > 0 ? Math.min(1, Math.max(0, r.outTok / r.total)) : 0;
      const outH = r.total > 0 ? Math.max(r.outTok > 0 ? 2 : 0, Math.round(totalH * outRatio)) : 0;
      const inH = Math.max(0, totalH - outH);
      const isToday = idx === rows.length - 1;
      const showTick = idx === 0 || idx === 6 || isToday;
      const countUnit = r.isSteps ? tmT('步', 'steps') : tmT('轮', 'turns');
      const extraTip =
        (r.cliTotal > 0 ? ` · CLI ${formatCompactTokens(r.cliTotal)}` : '') +
        (r.costUsd > 0 ? ` · $${r.costUsd.toFixed(2)}` : '');
      const tip = tmEsc(
        tmT(
          `${r.key} · 总计 ${formatCompactTokens(r.total)} (输入 ${formatCompactTokens(
            r.inTok
          )} / 输出 ${formatCompactTokens(r.outTok)} · ${r.turns} ${countUnit})${extraTip}`,
          `${r.key} · Total ${formatCompactTokens(r.total)} (In ${formatCompactTokens(
            r.inTok
          )} / Out ${formatCompactTokens(r.outTok)} · ${r.turns} ${countUnit})${extraTip}`
        )
      );
      const barInner =
        r.total > 0
          ? `<div style="width:100%;height:${outH}px;background:#a78bfa;border-radius:3px 3px 0 0;"></div><div style="width:100%;height:${inH}px;background:#38bdf8;border-radius:${
              outH > 0 ? '0 0 3px 3px' : '3px'
            };"></div>`
          : `<div style="width:100%;height:2px;background:rgba(148,163,184,0.22);border-radius:2px;"></div>`;
      return `<div title="${tip}" style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;"><div style="width:100%;height:52px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;padding:0 2px;">${barInner}</div><span style="font-size:9.5px;line-height:1;color:${
        isToday ? '#38bdf8' : 'var(--muted-foreground)'
      };font-weight:${isToday ? '600' : '400'};font-variant-numeric:tabular-nums;white-space:nowrap;">${
        showTick ? tmEsc(r.shortLabel) : '·'
      }</span></div>`;
    })
    .join('');

  return `<div style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:rgba(148,163,184,0.04);display:flex;flex-direction:column;gap:8px;"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">${tabsHtml}<div style="display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:11px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;">${crossEndHtml}<span>${tmT(
    '14天合计',
    '14d Total'
  )} <strong style="color:var(--foreground);">${formatCompactTokens(
    sumAll
  )}</strong></span><span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:7px;height:7px;border-radius:2px;background:#38bdf8;"></span>${tmT(
    '输入',
    'In'
  )} ${formatCompactTokens(
    sumIn
  )}</span><span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:7px;height:7px;border-radius:2px;background:#a78bfa;"></span>${tmT(
    '输出',
    'Out'
  )} ${formatCompactTokens(sumOut)}</span></div></div><div style="display:grid;grid-template-columns:repeat(14,minmax(0,1fr));gap:4px;align-items:end;">${barsHtml}</div></div>`;
}

ctx.syncTelemetryMonitorModal = function syncTelemetryMonitorModal(force = false) {
  const modal = document.querySelector(`[data-agyplus-ext="${TELEMETRY_MODAL_ATTR}"]`);
  if (!modal) return;
  const overviewEl = modal.querySelector('[data-agyplus-role="tm-live-overview"]');
  const trendEl = modal.querySelector('[data-agyplus-role="tm-daily-trend"]');
  const turnsEl = modal.querySelector('[data-agyplus-role="tm-turns-list"]');
  const countEl = modal.querySelector('[data-agyplus-role="tm-turns-count"]');
  if (!overviewEl || !turnsEl) return;

  const data = ctx.extractConversationTelemetry() || cachedTelemetry;
  const attSig = data?.attachmentSummary
    ? `${data.attachmentSummary.count}:${data.attachmentSummary.estimatedTokens}`
    : '0';
  const sig = data
    ? `${data.conversationId}:${data.totalSteps}:${data.turnCount}:${data.turns?.length || 0}:${data.tokPerSec}:${data.ttftSec || 0}:${data.lastTurnDurationSec}:${data.sessionActiveDurationSec}:${data.contextTokens}:${data.responseModel || ''}:${attSig}:${ctx.state.language}`
    : `empty:${ctx.state.language}`;
  const trendSig = `${sig}:${activeUsageChartTab}:${bridgeLedgerCache.fetchedAt}`;

  if (force || overviewEl.getAttribute('data-agyplus-sig') !== sig) {
    overviewEl.setAttribute('data-agyplus-sig', sig);
    overviewEl.innerHTML = buildTelemetryOverviewHtml(data);
  }
  if (trendEl && (force || trendEl.getAttribute('data-agyplus-sig') !== trendSig)) {
    trendEl.setAttribute('data-agyplus-sig', trendSig);
    trendEl.innerHTML = build14DayUsageTrendHtml();
  }

  const turnsSig = data
    ? `${data.conversationId}:${data.turns?.length || 0}:${data.lastTurn?.outputTokens || 0}:${data.lastTurn?.turnDurationSec || 0}:${ctx.state.language}`
    : 'empty';
  if (force || turnsEl.getAttribute('data-agyplus-sig') !== turnsSig) {
    const prevScroll = turnsEl.scrollTop;
    turnsEl.setAttribute('data-agyplus-sig', turnsSig);
    populateTelemetryTurnsList(turnsEl, data);
    if (prevScroll > 0) turnsEl.scrollTop = prevScroll;
  }

  if (countEl) {
    const len = data?.turns?.length || 0;
    countEl.textContent = tmT(
      `共 ${len} 轮来回 · 点击任意轮次可跳转至对应对话位置`,
      `${len} round-trip turns · Click any turn to jump to step`
    );
  }
};

ctx.openTelemetryMonitorModal = function openTelemetryMonitorModal(opts = {}) {
  const existing = document.querySelector(`[data-agyplus-ext="${TELEMETRY_MODAL_ATTR}"]`);
  const hasHighlightOpt = Boolean(
    opts &&
      (opts.highlightTurnIndex ||
        opts.highlightEndSec ||
        opts.highlightStartSec ||
        opts.highlightOutTok)
  );
  if (existing) {
    syncBridgeUsageLedger(cachedTelemetry, false).catch(() => {});
    ctx.syncTelemetryMonitorModal(true);
    if (hasHighlightOpt) {
      highlightTurnRowInModal(existing, opts);
    }
    return;
  }

  const overlay = document.createElement('div');
  overlay.setAttribute('data-agyplus-ext', TELEMETRY_MODAL_ATTR);
  overlay.setAttribute('translate', 'no');
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:5160;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.3);-webkit-app-region:no-drag;font-size:14px;';

  const dialog = document.createElement('div');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('data-browser-occluder', 'true');
  dialog.className =
    'bg-background text-foreground rounded-2xl border border-border shadow-2xl select-none flex flex-col overflow-hidden';
  dialog.style.cssText =
    'width:min(696px,calc(100vw - 24px));height:min(680px,calc(100vh - 28px));box-shadow:0 24px 64px -12px rgba(0,0,0,0.65),0 0 0 1px rgba(148,163,184,0.14);position:relative;';

  const applyPos = () => {
    const pos = window.__AGYPLUS_TM_MODAL_POS__ || { dx: 0, dy: 0 };
    dialog.style.transform = `translate3d(${Math.round(pos.dx || 0)}px, ${Math.round(
      pos.dy || 0
    )}px, 0)`;
  };
  applyPos();

  const header = document.createElement('div');
  header.setAttribute('data-agyplus-role', 'tm-drag-header');
  header.style.cssText =
    'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;border-bottom:1px solid var(--border);cursor:grab;flex-shrink:0;';

  const titleWrap = document.createElement('div');
  titleWrap.style.cssText = 'display:flex;align-items:center;gap:8px;min-width:0;';
  titleWrap.innerHTML = `<span style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:8px;background:rgba(56,189,248,0.14);color:#38bdf8;flex-shrink:0;"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg></span><span style="font-size:15px;font-weight:600;color:var(--foreground);line-height:1.25;">${tmT(
    '会话实时状态监测',
    'Live Session Telemetry Monitor'
  )}</span>`;

  const actionsWrap = document.createElement('div');
  actionsWrap.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-shrink:0;';

  const makeHeaderBtn = (label, titleText, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = titleText || '';
    b.className =
      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-secondary/70 text-foreground hover:bg-secondary transition-colors cursor-pointer border border-border outline-none';
    b.style.fontSize = '11.5px';
    b.textContent = label;
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick(b);
    });
    return b;
  };

  actionsWrap.appendChild(
    makeHeaderBtn(
      tmT('↻ 刷新', '↻ Refresh'),
      tmT('重新拉取全量对话轨迹并刷新遥测数据', 'Refresh full trajectory telemetry'),
      async (btn) => {
        const orig = btn.textContent;
        btn.textContent = tmT('刷新中…', 'Refreshing…');
        await ctx.fetchFullConversationTurns(true);
        await syncBridgeUsageLedger(ctx.extractConversationTelemetry() || cachedTelemetry, true);
        ctx.syncTelemetryMonitorModal(true);
        btn.textContent = orig;
      }
    )
  );

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.title = tmT('关闭 (Esc)', 'Close (Esc)');
  closeBtn.className =
    'inline-flex items-center justify-center w-7 h-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer border-none bg-transparent outline-none';
  closeBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
  closeBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    ctx.closeTelemetryMonitorModal();
  });
  actionsWrap.appendChild(closeBtn);

  header.appendChild(titleWrap);
  header.appendChild(actionsWrap);

  // Dragging via header bar
  let dragState = null;
  header.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    e.preventDefault();
    const pos = window.__AGYPLUS_TM_MODAL_POS__ || { dx: 0, dy: 0 };
    dragState = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origDx: Number(pos.dx) || 0,
      origDy: Number(pos.dy) || 0
    };
    header.style.cursor = 'grabbing';
    try {
      header.setPointerCapture(e.pointerId);
    } catch {}
  });
  header.addEventListener('pointermove', (e) => {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    window.__AGYPLUS_TM_MODAL_POS__ = {
      dx: dragState.origDx + (e.clientX - dragState.startX),
      dy: dragState.origDy + (e.clientY - dragState.startY)
    };
    applyPos();
  });
  const endHeaderDrag = (e) => {
    if (!dragState || (e && e.pointerId !== undefined && e.pointerId !== dragState.pointerId)) return;
    header.style.cursor = 'grab';
    try {
      header.releasePointerCapture(dragState.pointerId);
    } catch {}
    dragState = null;
  };
  header.addEventListener('pointerup', endHeaderDrag);
  header.addEventListener('pointercancel', endHeaderDrag);
  header.addEventListener('dblclick', (e) => {
    if (e.target.closest('button')) return;
    window.__AGYPLUS_TM_MODAL_POS__ = { dx: 0, dy: 0 };
    applyPos();
  });

  const body = document.createElement('div');
  body.style.cssText =
    'flex:1;min-height:0;display:flex;flex-direction:column;gap:12px;padding:14px 16px 16px;overflow-y:auto;';

  const overviewSec = document.createElement('div');
  overviewSec.style.cssText = 'display:flex;flex-direction:column;gap:6px;flex-shrink:0;';
  const overviewTitle = document.createElement('div');
  overviewTitle.style.cssText = 'font-size:12.5px;font-weight:600;color:var(--foreground);';
  overviewTitle.textContent = tmT('当前会话实时遥测总览', 'Live Session Telemetry Overview');
  const overviewSlot = document.createElement('div');
  overviewSlot.setAttribute('data-agyplus-role', 'tm-live-overview');
  overviewSec.appendChild(overviewTitle);
  overviewSec.appendChild(overviewSlot);

  const trendSlot = document.createElement('div');
  trendSlot.setAttribute('data-agyplus-role', 'tm-daily-trend');
  trendSlot.style.cssText = 'flex-shrink:0;';
  trendSlot.addEventListener('click', (e) => {
    const tabBtn = e.target && e.target.closest ? e.target.closest('[data-agyplus-tm-tab]') : null;
    if (!tabBtn) return;
    e.preventDefault();
    e.stopPropagation();
    const nextTab = tabBtn.getAttribute('data-agyplus-tm-tab') === '52w' ? '52w' : '14d';
    if (activeUsageChartTab !== nextTab) {
      activeUsageChartTab = nextTab;
      ctx.syncTelemetryMonitorModal(true);
    }
  });

  const turnsSec = document.createElement('div');
  turnsSec.style.cssText = 'flex:1;min-height:150px;display:flex;flex-direction:column;gap:6px;';
  const turnsHeader = document.createElement('div');
  turnsHeader.style.cssText =
    'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0;';
  turnsHeader.innerHTML = `<span style="font-size:12.5px;font-weight:600;color:var(--foreground);">${tmT(
    '每次来回对话 Token 消耗与耗时明细',
    'Per-Turn Token & Duration Breakdown'
  )}</span><span data-agyplus-role="tm-turns-count" style="font-size:11.5px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;"></span>`;

  const turnsList = document.createElement('div');
  turnsList.setAttribute('data-agyplus-role', 'tm-turns-list');
  turnsList.className = 'rounded-xl border border-border overflow-y-auto divide-y divide-border';
  turnsList.style.cssText = 'flex:1;min-height:120px;background:rgba(148,163,184,0.03);';

  turnsSec.appendChild(turnsHeader);
  turnsSec.appendChild(turnsList);

  body.appendChild(overviewSec);
  body.appendChild(trendSlot);
  body.appendChild(turnsSec);

  dialog.appendChild(header);
  dialog.appendChild(body);
  overlay.appendChild(dialog);

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) ctx.closeTelemetryMonitorModal();
  });

  window.__AGYPLUS_TM_ESC_HANDLER__ = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      ctx.closeTelemetryMonitorModal();
    }
  };
  window.addEventListener('keydown', window.__AGYPLUS_TM_ESC_HANDLER__, true);

  document.body.appendChild(overlay);
  ctx.syncTelemetryMonitorModal(true);
  if (hasHighlightOpt) {
    highlightTurnRowInModal(overlay, opts);
  }

  syncBridgeUsageLedger(ctx.extractConversationTelemetry() || cachedTelemetry, true).catch(() => {});

  ctx.fetchFullConversationTurns(false).then(() => {
    ctx.syncTelemetryMonitorModal(true);
    if (hasHighlightOpt) {
      highlightTurnRowInModal(overlay, opts);
    }
  });
};

ctx.toggleTelemetryMonitorModal = function toggleTelemetryMonitorModal(opts = {}) {
  if (document.querySelector(`[data-agyplus-ext="${TELEMETRY_MODAL_ATTR}"]`)) {
    ctx.closeTelemetryMonitorModal();
  } else {
    ctx.openTelemetryMonitorModal(opts);
  }
};

ctx.closeTelemetryPopover = function closeTelemetryPopover() {
  document
    .querySelectorAll(`[data-agyplus-ext="${TELEMETRY_POPOVER_ATTR}"]`)
    .forEach((el) => el.remove());
};

ctx.openTelemetryPopover = function openTelemetryPopover(anchorEl) {
  ctx.closeTelemetryPopover();
  const data = ctx.extractConversationTelemetry() || cachedTelemetry;
  if (!data) return;

  const overlay = document.createElement('div');
  overlay.setAttribute('data-agyplus-ext', TELEMETRY_POPOVER_ATTR);
  overlay.setAttribute('translate', 'no');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:5125;-webkit-app-region:no-drag;';

  const card = document.createElement('div');
  card.setAttribute('data-browser-occluder', 'true');
  card.className = 'bg-background text-foreground rounded-xl border border-border shadow-2xl select-none';
  card.style.cssText =
    'position:fixed;width:328px;padding:12px 14px;display:flex;flex-direction:column;gap:9px;font-size:12px;z-index:5126;box-shadow:0 20px 48px -10px rgba(0,0,0,0.58),0 0 0 1px rgba(148,163,184,0.12);';

  const hasModelBar = Boolean(data.modelName || data.responseModel);
  const rect = anchorEl
    ? anchorEl.getBoundingClientRect()
    : { left: 120, top: window.innerHeight - 80, bottom: window.innerHeight - 50 };
  const cardW = 328;
  const cardH = hasModelBar ? 290 : 260;
  let left = Math.round(rect.left);
  if (left + cardW > window.innerWidth - 12) left = window.innerWidth - cardW - 12;
  if (left < 12) left = 12;
  let top = Math.round(rect.top - cardH - 8);
  if (top < 12) top = Math.min(window.innerHeight - cardH - 12, Math.round(rect.bottom + 8));
  card.style.left = `${left}px`;
  card.style.top = `${top}px`;

  const windowCap = data.maxContextTokens || DEFAULT_CONTEXT_WINDOW_CAP;
  const color = getContextPressureColor(data.contextTokens, windowCap);
  const barPct = Math.min(100, Math.max(2, Math.round((data.contextTokens / windowCap) * 100)));

  const header = document.createElement('div');
  header.style.cssText =
    'display:flex;align-items:center;justify-content:space-between;padding-bottom:6px;border-bottom:1px solid var(--border);';
  header.innerHTML = `<span style="font-weight:600;font-size:12.5px;">${tmT(
    '上下文与 Token 遥测',
    'Context & Token Telemetry'
  )}</span><span style="font-variant-numeric:tabular-nums;font-size:10.5px;padding:1px 6px;border-radius:9999px;background:rgba(56,189,248,0.14);color:#38bdf8;font-weight:600;">${tmT(
    '缓存命中',
    'Cache'
  )} ${data.cacheHitPct}%</span>`;
  card.appendChild(header);

  if (hasModelBar) {
    const modelRow = document.createElement('div');
    modelRow.setAttribute('data-agyplus-role', 'popover-model-row');
    modelRow.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 8px;border-radius:7px;background:rgba(148,163,184,0.06);font-size:11px;';
    const uiLabel = tmEsc(data.modelName || data.responseModel || '');
    const distinctServed =
      Boolean(data.responseModel) &&
      String(data.responseModel).toLowerCase() !== String(data.modelName || '').toLowerCase();
    const respChip =
      distinctServed || !data.modelName
        ? `<code data-agyplus-role="popover-response-model" title="${tmEsc(
            tmT(`底层响应模型 ID: ${data.responseModel}`, `Served responseModel ID: ${data.responseModel}`)
          )}" style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10px;padding:1px 5px;border-radius:4px;background:rgba(56,189,248,0.12);color:#7dd3fc;border:1px solid rgba(56,189,248,0.24);max-width:165px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${tmEsc(
            data.responseModel
          )}</code>`
        : '';
    modelRow.innerHTML = `<span style="color:var(--foreground);font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${uiLabel}</span>${respChip}`;
    card.appendChild(modelRow);
  }

  // Context Window Section + One-click /compact button
  const ctxBox = document.createElement('div');
  ctxBox.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
  const ctxTop = document.createElement('div');
  ctxTop.style.cssText = 'display:flex;align-items:baseline;justify-content:space-between;';
  const rawPct = Math.min(100, Math.round((data.contextTokens / windowCap) * 1000) / 10);
  const capLabel = formatCompactTokens(windowCap);
  ctxTop.innerHTML = `<div style="display:flex;align-items:center;gap:6px;">${buildContextRingSvg(
    data.contextTokens,
    color,
    18,
    2.4,
    windowCap
  )}<span style="font-variant-numeric:tabular-nums;font-size:15px;font-weight:700;color:${color};">${data.contextTokens.toLocaleString()}</span><span style="font-size:11px;color:var(--muted-foreground);">/ ${capLabel} (${rawPct}%)</span></div>`;

  const compactBtn = document.createElement('button');
  compactBtn.type = 'button';
  compactBtn.className =
    'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-secondary/80 text-foreground hover:bg-secondary transition-colors cursor-pointer border border-border outline-none';
  compactBtn.style.fontSize = '11px';
  compactBtn.textContent = tmT('🧹 填入 /compact', '🧹 Insert /compact');
  compactBtn.title = tmT('插入 /compact 压缩上下文', 'Insert /compact');
  compactBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    ctx.closeTelemetryPopover();
    if (typeof ctx.insertPromptIntoActiveComposer === 'function') {
      ctx.insertPromptIntoActiveComposer('', { slashCommand: 'compact' });
    }
  });
  ctxTop.appendChild(compactBtn);
  ctxBox.appendChild(ctxTop);

  const barTrack = document.createElement('div');
  barTrack.style.cssText =
    'width:100%;height:6px;border-radius:9999px;background:rgba(148,163,184,0.18);overflow:hidden;';
  barTrack.innerHTML = `<div style="width:${barPct}%;height:100%;border-radius:9999px;background:${color};transition:width 240ms ease;"></div>`;
  ctxBox.appendChild(barTrack);
  card.appendChild(ctxBox);

  // 2x2 Latest Turn Breakdown Grid
  const grid = document.createElement('div');
  grid.style.cssText =
    'display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:6px 0;border-top:1px solid var(--border);border-bottom:1px solid var(--border);';

  const makeCell = (label, value) =>
    `<div style="padding:5px 7px;border-radius:8px;background:rgba(148,163,184,0.06);display:flex;flex-direction:column;gap:2px;"><span style="font-size:10.5px;color:var(--muted-foreground);">${label}</span><span style="font-variant-numeric:tabular-nums;font-size:12px;font-weight:600;color:var(--foreground);">${value}</span></div>`;

  const popTurn = data.lastTurn;
  const popInTok = popTurn
    ? Number(popTurn.totalInputTokens || (popTurn.freshInputTokens || 0) + (popTurn.cacheReadTokens || 0))
    : Number(data.inputTokens || 0) + Number(data.cacheReadTokens || 0);
  const popOutTok = popTurn ? Number(popTurn.outputTokens || 0) : Number(data.lastOutputTokens || 0);
  const popDurSec = popTurn ? Number(popTurn.turnDurationSec || 0) : Number(data.durationSec || 0);
  const popSessionTotal =
    Number(data.sessionTotalTokens || 0) ||
    Number(data.sessionTotalInputTokens || 0) + Number(data.sessionOutputTokens || 0);

  grid.innerHTML = [
    makeCell(
      tmT('本轮总消耗 (入+出)', 'Turn Total (In+Out)'),
      formatCompactTokens(popInTok + popOutTok)
    ),
    makeCell(
      tmT('本轮输入 / 输出', 'Turn In / Out'),
      `${formatCompactTokens(popInTok)} / ${formatCompactTokens(popOutTok)}`
    ),
    makeCell(
      tmT('生成速率', 'Decode Speed'),
      data.tokPerSec > 0
        ? `${data.tokPerSec} tok/s${
            Number(data.ttftSec) > 0 ? ` · TTFT ${Number(data.ttftSec).toFixed(2)}s` : ''
          }`
        : Number(data.ttftSec) > 0
        ? `TTFT ${Number(data.ttftSec).toFixed(2)}s`
        : '--'
    ),
    makeCell(
      tmT('本轮运行耗时', 'Turn Duration'),
      popDurSec > 0 ? formatDurationHuman(popDurSec, false) : '--'
    )
  ].join('');
  card.appendChild(grid);

  // Session Cumulative Footer
  const footer = document.createElement('div');
  footer.style.cssText =
    'display:flex;align-items:center;justify-content:space-between;font-size:11px;color:var(--muted-foreground);';
  footer.innerHTML = `<span>${tmT('轮次', 'Turns')}: <strong style="color:var(--foreground);">${
    data.turnCount
  }</strong> · ${tmT('总步数', 'Steps')}: <strong style="color:var(--foreground);">${
    data.totalSteps
  }</strong></span><span>${tmT('累计总消耗', 'Session Total')}: <strong style="color:var(--foreground);font-variant-numeric:tabular-nums;">${formatCompactTokens(
    popSessionTotal
  )}</strong></span>`;
  card.appendChild(footer);

  overlay.appendChild(card);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) ctx.closeTelemetryPopover();
  });
  document.body.appendChild(overlay);
};

ctx.syncComposerTelemetryPill = function syncComposerTelemetryPill() {
  if (ctx.state.nativePreviewMode || ctx.state.telemetryPillEnabled === false) {
    document
      .querySelectorAll(`[data-agyplus-ext="${TELEMETRY_PILL_ATTR}"]`)
      .forEach((el) => el.remove());
    ctx.closeTelemetryPopover();
    return;
  }

  const data = ctx.extractConversationTelemetry();
  if (!data || (data.contextTokens === 0 && data.turnCount === 0)) {
    document
      .querySelectorAll(`[data-agyplus-ext="${TELEMETRY_PILL_ATTR}"]`)
      .forEach((el) => el.remove());
    return;
  }

  const cards = document.querySelectorAll('.surface-composer-card');
  for (const card of cards) {
    const footer = card.querySelector('.agy-composer-footer');
    if (!footer || !footer.firstElementChild) continue;
    // Coexist with 2.32.1 native right-side context-usage-indicator: telemetryPill mounts on leftGroup
    // and stays controlled solely by AGY+ telemetryPillEnabled.
    const leftGroup = footer.firstElementChild;

    let pill = leftGroup.querySelector(`[data-agyplus-ext="${TELEMETRY_PILL_ATTR}"]`);
    if (pill && pill.getAttribute('data-agyplus-ver') !== 'v3') {
      pill.remove();
      pill = null;
    }
    if (!pill) {
      pill = document.createElement('button');
      pill.type = 'button';
      pill.setAttribute('data-agyplus-ext', TELEMETRY_PILL_ATTR);
      pill.setAttribute('data-agyplus-ver', 'v3');
      pill.setAttribute('translate', 'no');
      pill.className =
        'flex items-center h-7 gap-0.5 rounded-full px-1.5 text-xs text-secondary-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer border-none bg-transparent outline-none select-none shrink-0 tabular-nums';

      pill.addEventListener('mousedown', (e) => e.preventDefault());
      pill.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (document.querySelector(`[data-agyplus-ext="${TELEMETRY_POPOVER_ATTR}"]`)) {
          ctx.closeTelemetryPopover();
        } else {
          ctx.openTelemetryPopover(pill);
        }
      });
      leftGroup.appendChild(pill);
    }

    const windowCap = data.maxContextTokens || DEFAULT_CONTEXT_WINDOW_CAP;
    const color = getContextPressureColor(data.contextTokens, windowCap);
    const ctxStr = data.contextTokens > 0 ? formatCompactTokens(data.contextTokens) : '0';
    const turnLabel = tmT(`${data.turnCount}轮`, `${data.turnCount}T`);
    const nextSig = `${ctxStr}:${windowCap}:${turnLabel}:${color}:${ctx.state.language}`;

    if (pill.getAttribute('data-agyplus-sig') !== nextSig) {
      pill.setAttribute('data-agyplus-sig', nextSig);
      pill.innerHTML = `${buildContextRingSvg(
        data.contextTokens,
        color,
        13,
        2.1,
        windowCap
      )}<span data-agyplus-part="ctx-val" style="color:${color};margin-left:2px;">${ctxStr}</span><span data-agyplus-part="turn-sep" class="opacity-45">·</span><span data-agyplus-part="turn-val" class="opacity-80">${turnLabel}</span>`;
    }

    const rawPct = Math.min(100, Math.round((data.contextTokens / windowCap) * 1000) / 10);
    const nextTitle = tmT(
      `上下文 ${ctxStr}/${formatCompactTokens(windowCap)} (${rawPct}%) · 点击看详情`,
      `Context ${ctxStr}/${formatCompactTokens(windowCap)} (${rawPct}%) · Click for details`
    );
    if (pill.title !== nextTitle) {
      pill.title = nextTitle;
    }
  }
};

// === Inline Per-Turn Token & Duration Badge on [data-testid="cascade-system-message-toolbar"] ===
const TURN_CLOCK_ICON_SVG =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="opacity:0.68;flex-shrink:0;" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const TURN_TOKEN_ICON_SVG =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="opacity:0.68;flex-shrink:0;" aria-hidden="true"><path d="M12 2 2 7l10 5 10-5-10-5Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg>';
const TURN_SPEED_ICON_SVG =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="opacity:0.68;flex-shrink:0;" aria-hidden="true"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>';

function buildTurnTelemetryInnerHtml({
  isRunning,
  durSec,
  stepCount,
  totalTok,
  inTok,
  outTok,
  isEst,
  tokPerSec
}) {
  const dividerHtml =
    '<span style="width:1px;height:10px;background:currentColor;opacity:0.18;flex-shrink:0;"></span>';
  const statusDotOrClock = isRunning
    ? '<span style="width:6px;height:6px;border-radius:9999px;background:#34d399;box-shadow:0 0 6px rgba(52,211,153,0.85);flex-shrink:0;"></span>'
    : TURN_CLOCK_ICON_SVG;
  const durLabel = formatDurationHuman(Math.max(isRunning ? 0.1 : 0, durSec), false);
  const stepHint =
    isRunning && stepCount > 0
      ? `<span style="opacity:0.64;font-size:11px;">· ${tmT(`${stepCount}步`, `${stepCount}st`)}</span>`
      : '';
  const durPart = `<span style="display:inline-flex;align-items:center;gap:4px;">${statusDotOrClock}<span style="opacity:0.72;">${tmT(
    isRunning ? '运行中' : '耗时',
    isRunning ? 'Running' : 'Time'
  )}</span><span style="font-weight:500;color:var(--foreground);opacity:0.9;">${durLabel}</span>${stepHint}</span>`;

  const pfx = isEst ? '~' : '';
  let tokPart = '';
  if (totalTok > 0) {
    const totalLabel = `${pfx}${formatCompactTokens(totalTok)}`;
    const inLabel = `${pfx}${formatCompactTokens(inTok)}`;
    const outLabel = `${pfx}${formatCompactTokens(outTok)}`;
    tokPart = `${dividerHtml}<span style="display:inline-flex;align-items:center;gap:4px;">${TURN_TOKEN_ICON_SVG}<span style="opacity:0.72;">${tmT(
      '总消耗',
      'Total'
    )}</span><span style="font-weight:500;color:var(--foreground);opacity:0.9;">${totalLabel}</span><span style="opacity:0.66;font-size:11px;">(${tmT(
      '输入',
      'In'
    )} ${inLabel} · ${tmT('输出', 'Out')} ${outLabel})</span></span>`;
  } else if (isRunning) {
    tokPart = `${dividerHtml}<span style="display:inline-flex;align-items:center;gap:4px;">${TURN_TOKEN_ICON_SVG}<span style="opacity:0.68;font-size:11px;">${tmT(
      '请求首包…',
      'Prefilling…'
    )}</span></span>`;
  }

  let spdPart = '';
  if (tokPerSec > 0) {
    spdPart = `${dividerHtml}<span style="display:inline-flex;align-items:center;gap:3.5px;">${TURN_SPEED_ICON_SVG}<span style="font-weight:500;color:var(--foreground);opacity:0.9;">${tokPerSec}</span><span style="opacity:0.68;font-size:11px;">tok/s</span></span>`;
  } else if (isRunning) {
    spdPart = `${dividerHtml}<span style="display:inline-flex;align-items:center;gap:3.5px;">${TURN_SPEED_ICON_SVG}<span style="opacity:0.65;font-size:11px;">-- tok/s</span></span>`;
  }

  return `${durPart}${tokPart}${spdPart}`;
}

function removeLiveRunningTurnBars() {
  document
    .querySelectorAll(`[data-agyplus-ext="${LIVE_TURN_BAR_ATTR}"]`)
    .forEach((el) => el.remove());
}

function syncLiveRunningTurnBar(telem) {
  if (
    ctx.state.nativePreviewMode ||
    ctx.state.turnTelemetryBadgeEnabled === false ||
    !telem ||
    !telem.isBusy
  ) {
    removeLiveRunningTurnBars();
    return;
  }

  const qr = document.querySelector('[data-testid="conversation-view"] [data-quotable-root]');
  if (!qr) {
    removeLiveRunningTurnBars();
    return;
  }
  const turnsWrap = Array.from(qr.children).find(
    (c) =>
      c.getAttribute('data-agyplus-ext') !== LIVE_TURN_BAR_ATTR &&
      c.className &&
      c.className.includes('flex-col')
  );
  const lastTurnDom = turnsWrap?.lastElementChild || null;
  if (!lastTurnDom || lastTurnDom.querySelector('[data-testid="cascade-system-message-toolbar"]')) {
    removeLiveRunningTurnBars();
    return;
  }

  let bar = qr.querySelector(`[data-agyplus-ext="${LIVE_TURN_BAR_ATTR}"]`);
  if (!bar) {
    removeLiveRunningTurnBars();
    bar = document.createElement('div');
    bar.setAttribute('data-agyplus-ext', LIVE_TURN_BAR_ATTR);
    bar.setAttribute('translate', 'no');
    bar.className = 'flex w-full flex-wrap items-center justify-between gap-x-1 gap-y-0.5 pl-2 pr-1';
    bar.style.cssText =
      'margin-top:-38px;padding-top:4px;padding-bottom:10px;position:relative;z-index:2;pointer-events:none;';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('data-agyplus-role', 'live-turn-btn');
    btn.className =
      'inline-flex flex-wrap items-center gap-2 px-2 py-0.5 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors cursor-pointer select-none tabular-nums';
    btn.style.cssText =
      'font-size:12px;line-height:18px;border:1px solid rgba(52,211,153,0.26);background:rgba(16,185,129,0.05);outline:none;pointer-events:auto;';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const tIdx = Number(btn.getAttribute('data-agyplus-turn-index')) || 0;
      ctx.openTelemetryMonitorModal({
        highlightTurnIndex: tIdx > 0 ? tIdx : undefined
      });
    });
    bar.appendChild(btn);
    qr.appendChild(bar);
  } else if (qr.lastElementChild !== bar) {
    qr.appendChild(bar);
  }

  const btn = bar.querySelector('[data-agyplus-role="live-turn-btn"]');
  if (!btn) return;

  const lt = telem.lastTurn && telem.lastTurn.isRunning ? telem.lastTurn : null;
  const turnIdx = lt ? Number(lt.turnIndex || 0) : Number(telem.turnCount || 0) || 1;
  const durSec = lt ? Number(lt.turnDurationSec || 0) : Number(telem.liveBusySec || 0);
  const llmCalls = lt ? Number(lt.llmCalls || 0) : 0;
  const stepCount = lt ? Number(lt.stepCount || 0) : 0;
  const isEst = llmCalls === 0;
  const inTok = !isEst
    ? Number(lt.totalInputTokens || (lt.freshInputTokens || 0) + (lt.cacheReadTokens || 0))
    : Number(telem.contextTokens || 0);
  const outTok = !isEst
    ? Number(lt.outputTokens || 0) + Number(telem.liveStepTokens || 0)
    : Number(telem.liveStepTokens || 0);
  const totalTok = inTok + outTok;
  const liveSpd = Number(telem.liveStreamTokPerSec || 0) || (lt ? Number(lt.tokPerSec || 0) : 0);

  btn.setAttribute('data-agyplus-turn-index', String(turnIdx));
  const sig = `${turnIdx}:${durSec}:${stepCount}:${totalTok}:${inTok}:${outTok}:${isEst}:${liveSpd}:${ctx.state.language}`;
  if (btn.getAttribute('data-agyplus-sig') !== sig) {
    btn.setAttribute('data-agyplus-sig', sig);
    btn.innerHTML = buildTurnTelemetryInnerHtml({
      isRunning: true,
      durSec,
      stepCount,
      totalTok,
      inTok,
      outTok,
      isEst,
      tokPerSec: liveSpd
    });
  }
  const tip = tmT(
    `#${turnIdx} 实时运行中 · 点击查看会话状态明细`,
    `#${turnIdx} Live running · Click for monitor details`
  );
  if (btn.title !== tip) btn.title = tip;
}

ctx.syncTurnTelemetryBadges = function syncTurnTelemetryBadges() {
  if (ctx.state.nativePreviewMode || ctx.state.turnTelemetryBadgeEnabled === false) {
    document
      .querySelectorAll(`[data-agyplus-ext="${TURN_BADGE_ATTR}"]`)
      .forEach((el) => el.remove());
    removeLiveRunningTurnBars();
    return;
  }

  const telem = ctx.extractConversationTelemetry() || cachedTelemetry;
  const fullTurns = Array.isArray(telem?.turns) ? telem.turns : [];

  const toolbars = document.querySelectorAll('[data-testid="cascade-system-message-toolbar"]');
  for (const tb of toolbars) {
    const fk = Object.keys(tb).find((k) => k.startsWith('__reactFiber$'));
    let cur = fk ? tb[fk] : null;
    let hops = 0;
    let ckcSteps = null;
    let containerSteps = null;
    while (cur && hops++ < 15) {
      const p = cur.memoizedProps;
      if (p?.steps && Array.isArray(p.steps) && !ckcSteps) {
        ckcSteps = p.steps;
      }
      if (p?.container?.steps && Array.isArray(p.container.steps) && !containerSteps) {
        containerSteps = p.container.steps;
        break;
      }
      cur = cur.return;
    }

    const rawSteps =
      Array.isArray(containerSteps) && containerSteps.length > (ckcSteps?.length || 0)
        ? containerSteps
        : ckcSteps;
    if (!rawSteps || rawSteps.length === 0) continue;

    let localFirstSec = 0;
    let localLastSec = 0;
    for (let si = 0; si < rawSteps.length; si++) {
      const s = rawSteps[si];
      const sc = s?.step?.case || '';
      const cSec = protoTsToSec(s?.metadata?.createdAt);
      const compSec = protoTsToSec(s?.metadata?.completedAt);
      const finSec = protoTsToSec(s?.metadata?.finishedGeneratingAt);
      const isLast = si === rawSteps.length - 1 || rawSteps[si + 1]?.step?.case === 'userInput';
      const nextCSec = !isLast ? protoTsToSec(rawSteps[si + 1]?.metadata?.createdAt) : 0;
      const cappedComp =
        nextCSec > 0 && compSec > nextCSec + 5 ? finSec || nextCSec : compSec;
      const stepStartSec = sc === 'userInput' ? cappedComp || finSec || cSec : cSec;
      const eSec = Math.max(cappedComp, finSec, cSec);
      if (stepStartSec > 0 && (!localFirstSec || stepStartSec < localFirstSec)) {
        localFirstSec = stepStartSec;
      }
      if (eSec > localLastSec) localLastSec = eSec;
    }

    // Match against full trajectory turns so sliced/multi-section turns get 100% accurate duration & tokens
    let matchedTurn = null;
    if (fullTurns.length > 0 && localLastSec > 0) {
      let bestEndDiff = 8;
      for (const t of fullTurns) {
        const diff = Math.abs((t.endSec || 0) - localLastSec);
        if (t.endSec > 0 && diff <= bestEndDiff) {
          bestEndDiff = diff;
          matchedTurn = t;
        }
      }
      if (!matchedTurn) {
        for (const t of fullTurns) {
          if (localLastSec >= (t.startSec || 0) - 2 && localLastSec <= (t.endSec || 0) + 10) {
            matchedTurn = t;
            break;
          }
        }
      }
    }

    if (!matchedTurn) {
      const parsedLocal = parseStepsIntoTurns(rawSteps, 0, Boolean(telem?.isBusy));
      if (parsedLocal.length > 0) {
        matchedTurn = parsedLocal[parsedLocal.length - 1];
      }
    }

    if (!matchedTurn) continue;
    const outTok = Number(matchedTurn.outputTokens || 0);
    const freshInTok = Number(matchedTurn.freshInputTokens || 0);
    const cacheReadTok = Number(matchedTurn.cacheReadTokens || 0);
    const inTok = Number(matchedTurn.totalInputTokens || freshInTok + cacheReadTok);
    const totalTok = inTok + outTok;
    if (totalTok === 0) continue;

    const firstSec = Number(matchedTurn.startSec || localFirstSec || 0);
    const lastSec = Number(matchedTurn.endSec || localLastSec || 0);
    const turnDurSec = Number(matchedTurn.turnDurationSec || 0);
    const avgTokPerSec = Number(matchedTurn.tokPerSec || 0);
    const thinkTok = Number(matchedTurn.thinkingTokens || 0);
    const stepCount = Number(matchedTurn.stepCount || 0);
    const turnIdx = Number(matchedTurn.turnIndex || 0);
    const isLastToolbar = tb === toolbars[toolbars.length - 1];
    const isRunning = Boolean(matchedTurn.isRunning && isLastToolbar);

    const outerRow = tb.firstElementChild || tb;
    if (!outerRow) continue;

    tb.querySelectorAll(`[data-agyplus-ext="${TURN_BADGE_ATTR}"]`).forEach((el) => {
      if (el.getAttribute('data-agyplus-ver') !== 'v5' || el.parentElement !== outerRow) {
        el.remove();
      }
    });

    let badge = outerRow.querySelector(`[data-agyplus-ext="${TURN_BADGE_ATTR}"]`);
    if (!badge) {
      badge = document.createElement('button');
      badge.type = 'button';
      badge.setAttribute('data-agyplus-ext', TURN_BADGE_ATTR);
      badge.setAttribute('data-agyplus-ver', 'v5');
      badge.setAttribute('translate', 'no');
      badge.className =
        'inline-flex flex-wrap items-center gap-2 px-2 py-0.5 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors cursor-pointer select-none tabular-nums';
      badge.style.cssText =
        'font-size:12px;line-height:18px;border:1px solid rgba(128,128,128,0.14);background:rgba(128,128,128,0.04);outline:none;';
      badge.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const tIdx = Number(badge.getAttribute('data-agyplus-turn-index')) || 0;
        const stSec = Number(badge.getAttribute('data-agyplus-turn-start')) || 0;
        const edSec = Number(badge.getAttribute('data-agyplus-turn-end')) || 0;
        const oTok = Number(badge.getAttribute('data-agyplus-turn-out')) || 0;
        ctx.openTelemetryMonitorModal({
          highlightTurnIndex: tIdx > 0 ? tIdx : undefined,
          highlightEndSec: edSec,
          highlightStartSec: stSec,
          highlightOutTok: oTok
        });
      });
      outerRow.insertBefore(badge, outerRow.firstChild);
    }

    badge.setAttribute('data-agyplus-turn-index', String(turnIdx));
    badge.setAttribute('data-agyplus-turn-start', String(Math.round(firstSec)));
    badge.setAttribute('data-agyplus-turn-end', String(Math.round(lastSec)));
    badge.setAttribute('data-agyplus-turn-out', String(outTok));

    const durLabel = formatDurationHuman(turnDurSec, false);
    const totalLabel = formatCompactTokens(totalTok);
    const sig = `${turnIdx}:${isRunning}:${avgTokPerSec}:${totalLabel}:${durLabel}:${ctx.state.language}`;
    if (badge.getAttribute('data-agyplus-sig') !== sig) {
      badge.setAttribute('data-agyplus-sig', sig);
      badge.innerHTML = buildTurnTelemetryInnerHtml({
        isRunning,
        durSec: turnDurSec,
        stepCount,
        totalTok,
        inTok,
        outTok,
        isEst: false,
        tokPerSec: avgTokPerSec
      });
    }

    const tipText = tmT(
      `#${turnIdx || '?'} 新增 ${formatCompactTokens(freshInTok)} · 缓存 ${formatCompactTokens(cacheReadTok)} · 思考 ${formatCompactTokens(thinkTok)}`,
      `#${turnIdx || '?'} Fresh ${formatCompactTokens(freshInTok)} · Cache ${formatCompactTokens(cacheReadTok)} · Think ${formatCompactTokens(thinkTok)}`
    );
    if (badge.title !== tipText) {
      badge.title = tipText;
    }
  }

  syncLiveRunningTurnBar(telem);
};

// === Quick Prompt Snippets Popover (⚡ Button next to ✨ Optimizer, Alt+S) ===
function loadCustomSnippets() {
  try {
    const raw = localStorage.getItem(CUSTOM_SNIPPETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCustomSnippets(list) {
  try {
    localStorage.setItem(CUSTOM_SNIPPETS_STORAGE_KEY, JSON.stringify(list.slice(0, 15)));
  } catch {}
}

let activeSnippetsPopoverTab = 'snippets';

function parseLexicalHistoryEntry(rawJson) {
  if (!rawJson || typeof rawJson !== 'string') return null;
  let parsed = null;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return null;
  }
  const paragraphs = parsed && parsed.root && Array.isArray(parsed.root.children) ? parsed.root.children : null;
  if (!paragraphs) return null;

  const chips = [];
  const paraLines = [];

  const extractChip = (node) => {
    let payload = null;
    try {
      if (node.data && typeof node.data.data === 'string') {
        payload = JSON.parse(node.data.data);
      }
    } catch {}
    const mentionText = String((node.data && node.data.mentionText) || '').trim();
    if (
      node.trigger === '/' ||
      (payload && (payload.recipe || payload.slashCommand || payload.mcpPrompt))
    ) {
      const rawCmd =
        payload?.recipe?.title ||
        payload?.recipe?.recipeId ||
        payload?.slashCommand?.info?.name ||
        payload?.mcpPrompt?.name ||
        mentionText ||
        node.value ||
        'cmd';
      chips.push({ kind: 'command', label: `/${String(rawCmd).replace(/^\/+/, '')}` });
      return;
    }
    let refName = mentionText;
    if (!refName && payload) {
      const uri =
        payload.file?.absoluteUri ||
        payload.directory?.absoluteUri ||
        payload.link?.url ||
        payload.codeContextItem?.nodeName ||
        '';
      if (uri) {
        refName = decodeURIComponent(String(uri)).split(/[\\/]/).filter(Boolean).pop() || uri;
      }
    }
    if (!refName) refName = String(node.value || 'context');
    chips.push({
      kind: 'context',
      label: refName.startsWith('@') ? refName : `@${refName}`
    });
  };

  for (const p of paragraphs) {
    if (!p || !Array.isArray(p.children)) continue;
    let line = '';
    for (const ch of p.children) {
      if (!ch || typeof ch !== 'object') continue;
      if (ch.type === 'text' && typeof ch.text === 'string') {
        line += ch.text;
      } else if (ch.type === 'linebreak') {
        line += '\n';
      } else if (ch.type === 'contextScopeItemMention' || ch.type === 'beautifulMention') {
        extractChip(ch);
      }
    }
    paraLines.push(line);
  }

  const text = paraLines.join('\n').trim();
  if (!text && chips.length === 0) return null;
  const dedupKey = `${chips.map((c) => c.label).join('|')}::${text.replace(/\s+/g, ' ')}`;
  return {
    text,
    chips,
    rawLexicalJson: rawJson,
    dedupKey
  };
}

function extractSentPromptHistory() {
  let st = null;
  try {
    const { store } = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : {};
    if (store && typeof store.getState === 'function') st = store.getState();
  } catch {}
  const mh = st && st.messageHistory;
  if (!mh) return [];
  const summaries = (st && st.trajectorySummaries && st.trajectorySummaries.summaries) || {};
  const m = location.pathname.match(/\/c\/([a-f0-9-]{16,})/i);
  const activeCid = m ? m[1] : '';

  const results = [];
  const seen = new Set();

  const pushRawList = (rawArr, sourceLabel, isCurrent) => {
    if (!Array.isArray(rawArr)) return;
    for (let i = rawArr.length - 1; i >= 0; i--) {
      if (results.length >= 50) return;
      const item = parseLexicalHistoryEntry(rawArr[i]);
      if (!item || seen.has(item.dedupKey)) continue;
      seen.add(item.dedupKey);
      results.push({
        ...item,
        sourceLabel,
        isCurrent: Boolean(isCurrent)
      });
    }
  };

  const byConvo = mh.byConversationId && typeof mh.byConversationId === 'object' ? mh.byConversationId : {};
  if (activeCid && Array.isArray(byConvo[activeCid])) {
    pushRawList(byConvo[activeCid], tmT('当前会话', 'Current Chat'), true);
  }
  if (Array.isArray(mh.entries)) {
    pushRawList(mh.entries, tmT('最近发送', 'Recent'), false);
  }

  const otherCids = Object.keys(byConvo)
    .filter((cid) => cid !== activeCid && Array.isArray(byConvo[cid]) && byConvo[cid].length > 0)
    .sort((a, b) => {
      const sa = Number(summaries[a]?.lastModifiedTime?.seconds || 0);
      const sb = Number(summaries[b]?.lastModifiedTime?.seconds || 0);
      return sb - sa;
    });

  for (const cid of otherCids) {
    if (results.length >= 50) break;
    const sum = summaries[cid];
    const cTitle =
      (sum && sum.annotations && sum.annotations.title) ||
      (sum && sum.summary) ||
      tmT('历史会话', 'Past Chat');
    pushRawList(byConvo[cid], cTitle, false);
  }

  return results;
}

function restoreSentHistoryIntoComposer(cardEl, histItem) {
  const card = cardEl || document.querySelector('.surface-composer-card');
  const ed = card ? card.querySelector('[data-lexical-editor="true"]') : null;
  const lex = ed && ed.__lexicalEditor;
  if (
    lex &&
    histItem &&
    histItem.rawLexicalJson &&
    typeof lex.parseEditorState === 'function' &&
    typeof lex.setEditorState === 'function'
  ) {
    try {
      const parsedState = lex.parseEditorState(histItem.rawLexicalJson);
      lex.setEditorState(parsedState);
      ed.focus();
      return true;
    } catch {}
  }
  if (histItem && histItem.text && typeof ctx.insertPromptIntoActiveComposer === 'function') {
    return ctx.insertPromptIntoActiveComposer(histItem.text, { cardEl: card });
  }
  return false;
}

function renderSentHistoryTab(container, cardEl, sentHistory, getFilter, setFilter) {
  container.textContent = '';

  if (sentHistory.length === 0) {
    const empty = document.createElement('div');
    empty.style.cssText =
      'padding:24px 8px;text-align:center;color:var(--muted-foreground, #a1a1aa);font-size:12px;';
    empty.textContent = tmT('暂无已发送的历史指令记录', 'No sent prompt history yet');
    container.appendChild(empty);
    return;
  }

  const searchInp = document.createElement('input');
  searchInp.type = 'text';
  searchInp.setAttribute('data-agyplus-role', 'snippets-history-search');
  searchInp.value = getFilter() || '';
  searchInp.placeholder = tmT('搜索历史发送过的指令…', 'Search sent prompts…');
  searchInp.spellcheck = false;
  searchInp.autocomplete = 'off';
  searchInp.style.cssText =
    'width:100%;height:26px;padding:0 8px;border-radius:7px;border:1px solid var(--border, rgba(148,163,184,0.24));background:var(--secondary, rgba(148,163,184,0.12));color:var(--foreground, #f4f4f5);font-size:11.5px;outline:none;flex-shrink:0;margin-bottom:2px;';
  container.appendChild(searchInp);

  const listWrap = document.createElement('div');
  listWrap.style.cssText = 'display:flex;flex-direction:column;gap:3px;';
  container.appendChild(listWrap);

  const drawItems = () => {
    listWrap.textContent = '';
    const q = String(getFilter() || '').trim().toLowerCase();
    const filtered = q
      ? sentHistory.filter(
          (it) =>
            it.text.toLowerCase().includes(q) ||
            it.sourceLabel.toLowerCase().includes(q) ||
            it.chips.some((c) => c.label.toLowerCase().includes(q))
        )
      : sentHistory;

    if (filtered.length === 0) {
      const noRes = document.createElement('div');
      noRes.style.cssText =
        'padding:18px 8px;text-align:center;color:var(--muted-foreground, #a1a1aa);font-size:11.5px;';
      noRes.textContent = tmT('未找到匹配的历史指令', 'No matching sent prompts');
      listWrap.appendChild(noRes);
      return;
    }

    for (const item of filtered) {
      const row = document.createElement('div');
      row.style.cssText =
        'width:100%;display:flex;align-items:flex-start;justify-content:space-between;gap:6px;padding:6px 8px;border-radius:8px;cursor:pointer;transition:background 120ms ease;';
      row.addEventListener('mouseenter', () => {
        row.style.background = 'var(--secondary, rgba(148,163,184,0.14))';
      });
      row.addEventListener('mouseleave', () => {
        row.style.background = 'transparent';
      });

      const leftCol = document.createElement('div');
      leftCol.style.cssText = 'min-width:0;flex:1;display:flex;flex-direction:column;gap:3px;';

      const topLine = document.createElement('div');
      topLine.style.cssText =
        'display:flex;align-items:center;gap:4px;min-width:0;overflow:hidden;';

      for (const chip of item.chips.slice(0, 2)) {
        const pill = document.createElement('span');
        const isCmd = chip.kind === 'command';
        pill.style.cssText = `font-size:10px;font-family:var(--font-mono, monospace);padding:0 5px;border-radius:4px;flex-shrink:0;background:${
          isCmd ? 'rgba(139,92,246,0.16)' : 'rgba(56,189,248,0.16)'
        };color:${isCmd ? '#c4b5fd' : '#7dd3fc'};`;
        pill.textContent = chip.label;
        topLine.appendChild(pill);
      }

      const txtSpan = document.createElement('span');
      txtSpan.style.cssText =
        'font-size:12px;color:var(--foreground, #f4f4f5);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;';
      const oneLine = (item.text || '').replace(/\s+/g, ' ').trim();
      txtSpan.textContent = oneLine || item.chips.map((c) => c.label).join(' ');
      topLine.appendChild(txtSpan);

      const subLine = document.createElement('div');
      subLine.style.cssText =
        'display:flex;align-items:center;gap:6px;font-size:10.5px;color:var(--muted-foreground, #a1a1aa);';
      const srcSpan = document.createElement('span');
      srcSpan.style.cssText = `overflow:hidden;text-overflow:ellipsis;white-space:nowrap;${
        item.isCurrent ? 'color:#60a5fa;font-weight:500;' : ''
      }`;
      srcSpan.textContent = item.sourceLabel;
      subLine.appendChild(srcSpan);

      leftCol.appendChild(topLine);
      leftCol.appendChild(subLine);
      row.title = oneLine.length > 42 ? `${oneLine.slice(0, 42)}…` : oneLine;

      const pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      pinBtn.setAttribute('data-agyplus-role', 'history-save-snippet-btn');
      pinBtn.title = tmT('收藏到快捷模板库', 'Save to custom snippets');
      pinBtn.style.cssText =
        'width:22px;height:22px;border-radius:6px;border:none;background:transparent;color:var(--muted-foreground, #a1a1aa);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;font-size:11px;opacity:0.7;';
      pinBtn.textContent = '📌';
      pinBtn.addEventListener('mouseenter', () => {
        pinBtn.style.opacity = '1';
        pinBtn.style.background = 'rgba(148,163,184,0.18)';
      });
      pinBtn.addEventListener('mouseleave', () => {
        pinBtn.style.opacity = '0.7';
        pinBtn.style.background = 'transparent';
      });
      pinBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const promptBody =
          item.text || item.chips.map((c) => c.label).join(' ');
        if (!promptBody) return;
        const clean = promptBody.trim();
        const title = `📌 ${clean.replace(/\s+/g, ' ').slice(0, 16)}${clean.length > 16 ? '…' : ''}`;
        const list = loadCustomSnippets();
        if (!list.some((x) => x.prompt === clean)) {
          list.unshift({
            id: 'c_' + Date.now(),
            title,
            prompt: clean
          });
          saveCustomSnippets(list);
        }
        pinBtn.textContent = '✓';
        pinBtn.style.color = '#34d399';
      });

      row.appendChild(leftCol);
      row.appendChild(pinBtn);
      row.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        ctx.closeSnippetsPopover();
        restoreSentHistoryIntoComposer(cardEl, item);
      });

      listWrap.appendChild(row);
    }
  };

  searchInp.addEventListener('input', () => {
    setFilter(searchInp.value);
    drawItems();
  });

  drawItems();
  setTimeout(() => {
    if (searchInp.isConnected) searchInp.focus();
  }, 20);
}

ctx.closeSnippetsPopover = function closeSnippetsPopover() {
  document
    .querySelectorAll(`[data-agyplus-ext="${SNIPPETS_POPOVER_ATTR}"]`)
    .forEach((el) => el.remove());
};

ctx.openSnippetsPopover = function openSnippetsPopover(anchorEl, cardEl, initialTab) {
  ctx.closeSnippetsPopover();
  if (initialTab === 'snippets' || initialTab === 'history') {
    activeSnippetsPopoverTab = initialTab;
  }

  const overlay = document.createElement('div');
  overlay.setAttribute('data-agyplus-ext', SNIPPETS_POPOVER_ATTR);
  overlay.setAttribute('translate', 'no');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:5130;-webkit-app-region:no-drag;';

  const card = document.createElement('div');
  card.setAttribute('data-browser-occluder', 'true');
  card.className = 'bg-background text-foreground rounded-xl border border-border shadow-2xl select-none';
  card.style.cssText =
    'position:fixed;width:336px;max-height:384px;padding:10px;display:flex;flex-direction:column;gap:6px;font-size:12px;z-index:5131;background-color:var(--background, #18181b);color:var(--foreground, #f4f4f5);border:1px solid var(--border, rgba(148,163,184,0.24));border-radius:12px;overflow:hidden;box-shadow:0 20px 48px -10px rgba(0,0,0,0.62);';

  const rect = anchorEl
    ? anchorEl.getBoundingClientRect()
    : { right: window.innerWidth - 60, top: window.innerHeight - 80, bottom: window.innerHeight - 50 };
  const cardW = 336;
  const cardH = 340;
  let left = Math.round(rect.right - cardW);
  if (left < 12) left = 12;
  if (left + cardW > window.innerWidth - 12) left = window.innerWidth - cardW - 12;
  let top = Math.round(rect.top - cardH - 8);
  if (top < 12) top = Math.min(window.innerHeight - cardH - 12, Math.round(rect.bottom + 8));
  card.style.left = `${left}px`;
  card.style.top = `${top}px`;

  let historyFilter = '';
  const sentHistory = extractSentPromptHistory();

  const renderList = () => {
    card.textContent = '';

    const header = document.createElement('div');
    header.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:6px;padding:0 2px 6px;border-bottom:1px solid var(--border, rgba(148,163,184,0.2));flex-shrink:0;';

    const tabGroup = document.createElement('div');
    tabGroup.style.cssText =
      'display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:8px;background:var(--secondary, rgba(148,163,184,0.14));';

    const makeTabBtn = (tabId, labelText, roleAttr) => {
      const active = activeSnippetsPopoverTab === tabId;
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-agyplus-role', roleAttr);
      b.style.cssText = `height:22px;padding:0 8px;border-radius:6px;border:none;font-size:11.5px;font-weight:${
        active ? '600' : '400'
      };cursor:pointer;background:${
        active ? 'var(--background, #18181b)' : 'transparent'
      };color:${
        active ? 'var(--foreground, #f4f4f5)' : 'var(--muted-foreground, #a1a1aa)'
      };box-shadow:${active ? '0 1px 3px rgba(0,0,0,0.3)' : 'none'};`;
      b.textContent = labelText;
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (activeSnippetsPopoverTab !== tabId) {
          activeSnippetsPopoverTab = tabId;
          renderList();
        }
      });
      return b;
    };

    tabGroup.appendChild(
      makeTabBtn('snippets', tmT('⚡ 快捷模板', '⚡ Snippets'), 'snippets-tab-tpl')
    );
    tabGroup.appendChild(
      makeTabBtn(
        'history',
        tmT(`🕒 历史指令 (${sentHistory.length})`, `🕒 History (${sentHistory.length})`),
        'snippets-tab-hist'
      )
    );
    header.appendChild(tabGroup);

    if (activeSnippetsPopoverTab === 'snippets') {
      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className =
        'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-secondary/80 text-foreground hover:bg-secondary transition-colors cursor-pointer border border-border outline-none';
      saveBtn.style.fontSize = '11px';
      saveBtn.textContent = tmT('+ 保存当前输入', '+ Save Draft');
      saveBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const draft =
          typeof ctx.extractActiveComposerText === 'function'
            ? ctx.extractActiveComposerText(cardEl)
            : '';
        if (!draft || !draft.trim()) return;
        const clean = draft.trim();
        const title = `📌 ${clean.replace(/\s+/g, ' ').slice(0, 16)}${clean.length > 16 ? '…' : ''}`;
        const list = loadCustomSnippets();
        list.unshift({
          id: 'c_' + Date.now(),
          title,
          prompt: clean
        });
        saveCustomSnippets(list);
        renderList();
      });
      header.appendChild(saveBtn);
    }
    card.appendChild(header);

    const bodyScroll = document.createElement('div');
    bodyScroll.style.cssText =
      'flex:1;min-height:0;max-height:316px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;';
    card.appendChild(bodyScroll);

    if (activeSnippetsPopoverTab === 'history') {
      renderSentHistoryTab(bodyScroll, cardEl, sentHistory, () => historyFilter, (v) => {
        historyFilter = v;
      });
      return;
    }

    const customs = loadCustomSnippets();
    if (customs.length > 0) {
      const customLabel = document.createElement('div');
      customLabel.style.cssText =
        'padding:2px 4px 0;font-size:10.5px;color:var(--muted-foreground);font-weight:600;';
      customLabel.textContent = tmT('我的收藏模板', 'Saved Custom Snippets');
      bodyScroll.appendChild(customLabel);

      for (const item of customs) {
        const row = document.createElement('div');
        row.className = 'flex items-center gap-1 w-full rounded-lg hover:bg-secondary transition-colors px-2 py-1';
        const pickBtn = document.createElement('button');
        pickBtn.type = 'button';
        pickBtn.className =
          'flex-1 min-w-0 text-left truncate text-foreground cursor-pointer border-none bg-transparent outline-none p-0';
        pickBtn.style.fontSize = '12px';
        pickBtn.textContent = item.title;
        const cleanSaved = String(item.prompt || '').replace(/\s+/g, ' ');
        pickBtn.title = cleanSaved.length > 42 ? `${cleanSaved.slice(0, 42)}…` : cleanSaved;
        pickBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          ctx.closeSnippetsPopover();
          if (typeof ctx.insertPromptIntoActiveComposer === 'function') {
            ctx.insertPromptIntoActiveComposer(item.prompt, { cardEl });
          }
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className =
          'text-muted-foreground hover:text-foreground cursor-pointer border-none bg-transparent outline-none px-1';
        delBtn.textContent = '×';
        delBtn.title = tmT('删除此模板', 'Delete snippet');
        delBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const next = loadCustomSnippets().filter((x) => x.id !== item.id);
          saveCustomSnippets(next);
          renderList();
        });

        row.appendChild(pickBtn);
        row.appendChild(delBtn);
        bodyScroll.appendChild(row);
      }
    }

    const builtinLabel = document.createElement('div');
    builtinLabel.style.cssText =
      'padding:2px 4px 0;font-size:10.5px;color:var(--muted-foreground);font-weight:600;';
    builtinLabel.textContent = tmT('内置高频工程模板', 'Built-in Engineering Templates');
    bodyScroll.appendChild(builtinLabel);

    for (const tpl of BUILTIN_SNIPPETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'w-full flex flex-col gap-0.5 px-2 py-1.5 rounded-lg text-left hover:bg-secondary transition-colors cursor-pointer border-none bg-transparent outline-none';
      const promptText = tmT(tpl.zhPrompt, tpl.enPrompt);
      btn.innerHTML = `<span style="font-size:12px;font-weight:500;color:var(--foreground);">${tmT(
        tpl.zhTitle,
        tpl.enTitle
      )}</span><span class="truncate w-full" style="font-size:11px;color:var(--muted-foreground);"></span>`;
      if (btn.lastElementChild) btn.lastElementChild.textContent = promptText;
      const cleanTpl = String(promptText || '').replace(/\s+/g, ' ');
      btn.title = cleanTpl.length > 42 ? `${cleanTpl.slice(0, 42)}…` : cleanTpl;
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        ctx.closeSnippetsPopover();
        if (typeof ctx.insertPromptIntoActiveComposer === 'function') {
          ctx.insertPromptIntoActiveComposer(promptText, { cardEl });
        }
      });
      bodyScroll.appendChild(btn);
    }
  };

  renderList();
  overlay.appendChild(card);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) ctx.closeSnippetsPopover();
  });
  document.body.appendChild(overlay);
};

ctx.syncPromptSnippetsButtons = function syncPromptSnippetsButtons() {
  if (ctx.state.nativePreviewMode || ctx.state.promptSnippetsEnabled === false) {
    document
      .querySelectorAll(`[data-agyplus-ext="${SNIPPETS_BTN_ATTR}"]`)
      .forEach((el) => el.remove());
    ctx.closeSnippetsPopover();
    return;
  }

  const cards = document.querySelectorAll('.surface-composer-card');
  for (const card of cards) {
    const optBar = card.querySelector('[data-agyplus-ext="prompt-optimizer-bar"]');
    const footer = card.querySelector('.agy-composer-footer');
    const hostContainer = optBar || (footer ? footer.lastElementChild : null);
    if (!hostContainer) continue;

    let btn = card.querySelector(`[data-agyplus-ext="${SNIPPETS_BTN_ATTR}"]`);
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-agyplus-ext', SNIPPETS_BTN_ATTR);
      btn.setAttribute('translate', 'no');
      btn.className =
        'flex items-center justify-center rounded-full w-7 h-7 p-1.5 text-secondary-foreground hover:text-foreground hover:bg-secondary transition-all cursor-pointer border-none bg-transparent outline-none select-none';
      btn.innerHTML = SNIPPETS_BOLT_SVG;
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (document.querySelector(`[data-agyplus-ext="${SNIPPETS_POPOVER_ATTR}"]`)) {
          ctx.closeSnippetsPopover();
        } else {
          ctx.openSnippetsPopover(btn, card);
        }
      });
      const optBtn = hostContainer.querySelector('[data-agyplus-role="prompt-optimize-btn"]');
      if (optBtn) {
        hostContainer.insertBefore(btn, optBtn);
      } else {
        hostContainer.insertBefore(btn, hostContainer.firstChild);
      }
    }

    const isMac = /Mac|iPod|iPhone|iPad/i.test(navigator.platform || '');
    const hk = isMac ? '⌥S' : 'Alt+S';
    const nextTitle = tmT(`快捷指令模板库 (${hk})`, `Quick Prompt Snippets (${hk})`);
    if (btn.title !== nextTitle) {
      btn.title = nextTitle;
    }
  }
};

// === B2: Safe Auto-Approve (with High-Risk Command Guardrail) & Auto-Retry on Transient Error ===
const autoApprovedSteps = new Set();
const cancelledAutoApproveSteps = new Set();
let pendingAutoApproveTimer = null;
let pendingAutoApproveKey = '';

const retryCountByConvo = new Map();
const cancelledRetryIds = new Set();
let pendingRetryTimer = null;
let pendingRetryKey = '';

const notifiedQuestionKeys = new Set();

function stripOuterShellQuotes(str) {
  const s = String(str || '').trim();
  if (s.length >= 2) {
    if (s.startsWith("'") && s.endsWith("'")) {
      return s.slice(1, -1);
    }
    if (s.startsWith('"') && s.endsWith('"')) {
      return s.slice(1, -1).replace(/\\"/g, '"');
    }
  }
  return s;
}

function splitCompoundShellSegments(cmdLine) {
  const src = String(cmdLine || '');
  const segments = [];
  let cur = '';
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    const next = src[i + 1] || '';

    if (ch === '\\' && !inSingle && i + 1 < src.length) {
      cur += ch + next;
      i += 1;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      cur += ch;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      cur += ch;
      continue;
    }

    if (!inSingle && !inDouble) {
      if ((ch === '&' && next === '&') || (ch === '|' && next === '|')) {
        if (cur.trim()) segments.push(cur.trim());
        cur = '';
        i += 1;
        continue;
      }
      if (ch === '|' || ch === ';' || ch === '\n' || ch === '\r') {
        if (cur.trim()) segments.push(cur.trim());
        cur = '';
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim()) segments.push(cur.trim());
  return segments;
}

function unwrapShellWrapperOnce(seg) {
  const s = String(seg || '').trim();
  if (!s) return null;
  const patterns = [
    /^(?:env\s+\S+\s+)*(?:sudo\s+(?:-[a-zA-Z]+\s+)*)?cmd(?:\.exe)?\s+(?:\/[dDqQ]\s+)*\/[cCkK]\s+([\s\S]+)$/i,
    /^(?:env\s+\S+\s+)*(?:sudo\s+(?:-[a-zA-Z]+\s+)*)?(?:\/usr\/bin\/|\/bin\/)?(?:bash|sh|zsh|dash|ksh)\s+(?:-[a-zA-Z]+\s+)*-[a-zA-Z]*c\s+([\s\S]+)$/i,
    /^(?:env\s+\S+\s+)*(?:pwsh|powershell)(?:\.exe)?\s+(?:-[a-zA-Z]+\s+)*(?:-Command|-c)\s+([\s\S]+)$/i
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m && m[1]) {
      return stripOuterShellQuotes(m[1]);
    }
  }
  return null;
}

function isSafeDryRunSubCommand(seg) {
  const s = String(seg || '').trim();
  if (!s) return false;
  if (/\bgit\s+clean\b/i.test(s)) {
    return /(?:--dry-run\b|(?:^|\s)-[a-zA-Z]*n[a-zA-Z]*(?=\s|$))/.test(s);
  }
  return /(?:^|\s)(?:--dry-run|--what-if|-WhatIf)(?=\s|$)/i.test(s);
}

function collectAtomicSubCommands(rawCmd, depth = 0, pipeTargets = []) {
  const trimmed = String(rawCmd || '').trim();
  if (!trimmed || depth > 4) return [];
  pipeTargets.push(trimmed);

  const directUnwrapped = unwrapShellWrapperOnce(trimmed);
  if (directUnwrapped && directUnwrapped !== trimmed) {
    return collectAtomicSubCommands(directUnwrapped, depth + 1, pipeTargets);
  }

  const parts = splitCompoundShellSegments(trimmed);
  const out = [];
  for (const part of parts) {
    const unwrapped = unwrapShellWrapperOnce(part);
    if (unwrapped && unwrapped !== part) {
      out.push(...collectAtomicSubCommands(unwrapped, depth + 1, pipeTargets));
    } else {
      out.push(part);
    }
  }
  return out;
}

function evaluatePermissionSafety(permissionSpec, editorText) {
  const action = String(permissionSpec?.resource?.action || '');
  const rawTarget = String(editorText || permissionSpec?.resource?.target || '').trim();

  if (action === 'escalate_admin') {
    return {
      safe: false,
      reason: tmT('管理员提权请求 (UAC)', 'Administrator elevation (UAC)')
    };
  }

  if (!rawTarget) {
    return { safe: true, reason: '' };
  }

  const pipeTargets = [];
  const subCommands = collectAtomicSubCommands(rawTarget, 0, pipeTargets);

  for (const pipeCandidate of pipeTargets) {
    for (const pRule of HIGH_RISK_PIPE_RULES) {
      if (pRule.re.test(pipeCandidate)) {
        return {
          safe: false,
          reason: tmT(pRule.zh, pRule.en)
        };
      }
    }
  }

  const candidates = subCommands.length > 0 ? subCommands : [rawTarget];
  for (const seg of candidates) {
    if (isSafeDryRunSubCommand(seg)) continue;
    for (const rule of HIGH_RISK_RULES) {
      if (rule.re.test(seg)) {
        return {
          safe: false,
          reason: tmT(rule.zh, rule.en)
        };
      }
    }
  }

  return { safe: true, reason: '' };
}
ctx.evaluatePermissionSafety = evaluatePermissionSafety;

function inspectTakeoverPermissionCard(takeoverCard) {
  const fk = Object.keys(takeoverCard).find((k) => k.startsWith('__reactFiber$'));
  if (!fk || !takeoverCard[fk]) return null;

  const visited = new Set();
  const queue = [takeoverCard[fk]];
  let steps = 0;
  let permProps = null;
  let submitFn = null;

  while (queue.length > 0 && steps++ < 160) {
    const n = queue.shift();
    if (!n || visited.has(n)) continue;
    visited.add(n);
    const p = n.memoizedProps;
    if (p) {
      if (p.permissionSpec && p.trajectoryId !== undefined && p.stepIndex !== undefined) {
        permProps = p;
      }
      if (p.toolName === 'ask_permission' && typeof p.handleSubmit === 'function') {
        submitFn = p.handleSubmit;
      }
    }
    if (n.child) queue.push(n.child);
    if (n.sibling) queue.push(n.sibling);
  }

  if (!permProps) return null;
  const editorEl = takeoverCard.querySelector('[data-testid="permission-target-editor"]');
  const editorText = editorEl ? editorEl.value : '';
  return {
    permProps,
    submitFn,
    editorText,
    stepKey: `${permProps.trajectoryId}:${permProps.stepIndex}`
  };
}

function inspectInteractiveQuestionCard(takeoverCard) {
  const card =
    takeoverCard ||
    document.querySelector(
      '[data-testid="conversation-view"] [data-testid*="ask-question"], [data-testid="conversation-view"] [data-testid*="questionnaire"], [data-testid="conversation-view"] [data-testid="question-card"]'
    );
  if (!card) return null;

  const fk = Object.keys(card).find((k) => k.startsWith('__reactFiber$'));
  if (fk && card[fk]) {
    const visited = new Set();
    const queue = [card[fk]];
    let steps = 0;
    while (queue.length > 0 && steps++ < 160) {
      const n = queue.shift();
      if (!n || visited.has(n)) continue;
      visited.add(n);
      const p = n.memoizedProps;
      if (p && !p.permissionSpec) {
        const isAskTool =
          p.toolName === 'ask_question' ||
          p.toolName === 'ask_user' ||
          Array.isArray(p.questions) ||
          Boolean(p.questionSpec || p.questionnaire);
        if (isAskTool) {
          const firstQ =
            (Array.isArray(p.questions) && p.questions[0]?.question) ||
            p.questionSpec?.question ||
            '';
          const key = `${p.trajectoryId || 'convo'}:${p.stepIndex ?? 'q'}:${String(firstQ).slice(0, 40)}`;
          return {
            key,
            preview: String(firstQ || card.innerText || '')
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 90)
          };
        }
      }
      if (n.child) queue.push(n.child);
      if (n.sibling) queue.push(n.sibling);
    }
  }

  const hasChoiceInputs = Boolean(
    card.querySelector('[role="radiogroup"], [role="radio"], [role="checkbox"], input[type="radio"], input[type="checkbox"]')
  );
  const testId = String(card.getAttribute('data-testid') || '');
  if (
    hasChoiceInputs ||
    /ask-question|questionnaire|question-card/i.test(testId)
  ) {
    const rawText = String(card.innerText || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (rawText) {
      const tm = cachedTelemetry;
      return {
        key: `${tm?.conversationId || 'dom'}:turn_${tm?.turnCount || 0}:${rawText.slice(0, 48)}`,
        preview: rawText.slice(0, 90)
      };
    }
  }
  return null;
}

function maybeNotifyInteractiveQuestion(takeoverCard, hasPermSpec) {
  if (hasPermSpec) return;
  if (ctx.state.taskCompleteNotify === false || !document.hidden) return;
  if (!('Notification' in window)) return;

  const qInfo = inspectInteractiveQuestionCard(takeoverCard);
  if (!qInfo || !qInfo.key || notifiedQuestionKeys.has(qInfo.key)) return;

  if (notifiedQuestionKeys.size >= 120) {
    const oldest = notifiedQuestionKeys.values().next().value;
    if (oldest) notifiedQuestionKeys.delete(oldest);
  }
  notifiedQuestionKeys.add(qInfo.key);

  const sendQuestionNotif = () => {
    try {
      new Notification(tmT('Agent 等待您的选择或确认', 'Agent Waiting for Your Choice'), {
        body:
          qInfo.preview ||
          tmT('当前对话出现交互式提问卡片，请返回窗口选择', 'An interactive question card is waiting for your input'),
        silent: false
      });
    } catch {}
  };

  if (Notification.permission === 'granted') {
    sendQuestionNotif();
  } else if (Notification.permission === 'default') {
    Notification.requestPermission().then((p) => {
      if (p === 'granted') sendQuestionNotif();
    });
  }
}

const ERROR_DIAG_BANNER_ATTR = 'error-diag-banner';

function parseRetryAfterSeconds(text) {
  const s = String(text || '');
  const patterns = [
    /retry[-_\s]*after\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(ms|milliseconds?|s|sec|seconds?|m|min|minutes?)?/i,
    /(?:retry|try\s+again|wait|backoff)\s+(?:in|after)\s+(\d+(?:\.\d+)?)\s*(ms|milliseconds?|s|sec|seconds?|m|min|minutes?)?/i,
    /(?:请等待|请在)\s*(\d+(?:\.\d+)?)\s*(毫秒|秒|分钟)/i
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m) {
      let val = parseFloat(m[1]);
      if (!Number.isFinite(val) || val <= 0) continue;
      const unit = String(m[2] || 's').toLowerCase();
      if (unit.startsWith('ms') || unit.startsWith('millisecond') || unit === '毫秒') {
        val /= 1000;
      } else if (unit === 'm' || unit.startsWith('min') || unit === '分钟') {
        val *= 60;
      }
      return Math.round(Math.min(120, Math.max(2.5, val)) * 10) / 10;
    }
  }
  return 0;
}

function classifyConversationError(rawInput) {
  const text = String(
    typeof rawInput === 'object' && rawInput !== null
      ? rawInput.message || rawInput.error || rawInput.userErrorMessage || ''
      : rawInput || ''
  )
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) {
    return {
      category: 'none',
      retryable: false,
      retryAfterSec: 0,
      preserveContext: true,
      actionType: '',
      labelZh: '',
      labelEn: ''
    };
  }

  // 1. User / system explicit cancellation
  if (
    /\bcontext\s+cancel(?:l)?ed\b|cancel(?:l)?ed\s+by\s+user|\bAbortError\b|operation\s+was\s+aborted|请求已取消|用户已取消/i.test(
      text
    )
  ) {
    return {
      category: 'canceled',
      retryable: false,
      retryAfterSec: 0,
      preserveContext: true,
      actionType: '',
      labelZh: '已取消',
      labelEn: 'Canceled'
    };
  }

  // 2. Deadline / RPC / gateway timeout (must precede context_overflow so Go "context deadline exceeded" never misclassifies)
  if (
    /\bcontext\s+deadline\s+exceeded\b|\bdeadline[_\s-]*exceeded\b|\bstream\s+idle\s+timeout\b|\bE(?:SOCKET)?TIMEDOUT\b|\b504\b|gateway\s+timeout|request\s+timed?\s+out|请求超时|网关超时/i.test(
      text
    )
  ) {
    return {
      category: 'timeout',
      retryable: true,
      retryAfterSec: 3,
      preserveContext: true,
      actionType: '',
      labelZh: '请求超时',
      labelEn: 'Timeout'
    };
  }

  // 3. Context window overflow -> recommend /compact
  if (
    /\binput\s+token\s+count\s+exceeds\b|\bmaximum\s+context\s+(?:length|window|limit|size)\b|\bcontext\s+(?:window|length|limit|size)\s+(?:exceeded|has\s+been\s+exceeded|is\s+too\s+long|reached)\b|\bprompt\s+(?:is\s+too\s+long|exceeds)\b|\btoken\s+limit\s+exceeded\b|上下文(?:窗口|长度|容量)?(?:已满|超限|超出|过长)/i.test(
      text
    )
  ) {
    return {
      category: 'context_overflow',
      retryable: false,
      retryAfterSec: 0,
      preserveContext: false,
      actionType: 'compact',
      labelZh: '上下文窗口超限',
      labelEn: 'Context Overflow'
    };
  }

  // 4. ToS / org restriction / account suspension -> recommend hot-switch
  if (
    /\bTOS_VIOLATION\b|\bORG_RESTRICTION\b|violation\s+of\s+terms|account[\s_-]*(?:disabled|suspended|restricted|banned)|service[\s_-]*disabled|风控|受限|封禁|服务已停用/i.test(
      text
    )
  ) {
    return {
      category: 'tos_restricted',
      retryable: false,
      retryAfterSec: 0,
      preserveContext: true,
      actionType: 'switch_account',
      labelZh: '账号风控或服务受限',
      labelEn: 'Account Restricted'
    };
  }

  // 5. Auth / permission expired
  if (
    /Authentication\s+expired|Log\s+back\s+in|登录已过期|\bUNAUTHENTICATED\b|\b401\b|\b403\b|permission[\s_-]*denied|\bforbidden\b|invalid[\s_-]*(?:credentials|api[\s_-]*key|token)|权限被拒绝|未授权/i.test(
      text
    )
  ) {
    return {
      category: 'auth_error',
      retryable: false,
      retryAfterSec: 0,
      preserveContext: true,
      actionType: 'reauth',
      labelZh: '登录态失效或权限拒绝',
      labelEn: 'Auth Error'
    };
  }

  // 6. Pool / billing quota exhausted -> recommend 1-click hot-switch
  if (
    /\bquota\s+(?:exceeded|exhausted|reached|limit)\b|\bout\s+of\s+quota\b|\b(?:weekly|daily|monthly|5h|five[\s-]*hour)\s+(?:limit|quota)\b|\bbilling\s+quota\b|配额(?:已)?耗尽|额度(?:已)?(?:耗尽|用完|不足)/i.test(
      text
    )
  ) {
    return {
      category: 'quota_exhausted',
      retryable: false,
      retryAfterSec: 0,
      preserveContext: true,
      actionType: 'switch_account',
      labelZh: '模型配额已耗尽',
      labelEn: 'Quota Exhausted'
    };
  }

  // 7. Transient rate limiting (429 / RESOURCE_EXHAUSTED) with adaptive retry-after parsing
  if (
    /\b429\b|too\s+many\s+requests|rate[\s_-]*limit(?:ed)?|\bRESOURCE_EXHAUSTED\b|请求过于频繁|触发限流/i.test(
      text
    )
  ) {
    const parsedWait = parseRetryAfterSeconds(text);
    return {
      category: 'rate_limited',
      retryable: true,
      retryAfterSec: parsedWait > 0 ? parsedWait : 6,
      preserveContext: true,
      actionType: '',
      labelZh: '并发限流 (429)',
      labelEn: 'Rate Limited (429)'
    };
  }

  // 8. Transient network / upstream 502-503 disconnect
  if (
    /\b(?:ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|EPIPE|EHOSTUNREACH|ENETUNREACH)\b|\bsocket\s+hang\s+up\b|\bfetch\s+failed\b|\bnetwork\s+error\b|\bunexpected\s+EOF\b|\bEOF\b|\b502\b|\b503\b|bad\s+gateway|service\s+unavailable|\bUNAVAILABLE\b|server\s+(?:is\s+)?overloaded|网络(?:连接)?(?:异常|中断|错误)|服务暂不可用/i.test(
      text
    )
  ) {
    return {
      category: 'network_error',
      retryable: true,
      retryAfterSec: 3.5,
      preserveContext: true,
      actionType: '',
      labelZh: '网络或上游波动',
      labelEn: 'Network / Upstream Transient'
    };
  }

  return {
    category: 'unknown',
    retryable: true,
    retryAfterSec: 2.5,
    preserveContext: true,
    actionType: '',
    labelZh: '临时中断',
    labelEn: 'Transient Interruption'
  };
}
ctx.classifyConversationError = classifyConversationError;

function isPermanentNonRetryableErrorText(cardText) {
  const info = classifyConversationError(cardText);
  return info.category !== 'none' && !info.retryable;
}
ctx.isPermanentNonRetryableErrorText = isPermanentNonRetryableErrorText;

function extractNativeErrorCardText(errCard) {
  if (!errCard) return '';
  const clone = errCard.cloneNode(true);
  clone.querySelectorAll('[data-agyplus-ext]').forEach((el) => el.remove());
  return String(clone.textContent || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function syncErrorDiagnosticRecoveryBanner(errCard, errInfo, tm) {
  const existing = errCard.querySelector(`[data-agyplus-ext="${ERROR_DIAG_BANNER_ATTR}"]`);
  if (!errInfo || errInfo.retryable || !errInfo.actionType) {
    if (existing) existing.remove();
    return;
  }

  if (errInfo.actionType === 'compact') {
    const sig = `compact:${ctx.state.language}`;
    if (existing && existing.getAttribute('data-agyplus-sig') === sig) return;
    if (existing) existing.remove();
    const bar = document.createElement('div');
    bar.setAttribute('data-agyplus-ext', ERROR_DIAG_BANNER_ATTR);
    bar.setAttribute('data-agyplus-sig', sig);
    bar.setAttribute('translate', 'no');
    bar.style.cssText =
      'margin-top:6px;padding:5px 9px;border-radius:8px;font-size:11.5px;background:rgba(251,191,36,0.12);color:#fcd34d;border:1px solid rgba(251,191,36,0.32);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;';
    const msg = document.createElement('span');
    msg.textContent = tmT(
      '⚠️ 诊断：上下文窗口已触顶，无法继续自动重试',
      '⚠️ Context window full; auto-retry skipped'
    );
    const actBtn = document.createElement('button');
    actBtn.type = 'button';
    actBtn.style.cssText =
      'padding:2px 8px;border-radius:6px;font-size:11px;font-weight:600;background:rgba(251,191,36,0.22);color:#fef3c7;border:1px solid rgba(251,191,36,0.45);cursor:pointer;';
    actBtn.textContent = tmT('🧹 填入 /compact', '🧹 Insert /compact');
    actBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (typeof ctx.insertPromptIntoActiveComposer === 'function') {
        ctx.insertPromptIntoActiveComposer('', { slashCommand: 'compact' });
      }
    });
    bar.appendChild(msg);
    bar.appendChild(actBtn);
    errCard.appendChild(bar);
    return;
  }

  if (
    errInfo.actionType === 'switch_account' &&
    ctx.hostMode !== 'web' &&
    typeof ctx.getBestQuotaSwitchRecommendation === 'function' &&
    typeof ctx.triggerSeamlessAccountSwitch === 'function'
  ) {
    const modelHint = `${tm?.modelName || ''} ${tm?.responseModel || ''}`;
    const preferClaude = /claude|sonnet|opus|haiku|gpt/i.test(modelHint);
    const rec =
      ctx.getBestQuotaSwitchRecommendation(preferClaude ? 'claude' : 'gemini', {
        allowUnprobedFallback: true
      }) ||
      ctx.getBestQuotaSwitchRecommendation(preferClaude ? 'gemini' : 'claude', {
        allowUnprobedFallback: true
      });
    if (!rec || !rec.account || !rec.account.id) {
      if (existing) existing.remove();
      return;
    }
    const hasPct = typeof rec.poolPct === 'number' && !Number.isNaN(rec.poolPct);
    const pctSuffix = hasPct ? ` (${rec.poolPct}%)` : '';
    const sig = `switch:${errInfo.category}:${rec.account.id}:${hasPct ? rec.poolPct : 'unprobed'}:${ctx.state.language}`;
    if (existing && existing.getAttribute('data-agyplus-sig') === sig) return;
    if (existing) existing.remove();
    const bar = document.createElement('div');
    bar.setAttribute('data-agyplus-ext', ERROR_DIAG_BANNER_ATTR);
    bar.setAttribute('data-agyplus-sig', sig);
    bar.setAttribute('translate', 'no');
    bar.style.cssText =
      'margin-top:6px;padding:5px 9px;border-radius:8px;font-size:11.5px;background:rgba(56,189,248,0.12);color:#7dd3fc;border:1px solid rgba(56,189,248,0.32);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;';
    const msg = document.createElement('span');
    msg.textContent = tmT(
      `💡 诊断：${errInfo.labelZh}`,
      `💡 Diagnosis: ${errInfo.labelEn}`
    );
    const swBtn = document.createElement('button');
    swBtn.type = 'button';
    swBtn.style.cssText =
      'padding:2px 9px;border-radius:6px;font-size:11px;font-weight:600;background:#3186ff;color:#ffffff;border:1px solid rgba(49,134,255,0.6);cursor:pointer;';
    swBtn.textContent = tmT(
      `⚡ 立即热切至 ${rec.displayName}${pctSuffix}`,
      `⚡ Hot-Switch to ${rec.displayName}${pctSuffix}`
    );
    swBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      ctx.triggerSeamlessAccountSwitch(rec.account.id, 'both');
    });
    bar.appendChild(msg);
    bar.appendChild(swBtn);
    errCard.appendChild(bar);
    return;
  }

  if (existing) existing.remove();
}

ctx.syncSafeAutoApproveAndRetry = function syncSafeAutoApproveAndRetry() {
  if (ctx.state.nativePreviewMode) return;
  // 1. Check Permission Takeover Card (Guardrail is ALWAYS active; Auto-Approve runs when enabled)
  const takeoverCard = document.querySelector('[data-testid="interaction-takeover-card"]');
  if (!takeoverCard) {
    if (pendingAutoApproveTimer) {
      clearTimeout(pendingAutoApproveTimer);
      pendingAutoApproveTimer = null;
      pendingAutoApproveKey = '';
    }
    maybeNotifyInteractiveQuestion(null, false);
  } else {
    const info = inspectTakeoverPermissionCard(takeoverCard);
    maybeNotifyInteractiveQuestion(takeoverCard, Boolean(info));
    if (info) {
      const safety = evaluatePermissionSafety(info.permProps.permissionSpec, info.editorText);
      let banner = takeoverCard.querySelector(`[data-agyplus-ext="${GUARDRAIL_BANNER_ATTR}"]`);

      if (!safety.safe) {
        // High-risk command detected -> block auto-approve and display prominent guardrail warning
        if (pendingAutoApproveTimer) {
          clearTimeout(pendingAutoApproveTimer);
          pendingAutoApproveTimer = null;
          pendingAutoApproveKey = '';
        }
        const sig = `blocked:${safety.reason}`;
        if (!banner || banner.getAttribute('data-agyplus-sig') !== sig) {
          if (banner) banner.remove();
          banner = document.createElement('div');
          banner.setAttribute('data-agyplus-ext', GUARDRAIL_BANNER_ATTR);
          banner.setAttribute('data-agyplus-sig', sig);
          banner.setAttribute('translate', 'no');
          banner.style.cssText =
            'margin:4px 6px 2px;padding:5px 10px;border-radius:8px;font-size:11.5px;font-weight:500;background:rgba(239,68,68,0.14);color:#fca5a5;border:1px solid rgba(248,113,113,0.35);display:flex;align-items:center;justify-content:space-between;';
          banner.textContent = tmT(
            `🛡️ AGY+ 高危护栏已拦截自动放行：检测到 ${safety.reason}，请人工核对`,
            `🛡️ AGY+ Guardrail blocked auto-approve: ${safety.reason}`
          );
          takeoverCard.insertBefore(banner, takeoverCard.firstChild);
        }
      } else if (
        ctx.state.autoAcceptSafe &&
        !autoApprovedSteps.has(info.stepKey) &&
        !cancelledAutoApproveSteps.has(info.stepKey)
      ) {
        const sig = `approving:${info.stepKey}`;
        if (!banner || banner.getAttribute('data-agyplus-sig') !== sig) {
          if (banner) banner.remove();
          banner = document.createElement('div');
          banner.setAttribute('data-agyplus-ext', GUARDRAIL_BANNER_ATTR);
          banner.setAttribute('data-agyplus-sig', sig);
          banner.setAttribute('translate', 'no');
          banner.style.cssText =
            'margin:4px 6px 2px;padding:4px 10px;border-radius:8px;font-size:11.5px;background:rgba(16,185,129,0.14);color:#6ee7b7;border:1px solid rgba(52,211,153,0.3);display:flex;align-items:center;justify-content:space-between;cursor:pointer;';
          banner.textContent = tmT(
            '⚡ AGY+ 已通过安全护栏校验，正在自动放行…（点击取消）',
            '⚡ AGY+ Safe Auto-Approve in progress… (Click to cancel)'
          );
          banner.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            cancelledAutoApproveSteps.add(info.stepKey);
            if (pendingAutoApproveTimer) {
              clearTimeout(pendingAutoApproveTimer);
              pendingAutoApproveTimer = null;
            }
            banner.remove();
          });
          takeoverCard.insertBefore(banner, takeoverCard.firstChild);
        }

        if (pendingAutoApproveKey !== info.stepKey) {
          if (pendingAutoApproveTimer) clearTimeout(pendingAutoApproveTimer);
          pendingAutoApproveKey = info.stepKey;
          pendingAutoApproveTimer = setTimeout(() => {
            pendingAutoApproveTimer = null;
            delete window.__AGYPLUS_AUTOPILOT_APPROVE_TIMER__;
            if (!ctx.state.autoAcceptSafe || cancelledAutoApproveSteps.has(info.stepKey)) return;
            const liveCard = document.querySelector('[data-testid="interaction-takeover-card"]');
            if (!liveCard) return;
            const liveInfo = inspectTakeoverPermissionCard(liveCard);
            if (!liveInfo || liveInfo.stepKey !== info.stepKey) return;
            const recheck = evaluatePermissionSafety(
              liveInfo.permProps.permissionSpec,
              liveInfo.editorText
            );
            if (!recheck.safe) return;

            autoApprovedSteps.add(info.stepKey);
            if (typeof liveInfo.submitFn === 'function') {
              liveInfo.submitFn();
            } else {
              const continueBtn = liveCard.querySelector(
                '[data-testid="interaction-continue-button"]'
              );
              if (continueBtn) continueBtn.click();
            }
          }, 850);
          window.__AGYPLUS_AUTOPILOT_APPROVE_TIMER__ = pendingAutoApproveTimer;
        }
      } else if (banner && !ctx.state.autoAcceptSafe) {
        banner.remove();
      }
    }
  }

  // 2. Structured Error Diagnosis + Adaptive Auto-Retry on Notification Card
  const errCard = document.querySelector('[data-testid="input-box-notification-card"]');
  if (!errCard) {
    if (pendingRetryTimer) {
      clearTimeout(pendingRetryTimer);
      pendingRetryTimer = null;
      pendingRetryKey = '';
    }
    return;
  }

  const cardText = extractNativeErrorCardText(errCard);
  const errInfo = classifyConversationError(cardText);
  const tm = cachedTelemetry || ctx.extractConversationTelemetry();

  syncErrorDiagnosticRecoveryBanner(errCard, errInfo, tm);

  if (!ctx.state.autoRetryInterrupted || !errInfo.retryable) {
    if (pendingRetryTimer) {
      clearTimeout(pendingRetryTimer);
      pendingRetryTimer = null;
      pendingRetryKey = '';
    }
    errCard
      .querySelectorAll(`[data-agyplus-ext="${AUTORETRY_BANNER_ATTR}"]`)
      .forEach((el) => el.remove());
    return;
  }

  // Locate primary host Retry / Try again button inside notification card (excluding injected buttons)
  const buttons = [...errCard.querySelectorAll('button')].filter(
    (b) => !b.closest('[data-agyplus-ext]')
  );
  const retryBtn = buttons.find((b) => {
    const t = String(b.textContent || '').trim();
    return /^(Try again|Retry|重试|再试一次)$/i.test(t);
  });
  if (!retryBtn) {
    if (pendingRetryTimer) {
      clearTimeout(pendingRetryTimer);
      pendingRetryTimer = null;
      pendingRetryKey = '';
    }
    errCard
      .querySelectorAll(`[data-agyplus-ext="${AUTORETRY_BANNER_ATTR}"]`)
      .forEach((el) => el.remove());
    return;
  }

  const convoKey = `${tm?.conversationId || 'default'}:turn_${tm?.turnCount || 0}`;
  const usedRetries = retryCountByConvo.get(convoKey) || 0;
  const maxRetries = 3;

  if (usedRetries >= maxRetries || cancelledRetryIds.has(convoKey)) {
    if (pendingRetryTimer) {
      clearTimeout(pendingRetryTimer);
      pendingRetryTimer = null;
      pendingRetryKey = '';
    }
    return;
  }

  const backoffSec = Math.round(Math.min(120, Math.max(2.5, Number(errInfo.retryAfterSec) || 2.5)) * 10) / 10;
  const backoffMs = Math.round(backoffSec * 1000);
  const catTagZh = errInfo.labelZh ? `[${errInfo.labelZh}] ` : '';
  const catTagEn = errInfo.labelEn ? `[${errInfo.labelEn}] ` : '';

  let retryBanner = errCard.querySelector(`[data-agyplus-ext="${AUTORETRY_BANNER_ATTR}"]`);
  const sig = `${convoKey}:${usedRetries + 1}:${errInfo.category}:${backoffSec}`;
  if (!retryBanner || retryBanner.getAttribute('data-agyplus-sig') !== sig) {
    if (retryBanner) retryBanner.remove();
    retryBanner = document.createElement('div');
    retryBanner.setAttribute('data-agyplus-ext', AUTORETRY_BANNER_ATTR);
    retryBanner.setAttribute('data-agyplus-sig', sig);
    retryBanner.setAttribute('translate', 'no');
    retryBanner.style.cssText =
      'margin-top:6px;padding:4px 9px;border-radius:7px;font-size:11.5px;background:rgba(56,189,248,0.14);color:#7dd3fc;border:1px solid rgba(56,189,248,0.3);display:flex;align-items:center;justify-content:space-between;cursor:pointer;';
    retryBanner.textContent = tmT(
      `🔄 AGY+ ${catTagZh}将在 ${backoffSec} 秒后自动重试 (${usedRetries + 1}/${maxRetries}) · 点击取消`,
      `🔄 AGY+ ${catTagEn}auto-retrying in ${backoffSec}s (${usedRetries + 1}/${maxRetries}) · Click to cancel`
    );
    retryBanner.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      cancelledRetryIds.add(convoKey);
      if (pendingRetryTimer) {
        clearTimeout(pendingRetryTimer);
        pendingRetryTimer = null;
      }
      retryBanner.remove();
    });
    errCard.appendChild(retryBanner);
  }

  if (pendingRetryKey !== sig) {
    if (pendingRetryTimer) clearTimeout(pendingRetryTimer);
    pendingRetryKey = sig;
    pendingRetryTimer = setTimeout(() => {
      pendingRetryTimer = null;
      delete window.__AGYPLUS_AUTOPILOT_RETRY_TIMER__;
      if (!ctx.state.autoRetryInterrupted || cancelledRetryIds.has(convoKey)) return;
      if (!retryBtn.isConnected) return;
      const liveText = extractNativeErrorCardText(errCard);
      if (!classifyConversationError(liveText).retryable) return;
      const curCount = retryCountByConvo.get(convoKey) || 0;
      if (curCount >= maxRetries) return;
      retryCountByConvo.set(convoKey, curCount + 1);
      retryBtn.click();
    }, backoffMs);
    window.__AGYPLUS_AUTOPILOT_RETRY_TIMER__ = pendingRetryTimer;
  }
};

ctx.startTelemetryAndAutopilotLoop = function startTelemetryAndAutopilotLoop() {
  if (window.__AGYPLUS_TELEMETRY_TIMER__) {
    clearInterval(window.__AGYPLUS_TELEMETRY_TIMER__);
  }
  ctx.syncComposerTelemetryPill();
  ctx.syncTurnTelemetryBadges();
  ctx.syncPromptSnippetsButtons();
  ctx.syncSafeAutoApproveAndRetry();

  const timer = setInterval(() => {
    ctx.syncComposerTelemetryPill();
    ctx.syncTurnTelemetryBadges();
    ctx.syncPromptSnippetsButtons();
    ctx.syncSafeAutoApproveAndRetry();
    if (typeof ctx.syncTelemetryMonitorModal === 'function') {
      ctx.syncTelemetryMonitorModal();
    }
  }, 900);

  window.__AGYPLUS_TELEMETRY_TIMER__ = timer;
};
