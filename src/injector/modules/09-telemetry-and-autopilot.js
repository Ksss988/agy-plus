const TELEMETRY_PILL_ATTR = 'composer-telemetry-pill';
const TELEMETRY_POPOVER_ATTR = 'telemetry-popover';
const SNIPPETS_BTN_ATTR = 'prompt-snippets-btn';
const SNIPPETS_POPOVER_ATTR = 'snippets-popover';
const GUARDRAIL_BANNER_ATTR = 'guardrail-banner';
const AUTORETRY_BANNER_ATTR = 'autoretry-banner';
const CUSTOM_SNIPPETS_STORAGE_KEY = 'agyplus_custom_snippets_v1';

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
    re: /\bgit\s+(reset\s+--hard|push\s+(--force|-f\b)|clean\s+-[a-zA-Z]*f|checkout\s+--\s+\.|branch\s+-D)\b/i,
    zh: '不可逆 Git 历史或工作区抹除 (reset --hard / push -f / clean -f)',
    en: 'Destructive Git operation (reset --hard / push -f / clean -f)'
  },
  {
    re: /\b(DROP\s+(TABLE|DATABASE|SCHEMA)|TRUNCATE\s+TABLE|DELETE\s+FROM\s+\w+\s*(;|$))\b/i,
    zh: '高危数据库删表或清空指令 (DROP / TRUNCATE)',
    en: 'Destructive database query (DROP / TRUNCATE)'
  },
  {
    re: /\b(curl|wget|iwr|Invoke-WebRequest|irm|Invoke-RestMethod)\b[^\n|]*\|\s*(sh|bash|zsh|pwsh|powershell|iex|Invoke-Expression)\b/i,
    zh: '远程脚本管道直执 (curl/iwr | sh/iex)',
    en: 'Remote script pipe execution'
  },
  {
    re: /(\/etc\/shadow|\/etc\/passwd|\.ssh\/id_(rsa|ed25519)|\.aws\/credentials|\.env\.production)/i,
    zh: '敏感系统密钥或生产凭据访问',
    en: 'Sensitive credential/key file access'
  }
];

function tmT(zh, en) {
  return ctx.state.language === 'en-US' ? en : zh;
}

