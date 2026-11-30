const QUOTA_PILL_ATTR = 'composer-quota-pill';
const QUOTA_POPOVER_ATTR = 'quota-popover';
const QUOTA_CACHE_TTL_MS = 90000;
const QUOTA_HISTORY_STORAGE_KEY = 'agyplus_quota_history_v1';
const MAX_QUOTA_SAMPLES_PER_POOL = 48;

let quotaCache = null;
let quotaCacheAt = 0;
let quotaFetchInFlight = null;
let quotaInFlightForced = false;
let quotaGeneration = 0;
let quotaPollTimer = null;
let lastObservedBusyState = false;
let quotaProbeFailed = false;
let cachedOfficialQuotaRefresher = null;
let quotaPopoverEscHandler = null;

const QUOTA_TONE = {
  accentFg: 'color-mix(in srgb, var(--primary, #2563eb) 80%, var(--foreground))',
  accentBg: 'color-mix(in srgb, var(--primary, #2563eb) 12%, transparent)',
  accentBorder: 'color-mix(in srgb, var(--primary, #2563eb) 36%, var(--border))',
  accentCardBg: 'color-mix(in srgb, var(--primary, #2563eb) 5%, transparent)',
  infoFg: 'color-mix(in srgb, #0284c7 80%, var(--foreground))',
  successFg: 'color-mix(in srgb, #10b981 78%, var(--foreground))',
  warnFg: 'color-mix(in srgb, #d97706 82%, var(--foreground))',
  warnBg: 'rgba(217, 119, 6, 0.10)',
  warnBorder: 'rgba(217, 119, 6, 0.34)',
  dangerFg: 'color-mix(in srgb, #ef4444 82%, var(--foreground))',
  dangerBg: 'rgba(239, 68, 68, 0.10)',
  dangerBorder: 'rgba(239, 68, 68, 0.34)'
};

const QUOTA_CLOSE_SVG =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
const QUOTA_SWITCH_SVG =
  '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>';

function isQuotaColorfulMode() {
  return (ctx.state && ctx.state.colorMode ? ctx.state.colorMode : 'off') !== 'off';
}

function bindQuotaTooltip(el, text) {
  if (!el) return;
  const tipText = String(text || '');
  const hasAttach = Boolean(ctx.panelUi && typeof ctx.panelUi.attachTooltip === 'function');
  const nextMode = hasAttach ? 'custom' : 'native';
  if (el.__agyplusTipText === tipText && el.__agyplusTipMode === nextMode) return;
  el.__agyplusTipText = tipText;
  el.__agyplusTipMode = nextMode;
  if (hasAttach) {
    if (typeof el.removeAttribute === 'function') el.removeAttribute('title');
    ctx.panelUi.attachTooltip(el, tipText);
  } else {
    el.title = tipText;
  }
}

function qT(zh, en) {
  return ctx.state.language === 'en-US' ? en : zh;
}

