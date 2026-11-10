const QUOTA_PILL_ATTR = 'composer-quota-pill';
const QUOTA_POPOVER_ATTR = 'quota-popover';
const QUOTA_CACHE_TTL_MS = 90000;

let quotaCache = null;
let quotaCacheAt = 0;
let quotaFetchInFlight = null;
let quotaPollTimer = null;
let lastObservedBusyState = false;

function qT(zh, en) {
  return ctx.state.language === 'en-US' ? en : zh;
}

function getQuotaAgentService() {
  if (ctx._quotaAgentSvc && typeof ctx._quotaAgentSvc.getUserStatus === 'function') {
    return ctx._quotaAgentSvc;
  }
  const rootEl =
    document.querySelector('#root, [data-testid="conversation-view"], [role="navigation"]') ||
    document.body?.firstElementChild;
  if (!rootEl) return null;

  const fk = Object.keys(rootEl).find(
    (k) => k.startsWith('__reactFiber$') || k.startsWith('__reactContainer$')
  );
  if (!fk || !rootEl[fk]) return null;

  const visited = new Set();
  const queue = [rootEl[fk]];
  let steps = 0;
  while (queue.length > 0 && steps++ < 900) {
    const n = queue.shift();
    if (!n || visited.has(n)) continue;
    visited.add(n);
    const val = n.memoizedProps?.value;
    if (val && typeof val === 'object') {
      if (typeof val.getUserStatus === 'function') {
        ctx._quotaAgentSvc = val;
        return val;
      }
      for (const sub of Object.values(val)) {
        if (sub && typeof sub === 'object' && typeof sub.getUserStatus === 'function') {
          ctx._quotaAgentSvc = sub;
          return sub;
        }
      }
    }
    if (n.child) queue.push(n.child);
    if (n.sibling) queue.push(n.sibling);
  }
  return null;
}

function parseTimestampMs(ts) {
  if (!ts) return 0;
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
  if (pct >= 50) return '#34A853';
  if (pct >= 20) return '#FBBC04';
  return '#EA4335';
}