function formatCompactTokens(num) {
  const n = Number(num) || 0;
  if (n >= 1000000) return `${(n / 1000000).toFixed(2)}M`;
  if (n >= 10000) return `${Math.round(n / 1000)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(Math.round(n));
}

function protoTsToSec(ts) {
  if (!ts) return 0;
  const sec = Number(ts.seconds || 0);
  const nanos = Number(ts.nanos || 0);
  return sec > 0 ? sec + nanos / 1e9 : 0;
}

function getContextPressureColor(ctxTokens) {
  if (ctxTokens >= 500000) return '#f87171'; // Rose
  if (ctxTokens >= 200000) return '#fbbf24'; // Amber
  return '#38bdf8'; // Sky
}

function buildContextRingSvg(ctxTokens, color, size = 13, strokeW = 2.1) {
  const r = (size - strokeW) / 2;
  const c = size / 2;
  const circ = 2 * Math.PI * r;
  const ratio = Math.min(1, Math.max(ctxTokens > 0 ? 0.08 : 0, (Number(ctxTokens) || 0) / 1000000));
  const offset = circ * (1 - ratio);
  return `<svg data-agyplus-part="ctx-ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="flex-shrink:0;transform:rotate(-90deg);overflow:visible;display:inline-block;" aria-hidden="true"><circle cx="${c}" cy="${c}" r="${r.toFixed(2)}" fill="none" stroke="currentColor" stroke-opacity="0.24" stroke-width="${strokeW}"></circle><circle cx="${c}" cy="${c}" r="${r.toFixed(2)}" fill="none" stroke="${color}" stroke-width="${strokeW}" stroke-linecap="round" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" style="transition:stroke-dashoffset 240ms ease,stroke 240ms ease;"></circle></svg>`;
}

let cachedTelemetry = null;

ctx.extractConversationTelemetry = function extractConversationTelemetry() {
  const view = document.querySelector('[data-testid="conversation-view"]');
  if (!view) {
    cachedTelemetry = null;
    return null;
  }

  const fk = Object.keys(view).find((k) => k.startsWith('__reactFiber$'));
  if (!fk || !view[fk]) {
    cachedTelemetry = null;
    return null;
  }

  const visited = new Set();
  const queue = [view[fk]];
  let bfsSteps = 0;

  while (queue.length > 0 && bfsSteps++ < 480) {
    const n = queue.shift();
    if (!n || visited.has(n)) continue;
    visited.add(n);
    const p = n.memoizedProps;

    if (p && p.trajectorySlice && Array.isArray(p.trajectorySlice.stepsInSlice)) {
      const ts = p.trajectorySlice;
      const steps = ts.stepsInSlice;
      let latestUsageStep = null;
      let userInputSteps = 0;
      let toolSteps = 0;
      let sessionOutputTokens = 0;
      let sessionThinkingTokens = 0;

      for (let i = 0; i < steps.length; i++) {
        const s = steps[i];
        const sc = s?.step?.case || '';
        if (sc === 'userInput') {
          userInputSteps++;
        } else if (sc && sc !== 'plannerResponse' && sc !== 'checkpoint') {
          toolSteps++;
        }

        const mu = s?.metadata?.modelUsage;
        if (mu) {
          const outTok = Number(mu.outputTokens || 0);
          const thinkTok = Number(mu.thinkingOutputTokens || 0);
          sessionOutputTokens += outTok;
          sessionThinkingTokens += thinkTok;
          if (sc === 'plannerResponse' || !latestUsageStep) {
            latestUsageStep = s;
          }
        }
      }

      const mu = latestUsageStep?.metadata?.modelUsage;
      const inputTokens = Number(mu?.inputTokens || 0);
      const cacheWriteTokens = Number(mu?.cacheWriteTokens || 0);
      const cacheReadTokens = Number(mu?.cacheReadTokens || 0);
      const contextTokens = inputTokens + cacheWriteTokens + cacheReadTokens;
      const cacheHitPct =
        contextTokens > 0 ? Math.round((cacheReadTokens / contextTokens) * 1000) / 10 : 0;

      const lastOutputTokens = Number(mu?.outputTokens || 0);
      const lastThinkingTokens = Number(mu?.thinkingOutputTokens || 0);
      const lastResponseTokens = Number(
        mu?.responseOutputTokens || Math.max(0, lastOutputTokens - lastThinkingTokens)
      );

      const startSec = protoTsToSec(latestUsageStep?.metadata?.createdAt);
      const endSec =
        protoTsToSec(latestUsageStep?.metadata?.finishedGeneratingAt) ||
        protoTsToSec(latestUsageStep?.metadata?.completedAt);
      const durationSec =
        startSec > 0 && endSec >= startSec ? Math.round((endSec - startSec) * 10) / 10 : 0;
      const tokPerSec =
        durationSec > 0.25 && lastOutputTokens > 0
          ? Math.round((lastOutputTokens / durationSec) * 10) / 10
          : 0;

      const genList = ts.generatorMetadatasInSlice || [];
      const lastGenModel =
        genList.length > 0 ? genList[genList.length - 1]?.plannerConfig?.modelName || '' : '';

      const turnCount =
        Array.isArray(p.turns) && p.turns.length > 0 ? p.turns.length : userInputSteps;
      const totalSteps = Number(ts.totalStepsLength || steps.length || 0);

      cachedTelemetry = {
        conversationId: p.conversationId || ts.conversationId || '',
        contextTokens,
        inputTokens,
        cacheWriteTokens,
        cacheReadTokens,
        cacheHitPct,
        lastOutputTokens,
        lastThinkingTokens,
        lastResponseTokens,
        durationSec,
        tokPerSec,
        turnCount,
        totalSteps,
        toolSteps,
        sessionOutputTokens,
        sessionThinkingTokens,
        modelName: lastGenModel
      };
      return cachedTelemetry;
    }

    if (n.child) queue.push(n.child);
    if (n.sibling) queue.push(n.sibling);
  }

  cachedTelemetry = null;
  return null;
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
  card.className = 'bg-background text-foreground rounded-xl border border-border shadow-2xl select-none';
  card.style.cssText =
    'position:fixed;width:328px;padding:12px 14px;display:flex;flex-direction:column;gap:10px;font-size:12px;z-index:5126;box-shadow:0 20px 48px -10px rgba(0,0,0,0.58),0 0 0 1px rgba(148,163,184,0.12);';

  const rect = anchorEl
    ? anchorEl.getBoundingClientRect()
    : { left: 120, top: window.innerHeight - 80, bottom: window.innerHeight - 50 };
  const cardW = 328;
  const cardH = 260;
  let left = Math.round(rect.left);
  if (left + cardW > window.innerWidth - 12) left = window.innerWidth - cardW - 12;
  if (left < 12) left = 12;
  let top = Math.round(rect.top - cardH - 8);
  if (top < 12) top = Math.min(window.innerHeight - cardH - 12, Math.round(rect.bottom + 8));
  card.style.left = `${left}px`;
  card.style.top = `${top}px`;

  const color = getContextPressureColor(data.contextTokens);
  const windowCap = 1000000;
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

  // Context Window Section + One-click /compact button
  const ctxBox = document.createElement('div');
  ctxBox.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
  const ctxTop = document.createElement('div');
  ctxTop.style.cssText = 'display:flex;align-items:baseline;justify-content:space-between;';
  const rawPct = Math.min(100, Math.round((data.contextTokens / windowCap) * 1000) / 10);
  ctxTop.innerHTML = `<div style="display:flex;align-items:center;gap:6px;">${buildContextRingSvg(data.contextTokens, color, 18, 2.4)}<span style="font-variant-numeric:tabular-nums;font-size:15px;font-weight:700;color:${color};">${data.contextTokens.toLocaleString()}</span><span style="font-size:11px;color:var(--muted-foreground);">/ 1M (${rawPct}%)</span></div>`;

  const compactBtn = document.createElement('button');
  compactBtn.type = 'button';
  compactBtn.className =
    'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-secondary/80 text-foreground hover:bg-secondary transition-colors cursor-pointer border border-border outline-none';
  compactBtn.style.fontSize = '11px';
  compactBtn.textContent = tmT('🧹 填入 /compact', '🧹 Insert /compact');
  compactBtn.title = tmT(
    '一键在输入框插入 /compact 压缩当前会话上下文',
    'Insert /compact into composer to compact conversation context'
  );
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

  grid.innerHTML = [
    makeCell(
      tmT('新增输入 / 缓存读取', 'Fresh In / Cache Read'),
      `${formatCompactTokens(data.inputTokens)} / ${formatCompactTokens(data.cacheReadTokens)}`
    ),
    makeCell(
      tmT('本轮输出 / 思考消耗', 'Turn Out / Thinking'),
      `${formatCompactTokens(data.lastOutputTokens)} / ${formatCompactTokens(
        data.lastThinkingTokens
      )}`
    ),
    makeCell(
      tmT('最近生成速率', 'Generation Speed'),
      data.tokPerSec > 0 ? `${data.tokPerSec} tok/s` : '--'
    ),
    makeCell(
      tmT('最近单步耗时', 'Last Step Latency'),
      data.durationSec > 0 ? `${data.durationSec}s` : '--'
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
  }</strong></span><span>${tmT('累计输出', 'Total Out')}: <strong style="color:var(--foreground);font-variant-numeric:tabular-nums;">${formatCompactTokens(
    data.sessionOutputTokens
  )}</strong></span>`;
  card.appendChild(footer);

  overlay.appendChild(card);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) ctx.closeTelemetryPopover();
  });
  document.body.appendChild(overlay);
};