function qEsc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function readQuotaHistoryStore() {
  try {
    const raw = localStorage.getItem(QUOTA_HISTORY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeQuotaHistoryStore(storeObj) {
  try {
    const keys = Object.keys(storeObj || {});
    if (keys.length > 12) {
      keys
        .sort((a, b) => {
          const la = storeObj[a]?.[storeObj[a].length - 1]?.t || 0;
          const lb = storeObj[b]?.[storeObj[b].length - 1]?.t || 0;
          return la - lb;
        })
        .slice(0, keys.length - 12)
        .forEach((k) => delete storeObj[k]);
    }
    localStorage.setItem(QUOTA_HISTORY_STORAGE_KEY, JSON.stringify(storeObj));
  } catch {}
}

function recordQuotaHistorySnapshot(accountEmail, groups) {
  if (!Array.isArray(groups) || groups.length === 0) return;
  const now = Date.now();
  const accKey = String(accountEmail || 'local').trim().toLowerCase() || 'local';
  const storeObj = readQuotaHistoryStore();
  let mutated = false;

  for (const g of groups) {
    if (!g || !g.id) continue;
    const binding = resolveBindingBucket(g);
    const bp = binding && typeof binding.pct === 'number' ? binding.pct : Number(g.bindingPct);
    if (!Number.isFinite(bp)) continue;
    const roundedBp = Math.round(bp * 10) / 10;
    const poolKey = `${accKey}::${g.id}`;
    let samples = Array.isArray(storeObj[poolKey]) ? storeObj[poolKey] : [];
    const last = samples.length > 0 ? samples[samples.length - 1] : null;

    if (last && roundedBp > Number(last.bp) + 2.5) {
      // Bucket reset upward: start fresh post-reset trajectory
      samples = [{ t: now, bp: roundedBp }];
      storeObj[poolKey] = samples;
      mutated = true;
    } else if (!last || Math.abs(roundedBp - Number(last.bp)) >= 0.1 || now - Number(last.t) >= 180000) {
      samples.push({ t: now, bp: roundedBp });
      if (samples.length > MAX_QUOTA_SAMPLES_PER_POOL) {
        samples = samples.slice(-MAX_QUOTA_SAMPLES_PER_POOL);
      }
      storeObj[poolKey] = samples;
      mutated = true;
    }
  }

  if (mutated) {
    writeQuotaHistoryStore(storeObj);
  }
}

function estimatePoolBurnForecast(accountEmail, group) {
  if (!group || !group.id) return '';
  const binding = resolveBindingBucket(group);
  const curPct = binding && typeof binding.pct === 'number' ? binding.pct : Number(group.bindingPct);
  if (!Number.isFinite(curPct) || curPct <= 0) return '';

  const accKey = String(accountEmail || quotaCache?.accountEmail || 'local').trim().toLowerCase() || 'local';
  const storeObj = readQuotaHistoryStore();
  const samples = storeObj[`${accKey}::${group.id}`];
  if (!Array.isArray(samples) || samples.length < 2) return '';

  const now = Date.now();
  const recent = samples.filter((s) => s && Number.isFinite(s.bp) && now - Number(s.t) <= 90 * 60 * 1000);
  if (recent.length < 2) return '';

  const last = recent[recent.length - 1];
  if (now - Number(last.t) > 45 * 60 * 1000) return '';

  let anchorIdx = recent.length - 1;
  for (let i = recent.length - 2; i >= 0; i -= 1) {
    if (recent[i].bp + 0.2 < recent[i + 1].bp) break;
    anchorIdx = i;
  }
  const anchor = recent[anchorIdx];
  const dropPct = Number(anchor.bp) - Number(last.bp);
  const dtHours = (Number(last.t) - Number(anchor.t)) / 3600000;
  if (dropPct < 0.5 || dtHours < 30 / 3600) return '';

  const pctPerHour = dropPct / dtHours;
  if (!Number.isFinite(pctPerHour) || pctPerHour <= 0) return '';
  const hoursLeft = curPct / pctPerHour;
  if (!Number.isFinite(hoursLeft) || hoursLeft <= 0 || hoursLeft > 72) return '';

  if (hoursLeft < 1) {
    const mins = Math.max(1, Math.round(hoursLeft * 60));
    return qT(`预计可用 ~${mins}m`, `Est. ~${mins}m left`);
  }
  const dispH = hoursLeft >= 10 ? String(Math.round(hoursLeft)) : hoursLeft.toFixed(1);
  return qT(`预计可用 ~${dispH}h`, `Est. ~${dispH}h left`);
}

function parseCreditNumber(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return { available: val, total: null };
  if (typeof val === 'string' && val.trim() !== '' && !Number.isNaN(Number(val))) {
    return { available: Number(val), total: null };
  }
  if (val && typeof val === 'object') {
    const rawAvail =
      val.available ?? val.remaining ?? val.availableCredits ?? val.balance ?? val.amount ?? val.value;
    const avail = rawAvail !== undefined && rawAvail !== null ? Number(rawAvail) : NaN;
    if (Number.isFinite(avail)) {
      const rawTotal = val.total ?? val.monthly ?? val.limit ?? val.max;
      const total = rawTotal !== undefined && rawTotal !== null ? Number(rawTotal) : NaN;
      return { available: avail, total: Number.isFinite(total) && total > 0 ? total : null };
    }
  }
  return null;
}

function extractUserStatusCredits(userStatusResp = null) {
  let us =
    userStatusResp?.userStatus ||
    userStatusResp ||
    window.__AGYPLUS_LAST_USER_STATUS__ ||
    null;
  if (!us || typeof us !== 'object') {
    try {
      const svc = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : null;
      const st = svc?.store?.getState?.();
      us = (st && st.userStatus && (st.userStatus.userStatus || st.userStatus)) || null;
    } catch {}
  }
  if (!us || typeof us !== 'object') return null;

  const availParsed = parseCreditNumber(us.availableCredits);
  const promptParsed =
    parseCreditNumber(us.promptCredits) || parseCreditNumber(us.planStatus?.availablePromptCredits);
  const flowParsed =
    parseCreditNumber(us.flowCredits) || parseCreditNumber(us.planStatus?.availableFlowCredits);

  if (!availParsed && !promptParsed && !flowParsed) return null;
  return {
    available: availParsed,
    prompt: promptParsed,
    flow: flowParsed
  };
}

function getQuotaAgentService() {
  if (
    ctx._quotaAgentSvc &&
    (typeof ctx._quotaAgentSvc.retrieveUserQuotaSummary === 'function' ||
      typeof ctx._quotaAgentSvc.getUserStatus === 'function')
  ) {
    return ctx._quotaAgentSvc;
  }
  const seeds = [
    document.querySelector('[data-testid="settings-button"]'),
    document.querySelector('[data-testid="conversation-view"]'),
    document.querySelector('[role="navigation"]'),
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
    if (fk && el[fk]) {
      queue.push(el[fk].current || el[fk]);
    }
  }

  let steps = 0;
  while (queue.length > 0 && steps++ < 2400) {
    const n = queue.shift();
    if (!n || visited.has(n)) continue;
    visited.add(n);
    const val = n.memoizedProps?.value;
    if (val && typeof val === 'object') {
      if (
        typeof val.retrieveUserQuotaSummary === 'function' ||
        typeof val.getUserStatus === 'function'
      ) {
        ctx._quotaAgentSvc = val;
        return val;
      }
      const candidates = [
        ...Object.values(val),
        val.core && typeof val.core === 'object' ? val.core.cloudCodeService : null,
        val.cloudCodeService
      ];
      for (const sub of candidates) {
        if (
          sub &&
          typeof sub === 'object' &&
          (typeof sub.retrieveUserQuotaSummary === 'function' ||
            typeof sub.getUserStatus === 'function')
        ) {
          ctx._quotaAgentSvc = sub;
          return sub;
        }
      }
    }
    if (n.return) queue.push(n.return);
    if (n.child) queue.push(n.child);
    if (n.sibling) queue.push(n.sibling);
  }

  try {
    const hs = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : null;
    const fallbackSvc = hs?.agentService || hs?.authService?._lsClient || null;
    if (
      fallbackSvc &&
      (typeof fallbackSvc.retrieveUserQuotaSummary === 'function' ||
        typeof fallbackSvc.getUserStatus === 'function')
    ) {
      ctx._quotaAgentSvc = fallbackSvc;
      return fallbackSvc;
    }
  } catch {}
  return null;
}

ctx.getQuotaAgentService = getQuotaAgentService;

function parseTimestampMs(ts) {
  if (!ts) return 0;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  const sec = ts.seconds !== undefined ? Number(ts.seconds) : 0;
  if (!sec || Number.isNaN(sec)) return 0;
  return sec * 1000;
}

function formatResetCountdown(resetMs) {
  if (!resetMs) return '';
  const diffSec = Math.max(0, Math.floor((resetMs - Date.now()) / 1000));
  if (diffSec <= 0) return qT('即将重置', 'Resetting soon');

  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);

  if (days > 0) {
    return qT(`${days}天${hours}小时后重置`, `Resets in ${days}d ${hours}h`);
  }
  if (hours > 0) {
    return qT(`${hours}小时${mins}分后重置`, `Resets in ${hours}h ${mins}m`);
  }
  return qT(`${Math.max(1, mins)}分钟后重置`, `Resets in ${Math.max(1, mins)}m`);
}

function getQuotaStatusColor(pct) {
  const colorful = isQuotaColorfulMode();
  if (pct >= 50) {
    return colorful
      ? QUOTA_TONE.successFg
      : 'color-mix(in srgb, #10b981 62%, var(--foreground))';
  }
  if (pct >= 20) {
    return colorful
      ? QUOTA_TONE.warnFg
      : 'color-mix(in srgb, #d97706 68%, var(--foreground))';
  }
  return colorful
    ? QUOTA_TONE.dangerFg
    : 'color-mix(in srgb, #ef4444 74%, var(--foreground))';
}

function normalizeQuotaGroups(summaryResp, userStatusResp) {
  const groups = [];
  const rawGroups = summaryResp?.response?.groups || [];

  if (Array.isArray(rawGroups) && rawGroups.length > 0) {
    for (const g of rawGroups) {
      const nameRaw = String(g.displayName || '');
      if (/argon/i.test(nameRaw)) continue;
      const isGemini = /gemini/i.test(nameRaw);
      const id = isGemini ? 'gemini' : 'third-party';
      const nowMs = Date.now();
      const buckets = (g.buckets || []).map((b) => {
        const frac =
          b.remaining?.case === 'remainingFraction'
            ? Number(b.remaining.value)
            : typeof b.remainingFraction === 'number'
            ? b.remainingFraction
            : 0;
        let pct = Math.max(0, Math.min(100, Math.round(frac * 10000) / 100));
        const rawResetMs = parseTimestampMs(b.resetTime);
        const hasActiveReset = Boolean((b.description && String(b.description).trim()) || pct < 100);
        let resetMs = hasActiveReset ? rawResetMs : 0;
        if (resetMs > 0 && resetMs <= nowMs) {
          pct = 100;
          resetMs = 0;
        }
        const win = String(b.window || '');
        return {
          bucketId: b.bucketId || win,
          window: win,
          isFiveHour: win === '5h' || /5h|five/i.test(b.bucketId || b.displayName || ''),
          pct,
          resetMs
        };
      });

      // Sort weekly bucket first (top/left), then 5h bucket (bottom/right)
      buckets.sort((a, b) => (a.isFiveHour === b.isFiveHour ? 0 : a.isFiveHour ? 1 : -1));
      const bindingPct = buckets.length > 0 ? Math.min(...buckets.map((b) => b.pct)) : 100;

      groups.push({
        id,
        zhTitle: isGemini ? 'Gemini 模型池' : 'Claude / GPT 模型池',
        enTitle: isGemini ? 'Gemini Pool' : 'Claude & GPT Pool',
        bindingPct,
        buckets
      });
    }
    return groups;
  }

  // Fallback via getUserStatus clientModelConfigs
  const configs = userStatusResp?.userStatus?.cascadeModelConfigData?.clientModelConfigs || [];
  const geminiCfg = configs.find((c) => /gemini/i.test(c.label || '') && c.quotaInfo);
  const claudeCfg = configs.find((c) => /claude|gpt/i.test(c.label || '') && c.quotaInfo);

  for (const [id, cfg, zhTitle, enTitle] of [
    ['gemini', geminiCfg, 'Gemini 模型池', 'Gemini Pool'],
    ['third-party', claudeCfg, 'Claude / GPT 模型池', 'Claude & GPT Pool']
  ]) {
    if (!cfg || !cfg.quotaInfo) continue;
    const nowMs = Date.now();
    let pct = Math.max(
      0,
      Math.min(100, Math.round((Number(cfg.quotaInfo.remainingFraction) || 0) * 10000) / 100)
    );
    const rawResetMs = parseTimestampMs(cfg.quotaInfo.resetTime);
    const isWeeklyFallback = rawResetMs > nowMs + (5 * 3600 + 600) * 1000;
    let resetMs = pct < 100 ? rawResetMs : 0;
    if (resetMs > 0 && resetMs <= nowMs) {
      pct = 100;
      resetMs = 0;
    }
    groups.push({
      id,
      zhTitle,
      enTitle,
      bindingPct: pct,
      buckets: [
        {
          bucketId: `${id}-${isWeeklyFallback ? 'weekly' : '5h'}`,
          window: isWeeklyFallback ? 'weekly' : '5h',
          isFiveHour: !isWeeklyFallback,
          pct,
          resetMs
        }
      ]
    });
  }
  return groups;
}

async function fetchQuotaViaConnectRpc(force = false) {
  if (typeof fetch !== 'function') return [];
  const rawCsrf = window.__APP_CONFIG__ && window.__APP_CONFIG__.csrfToken;
  const csrf = typeof rawCsrf === 'string' ? rawCsrf.trim() : '';
  const headers = {
    'content-type': 'application/json',
    'connect-protocol-version': '1'
  };
  if (csrf) {
    headers['x-codeium-csrf-token'] = csrf;
  }

  let summaryResp = null;
  let authBlocked = false;
  try {
    const r = await fetch(
      '/exa.language_server_pb.LanguageServerService/RetrieveUserQuotaSummary',
      {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify(force ? { forceRefresh: true } : {})
      }
    );
    if (r && r.ok) {
      summaryResp = await r.json().catch(() => null);
    } else if (r && (r.status === 401 || r.status === 403)) {
      authBlocked = true;
    }
  } catch {}

  let userStatusResp = null;
  if (!authBlocked && !summaryResp?.response?.groups?.length) {
    try {
      const r2 = await fetch('/exa.language_server_pb.LanguageServerService/GetUserStatus', {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: '{}'
      });
      if (r2 && r2.ok) {
        userStatusResp = await r2.json().catch(() => null);
        if (userStatusResp?.userStatus) {
          window.__AGYPLUS_LAST_USER_STATUS__ = userStatusResp.userStatus;
        }
      }
    } catch {}
  }

  return normalizeQuotaGroups(summaryResp, userStatusResp);
}

function resolveCurrentHostEmail(userStatusResp = null) {
  const fromResp = String(userStatusResp?.userStatus?.email || '').trim();
  if (fromResp) return fromResp.toLowerCase();
  try {
    const svc = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : null;
    const st = svc?.store?.getState?.();
    const u =
      (st && st.userStatus && (st.userStatus.email ? st.userStatus : st.userStatus.userStatus)) ||
      null;
    if (u?.email) return String(u.email).trim().toLowerCase();
  } catch {}
  return '';
}

function isOfficialQuotaRefresherFn(fn) {
  if (typeof fn !== 'function' || fn.length > 2) return false;
  try {
    const src = Function.prototype.toString.call(fn);
    return (
      src.length < 950 &&
      src.includes('retrieveUserQuotaSummary') &&
      (src.includes('5E3') || src.includes('5e3') || src.includes('forceRefresh')) &&
      !src.includes('useState') &&
      !src.includes('useEffect') &&
      !src.includes('jsx')
    );
  } catch {
    return false;
  }
}

function findOfficialQuotaRefresher() {
  if (typeof cachedOfficialQuotaRefresher === 'function') return cachedOfficialQuotaRefresher;
  for (const hintKey of ['i$b', 'E6b', 'x5b']) {
    try {
      const hinted = window[hintKey];
      if (isOfficialQuotaRefresherFn(hinted)) {
        cachedOfficialQuotaRefresher = hinted;
        return hinted;
      }
    } catch {}
  }
  try {
    const keys = Object.keys(window);
    for (let i = 0; i < keys.length; i += 1) {
      const k = keys[i];
      if (!k || /^\d+$/.test(k) || k.length > 6 || k.startsWith('__')) continue;
      let fn = null;
      try {
        fn = window[k];
      } catch {
        continue;
      }
      if (isOfficialQuotaRefresherFn(fn)) {
        cachedOfficialQuotaRefresher = fn;
        return fn;
      }
    }
  } catch {}
  return null;
}

ctx.refreshOfficialModelSelectorQuota = async function refreshOfficialModelSelectorQuota(force = true) {
  const refresher = findOfficialQuotaRefresher();
  try {
    // Only clear legacy plain-object quota caches; never touch live function exports (e.g. VY/WY Redux selectors in 2.32.1)
    for (const cacheKey of ['QZ', 'RZ']) {
      if (
        cacheKey in window &&
        typeof window[cacheKey] === 'object' &&
        window[cacheKey] !== null &&
        !(window[cacheKey] instanceof Set) &&
        !(window[cacheKey] instanceof Map)
      ) {
        window[cacheKey] = undefined;
      }
    }
    for (const tsKey of ['u5b', 'B6b', 'c6b']) {
      if (tsKey in window && typeof window[tsKey] === 'number') {
        window[tsKey] = 0;
      }
    }
    if (typeof refresher === 'function') {
      const src = Function.prototype.toString.call(refresher);
      const tsMatch = src.match(
        /Date\.now\(\)\s*-\s*(?:[A-Za-z_$][\w$]*\.)?([A-Za-z_$][A-Za-z0-9_$]{0,5})\s*(?:>|<=|<|>=)\s*5[eE]3/
      );
      if (tsMatch && tsMatch[1] in window && typeof window[tsMatch[1]] === 'number') {
        window[tsMatch[1]] = 0;
      }
    }
  } catch {}
  const svc = getQuotaAgentService();
  if (svc && typeof refresher === 'function') {
    try {
      return await refresher(svc, Boolean(force));
    } catch {}
  }
  return null;
};

function clampQuotaPopoverToViewport(card) {
  if (!card || !card.isConnected || typeof card.getBoundingClientRect !== 'function') return;
  const vh = window.innerHeight || 768;
  const vw = window.innerWidth || 1024;
  const cRect = card.getBoundingClientRect();
  if (cRect.top < 12) {
    card.style.bottom = '';
    card.style.top = '12px';
  } else if (cRect.bottom > vh - 12) {
    card.style.top = '';
    card.style.bottom = '12px';
  }
  if (cRect.right > vw - 12) {
    card.style.left = `${Math.max(12, vw - cRect.width - 12)}px`;
  }
}

ctx.syncOpenQuotaPopover = function syncOpenQuotaPopover() {
  const popBody = document.querySelector(
    `[data-agyplus-ext="${QUOTA_POPOVER_ATTR}"] [data-agyplus-role="quota-popover-body"]`
  );
  if (!popBody) return;
  const highlightId = popBody.getAttribute('data-agyplus-highlight-group') || 'gemini';
  if (quotaCache && Array.isArray(quotaCache.groups)) {
    popBody.innerHTML = buildQuotaRowsHtml(quotaCache.groups, highlightId);
  } else if (quotaFetchInFlight) {
    popBody.innerHTML = `<div style="padding:12px 4px;color:var(--muted-foreground);text-align:center;">${qT(
      '正在读取实时配额…',
      'Loading live quota…'
    )}</div>`;
  } else {
    popBody.innerHTML = buildQuotaRowsHtml([], highlightId);
  }
  const card = popBody.parentElement;
  if (card) clampQuotaPopoverToViewport(card);
};

ctx.invalidateAllQuotaCaches = async function invalidateAllQuotaCaches(
  fetchFresh = false,
  expectedEmail = ''
) {
  quotaGeneration += 1;
  quotaCache = null;
  quotaCacheAt = 0;
  quotaFetchInFlight = null;
  quotaInFlightForced = false;
  quotaProbeFailed = false;

  ctx.syncAllComposerQuotaPills?.();
  ctx.syncOpenQuotaPopover?.();
  ctx.syncPopoverActiveQuotaSlot?.();

  const officialPromise = ctx.refreshOfficialModelSelectorQuota(true);
  if (fetchFresh) {
    const [freshData] = await Promise.all([
      ctx.fetchQuotaData(true, expectedEmail),
      officialPromise.catch(() => null)
    ]);
    return freshData;
  }
  officialPromise.catch(() => {});
  return null;
};

ctx.fetchQuotaData = async function fetchQuotaData(force = false, expectedEmail = '') {
  const now = Date.now();
  const curHostEmail = String(expectedEmail || resolveCurrentHostEmail() || '')
    .trim()
    .toLowerCase();
  const accountMismatch = Boolean(
    curHostEmail && quotaCache?.accountEmail && quotaCache.accountEmail !== curHostEmail
  );

  if (!force && !accountMismatch && quotaCache && now - quotaCacheAt < QUOTA_CACHE_TTL_MS) {
    return quotaCache;
  }
  if (quotaFetchInFlight && !accountMismatch && (!force || quotaInFlightForced)) {
    return quotaFetchInFlight;
  }

  if (accountMismatch) {
    quotaGeneration += 1;
    quotaCache = null;
    quotaCacheAt = 0;
  }

  const reqGen = quotaGeneration;
  const effectiveForce = Boolean(force || accountMismatch);
  quotaInFlightForced = effectiveForce;

  const flight = (async () => {
    try {
      let groups = [];
      let resolvedEmail = curHostEmail;
      let latestUserStatusResp = null;

      // Primary path: React fiber agentService (uses host transport; works without renderer CSRF token)
      const svc = getQuotaAgentService();
      if (svc) {
        let summaryResp = null;
        if (typeof svc.retrieveUserQuotaSummary === 'function') {
          try {
            summaryResp = await svc.retrieveUserQuotaSummary(
              effectiveForce ? { forceRefresh: true } : {}
            );
          } catch {}
        }
        if (!summaryResp?.response?.groups?.length && typeof svc.getUserStatus === 'function') {
          try {
            latestUserStatusResp = await svc.getUserStatus({});
            if (latestUserStatusResp?.userStatus) {
              window.__AGYPLUS_LAST_USER_STATUS__ = latestUserStatusResp.userStatus;
            }
          } catch {}
        }
        if (!resolvedEmail) {
          resolvedEmail = resolveCurrentHostEmail(latestUserStatusResp);
        }
        groups = normalizeQuotaGroups(summaryResp, latestUserStatusResp);
      }

      // Fallback path: same-origin Connect RPC (sends session cookies; CSRF header optional)
      if (!groups || groups.length === 0) {
        groups = await fetchQuotaViaConnectRpc(effectiveForce);
      }

      if (reqGen !== quotaGeneration) {
        return quotaCache;
      }

      if (!resolvedEmail) {
        resolvedEmail = resolveCurrentHostEmail(latestUserStatusResp);
      }

      if (groups && groups.length > 0) {
        recordQuotaHistorySnapshot(resolvedEmail || '', groups);
        quotaCache = {
          groups,
          credits: extractUserStatusCredits(latestUserStatusResp),
          updatedAt: Date.now(),
          accountEmail: resolvedEmail || ''
        };
        quotaCacheAt = Date.now();
        quotaProbeFailed = false;
        if (resolvedEmail && typeof ctx.syncLiveQuotaToVault === 'function') {
          try {
            ctx.syncLiveQuotaToVault(quotaCache);
          } catch {}
        }
      } else if (!quotaCache) {
        quotaProbeFailed = true;
      }
      return quotaCache;
    } catch {
      if (reqGen === quotaGeneration && !quotaCache) {
        quotaProbeFailed = true;
      }
      return quotaCache;
    } finally {
      if (reqGen === quotaGeneration && quotaFetchInFlight === flight) {
        quotaFetchInFlight = null;
        quotaInFlightForced = false;
      }
    }
  })();

  quotaFetchInFlight = flight;
  const data = await flight;
  if (reqGen === quotaGeneration) {
    ctx.syncAllComposerQuotaPills?.();
    ctx.syncOpenQuotaPopover?.();
    ctx.syncPopoverActiveQuotaSlot?.();
  }
  return data;
};

function detectModelGroupId(modelText) {
  const s = String(modelText || '').toLowerCase();
  if (/claude|opus|sonnet|haiku|gpt/.test(s)) return 'third-party';
  return 'gemini';
}

function resolveBindingBucket(group) {
  const buckets = Array.isArray(group?.buckets) ? group.buckets : [];
  if (buckets.length === 0) return null;
  const bWeek = buckets.find((b) => !b.isFiveHour) || null;
  const b5h = buckets.find((b) => b.isFiveHour) || null;
  if (bWeek && b5h) {
    if (bWeek.pct <= 0) return bWeek;
    if (b5h.pct <= 0) return b5h;
    if (Math.round(bWeek.pct) < Math.round(b5h.pct)) return bWeek;
    return b5h;
  }
  return b5h || bWeek || buckets[0];
}

function buildQuotaPillTooltip(matchedGroup, bindingBucket) {
  const poolName = qT(matchedGroup.zhTitle, matchedGroup.enTitle);
  const buckets = Array.isArray(matchedGroup.buckets) ? matchedGroup.buckets : [];
  const bWeek = buckets.find((b) => !b.isFiveHour) || null;
  const b5h = buckets.find((b) => b.isFiveHour) || null;

  const fmtRow = (b, zhLabel, enLabel) => {
    const p = Math.round(b.pct);
    const rst = formatResetCountdown(b.resetMs);
    const mark = b === bindingBucket ? '▸ ' : '   ';
    return `${mark}${qT(zhLabel, enLabel)}: ${p}%${rst ? ` (${rst})` : ''}`;
  };

  if (bWeek && b5h) {
    return [
      poolName,
      fmtRow(bWeek, '周度限额', 'Weekly'),
      fmtRow(b5h, '5小时限额', '5h Window')
    ].join('\n');
  }

  const active = bindingBucket || b5h || bWeek || buckets[0];
  if (!active) return poolName;
  const label = active.isFiveHour ? qT('5小时限额', '5h Window') : qT('周度限额', 'Weekly');
  const rst = formatResetCountdown(active.resetMs);
  return `${poolName} · ${label}: ${Math.round(active.pct)}%${rst ? ` (${rst})` : ''}`;
}

function formatCreditPair(entry) {
  if (!entry || !Number.isFinite(entry.available)) return '';
  const availStr = Math.round(entry.available).toLocaleString();
  if (entry.total && Number.isFinite(entry.total) && entry.total > 0) {
    return `${availStr} / ${Math.round(entry.total).toLocaleString()}`;
  }
  return availStr;
}

function buildAiCreditsRowHtml() {
  const credits = quotaCache?.credits || extractUserStatusCredits();
  if (!credits) return '';

  let valueText = '';
  let subParts = [];
  if (credits.available) {
    valueText = formatCreditPair(credits.available);
  }
  if (credits.prompt) {
    subParts.push(`Prompt ${formatCreditPair(credits.prompt)}`);
  }
  if (credits.flow) {
    subParts.push(`Flow ${formatCreditPair(credits.flow)}`);
  }
  if (!valueText && subParts.length > 0) {
    valueText = subParts.join(' · ');
    subParts = [];
  }
  if (!valueText) return '';

  const colorful = isQuotaColorfulMode();
  const valColor = colorful ? QUOTA_TONE.infoFg : 'var(--foreground)';
  const tipAttr = subParts.length > 0 ? ` title="${qEsc(subParts.join(' · '))}"` : '';
  return `<div data-agyplus-role="quota-ai-credits-row"${tipAttr} style="padding:7px 10px;border-radius:10px;border:1px solid var(--border);background:rgba(148,163,184,0.04);display:flex;align-items:center;justify-content:space-between;gap:8px;"><span style="font-size:11.5px;font-weight:600;color:var(--foreground);">${qEsc(
    qT('AI 积分 (Credits)', 'AI Credits')
  )}</span><span style="font-size:11.5px;font-weight:600;color:${valColor};font-variant-numeric:tabular-nums;white-space:nowrap;">${qEsc(
    valueText
  )}</span></div>`;
}

function buildQuotaRowsHtml(groups, highlightGroupId) {
  if (!groups || groups.length === 0) {
    return `<div style="padding:8px 4px;color:var(--muted-foreground);font-size:12px;text-align:center;">${qT(
      '暂无配额数据（请确认账号已登录）',
      'No quota data available'
    )}</div>`;
  }

  const colorful = isQuotaColorfulMode();
  const poolsHtml = groups
    .map((g) => {
      const isCurrent = g.id === highlightGroupId;
      const title = qT(g.zhTitle, g.enTitle);
      const forecastStr = estimatePoolBurnForecast(quotaCache?.accountEmail, g);
      const forecastBg = colorful ? QUOTA_TONE.warnBg : 'var(--secondary)';
      const forecastFg = colorful ? QUOTA_TONE.warnFg : 'var(--muted-foreground)';
      const forecastHtml = forecastStr
        ? `<span data-agyplus-role="quota-burn-forecast" style="font-size:10px;padding:1px 5px;border-radius:4px;background:${forecastBg};color:${forecastFg};font-weight:500;font-variant-numeric:tabular-nums;">${qEsc(
            forecastStr
          )}</span>`
        : '';
      const badgeBg = colorful ? QUOTA_TONE.accentBg : 'var(--secondary)';
      const badgeFg = colorful ? QUOTA_TONE.accentFg : 'var(--foreground)';
      const badgeHtml = isCurrent
        ? `<span style="font-size:10px;padding:1px 5px;border-radius:4px;background:${badgeBg};color:${badgeFg};font-weight:500;">${qT(
            '当前模型',
            'Active'
          )}</span>`
        : '';
      const headerRight =
        forecastHtml || badgeHtml
          ? `<span style="display:inline-flex;align-items:center;gap:4px;flex-shrink:0;">${forecastHtml}${badgeHtml}</span>`
          : '';

      const bindingBucket = resolveBindingBucket(g);
      const sortedBuckets = [...(g.buckets || [])].sort((a, b) =>
        a.isFiveHour === b.isFiveHour ? 0 : a.isFiveHour ? 1 : -1
      );
      const weeklyBucket = sortedBuckets.find((b) => !b.isFiveHour) || null;
      const bucketHtml = sortedBuckets
        .map((b) => {
          const isBinding = sortedBuckets.length > 1 && b === bindingBucket;
          const blockedByWeek = Boolean(
            b.isFiveHour && weeklyBucket && weeklyBucket.pct <= 0 && b.pct > 0
          );
          const label = b.isFiveHour ? qT('5小时限额', '5h Window') : qT('周度限额', 'Weekly');
          const color = getQuotaStatusColor(b.pct);
          const resetStr = formatResetCountdown(b.resetMs);
          const pctStr = `${Math.round(b.pct)}%`;
          const labelStyle = isBinding
            ? 'color:var(--foreground);font-weight:500;'
            : 'color:var(--muted-foreground);';
          const bindingDotHtml = isBinding
            ? `<span aria-hidden="true" style="width:5px;height:5px;border-radius:9999px;background:${color};display:inline-block;flex-shrink:0;"></span>`
            : '';
          const rowAttr = blockedByWeek
            ? ` title="${qEsc(qT('受周度限额 0% 限制', 'Blocked by 0% weekly limit'))}"`
            : '';
          const rowOpacity = blockedByWeek ? 'opacity:0.52;' : '';
          return `<div${rowAttr} style="display:flex;flex-direction:column;gap:4px;${rowOpacity}"><div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;"><span style="display:inline-flex;align-items:center;gap:5px;${labelStyle}">${bindingDotHtml}<span>${label}</span></span><span style="display:inline-flex;align-items:center;gap:6px;"><span style="color:var(--muted-foreground);font-size:10px;">${resetStr}</span><span style="font-variant-numeric:tabular-nums;font-weight:600;color:${color};min-width:32px;text-align:right;">${pctStr}</span></span></div><div style="width:100%;height:5px;border-radius:9999px;background:rgba(148,163,184,0.18);overflow:hidden;"><div style="width:${Math.max(
            2,
            b.pct
          )}%;height:100%;border-radius:9999px;background:${color};transition:width 240ms ease;"></div></div></div>`;
        })
        .join('');

      const cardBorder = isCurrent
        ? colorful
          ? QUOTA_TONE.accentBorder
          : 'color-mix(in srgb, var(--foreground) 22%, var(--border))'
        : 'var(--border)';
      const cardBg = isCurrent
        ? colorful
          ? QUOTA_TONE.accentCardBg
          : 'color-mix(in srgb, var(--secondary) 55%, transparent)'
        : 'rgba(148,163,184,0.04)';
      return `<div style="padding:8px 10px;border-radius:10px;border:1px solid ${cardBorder};background:${cardBg};display:flex;flex-direction:column;gap:7px;"><div style="display:flex;align-items:center;justify-content:space-between;gap:6px;"><span style="font-size:12px;font-weight:600;color:var(--foreground);">${qEsc(
        title
      )}</span>${headerRight}</div>${bucketHtml}</div>`;
    })
    .join('');

  return `${poolsHtml}${buildAiCreditsRowHtml()}`;
}

ctx.closeQuotaPopover = function closeQuotaPopover() {
  if (quotaPopoverEscHandler && typeof window.removeEventListener === 'function') {
    window.removeEventListener('keydown', quotaPopoverEscHandler, true);
    quotaPopoverEscHandler = null;
  }
  document.querySelectorAll(`[data-agyplus-ext="${QUOTA_POPOVER_ATTR}"]`).forEach((el) => el.remove());
};

ctx.openQuotaPopover = function openQuotaPopover(anchorEl, activeModelName = '') {
  ctx.closeQuotaPopover();
  const highlightId = detectModelGroupId(activeModelName);

  const overlay = document.createElement('div');
  overlay.setAttribute('data-agyplus-ext', QUOTA_POPOVER_ATTR);
  overlay.setAttribute('data-popover-popup', 'true');
  overlay.setAttribute('translate', 'no');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:5120;-webkit-app-region:no-drag;';

  const card = document.createElement('div');
  card.setAttribute('role', 'dialog');
  card.setAttribute('data-browser-occluder', 'true');
  card.className = 'bg-background text-foreground rounded-xl border border-border shadow-2xl select-none';
  card.style.cssText =
    'position:fixed;width:292px;max-height:calc(100vh - 24px);overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:10px;font-size:12px;z-index:5121;box-shadow:0 16px 38px -10px rgba(0,0,0,0.28);';

  const vw = window.innerWidth || 1024;
  const vh = window.innerHeight || 768;
  const rect = anchorEl
    ? anchorEl.getBoundingClientRect()
    : { left: 120, top: vh - 80 };
  const bottomPx = Math.max(12, Math.min(vh - 64, vh - rect.top + 8));
  const leftPx = Math.max(12, Math.min(vw - 304, rect.left));
  card.style.bottom = `${bottomPx}px`;
  card.style.left = `${leftPx}px`;

  const header = document.createElement('div');
  header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0;';

  const titleSpan = document.createElement('span');
  titleSpan.style.cssText = 'font-size:13px;font-weight:600;color:var(--foreground);';
  titleSpan.textContent = qT('模型配额', 'Model Quotas');

  const refreshTip = qT('立即刷新配额', 'Refresh quota now');
  const refreshBtn = document.createElement('button');
  refreshBtn.type = 'button';
  refreshBtn.setAttribute('aria-label', refreshTip);
  bindQuotaTooltip(refreshBtn, refreshTip);
  refreshBtn.className =
    'inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer border-none bg-transparent outline-none transition-colors';
  refreshBtn.style.cssText = 'width:24px;height:24px;';
  refreshBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>`;

  const curHostEmail = resolveCurrentHostEmail();
  const cacheMatchesHost =
    Boolean(quotaCache) &&
    (!curHostEmail || !quotaCache.accountEmail || quotaCache.accountEmail === curHostEmail);

  const body = document.createElement('div');
  body.setAttribute('data-agyplus-role', 'quota-popover-body');
  body.setAttribute('data-agyplus-highlight-group', highlightId);
  body.style.cssText = 'display:flex;flex-direction:column;gap:8px;';
  body.innerHTML = cacheMatchesHost
    ? buildQuotaRowsHtml(quotaCache.groups, highlightId)
    : `<div style="padding:12px 4px;color:var(--muted-foreground);text-align:center;">${qT(
        '正在读取实时配额…',
        'Loading live quota…'
      )}</div>`;

  let refreshSpinAnim = null;
  const setRefreshingSpin = (spinning) => {
    const svg = refreshBtn.querySelector('svg');
    if (refreshSpinAnim) {
      try {
        refreshSpinAnim.cancel();
      } catch {}
      refreshSpinAnim = null;
    }
    if (!svg) return;
    if (spinning) {
      if (typeof svg.animate === 'function') {
        try {
          refreshSpinAnim = svg.animate(
            [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
            { duration: 750, iterations: Infinity, easing: 'linear' }
          );
          return;
        } catch {}
      }
      svg.setAttribute('data-agyplus-spinning', '1');
    } else {
      svg.removeAttribute('data-agyplus-spinning');
    }
  };

  const doRefresh = async (force) => {
    setRefreshingSpin(true);
    try {
      const data = await ctx.fetchQuotaData(force);
      if (body.isConnected) {
        body.innerHTML = buildQuotaRowsHtml(data?.groups || [], highlightId);
        clampQuotaPopoverToViewport(card);
      }
    } finally {
      setRefreshingSpin(false);
    }
  };

  refreshBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    doRefresh(true);
  });

  header.appendChild(titleSpan);
  header.appendChild(refreshBtn);
  card.appendChild(header);
  card.appendChild(body);
  overlay.appendChild(card);

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) ctx.closeQuotaPopover();
  });

  quotaPopoverEscHandler = (e) => {
    if (e && e.key === 'Escape') {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
      ctx.closeQuotaPopover();
    }
  };
  if (typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', quotaPopoverEscHandler, true);
  }

  document.body.appendChild(overlay);
  clampQuotaPopoverToViewport(card);
  doRefresh(!cacheMatchesHost);
};

ctx.getCachedQuotaData = function getCachedQuotaData() {
  return quotaCache;
};

function formatCompactRingReset(resetMs) {
  const ts = Number(resetMs);
  if (!ts || ts <= 0 || Number.isNaN(ts)) return '--';
  const diffSec = Math.max(0, Math.floor((ts - Date.now()) / 1000));
  if (diffSec <= 0) return '0m';
  const d = Math.floor(diffSec / 86400);
  const h = Math.floor((diffSec % 86400) / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${Math.max(1, m)}m`;
}

// Also render compact quota section inside AGY+ Account Switcher Popover (legacy/web fallback)
ctx.renderMiniQuotaSection = function renderMiniQuotaSection(containerEl) {
  if (!containerEl) return;
  containerEl.style.cssText = 'padding:7px 12px;border-bottom:1px solid var(--border);';

  const renderRing = (label, b) => {
    const hasVal = Boolean(b && typeof b.pct === 'number' && !Number.isNaN(b.pct));
    const clamped = hasVal ? Math.max(0, Math.min(100, b.pct)) : 0;
    const color = hasVal ? getQuotaStatusColor(clamped) : 'rgba(148,163,184,0.45)';
    const r = 5.6;
    const circ = 2 * Math.PI * r;
    const dash = (clamped / 100) * circ;
    const disp = hasVal ? `${Math.round(clamped)}%` : '--';
    const resetStr = formatCompactRingReset(b && b.resetMs);
    return `<span data-agyplus-role="quota-ring-unit" style="display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:48px;flex-shrink:0;font-variant-numeric:tabular-nums;"><span data-agyplus-role="quota-ring-top" style="display:inline-flex;align-items:center;justify-content:center;gap:2.5px;font-size:10px;line-height:14px;white-space:nowrap;"><svg width="14" height="14" viewBox="0 0 14 14" style="transform:rotate(-90deg);flex-shrink:0;"><circle cx="7" cy="7" r="${r}" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="2"/><circle cx="7" cy="7" r="${r}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-dasharray="${dash.toFixed(
      2
    )} ${circ.toFixed(
      2
    )}"/></svg><span style="color:var(--muted-foreground);">${label}</span><strong style="color:${color};font-weight:600;">${disp}</strong></span><span data-agyplus-role="quota-ring-reset" style="font-size:9.5px;line-height:12px;color:var(--muted-foreground);opacity:0.8;white-space:nowrap;">${resetStr}</span></span>`;
  };

  const render = (data, isFinal = false) => {
    if (!containerEl.isConnected) return;
    if (!data || !data.groups || data.groups.length === 0) {
      if (isFinal || quotaProbeFailed) {
        const prev = containerEl.previousElementSibling;
        const hasNext = Boolean(containerEl.nextElementSibling);
        containerEl.remove();
        if (!hasNext && prev) {
          prev.classList.remove('border-b', 'border-border');
          prev.style.borderBottom = 'none';
        }
        return;
      }
      containerEl.innerHTML = `<div style="font-size:11px;color:var(--muted-foreground);">${qT(
        '正在获取模型配额…',
        'Loading model quota…'
      )}</div>`;
      return;
    }
    const gem = data.groups.find((g) => g.id === 'gemini') || null;
    const cld =
      data.groups.find(
        (g) => g.id === 'third-party' || /claude|gpt/i.test(g.zhTitle || g.enTitle || '')
      ) || null;
    const renderPool = (title, g) => {
      const bWeek =
        g && Array.isArray(g.buckets) ? g.buckets.find((b) => !b.isFiveHour) || null : null;
      const b5h =
        g && Array.isArray(g.buckets) ? g.buckets.find((b) => b.isFiveHour) || null : null;
      return `<div style="display:flex;align-items:center;justify-content:space-between;gap:4px;min-width:0;"><span style="font-size:10.5px;font-weight:600;color:var(--foreground);white-space:nowrap;flex-shrink:0;">${title}</span><span style="display:inline-flex;align-items:center;gap:5px;flex-shrink:0;">${renderRing(
        qT('周', 'W'),
        bWeek
      )}${renderRing('5h', b5h)}</span></div>`;
    };
    containerEl.innerHTML = `<div data-agyplus-role="quota-rings-row" style="display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:7px;width:100%;min-width:0;">${renderPool(
      'Gemini',
      gem
    )}<span style="width:1px;height:22px;background:var(--border);flex-shrink:0;"></span>${renderPool(
      'Claude',
      cld
    )}</div>`;
  };

  render(quotaCache, false);
  ctx.fetchQuotaData(!quotaCache).then((d) => render(d, true));
};

function isQuotaCollapsedFloatingCard(cardEl) {
  if (!cardEl) return false;
  if (typeof ctx.isCollapsedFloatingComposerCard === 'function') {
    return ctx.isCollapsedFloatingComposerCard(cardEl);
  }
  return Boolean(
    typeof cardEl.closest === 'function' &&
      cardEl.closest('[data-testid="aux-pane-floating-composer"][data-mode="collapsed"]')
  );
}

function isQuotaFloatingCard(cardEl) {
  if (!cardEl) return false;
  if (typeof ctx.isFloatingComposerCard === 'function') {
    return ctx.isFloatingComposerCard(cardEl);
  }
  return Boolean(
    typeof cardEl.closest === 'function' &&
      cardEl.closest('[data-testid="aux-pane-floating-composer"]')
  );
}

function syncSingleComposerQuotaPill(cardEl) {
  if (!cardEl || isQuotaCollapsedFloatingCard(cardEl)) {
    if (cardEl && typeof cardEl.querySelectorAll === 'function') {
      cardEl
        .querySelectorAll(
          `[data-agyplus-ext="${QUOTA_PILL_ATTR}"], [data-agyplus-ext="${QUOTA_SWITCH_BANNER_ATTR}"]`
        )
        .forEach((el) => el.remove());
    }
    return;
  }
  const footer = cardEl.querySelector('.agy-composer-footer');
  if (!footer || !footer.firstElementChild) return;

  const isFloating = isQuotaFloatingCard(cardEl);
  const footerWidth =
    typeof footer.getBoundingClientRect === 'function'
      ? Math.round(footer.getBoundingClientRect().width || 0)
      : 0;
  const hideForUltraNarrow = footerWidth > 0 && footerWidth < 400;
  const compactMode = isFloating || (footerWidth > 0 && footerWidth < 580);

  const leftGroup = footer.firstElementChild;
  const modelBtn = leftGroup.querySelector(
    '[data-testid="model-selector-trigger"], button[aria-label*="模型"], button[aria-label*="model" i]'
  );

  const activeModelName = modelBtn ? String(modelBtn.textContent || '').trim() : '';
  const groupId = detectModelGroupId(activeModelName);
  const matchedGroup =
    quotaCache?.groups?.find((g) => g.id === groupId) || quotaCache?.groups?.[0] || null;

  let pill = leftGroup.querySelector(`[data-agyplus-ext="${QUOTA_PILL_ATTR}"]`);
  if (!matchedGroup && quotaProbeFailed) {
    if (pill) pill.remove();
    return;
  }

  if (!pill) {
    pill = document.createElement('button');
    pill.type = 'button';
    pill.setAttribute('data-agyplus-ext', QUOTA_PILL_ATTR);
    pill.setAttribute('translate', 'no');
    pill.className =
      'flex items-center h-7 gap-1 rounded-full px-1.5 text-xs text-secondary-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer border-none bg-transparent outline-none select-none shrink-0 tabular-nums';

    pill.addEventListener('mousedown', (e) => e.preventDefault());
    pill.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const existing = document.querySelector(`[data-agyplus-ext="${QUOTA_POPOVER_ATTR}"]`);
      if (existing) {
        ctx.closeQuotaPopover();
      } else {
        const curModel =
          leftGroup.querySelector('[data-testid="model-selector-trigger"]')?.textContent || '';
        ctx.openQuotaPopover(pill, curModel);
      }
    });
    leftGroup.appendChild(pill);
  }

  const nextDisplay = hideForUltraNarrow ? 'none' : '';
  if (pill.style.display !== nextDisplay) {
    pill.style.display = nextDisplay;
  }
  const nextPillCls = compactMode
    ? 'flex items-center h-7 gap-1 rounded-full px-1 text-xs text-secondary-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer border-none bg-transparent outline-none select-none shrink-0 tabular-nums'
    : 'flex items-center h-7 gap-1 rounded-full px-1.5 text-xs text-secondary-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer border-none bg-transparent outline-none select-none shrink-0 tabular-nums';
  if (pill.className !== nextPillCls) {
    pill.className = nextPillCls;
  }

  if (!matchedGroup) {
    if (pill.getAttribute('data-agyplus-sig') !== 'loading') {
      pill.setAttribute('data-agyplus-sig', 'loading');
      pill.innerHTML = `<span style="width:6px;height:6px;border-radius:9999px;background:rgba(148,163,184,0.5);display:inline-block;"></span><span data-agyplus-part="quota-val" style="opacity:0.65;">--%</span>`;
    }
    bindQuotaTooltip(pill, qT('点击查看实时模型配额', 'Click to view model quota'));
    return;
  }

  const bindingBucket = resolveBindingBucket(matchedGroup);
  const isWeeklyBinding = Boolean(bindingBucket && !bindingBucket.isFiveHour);
  const rawPct = bindingBucket ? bindingBucket.pct : matchedGroup.bindingPct;
  const pct = Math.round(rawPct);
  const color = getQuotaStatusColor(rawPct);
  const colorMode = ctx.state.colorMode || 'off';
  const periodTag = isWeeklyBinding ? qT('周', 'W') : '5h';
  const nextTitle = buildQuotaPillTooltip(matchedGroup, bindingBucket);
  const isCjkPeriod = isWeeklyBinding && ctx.state.language !== 'en-US';
  const nextSig = `v6:${quotaCache?.accountEmail || ''}:${groupId}:${
    isWeeklyBinding ? 'w' : '5h'
  }:${pct}:${ctx.state.language}:${colorMode}:${compactMode ? 'c' : 'f'}`;

  if (pill.getAttribute('data-agyplus-sig') !== nextSig) {
    pill.setAttribute('data-agyplus-sig', nextSig);
    pill.style.gap = compactMode ? '3px' : '4.5px';
    const valStyle = pct < 20 ? ` style="color:${color};font-weight:600;"` : ' style="font-weight:500;"';
    if (compactMode) {
      pill.innerHTML = `<span style="width:6px;height:6px;border-radius:9999px;background:${color};display:inline-block;flex-shrink:0;"></span><span data-agyplus-part="quota-val"${valStyle}>${pct}%</span>`;
    } else {
      const periodStyle = `font-weight:500;opacity:0.88;${
        isCjkPeriod ? 'position:relative;top:-0.06em;' : ''
      }`;
      pill.innerHTML = `<span data-agyplus-part="quota-period" style="${periodStyle}">${periodTag}</span><span style="width:6px;height:6px;border-radius:9999px;background:${color};display:inline-block;flex-shrink:0;"></span><span data-agyplus-part="quota-val"${valStyle}>${pct}%</span>`;
    }
  }
  bindQuotaTooltip(pill, nextTitle);

  syncComposerLowQuotaBanner(cardEl, groupId, matchedGroup, pct, bindingBucket);
}