function normalizeQuotaGroups(summaryResp, userStatusResp) {
  const groups = [];
  const rawGroups = summaryResp?.response?.groups || [];

  if (Array.isArray(rawGroups) && rawGroups.length > 0) {
    for (const g of rawGroups) {
      const nameRaw = String(g.displayName || '');
      const isGemini = /gemini/i.test(nameRaw);
      const id = isGemini ? 'gemini' : 'third-party';
      const buckets = (g.buckets || []).map((b) => {
        const frac =
          b.remaining?.case === 'remainingFraction'
            ? Number(b.remaining.value)
            : typeof b.remainingFraction === 'number'
            ? b.remainingFraction
            : 0;
        const pct = Math.max(0, Math.min(100, Math.round(frac * 1000) / 10));
        const win = String(b.window || '');
        return {
          bucketId: b.bucketId || win,
          window: win,
          isFiveHour: win === '5h' || /5h|five/i.test(b.bucketId || b.displayName || ''),
          pct,
          resetMs: parseTimestampMs(b.resetTime)
        };
      });

      // Sort 5h bucket first, then weekly
      buckets.sort((a, b) => (a.isFiveHour === b.isFiveHour ? 0 : a.isFiveHour ? -1 : 1));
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
    const pct = Math.max(
      0,
      Math.min(100, Math.round((Number(cfg.quotaInfo.remainingFraction) || 0) * 1000) / 10)
    );
    groups.push({
      id,
      zhTitle,
      enTitle,
      bindingPct: pct,
      buckets: [
        {
          bucketId: `${id}-5h`,
          window: '5h',
          isFiveHour: true,
          pct,
          resetMs: parseTimestampMs(cfg.quotaInfo.resetTime)
        }
      ]
    });
  }
  return groups;
}

ctx.fetchQuotaData = async function fetchQuotaData(force = false) {
  const now = Date.now();
  if (!force && quotaCache && now - quotaCacheAt < QUOTA_CACHE_TTL_MS) {
    return quotaCache;
  }
  if (quotaFetchInFlight) return quotaFetchInFlight;

  quotaFetchInFlight = (async () => {
    const svc = getQuotaAgentService();
    if (!svc) return quotaCache;
    try {
      let summaryResp = null;
      if (typeof svc.retrieveUserQuotaSummary === 'function') {
        try {
          summaryResp = await svc.retrieveUserQuotaSummary({});
        } catch {}
      }
      let userStatusResp = null;
      if (!summaryResp?.response?.groups?.length) {
        try {
          userStatusResp = await svc.getUserStatus({});
        } catch {}
      }
      const groups = normalizeQuotaGroups(summaryResp, userStatusResp);
      if (groups.length > 0) {
        quotaCache = { groups, updatedAt: Date.now() };
        quotaCacheAt = Date.now();
      }
      return quotaCache;
    } catch {
      return quotaCache;
    } finally {
      quotaFetchInFlight = null;
    }
  })();

  const data = await quotaFetchInFlight;
  ctx.syncAllComposerQuotaPills?.();
  return data;
};

function detectModelGroupId(modelText) {
  const s = String(modelText || '').toLowerCase();
  if (/claude|opus|sonnet|haiku|gpt/.test(s)) return 'third-party';
  return 'gemini';
}

function buildQuotaRowsHtml(groups, highlightGroupId) {
  if (!groups || groups.length === 0) {
    return `<div style="padding:8px 4px;color:var(--muted-foreground);font-size:12px;text-align:center;">${qT(
      '暂无配额数据（请确认账号已登录）',
      'No quota data available'
    )}</div>`;
  }

  return groups
    .map((g) => {
      const isCurrent = g.id === highlightGroupId;
      const title = qT(g.zhTitle, g.enTitle);
      const badgeHtml = isCurrent
        ? `<span style="font-size:10px;padding:1px 5px;border-radius:4px;background:rgba(66,133,244,0.18);color:#60a5fa;font-weight:500;">${qT(
            '当前模型',
            'Active'
          )}</span>`
        : '';

      const bucketHtml = g.buckets
        .map((b) => {
          const label = b.isFiveHour ? qT('5小时限额', '5h Window') : qT('周度限额', 'Weekly');
          const color = getQuotaStatusColor(b.pct);
          const resetStr = formatResetCountdown(b.resetMs);
          const pctStr = `${Math.round(b.pct)}%`;
          return `<div style="display:flex;flex-direction:column;gap:4px;"><div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;"><span style="color:var(--muted-foreground);">${label}</span><span style="display:inline-flex;align-items:center;gap:6px;"><span style="color:var(--muted-foreground);font-size:10px;">${resetStr}</span><span style="font-variant-numeric:tabular-nums;font-weight:600;color:${color};min-width:32px;text-align:right;">${pctStr}</span></span></div><div style="width:100%;height:5px;border-radius:9999px;background:rgba(148,163,184,0.18);overflow:hidden;"><div style="width:${Math.max(
            2,
            b.pct
          )}%;height:100%;border-radius:9999px;background:${color};transition:width 240ms ease;"></div></div></div>`;
        })
        .join('');

      return `<div style="padding:8px 10px;border-radius:10px;border:1px solid ${
        isCurrent ? 'rgba(66,133,244,0.34)' : 'var(--border, rgba(255,255,255,0.08))'
      };background:${
        isCurrent ? 'rgba(66,133,244,0.06)' : 'rgba(148,163,184,0.04)'
      };display:flex;flex-direction:column;gap:7px;"><div style="display:flex;align-items:center;justify-content:space-between;gap:6px;"><span style="font-size:12px;font-weight:600;color:var(--foreground);">${title}</span>${badgeHtml}</div>${bucketHtml}</div>`;
    })
    .join('');
}

ctx.closeQuotaPopover = function closeQuotaPopover() {
  document.querySelectorAll(`[data-agyplus-ext="${QUOTA_POPOVER_ATTR}"]`).forEach((el) => el.remove());
};

ctx.openQuotaPopover = function openQuotaPopover(anchorEl, activeModelName = '') {
  ctx.closeQuotaPopover();
  const highlightId = detectModelGroupId(activeModelName);

  const overlay = document.createElement('div');
  overlay.setAttribute('data-agyplus-ext', QUOTA_POPOVER_ATTR);
  overlay.setAttribute('translate', 'no');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:5120;-webkit-app-region:no-drag;';

  const card = document.createElement('div');
  card.className = 'bg-background text-foreground rounded-xl border border-border shadow-2xl select-none';
  card.style.cssText =
    'position:fixed;width:292px;padding:12px;display:flex;flex-direction:column;gap:10px;font-size:12px;z-index:5121;box-shadow:0 20px 48px -10px rgba(0,0,0,0.58);';

  const rect = anchorEl
    ? anchorEl.getBoundingClientRect()
    : { left: 120, top: window.innerHeight - 80 };
  const bottomPx = Math.max(12, window.innerHeight - rect.top + 8);
  const leftPx = Math.max(12, Math.min(window.innerWidth - 304, rect.left));
  card.style.bottom = `${bottomPx}px`;
  card.style.left = `${leftPx}px`;

  const header = document.createElement('div');
  header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;';

  const titleSpan = document.createElement('span');
  titleSpan.style.cssText = 'font-size:13px;font-weight:600;color:var(--foreground);';
  titleSpan.textContent = qT('模型配额实时监控', 'Model Quota Pools');

  const refreshBtn = document.createElement('button');
  refreshBtn.type = 'button';
  refreshBtn.title = qT('立即刷新配额', 'Refresh quota now');
  refreshBtn.className =
    'inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer border-none bg-transparent outline-none transition-colors';
  refreshBtn.style.cssText = 'width:24px;height:24px;';
  refreshBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>`;

  const body = document.createElement('div');
  body.style.cssText = 'display:flex;flex-direction:column;gap:8px;';
  body.innerHTML = quotaCache
    ? buildQuotaRowsHtml(quotaCache.groups, highlightId)
    : `<div style="padding:12px 4px;color:var(--muted-foreground);text-align:center;">${qT(
        '正在读取实时配额…',
        'Loading live quota…'
      )}</div>`;

  const doRefresh = async (force) => {
    const svg = refreshBtn.querySelector('svg');
    if (svg) svg.classList.add('animate-spin');
    const data = await ctx.fetchQuotaData(force);
    if (svg) svg.classList.remove('animate-spin');
    if (body.isConnected) {
      body.innerHTML = buildQuotaRowsHtml(data?.groups || [], highlightId);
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

  if (typeof ctx.extractConversationTelemetry === 'function') {
    const tm = ctx.extractConversationTelemetry();
    if (tm && (tm.contextTokens > 0 || tm.turnCount > 0)) {
      const tmRow = document.createElement('div');
      tmRow.style.cssText =
        'padding-top:8px;border-top:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11.5px;';
      const ctxK =
        tm.contextTokens >= 10000
          ? `${Math.round(tm.contextTokens / 1000)}k`
          : `${(tm.contextTokens / 1000).toFixed(1)}k`;
      const leftInfo = document.createElement('span');
      leftInfo.className = 'truncate text-muted-foreground';
      leftInfo.innerHTML = `CTX <strong style="color:var(--foreground);font-weight:500;">${ctxK}</strong> · ${
        tm.turnCount
      }${qT('轮', 'T')} · ${qT('缓存', 'Cache')} ${tm.cacheHitPct}%`;

      const rightBtns = document.createElement('div');
      rightBtns.style.cssText = 'display:inline-flex;align-items:center;gap:4px;shrink:0;';

      const detailBtn = document.createElement('button');
      detailBtn.type = 'button';
      detailBtn.className =
        'px-1.5 py-0.5 rounded text-xs text-secondary-foreground hover:text-foreground hover:bg-secondary cursor-pointer border border-border bg-transparent outline-none';
      detailBtn.style.fontSize = '11px';
      detailBtn.textContent = qT('遥测', 'Stats');
      detailBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        ctx.closeQuotaPopover();
        if (typeof ctx.openTelemetryPopover === 'function') {
          ctx.openTelemetryPopover(anchorEl);
        }
      });

      const compactBtn = document.createElement('button');
      compactBtn.type = 'button';
      compactBtn.className =
        'px-1.5 py-0.5 rounded text-xs text-secondary-foreground hover:text-foreground hover:bg-secondary cursor-pointer border border-border bg-transparent outline-none';
      compactBtn.style.fontSize = '11px';
      compactBtn.textContent = '/compact';
      compactBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        ctx.closeQuotaPopover();
        if (typeof ctx.insertPromptIntoActiveComposer === 'function') {
          ctx.insertPromptIntoActiveComposer('', { slashCommand: 'compact' });
        }
      });

      rightBtns.appendChild(detailBtn);
      rightBtns.appendChild(compactBtn);
      tmRow.appendChild(leftInfo);
      tmRow.appendChild(rightBtns);
      card.appendChild(tmRow);
    }
  }
  overlay.appendChild(card);

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) ctx.closeQuotaPopover();
  });

  document.body.appendChild(overlay);
  doRefresh(!quotaCache);
};

// Also render compact quota section inside AGY+ Account Switcher Popover
ctx.renderMiniQuotaSection = function renderMiniQuotaSection(containerEl) {
  if (!containerEl) return;
  containerEl.style.cssText =
    'padding:8px 10px;border-bottom:1px solid var(--border);display:flex;flex-direction:column;gap:6px;';

  const render = (data) => {
    if (!containerEl.isConnected) return;
    if (!data || !data.groups || data.groups.length === 0) {
      containerEl.innerHTML = `<div style="font-size:11px;color:var(--muted-foreground);">${qT(
        '正在获取模型配额…',
        'Loading model quota…'
      )}</div>`;
      return;
    }
    containerEl.innerHTML = data.groups
      .map((g) => {
        const b5h = g.buckets.find((b) => b.isFiveHour) || g.buckets[0];
        const bWeek = g.buckets.find((b) => !b.isFiveHour);
        if (!b5h) return '';
        const color = getQuotaStatusColor(b5h.pct);
        const weekTag = bWeek ? ` · ${qT('周', 'W')} ${Math.round(bWeek.pct)}%` : '';
        return `<div style="display:flex;flex-direction:column;gap:3px;"><div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;"><span style="color:var(--foreground);font-weight:500;">${qT(
          g.zhTitle,
          g.enTitle
        )}</span><span style="font-variant-numeric:tabular-nums;font-size:10.5px;color:${color};font-weight:600;">5h ${Math.round(
          b5h.pct
        )}%<span style="color:var(--muted-foreground);font-weight:400;">${weekTag}</span></span></div><div style="width:100%;height:4px;border-radius:9999px;background:rgba(148,163,184,0.18);overflow:hidden;"><div style="width:${Math.max(
          2,
          b5h.pct
        )}%;height:100%;border-radius:9999px;background:${color};"></div></div></div>`;
      })
      .join('');
  };

  render(quotaCache);
  ctx.fetchQuotaData(!quotaCache).then(render);
};