ctx.syncComposerTelemetryPill = function syncComposerTelemetryPill() {
  if (ctx.state.telemetryPillEnabled === false || (ctx.state.labs && ctx.state.labs.contextUsage === false)) {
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
    if (footer.querySelector('[data-testid*="context-usage"], [data-testid*="context-indicator"]')) {
      footer.querySelectorAll(`[data-agyplus-ext="${TELEMETRY_PILL_ATTR}"]`).forEach((el) => el.remove());
      continue;
    }
    const leftGroup = footer.firstElementChild;

    let pill = leftGroup.querySelector(`[data-agyplus-ext="${TELEMETRY_PILL_ATTR}"]`);
    if (!pill) {
      pill = document.createElement('button');
      pill.type = 'button';
      pill.setAttribute('data-agyplus-ext', TELEMETRY_PILL_ATTR);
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

    const color = getContextPressureColor(data.contextTokens);
    const ctxStr = data.contextTokens > 0 ? formatCompactTokens(data.contextTokens) : '0';
    const turnLabel = tmT(`${data.turnCount}轮`, `${data.turnCount}T`);
    const nextSig = `${ctxStr}:${turnLabel}:${color}:${ctx.state.language}`;

    if (pill.getAttribute('data-sig') !== nextSig) {
      pill.setAttribute('data-sig', nextSig);
      pill.innerHTML = `${buildContextRingSvg(data.contextTokens, color, 13, 2.1)}<span data-agyplus-part="ctx-val" style="color:${color};margin-left:2px;">${ctxStr}</span><span data-agyplus-part="turn-sep" class="opacity-45">·</span><span data-agyplus-part="turn-val" class="opacity-80">${turnLabel}</span>`;
    }

    const speedPart = data.tokPerSec > 0 ? ` · ${data.tokPerSec} tok/s` : '';
    const nextTitle = tmT(
      `上下文占用: ${data.contextTokens.toLocaleString()} Tokens (缓存命中 ${data.cacheHitPct}%) · ${data.turnCount} 轮对话 (${data.totalSteps} 步)${speedPart} · 点击查看遥测与一键压缩`,
      `Context: ${data.contextTokens.toLocaleString()} Tokens (Cache ${data.cacheHitPct}%) · ${data.turnCount} turns (${data.totalSteps} steps)${speedPart} · Click for telemetry`
    );
    if (pill.title !== nextTitle) {
      pill.title = nextTitle;
    }
  }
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

ctx.closeSnippetsPopover = function closeSnippetsPopover() {
  document
    .querySelectorAll(`[data-agyplus-ext="${SNIPPETS_POPOVER_ATTR}"]`)
    .forEach((el) => el.remove());
};

ctx.openSnippetsPopover = function openSnippetsPopover(anchorEl, cardEl) {
  ctx.closeSnippetsPopover();

  const overlay = document.createElement('div');
  overlay.setAttribute('data-agyplus-ext', SNIPPETS_POPOVER_ATTR);
  overlay.setAttribute('translate', 'no');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:5130;-webkit-app-region:no-drag;';

  const card = document.createElement('div');
  card.className = 'bg-background text-foreground rounded-xl border border-border shadow-2xl select-none';
  card.style.cssText =
    'position:fixed;width:300px;max-height:360px;padding:10px;display:flex;flex-direction:column;gap:6px;font-size:12px;z-index:5131;overflow-y:auto;box-shadow:0 20px 48px -10px rgba(0,0,0,0.58);';

  const rect = anchorEl
    ? anchorEl.getBoundingClientRect()
    : { right: window.innerWidth - 60, top: window.innerHeight - 80, bottom: window.innerHeight - 50 };
  const cardW = 300;
  const cardH = 320;
  let left = Math.round(rect.right - cardW);
  if (left < 12) left = 12;
  if (left + cardW > window.innerWidth - 12) left = window.innerWidth - cardW - 12;
  let top = Math.round(rect.top - cardH - 8);
  if (top < 12) top = Math.min(window.innerHeight - cardH - 12, Math.round(rect.bottom + 8));
  card.style.left = `${left}px`;
  card.style.top = `${top}px`;

  const renderList = () => {
    card.innerHTML = '';

    const header = document.createElement('div');
    header.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;padding:0 4px 6px;border-bottom:1px solid var(--border);';
    const titleSpan = document.createElement('span');
    titleSpan.style.cssText = 'font-weight:600;font-size:12px;';
    titleSpan.textContent = tmT('⚡ 快捷指令模板库', '⚡ Quick Prompt Snippets');
    header.appendChild(titleSpan);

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
    card.appendChild(header);

    const customs = loadCustomSnippets();
    if (customs.length > 0) {
      const customLabel = document.createElement('div');
      customLabel.style.cssText =
        'padding:2px 4px 0;font-size:10.5px;color:var(--muted-foreground);font-weight:600;';
      customLabel.textContent = tmT('我的收藏模板', 'Saved Custom Snippets');
      card.appendChild(customLabel);

      for (const item of customs) {
        const row = document.createElement('div');
        row.className = 'flex items-center gap-1 w-full rounded-lg hover:bg-secondary transition-colors px-2 py-1';
        const pickBtn = document.createElement('button');
        pickBtn.type = 'button';
        pickBtn.className =
          'flex-1 min-w-0 text-left truncate text-foreground cursor-pointer border-none bg-transparent outline-none p-0';
        pickBtn.style.fontSize = '12px';
        pickBtn.textContent = item.title;
        pickBtn.title = item.prompt;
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
        card.appendChild(row);
      }
    }

    const builtinLabel = document.createElement('div');
    builtinLabel.style.cssText =
      'padding:2px 4px 0;font-size:10.5px;color:var(--muted-foreground);font-weight:600;';
    builtinLabel.textContent = tmT('内置高频工程模板', 'Built-in Engineering Templates');
    card.appendChild(builtinLabel);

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
      btn.title = promptText;
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        ctx.closeSnippetsPopover();
        if (typeof ctx.insertPromptIntoActiveComposer === 'function') {
          ctx.insertPromptIntoActiveComposer(promptText, { cardEl });
        }
      });
      card.appendChild(btn);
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
  if (ctx.state.promptSnippetsEnabled === false) {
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

function evaluatePermissionSafety(permissionSpec, editorText) {
  const action = String(permissionSpec?.resource?.action || '');
  const rawTarget = String(editorText || permissionSpec?.resource?.target || '').trim();

  if (action === 'escalate_admin') {
    return {
      safe: false,
      reason: tmT('管理员提权请求 (UAC)', 'Administrator elevation (UAC)')
    };
  }

  for (const rule of HIGH_RISK_RULES) {
    if (rule.re.test(rawTarget)) {
      return {
        safe: false,
        reason: tmT(rule.zh, rule.en)
      };
    }
  }

  return { safe: true, reason: '' };
}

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

ctx.syncSafeAutoApproveAndRetry = function syncSafeAutoApproveAndRetry() {
  // 1. Check Permission Takeover Card (Guardrail is ALWAYS active; Auto-Approve runs when enabled)
  const takeoverCard = document.querySelector('[data-testid="interaction-takeover-card"]');
  if (!takeoverCard) {
    if (pendingAutoApproveTimer) {
      clearTimeout(pendingAutoApproveTimer);
      pendingAutoApproveTimer = null;
      pendingAutoApproveKey = '';
    }
  } else {
    const info = inspectTakeoverPermissionCard(takeoverCard);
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
        if (!banner || banner.getAttribute('data-sig') !== sig) {
          if (banner) banner.remove();
          banner = document.createElement('div');
          banner.setAttribute('data-agyplus-ext', GUARDRAIL_BANNER_ATTR);
          banner.setAttribute('data-sig', sig);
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
        if (!banner || banner.getAttribute('data-sig') !== sig) {
          if (banner) banner.remove();
          banner = document.createElement('div');
          banner.setAttribute('data-agyplus-ext', GUARDRAIL_BANNER_ATTR);
          banner.setAttribute('data-sig', sig);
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
        }
      } else if (banner && !ctx.state.autoAcceptSafe) {
        banner.remove();
      }
    }
  }

  // 2. Check Transient Error Notification Card for Auto-Retry
  const errCard = document.querySelector('[data-testid="input-box-notification-card"]');
  if (!errCard || !ctx.state.autoRetryInterrupted) {
    if (pendingRetryTimer) {
      clearTimeout(pendingRetryTimer);
      pendingRetryTimer = null;
      pendingRetryKey = '';
    }
    if (errCard) {
      errCard
        .querySelectorAll(`[data-agyplus-ext="${AUTORETRY_BANNER_ATTR}"]`)
        .forEach((el) => el.remove());
    }
    return;
  }

  // Locate primary Retry / Try again button inside notification card
  const buttons = [...errCard.querySelectorAll('button')];
  const retryBtn = buttons.find((b) => {
    const t = String(b.textContent || '').trim();
    return /^(Try again|Retry|重试|再试一次)$/i.test(t);
  });
  const cardText = String(errCard.innerText || '');
  const isAuthError = /Authentication expired|Log back in|登录已过期/i.test(cardText);
  if (!retryBtn || isAuthError) return;

  const tm = cachedTelemetry || ctx.extractConversationTelemetry();
  const convoKey = `${tm?.conversationId || 'default'}:turn_${tm?.turnCount || 0}`;
  const usedRetries = retryCountByConvo.get(convoKey) || 0;
  const maxRetries = 3;

  if (usedRetries >= maxRetries || cancelledRetryIds.has(convoKey)) return;

  let retryBanner = errCard.querySelector(`[data-agyplus-ext="${AUTORETRY_BANNER_ATTR}"]`);
  const sig = `${convoKey}:${usedRetries + 1}`;
  if (!retryBanner || retryBanner.getAttribute('data-sig') !== sig) {
    if (retryBanner) retryBanner.remove();
    retryBanner = document.createElement('div');
    retryBanner.setAttribute('data-agyplus-ext', AUTORETRY_BANNER_ATTR);
    retryBanner.setAttribute('data-sig', sig);
    retryBanner.setAttribute('translate', 'no');
    retryBanner.style.cssText =
      'margin-top:6px;padding:4px 9px;border-radius:7px;font-size:11.5px;background:rgba(56,189,248,0.14);color:#7dd3fc;border:1px solid rgba(56,189,248,0.3);display:flex;align-items:center;justify-content:space-between;cursor:pointer;';
    retryBanner.textContent = tmT(
      `🔄 AGY+ 将在 2.5 秒后自动重试 (${usedRetries + 1}/${maxRetries}) · 点击取消`,
      `🔄 AGY+ auto-retrying in 2.5s (${usedRetries + 1}/${maxRetries}) · Click to cancel`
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
      if (!ctx.state.autoRetryInterrupted || cancelledRetryIds.has(convoKey)) return;
      if (!retryBtn.isConnected) return;
      retryCountByConvo.set(convoKey, usedRetries + 1);
      retryBtn.click();
    }, 2500);
  }
};

ctx.startTelemetryAndAutopilotLoop = function startTelemetryAndAutopilotLoop() {
  if (window.__AGYPLUS_TELEMETRY_TIMER__) {
    clearInterval(window.__AGYPLUS_TELEMETRY_TIMER__);
  }
  ctx.syncComposerTelemetryPill();
  ctx.syncPromptSnippetsButtons();
  ctx.syncSafeAutoApproveAndRetry();

  const timer = setInterval(() => {
    ctx.syncComposerTelemetryPill();
    ctx.syncPromptSnippetsButtons();
    ctx.syncSafeAutoApproveAndRetry();
  }, 900);

  window.__AGYPLUS_TELEMETRY_TIMER__ = timer;
};