const QUOTA_SWITCH_BANNER_ATTR = 'quota-switch-banner';

function syncComposerLowQuotaBanner(cardEl, groupId, matchedGroup, pct, bindingBucket = null) {
  const existing = cardEl.querySelector(`[data-agyplus-ext="${QUOTA_SWITCH_BANNER_ATTR}"]`);
  const forced = Boolean(window.__AGYPLUS_TEST_FORCE_QUOTA_BANNER__);
  if (
    ctx.hostMode === 'web' ||
    ctx.state.nativePreviewMode ||
    ctx.state.quotaSwitchBannerEnabled === false ||
    !matchedGroup ||
    (pct > 15 && !forced)
  ) {
    if (existing) existing.remove();
    return;
  }

  const rec =
    typeof ctx.getBestQuotaSwitchRecommendation === 'function'
      ? ctx.getBestQuotaSwitchRecommendation(groupId)
      : null;
  if (!rec || !rec.account) {
    if (existing) existing.remove();
    return;
  }

  const dismissedSet =
    window.__AGYPLUS_DISMISSED_QUOTA_BANNERS__ ||
    (window.__AGYPLUS_DISMISSED_QUOTA_BANNERS__ = new Set());
  const dismissKey = `${quotaCache?.accountEmail || 'cur'}:${groupId}:${rec.account.id}`;
  if (dismissedSet.has(dismissKey) && !forced) {
    if (existing) existing.remove();
    return;
  }

  const isWeekly = Boolean(bindingBucket && !bindingBucket.isFiveHour);
  const colorMode = ctx.state.colorMode || 'off';
  const sig = `${dismissKey}:${isWeekly ? 'w' : '5h'}:${pct}:${rec.poolPct}:${ctx.state.language}:${colorMode}`;
  if (existing && existing.getAttribute('data-agyplus-sig') === sig) {
    return;
  }
  if (existing) existing.remove();

  const colorful = isQuotaColorfulMode();
  const isExhausted = bindingBucket ? bindingBucket.pct <= 0 : pct <= 0;
  const accentColor = isExhausted ? QUOTA_TONE.dangerFg : QUOTA_TONE.warnFg;
  const bannerBg = isExhausted ? QUOTA_TONE.dangerBg : QUOTA_TONE.warnBg;
  const poolTitle = groupId === 'gemini' ? 'Gemini' : 'Claude / GPT';
  const periodZh = isWeekly ? '周' : '5h ';
  const periodEn = isWeekly ? 'weekly ' : '5h ';

  const banner = document.createElement('div');
  banner.setAttribute('data-agyplus-ext', QUOTA_SWITCH_BANNER_ATTR);
  banner.setAttribute('data-agyplus-ignore', '1');
  banner.setAttribute('translate', 'no');
  banner.setAttribute('data-agyplus-sig', sig);
  const isFloatingBanner = isQuotaFloatingCard(cardEl);
  banner.style.cssText = `display:flex;align-items:center;justify-content:space-between;gap:8px;${
    isFloatingBanner ? 'flex-wrap:wrap;padding:5px 8px;' : 'padding:6px 10px;'
  }border-bottom:1px solid var(--border);background:${bannerBg};border-top-left-radius:11px;border-top-right-radius:11px;font-size:11.5px;user-select:none;`;

  const left = document.createElement('div');
  left.style.cssText =
    'display:flex;align-items:center;gap:6px;min-width:0;flex:1;overflow:hidden;';

  const dot = document.createElement('span');
  dot.style.cssText = `width:6px;height:6px;border-radius:9999px;background:${accentColor};flex-shrink:0;`;

  const textSpan = document.createElement('span');
  textSpan.style.cssText =
    'color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
  textSpan.textContent = isExhausted
    ? qT(
        `${poolTitle} ${periodZh}配额已耗尽 (0%) · 推荐切换至 ${rec.displayName} (${rec.poolPct}%)`,
        `${poolTitle} ${periodEn}quota exhausted (0%) · Switch to ${rec.displayName} (${rec.poolPct}%)`
      )
    : qT(
        `${poolTitle} ${periodZh}余量仅剩 ${pct}% · 推荐切换至 ${rec.displayName} (${rec.poolPct}%)`,
        `${poolTitle} ${periodEn}at ${pct}% · Recommended: ${rec.displayName} (${rec.poolPct}%)`
      );

  left.appendChild(dot);
  left.appendChild(textSpan);

  const right = document.createElement('div');
  right.style.cssText = 'display:inline-flex;align-items:center;gap:5px;flex-shrink:0;';

  const switchTip = qT('一键热切至此账号', 'Hot-switch to this account');
  const switchBtn = document.createElement('button');
  switchBtn.type = 'button';
  switchBtn.setAttribute('data-agyplus-role', 'quota-banner-switch-btn');
  switchBtn.setAttribute('aria-label', switchTip);
  bindQuotaTooltip(switchBtn, switchTip);
  const swBorder = colorful ? QUOTA_TONE.accentBorder : 'var(--border)';
  const swBg = colorful ? QUOTA_TONE.accentBg : 'var(--secondary)';
  const swFg = colorful ? QUOTA_TONE.accentFg : 'var(--foreground)';
  switchBtn.style.cssText = `height:22px;padding:0 8px;border-radius:6px;border:1px solid ${swBorder};background:${swBg};color:${swFg};font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:4px;`;
  switchBtn.innerHTML = `${QUOTA_SWITCH_SVG}<span>${qEsc(qT('立即热切', 'Switch Now'))}</span>`;
  switchBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (typeof ctx.triggerSeamlessAccountSwitch === 'function') {
      const targetScope = ctx.vaultState?.switchScope || 'both';
      ctx.triggerSeamlessAccountSwitch(rec.account.id, targetScope);
    }
  });

  const dismissTip = qT('忽略本次提醒', 'Dismiss alert');
  const dismissBtn = document.createElement('button');
  dismissBtn.type = 'button';
  dismissBtn.setAttribute('data-agyplus-role', 'quota-banner-dismiss-btn');
  dismissBtn.setAttribute('aria-label', dismissTip);
  bindQuotaTooltip(dismissBtn, dismissTip);
  dismissBtn.style.cssText =
    'width:20px;height:20px;border-radius:5px;border:none;background:transparent;color:var(--muted-foreground);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;';
  dismissBtn.innerHTML = QUOTA_CLOSE_SVG;
  dismissBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    dismissedSet.add(dismissKey);
    banner.remove();
  });

  right.appendChild(switchBtn);
  right.appendChild(dismissBtn);
  banner.appendChild(left);
  banner.appendChild(right);
  cardEl.insertBefore(banner, cardEl.firstChild);
}