function syncSingleComposerQuotaPill(cardEl) {
  const footer = cardEl.querySelector('.agy-composer-footer');
  if (!footer || !footer.firstElementChild) return;

  const leftGroup = footer.firstElementChild;
  const modelBtn = leftGroup.querySelector(
    '[data-testid="model-selector-trigger"], button[aria-label*="模型"], button[aria-label*="model" i]'
  );

  let pill = leftGroup.querySelector(`[data-agyplus-ext="${QUOTA_PILL_ATTR}"]`);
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

  const activeModelName = modelBtn ? String(modelBtn.textContent || '').trim() : '';
  const groupId = detectModelGroupId(activeModelName);
  const matchedGroup =
    quotaCache?.groups?.find((g) => g.id === groupId) || quotaCache?.groups?.[0] || null;

  if (!matchedGroup) {
    if (pill.getAttribute('data-sig') !== 'loading') {
      pill.setAttribute('data-sig', 'loading');
      pill.innerHTML = `<span style="width:6px;height:6px;border-radius:9999px;background:rgba(148,163,184,0.5);display:inline-block;"></span><span data-agyplus-part="quota-val" style="opacity:0.65;">--%</span>`;
      pill.title = qT('点击查看实时模型配额', 'Click to view model quota');
    }
    return;
  }

  const b5h = matchedGroup.buckets.find((b) => b.isFiveHour) || matchedGroup.buckets[0];
  const pct = Math.round(matchedGroup.bindingPct);
  const color = getQuotaStatusColor(pct);
  const resetHint = b5h ? formatResetCountdown(b5h.resetMs) : '';
  const nextTitle = `${qT(matchedGroup.zhTitle, matchedGroup.enTitle)}: ${pct}%${
    resetHint ? ` (${resetHint})` : ''
  }`;
  const nextSig = `${groupId}:${pct}:${ctx.state.language}`;

  if (pill.getAttribute('data-sig') !== nextSig) {
    pill.setAttribute('data-sig', nextSig);
    pill.innerHTML = `<span style="width:6px;height:6px;border-radius:9999px;background:${color};box-shadow:0 0 5px ${color}88;display:inline-block;"></span><span data-agyplus-part="quota-val">${pct}%</span>`;
  }
  if (pill.title !== nextTitle) {
    pill.title = nextTitle;
  }
}

ctx.syncAllComposerQuotaPills = function syncAllComposerQuotaPills() {
  if (ctx.state.quotaMonitorEnabled === false) {
    document.querySelectorAll(`[data-agyplus-ext="${QUOTA_PILL_ATTR}"]`).forEach((el) => el.remove());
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