ctx.syncAllComposerQuotaPills = function syncAllComposerQuotaPills() {
  if (ctx.state.nativePreviewMode || ctx.state.quotaMonitorEnabled === false) {
    document.querySelectorAll(`[data-agyplus-ext="${QUOTA_PILL_ATTR}"]`).forEach((el) => el.remove());
    document
      .querySelectorAll(`[data-agyplus-ext="${QUOTA_SWITCH_BANNER_ATTR}"]`)
      .forEach((el) => el.remove());
    ctx.closeQuotaPopover?.();
    return;
  }
  const cards = document.querySelectorAll('.surface-composer-card');
  for (const card of cards) {
    syncSingleComposerQuotaPill(card);
  }
  if (!quotaCache && !quotaFetchInFlight && cards.length > 0) {
    ctx.fetchQuotaData(false);
  }
};

ctx.startQuotaMonitorLoop = function startQuotaMonitorLoop() {
  if (window.__AGYPLUS_QUOTA_TIMER__) {
    clearInterval(window.__AGYPLUS_QUOTA_TIMER__);
  }
  ctx.syncAllComposerQuotaPills();
  if (ctx.state.quotaMonitorEnabled !== false) {
    ctx.fetchQuotaData(false);
  }

  quotaPollTimer = setInterval(() => {
    if (ctx.state.quotaMonitorEnabled === false) return;
    const isBusy = Boolean(
      document.querySelector('[data-testid="input-cancel-button"], [data-testid="status-loading-spinner"]')
    );
    // Refresh quota gently 3.5s after an Agent turn finishes, or once every 2 minutes while visible
    if (lastObservedBusyState && !isBusy) {
      setTimeout(() => {
        if (ctx.state.quotaMonitorEnabled !== false) ctx.fetchQuotaData(true);
      }, 3500);
    } else if (!document.hidden && Date.now() - quotaCacheAt > 120000) {
      ctx.fetchQuotaData(true);
    }
    lastObservedBusyState = isBusy;
    ctx.syncAllComposerQuotaPills();
  }, 3000);

  window.__AGYPLUS_QUOTA_TIMER__ = quotaPollTimer;
};

window.__AGYPLUS_OPT_CLEANUPS__ = window.__AGYPLUS_OPT_CLEANUPS__ || [];
window.__AGYPLUS_OPT_CLEANUPS__.push(() => {
  ctx.closeQuotaPopover?.();
});
