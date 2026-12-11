const TELEMETRY_PILL_ATTR = 'composer-telemetry-pill';
const TELEMETRY_POPOVER_ATTR = 'telemetry-popover';
const COMPOSER_RIGHT_SLOT_ATTR = 'composer-right-slot';
const SNIPPETS_BTN_ATTR = 'prompt-snippets-btn';
const SNIPPETS_POPOVER_ATTR = 'snippets-popover';
const GUARDRAIL_BANNER_ATTR = 'guardrail-banner';
const AUTORETRY_BANNER_ATTR = 'autoretry-banner';
const NATIVE_RETRY_GUARD_BANNER_ATTR = 'native-retry-guard-banner';
const NATIVE_RETRY_MAX_COOLDOWN_RETRIES = 2;
const NATIVE_RETRY_COOLDOWN_SEC = 5;
const CUSTOM_SNIPPETS_STORAGE_KEY = 'agyplus_custom_snippets_v1';
const DAILY_USAGE_STORAGE_KEY = 'agyplus_daily_usage_v1';
const MAX_CUSTOM_SNIPPETS = 50;

// Idempotent hot-reload cleanup for module-local listeners & timers
if (typeof window !== 'undefined') {
  if (typeof window.removeEventListener === 'function') {
    for (const key of [
      '__AGYPLUS_TPOP_ESC_HANDLER__',
      '__AGYPLUS_SNIPPETS_ESC_HANDLER__',
      '__AGYPLUS_TPL_KEYDOWN_HANDLER__'
    ]) {
      if (window[key]) {
        window.removeEventListener('keydown', window[key], true);
        delete window[key];
      }
    }
    if (window.__AGYPLUS_TPL_SUBMIT_CLICK_HANDLER__) {
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('click', window.__AGYPLUS_TPL_SUBMIT_CLICK_HANDLER__, true);
      }
      delete window.__AGYPLUS_TPL_SUBMIT_CLICK_HANDLER__;
    }
    if (window.__AGYPLUS_TM_RESIZE_HANDLER__) {
      window.removeEventListener('resize', window.__AGYPLUS_TM_RESIZE_HANDLER__);
      delete window.__AGYPLUS_TM_RESIZE_HANDLER__;
    }
  }
  if (window.__AGYPLUS_AUTOPILOT_RETRY_INTERVAL__) {
    clearInterval(window.__AGYPLUS_AUTOPILOT_RETRY_INTERVAL__);
    delete window.__AGYPLUS_AUTOPILOT_RETRY_INTERVAL__;
  }
  if (window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_TIMER__) {
    clearTimeout(window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_TIMER__);
    delete window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_TIMER__;
  }
  if (window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_INTERVAL__) {
    clearInterval(window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_INTERVAL__);
    delete window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_INTERVAL__;
  }
}

// Theme-adaptive semantic colors (high contrast in both Light and Dark themes)
const TM_COLOR_ACCENT = 'var(--agyplus-accent, color-mix(in srgb, #0284c7 68%, var(--foreground)))';
const TM_COLOR_SUCCESS = 'var(--agyplus-success, color-mix(in srgb, #059669 70%, var(--foreground)))';
const TM_COLOR_WARNING = 'var(--agyplus-warning, color-mix(in srgb, #d97706 72%, var(--foreground)))';
const TM_COLOR_DANGER = 'var(--agyplus-danger, color-mix(in srgb, #dc2626 72%, var(--foreground)))';
const TM_COLOR_PURPLE = 'var(--agyplus-purple, color-mix(in srgb, #7c3aed 68%, var(--foreground)))';

const TM_BG_SUBTLE = 'color-mix(in srgb, var(--secondary) 56%, transparent)';
const TM_BG_CARD = 'color-mix(in srgb, var(--secondary) 44%, transparent)';
const TM_BG_ACCENT = 'color-mix(in srgb, var(--agyplus-accent, #0284c7) 13%, transparent)';
const TM_BD_ACCENT = 'color-mix(in srgb, var(--agyplus-accent, #0284c7) 30%, var(--border))';
const TM_BG_SUCCESS = 'color-mix(in srgb, var(--agyplus-success, #059669) 13%, transparent)';
const TM_BD_SUCCESS = 'color-mix(in srgb, var(--agyplus-success, #059669) 30%, var(--border))';
const TM_BG_WARNING = 'color-mix(in srgb, var(--agyplus-warning, #d97706) 13%, transparent)';
const TM_BD_WARNING = 'color-mix(in srgb, var(--agyplus-warning, #d97706) 32%, var(--border))';
const TM_BG_DANGER = 'color-mix(in srgb, var(--agyplus-danger, #dc2626) 13%, transparent)';
const TM_BD_DANGER = 'color-mix(in srgb, var(--agyplus-danger, #dc2626) 34%, var(--border))';
const TM_BG_PURPLE = 'color-mix(in srgb, var(--agyplus-purple, #7c3aed) 13%, transparent)';
const TM_BD_PURPLE = 'color-mix(in srgb, var(--agyplus-purple, #7c3aed) 30%, var(--border))';
const TM_SHADOW_POP =
  'var(--agyplus-shadow-pop, 0 16px 40px -10px rgba(0,0,0,0.34), 0 0 0 1px var(--border))';
const TM_SHADOW_MODAL =
  'var(--agyplus-shadow-modal, 0 24px 64px -12px rgba(0,0,0,0.44), 0 0 0 1px var(--border))';

function isColorModeActive() {
  return Boolean(ctx.state && ctx.state.colorMode && ctx.state.colorMode !== 'off');
}

function tmTone(kind, forceSemantic = false) {
  const colorful = forceSemantic || isColorModeActive();
  if (!colorful) {
    return {
      fg: 'var(--foreground)',
      mutedFg: 'var(--muted-foreground)',
      bg: TM_BG_SUBTLE,
      bd: 'var(--border)'
    };
  }
  switch (kind) {
    case 'success':
      return { fg: TM_COLOR_SUCCESS, mutedFg: TM_COLOR_SUCCESS, bg: TM_BG_SUCCESS, bd: TM_BD_SUCCESS };
    case 'warning':
      return { fg: TM_COLOR_WARNING, mutedFg: TM_COLOR_WARNING, bg: TM_BG_WARNING, bd: TM_BD_WARNING };
    case 'danger':
      return { fg: TM_COLOR_DANGER, mutedFg: TM_COLOR_DANGER, bg: TM_BG_DANGER, bd: TM_BD_DANGER };
    case 'purple':
      return { fg: TM_COLOR_PURPLE, mutedFg: TM_COLOR_PURPLE, bg: TM_BG_PURPLE, bd: TM_BD_PURPLE };
    case 'accent':
    default:
      return { fg: TM_COLOR_ACCENT, mutedFg: TM_COLOR_ACCENT, bg: TM_BG_ACCENT, bd: TM_BD_ACCENT };
  }
}

function tmSvg(paths, size = 13, strokeColor = 'currentColor', extraStyle = '') {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;display:inline-block;${extraStyle}" aria-hidden="true">${paths}</svg>`;
}

const TM_SVG_BOLT = (size = 13, stroke = 'currentColor') =>
  tmSvg('<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>', size, stroke);
const TM_SVG_LAYERS = (size = 13, stroke = 'currentColor') =>
  tmSvg('<path d="M12 2 2 7l10 5 10-5-10-5Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>', size, stroke);
const TM_SVG_CLOCK = (size = 13, stroke = 'currentColor') =>
  tmSvg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', size, stroke);
const TM_SVG_GAUGE = (size = 13, stroke = 'currentColor') =>
  tmSvg('<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>', size, stroke);
const TM_SVG_CHART = (size = 12, stroke = 'currentColor') =>
  tmSvg('<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>', size, stroke);
const TM_SVG_GRID = (size = 12, stroke = 'currentColor') =>
  tmSvg('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>', size, stroke);
const TM_SVG_REFRESH = (size = 12, stroke = 'currentColor') =>
  tmSvg('<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>', size, stroke);
const TM_SVG_EXPAND = (size = 13, stroke = 'currentColor') =>
  tmSvg('<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="m21 3-7 7"/><path d="m3 21 7-7"/>', size, stroke);
const TM_SVG_COMPRESS = (size = 12, stroke = 'currentColor') =>
  tmSvg('<path d="M4 14h6v6"/><path d="M20 10h-6V4"/><path d="m14 10 7-7"/><path d="m3 21 7-7"/>', size, stroke);
const TM_SVG_PAPERCLIP = (size = 11, stroke = 'currentColor') =>
  tmSvg('<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>', size, stroke);
const TM_SVG_ALERT = (size = 13, stroke = 'currentColor') =>
  tmSvg('<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>', size, stroke);
const TM_SVG_INFO = (size = 13, stroke = 'currentColor') =>
  tmSvg('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>', size, stroke);
const TM_SVG_SHIELD = (size = 13, stroke = 'currentColor') =>
  tmSvg('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>', size, stroke);
const TM_SVG_SHIELD_CHECK = (size = 13, stroke = 'currentColor') =>
  tmSvg('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>', size, stroke);
const TM_SVG_BOOKMARK = (size = 12, stroke = 'currentColor') =>
  tmSvg('<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>', size, stroke);
const TM_SVG_CHECK = (size = 12, stroke = 'currentColor') =>
  tmSvg('<polyline points="20 6 9 17 4 12"/>', size, stroke);
const TM_SVG_CLOSE = (size = 12, stroke = 'currentColor') =>
  tmSvg('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>', size, stroke);
const TM_SVG_PLUS = (size = 12, stroke = 'currentColor') =>
  tmSvg('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>', size, stroke);
const TM_SVG_EDIT = (size = 12, stroke = 'currentColor') =>
  tmSvg('<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>', size, stroke);
const TM_SVG_TRASH = (size = 12, stroke = 'currentColor') =>
  tmSvg('<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>', size, stroke);
const TM_SVG_SEARCH = (size = 12, stroke = 'currentColor') =>
  tmSvg('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', size, stroke);
const TM_SVG_SLIDERS = (size = 13, stroke = 'currentColor') =>
  tmSvg('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>', size, stroke);
const TM_SVG_FLASK = (size = 13, stroke = 'currentColor') =>
  tmSvg('<path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/>', size, stroke);
const TM_SVG_PACKAGE = (size = 13, stroke = 'currentColor') =>
  tmSvg('<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>', size, stroke);
const TM_SVG_BRANCH = (size = 12, stroke = 'currentColor') =>
  tmSvg('<line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>', size, stroke);
const TM_SVG_FILE_CODE = (size = 12, stroke = 'currentColor') =>
  tmSvg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="m10 13-2 2 2 2"/><path d="m14 17 2-2-2-2"/>', size, stroke);
const TM_SVG_WRENCH = (size = 12, stroke = 'currentColor') =>
  tmSvg('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>', size, stroke);
const TM_SVG_CALENDAR = (size = 12, stroke = 'currentColor') =>
  tmSvg('<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>', size, stroke);
const TM_SVG_CHEVRON_LEFT = (size = 12, stroke = 'currentColor') =>
  tmSvg('<polyline points="15 18 9 12 15 6"/>', size, stroke);
const TM_SVG_CHEVRON_RIGHT = (size = 12, stroke = 'currentColor') =>
  tmSvg('<polyline points="9 18 15 12 9 6"/>', size, stroke);
const TM_SVG_COPY = (size = 12, stroke = 'currentColor') =>
  tmSvg('<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>', size, stroke);
const TM_SVG_LOCK = (size = 11, stroke = 'currentColor') =>
  tmSvg('<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', size, stroke);
const TM_SVG_FLOW = (size = 12, stroke = 'currentColor') =>
  tmSvg('<path d="M4 6h4c3 0 3 6 6 6h6"/><path d="M4 18h4c3 0 3-6 6-6h6"/><circle cx="4" cy="6" r="1.5"/><circle cx="4" cy="18" r="1.5"/><circle cx="20" cy="12" r="1.5"/>', size, stroke);

function getSnippetsBoltSvg() {
  const stroke = isColorModeActive() ? TM_COLOR_WARNING : 'currentColor';
  return TM_SVG_BOLT(15, stroke);
}

function getBuiltinSnippetIconSvg(iconKey) {
  switch (iconKey) {
    case 'debug':
      return TM_SVG_SEARCH(13);
    case 'refactor':
      return TM_SVG_SLIDERS(13);
    case 'tests':
      return TM_SVG_FLASK(13);
    case 'perf':
      return TM_SVG_BOLT(13);
    case 'security':
      return TM_SVG_SHIELD_CHECK(13);
    case 'precommit':
      return TM_SVG_PACKAGE(13);
    default:
      return TM_SVG_BOLT(13);
  }
}

function positionPopoverNearAnchor(card, anchorEl, opts = {}) {
  if (!card || typeof card.getBoundingClientRect !== 'function') return;
  const margin = Number(opts.margin) || 12;
  const align = opts.align || 'left';
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 800;

  const anchorRect =
    anchorEl && typeof anchorEl.getBoundingClientRect === 'function'
      ? anchorEl.getBoundingClientRect()
      : {
          left: align === 'right' ? vw - 60 : 120,
          right: align === 'right' ? vw - 36 : 160,
          top: vh - 80,
          bottom: vh - 50
        };

  const measured = card.getBoundingClientRect();
  const cardW = Math.min(vw - margin * 2, Math.max(measured.width || Number(opts.fallbackW) || 328, 180));
  const cardH = Math.min(vh - margin * 2, Math.max(measured.height || Number(opts.fallbackH) || 260, 80));

  let left = align === 'right' ? Math.round(anchorRect.right - cardW) : Math.round(anchorRect.left);
  if (left + cardW > vw - margin) left = Math.round(vw - cardW - margin);
  if (left < margin) left = margin;

  const spaceAbove = Math.max(0, anchorRect.top - margin - 8);
  const spaceBelow = Math.max(0, vh - anchorRect.bottom - margin - 8);
  let top = Math.round(anchorRect.top - cardH - 8);
  if (top < margin) {
    if (spaceBelow >= cardH || spaceBelow > spaceAbove) {
      top = Math.round(anchorRect.bottom + 8);
    } else {
      top = margin;
    }
  }
  if (top + cardH > vh - margin) {
    top = Math.max(margin, Math.round(vh - cardH - margin));
  }

  card.style.left = `${left}px`;
  card.style.top = `${top}px`;
  if (vh - margin * 2 < cardH + 2) {
    card.style.maxHeight = `${Math.max(180, vh - margin * 2)}px`;
  }
}

const BUILTIN_SNIPPETS = [
  {
    id: 'debug',
    icon: 'debug',
    zhTitle: '深度排障定位',
    enTitle: 'Root-Cause Debug',
    zhPrompt:
      '请深入排查当前问题的根本原因：先定位触发异常的具体文件、函数与行号，说明问题成因与调用链路，再实施最小侵入式修复并运行验证测试确保无回归。',
    enPrompt:
      'Investigate the root cause of this issue: pinpoint the exact file, function, and line numbers, explain the failure mechanism, apply a minimal non-breaking fix, and verify with tests.'
  },
  {
    id: 'refactor',
    icon: 'refactor',
    zhTitle: '代码重构与精简',
    enTitle: 'Clean Refactor',
    zhPrompt:
      '请在不改变外部接口与既有行为的前提下重构当前模块：消除重复逻辑、改善命名与结构清晰度、保持既有注释完整，并在修改后执行语法与测试自检。',
    enPrompt:
      'Refactor the target module without changing external behavior: eliminate duplication, improve readability and structure, preserve existing comments, and run syntax/test checks afterwards.'
  },
  {
    id: 'tests',
    icon: 'tests',
    zhTitle: '补齐边界测试',
    enTitle: 'Edge-Case Tests',
    zhPrompt:
      '请针对当前核心改动梳理正常路径、边界输入与异常分支，编写可独立运行的自动化验证测试并实际执行，确保所有断言全部通过。',
    enPrompt:
      'Design and run automated tests covering happy paths, boundary conditions, and error branches for the current changes, ensuring all assertions pass.'
  },
  {
    id: 'perf',
    icon: 'perf',
    zhTitle: '性能与内存剖析',
    enTitle: 'Performance Audit',
    zhPrompt:
      '请全面审查当前流程中的性能瓶颈与内存占用：重点排查高频重渲染、重复遍历计算、未清理的定时器/事件监听或慢查询，并落地可量化的优化方案。',
    enPrompt:
      'Audit the current workflow for performance bottlenecks and memory leaks: check for redundant re-renders, O(N^2) loops, uncleaned listeners/timers, and apply measurable optimizations.'
  },
  {
    id: 'security',
    icon: 'security',
    zhTitle: '安全与红线审计',
    enTitle: 'Security Review',
    zhPrompt:
      '请对当前代码变更进行安全审计：检查输入校验、命令执行参数转义、权限边界与敏感凭据暴露风险，修复潜在漏洞并给出核查结论。',
    enPrompt:
      'Conduct a security review of the current changes: verify input sanitization, command escaping, permission boundaries, and credential safety, fixing any vulnerabilities found.'
  },
  {
    id: 'precommit',
    icon: 'precommit',
    zhTitle: '提交前自检收敛',
    enTitle: 'Pre-Commit Check',
    zhPrompt:
      '请执行提交前完整自检：运行项目语法与测试检查脚本，核对 git status 与 git diff 确保无调试残留或无关改动，并简明总结本次变更要点。',
    enPrompt:
      'Run a full pre-commit check: execute syntax and test scripts, inspect git status and diff for unintended edits or leftover debug code, and summarize the changes concisely.'
  },
  {
    id: 'fix',
    icon: 'debug',
    zhTitle: '定向修复（参数模板）',
    enTitle: 'Targeted Fix (Param)',
    zhPrompt:
      '请排查并修复模块 $TARGET 中的问题：$SYMPTOM。先说明根因与影响范围，再给出最小改动修复并执行回归校验。补充说明：$ARGUMENTS',
    enPrompt:
      'Investigate and fix the issue in $TARGET: $SYMPTOM. Explain root cause and blast radius first, apply a minimal fix, and verify with tests. Extra context: $ARGUMENTS'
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
  if (ratio >= 0.8) return TM_COLOR_DANGER;
  if (ratio >= 0.55) return TM_COLOR_WARNING;
  return isColorModeActive()
    ? TM_COLOR_ACCENT
    : 'color-mix(in srgb, var(--foreground) 78%, var(--muted-foreground))';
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
const sqliteTelemetryCacheMap = new Map();
const MAX_SQLITE_TELEM_CACHE = 40;
const subagentMonitorState = {
  fetchedAt: 0,
  inFlight: null,
  rawSummaries: null,
  activeConvoId: '',
  activeRootId: '',
  subagents: [],
  parallel: [],
  totalCount: 0
};
const webhookDedupeMap = new Map();
const webhookLastEventTypeMs = new Map();
const webhookConvoRunState = new Map();
let webhookBgSeeded = false;
let activeUsageChartTab = '14d';
const bridgeLedgerCache = {
  data: null,
  fetchedAt: 0,
  inFlight: null,
  lastSyncedSig: ''
};

function isDesktopBridgeReady() {
  return Boolean(
    ctx.hostMode !== 'web' &&
      !window.__AGYPLUS_GATEWAY_ACTIVE__ &&
      ctx.state &&
      ctx.state.bridgePort &&
      typeof ctx.bridgeFetch === 'function'
  );
}

function getConversationTitleFallback(convoId) {
  try {
    const hs = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : null;
    const st = hs?.store?.getState?.();
    const sum = convoId && st?.trajectorySummaries?.summaries?.[convoId];
    if (sum && sum.summary) return String(sum.summary).trim();
  } catch {}
  try {
    const dt = String(document.title || '')
      .replace(/\s*[-|]\s*Antigravity.*$/i, '')
      .trim();
    if (dt) return dt;
  } catch {}
  return convoId ? convoId.slice(0, 8) : 'Antigravity';
}

function resolveActiveWorkspacePath(convoId) {
  try {
    const hs = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : null;
    const st = hs?.store?.getState?.();
    const summaries = st?.trajectorySummaries?.summaries || {};
    const targetSum =
      (convoId && summaries[convoId]) ||
      (st?.conversation?.convoState?.cascadeId &&
        summaries[st.conversation.convoState.cascadeId]) ||
      null;
    const rawUri =
      targetSum?.workspaces?.[0]?.workspaceFolderAbsoluteUri ||
      targetSum?.trajectoryMetadata?.workspaceUri ||
      '';
    if (rawUri) {
      let decoded = String(rawUri).trim();
      if (/^file:\/\//i.test(decoded)) {
        decoded = decodeURIComponent(decoded.replace(/^file:\/\//i, ''));
        if (/^\/[A-Za-z]:\//.test(decoded)) decoded = decoded.slice(1);
      }
      return decoded;
    }
    const projects = st?.sidebarProjects?.projects || [];
    const pid = targetSum?.trajectoryMetadata?.projectId;
    if (pid) {
      const proj = projects.find((p) => p && p.id === pid);
      if (proj && (proj.folderPath || proj.path)) return String(proj.folderPath || proj.path);
    }
  } catch {}
  return '';
}

function dispatchWebhookEvent(eventType, details = {}) {
  if (!isDesktopBridgeReady()) return false;
  if (!ctx.state || !ctx.state.webhookEnabled || !ctx.state.webhookUrl) return false;
  const evCfg = ctx.state.webhookEvents || {};
  if (evCfg[eventType] === false) return false;

  const now = Date.now();
  const convoId = String(details.conversationId || '').trim();
  const dedupeKey = `${eventType}:${convoId || 'global'}:${String(details.dedupeKey || '').slice(0, 80)}`;
  const prevSame = webhookDedupeMap.get(dedupeKey) || 0;
  if (now - prevSame < 15000) return false;
  const prevType = webhookLastEventTypeMs.get(eventType) || 0;
  if (now - prevType < 2000) return false;

  if (webhookDedupeMap.size >= 120) {
    const oldest = webhookDedupeMap.keys().next().value;
    if (oldest) webhookDedupeMap.delete(oldest);
  }
  webhookDedupeMap.set(dedupeKey, now);
  webhookLastEventTypeMs.set(eventType, now);

  const payload = {
    eventType,
    conversationId: convoId,
    title: String(details.title || getConversationTitleFallback(convoId)).slice(0, 160),
    summary: String(details.summary || '').slice(0, 480),
    timestamp: now
  };

  ctx
    .bridgeFetch('/api/webhook/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
    .catch(() => {});
  return true;
}

ctx.dispatchWebhookEvent = dispatchWebhookEvent;

function checkWebhookCompletionEvents(liveTelem) {
  if (!isDesktopBridgeReady() || !ctx.state?.webhookEnabled || !ctx.state?.webhookUrl) {
    return;
  }
  const now = Date.now();
  const evCfg = ctx.state.webhookEvents || {};
  if (evCfg.complete === false) return;

  // 1. Track active conversation busy -> idle transition (>= 6s without tail error)
  if (liveTelem && liveTelem.conversationId) {
    const cid = liveTelem.conversationId;
    const prev = webhookConvoRunState.get(cid);
    const hasErr = Boolean(liveTelem.tailErrorInfo && liveTelem.tailErrorInfo.category !== 'none');
    if (liveTelem.isBusy) {
      if (!prev || !prev.wasBusy) {
        webhookConvoRunState.set(cid, {
          wasBusy: true,
          busySinceMs: now - Math.round((Number(liveTelem.liveBusySec) || 0) * 1000),
          turnCount: Number(liveTelem.turnCount) || 0
        });
      } else {
        prev.turnCount = Math.max(prev.turnCount, Number(liveTelem.turnCount) || 0);
      }
    } else if (prev && prev.wasBusy) {
      const elapsedSec = Math.max(
        Number(liveTelem.lastTurnDurationSec) || 0,
        (now - (prev.busySinceMs || now)) / 1000
      );
      prev.wasBusy = false;
      if (!hasErr && elapsedSec >= 6) {
        const durText = formatDurationHuman(elapsedSec, false);
        const outTok = Number(liveTelem.lastTurn?.outputTokens || liveTelem.lastOutputTokens || 0);
        const modelTag = liveTelem.responseModel || liveTelem.modelName || '';
        const summary = tmT(
          `回合已完成 · 耗时 ${durText}${outTok > 0 ? ` · 输出 ${formatCompactTokens(outTok)}` : ''}${modelTag ? ` · ${modelTag}` : ''}`,
          `Turn finished · ${durText}${outTok > 0 ? ` · Out ${formatCompactTokens(outTok)}` : ''}${modelTag ? ` · ${modelTag}` : ''}`
        );
        dispatchWebhookEvent('complete', {
          conversationId: cid,
          title: getConversationTitleFallback(cid),
          summary,
          dedupeKey: `turn_${liveTelem.turnCount || prev.turnCount || 0}`
        });
      }
    }
  }

  // 2. Track background conversations via Redux trajectorySummaries
  try {
    const hs = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : null;
    const summaries = hs?.store?.getState?.()?.trajectorySummaries?.summaries;
    if (summaries && typeof summaries === 'object') {
      const activeCid = liveTelem?.conversationId || '';
      for (const [cid, sum] of Object.entries(summaries)) {
        if (!cid || cid === activeCid || !sum) continue;
        const meta = sum.trajectoryMetadata || {};
        const isRunning = Boolean(
          meta.running ||
            sum.running ||
            sum.notFullyIdle ||
            String(sum.status || '').toUpperCase().includes('RUNNING')
        );
        const prev = webhookConvoRunState.get(cid);
        if (!webhookBgSeeded) {
          if (isRunning) {
            webhookConvoRunState.set(cid, {
              wasBusy: true,
              busySinceMs: now,
              stepCount: Number(sum.stepCount || 0)
            });
          }
          continue;
        }
        if (isRunning) {
          if (!prev || !prev.wasBusy) {
            webhookConvoRunState.set(cid, {
              wasBusy: true,
              busySinceMs: now,
              stepCount: Number(sum.stepCount || 0)
            });
          } else {
            prev.stepCount = Math.max(prev.stepCount || 0, Number(sum.stepCount || 0));
          }
        } else if (prev && prev.wasBusy) {
          const elapsedSec = (now - (prev.busySinceMs || now)) / 1000;
          prev.wasBusy = false;
          if (!meta.killed && elapsedSec >= 6) {
            dispatchWebhookEvent('complete', {
              conversationId: cid,
              title: String(sum.summary || cid.slice(0, 8)),
              summary: tmT(
                `后台会话任务已完成 · 耗时 ${formatDurationHuman(elapsedSec, false)}`,
                `Background task finished · ${formatDurationHuman(elapsedSec, false)}`
              ),
              dedupeKey: `bg_${Number(sum.stepCount || prev.stepCount || 0)}`
            });
          }
        }
      }
      webhookBgSeeded = true;
    }
  } catch {}
}

async function fetchSqliteTelemetryFallback(convoId, force = false) {
  if (!convoId || !isDesktopBridgeReady()) return null;
  const now = Date.now();
  let rec = sqliteTelemetryCacheMap.get(convoId);
  if (rec) {
    if (!force && rec.data && now - rec.fetchedAt < 5000) return rec.data;
    if (!force && rec.failedAt && now - rec.failedAt < 8000) return rec.data || null;
    if (rec.inFlight) return rec.inFlight;
  } else {
    if (sqliteTelemetryCacheMap.size >= MAX_SQLITE_TELEM_CACHE) {
      const oldest = sqliteTelemetryCacheMap.keys().next().value;
      if (oldest) sqliteTelemetryCacheMap.delete(oldest);
    }
    rec = { data: null, fetchedAt: 0, failedAt: 0, inFlight: null };
    sqliteTelemetryCacheMap.set(convoId, rec);
  }

  rec.inFlight = (async () => {
    try {
      const resp = await ctx.bridgeFetch(
        `/api/telemetry/sqlite?conversationId=${encodeURIComponent(convoId)}`,
        { method: 'GET' }
      );
      if (resp && resp.ok) {
        const parsed = await resp.json().catch(() => null);
        if (parsed && parsed.ok) {
          rec.data = parsed;
          rec.fetchedAt = Date.now();
          rec.failedAt = 0;
          const activeId = resolveActiveConvoId(findCascadeAgentState());
          if (activeId === convoId) {
            if (typeof ctx.syncComposerTelemetryPill === 'function') ctx.syncComposerTelemetryPill();
            if (typeof ctx.syncTelemetryMonitorModal === 'function') ctx.syncTelemetryMonitorModal();
          }
          return rec.data;
        }
      }
      rec.failedAt = Date.now();
    } catch {
      rec.failedAt = Date.now();
    } finally {
      rec.inFlight = null;
    }
    return rec.data || null;
  })();

  return rec.inFlight;
}

function parseTrajectoryTimestampMs(ts) {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts > 1e12 ? ts : ts * 1000;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (typeof ts === 'object' && ts.seconds != null) {
    return Number(ts.seconds) * 1000 + Math.round(Number(ts.nanos || 0) / 1e6);
  }
  return 0;
}

function classifyTrajectoriesForMonitor(rawMap, activeCid) {
  const entries = [];
  if (rawMap && typeof rawMap === 'object') {
    for (const [cid, sum] of Object.entries(rawMap)) {
      if (!cid || !sum || typeof sum !== 'object') continue;
      if (sum.annotations && sum.annotations.deleted) continue;
      const meta = sum.trajectoryMetadata || {};
      const parentConversationId = String(
        meta.parentConversationId || sum.parentConversationId || sum.forkParentConversationId || ''
      ).trim();
      const rootConversationId = String(
        meta.rootConversationId || sum.rootConversationId || ''
      ).trim();
      const subSpec = meta.subagentSpec || sum.subagentSpec || null;
      const subagentRole = String(subSpec?.role || meta.subagentRole || '').trim();
      const subagentTypeName = String(subSpec?.typeName || meta.subagentTypeName || '').trim();
      const nestingDepth = Math.max(
        0,
        Number(meta.nestingDepth ?? (parentConversationId ? 1 : 0)) || 0
      );
      const killed = Boolean(meta.killed || sum.killed);
      const running = Boolean(
        !killed &&
          (meta.running ||
            sum.running ||
            sum.notFullyIdle ||
            String(sum.status || '').toUpperCase().includes('RUNNING'))
      );
      const stepCount = Number(sum.stepCount || meta.stepCount || 0);
      const lastModifiedMs = parseTrajectoryTimestampMs(sum.lastModifiedTime || meta.lastModifiedTime);
      const sqlRec = sqliteTelemetryCacheMap.get(cid)?.data || null;
      const lastValid = lastValidContextMap.get(cid) || null;
      const rawEstCtx = Number(
        sum.contextWindowUsage?.estimatedTokensUsed ||
          meta.estimatedTokensUsed ||
          lastValid?.contextTokens ||
          sqlRec?.contextWindow?.estimatedTokensUsed ||
          0
      );
      const maxCtx =
        Number(
          sum.contextWindowUsage?.maxContextTokens ||
            lastValid?.maxContextTokens ||
            sqlRec?.contextWindow?.maxContextTokens ||
            0
        ) || DEFAULT_CONTEXT_WINDOW_CAP;
      const title =
        String(sum.summary || meta.title || subagentRole || subagentTypeName || cid.slice(0, 8))
          .replace(/\s+/g, ' ')
          .trim();

      entries.push({
        cascadeId: cid,
        title,
        parentConversationId,
        rootConversationId,
        subagentRole,
        subagentTypeName,
        nestingDepth,
        killed,
        running,
        stepCount,
        lastModifiedMs,
        contextTokens: rawEstCtx,
        maxContextTokens: maxCtx,
        isSubagent: Boolean(parentConversationId || subagentRole || subagentTypeName || nestingDepth > 0)
      });
    }
  }

  const activeEntry = entries.find((e) => e.cascadeId === activeCid) || null;
  const activeRootId = activeEntry?.rootConversationId || activeCid || '';
  const now = Date.now();
  const recentCutoff = now - 24 * 3600 * 1000;

  const subagents = [];
  const parallel = [];

  for (const item of entries) {
    if (item.cascadeId === activeCid) continue;
    const belongsToActiveTree = Boolean(
      activeCid &&
        (item.parentConversationId === activeCid ||
          (activeRootId &&
            (item.rootConversationId === activeRootId ||
              item.parentConversationId === activeRootId)))
    );
    if (belongsToActiveTree) {
      if (item.running || item.lastModifiedMs >= recentCutoff || item.stepCount > 0) {
        subagents.push(item);
      }
    } else if (item.running) {
      parallel.push(item);
    }
  }

  subagents.sort(
    (a, b) =>
      Number(b.running) - Number(a.running) ||
      a.nestingDepth - b.nestingDepth ||
      b.lastModifiedMs - a.lastModifiedMs
  );
  parallel.sort((a, b) => b.lastModifiedMs - a.lastModifiedMs);

  subagentMonitorState.activeConvoId = activeCid || '';
  subagentMonitorState.activeRootId = activeRootId;
  subagentMonitorState.subagents = subagents.slice(0, 14);
  subagentMonitorState.parallel = parallel.slice(0, 10);
  subagentMonitorState.totalCount = entries.length;
  return subagentMonitorState;
}

function getLiveSubagentSnapshot(activeCid) {
  if (!subagentMonitorState.rawSummaries) {
    try {
      const hs = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : null;
      const reduxSummaries = hs?.store?.getState?.()?.trajectorySummaries?.summaries;
      if (reduxSummaries && typeof reduxSummaries === 'object') {
        subagentMonitorState.rawSummaries = reduxSummaries;
      }
    } catch {}
  }
  return classifyTrajectoriesForMonitor(subagentMonitorState.rawSummaries, activeCid);
}

async function fetchAllTrajectoriesSnapshot(force = false) {
  const now = Date.now();
  const activeCid = resolveActiveConvoId(findCascadeAgentState());
  if (!force && subagentMonitorState.fetchedAt > 0 && now - subagentMonitorState.fetchedAt < 4000) {
    return getLiveSubagentSnapshot(activeCid);
  }
  if (subagentMonitorState.inFlight) return subagentMonitorState.inFlight;

  subagentMonitorState.inFlight = (async () => {
    let rawMap = null;
    try {
      const svc = resolveCascadeAgentService();
      if (svc && typeof svc.getAllCascadeTrajectories === 'function') {
        const resp = await svc.getAllCascadeTrajectories({});
        rawMap = resp?.trajectorySummaries || resp?.summaries || null;
      }
    } catch {}

    if (!rawMap && typeof fetch === 'function') {
      try {
        const rawCsrf = window.__APP_CONFIG__ && window.__APP_CONFIG__.csrfToken;
        const csrf = typeof rawCsrf === 'string' ? rawCsrf.trim() : '';
        const headers = {
          'content-type': 'application/json',
          'connect-protocol-version': '1'
        };
        if (csrf) headers['x-codeium-csrf-token'] = csrf;
        const r = await fetch(
          '/exa.language_server_pb.LanguageServerService/GetAllCascadeTrajectories',
          {
            method: 'POST',
            headers,
            credentials: 'same-origin',
            body: '{}'
          }
        );
        if (r && r.ok) {
          const json = await r.json().catch(() => null);
          rawMap = json?.trajectorySummaries || json?.summaries || null;
        }
      } catch {}
    }

    if (!rawMap) {
      try {
        const hs = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : null;
        rawMap = hs?.store?.getState?.()?.trajectorySummaries?.summaries || null;
      } catch {}
    }

    if (rawMap && typeof rawMap === 'object') {
      subagentMonitorState.rawSummaries = rawMap;
      subagentMonitorState.fetchedAt = Date.now();
    }

    const snap = classifyTrajectoriesForMonitor(subagentMonitorState.rawSummaries, activeCid);

    // Lazily enrich active subagents / parallel sessions missing context tokens via SQLite fallback
    if (isDesktopBridgeReady()) {
      const needCtx = [...snap.subagents, ...snap.parallel]
        .filter((it) => it.contextTokens === 0 && (it.running || it.stepCount > 0))
        .slice(0, 5);
      for (const item of needCtx) {
        fetchSqliteTelemetryFallback(item.cascadeId, false)
          .then((sqlRes) => {
            if (sqlRes && sqlRes.contextWindow?.estimatedTokensUsed > 0) {
              classifyTrajectoriesForMonitor(subagentMonitorState.rawSummaries, activeCid);
              if (typeof ctx.syncTelemetryMonitorModal === 'function') {
                ctx.syncTelemetryMonitorModal();
              }
            }
          })
          .catch(() => {});
      }
    }

    subagentMonitorState.inFlight = null;
    if (typeof ctx.syncTelemetryMonitorModal === 'function') {
      ctx.syncTelemetryMonitorModal();
    }
    return snap;
  })();

  return subagentMonitorState.inFlight;
}

function estimateSemanticContextBlocks(
  steps,
  systemPromptTokens,
  toolsTokens,
  contextTokens,
  maxContextTokens
) {
  const sysTok = Math.max(0, Math.round(Number(systemPromptTokens) || 0));
  const toolDefTok = Math.max(0, Math.round(Number(toolsTokens) || 0));
  const totalCtx = Math.max(0, Math.round(Number(contextTokens) || 0));
  const maxCap = Math.max(totalCtx, Math.round(Number(maxContextTokens) || DEFAULT_CONTEXT_WINDOW_CAP));
  const msgBudget = Math.max(0, totalCtx - sysTok - toolDefTok);

  let rawUser = 0;
  let rawAssist = 0;
  let rawToolCall = 0;
  let rawToolResult = 0;
  let rawOther = 0;

  if (Array.isArray(steps) && steps.length > 0) {
    for (const s of steps) {
      const sc = String(s?.step?.case || '');
      const val = s?.step?.value;
      if (!sc) continue;
      if (sc === 'userInput') {
        const txt = extractUserInputPromptText(val);
        rawUser += Math.max(12, estimateDomTextTokens(txt || safeJsonStringifyForTokenEstimate(val)));
      } else if (sc === 'plannerResponse') {
        const muOut = Number(s?.metadata?.modelUsage?.outputTokens || 0);
        const est =
          muOut > 0
            ? muOut
            : estimateDomTextTokens(
                String(val?.modifiedResponse || val?.response || '') +
                  String(val?.thinking || '')
              );
        rawAssist += Math.max(16, est);
        if (Array.isArray(val?.toolCalls) && val.toolCalls.length > 0) {
          rawToolCall += Math.max(
            12,
            Math.round(safeJsonStringifyForTokenEstimate(val.toolCalls).length / 3.6)
          );
        }
      } else if (sc === 'systemMessage' || sc === 'checkpoint' || sc === 'errorMessage') {
        rawOther += Math.max(8, Math.round(safeJsonStringifyForTokenEstimate(val).length / 3.8));
      } else {
        // Built-in & MCP tool steps: separate call args from tool output/result
        let callBytes = 0;
        let resBytes = 0;
        if (val && typeof val === 'object') {
          for (const [k, v] of Object.entries(val)) {
            if (v == null) continue;
            const len = safeJsonStringifyForTokenEstimate(v).length;
            if (
              /result|output|stdout|stderr|content|response|matches|files|lines|diff|body|summary|entries|items/i.test(
                k
              )
            ) {
              resBytes += len;
            } else {
              callBytes += len;
            }
          }
        }
        rawToolCall += Math.max(10, Math.round(callBytes / 3.6));
        rawToolResult += Math.max(16, Math.round(resBytes / 3.6));
      }
    }
  }

  let userTok = 0;
  let assistTok = 0;
  let toolCallTok = 0;
  let toolResultTok = 0;
  let otherTok = 0;

  const rawSum = rawUser + rawAssist + rawToolCall + rawToolResult + rawOther;
  if (msgBudget > 0 && rawSum > 0) {
    const ratio = msgBudget / rawSum;
    userTok = Math.round(rawUser * ratio);
    assistTok = Math.round(rawAssist * ratio);
    toolCallTok = Math.round(rawToolCall * ratio);
    toolResultTok = Math.round(rawToolResult * ratio);
    otherTok = Math.max(0, msgBudget - userTok - assistTok - toolCallTok - toolResultTok);
  } else if (msgBudget > 0) {
    userTok = Math.round(msgBudget * 0.22);
    assistTok = Math.round(msgBudget * 0.38);
    toolCallTok = Math.round(msgBudget * 0.12);
    toolResultTok = Math.round(msgBudget * 0.22);
    otherTok = Math.max(0, msgBudget - userTok - assistTok - toolCallTok - toolResultTok);
  }

  const usedTotal = sysTok + toolDefTok + userTok + assistTok + toolCallTok + toolResultTok + otherTok;
  const freeTok = Math.max(0, maxCap - usedTotal);

  return {
    maxCap,
    usedTotal,
    free: freeTok,
    blocks: [
      { id: 'system', zh: '系统指令', en: 'System Prompt', tokens: sysTok },
      { id: 'tools', zh: '工具定义', en: 'Tool Defs', tokens: toolDefTok },
      { id: 'user', zh: '用户消息', en: 'User Msgs', tokens: userTok },
      { id: 'assistant', zh: '助手回复', en: 'Assistant', tokens: assistTok },
      { id: 'toolCall', zh: '工具调用', en: 'Tool Calls', tokens: toolCallTok },
      { id: 'toolResult', zh: '工具结果', en: 'Tool Results', tokens: toolResultTok },
      { id: 'other', zh: '其他开销', en: 'Other', tokens: otherTok },
      { id: 'free', zh: '剩余空间', en: 'Free Space', tokens: freeTok }
    ]
  };
}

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
    attachmentSummary: null,
    stepSemanticWeights: null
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
    fetchSqliteTelemetryFallback(convoId, force).catch(() => {});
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
        cacheEntry.stepSemanticWeights = estimateSemanticContextBlocks(allSteps, 0, 0, 10000, 10000);
        cacheEntry.responseModel =
          extractServedResponseModel(allSteps, genMetaList, resp?.trajectory?.metadata) ||
          cacheEntry.responseModel ||
          '';
        if (!cacheEntry.responseModel || !cacheEntry.genTiming?.latest?.ttftSec) {
          fetchSqliteTelemetryFallback(convoId, false).catch(() => {});
        }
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
      fetchSqliteTelemetryFallback(convoId, false).catch(() => {});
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
  const inputPlusCacheRead = inputTokens + cacheReadTokens;
  const cwu = st.contextWindowUsage;
  const officialEstimated = Number(cwu?.estimatedTokensUsed || 0);
  let maxContextTokens = Number(cwu?.maxContextTokens || 0) || DEFAULT_CONTEXT_WINDOW_CAP;
  let contextTokens = Math.max(
    officialEstimated > 0 ? officialEstimated : promptSideTokens + lastResponseTokens,
    inputPlusCacheRead
  );
  let cacheHitPct =
    promptSideTokens > 0 ? Math.round((cacheReadTokens / promptSideTokens) * 1000) / 10 : 0;

  const sqliteData = convoId ? sqliteTelemetryCacheMap.get(convoId)?.data || null : null;
  if (sqliteData && sqliteData.ok) {
    const sqlCw = sqliteData.contextWindow || {};
    const sqlLatestChat = sqliteData.latest?.chatModel || {};
    const sqlUsage = sqlLatestChat.usage || {};
    const sqlInPlusCache =
      (Number(sqlUsage.inputTokens) || 0) + (Number(sqlUsage.cacheReadTokens) || 0);
    const sqlEstCtx = Math.max(Number(sqlCw.estimatedTokensUsed) || 0, sqlInPlusCache);
    if (sqlEstCtx > contextTokens) {
      contextTokens = sqlEstCtx;
    }
    if (!Number(cwu?.maxContextTokens) && Number(sqlCw.maxContextTokens) > 0) {
      maxContextTokens = Number(sqlCw.maxContextTokens);
    }
    if (cacheHitPct === 0) {
      const sqlPrompt =
        (Number(sqlUsage.inputTokens) || 0) +
        (Number(sqlUsage.cacheWriteTokens) || 0) +
        (Number(sqlUsage.cacheReadTokens) || 0);
      if (sqlPrompt > 0) {
        cacheHitPct = Math.round(((Number(sqlUsage.cacheReadTokens) || 0) / sqlPrompt) * 1000) / 10;
      }
    }
  }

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
  let responseModel =
    extractServedResponseModel(steps, genList, ts.metadata) || cacheEntry?.responseModel || '';
  if (!responseModel && sqliteData && sqliteData.ok) {
    const sqlModel = sqliteData.responseModel || sqliteData.modelDisplayName || '';
    if (isMeaningfulServedModelId(sqlModel)) {
      responseModel = String(sqlModel).trim();
    }
  }

  let resolvedTtftSec =
    Math.round((serverTtftSec || lastTurn?.lastStepTtftSec || 0) * 100) / 100;
  let resolvedStreamSec = Math.round((serverStreamSec || 0) * 100) / 100;
  if (sqliteData && sqliteData.ok) {
    const sqlLatestChat = sqliteData.latest?.chatModel || {};
    const sqlUsage = sqlLatestChat.usage || {};
    const sqlTtft =
      Number(sqlLatestChat.timeToFirstTokenSec) || Number(sqliteData.totals?.avgTtftSec) || 0;
    const sqlStream =
      Number(sqlLatestChat.streamingDurationSec) || Number(sqliteData.totals?.avgStreamingSec) || 0;
    if (resolvedTtftSec <= 0 && sqlTtft > 0) {
      resolvedTtftSec = Math.round(sqlTtft * 100) / 100;
    }
    if (resolvedStreamSec <= 0 && sqlStream > 0) {
      resolvedStreamSec = Math.round(sqlStream * 100) / 100;
    }
    if (tokPerSec <= 0 && sqlStream > 0.08) {
      const sqlOut =
        Number(sqlUsage.outputTokens) ||
        (Number(sqliteData.totals?.callCount) > 0
          ? Number(sqliteData.totals?.outputTokens || 0) / Number(sqliteData.totals.callCount)
          : 0);
      if (sqlOut > 0) {
        tokPerSec = Math.round((sqlOut / sqlStream) * 10) / 10;
      }
    }
  }

  if (
    convoId &&
    (contextTokens === 0 ||
      resolvedTtftSec <= 0 ||
      tokPerSec <= 0 ||
      !responseModel ||
      !Number(cwu?.maxContextTokens))
  ) {
    fetchSqliteTelemetryFallback(convoId, false).catch(() => {});
  }

  const semanticBlocks = estimateSemanticContextBlocks(
    steps,
    systemPromptTokens,
    toolsTokens,
    contextTokens,
    maxContextTokens
  );
  if (
    steps.length < totalSteps &&
    cacheEntry?.stepSemanticWeights &&
    cacheEntry.stepSemanticWeights.blocks
  ) {
    // Re-proportion message sub-blocks using full-trajectory weights when stepsInSlice is truncated
    const msgBudget = Math.max(0, contextTokens - systemPromptTokens - toolsTokens);
    const wBlocks = cacheEntry.stepSemanticWeights.blocks;
    const wMap = {};
    let wSum = 0;
    for (const b of wBlocks) {
      if (['user', 'assistant', 'toolCall', 'toolResult', 'other'].includes(b.id)) {
        wMap[b.id] = b.tokens;
        wSum += b.tokens;
      }
    }
    if (wSum > 0 && msgBudget > 0) {
      let assigned = 0;
      for (const blk of semanticBlocks.blocks) {
        if (['user', 'assistant', 'toolCall', 'toolResult'].includes(blk.id)) {
          blk.tokens = Math.round((wMap[blk.id] / wSum) * msgBudget);
          assigned += blk.tokens;
        }
      }
      const otherBlk = semanticBlocks.blocks.find((b) => b.id === 'other');
      if (otherBlk) otherBlk.tokens = Math.max(0, msgBudget - assigned);
    }
  }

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
    semanticBlocks,
    sqliteSource: sqliteData?.source || '',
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

  const colorful = isColorModeActive();
  const accentTone = tmTone('accent');
  const purpleTone = tmTone('purple');
  const warningTone = tmTone('warning');
  const successTone = tmTone('success');

  const windowCap = data.maxContextTokens || DEFAULT_CONTEXT_WINDOW_CAP;
  const ctxColor = getContextPressureColor(data.contextTokens, windowCap);
  const rawPct = Math.min(100, Math.round((data.contextTokens / windowCap) * 1000) / 10);
  const barPct = Math.min(100, Math.max(2, Math.round((data.contextTokens / windowCap) * 100)));
  const ringSvg = buildContextRingSvg(data.contextTokens, ctxColor, 16, 2.2, windowCap);

  const lt = data.lastTurn;
  const ltOut =
    (lt ? lt.outputTokens : data.lastOutputTokens) + (lt?.isRunning ? data.liveStepTokens || 0 : 0);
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

  const busyDotColor = colorful ? TM_COLOR_SUCCESS : 'var(--foreground)';
  const busyDot = data.isBusy
    ? `<span style="display:inline-flex;align-items:center;gap:4px;font-size:10.5px;padding:1px 6px;border-radius:9999px;background:${successTone.bg};color:${successTone.fg};border:1px solid ${successTone.bd};font-weight:600;"><span style="width:6px;height:6px;border-radius:9999px;background:${busyDotColor};"></span>${tmT(
        '实时生成中',
        'Streaming'
      )}</span>`
    : '';

  const makeCard = (iconSvg, titleText, badgeHtml, mainHtml, subHtml) =>
    `<div style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:${TM_BG_CARD};display:flex;flex-direction:column;gap:4px;min-width:0;"><div style="display:flex;align-items:center;justify-content:space-between;gap:6px;"><span style="display:inline-flex;align-items:center;gap:5px;font-size:11.5px;color:var(--muted-foreground);font-weight:500;min-width:0;">${iconSvg}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${titleText}</span></span>${badgeHtml}</div><div style="font-size:15px;font-weight:700;color:var(--foreground);font-variant-numeric:tabular-nums;display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;">${mainHtml}</div><div style="font-size:11px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;line-height:1.4;">${subHtml}</div></div>`;

  const uiModelSafe = tmEsc(data.modelName || data.responseModel || 'Active Model');
  const hasDistinctServed =
    Boolean(data.responseModel) &&
    String(data.responseModel).toLowerCase() !== String(data.modelName || '').toLowerCase();
  const servedBadgeHtml = data.responseModel
    ? `<code data-agyplus-role="tm-response-model" title="${tmEsc(
        tmT(`实际响应模型：${data.responseModel}`, `Served model: ${data.responseModel}`)
      )}" style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10px;padding:1px 5px;border-radius:4px;background:${accentTone.bg};color:${accentTone.fg};border:1px solid ${accentTone.bd};max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${tmEsc(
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
    TM_SVG_BOLT(13),
    tmT('输出速率', 'Output Speed'),
    busyDot ||
      `<span style="font-size:10.5px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${uiModelSafe}</span>`,
    `<span style="color:${accentTone.fg};">${
      data.tokPerSec > 0 ? `${data.tokPerSec} tok/s` : '--'
    }</span><span style="font-size:11.5px;font-weight:500;color:var(--muted-foreground);">${tmT(
      `本轮均值 ${data.lastTurnTokPerSec || '--'} tok/s`,
      `Turn avg ${data.lastTurnTokPerSec || '--'} tok/s`
    )}</span>`,
    `<div>${speedSubBase}</div>${modelSubLine}`
  );

  const tokenCard = makeCard(
    TM_SVG_LAYERS(13),
    tmT('轮次 Token', 'Turn Tokens'),
    `<span style="font-size:10.5px;padding:1px 6px;border-radius:9999px;background:${purpleTone.bg};color:${purpleTone.fg};border:1px solid ${purpleTone.bd};font-weight:600;font-variant-numeric:tabular-nums;">${tmT(
      `会话总消耗 ${formatCompactTokens(sessionTotal)}`,
      `Session Total ${formatCompactTokens(sessionTotal)}`
    )}</span>`,
    `<span>${tmT('本轮总消耗', 'Turn Total')} <strong style="color:${purpleTone.fg};">${formatCompactTokens(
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
    TM_SVG_CLOCK(13),
    tmT('会话耗时', 'Session Duration'),
    `<span style="font-size:10.5px;padding:1px 6px;border-radius:9999px;background:${warningTone.bg};color:${warningTone.fg};border:1px solid ${warningTone.bd};font-weight:600;font-variant-numeric:tabular-nums;">${tmT(
      `共 ${data.turnCount} 轮 / ${data.totalSteps} 步`,
      `${data.turnCount} Turns / ${data.totalSteps} Steps`
    )}</span>`,
    `<span style="color:${warningTone.fg};">${formatDurationHuman(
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
  const attHasWarn = Boolean(att && att.warnings && att.warnings.length > 0);
  const attChipHtml =
    att && att.count > 0
      ? ` · <span title="${tmEsc(
          attHasWarn
            ? att.warnings.join(' | ')
            : tmT('本地多模态图像切片/文档预估开销', 'Multimodal attachment token estimate')
        )}" style="display:inline-flex;align-items:center;gap:3px;color:${
          attHasWarn ? TM_COLOR_WARNING : 'var(--foreground)'
        };font-weight:500;vertical-align:middle;">${TM_SVG_PAPERCLIP(11)}<span>${
          att.count
        } (${formatCompactTokens(att.estimatedTokens)})</span>${
          attHasWarn ? TM_SVG_ALERT(11, TM_COLOR_WARNING) : ''
        }</span>`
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
    const segSysBg = colorful
      ? TM_COLOR_ACCENT
      : 'color-mix(in srgb, var(--foreground) 38%, transparent)';
    const segToolBg = colorful
      ? TM_COLOR_WARNING
      : 'color-mix(in srgb, var(--foreground) 62%, transparent)';
    const segMsgBg = colorful
      ? TM_COLOR_PURPLE
      : 'color-mix(in srgb, var(--foreground) 86%, transparent)';
    ctxProgressInnerHtml = `<div title="${partTip}" style="width:${barPct}%;height:100%;display:flex;border-radius:9999px;overflow:hidden;"><div style="width:${sysPct}%;height:100%;background:${segSysBg};"></div><div style="width:${toolPct}%;height:100%;background:${segToolBg};"></div><div style="width:${msgPct}%;height:100%;background:${segMsgBg};"></div></div>`;
  }

  const ctxCard = makeCard(
    TM_SVG_GAUGE(13),
    tmT('上下文与缓存', 'Context & Cache'),
    `<span style="font-size:10.5px;padding:1px 6px;border-radius:9999px;background:${accentTone.bg};color:${accentTone.fg};border:1px solid ${accentTone.bd};font-weight:600;font-variant-numeric:tabular-nums;">${tmT(
      `缓存命中 ${data.cacheHitPct}%`,
      `Cache ${data.cacheHitPct}%`
    )}</span>`,
    `<span style="display:inline-flex;align-items:center;gap:5px;color:${ctxColor};">${ringSvg}${data.contextTokens.toLocaleString()}</span><span style="font-size:11.5px;font-weight:500;color:var(--muted-foreground);">/ ${formatCompactTokens(
      windowCap
    )} (${rawPct}%)</span>`,
    `<div style="width:100%;height:4px;border-radius:9999px;background:color-mix(in srgb, var(--foreground) 12%, transparent);overflow:hidden;margin:2px 0 3px;">${ctxProgressInnerHtml}</div>` +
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

  const accentTone = tmTone('accent');
  const purpleTone = tmTone('purple');
  const warningTone = tmTone('warning');
  const successTone = tmTone('success');

  for (const item of turns) {
    const row = document.createElement('div');
    row.setAttribute('data-agyplus-turn-step', String(item.stepIndex));
    row.setAttribute('data-agyplus-turn-index', String(item.turnIndex));
    row.setAttribute('data-agyplus-turn-start', String(Math.round(Number(item.startSec) || 0)));
    row.setAttribute('data-agyplus-turn-end', String(Math.round(Number(item.endSec) || 0)));
    row.setAttribute('data-agyplus-turn-out', String(item.outputTokens || 0));
    row.className = 'px-3.5 py-2.5 w-full hover:bg-secondary/45 transition-colors cursor-pointer';
    row.style.cssText = 'display:flex;flex-direction:column;gap:4px;';
    row.title = tmT('定位到该轮对话', 'Jump to this turn');

    const topLine = document.createElement('div');
    topLine.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;';

    const leftTitle = document.createElement('div');
    leftTitle.style.cssText = 'display:flex;align-items:center;gap:6px;min-width:0;flex:1;';
    const turnBadge = `<span style="font-size:11px;font-weight:700;padding:1px 6px;border-radius:6px;background:${accentTone.bg};color:${accentTone.fg};border:1px solid ${accentTone.bd};font-variant-numeric:tabular-nums;flex-shrink:0;">#${item.turnIndex}</span>`;
    const runBadge = item.isRunning
      ? `<span style="font-size:10px;padding:1px 5px;border-radius:4px;background:${successTone.bg};color:${successTone.fg};border:1px solid ${successTone.bd};font-weight:600;flex-shrink:0;">${tmT(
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
        ? `<span style="display:inline-flex;align-items:center;gap:3px;font-size:11px;padding:1px 6px;border-radius:6px;background:${purpleTone.bg};color:${purpleTone.fg};border:1px solid ${purpleTone.bd};font-weight:600;">${TM_SVG_LAYERS(
            11
          )}<span>${formatCompactTokens(itemTotalTok)}</span></span>`
        : '';
    const speedPill =
      item.tokPerSec > 0
        ? `<span style="display:inline-flex;align-items:center;gap:3px;font-size:11px;padding:1px 6px;border-radius:6px;background:${accentTone.bg};color:${accentTone.fg};border:1px solid ${accentTone.bd};font-weight:600;">${TM_SVG_BOLT(
            11
          )}<span>${item.tokPerSec} tok/s</span></span>`
        : '';
    const durPill = `<span style="display:inline-flex;align-items:center;gap:3px;font-size:11px;padding:1px 6px;border-radius:6px;background:${warningTone.bg};color:${warningTone.fg};border:1px solid ${warningTone.bd};font-weight:600;">${TM_SVG_CLOCK(
      11
    )}<span>${formatDurationHuman(item.turnDurationSec)}</span></span>`;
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
    )}: <strong style="color:${purpleTone.fg};">${formatCompactTokens(itemOutTok)}</strong> (${tmT(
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
      (r) =>
        Math.abs((Number(r.getAttribute('data-agyplus-turn-out')) || 0) - Number(opts.highlightOutTok)) <= 5
    );
  }
  if (!targetRow) return;

  const accentTone = tmTone('accent');
  rows.forEach((r) => {
    r.removeAttribute('data-agyplus-highlighted');
    r.style.background = '';
    r.style.boxShadow = '';
  });
  targetRow.setAttribute('data-agyplus-highlighted', 'true');
  targetRow.style.background = accentTone.bg;
  targetRow.style.boxShadow = `inset 3px 0 0 ${accentTone.fg}`;
  if (!opts.silentScroll) {
    try {
      targetRow.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } catch {}
  }
}

ctx.closeTelemetryMonitorModal = function closeTelemetryMonitorModal() {
  if (window.__AGYPLUS_TM_ESC_HANDLER__) {
    window.removeEventListener('keydown', window.__AGYPLUS_TM_ESC_HANDLER__, true);
    delete window.__AGYPLUS_TM_ESC_HANDLER__;
  }
  if (window.__AGYPLUS_TM_RESIZE_HANDLER__) {
    window.removeEventListener('resize', window.__AGYPLUS_TM_RESIZE_HANDLER__);
    delete window.__AGYPLUS_TM_RESIZE_HANDLER__;
  }
  if (typeof ctx.closeTelemetryPopover === 'function') {
    ctx.closeTelemetryPopover();
  }
  document
    .querySelectorAll(`[data-agyplus-ext="${TELEMETRY_MODAL_ATTR}"]`)
    .forEach((el) => el.remove());
};

function build14DayUsageTrendHtml() {
  const bData = bridgeLedgerCache.data;
  const localLedger = readDailyUsageLedger();
  const is52w = activeUsageChartTab === '52w';
  const colorful = isColorModeActive();
  const accentTone = tmTone('accent');
  const successTone = tmTone('success');

  const tabBtnStyle = (active) =>
    `display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:${
      active ? '600' : '500'
    };border:1px solid ${active ? accentTone.bd : 'transparent'};background:${
      active ? accentTone.bg : 'transparent'
    };color:${active ? accentTone.fg : 'var(--muted-foreground)'};cursor:pointer;line-height:1.35;outline:none;`;

  const tabsHtml = `<div style="display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:8px;background:${TM_BG_SUBTLE};border:1px solid var(--border);"><button type="button" data-agyplus-tm-tab="14d" style="${tabBtnStyle(
    !is52w
  )}">${TM_SVG_CHART(12)}<span>${tmT('近 14 天', '14 Days')}</span></button><button type="button" data-agyplus-tm-tab="52w" style="${tabBtnStyle(
    is52w
  )}">${TM_SVG_GRID(12)}<span>${tmT('52 周热力图', '52w Heatmap')}</span></button></div>`;

  let crossEndHtml = '';
  if (bData && bData.totals && bData.pricing) {
    const deskTok = Number(bData.totals.desktopTokens) || 0;
    const cliTok = Number(bData.totals.cliTokens) || 0;
    const mUsd = Number(bData.pricing.monthCostUsd) || 0;
    const roi = Number(bData.pricing.monthRoiMultiplier) || 0;
    const fam = bData.pricing.byFamily || {};
    const priceTip = tmEsc(
      tmT(
        `跨端持久化账本（清理历史不回退） · 按官方标准定价等效折算（含缓存写入成本）\nGemini $${(
          Number(fam.gemini?.costUsd) || 0
        ).toFixed(2)} · Claude $${(Number(fam.claude?.costUsd) || 0).toFixed(2)} · GPT $${(
          Number(fam.gpt?.costUsd) || 0
        ).toFixed(2)}${
          Number(fam.baseline?.costUsd) > 0
            ? ` · 未标模型历史基线 $${Number(fam.baseline.costUsd).toFixed(2)}`
            : ''
        }\n累计折算 $${(Number(bData.pricing.totalCostUsd) || 0).toFixed(2)}（参考月费 $${
          bData.pricing.proMonthlyReferenceUsd || 19.99
        }）`,
        `Persistent cross-device ledger (survives cache cleanup) · Estimated official API value (including cache writes)\nGemini $${(
          Number(fam.gemini?.costUsd) || 0
        ).toFixed(2)} · Claude $${(Number(fam.claude?.costUsd) || 0).toFixed(2)} · GPT $${(
          Number(fam.gpt?.costUsd) || 0
        ).toFixed(2)}\nAll-time $${(Number(bData.pricing.totalCostUsd) || 0).toFixed(2)}`
      )
    );
    const roiBadge =
      roi >= 1
        ? ` <span style="padding:0 5px;border-radius:4px;background:${successTone.bg};color:${successTone.fg};border:1px solid ${successTone.bd};font-weight:600;font-size:10px;">${roi.toFixed(
            1
          )}x</span>`
        : '';
    crossEndHtml = `<span title="${priceTip}" style="display:inline-flex;align-items:center;gap:6px;padding:1px 7px;border-radius:6px;background:${TM_BG_SUBTLE};border:1px solid var(--border);font-size:10.5px;color:var(--muted-foreground);cursor:help;"><span>Desktop <strong style="color:var(--foreground);">${formatCompactTokens(
      deskTok
    )}</strong> · CLI <strong style="color:var(--foreground);">${formatCompactTokens(
      cliTok
    )}</strong></span><span style="opacity:0.4;">|</span><span>${tmT(
      '本月折算',
      'Mo. Value'
    )} <strong style="color:${successTone.fg};">$${mUsd.toFixed(2)}</strong>${roiBadge}</span></span>`;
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

    const levelPalette = colorful
      ? [
          'color-mix(in srgb, var(--foreground) 8%, transparent)',
          'color-mix(in srgb, var(--agyplus-accent, #0284c7) 26%, transparent)',
          'color-mix(in srgb, var(--agyplus-accent, #0284c7) 48%, transparent)',
          'color-mix(in srgb, var(--agyplus-accent, #0284c7) 74%, transparent)',
          TM_COLOR_ACCENT
        ]
      : [
          'color-mix(in srgb, var(--foreground) 8%, transparent)',
          'color-mix(in srgb, var(--foreground) 24%, transparent)',
          'color-mix(in srgb, var(--foreground) 44%, transparent)',
          'color-mix(in srgb, var(--foreground) 66%, transparent)',
          'color-mix(in srgb, var(--foreground) 88%, transparent)'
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
        const isSelectedDate = Boolean(tmV2State.sankeyDate && tmV2State.sankeyDate === c.date);
        const ring = isSelectedDate
          ? `box-shadow:0 0 0 1.5px ${accentTone.fg};`
          : isToday
          ? 'box-shadow:0 0 0 1px var(--foreground);'
          : '';
        return `<div data-agyplus-heatmap-date="${tmEsc(
          c.date
        )}" title="${tip}" style="width:100%;height:8px;border-radius:2px;background:${bg};cursor:pointer;${ring}"></div>`;
      })
      .join('');

    const allTok = bData?.totals?.totalTokens ?? cells.reduce((s, c) => s + (c.total || 0), 0);
    const allUsd = Number(bData?.pricing?.totalCostUsd) || 0;
    const convoCnt = Number(bData?.totals?.conversationCount) || 0;
    const summaryRight = `<div style="display:inline-flex;align-items:center;gap:8px;font-size:11px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;">${crossEndHtml}<span>${tmT(
      '累计',
      'All-Time'
    )} <strong style="color:var(--foreground);">${formatCompactTokens(allTok)}</strong>${
      allUsd > 0 ? ` · <strong style="color:${successTone.fg};">$${allUsd.toFixed(2)}</strong>` : ''
    }${convoCnt > 0 ? ` · ${convoCnt} ${tmT('会话', 'convos')}` : ''}</span></div>`;

    const legendHtml = `<div style="display:flex;align-items:center;justify-content:space-between;font-size:10px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;"><span>${tmEsc(
      cells[0]?.date || ''
    )} — ${tmEsc(cells[cells.length - 1]?.date || '')} · ${tmT(
      '点击任意日期块下钻流向桑基图',
      'Click any day to drill down into Sankey flow'
    )}</span><span style="display:inline-flex;align-items:center;gap:3px;"><span>${tmT(
      '少',
      'Less'
    )}</span>${levelPalette
      .map(
        (col) =>
          `<span style="width:7px;height:7px;border-radius:1.5px;background:${col};display:inline-block;"></span>`
      )
      .join('')}<span>${tmT('多', 'More')}</span></span></div>`;

    return `<div style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:${TM_BG_CARD};display:flex;flex-direction:column;gap:8px;"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">${tabsHtml}${summaryRight}</div><div data-agyplus-role="tm-heatmap-grid" style="display:grid;grid-template-columns:repeat(52,minmax(0,1fr));grid-template-rows:repeat(7,8px);grid-auto-flow:column;gap:2px;">${gridCellsHtml}</div>${legendHtml}</div>`;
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

  const barInColor = colorful
    ? TM_COLOR_ACCENT
    : 'color-mix(in srgb, var(--foreground) 44%, transparent)';
  const barOutColor = colorful
    ? TM_COLOR_PURPLE
    : 'color-mix(in srgb, var(--foreground) 84%, transparent)';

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
          ? `<div style="width:100%;height:${outH}px;background:${barOutColor};border-radius:3px 3px 0 0;"></div><div style="width:100%;height:${inH}px;background:${barInColor};border-radius:${
              outH > 0 ? '0 0 3px 3px' : '3px'
            };"></div>`
          : `<div style="width:100%;height:2px;background:color-mix(in srgb, var(--foreground) 16%, transparent);border-radius:2px;"></div>`;
      return `<div data-agyplus-heatmap-date="${tmEsc(r.key)}" title="${tip}" style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;cursor:pointer;"><div style="width:100%;height:52px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;padding:0 2px;">${barInner}</div><span style="font-size:9.5px;line-height:1;color:${
        isToday ? accentTone.fg : 'var(--muted-foreground)'
      };font-weight:${isToday ? '600' : '400'};font-variant-numeric:tabular-nums;white-space:nowrap;">${
        showTick ? tmEsc(r.shortLabel) : '·'
      }</span></div>`;
    })
    .join('');

  return `<div style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:${TM_BG_CARD};display:flex;flex-direction:column;gap:8px;"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">${tabsHtml}<div style="display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:11px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;">${crossEndHtml}<span>${tmT(
    '14天合计',
    '14d Total'
  )} <strong style="color:var(--foreground);">${formatCompactTokens(
    sumAll
  )}</strong></span><span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:7px;height:7px;border-radius:2px;background:${barInColor};"></span>${tmT(
    '输入',
    'In'
  )} ${formatCompactTokens(
    sumIn
  )}</span><span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:7px;height:7px;border-radius:2px;background:${barOutColor};"></span>${tmT(
    '输出',
    'Out'
  )} ${formatCompactTokens(sumOut)}</span></div></div><div style="display:grid;grid-template-columns:repeat(14,minmax(0,1fr));gap:4px;align-items:end;">${barsHtml}</div></div>`;
}

// === Telemetry Monitor Modal v2 State, Data Fetchers & Visual Builders (P1-2 / P2-1 / P2-2 / P2-7) ===
const tmV2State = (window.__AGYPLUS_TM_V2_CACHE__ = window.__AGYPLUS_TM_V2_CACHE__ || {
  activeTab: 'overview', // 'overview' | 'context' | 'tools'
  anatomyMode: 'treemap', // 'treemap' | 'waffle'
  sankeyDate: '', // '' for all-time, or 'YYYY-MM-DD'
  sankeyVisible: false,
  sankeyData: null,
  sankeyKey: '',
  sankeyLoading: false,
  sankeyError: '',
  quotaZoom: '7d', // '24h' | '7d' | '14d'
  quotaOffsetMs: 0,
  quotaPool: 'all', // 'all' | 'gemini' | 'third-party'
  toolsDays: 14,
  toolsFilter: 'all', // 'all' | 'builtin' | 'mcp' | 'servers'
  toolsData: null,
  compactionData: null,
  toolsFetchedAt: 0,
  toolsFetchedDays: 0,
  toolsLoading: false,
  toolsError: '',
  contextData: null,
  contextWorkspace: '',
  contextFetchedAt: 0,
  contextLoading: false,
  contextError: '',
  contextSearch: '',
  contextSelectedId: '',
  contextReadCache: {},
  contextReadLoading: false,
  contextReadError: ''
});

function formatMsHuman(msRaw) {
  const ms = Number(msRaw) || 0;
  if (ms <= 0) return '--';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(ms >= 10000 ? 1 : 2)}s`;
}

function formatBytesHuman(bytesRaw) {
  const b = Math.max(0, Number(bytesRaw) || 0);
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

async function fetchToolsAndCompactionData(days = tmV2State.toolsDays, force = false) {
  if (!isDesktopBridgeReady()) return null;
  const now = Date.now();
  if (
    !force &&
    tmV2State.toolsData &&
    tmV2State.toolsFetchedDays === days &&
    now - tmV2State.toolsFetchedAt < 20000
  ) {
    return { tools: tmV2State.toolsData, compaction: tmV2State.compactionData };
  }
  if (tmV2State.toolsLoading) return null;
  tmV2State.toolsLoading = true;
  tmV2State.toolsError = '';
  try {
    const resp = await ctx.bridgeFetch(`/api/telemetry/tools?days=${encodeURIComponent(days)}`, {
      method: 'GET'
    });
    const json = resp && resp.ok ? await resp.json().catch(() => null) : null;
    if (json && json.ok !== false) {
      tmV2State.toolsData = json.tools || null;
      tmV2State.compactionData = json.compaction || null;
      tmV2State.toolsFetchedAt = Date.now();
      tmV2State.toolsFetchedDays = days;
      tmV2State.toolsError = '';
    } else {
      tmV2State.toolsError = (json && json.error) || tmT('暂无法获取工具统计数据', 'Tools analytics unavailable');
    }
  } catch {
    tmV2State.toolsError = tmT('桥接服务不可用', 'Bridge unavailable');
  } finally {
    tmV2State.toolsLoading = false;
    if (typeof ctx.syncTelemetryMonitorModal === 'function') {
      ctx.syncTelemetryMonitorModal(true);
    }
  }
  return { tools: tmV2State.toolsData, compaction: tmV2State.compactionData };
}

async function fetchSankeyBreakdownData(dateStr = tmV2State.sankeyDate, force = false) {
  const cleanDate = String(dateStr || '').trim();
  const key = cleanDate || 'all';
  if (!force && tmV2State.sankeyData && tmV2State.sankeyKey === key) {
    return tmV2State.sankeyData;
  }
  if (!isDesktopBridgeReady()) {
    if (!cleanDate && bridgeLedgerCache.data?.sankey) {
      tmV2State.sankeyData = bridgeLedgerCache.data.sankey;
      tmV2State.sankeyKey = key;
      tmV2State.sankeyError = '';
      return tmV2State.sankeyData;
    }
    tmV2State.sankeyError = tmT('仅桌面端支持桑基流向分析', 'Sankey breakdown requires desktop bridge');
    return null;
  }
  tmV2State.sankeyLoading = true;
  tmV2State.sankeyError = '';
  if (typeof ctx.syncTelemetryMonitorModal === 'function') ctx.syncTelemetryMonitorModal(true);
  try {
    const q = cleanDate ? `?date=${encodeURIComponent(cleanDate)}` : '';
    const resp = await ctx.bridgeFetch(`/api/ledger/sankey${q}`, { method: 'GET' });
    const json = resp && resp.ok ? await resp.json().catch(() => null) : null;
    if (json && json.ok !== false) {
      tmV2State.sankeyData = json;
      tmV2State.sankeyKey = key;
      tmV2State.sankeyError = '';
    } else if (!cleanDate && bridgeLedgerCache.data?.sankey) {
      tmV2State.sankeyData = bridgeLedgerCache.data.sankey;
      tmV2State.sankeyKey = key;
      tmV2State.sankeyError = '';
    } else {
      tmV2State.sankeyError = (json && json.error) || tmT('暂无流向账本数据', 'No Sankey ledger data');
    }
  } catch {
    if (!cleanDate && bridgeLedgerCache.data?.sankey) {
      tmV2State.sankeyData = bridgeLedgerCache.data.sankey;
      tmV2State.sankeyKey = key;
      tmV2State.sankeyError = '';
    } else {
      tmV2State.sankeyError = tmT('拉取流向数据失败', 'Failed to load Sankey data');
    }
  } finally {
    tmV2State.sankeyLoading = false;
    if (typeof ctx.syncTelemetryMonitorModal === 'function') ctx.syncTelemetryMonitorModal(true);
  }
  return tmV2State.sankeyData;
}

async function fetchContextInspectData(force = false) {
  const convoId = cachedTelemetry?.conversationId || resolveActiveConvoId(findCascadeAgentState());
  const ws = resolveActiveWorkspacePath(convoId);
  const now = Date.now();
  if (
    !force &&
    tmV2State.contextData &&
    tmV2State.contextWorkspace === ws &&
    now - tmV2State.contextFetchedAt < 20000
  ) {
    return tmV2State.contextData;
  }
  if (!isDesktopBridgeReady()) {
    tmV2State.contextError = tmT('仅桌面端支持本地上下文规则检查', 'Context inspector requires desktop bridge');
    return null;
  }
  if (tmV2State.contextLoading) return null;
  tmV2State.contextLoading = true;
  tmV2State.contextError = '';
  try {
    const q = ws ? `?workspace=${encodeURIComponent(ws)}` : '';
    const resp = await ctx.bridgeFetch(`/api/context/inspect${q}`, { method: 'GET' });
    const json = resp && resp.ok ? await resp.json().catch(() => null) : null;
    if (json && json.ok !== false) {
      tmV2State.contextData = json;
      tmV2State.contextWorkspace = ws;
      tmV2State.contextFetchedAt = Date.now();
      tmV2State.contextError = '';
      tmV2State.contextReadCache = {};
      const allItems = [
        ...(Array.isArray(json.rules) ? json.rules : json.groups?.rules || []),
        ...(Array.isArray(json.skills) ? json.skills : json.groups?.skills || []),
        ...(Array.isArray(json.mcp) ? json.mcp : json.groups?.mcp || [])
      ];
      if (!allItems.some((x) => x && x.itemId === tmV2State.contextSelectedId)) {
        tmV2State.contextSelectedId = allItems[0]?.itemId || '';
      }
      if (tmV2State.contextSelectedId) {
        fetchContextItemContent(tmV2State.contextSelectedId).catch(() => {});
      }
    } else {
      tmV2State.contextError = (json && json.error) || tmT('上下文检查失败', 'Context inspection failed');
    }
  } catch {
    tmV2State.contextError = tmT('桥接服务不可用', 'Bridge unavailable');
  } finally {
    tmV2State.contextLoading = false;
    if (typeof ctx.syncTelemetryMonitorModal === 'function') ctx.syncTelemetryMonitorModal(true);
  }
  return tmV2State.contextData;
}

async function fetchContextItemContent(itemId) {
  const cleanId = String(itemId || '').trim();
  if (!cleanId || !isDesktopBridgeReady()) return null;
  if (tmV2State.contextReadCache && tmV2State.contextReadCache[cleanId]) {
    return tmV2State.contextReadCache[cleanId];
  }
  tmV2State.contextReadLoading = true;
  tmV2State.contextReadError = '';
  if (typeof ctx.syncTelemetryMonitorModal === 'function') ctx.syncTelemetryMonitorModal(true);
  try {
    const resp = await ctx.bridgeFetch(
      `/api/context/read?itemId=${encodeURIComponent(cleanId)}`,
      { method: 'GET' }
    );
    const json = resp && resp.ok ? await resp.json().catch(() => null) : null;
    if (json && json.ok) {
      tmV2State.contextReadCache = tmV2State.contextReadCache || {};
      tmV2State.contextReadCache[cleanId] = json;
      tmV2State.contextReadError = '';
      return json;
    }
    tmV2State.contextReadError =
      (json && json.error) || tmT('读取失败或条目已过期，请刷新列表', 'Read failed or expired; refresh list');
  } catch {
    tmV2State.contextReadError = tmT('读取上下文内容失败', 'Failed to read context item');
  } finally {
    tmV2State.contextReadLoading = false;
    if (typeof ctx.syncTelemetryMonitorModal === 'function') ctx.syncTelemetryMonitorModal(true);
  }
  return null;
}

function buildModalSubagentsHtml(snap) {
  const subs = Array.isArray(snap?.subagents) ? snap.subagents : [];
  const pars = Array.isArray(snap?.parallel) ? snap.parallel : [];
  const accentTone = tmTone('accent');
  const successTone = tmTone('success', true);
  const dangerTone = tmTone('danger', true);

  if (subs.length === 0 && pars.length === 0) {
    return `<div style="padding:8px 12px;border-radius:10px;border:1px solid var(--border);background:${TM_BG_CARD};display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--muted-foreground);"><span style="display:inline-flex;align-items:center;gap:6px;font-weight:600;color:var(--foreground);">${TM_SVG_BRANCH(
      12
    )}<span>${tmT('子代理与并行会话', 'Subagents & Parallel Sessions')}</span></span><span>${tmT(
      '当前无活跃子代理或并行运行会话',
      'No active subagents or parallel sessions'
    )}</span></div>`;
  }

  const renderItemRow = (item, isParallel) => {
    const indentPx = isParallel ? 0 : Math.min(3, Math.max(0, Number(item.nestingDepth) || 0)) * 12;
    const statusLabel = item.running
      ? tmT('运行中', 'Running')
      : item.killed
      ? tmT('已终止', 'Stopped')
      : tmT('已完成', 'Idle');
    const statusBg = item.running ? successTone.bg : item.killed ? dangerTone.bg : TM_BG_SUBTLE;
    const statusFg = item.running
      ? successTone.fg
      : item.killed
      ? dangerTone.fg
      : 'var(--muted-foreground)';
    const statusBd = item.running ? successTone.bd : item.killed ? dangerTone.bd : 'var(--border)';
    const roleLabel =
      item.subagentRole ||
      item.subagentTypeName ||
      (isParallel ? tmT('并行会话', 'Parallel') : tmT('子代理', 'Subagent'));
    const cap = item.maxContextTokens || DEFAULT_CONTEXT_WINDOW_CAP;
    const pct =
      item.contextTokens > 0 ? Math.min(100, Math.round((item.contextTokens / cap) * 1000) / 10) : 0;
    const barColor =
      item.contextTokens > 0 ? getContextPressureColor(item.contextTokens, cap) : 'var(--border)';
    const ctxText =
      item.contextTokens > 0
        ? `${formatCompactTokens(item.contextTokens)} / ${formatCompactTokens(cap)} (${pct}%)`
        : item.stepCount > 0
        ? `${item.stepCount} ${tmT('步', 'steps')}`
        : '--';

    return `<button type="button" data-agyplus-jump-cid="${tmEsc(
      item.cascadeId
    )}" style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:5px 8px 5px ${
      8 + indentPx
    }px;border-radius:7px;border:1px solid var(--border);background:var(--background);color:var(--foreground);cursor:pointer;text-align:left;outline:none;font-size:11.5px;"><span style="display:inline-flex;align-items:center;gap:6px;min-width:0;flex:1;"><span style="width:6px;height:6px;border-radius:9999px;background:${statusFg};flex-shrink:0;"></span><span style="font-size:10px;padding:1px 5px;border-radius:4px;background:${accentTone.bg};color:${accentTone.fg};border:1px solid ${accentTone.bd};flex-shrink:0;max-width:96px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${tmEsc(
      roleLabel
    )}</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500;">${tmEsc(
      item.title
    )}</span></span><span style="display:inline-flex;align-items:center;gap:8px;flex-shrink:0;font-variant-numeric:tabular-nums;"><span style="display:inline-flex;align-items:center;gap:5px;"><span style="width:46px;height:4px;border-radius:9999px;background:color-mix(in srgb, var(--foreground) 12%, transparent);overflow:hidden;display:inline-block;"><span style="display:block;height:100%;width:${
      item.contextTokens > 0 ? Math.max(4, Math.round(pct)) : 0
    }%;background:${barColor};"></span></span><span style="font-size:10.5px;color:var(--muted-foreground);min-width:66px;text-align:right;">${tmEsc(
      ctxText
    )}</span></span><span style="font-size:10px;padding:1px 5px;border-radius:4px;background:${statusBg};color:${statusFg};border:1px solid ${statusBd};font-weight:600;">${tmEsc(
      statusLabel
    )}</span></span></button>`;
  };

  const parts = [];
  if (subs.length > 0) {
    parts.push(
      `<div style="display:flex;flex-direction:column;gap:4px;"><div style="font-size:10.5px;color:var(--muted-foreground);font-weight:600;">${tmT(
        `当前会话子代理 (${subs.length})`,
        `Active & Recent Subagents (${subs.length})`
      )}</div>${subs.slice(0, 8).map((s) => renderItemRow(s, false)).join('')}</div>`
    );
  }
  if (pars.length > 0) {
    parts.push(
      `<div style="display:flex;flex-direction:column;gap:4px;"><div style="font-size:10.5px;color:var(--muted-foreground);font-weight:600;">${tmT(
        `并行运行会话 (${pars.length})`,
        `Parallel Running Sessions (${pars.length})`
      )}</div>${pars.slice(0, 6).map((p) => renderItemRow(p, true)).join('')}</div>`
    );
  }

  return `<div style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:${TM_BG_CARD};display:flex;flex-direction:column;gap:8px;"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;"><span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--foreground);">${TM_SVG_BRANCH(
    13
  )}<span>${tmT('子代理与并行会话', 'Subagents & Parallel Sessions')}</span></span><span style="font-size:11px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;">${tmT(
    `子代理 ${subs.length} · 并行 ${pars.length} · 点击跳转`,
    `${subs.length} Subagents · ${pars.length} Parallel · Click to switch`
  )}</span></div><div style="display:flex;flex-direction:column;gap:7px;max-height:164px;overflow-y:auto;">${parts.join(
    ''
  )}</div></div>`;
}

function resolveCompactionForecast(data, compaction) {
  if (!data || !compaction || !compaction.ok) return null;
  const overall = compaction.overall || null;
  const byModel = compaction.byModel || {};
  const modelCand = String(data.responseModel || data.modelName || '').toLowerCase();
  let matchedStats = null;
  if (modelCand && byModel && typeof byModel === 'object') {
    for (const [k, st] of Object.entries(byModel)) {
      const kl = String(k || '').toLowerCase();
      if (kl && (modelCand.includes(kl) || kl.includes(modelCand))) {
        matchedStats = st;
        break;
      }
    }
  }
  const ref = matchedStats && matchedStats.sampleCount > 0 ? matchedStats : overall;
  const medianTokens = Number(ref?.medianTokens) || 0;
  const sampleCount = Number(ref?.sampleCount) || 0;
  if (medianTokens <= 0 || sampleCount <= 0) return null;

  // Estimate average per-turn context growth from live turns or learned medianTokensPerTurn
  let avgGrowth = 0;
  const turns = Array.isArray(data.turns) ? data.turns : [];
  if (turns.length >= 2) {
    const deltas = [];
    for (let i = 1; i < turns.length; i += 1) {
      const prevC = Number(turns[i - 1]?.endContextTokens || 0);
      const curC = Number(turns[i]?.endContextTokens || 0);
      if (prevC > 0 && curC > prevC) deltas.push(curC - prevC);
    }
    if (deltas.length > 0) {
      const recent = deltas.slice(-6);
      avgGrowth = recent.reduce((a, b) => a + b, 0) / recent.length;
    }
  }
  if (avgGrowth <= 0) {
    avgGrowth =
      Number(ref?.medianTokensPerTurn) ||
      Number(overall?.medianTokensPerTurn) ||
      (data.turnCount > 0 ? Math.max(1500, data.contextTokens / data.turnCount) : 0);
  }

  const remainingTokens = Math.max(0, medianTokens - (Number(data.contextTokens) || 0));
  const estRemainingTurns =
    remainingTokens <= 0 ? 0 : avgGrowth > 0 ? Math.max(1, Math.round(remainingTokens / avgGrowth)) : null;

  return {
    medianTokens,
    sampleCount,
    avgGrowth: Math.round(avgGrowth),
    remainingTokens,
    estRemainingTurns
  };
}

function buildContextAnatomyHtml(data, compaction) {
  const blocksObj = data?.semanticBlocks;
  if (!data || !blocksObj || !Array.isArray(blocksObj.blocks) || data.contextTokens <= 0) {
    return '';
  }

  const colorful = isColorModeActive();
  const accentTone = tmTone('accent');
  const warningTone = tmTone('warning', true);
  const successTone = tmTone('success', true);
  const mode = tmV2State.anatomyMode === 'waffle' ? 'waffle' : 'treemap';

  const palette = colorful
    ? {
        system: 'var(--agyplus-accent, #2563eb)',
        tools: 'var(--agyplus-warning, #d97706)',
        user: 'var(--agyplus-success, #059669)',
        assistant: 'var(--agyplus-purple, #7c3aed)',
        toolCall: 'var(--agyplus-info, #0284c7)',
        toolResult: 'var(--agyplus-pink, #db2777)',
        other: 'color-mix(in srgb, var(--foreground) 50%, transparent)',
        free: 'color-mix(in srgb, var(--foreground) 9%, transparent)'
      }
    : {
        system: 'color-mix(in srgb, var(--foreground) 84%, transparent)',
        tools: 'color-mix(in srgb, var(--foreground) 68%, transparent)',
        user: 'color-mix(in srgb, var(--foreground) 56%, transparent)',
        assistant: 'color-mix(in srgb, var(--foreground) 44%, transparent)',
        toolCall: 'color-mix(in srgb, var(--foreground) 34%, transparent)',
        toolResult: 'color-mix(in srgb, var(--foreground) 25%, transparent)',
        other: 'color-mix(in srgb, var(--foreground) 18%, transparent)',
        free: 'color-mix(in srgb, var(--foreground) 7%, transparent)'
      };

  const maxCap = Math.max(1, Number(blocksObj.maxCap) || DEFAULT_CONTEXT_WINDOW_CAP);
  const blocks = blocksObj.blocks;
  const forecast = resolveCompactionForecast(data, compaction);
  const compactPct =
    forecast && forecast.medianTokens > 0 && forecast.medianTokens < maxCap
      ? Math.min(99, Math.max(4, Math.round((forecast.medianTokens / maxCap) * 100)))
      : 0;

  const modeBtnStyle = (active) =>
    `display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:${
      active ? '600' : '500'
    };border:1px solid ${active ? accentTone.bd : 'transparent'};background:${
      active ? accentTone.bg : 'transparent'
    };color:${active ? accentTone.fg : 'var(--muted-foreground)'};cursor:pointer;line-height:1.35;outline:none;`;

  const forecastBadge = forecast
    ? `<span title="${tmEsc(
        tmT(
          `基于近 ${forecast.sampleCount} 次压缩样本学习 · 压缩中位线 ${formatCompactTokens(
            forecast.medianTokens
          )} · 均增 ${formatCompactTokens(forecast.avgGrowth)}/轮`,
          `Learned from ${forecast.sampleCount} checkpoints · Median ${formatCompactTokens(
            forecast.medianTokens
          )} · Avg +${formatCompactTokens(forecast.avgGrowth)}/turn`
        )
      )}" style="display:inline-flex;align-items:center;gap:4px;font-size:10.5px;padding:1px 7px;border-radius:9999px;background:${
        forecast.estRemainingTurns === 0 || (forecast.estRemainingTurns != null && forecast.estRemainingTurns <= 3)
          ? warningTone.bg
          : TM_BG_SUBTLE
      };color:${
        forecast.estRemainingTurns === 0 || (forecast.estRemainingTurns != null && forecast.estRemainingTurns <= 3)
          ? warningTone.fg
          : 'var(--muted-foreground)'
      };border:1px solid ${
        forecast.estRemainingTurns === 0 || (forecast.estRemainingTurns != null && forecast.estRemainingTurns <= 3)
          ? warningTone.bd
          : 'var(--border)'
      };font-variant-numeric:tabular-nums;cursor:help;">${TM_SVG_COMPRESS(10)}<span>${
        forecast.estRemainingTurns === 0
          ? tmT('已达历史压缩中位线，随时可能触发压缩', 'At median compaction threshold')
          : forecast.estRemainingTurns != null
          ? tmT(
              `预计约 ${forecast.estRemainingTurns} 轮后触发自动压缩`,
              `Est. ~${forecast.estRemainingTurns} turns until auto-compaction`
            )
          : tmT(
              `历史压缩线 ${formatCompactTokens(forecast.medianTokens)}`,
              `Compaction median ${formatCompactTokens(forecast.medianTokens)}`
            )
      }</span></span>`
    : '';

  let vizHtml = '';
  if (mode === 'waffle') {
    // 100-cell (20x5) Waffle Grid representing 100% of context window
    const cellSlots = [];
    let allocated = 0;
    const usedBlocks = blocks.filter((b) => b.id !== 'free' && b.tokens > 0);
    for (const blk of usedBlocks) {
      const exact = (blk.tokens / maxCap) * 100;
      const count = exact >= 0.35 ? Math.max(1, Math.round(exact)) : 0;
      for (let k = 0; k < count && allocated < 100; k += 1) {
        cellSlots.push(blk);
        allocated += 1;
      }
    }
    const freeBlk = blocks.find((b) => b.id === 'free') || {
      id: 'free',
      zh: '剩余空间',
      en: 'Free Space',
      tokens: Math.max(0, maxCap - data.contextTokens)
    };
    while (cellSlots.length < 100) {
      cellSlots.push(freeBlk);
    }
    const cellsHtml = cellSlots
      .map((blk, idx) => {
        const pct = Math.round((blk.tokens / maxCap) * 1000) / 10;
        const tip = tmEsc(
          `${tmT(blk.zh, blk.en)}: ${formatCompactTokens(blk.tokens)} (${pct}%)`
        );
        const isCompMark = compactPct > 0 && idx + 1 === compactPct;
        const markStyle = isCompMark
          ? `box-shadow:0 0 0 1.5px ${warningTone.fg};`
          : '';
        return `<div title="${tip}" style="height:12px;border-radius:2.5px;background:${
          palette[blk.id] || palette.other
        };${markStyle}"></div>`;
      })
      .join('');
    vizHtml = `<div data-agyplus-role="tm-anatomy-waffle" style="display:grid;grid-template-columns:repeat(20,minmax(0,1fr));gap:3px;">${cellsHtml}</div>`;
  } else {
    // Squarified 2-band Treemap proportional to maxCap
    const nonZero = blocks.filter((b) => b.tokens > 0);
    const usedItems = nonZero.filter((b) => b.id !== 'free').sort((a, b) => b.tokens - a.tokens);
    const freeItem = nonZero.find((b) => b.id === 'free') || null;
    const usedSum = usedItems.reduce((s, b) => s + b.tokens, 0);
    const usedPct = Math.min(100, Math.max(4, Math.round((usedSum / maxCap) * 1000) / 10));
    const freePct = Math.max(0, Math.round((100 - usedPct) * 10) / 10);

    // Split usedItems into 2 balanced rows for crisp rectangular treemap cells
    const rowA = [];
    const rowB = [];
    let sumA = 0;
    let sumB = 0;
    for (const item of usedItems) {
      if (sumA <= sumB) {
        rowA.push(item);
        sumA += item.tokens;
      } else {
        rowB.push(item);
        sumB += item.tokens;
      }
    }
    const renderBand = (items, bandSum) => {
      if (items.length === 0 || bandSum <= 0) return '';
      return items
        .map((blk) => {
          const wPct = Math.max(4, Math.round((blk.tokens / bandSum) * 1000) / 10);
          const totalPct = Math.round((blk.tokens / maxCap) * 1000) / 10;
          const label = tmT(blk.zh, blk.en);
          const tip = tmEsc(`${label}: ${blk.tokens.toLocaleString()} (${totalPct}%)`);
          const showLabel = wPct >= 18;
          return `<div title="${tip}" style="flex:${Math.max(
            1,
            blk.tokens
          )} 1 0%;min-width:6px;height:100%;background:${
            palette[blk.id] || palette.other
          };border-radius:4px;padding:0 5px;display:flex;align-items:center;justify-content:center;overflow:hidden;color:#fff;font-size:10px;font-weight:600;text-shadow:0 1px 2px rgba(0,0,0,0.45);white-space:nowrap;">${
            showLabel ? tmEsc(`${label} ${formatCompactTokens(blk.tokens)}`) : ''
          }</div>`;
        })
        .join('');
    };

    const rowAH = sumA + sumB > 0 ? Math.max(36, Math.min(64, Math.round((sumA / (sumA + sumB)) * 100))) : 50;
    const compLineHtml =
      compactPct > 0
        ? `<div title="${tmEsc(
            tmT(
              `历史压缩中位线 ${formatCompactTokens(forecast.medianTokens)} (${compactPct}%)`,
              `Compaction median ${formatCompactTokens(forecast.medianTokens)} (${compactPct}%)`
            )
          )}" style="position:absolute;top:-2px;bottom:-2px;left:${compactPct}%;width:2px;background:${
            warningTone.fg
          };z-index:2;pointer-events:auto;"></div>`
        : '';

    const freeBlockHtml =
      freeItem && freePct >= 2
        ? `<div title="${tmEsc(
            `${tmT(freeItem.zh, freeItem.en)}: ${freeItem.tokens.toLocaleString()} (${freePct}%)`
          )}" style="width:${freePct}%;min-width:14px;height:100%;border-radius:5px;border:1px dashed var(--border);background:${
            palette.free
          };display:flex;align-items:center;justify-content:center;font-size:10.5px;color:var(--muted-foreground);overflow:hidden;white-space:nowrap;padding:0 6px;">${
            freePct >= 14 ? tmEsc(`${tmT('剩余', 'Free')} ${formatCompactTokens(freeItem.tokens)}`) : ''
          }</div>`
        : '';

    vizHtml = `<div data-agyplus-role="tm-anatomy-treemap" style="position:relative;display:flex;gap:3px;height:66px;width:100%;"><div style="width:${
      freeBlockHtml ? `${usedPct}%` : '100%'
    };min-width:24px;height:100%;display:flex;flex-direction:column;gap:3px;">${
      rowA.length > 0
        ? `<div style="display:flex;gap:3px;height:${rowB.length > 0 ? `${rowAH}%` : '100%'};min-height:20px;">${renderBand(
            rowA,
            sumA
          )}</div>`
        : ''
    }${
      rowB.length > 0
        ? `<div style="display:flex;gap:3px;flex:1;min-height:20px;">${renderBand(rowB, sumB)}</div>`
        : ''
    }</div>${freeBlockHtml}${compLineHtml}</div>`;
  }

  // Prompt Cache hit rate progress bar
  const cachePct = Math.max(0, Math.min(100, Number(data.cacheHitPct) || 0));
  const cacheBarHtml = `<div style="display:flex;align-items:center;gap:8px;font-size:11px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;"><span style="white-space:nowrap;font-weight:500;">${tmT(
    '缓存命中率',
    'Prompt Cache Hit'
  )}</span><div style="flex:1;height:5px;border-radius:9999px;background:color-mix(in srgb, var(--foreground) 11%, transparent);overflow:hidden;"><div style="width:${cachePct}%;height:100%;border-radius:9999px;background:${
    colorful ? successTone.fg : 'var(--foreground)'
  };"></div></div><span style="font-weight:600;color:${
    cachePct >= 50 ? successTone.fg : 'var(--foreground)'
  };min-width:42px;text-align:right;">${cachePct}%</span></div>`;

  const legendItemsHtml = blocks
    .map((b) => {
      const pct = Math.round((b.tokens / maxCap) * 1000) / 10;
      return `<span style="display:inline-flex;align-items:center;gap:4px;font-size:10.5px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;"><span style="width:7px;height:7px;border-radius:2px;background:${
        palette[b.id] || palette.other
      };${b.id === 'free' ? 'border:1px solid var(--border);' : ''}flex-shrink:0;"></span><span>${tmEsc(
        tmT(b.zh, b.en)
      )}</span><strong style="color:var(--foreground);font-weight:600;">${formatCompactTokens(
        b.tokens
      )}</strong><span style="opacity:0.75;">(${pct}%)</span></span>`;
    })
    .join('');

  return `<div style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:${TM_BG_CARD};display:flex;flex-direction:column;gap:8px;"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;"><div style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;"><span style="font-size:12px;font-weight:600;color:var(--foreground);">${tmT(
    '上下文 7 语义块解剖',
    '7-Block Context Anatomy'
  )}</span>${forecastBadge}</div><div style="display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:8px;background:${TM_BG_SUBTLE};border:1px solid var(--border);"><button type="button" data-agyplus-anatomy-mode="treemap" style="${modeBtnStyle(
    mode === 'treemap'
  )}">${tmT('矩形树图', 'Treemap')}</button><button type="button" data-agyplus-anatomy-mode="waffle" style="${modeBtnStyle(
    mode === 'waffle'
  )}">${tmT('百格华夫图', 'Waffle 100')}</button></div></div>${vizHtml}${cacheBarHtml}<div style="display:flex;flex-wrap:wrap;gap:5px 10px;">${legendItemsHtml}</div></div>`;
}

function buildSankeySvgHtml(sankeyRes, selectedDate, loading, errorMsg) {
  const accentTone = tmTone('accent');
  const successTone = tmTone('success', true);
  const colorful = isColorModeActive();
  const titleDateLabel = selectedDate
    ? tmT(`日期下钻：${selectedDate}`, `Date: ${selectedDate}`)
    : tmT('全周期聚合流向', 'All-Time Flow');

  const headerHtml = `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;"><span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--foreground);">${TM_SVG_FLOW(
    13
  )}<span>${tmT('Token 消耗流向桑基图（项目 → 模型 → 来源）', 'Token Flow Sankey (Project → Model → Source)')}</span><span style="font-size:10.5px;padding:1px 6px;border-radius:9999px;background:${accentTone.bg};color:${accentTone.fg};border:1px solid ${accentTone.bd};font-weight:600;">${tmEsc(
    titleDateLabel
  )}</span></span><div style="display:inline-flex;align-items:center;gap:5px;">${
    selectedDate
      ? `<button type="button" data-agyplus-sankey-reset="true" style="padding:2px 7px;border-radius:6px;border:1px solid var(--border);background:${TM_BG_SUBTLE};color:var(--foreground);font-size:11px;cursor:pointer;outline:none;">${tmT(
          '查看全周期',
          'All-Time'
        )}</button>`
      : ''
  }<button type="button" data-agyplus-sankey-close="true" aria-label="${tmT(
    '收起',
    'Hide'
  )}" style="width:22px;height:22px;border-radius:6px;border:1px solid var(--border);background:transparent;color:var(--muted-foreground);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;outline:none;">${TM_SVG_CLOSE(
    11
  )}</button></div></div>`;

  if (loading) {
    return `<div style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:${TM_BG_CARD};display:flex;flex-direction:column;gap:8px;">${headerHtml}<div style="padding:18px;text-align:center;font-size:11.5px;color:var(--muted-foreground);">${tmT(
      '正在计算流向分布…',
      'Computing token flow…'
    )}</div></div>`;
  }

  const rawNodes = Array.isArray(sankeyRes?.nodes) ? sankeyRes.nodes : [];
  const rawLinks = Array.isArray(sankeyRes?.links) ? sankeyRes.links : [];
  if (errorMsg || rawNodes.length === 0 || rawLinks.length === 0) {
    return `<div style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:${TM_BG_CARD};display:flex;flex-direction:column;gap:8px;">${headerHtml}<div style="padding:16px;text-align:center;font-size:11.5px;color:var(--muted-foreground);">${tmEsc(
      errorMsg || tmT('该时间范围暂无可展示的 Token 流向记录', 'No token flow records for this date range')
    )}</div></div>`;
  }

  const W = 680;
  const H = 208;
  const topPad = 24;
  const botPad = 12;
  const usableH = H - topPad - botPad;
  const nodeW = 10;
  const colX = [10, 290, 560];
  const colColors = colorful
    ? ['var(--agyplus-accent, #2563eb)', 'var(--agyplus-purple, #7c3aed)', 'var(--agyplus-success, #059669)']
    : [
        'color-mix(in srgb, var(--foreground) 78%, transparent)',
        'color-mix(in srgb, var(--foreground) 58%, transparent)',
        'color-mix(in srgb, var(--foreground) 42%, transparent)'
      ];

  const byCol = [[], [], []];
  const nodeMap = new Map();
  for (const n of rawNodes) {
    const col = Number(n.column ?? n.col ?? (n.type === 'project' ? 0 : n.type === 'model' ? 1 : 2));
    const idx = Math.max(0, Math.min(2, col));
    const val = Math.max(0, Number(n.tokens ?? n.value) || 0);
    if (val <= 0) continue;
    const item = {
      id: String(n.id),
      label: String(n.label || n.name || n.id),
      col: idx,
      tokens: val,
      costUsd: Number(n.costUsd) || 0,
      x: colX[idx],
      y: 0,
      h: 0,
      outOffset: 0,
      inOffset: 0
    };
    byCol[idx].push(item);
    nodeMap.set(item.id, item);
  }

  const colGap = 6;
  for (let c = 0; c < 3; c += 1) {
    const list = byCol[c].sort((a, b) => b.tokens - a.tokens).slice(0, 8);
    byCol[c] = list;
    const sumTok = Math.max(1, list.reduce((s, x) => s + x.tokens, 0));
    const availH = Math.max(24, usableH - colGap * Math.max(0, list.length - 1));
    let curY = topPad;
    for (const node of list) {
      const h = Math.max(8, (node.tokens / sumTok) * availH);
      node.y = curY;
      node.h = h;
      curY += h + colGap;
    }
    // Scale down cleanly if min-height pushed past bottom
    const overflow = curY - colGap - (topPad + usableH);
    if (overflow > 0 && list.length > 0) {
      const scale = usableH / (curY - colGap - topPad);
      let ny = topPad;
      for (const node of list) {
        node.y = ny;
        node.h = Math.max(5, node.h * scale);
        ny += node.h + colGap * scale;
      }
    }
  }

  const visibleIds = new Set([...byCol[0], ...byCol[1], ...byCol[2]].map((n) => n.id));
  const validLinks = rawLinks
    .map((l) => ({
      source: String(l.source),
      target: String(l.target),
      tokens: Math.max(0, Number(l.tokens ?? l.value) || 0),
      costUsd: Number(l.costUsd) || 0
    }))
    .filter((l) => l.tokens > 0 && visibleIds.has(l.source) && visibleIds.has(l.target))
    .sort((a, b) => b.tokens - a.tokens);

  const linkPaths = [];
  for (const link of validLinks) {
    const src = nodeMap.get(link.source);
    const dst = nodeMap.get(link.target);
    if (!src || !dst) continue;
    const sh = Math.max(1.5, (link.tokens / Math.max(1, src.tokens)) * src.h);
    const dh = Math.max(1.5, (link.tokens / Math.max(1, dst.tokens)) * dst.h);
    const y0 = src.y + Math.min(src.h - sh, src.outOffset);
    const y1 = dst.y + Math.min(dst.h - dh, dst.inOffset);
    src.outOffset += sh;
    dst.inOffset += dh;
    const x0 = src.x + nodeW;
    const x1 = dst.x;
    const cx = (x0 + x1) / 2;
    const dPath = `M ${x0.toFixed(1)} ${y0.toFixed(1)} C ${cx.toFixed(1)} ${y0.toFixed(
      1
    )}, ${cx.toFixed(1)} ${y1.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(
      1
    )} L ${x1.toFixed(1)} ${(y1 + dh).toFixed(1)} C ${cx.toFixed(1)} ${(y1 + dh).toFixed(
      1
    )}, ${cx.toFixed(1)} ${(y0 + sh).toFixed(1)}, ${x0.toFixed(1)} ${(y0 + sh).toFixed(1)} Z`;
    const costTxt = link.costUsd > 0 ? ` · $${link.costUsd.toFixed(2)}` : '';
    const tipTxt = `${src.label} → ${dst.label}: ${formatCompactTokens(link.tokens)}${costTxt}`;
    const strokeFill = colColors[src.col] || colColors[0];
    linkPaths.push(
      `<path d="${dPath}" fill="${strokeFill}" fill-opacity="0.24" data-agyplus-sankey-tip="${tmEsc(
        tipTxt
      )}" style="transition:fill-opacity 120ms ease;cursor:pointer;"><title>${tmEsc(tipTxt)}</title></path>`
    );
  }

  const nodeRects = [];
  for (let c = 0; c < 3; c += 1) {
    const fill = colColors[c];
    for (const n of byCol[c]) {
      const costTxt = n.costUsd > 0 ? ` · $${n.costUsd.toFixed(2)}` : '';
      const tipTxt = `${n.label}: ${formatCompactTokens(n.tokens)}${costTxt}`;
      const shortLbl = n.label.length > 18 ? `${n.label.slice(0, 17)}…` : n.label;
      const textX = c === 2 ? n.x + nodeW + 6 : n.x + nodeW + 6;
      const midY = n.y + n.h / 2 + 3.5;
      nodeRects.push(
        `<g data-agyplus-sankey-tip="${tmEsc(tipTxt)}" style="cursor:pointer;"><rect x="${n.x}" y="${n.y.toFixed(
          1
        )}" width="${nodeW}" height="${n.h.toFixed(1)}" rx="2.5" fill="${fill}"><title>${tmEsc(
          tipTxt
        )}</title></rect><text x="${textX}" y="${midY.toFixed(
          1
        )}" font-size="10" fill="var(--foreground)" style="pointer-events:none;">${tmEsc(
          shortLbl
        )}</text><text x="${textX}" y="${(midY + 11).toFixed(
          1
        )}" font-size="9" fill="var(--muted-foreground)" style="pointer-events:none;${
          n.h < 22 ? 'display:none;' : ''
        }">${tmEsc(formatCompactTokens(n.tokens))}</text></g>`
      );
    }
  }

  const colHeaders = [
    `<text x="${colX[0]}" y="13" font-size="10.5" font-weight="600" fill="var(--muted-foreground)">${tmEsc(
      tmT('项目', 'Project')
    )}</text>`,
    `<text x="${colX[1]}" y="13" font-size="10.5" font-weight="600" fill="var(--muted-foreground)">${tmEsc(
      tmT('模型', 'Model')
    )}</text>`,
    `<text x="${colX[2]}" y="13" font-size="10.5" font-weight="600" fill="var(--muted-foreground)">${tmEsc(
      tmT('来源', 'Source')
    )}</text>`
  ].join('');

  const totalTok = Number(sankeyRes.totalTokens) || 0;
  const totalUsd = Number(sankeyRes.totalCostUsd) || 0;
  const defaultReadout = tmT(
    `悬停流带查看详情 · 合计 ${formatCompactTokens(totalTok)}${
      totalUsd > 0 ? ` · 折算 $${totalUsd.toFixed(2)}` : ''
    }`,
    `Hover ribbon for details · Total ${formatCompactTokens(totalTok)}${
      totalUsd > 0 ? ` · $${totalUsd.toFixed(2)}` : ''
    }`
  );

  return `<div style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:${TM_BG_CARD};display:flex;flex-direction:column;gap:6px;">${headerHtml}<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" style="display:block;overflow:visible;" role="img" aria-label="${tmEsc(
    tmT('Token 消耗流向桑基图', 'Token Flow Sankey')
  )}">${colHeaders}${linkPaths.join('')}${nodeRects.join('')}</svg><div data-agyplus-role="tm-sankey-readout" data-agyplus-default="${tmEsc(
    defaultReadout
  )}" style="font-size:11px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;display:flex;align-items:center;justify-content:space-between;"><span>${tmEsc(
    defaultReadout
  )}</span>${
    totalUsd > 0
      ? `<strong style="color:${successTone.fg};">$${totalUsd.toFixed(2)}</strong>`
      : ''
  }</div></div>`;
}

function readLocalQuotaHistorySamples() {
  try {
    const raw = localStorage.getItem('agyplus_quota_history_v1');
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function buildQuotaCalendarHtml() {
  const byokActive = typeof ctx.isPersonalApiKeyActive === 'function' && ctx.isPersonalApiKeyActive();
  const qData = typeof ctx.getCachedQuotaData === 'function' ? ctx.getCachedQuotaData() : null;
  const groups = Array.isArray(qData?.groups) ? qData.groups : [];
  const accentTone = tmTone('accent');
  const warningTone = tmTone('warning', true);
  const successTone = tmTone('success', true);
  const colorful = isColorModeActive();

  const zoom = ['24h', '7d', '14d'].includes(tmV2State.quotaZoom) ? tmV2State.quotaZoom : '7d';
  const spanMs =
    zoom === '24h' ? 24 * 3600 * 1000 : zoom === '14d' ? 14 * 86400 * 1000 : 7 * 86400 * 1000;
  const nowMs = Date.now();
  const centerMs = nowMs + (Number(tmV2State.quotaOffsetMs) || 0);
  const viewStartMs = centerMs - spanMs * 0.35;
  const viewEndMs = viewStartMs + spanMs;

  const btnStyle = (active) =>
    `display:inline-flex;align-items:center;justify-content:center;gap:3px;height:22px;padding:0 7px;border-radius:6px;font-size:10.5px;font-weight:${
      active ? '600' : '500'
    };border:1px solid ${active ? accentTone.bd : 'var(--border)'};background:${
      active ? accentTone.bg : TM_BG_SUBTLE
    };color:${active ? accentTone.fg : 'var(--muted-foreground)'};cursor:pointer;outline:none;`;

  const controlsHtml = `<div style="display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;"><button type="button" data-agyplus-qcal-pan="-1" title="${tmT(
    '向前翻页',
    'Pan earlier'
  )}" style="${btnStyle(false)}">${TM_SVG_CHEVRON_LEFT(11)}</button><button type="button" data-agyplus-qcal-pan="0" style="${btnStyle(
    Number(tmV2State.quotaOffsetMs) === 0
  )}">${tmT('当前', 'Now')}</button><button type="button" data-agyplus-qcal-pan="1" title="${tmT(
    '向后翻页',
    'Pan later'
  )}" style="${btnStyle(false)}">${TM_SVG_CHEVRON_RIGHT(11)}</button><span style="width:4px;"></span>${[
    '24h',
    '7d',
    '14d'
  ]
    .map(
      (z) =>
        `<button type="button" data-agyplus-qcal-zoom="${z}" style="${btnStyle(
          zoom === z
        )}">${z}</button>`
    )
    .join('')}</div>`;

  const headerHtml = `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;"><span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--foreground);">${TM_SVG_CALENDAR(
    13
  )}<span>${tmT('配额窗口时间轴', 'Quota Window Calendar')}</span></span>${controlsHtml}</div>`;

  if (byokActive) {
    return `<div style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:${TM_BG_CARD};display:flex;flex-direction:column;gap:6px;">${headerHtml}<div style="font-size:11.5px;color:var(--muted-foreground);padding:4px 0;">${tmT(
      '当前使用个人 API Key 通道，不占用订阅配额窗口',
      'Personal API Key active; subscription quota windows are not consumed'
    )}</div></div>`;
  }

  if (groups.length === 0) {
    return `<div style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:${TM_BG_CARD};display:flex;flex-direction:column;gap:6px;">${headerHtml}<div style="font-size:11.5px;color:var(--muted-foreground);padding:6px 0;">${tmT(
      '正在同步账号配额窗口信息…',
      'Loading quota window schedule…'
    )}</div></div>`;
  }

  const histStore = readLocalQuotaHistorySamples();
  const accKey = String(qData?.accountEmail || 'local').trim().toLowerCase() || 'local';
  const toPctX = (tsMs) => ((tsMs - viewStartMs) / spanMs) * 100;
  const nowPctX = toPctX(nowMs);
  const fmtTick = (ms) => {
    const d = new Date(ms);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    return zoom === '24h' ? `${mm}-${dd} ${hh}:00` : `${mm}-${dd}`;
  };

  const rowsHtml = groups
    .map((g) => {
      const buckets = Array.isArray(g.buckets) ? g.buckets : [];
      const b5h = buckets.find((b) => b.isFiveHour || b.window === '5h') || null;
      const bWk = buckets.find((b) => !b.isFiveHour || b.window === 'weekly') || null;
      const is5hDisabled = Boolean(g.fiveHourDisabled || (b5h && b5h.disabled));
      const activeBucket = !is5hDisabled && b5h ? b5h : bWk || b5h || null;
      const isWeekly = !activeBucket || !activeBucket.isFiveHour || is5hDisabled;
      const winDurMs = isWeekly ? 7 * 86400 * 1000 : 5 * 3600 * 1000;
      const pctLeft = activeBucket ? Math.max(0, Math.min(100, Number(activeBucket.pct) || 0)) : 0;
      const resetMs = Number(activeBucket?.resetMs) || 0;
      const curWinEnd = resetMs > nowMs ? resetMs : nowMs + winDurMs;
      const curWinStart = curWinEnd - winDurMs;

      const slotsHtml = [];
      // 1. Historical recorded window segments from localStorage samples
      const poolSamples = Array.isArray(histStore[`${accKey}::${g.id}`])
        ? histStore[`${accKey}::${g.id}`]
        : [];
      if (poolSamples.length > 0) {
        const firstT = Number(poolSamples[0].t) || 0;
        const lastT = Number(poolSamples[poolSamples.length - 1].t) || 0;
        if (firstT > 0 && lastT >= firstT && lastT < curWinEnd) {
          const histStart = Math.max(viewStartMs, firstT);
          const histEnd = Math.min(viewEndMs, Math.min(lastT + 300000, curWinStart));
          if (histEnd > histStart) {
            const left = Math.max(0, toPctX(histStart));
            const width = Math.max(1.2, Math.min(100 - left, toPctX(histEnd) - left));
            slotsHtml.push(
              `<div title="${tmEsc(
                tmT(
                  `已记录历史窗口 (${poolSamples.length} 个采样点)`,
                  `Recorded history (${poolSamples.length} samples)`
                )
              )}" style="position:absolute;top:4px;bottom:4px;left:${left.toFixed(
                2
              )}%;width:${width.toFixed(
                2
              )}%;border-radius:4px;background:color-mix(in srgb, var(--foreground) 18%, transparent);border:1px solid var(--border);"></div>`
            );
          }
        }
      }

      // 2. Current active window block
      const clampedCurStart = Math.max(viewStartMs, curWinStart);
      const clampedCurEnd = Math.min(viewEndMs, curWinEnd);
      if (clampedCurEnd > clampedCurStart) {
        const left = Math.max(0, toPctX(clampedCurStart));
        const width = Math.max(2, Math.min(100 - left, toPctX(clampedCurEnd) - left));
        const fillCol =
          pctLeft <= 15
            ? TM_COLOR_DANGER
            : pctLeft <= 40
            ? TM_COLOR_WARNING
            : colorful
            ? successTone.fg
            : 'var(--foreground)';
        const resetTxt =
          resetMs > nowMs
            ? new Date(resetMs).toLocaleString([], {
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
              })
            : tmT('满额待激活', 'Full / Ready');
        const curTip = tmEsc(
          tmT(
            `当前${isWeekly ? '周' : '5h'}窗口 · 剩余 ${pctLeft}% · 重置时刻 ${resetTxt}`,
            `Active ${isWeekly ? 'Weekly' : '5h'} window · ${pctLeft}% left · Resets ${resetTxt}`
          )
        );
        slotsHtml.push(
          `<div title="${curTip}" style="position:absolute;top:2px;bottom:2px;left:${left.toFixed(
            2
          )}%;width:${width.toFixed(
            2
          )}%;border-radius:5px;border:1px solid ${accentTone.bd};background:${accentTone.bg};overflow:hidden;display:flex;align-items:center;"><div style="height:100%;width:${pctLeft}%;background:${fillCol};opacity:0.35;"></div><span style="position:absolute;left:5px;right:5px;font-size:9.5px;font-weight:600;color:var(--foreground);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${
            isWeekly ? tmT('周窗', 'Weekly') : '5h'
          } · ${pctLeft}%</span></div>`
        );
      }

      // 3. Projected future reset windows (up to 4 slots forward)
      for (let k = 0; k < 4; k += 1) {
        const pStart = curWinEnd + k * winDurMs;
        const pEnd = pStart + winDurMs;
        const cs = Math.max(viewStartMs, pStart);
        const ce = Math.min(viewEndMs, pEnd);
        if (ce <= cs) continue;
        const left = Math.max(0, toPctX(cs));
        const width = Math.max(1.5, Math.min(100 - left, toPctX(ce) - left));
        const projLabel = new Date(pStart).toLocaleString([], {
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit'
        });
        slotsHtml.push(
          `<div title="${tmEsc(
            tmT(`推算后续重置窗口 · 起点 ${projLabel}`, `Projected reset slot · Starts ${projLabel}`)
          )}" style="position:absolute;top:4px;bottom:4px;left:${left.toFixed(
            2
          )}%;width:${width.toFixed(
            2
          )}%;border-radius:4px;border:1px dashed var(--border);background:color-mix(in srgb, var(--foreground) 4%, transparent);"></div>`
        );
      }

      const nowMarkerHtml =
        nowPctX >= 0 && nowPctX <= 100
          ? `<div title="${tmT('当前时刻', 'Now')}" style="position:absolute;top:0;bottom:0;left:${nowPctX.toFixed(
              2
            )}%;width:1.5px;background:${accentTone.fg};z-index:3;"></div>`
          : '';

      const disabledTag = is5hDisabled
        ? `<span style="font-size:9.5px;padding:0 5px;border-radius:4px;background:${warningTone.bg};color:${warningTone.fg};border:1px solid ${warningTone.bd};font-weight:600;">${tmT(
            '5h 已禁用 · 周窗回退',
            '5h disabled · Weekly fallback'
          )}</span>`
        : '';

      return `<div style="display:flex;flex-direction:column;gap:3px;"><div style="display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;"><span style="display:inline-flex;align-items:center;gap:6px;font-weight:500;color:var(--foreground);"><span>${tmEsc(
        tmT(g.zhTitle, g.enTitle)
      )}</span>${disabledTag}</span><span style="font-size:10.5px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;">${
        resetMs > nowMs
          ? tmT(
              `下次重置 ${new Date(resetMs).toLocaleString([], {
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
              })}`,
              `Next reset ${new Date(resetMs).toLocaleString([], {
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
              })}`
            )
          : tmT('余量充足', 'Full')
      }</span></div><div style="position:relative;height:24px;border-radius:6px;background:var(--background);border:1px solid var(--border);overflow:hidden;">${slotsHtml.join(
        ''
      )}${nowMarkerHtml}</div></div>`;
    })
    .join('');

  const tickMarks = [0, 0.25, 0.5, 0.75, 1]
    .map((r) => `<span>${tmEsc(fmtTick(viewStartMs + spanMs * r))}</span>`)
    .join('');

  return `<div style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:${TM_BG_CARD};display:flex;flex-direction:column;gap:7px;">${headerHtml}${rowsHtml}<div style="display:flex;align-items:center;justify-content:space-between;font-size:9.5px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;padding:0 2px;">${tickMarks}</div><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:10px;color:var(--muted-foreground);"><span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:8px;height:8px;border-radius:2px;background:color-mix(in srgb, var(--foreground) 18%, transparent);border:1px solid var(--border);"></span>${tmT(
    '已记录窗口',
    'Recorded'
  )}</span><span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:8px;height:8px;border-radius:2px;background:${accentTone.bg};border:1px solid ${accentTone.bd};"></span>${tmT(
    '当前活动窗口',
    'Active Window'
  )}</span><span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:8px;height:8px;border-radius:2px;border:1px dashed var(--border);"></span>${tmT(
    '推算重置窗口',
    'Projected Reset'
  )}</span></div></div>`;
}

function renderContextInspectorTab(container) {
  const prevListScroll =
    container.querySelector('[data-agyplus-role="tm-ctx-list"]')?.scrollTop || 0;
  const prevPreviewScroll =
    container.querySelector('[data-agyplus-role="tm-ctx-pre"]')?.scrollTop || 0;
  container.textContent = '';

  const accentTone = tmTone('accent');
  const warningTone = tmTone('warning', true);
  const successTone = tmTone('success', true);

  if (tmV2State.contextLoading && !tmV2State.contextData) {
    const ld = document.createElement('div');
    ld.style.cssText = 'padding:32px;text-align:center;font-size:12.5px;color:var(--muted-foreground);';
    ld.textContent = tmT('正在扫描当前生效的 Rules / Skills / MCP 配置…', 'Scanning active Rules / Skills / MCP…');
    container.appendChild(ld);
    return;
  }

  if (tmV2State.contextError && !tmV2State.contextData) {
    const errEl = document.createElement('div');
    errEl.style.cssText = 'padding:28px;text-align:center;font-size:12.5px;color:var(--muted-foreground);';
    errEl.textContent = tmV2State.contextError;
    container.appendChild(errEl);
    return;
  }

  const data = tmV2State.contextData;
  if (!data) return;

  const groupsDef = [
    {
      key: 'rules',
      zh: '规则 Rules',
      en: 'Rules',
      items: Array.isArray(data.rules) ? data.rules : data.groups?.rules || []
    },
    {
      key: 'skills',
      zh: '技能 Skills',
      en: 'Skills',
      items: Array.isArray(data.skills) ? data.skills : data.groups?.skills || []
    },
    {
      key: 'mcp',
      zh: 'MCP 配置',
      en: 'MCP Config',
      items: Array.isArray(data.mcp) ? data.mcp : data.groups?.mcp || []
    }
  ];

  const topBar = document.createElement('div');
  topBar.style.cssText =
    'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0;';

  const searchInp = document.createElement('input');
  searchInp.type = 'text';
  searchInp.value = tmV2State.contextSearch || '';
  searchInp.placeholder = tmT('筛选规则、技能或 MCP 名称…', 'Filter rules, skills, or MCP…');
  searchInp.setAttribute('data-agyplus-role', 'tm-ctx-search');
  searchInp.style.cssText =
    'flex:1;max-width:260px;height:28px;padding:0 9px;border-radius:7px;border:1px solid var(--border);background:var(--secondary);color:var(--foreground);font-size:12px;outline:none;';
  searchInp.addEventListener('input', () => {
    tmV2State.contextSearch = searchInp.value;
    renderContextInspectorTab(container);
    const nextInp = container.querySelector('[data-agyplus-role="tm-ctx-search"]');
    if (nextInp) {
      nextInp.focus();
      try {
        nextInp.setSelectionRange(nextInp.value.length, nextInp.value.length);
      } catch {}
    }
  });

  const wsMeta = document.createElement('span');
  wsMeta.style.cssText =
    'font-size:11px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
  const totalCnt =
    Number(data.counts?.total) ||
    groupsDef.reduce((s, g) => s + g.items.length, 0);
  wsMeta.textContent = tmT(
    `共 ${totalCnt} 项只读上下文${data.workspaceName ? ` · 工作区 ${data.workspaceName}` : ''}`,
    `${totalCnt} read-only context items${data.workspaceName ? ` · ${data.workspaceName}` : ''}`
  );

  topBar.appendChild(searchInp);
  topBar.appendChild(wsMeta);
  container.appendChild(topBar);

  const split = document.createElement('div');
  split.style.cssText = 'flex:1;min-height:0;display:flex;gap:10px;overflow:hidden;';

  const listPane = document.createElement('div');
  listPane.setAttribute('data-agyplus-role', 'tm-ctx-list');
  listPane.style.cssText = `width:236px;flex-shrink:0;border-radius:10px;border:1px solid var(--border);background:${TM_BG_CARD};overflow-y:auto;padding:6px;display:flex;flex-direction:column;gap:8px;`;

  const q = String(tmV2State.contextSearch || '').trim().toLowerCase();
  let matchedAny = false;
  for (const grp of groupsDef) {
    const filtered = q
      ? grp.items.filter(
          (it) =>
            String(it.name || '').toLowerCase().includes(q) ||
            String(it.sourceLabel || '').toLowerCase().includes(q)
        )
      : grp.items;
    if (filtered.length === 0) continue;
    matchedAny = true;

    const gWrap = document.createElement('div');
    gWrap.style.cssText = 'display:flex;flex-direction:column;gap:3px;';
    const gTitle = document.createElement('div');
    gTitle.style.cssText =
      'padding:2px 6px;font-size:10.5px;font-weight:600;color:var(--muted-foreground);display:flex;align-items:center;justify-content:space-between;';
    gTitle.textContent = `${tmT(grp.zh, grp.en)} (${filtered.length})`;
    gWrap.appendChild(gTitle);

    for (const item of filtered) {
      const isActive = item.itemId === tmV2State.contextSelectedId;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-agyplus-ctx-item-id', String(item.itemId || ''));
      btn.style.cssText = `display:flex;flex-direction:column;gap:2px;width:100%;padding:6px 8px;border-radius:7px;border:1px solid ${
        isActive ? accentTone.bd : 'transparent'
      };background:${
        isActive ? accentTone.bg : 'transparent'
      };color:var(--foreground);text-align:left;cursor:pointer;outline:none;`;

      const line1 = document.createElement('div');
      line1.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:5px;width:100%;';
      const nameEl = document.createElement('span');
      nameEl.style.cssText =
        'font-size:11.5px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;';
      nameEl.textContent = item.name || item.displayPath || item.itemId;

      const scopeTag = document.createElement('span');
      scopeTag.style.cssText = `font-size:9.5px;padding:0 4px;border-radius:4px;border:1px solid var(--border);background:var(--background);color:var(--muted-foreground);flex-shrink:0;`;
      scopeTag.textContent =
        item.scope === 'workspace' ? tmT('工作区', 'Workspace') : tmT('全局', 'Global');

      line1.appendChild(nameEl);
      line1.appendChild(scopeTag);

      const line2 = document.createElement('div');
      line2.style.cssText =
        'font-size:10px;color:var(--muted-foreground);display:flex;align-items:center;justify-content:space-between;gap:6px;';
      const srcEl = document.createElement('span');
      srcEl.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
      srcEl.textContent = item.sourceLabel || item.category || '';
      const szEl = document.createElement('span');
      szEl.style.cssText = 'font-variant-numeric:tabular-nums;flex-shrink:0;';
      szEl.textContent = formatBytesHuman(item.size);
      line2.appendChild(srcEl);
      line2.appendChild(szEl);

      btn.appendChild(line1);
      btn.appendChild(line2);
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        tmV2State.contextSelectedId = item.itemId;
        tmV2State.contextReadError = '';
        renderContextInspectorTab(container);
        fetchContextItemContent(item.itemId).catch(() => {});
      });
      gWrap.appendChild(btn);
    }
    listPane.appendChild(gWrap);
  }

  if (!matchedAny) {
    const emptyList = document.createElement('div');
    emptyList.style.cssText =
      'padding:20px 8px;text-align:center;font-size:11.5px;color:var(--muted-foreground);';
    emptyList.textContent = tmT('未找到匹配的上下文条目', 'No matching context items');
    listPane.appendChild(emptyList);
  }

  const previewPane = document.createElement('div');
  previewPane.style.cssText = `flex:1;min-width:0;border-radius:10px;border:1px solid var(--border);background:${TM_BG_CARD};display:flex;flex-direction:column;overflow:hidden;`;

  const selectedDoc = tmV2State.contextSelectedId
    ? tmV2State.contextReadCache?.[tmV2State.contextSelectedId] || null
    : null;

  const prevHdr = document.createElement('div');
  prevHdr.style.cssText =
    'padding:8px 12px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0;';

  const prevMetaLeft = document.createElement('div');
  prevMetaLeft.style.cssText = 'display:flex;align-items:center;gap:6px;min-width:0;flex:1;flex-wrap:wrap;';

  const titleSpan = document.createElement('span');
  titleSpan.style.cssText =
    'font-size:12px;font-weight:600;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
  titleSpan.textContent = selectedDoc
    ? selectedDoc.displayPath || selectedDoc.name
    : tmT('选择左侧条目预览（只读）', 'Select an item to preview (read-only)');
  prevMetaLeft.appendChild(titleSpan);

  if (selectedDoc?.truncated) {
    const truncBadge = document.createElement('span');
    truncBadge.setAttribute('data-agyplus-role', 'tm-ctx-truncated-badge');
    truncBadge.style.cssText = `font-size:10px;padding:1px 6px;border-radius:4px;background:${warningTone.bg};color:${warningTone.fg};border:1px solid ${warningTone.bd};font-weight:600;flex-shrink:0;`;
    truncBadge.textContent = tmT('超长已截断 (1MB)', 'Truncated (1MB)');
    prevMetaLeft.appendChild(truncBadge);
  }
  if (selectedDoc?.redacted) {
    const redBadge = document.createElement('span');
    redBadge.setAttribute('data-agyplus-role', 'tm-ctx-redacted-badge');
    redBadge.style.cssText = `display:inline-flex;align-items:center;gap:3px;font-size:10px;padding:1px 6px;border-radius:4px;background:${successTone.bg};color:${successTone.fg};border:1px solid ${successTone.bd};font-weight:600;flex-shrink:0;`;
    const lockWrap = document.createElement('span');
    lockWrap.innerHTML = TM_SVG_LOCK(10);
    const txtSpan = document.createElement('span');
    txtSpan.textContent = tmT(
      `密钥已脱敏${selectedDoc.redactedCount ? ` ×${selectedDoc.redactedCount}` : ''}`,
      `Secrets Redacted${selectedDoc.redactedCount ? ` ×${selectedDoc.redactedCount}` : ''}`
    );
    redBadge.appendChild(lockWrap);
    redBadge.appendChild(txtSpan);
    prevMetaLeft.appendChild(redBadge);
  }

  prevHdr.appendChild(prevMetaLeft);

  if (selectedDoc && typeof selectedDoc.content === 'string') {
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.style.cssText = `display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:6px;border:1px solid var(--border);background:${TM_BG_SUBTLE};color:var(--foreground);font-size:11px;cursor:pointer;flex-shrink:0;outline:none;`;
    copyBtn.innerHTML = `${TM_SVG_COPY(11)}<span>${tmT('复制', 'Copy')}</span>`;
    copyBtn.addEventListener('click', () => {
      try {
        navigator.clipboard?.writeText?.(selectedDoc.content);
        const sp = copyBtn.querySelector('span');
        if (sp) {
          sp.textContent = tmT('已复制', 'Copied');
          setTimeout(() => {
            if (sp.isConnected) sp.textContent = tmT('复制', 'Copy');
          }, 1400);
        }
      } catch {}
    });
    prevHdr.appendChild(copyBtn);
  }

  previewPane.appendChild(prevHdr);

  const preEl = document.createElement('pre');
  preEl.setAttribute('data-agyplus-role', 'tm-ctx-pre');
  preEl.style.cssText =
    'flex:1;min-height:0;margin:0;padding:10px 12px;overflow:auto;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;line-height:1.5;color:var(--foreground);background:var(--background);white-space:pre-wrap;word-break:break-word;user-select:text;';

  const codeEl = document.createElement('code');
  codeEl.setAttribute('data-agyplus-role', 'tm-ctx-code');
  if (tmV2State.contextReadLoading && !selectedDoc) {
    codeEl.textContent = tmT('正在安全读取文件内容…', 'Loading read-only content…');
  } else if (tmV2State.contextReadError && !selectedDoc) {
    codeEl.textContent = tmV2State.contextReadError;
  } else if (selectedDoc && typeof selectedDoc.content === 'string') {
    // Strictly textContent only — never innerHTML — to prevent XSS from untrusted workspace files
    codeEl.textContent = selectedDoc.content;
  } else {
    codeEl.textContent = tmT(
      '点击左侧任意规则、技能或 MCP 条目即可安全只读预览。',
      'Click any rule, skill, or MCP item on the left for safe read-only preview.'
    );
  }
  preEl.appendChild(codeEl);
  previewPane.appendChild(preEl);

  split.appendChild(listPane);
  split.appendChild(previewPane);
  container.appendChild(split);

  if (prevListScroll > 0) listPane.scrollTop = prevListScroll;
  if (prevPreviewScroll > 0) preEl.scrollTop = prevPreviewScroll;
}

function renderToolsMcpTab(container) {
  const prevScroll = container.scrollTop;
  container.textContent = '';

  const accentTone = tmTone('accent');
  const warningTone = tmTone('warning', true);
  const dangerTone = tmTone('danger', true);
  const successTone = tmTone('success', true);

  const pillBtnStyle = (active) =>
    `display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 9px;border-radius:6px;font-size:11px;font-weight:${
      active ? '600' : '500'
    };border:1px solid ${active ? accentTone.bd : 'var(--border)'};background:${
      active ? accentTone.bg : TM_BG_SUBTLE
    };color:${active ? accentTone.fg : 'var(--muted-foreground)'};cursor:pointer;outline:none;`;

  const controlsRow = document.createElement('div');
  controlsRow.style.cssText =
    'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;flex-shrink:0;';

  const filterWrap = document.createElement('div');
  filterWrap.style.cssText = 'display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;';
  for (const [id, zh, en] of [
    ['all', '全部排行', 'All Tools'],
    ['mcp', '仅 MCP 工具', 'MCP Tools'],
    ['servers', '按 MCP 服务', 'MCP Servers'],
    ['builtin', '内置工具', 'Built-in']
  ]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.style.cssText = pillBtnStyle(tmV2State.toolsFilter === id);
    b.textContent = tmT(zh, en);
    b.addEventListener('click', () => {
      tmV2State.toolsFilter = id;
      renderToolsMcpTab(container);
    });
    filterWrap.appendChild(b);
  }

  const daysWrap = document.createElement('div');
  daysWrap.style.cssText = 'display:inline-flex;align-items:center;gap:4px;';
  for (const d of [7, 14, 30]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.style.cssText = pillBtnStyle(tmV2State.toolsDays === d);
    b.textContent = tmT(`近 ${d} 天`, `${d}d`);
    b.addEventListener('click', () => {
      tmV2State.toolsDays = d;
      fetchToolsAndCompactionData(d, true).catch(() => {});
      renderToolsMcpTab(container);
    });
    daysWrap.appendChild(b);
  }

  controlsRow.appendChild(filterWrap);
  controlsRow.appendChild(daysWrap);
  container.appendChild(controlsRow);

  if (tmV2State.toolsLoading && !tmV2State.toolsData) {
    const ld = document.createElement('div');
    ld.style.cssText = 'padding:32px;text-align:center;font-size:12.5px;color:var(--muted-foreground);';
    ld.textContent = tmT('正在扫描近 14 天内置工具与 MCP 调用耗时…', 'Scanning tool & MCP latency metrics…');
    container.appendChild(ld);
    return;
  }

  if (tmV2State.toolsError && !tmV2State.toolsData) {
    const errEl = document.createElement('div');
    errEl.style.cssText = 'padding:28px;text-align:center;font-size:12.5px;color:var(--muted-foreground);';
    errEl.textContent = tmV2State.toolsError;
    container.appendChild(errEl);
    return;
  }

  const td = tmV2State.toolsData;
  const sum = td?.summary || {};
  const totalCalls = Number(sum.totalCalls) || 0;
  const successRate =
    sum.successRate != null
      ? Math.round(Number(sum.successRate) * 10) / 10
      : totalCalls > 0
      ? Math.round(((Number(sum.successCount) || 0) / totalCalls) * 1000) / 10
      : 0;

  // 4 Summary KPI cards
  const kpiGrid = document.createElement('div');
  kpiGrid.style.cssText = 'display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;flex-shrink:0;';
  const makeKpi = (label, val, sub, valColor = 'var(--foreground)') =>
    `<div style="padding:8px 10px;border-radius:9px;border:1px solid var(--border);background:${TM_BG_CARD};display:flex;flex-direction:column;gap:2px;"><span style="font-size:10.5px;color:var(--muted-foreground);">${tmEsc(
      label
    )}</span><span style="font-size:15px;font-weight:700;color:${valColor};font-variant-numeric:tabular-nums;">${tmEsc(
      val
    )}</span><span style="font-size:10px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;">${tmEsc(
      sub
    )}</span></div>`;

  kpiGrid.innerHTML = [
    makeKpi(
      tmT('总调用次数', 'Total Calls'),
      totalCalls.toLocaleString(),
      tmT(
        `内置 ${Number(sum.builtinCalls) || 0} · MCP ${Number(sum.mcpCalls) || 0}`,
        `Built-in ${Number(sum.builtinCalls) || 0} · MCP ${Number(sum.mcpCalls) || 0}`
      )
    ),
    makeKpi(
      tmT('整体成功率', 'Success Rate'),
      totalCalls > 0 ? `${successRate}%` : '--',
      tmT(`失败 ${Number(sum.errorCount) || 0} 次`, `${Number(sum.errorCount) || 0} errors`),
      totalCalls > 0 && successRate < 90 ? warningTone.fg : successTone.fg
    ),
    makeKpi(
      tmT('平均耗时', 'Avg Latency'),
      formatMsHuman(sum.avgDurationMs),
      tmT(
        `${Number(sum.uniqueTools) || 0} 个工具`,
        `${Number(sum.uniqueTools) || 0} unique tools`
      )
    ),
    makeKpi(
      tmT('P95 耗时', 'P95 Latency'),
      formatMsHuman(sum.p95DurationMs),
      tmT(
        `${Number(sum.uniqueMcpServers) || 0} 个 MCP 服务`,
        `${Number(sum.uniqueMcpServers) || 0} MCP servers`
      ),
      Number(sum.p95DurationMs) >= 3000 ? warningTone.fg : accentTone.fg
    )
  ].join('');
  container.appendChild(kpiGrid);

  // Pick table rows by active filter
  let rows = [];
  if (tmV2State.toolsFilter === 'mcp') {
    rows = Array.isArray(td?.mcpTools) ? td.mcpTools : [];
  } else if (tmV2State.toolsFilter === 'servers') {
    rows = Array.isArray(td?.mcpServers) ? td.mcpServers : [];
  } else if (tmV2State.toolsFilter === 'builtin') {
    rows = Array.isArray(td?.builtinTools) ? td.builtinTools : [];
  } else {
    rows = Array.isArray(td?.slowestTools) && td.slowestTools.length > 0
      ? td.slowestTools
      : Array.isArray(td?.tools)
      ? td.tools
      : [];
  }

  const tableBox = document.createElement('div');
  tableBox.style.cssText = `border-radius:10px;border:1px solid var(--border);background:${TM_BG_CARD};overflow:hidden;flex-shrink:0;`;

  const tblHead = document.createElement('div');
  tblHead.style.cssText =
    'display:grid;grid-template-columns:minmax(0,1.9fr) 64px 72px 76px 76px;gap:6px;padding:7px 10px;border-bottom:1px solid var(--border);font-size:10.5px;font-weight:600;color:var(--muted-foreground);';
  tblHead.innerHTML = `<span>${tmT(
    tmV2State.toolsFilter === 'servers' ? 'MCP 服务名称' : '工具名称',
    tmV2State.toolsFilter === 'servers' ? 'MCP Server' : 'Tool Name'
  )}</span><span style="text-align:right;">${tmT('调用', 'Calls')}</span><span style="text-align:right;">${tmT(
    '成功率',
    'Success'
  )}</span><span style="text-align:right;">${tmT('平均', 'Avg')}</span><span style="text-align:right;">P95</span>`;
  tableBox.appendChild(tblHead);

  if (rows.length === 0) {
    const emptyTbl = document.createElement('div');
    emptyTbl.style.cssText =
      'padding:18px;text-align:center;font-size:11.5px;color:var(--muted-foreground);';
    emptyTbl.textContent = tmT('该分组暂无调用记录', 'No tool calls recorded in this filter');
    tableBox.appendChild(emptyTbl);
  } else {
    const bodyWrap = document.createElement('div');
    bodyWrap.className = 'divide-y divide-border';
    bodyWrap.style.cssText = 'max-height:250px;overflow-y:auto;';
    for (const item of rows.slice(0, 30)) {
      const name = String(item.name || item.toolName || item.serverName || 'unknown');
      const isMcp = Boolean(item.isMcp || item.kind === 'mcp' || item.serverName);
      const calls = Number(item.calls ?? item.totalCalls ?? item.count) || 0;
      const sr =
        item.successRate != null
          ? Math.round(Number(item.successRate) * 10) / 10
          : calls > 0
          ? Math.round(((Number(item.successCount) || 0) / calls) * 1000) / 10
          : 100;
      const avgMs = Number(item.avgDurationMs) || 0;
      const p95Ms = Number(item.p95DurationMs) || 0;
      const isSlow = p95Ms >= 3000;
      const isErrProne = calls >= 2 && sr < 85;

      const rEl = document.createElement('div');
      rEl.style.cssText =
        'display:grid;grid-template-columns:minmax(0,1.9fr) 64px 72px 76px 76px;gap:6px;padding:6px 10px;align-items:center;font-size:11.5px;font-variant-numeric:tabular-nums;';
      const kindTag =
        tmV2State.toolsFilter === 'servers'
          ? ''
          : `<span style="font-size:9.5px;padding:0 4px;border-radius:4px;background:${
              isMcp ? accentTone.bg : TM_BG_SUBTLE
            };color:${isMcp ? accentTone.fg : 'var(--muted-foreground)'};border:1px solid ${
              isMcp ? accentTone.bd : 'var(--border)'
            };flex-shrink:0;">${isMcp ? 'MCP' : tmT('内置', 'Built-in')}</span>`;

      rEl.innerHTML = `<span title="${tmEsc(
        name
      )}" style="display:inline-flex;align-items:center;gap:6px;min-width:0;">${kindTag}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500;color:var(--foreground);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;">${tmEsc(
        name
      )}</span></span><span style="text-align:right;color:var(--foreground);">${calls}</span><span style="text-align:right;font-weight:600;color:${
        isErrProne ? dangerTone.fg : sr < 95 ? warningTone.fg : successTone.fg
      };">${sr}%</span><span style="text-align:right;color:var(--muted-foreground);">${tmEsc(
        formatMsHuman(avgMs)
      )}</span><span style="text-align:right;font-weight:600;color:${
        isSlow ? warningTone.fg : 'var(--foreground)'
      };">${tmEsc(formatMsHuman(p95Ms))}</span>`;
      bodyWrap.appendChild(rEl);
    }
    tableBox.appendChild(bodyWrap);
  }
  container.appendChild(tableBox);

  // Slowest individual calls Top 5
  const slowestCalls = Array.isArray(td?.slowestCalls) ? td.slowestCalls.slice(0, 5) : [];
  if (slowestCalls.length > 0) {
    const slowSec = document.createElement('div');
    slowSec.style.cssText = `padding:9px 11px;border-radius:10px;border:1px solid var(--border);background:${TM_BG_CARD};display:flex;flex-direction:column;gap:5px;flex-shrink:0;`;
    const slowHdr = document.createElement('div');
    slowHdr.style.cssText = 'font-size:11.5px;font-weight:600;color:var(--foreground);';
    slowHdr.textContent = tmT('单次最慢调用 Top 5', 'Top 5 Slowest Calls');
    slowSec.appendChild(slowHdr);

    for (const c of slowestCalls) {
      const row = document.createElement('div');
      row.style.cssText =
        'display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;';
      const lbl = document.createElement('span');
      lbl.style.cssText =
        'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--foreground);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;';
      lbl.textContent = `${c.name || c.toolName || 'tool'}${c.serverName ? ` (${c.serverName})` : ''}`;
      const dur = document.createElement('span');
      dur.style.cssText = `flex-shrink:0;font-weight:600;color:${
        c.status === 'error' || c.isError ? dangerTone.fg : warningTone.fg
      };`;
      dur.textContent = `${formatMsHuman(c.durationMs)}${
        c.status === 'error' || c.isError ? ` · ${tmT('失败', 'ERR')}` : ''
      }`;
      row.appendChild(lbl);
      row.appendChild(dur);
      slowSec.appendChild(row);
    }
    container.appendChild(slowSec);
  }

  if (prevScroll > 0) container.scrollTop = prevScroll;
}

ctx.syncTelemetryMonitorModal = function syncTelemetryMonitorModal(force = false) {
  const modal = document.querySelector(`[data-agyplus-ext="${TELEMETRY_MODAL_ATTR}"]`);
  if (!modal) return;

  const activeV2Tab = tmV2State.activeTab || 'overview';
  const tabsBar = modal.querySelector('[data-agyplus-role="tm-v2-tabs"]');
  if (tabsBar) {
    const accentTone = tmTone('accent');
    tabsBar.querySelectorAll('[data-agyplus-v2-tab]').forEach((btn) => {
      const isAct = btn.getAttribute('data-agyplus-v2-tab') === activeV2Tab;
      btn.style.background = isAct ? accentTone.bg : 'transparent';
      btn.style.color = isAct ? accentTone.fg : 'var(--muted-foreground)';
      btn.style.borderColor = isAct ? accentTone.bd : 'transparent';
      btn.style.fontWeight = isAct ? '600' : '500';
    });
  }

  const paneOverview = modal.querySelector('[data-agyplus-role="tm-pane-overview"]');
  const paneContext = modal.querySelector('[data-agyplus-role="tm-pane-context"]');
  const paneTools = modal.querySelector('[data-agyplus-role="tm-pane-tools"]');
  if (paneOverview) paneOverview.style.display = activeV2Tab === 'overview' ? 'flex' : 'none';
  if (paneContext) paneContext.style.display = activeV2Tab === 'context' ? 'flex' : 'none';
  if (paneTools) paneTools.style.display = activeV2Tab === 'tools' ? 'flex' : 'none';

  const colorKey = ctx.state?.colorMode || 'off';
  const langKey = ctx.state.language;

  if (activeV2Tab === 'context' && paneContext) {
    const ctxSig = `ctx:${tmV2State.contextFetchedAt}:${tmV2State.contextLoading}:${tmV2State.contextSelectedId}:${Boolean(
      tmV2State.contextReadCache?.[tmV2State.contextSelectedId]
    )}:${tmV2State.contextReadLoading}:${tmV2State.contextReadError}:${tmV2State.contextError}:${langKey}:${colorKey}`;
    if (paneContext.getAttribute('data-agyplus-sig') !== ctxSig || force) {
      paneContext.setAttribute('data-agyplus-sig', ctxSig);
      renderContextInspectorTab(paneContext);
    }
    return;
  }

  if (activeV2Tab === 'tools' && paneTools) {
    const toolsSig = `tools:${tmV2State.toolsFetchedAt}:${tmV2State.toolsLoading}:${tmV2State.toolsDays}:${tmV2State.toolsFilter}:${tmV2State.toolsError}:${langKey}:${colorKey}`;
    if (paneTools.getAttribute('data-agyplus-sig') !== toolsSig || force) {
      paneTools.setAttribute('data-agyplus-sig', toolsSig);
      renderToolsMcpTab(paneTools);
    }
    return;
  }

  const overviewEl = modal.querySelector('[data-agyplus-role="tm-live-overview"]');
  const subagentsEl = modal.querySelector('[data-agyplus-role="tm-subagents-section"]');
  const anatomyEl = modal.querySelector('[data-agyplus-role="tm-context-anatomy"]');
  const trendEl = modal.querySelector('[data-agyplus-role="tm-daily-trend"]');
  const sankeyEl = modal.querySelector('[data-agyplus-role="tm-sankey-card"]');
  const qcalEl = modal.querySelector('[data-agyplus-role="tm-quota-calendar"]');
  const turnsEl = modal.querySelector('[data-agyplus-role="tm-turns-list"]');
  const countEl = modal.querySelector('[data-agyplus-role="tm-turns-count"]');
  if (!overviewEl || !turnsEl) return;

  const data = ctx.extractConversationTelemetry() || cachedTelemetry;
  const attSig = data?.attachmentSummary
    ? `${data.attachmentSummary.count}:${data.attachmentSummary.estimatedTokens}`
    : '0';
  const sig = data
    ? `${data.conversationId}:${data.totalSteps}:${data.turnCount}:${data.turns?.length || 0}:${data.tokPerSec}:${data.ttftSec || 0}:${data.lastTurnDurationSec}:${data.sessionActiveDurationSec}:${data.contextTokens}:${data.responseModel || ''}:${attSig}:${langKey}:${colorKey}`
    : `empty:${langKey}:${colorKey}`;

  if (overviewEl.getAttribute('data-agyplus-sig') !== sig || (force && !overviewEl.firstElementChild)) {
    overviewEl.setAttribute('data-agyplus-sig', sig);
    overviewEl.innerHTML = buildTelemetryOverviewHtml(data);
  }

  if (subagentsEl) {
    const subSnap = getLiveSubagentSnapshot(data?.conversationId || '');
    const subSig = `${data?.conversationId || ''}:${subagentMonitorState.fetchedAt}:${subSnap.subagents
      .map((x) => `${x.cascadeId}:${x.running}:${x.contextTokens}:${x.stepCount}`)
      .join(',')}|${subSnap.parallel
      .map((x) => `${x.cascadeId}:${x.running}:${x.contextTokens}`)
      .join(',')}:${langKey}:${colorKey}`;
    if (subagentsEl.getAttribute('data-agyplus-sig') !== subSig || force) {
      subagentsEl.setAttribute('data-agyplus-sig', subSig);
      subagentsEl.innerHTML = buildModalSubagentsHtml(subSnap);
    }
  }

  if (anatomyEl) {
    const compSig = tmV2State.compactionData
      ? `${tmV2State.compactionData.totalCheckpoints || 0}:${tmV2State.compactionData.overall?.medianTokens || 0}`
      : '0';
    const anaSig = `${data?.conversationId || 'empty'}:${data?.contextTokens || 0}:${data?.maxContextTokens || 0}:${data?.cacheHitPct || 0}:${data?.totalSteps || 0}:${tmV2State.anatomyMode}:${compSig}:${langKey}:${colorKey}`;
    if (anatomyEl.getAttribute('data-agyplus-sig') !== anaSig || force) {
      anatomyEl.setAttribute('data-agyplus-sig', anaSig);
      const html = buildContextAnatomyHtml(data, tmV2State.compactionData);
      anatomyEl.style.display = html ? '' : 'none';
      anatomyEl.innerHTML = html;
    }
  }

  const trendSig = `${data?.conversationId || 'empty'}:${data?.sessionTotalTokens || 0}:${activeUsageChartTab}:${tmV2State.sankeyDate}:${bridgeLedgerCache.fetchedAt}:${langKey}:${colorKey}`;
  if (
    trendEl &&
    (trendEl.getAttribute('data-agyplus-sig') !== trendSig || (force && !trendEl.firstElementChild))
  ) {
    trendEl.setAttribute('data-agyplus-sig', trendSig);
    trendEl.innerHTML = build14DayUsageTrendHtml();
  }

  if (sankeyEl) {
    const showSankey = Boolean(tmV2State.sankeyVisible);
    sankeyEl.style.display = showSankey ? '' : 'none';
    if (showSankey) {
      const sKey = `${tmV2State.sankeyDate}:${tmV2State.sankeyKey}:${tmV2State.sankeyLoading}:${tmV2State.sankeyError}:${tmV2State.sankeyData?.totalTokens || 0}:${langKey}:${colorKey}`;
      if (sankeyEl.getAttribute('data-agyplus-sig') !== sKey || force) {
        sankeyEl.setAttribute('data-agyplus-sig', sKey);
        sankeyEl.innerHTML = buildSankeySvgHtml(
          tmV2State.sankeyData,
          tmV2State.sankeyDate,
          tmV2State.sankeyLoading,
          tmV2State.sankeyError
        );
      }
    }
  }

  if (qcalEl) {
    const qCache = typeof ctx.getCachedQuotaData === 'function' ? ctx.getCachedQuotaData() : null;
    const byokFlag = typeof ctx.isPersonalApiKeyActive === 'function' && ctx.isPersonalApiKeyActive();
    const qSig = `${qCache?.fetchedAt || 0}:${qCache?.groups?.length || 0}:${byokFlag}:${tmV2State.quotaZoom}:${tmV2State.quotaOffsetMs}:${langKey}:${colorKey}`;
    if (qcalEl.getAttribute('data-agyplus-sig') !== qSig || force) {
      qcalEl.setAttribute('data-agyplus-sig', qSig);
      qcalEl.innerHTML = buildQuotaCalendarHtml();
    }
  }

  const turnsSig = data
    ? `${data.conversationId}:${data.turns?.length || 0}:${data.lastTurn?.outputTokens || 0}:${data.lastTurn?.turnDurationSec || 0}:${Boolean(data.lastTurn?.isRunning)}:${data.lastTurn?.tokPerSec || 0}:${langKey}:${colorKey}`
    : `empty:${langKey}:${colorKey}`;
  if (turnsEl.getAttribute('data-agyplus-sig') !== turnsSig || (force && !turnsEl.firstElementChild)) {
    const prevScroll = turnsEl.scrollTop;
    const prevHighlighted = turnsEl.querySelector('[data-agyplus-highlighted="true"]');
    const prevHighlightedIdx = prevHighlighted
      ? Number(prevHighlighted.getAttribute('data-agyplus-turn-index')) || 0
      : 0;
    turnsEl.setAttribute('data-agyplus-sig', turnsSig);
    populateTelemetryTurnsList(turnsEl, data);
    if (prevHighlightedIdx > 0) {
      highlightTurnRowInModal(modal, { highlightTurnIndex: prevHighlightedIdx, silentScroll: true });
    }
    if (prevScroll > 0) turnsEl.scrollTop = prevScroll;
  }

  if (countEl) {
    const len = data?.turns?.length || 0;
    const nextCountText = tmT(
      `共 ${len} 轮来回 · 点击任意轮次可跳转至对应对话位置`,
      `${len} round-trip turns · Click any turn to jump to step`
    );
    if (countEl.textContent !== nextCountText) {
      countEl.textContent = nextCountText;
    }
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
  if (hasHighlightOpt) {
    tmV2State.activeTab = 'overview';
  } else if (opts && ['overview', 'context', 'tools'].includes(opts.initialTab)) {
    tmV2State.activeTab = opts.initialTab;
  }
  if (existing) {
    syncBridgeUsageLedger(cachedTelemetry, false).catch(() => {});
    fetchAllTrajectoriesSnapshot(false).catch(() => {});
    ctx.syncTelemetryMonitorModal(true);
    if (hasHighlightOpt) {
      highlightTurnRowInModal(existing, opts);
    }
    return;
  }

  const accentTone = tmTone('accent');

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
  dialog.style.cssText = `width:min(760px,calc(100vw - 24px));height:min(712px,calc(100vh - 28px));box-shadow:${TM_SHADOW_MODAL};position:relative;`;

  const clampModalOffset = (dxRaw, dyRaw) => {
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;
    const dw = dialog.offsetWidth || Math.min(760, vw - 24);
    const dh = dialog.offsetHeight || Math.min(712, vh - 28);
    const maxDx = Math.max(0, Math.floor((vw - dw) / 2) - 8);
    const maxDy = Math.max(0, Math.floor((vh - dh) / 2) - 8);
    return {
      dx: Math.max(-maxDx, Math.min(maxDx, Math.round(Number(dxRaw) || 0))),
      dy: Math.max(-maxDy, Math.min(maxDy, Math.round(Number(dyRaw) || 0)))
    };
  };

  const applyPos = () => {
    const rawPos = window.__AGYPLUS_TM_MODAL_POS__ || { dx: 0, dy: 0 };
    const clamped = clampModalOffset(rawPos.dx, rawPos.dy);
    window.__AGYPLUS_TM_MODAL_POS__ = clamped;
    dialog.style.transform = `translate3d(${clamped.dx}px, ${clamped.dy}px, 0)`;
  };

  const header = document.createElement('div');
  header.setAttribute('data-agyplus-role', 'tm-drag-header');
  header.style.cssText =
    'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 16px;border-bottom:1px solid var(--border);flex-shrink:0;';

  const titleWrap = document.createElement('div');
  titleWrap.style.cssText = 'display:flex;align-items:center;gap:8px;min-width:0;';
  titleWrap.innerHTML = `<span style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:8px;background:${accentTone.bg};color:${accentTone.fg};border:1px solid ${accentTone.bd};flex-shrink:0;"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg></span><span style="font-size:14.5px;font-weight:600;color:var(--foreground);line-height:1.25;white-space:nowrap;">${tmT(
    '会话实时状态监测',
    'Live Session Telemetry Monitor'
  )}</span>`;

  // Segmented tabs bar for Telemetry Modal v2
  const tabsBar = document.createElement('div');
  tabsBar.setAttribute('data-agyplus-role', 'tm-v2-tabs');
  tabsBar.style.cssText = `display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:8px;background:${TM_BG_SUBTLE};border:1px solid var(--border);`;
  for (const [tabId, iconHtml, zhLbl, enLbl] of [
    ['overview', TM_SVG_GAUGE(12), '总览与趋势', 'Overview'],
    ['context', TM_SVG_FILE_CODE(12), '上下文规则', 'Context Rules'],
    ['tools', TM_SVG_WRENCH(12), '工具与 MCP', 'Tools & MCP']
  ]) {
    const tBtn = document.createElement('button');
    tBtn.type = 'button';
    tBtn.setAttribute('data-agyplus-v2-tab', tabId);
    tBtn.style.cssText =
      'display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:6px;font-size:11.5px;border:1px solid transparent;background:transparent;color:var(--muted-foreground);cursor:pointer;line-height:1.35;outline:none;white-space:nowrap;';
    tBtn.innerHTML = `${iconHtml}<span>${tmEsc(tmT(zhLbl, enLbl))}</span>`;
    tBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (tmV2State.activeTab !== tabId) {
        tmV2State.activeTab = tabId;
        if (tabId === 'context') fetchContextInspectData(false).catch(() => {});
        if (tabId === 'tools') fetchToolsAndCompactionData(tmV2State.toolsDays, false).catch(() => {});
        ctx.syncTelemetryMonitorModal(true);
      }
    });
    tabsBar.appendChild(tBtn);
  }

  const actionsWrap = document.createElement('div');
  actionsWrap.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-shrink:0;';

  const refreshBtn = document.createElement('button');
  refreshBtn.type = 'button';
  refreshBtn.setAttribute('data-agyplus-role', 'tm-refresh-btn');
  refreshBtn.title = tmT('重新拉取全量对话轨迹并刷新遥测数据', 'Refresh full trajectory telemetry');
  refreshBtn.className =
    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-secondary/70 text-foreground hover:bg-secondary transition-colors cursor-pointer border border-border outline-none';
  refreshBtn.style.fontSize = '11.5px';
  const refreshLabelIdle = tmT('刷新', 'Refresh');
  refreshBtn.innerHTML = `${TM_SVG_REFRESH(12)}<span>${refreshLabelIdle}</span>`;
  let refreshBusy = false;
  refreshBtn.addEventListener('click', async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (refreshBusy) return;
    refreshBusy = true;
    const labelSpan = refreshBtn.querySelector('span');
    if (labelSpan) labelSpan.textContent = tmT('刷新中…', 'Refreshing…');
    try {
      if (tmV2State.activeTab === 'context') {
        await fetchContextInspectData(true);
      } else if (tmV2State.activeTab === 'tools') {
        await fetchToolsAndCompactionData(tmV2State.toolsDays, true);
      } else {
        await ctx.fetchFullConversationTurns(true);
        const curTelem = ctx.extractConversationTelemetry() || cachedTelemetry;
        await Promise.all([
          syncBridgeUsageLedger(curTelem, true),
          fetchAllTrajectoriesSnapshot(true),
          fetchToolsAndCompactionData(tmV2State.toolsDays, true),
          tmV2State.sankeyVisible ? fetchSankeyBreakdownData(tmV2State.sankeyDate, true) : Promise.resolve(),
          typeof ctx.fetchQuotaData === 'function' ? ctx.fetchQuotaData(true).catch(() => null) : Promise.resolve()
        ]);
      }
      ctx.syncTelemetryMonitorModal(true);
    } finally {
      refreshBusy = false;
      if (labelSpan) labelSpan.textContent = refreshLabelIdle;
    }
  });
  actionsWrap.appendChild(refreshBtn);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.title = tmT('关闭 (Esc)', 'Close (Esc)');
  closeBtn.setAttribute('aria-label', tmT('关闭', 'Close'));
  closeBtn.className =
    'inline-flex items-center justify-center w-7 h-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer border-none bg-transparent outline-none';
  closeBtn.innerHTML = TM_SVG_CLOSE(16);
  closeBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    ctx.closeTelemetryMonitorModal();
  });
  actionsWrap.appendChild(closeBtn);

  header.appendChild(titleWrap);
  header.appendChild(tabsBar);
  header.appendChild(actionsWrap);

  // Dragging via header bar with viewport boundary clamping (no grab/grabbing cursors)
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
    try {
      header.setPointerCapture(e.pointerId);
    } catch {}
  });
  header.addEventListener('pointermove', (e) => {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    window.__AGYPLUS_TM_MODAL_POS__ = clampModalOffset(
      dragState.origDx + (e.clientX - dragState.startX),
      dragState.origDy + (e.clientY - dragState.startY)
    );
    applyPos();
  });
  const endHeaderDrag = (e) => {
    if (!dragState || (e && e.pointerId !== undefined && e.pointerId !== dragState.pointerId)) return;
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

  // Pane 1: Overview & Trends
  const paneOverview = document.createElement('div');
  paneOverview.setAttribute('data-agyplus-role', 'tm-pane-overview');
  paneOverview.style.cssText =
    'flex:1;min-height:0;display:flex;flex-direction:column;gap:10px;padding:12px 16px 16px;overflow-y:auto;';

  const overviewSec = document.createElement('div');
  overviewSec.style.cssText = 'display:flex;flex-direction:column;gap:6px;flex-shrink:0;';
  const overviewTitle = document.createElement('div');
  overviewTitle.style.cssText = 'font-size:12.5px;font-weight:600;color:var(--foreground);';
  overviewTitle.textContent = tmT('当前会话实时遥测总览', 'Live Session Telemetry Overview');
  const overviewSlot = document.createElement('div');
  overviewSlot.setAttribute('data-agyplus-role', 'tm-live-overview');
  overviewSec.appendChild(overviewTitle);
  overviewSec.appendChild(overviewSlot);

  const subagentsSlot = document.createElement('div');
  subagentsSlot.setAttribute('data-agyplus-role', 'tm-subagents-section');
  subagentsSlot.style.cssText = 'flex-shrink:0;';
  subagentsSlot.addEventListener('click', (e) => {
    const jumpBtn = e.target && e.target.closest ? e.target.closest('[data-agyplus-jump-cid]') : null;
    if (!jumpBtn) return;
    e.preventDefault();
    e.stopPropagation();
    const targetCid = jumpBtn.getAttribute('data-agyplus-jump-cid');
    if (targetCid && typeof ctx.navigateToMonitorConversation === 'function') {
      ctx.closeTelemetryMonitorModal();
      ctx.navigateToMonitorConversation(targetCid);
    }
  });

  const anatomySlot = document.createElement('div');
  anatomySlot.setAttribute('data-agyplus-role', 'tm-context-anatomy');
  anatomySlot.style.cssText = 'flex-shrink:0;';
  anatomySlot.addEventListener('click', (e) => {
    const modeBtn = e.target && e.target.closest ? e.target.closest('[data-agyplus-anatomy-mode]') : null;
    if (!modeBtn) return;
    e.preventDefault();
    e.stopPropagation();
    const nextMode = modeBtn.getAttribute('data-agyplus-anatomy-mode') === 'waffle' ? 'waffle' : 'treemap';
    if (tmV2State.anatomyMode !== nextMode) {
      tmV2State.anatomyMode = nextMode;
      ctx.syncTelemetryMonitorModal(false);
    }
  });

  const trendSlot = document.createElement('div');
  trendSlot.setAttribute('data-agyplus-role', 'tm-daily-trend');
  trendSlot.style.cssText = 'flex-shrink:0;';
  trendSlot.addEventListener('click', (e) => {
    const tabBtn = e.target && e.target.closest ? e.target.closest('[data-agyplus-tm-tab]') : null;
    if (tabBtn) {
      e.preventDefault();
      e.stopPropagation();
      const nextTab = tabBtn.getAttribute('data-agyplus-tm-tab') === '52w' ? '52w' : '14d';
      if (activeUsageChartTab !== nextTab) {
        activeUsageChartTab = nextTab;
        if (nextTab === '52w') {
          tmV2State.sankeyVisible = true;
          fetchSankeyBreakdownData(tmV2State.sankeyDate, false).catch(() => {});
        }
        ctx.syncTelemetryMonitorModal(false);
      }
      return;
    }
    const dayCell = e.target && e.target.closest ? e.target.closest('[data-agyplus-heatmap-date]') : null;
    if (dayCell) {
      e.preventDefault();
      e.stopPropagation();
      const clickedDate = String(dayCell.getAttribute('data-agyplus-heatmap-date') || '').trim();
      if (!clickedDate) return;
      tmV2State.sankeyDate = tmV2State.sankeyDate === clickedDate ? '' : clickedDate;
      tmV2State.sankeyVisible = true;
      fetchSankeyBreakdownData(tmV2State.sankeyDate, true).catch(() => {});
      ctx.syncTelemetryMonitorModal(false);
    }
  });

  const sankeySlot = document.createElement('div');
  sankeySlot.setAttribute('data-agyplus-role', 'tm-sankey-card');
  sankeySlot.style.cssText = 'flex-shrink:0;display:none;';
  sankeySlot.addEventListener('click', (e) => {
    const resetBtn = e.target && e.target.closest ? e.target.closest('[data-agyplus-sankey-reset]') : null;
    if (resetBtn) {
      e.preventDefault();
      tmV2State.sankeyDate = '';
      fetchSankeyBreakdownData('', true).catch(() => {});
      ctx.syncTelemetryMonitorModal(false);
      return;
    }
    const hideBtn = e.target && e.target.closest ? e.target.closest('[data-agyplus-sankey-close]') : null;
    if (hideBtn) {
      e.preventDefault();
      tmV2State.sankeyVisible = false;
      tmV2State.sankeyDate = '';
      ctx.syncTelemetryMonitorModal(false);
    }
  });
  sankeySlot.addEventListener('mouseover', (e) => {
    const tipNode = e.target && e.target.closest ? e.target.closest('[data-agyplus-sankey-tip]') : null;
    const readout = sankeySlot.querySelector('[data-agyplus-role="tm-sankey-readout"] span');
    if (tipNode && readout) {
      readout.textContent = tipNode.getAttribute('data-agyplus-sankey-tip') || '';
      if (tipNode.tagName.toLowerCase() === 'path') {
        tipNode.setAttribute('fill-opacity', '0.52');
      }
    }
  });
  sankeySlot.addEventListener('mouseout', (e) => {
    const tipNode = e.target && e.target.closest ? e.target.closest('[data-agyplus-sankey-tip]') : null;
    if (tipNode && tipNode.tagName.toLowerCase() === 'path') {
      tipNode.setAttribute('fill-opacity', '0.24');
    }
    const readoutWrap = sankeySlot.querySelector('[data-agyplus-role="tm-sankey-readout"]');
    const readout = readoutWrap ? readoutWrap.querySelector('span') : null;
    if (tipNode && readout && readoutWrap) {
      readout.textContent = readoutWrap.getAttribute('data-agyplus-default') || '';
    }
  });

  const qcalSlot = document.createElement('div');
  qcalSlot.setAttribute('data-agyplus-role', 'tm-quota-calendar');
  qcalSlot.style.cssText = 'flex-shrink:0;';
  qcalSlot.addEventListener('click', (e) => {
    const panBtn = e.target && e.target.closest ? e.target.closest('[data-agyplus-qcal-pan]') : null;
    if (panBtn) {
      e.preventDefault();
      const dir = Number(panBtn.getAttribute('data-agyplus-qcal-pan')) || 0;
      const stepMs =
        tmV2State.quotaZoom === '24h'
          ? 6 * 3600 * 1000
          : tmV2State.quotaZoom === '14d'
          ? 4 * 86400 * 1000
          : 2 * 86400 * 1000;
      tmV2State.quotaOffsetMs = dir === 0 ? 0 : (Number(tmV2State.quotaOffsetMs) || 0) + dir * stepMs;
      ctx.syncTelemetryMonitorModal(false);
      return;
    }
    const zoomBtn = e.target && e.target.closest ? e.target.closest('[data-agyplus-qcal-zoom]') : null;
    if (zoomBtn) {
      e.preventDefault();
      const z = zoomBtn.getAttribute('data-agyplus-qcal-zoom');
      if (['24h', '7d', '14d'].includes(z) && tmV2State.quotaZoom !== z) {
        tmV2State.quotaZoom = z;
        ctx.syncTelemetryMonitorModal(false);
      }
    }
  });

  const turnsSec = document.createElement('div');
  turnsSec.style.cssText = 'flex:1;min-height:150px;display:flex;flex-direction:column;gap:6px;flex-shrink:0;';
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
  turnsList.style.cssText = `min-height:140px;max-height:260px;background:${TM_BG_CARD};`;

  turnsSec.appendChild(turnsHeader);
  turnsSec.appendChild(turnsList);

  paneOverview.appendChild(overviewSec);
  paneOverview.appendChild(subagentsSlot);
  paneOverview.appendChild(anatomySlot);
  paneOverview.appendChild(trendSlot);
  paneOverview.appendChild(sankeySlot);
  paneOverview.appendChild(qcalSlot);
  paneOverview.appendChild(turnsSec);

  // Pane 2: Secure Read-Only Context Inspector (P2-2)
  const paneContext = document.createElement('div');
  paneContext.setAttribute('data-agyplus-role', 'tm-pane-context');
  paneContext.style.cssText =
    'flex:1;min-height:0;display:none;flex-direction:column;gap:10px;padding:12px 16px 16px;overflow:hidden;';

  // Pane 3: Tool & MCP Latency / Failure Analytics (P2-7)
  const paneTools = document.createElement('div');
  paneTools.setAttribute('data-agyplus-role', 'tm-pane-tools');
  paneTools.style.cssText =
    'flex:1;min-height:0;display:none;flex-direction:column;gap:10px;padding:12px 16px 16px;overflow-y:auto;';

  dialog.appendChild(header);
  dialog.appendChild(paneOverview);
  dialog.appendChild(paneContext);
  dialog.appendChild(paneTools);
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

  window.__AGYPLUS_TM_RESIZE_HANDLER__ = () => {
    applyPos();
  };
  window.addEventListener('resize', window.__AGYPLUS_TM_RESIZE_HANDLER__);

  document.body.appendChild(overlay);
  applyPos();
  ctx.syncTelemetryMonitorModal(true);
  if (hasHighlightOpt) {
    highlightTurnRowInModal(overlay, opts);
  }

  // Trigger background data enrichment gracefully
  syncBridgeUsageLedger(ctx.extractConversationTelemetry() || cachedTelemetry, true).catch(() => {});
  fetchAllTrajectoriesSnapshot(false).catch(() => {});
  fetchToolsAndCompactionData(tmV2State.toolsDays, false).catch(() => {});
  if (tmV2State.activeTab === 'context') {
    fetchContextInspectData(false).catch(() => {});
  }
  if (typeof ctx.getCachedQuotaData === 'function' && !ctx.getCachedQuotaData() && typeof ctx.fetchQuotaData === 'function') {
    ctx.fetchQuotaData(false).then(() => ctx.syncTelemetryMonitorModal(false)).catch(() => {});
  }
  if (tmV2State.sankeyVisible) {
    fetchSankeyBreakdownData(tmV2State.sankeyDate, false).catch(() => {});
  }

  ctx.fetchFullConversationTurns(false).then(() => {
    ctx.syncTelemetryMonitorModal(false);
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
  if (window.__AGYPLUS_TPOP_ESC_HANDLER__) {
    window.removeEventListener('keydown', window.__AGYPLUS_TPOP_ESC_HANDLER__, true);
    delete window.__AGYPLUS_TPOP_ESC_HANDLER__;
  }
  document
    .querySelectorAll(`[data-agyplus-ext="${TELEMETRY_POPOVER_ATTR}"]`)
    .forEach((el) => el.remove());
};

ctx.openTelemetryPopover = function openTelemetryPopover(anchorEl) {
  ctx.closeTelemetryPopover();
  const data = ctx.extractConversationTelemetry() || cachedTelemetry;
  if (!data) return;

  const accentTone = tmTone('accent');

  const overlay = document.createElement('div');
  overlay.setAttribute('data-agyplus-ext', TELEMETRY_POPOVER_ATTR);
  overlay.setAttribute('data-popover-popup', 'true');
  overlay.setAttribute('translate', 'no');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:5125;-webkit-app-region:no-drag;';

  const card = document.createElement('div');
  card.setAttribute('role', 'dialog');
  card.setAttribute('data-browser-occluder', 'true');
  card.className = 'bg-background text-foreground rounded-xl border border-border shadow-2xl select-none';
  card.style.cssText = `position:fixed;width:332px;max-width:calc(100vw - 24px);padding:12px 14px;display:flex;flex-direction:column;gap:9px;font-size:12px;z-index:5126;box-shadow:${TM_SHADOW_POP};`;

  const hasModelBar = Boolean(data.modelName || data.responseModel);
  const windowCap = data.maxContextTokens || DEFAULT_CONTEXT_WINDOW_CAP;
  const color = getContextPressureColor(data.contextTokens, windowCap);
  const barPct = Math.min(100, Math.max(2, Math.round((data.contextTokens / windowCap) * 100)));

  const header = document.createElement('div');
  header.style.cssText =
    'display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:6px;border-bottom:1px solid var(--border);';

  const headerTitle = document.createElement('span');
  headerTitle.style.cssText = 'font-weight:600;font-size:12.5px;color:var(--foreground);';
  headerTitle.textContent = tmT('上下文与 Token 遥测', 'Context & Token Telemetry');

  const headerRight = document.createElement('div');
  headerRight.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-shrink:0;';

  const cacheChip = document.createElement('span');
  cacheChip.style.cssText = `font-variant-numeric:tabular-nums;font-size:10.5px;padding:1px 6px;border-radius:9999px;background:${accentTone.bg};color:${accentTone.fg};border:1px solid ${accentTone.bd};font-weight:600;`;
  cacheChip.textContent = `${tmT('缓存命中', 'Cache')} ${data.cacheHitPct}%`;

  const detailBtn = document.createElement('button');
  detailBtn.type = 'button';
  detailBtn.setAttribute('data-agyplus-role', 'telemetry-open-monitor-btn');
  detailBtn.setAttribute('aria-label', tmT('打开实时监测详情面板', 'Open Live Telemetry Monitor'));
  detailBtn.title = tmT('详情面板', 'Open Detail Monitor');
  detailBtn.className =
    'inline-flex items-center justify-center w-6 h-6 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer border border-border outline-none';
  detailBtn.style.cssText = `background:${TM_BG_SUBTLE};`;
  detailBtn.innerHTML = TM_SVG_EXPAND(12);
  detailBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    ctx.closeTelemetryPopover();
    if (typeof ctx.openTelemetryMonitorModal === 'function') {
      ctx.openTelemetryMonitorModal();
    }
  });

  headerRight.appendChild(cacheChip);
  headerRight.appendChild(detailBtn);
  header.appendChild(headerTitle);
  header.appendChild(headerRight);
  card.appendChild(header);

  if (hasModelBar) {
    const modelRow = document.createElement('div');
    modelRow.setAttribute('data-agyplus-role', 'popover-model-row');
    modelRow.style.cssText = `display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 8px;border-radius:7px;background:${TM_BG_SUBTLE};border:1px solid var(--border);font-size:11px;`;
    const uiLabel = tmEsc(data.modelName || data.responseModel || '');
    const distinctServed =
      Boolean(data.responseModel) &&
      String(data.responseModel).toLowerCase() !== String(data.modelName || '').toLowerCase();
    const respChip =
      distinctServed || !data.modelName
        ? `<code data-agyplus-role="popover-response-model" title="${tmEsc(
            tmT(`实际响应模型：${data.responseModel}`, `Served model: ${data.responseModel}`)
          )}" style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10px;padding:1px 5px;border-radius:4px;background:${accentTone.bg};color:${accentTone.fg};border:1px solid ${accentTone.bd};max-width:165px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${tmEsc(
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
  ctxTop.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;';
  const rawPct = Math.min(100, Math.round((data.contextTokens / windowCap) * 1000) / 10);
  const capLabel = formatCompactTokens(windowCap);
  ctxTop.innerHTML = `<div style="display:flex;align-items:center;gap:6px;min-width:0;">${buildContextRingSvg(
    data.contextTokens,
    color,
    18,
    2.4,
    windowCap
  )}<span style="font-variant-numeric:tabular-nums;font-size:15px;font-weight:700;color:${color};">${data.contextTokens.toLocaleString()}</span><span style="font-size:11px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;">/ ${capLabel} (${rawPct}%)</span></div>`;

  const compactBtn = document.createElement('button');
  compactBtn.type = 'button';
  compactBtn.className =
    'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-secondary/80 text-foreground hover:bg-secondary transition-colors cursor-pointer border border-border outline-none shrink-0';
  compactBtn.style.fontSize = '11px';
  compactBtn.innerHTML = `${TM_SVG_COMPRESS(11)}<span>${tmT('填入 /compact', 'Insert /compact')}</span>`;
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
    'width:100%;height:6px;border-radius:9999px;background:color-mix(in srgb, var(--foreground) 12%, transparent);overflow:hidden;';
  barTrack.innerHTML = `<div style="width:${barPct}%;height:100%;border-radius:9999px;background:${color};transition:width 240ms ease;"></div>`;
  ctxBox.appendChild(barTrack);
  card.appendChild(ctxBox);

  // 2x2 Latest Turn Breakdown Grid
  const grid = document.createElement('div');
  grid.style.cssText =
    'display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:6px 0;border-top:1px solid var(--border);border-bottom:1px solid var(--border);';

  const makeCell = (label, value) =>
    `<div style="padding:5px 7px;border-radius:8px;background:${TM_BG_SUBTLE};display:flex;flex-direction:column;gap:2px;"><span style="font-size:10.5px;color:var(--muted-foreground);">${label}</span><span style="font-variant-numeric:tabular-nums;font-size:12px;font-weight:600;color:var(--foreground);">${value}</span></div>`;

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

  // Subagents & Parallel Sessions compact summary inside popover
  const subagentsBox = document.createElement('div');
  subagentsBox.setAttribute('data-agyplus-role', 'popover-subagents-section');
  subagentsBox.style.cssText = 'display:none;flex-direction:column;gap:5px;padding-top:6px;border-top:1px solid var(--border);';
  const renderPopoverSubagents = (snap) => {
    if (!subagentsBox.isConnected) return;
    const subs = Array.isArray(snap?.subagents) ? snap.subagents : [];
    const pars = Array.isArray(snap?.parallel) ? snap.parallel : [];
    const combined = [
      ...subs.map((x) => ({ ...x, _group: 'subagent' })),
      ...pars.map((x) => ({ ...x, _group: 'parallel' }))
    ];
    if (combined.length === 0) {
      subagentsBox.style.display = 'none';
      subagentsBox.textContent = '';
      return;
    }
    subagentsBox.style.display = 'flex';
    subagentsBox.textContent = '';
    const hdr = document.createElement('div');
    hdr.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;color:var(--muted-foreground);';
    const countParts = [];
    if (subs.length > 0) countParts.push(tmT(`${subs.length} 个子代理`, `${subs.length} Subagents`));
    if (pars.length > 0) countParts.push(tmT(`${pars.length} 个并行`, `${pars.length} Parallel`));
    hdr.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;font-weight:600;color:var(--foreground);">${TM_SVG_BRANCH(
      11
    )}<span>${tmT('子代理与并行会话', 'Subagents & Parallel')}</span></span><span style="font-variant-numeric:tabular-nums;">${tmEsc(
      countParts.join(' · ')
    )}</span>`;
    subagentsBox.appendChild(hdr);

    const listWrap = document.createElement('div');
    listWrap.style.cssText = 'display:flex;flex-direction:column;gap:4px;max-height:112px;overflow-y:auto;';
    const successTone = tmTone('success', true);
    for (const item of combined.slice(0, 4)) {
      const row = document.createElement('button');
      row.type = 'button';
      row.style.cssText = `display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 6px;border-radius:6px;border:1px solid var(--border);background:${TM_BG_SUBTLE};cursor:pointer;text-align:left;width:100%;outline:none;`;
      const dotColor = item.running
        ? successTone.fg
        : item.killed
        ? TM_COLOR_DANGER
        : 'var(--muted-foreground)';
      const roleTag = item.subagentRole || item.subagentTypeName || (item._group === 'parallel' ? tmT('并行', 'Parallel') : tmT('子代理', 'Subagent'));
      const cap = item.maxContextTokens || DEFAULT_CONTEXT_WINDOW_CAP;
      const pct = item.contextTokens > 0 ? Math.min(100, Math.round((item.contextTokens / cap) * 100)) : 0;
      const rightStat =
        item.contextTokens > 0
          ? `${formatCompactTokens(item.contextTokens)} (${pct}%)`
          : item.stepCount > 0
          ? `${item.stepCount} ${tmT('步', 'steps')}`
          : item.running
          ? tmT('运行中', 'Running')
          : tmT('空闲', 'Idle');
      row.innerHTML = `<span style="display:inline-flex;align-items:center;gap:5px;min-width:0;flex:1;"><span style="width:6px;height:6px;border-radius:9999px;background:${dotColor};flex-shrink:0;"></span><span style="font-size:10px;padding:0 4px;border-radius:4px;background:var(--background);border:1px solid var(--border);color:var(--muted-foreground);flex-shrink:0;max-width:74px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${tmEsc(
        roleTag
      )}</span><span style="font-size:11px;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${tmEsc(
        item.title
      )}</span></span><span style="font-size:10.5px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;flex-shrink:0;">${tmEsc(
        rightStat
      )}</span>`;
      row.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        ctx.closeTelemetryPopover();
        if (typeof ctx.navigateToMonitorConversation === 'function') {
          ctx.navigateToMonitorConversation(item.cascadeId);
        }
      });
      listWrap.appendChild(row);
    }
    subagentsBox.appendChild(listWrap);
  };
  card.appendChild(subagentsBox);

  // Session Cumulative Footer
  const footer = document.createElement('div');
  footer.style.cssText =
    'display:flex;align-items:center;justify-content:space-between;font-size:11px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;';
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

  window.__AGYPLUS_TPOP_ESC_HANDLER__ = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      ctx.closeTelemetryPopover();
    }
  };
  window.addEventListener('keydown', window.__AGYPLUS_TPOP_ESC_HANDLER__, true);

  document.body.appendChild(overlay);
  renderPopoverSubagents(getLiveSubagentSnapshot(data.conversationId));
  positionPopoverNearAnchor(card, anchorEl, {
    align: 'left',
    margin: 12,
    fallbackW: 332,
    fallbackH: hasModelBar ? 320 : 284
  });
  fetchAllTrajectoriesSnapshot(false)
    .then((snap) => {
      renderPopoverSubagents(snap);
      if (card.isConnected) {
        positionPopoverNearAnchor(card, anchorEl, {
          align: 'left',
          margin: 12,
          fallbackW: 332,
          fallbackH: 320
        });
      }
    })
    .catch(() => {});
};

function isTmCollapsedFloatingCard(cardEl) {
  if (!cardEl) return false;
  if (typeof ctx.isCollapsedFloatingComposerCard === 'function') {
    return ctx.isCollapsedFloatingComposerCard(cardEl);
  }
  return Boolean(
    typeof cardEl.closest === 'function' &&
      cardEl.closest('[data-testid="aux-pane-floating-composer"][data-mode="collapsed"]')
  );
}

function isTmFloatingCard(cardEl) {
  if (!cardEl) return false;
  if (typeof ctx.isFloatingComposerCard === 'function') {
    return ctx.isFloatingComposerCard(cardEl);
  }
  return Boolean(
    typeof cardEl.closest === 'function' &&
      cardEl.closest('[data-testid="aux-pane-floating-composer"]')
  );
}

function resolveTmActiveComposerCard(preferredCard) {
  if (preferredCard && !isTmCollapsedFloatingCard(preferredCard)) return preferredCard;
  if (typeof ctx.getActiveComposerCard === 'function') {
    const active = ctx.getActiveComposerCard(preferredCard);
    if (active) return active;
  }
  const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
  const focused =
    activeEl && typeof activeEl.closest === 'function'
      ? activeEl.closest('.surface-composer-card')
      : null;
  if (focused && !isTmCollapsedFloatingCard(focused) && focused.querySelector('[data-lexical-editor="true"]')) {
    return focused;
  }
  const cards =
    typeof document !== 'undefined' && typeof document.querySelectorAll === 'function'
      ? Array.from(document.querySelectorAll('.surface-composer-card'))
      : [];
  return (
    cards.find((c) => !isTmCollapsedFloatingCard(c) && c.querySelector('[data-lexical-editor="true"]')) ||
    null
  );
}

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
    if (isTmCollapsedFloatingCard(card)) {
      card
        .querySelectorAll(`[data-agyplus-ext="${TELEMETRY_PILL_ATTR}"]`)
        .forEach((el) => el.remove());
      continue;
    }
    const footer = card.querySelector('.agy-composer-footer');
    if (!footer || !footer.firstElementChild) continue;
    // Coexist with 2.32.1 native right-side context-usage-indicator: telemetryPill mounts on leftGroup
    // and stays controlled solely by AGY+ telemetryPillEnabled.
    const leftGroup = footer.firstElementChild;
    const isFloating = isTmFloatingCard(card);
    const footerWidth =
      typeof footer.getBoundingClientRect === 'function'
        ? Math.round(footer.getBoundingClientRect().width || 0)
        : 0;
    const hideForUltraNarrow = footerWidth > 0 && footerWidth < 360;
    const layoutMode =
      footerWidth > 0 && footerWidth < 430
        ? 'ring'
        : isFloating || (footerWidth > 0 && footerWidth < 580)
          ? 'compact'
          : 'full';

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

    const nextDisplay = hideForUltraNarrow ? 'none' : '';
    if (pill.style.display !== nextDisplay) {
      pill.style.display = nextDisplay;
    }
    const nextPillCls =
      layoutMode === 'full'
        ? 'flex items-center h-7 gap-0.5 rounded-full px-1.5 text-xs text-secondary-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer border-none bg-transparent outline-none select-none shrink-0 tabular-nums'
        : 'flex items-center h-7 gap-0.5 rounded-full px-1 text-xs text-secondary-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer border-none bg-transparent outline-none select-none shrink-0 tabular-nums';
    if (pill.className !== nextPillCls) {
      pill.className = nextPillCls;
    }

    const windowCap = data.maxContextTokens || DEFAULT_CONTEXT_WINDOW_CAP;
    const color = getContextPressureColor(data.contextTokens, windowCap);
    const ctxStr = data.contextTokens > 0 ? formatCompactTokens(data.contextTokens) : '0';
    const turnLabel = tmT(`${data.turnCount}轮`, `${data.turnCount}T`);
    const nextSig = `${ctxStr}:${windowCap}:${turnLabel}:${color}:${ctx.state.language}:${ctx.state.colorMode || 'off'}:${layoutMode}`;

    if (pill.getAttribute('data-agyplus-sig') !== nextSig) {
      pill.setAttribute('data-agyplus-sig', nextSig);
      const ringHtml = buildContextRingSvg(data.contextTokens, color, 13, 2.1, windowCap);
      if (layoutMode === 'ring') {
        pill.innerHTML = ringHtml;
      } else if (layoutMode === 'compact') {
        pill.innerHTML = `${ringHtml}<span data-agyplus-part="ctx-val" style="color:${color};margin-left:2px;font-variant-numeric:tabular-nums;">${ctxStr}</span>`;
      } else {
        pill.innerHTML = `${ringHtml}<span data-agyplus-part="ctx-val" style="color:${color};margin-left:2px;font-variant-numeric:tabular-nums;">${ctxStr}</span><span data-agyplus-part="turn-sep" class="opacity-45">·</span><span data-agyplus-part="turn-val" class="opacity-80" style="font-variant-numeric:tabular-nums;">${turnLabel}</span>`;
      }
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
  const runningDotStyle = isColorModeActive()
    ? `width:6px;height:6px;border-radius:9999px;background:${TM_COLOR_SUCCESS};box-shadow:0 0 5px color-mix(in srgb, ${TM_COLOR_SUCCESS} 65%, transparent);flex-shrink:0;`
    : 'width:6px;height:6px;border-radius:9999px;background:var(--foreground);opacity:0.72;flex-shrink:0;';
  const statusDotOrClock = isRunning
    ? `<span style="${runningDotStyle}"></span>`
    : TURN_CLOCK_ICON_SVG;
  const durLabel = formatDurationHuman(Math.max(isRunning ? 0.1 : 0, durSec), false);
  const stepHint =
    isRunning && stepCount > 0
      ? `<span style="opacity:0.64;font-size:11px;font-variant-numeric:tabular-nums;">· ${tmT(`${stepCount}步`, `${stepCount}st`)}</span>`
      : '';
  const durPart = `<span style="display:inline-flex;align-items:center;gap:4px;font-variant-numeric:tabular-nums;">${statusDotOrClock}<span style="opacity:0.72;">${tmT(
    isRunning ? '运行中' : '耗时',
    isRunning ? 'Running' : 'Time'
  )}</span><span style="font-weight:500;color:var(--foreground);opacity:0.9;font-variant-numeric:tabular-nums;">${durLabel}</span>${stepHint}</span>`;

  const pfx = isEst ? '~' : '';
  let tokPart = '';
  if (totalTok > 0) {
    const totalLabel = `${pfx}${formatCompactTokens(totalTok)}`;
    const inLabel = `${pfx}${formatCompactTokens(inTok)}`;
    const outLabel = `${pfx}${formatCompactTokens(outTok)}`;
    tokPart = `${dividerHtml}<span style="display:inline-flex;align-items:center;gap:4px;font-variant-numeric:tabular-nums;">${TURN_TOKEN_ICON_SVG}<span style="opacity:0.72;">${tmT(
      '总消耗',
      'Total'
    )}</span><span style="font-weight:500;color:var(--foreground);opacity:0.9;font-variant-numeric:tabular-nums;">${totalLabel}</span><span style="opacity:0.66;font-size:11px;font-variant-numeric:tabular-nums;">(${tmT(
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
    spdPart = `${dividerHtml}<span style="display:inline-flex;align-items:center;gap:3.5px;font-variant-numeric:tabular-nums;">${TURN_SPEED_ICON_SVG}<span style="font-weight:500;color:var(--foreground);opacity:0.9;font-variant-numeric:tabular-nums;">${tokPerSec}</span><span style="opacity:0.68;font-size:11px;">tok/s</span></span>`;
  } else if (isRunning) {
    spdPart = `${dividerHtml}<span style="display:inline-flex;align-items:center;gap:3.5px;font-variant-numeric:tabular-nums;">${TURN_SPEED_ICON_SVG}<span style="opacity:0.65;font-size:11px;">-- tok/s</span></span>`;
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
      'margin-top:6px;padding-top:2px;padding-bottom:8px;position:relative;z-index:2;pointer-events:none;';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('data-agyplus-role', 'live-turn-btn');
    btn.className =
      'inline-flex flex-wrap items-center gap-2 px-2 py-0.5 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors cursor-pointer select-none tabular-nums';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const tIdx = Number(btn.getAttribute('data-agyplus-turn-index')) || 0;
      ctx.openTelemetryMonitorModal({
        highlightTurnIndex: tIdx > 0 ? tIdx : undefined
      });
    });
    bar.appendChild(btn);
    if (turnsWrap && turnsWrap.parentElement === qr) {
      turnsWrap.insertAdjacentElement('afterend', bar);
    } else {
      qr.appendChild(bar);
    }
  } else if (turnsWrap && turnsWrap.parentElement === qr && turnsWrap.nextElementSibling !== bar) {
    turnsWrap.insertAdjacentElement('afterend', bar);
  }

  const btn = bar.querySelector('[data-agyplus-role="live-turn-btn"]');
  if (!btn) return;

  const liveTone = tmTone('success');
  const btnToneKey = isColorModeActive() ? 'color' : 'mono';
  if (btn.getAttribute('data-agyplus-tone') !== btnToneKey) {
    btn.setAttribute('data-agyplus-tone', btnToneKey);
    btn.style.cssText = `font-size:12px;line-height:18px;font-variant-numeric:tabular-nums;border:1px solid ${liveTone.bd};background:${liveTone.bg};outline:none;pointer-events:auto;`;
  }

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
  const sig = `${turnIdx}:${durSec}:${stepCount}:${totalTok}:${inTok}:${outTok}:${isEst}:${liveSpd}:${ctx.state.language}:${ctx.state.colorMode || 'off'}`;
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
      badge.style.cssText = `font-size:12px;line-height:18px;font-variant-numeric:tabular-nums;border:1px solid var(--border);background:${TM_BG_SUBTLE};outline:none;`;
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
    const sig = `${turnIdx}:${isRunning}:${avgTokPerSec}:${totalLabel}:${durLabel}:${ctx.state.language}:${ctx.state.colorMode || 'off'}`;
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

// === Quick Prompt Snippets Popover (Alt+S / Alt+H) ===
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
    localStorage.setItem(
      CUSTOM_SNIPPETS_STORAGE_KEY,
      JSON.stringify(list.slice(0, MAX_CUSTOM_SNIPPETS))
    );
  } catch {}
}

function buildAutoSnippetTitle(promptText) {
  const flat = String(promptText || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!flat) return tmT('未命名模板', 'Untitled Snippet');
  return flat.length > 22 ? `${flat.slice(0, 22)}…` : flat;
}

function buildSnippetPreviewTooltip(text) {
  const flat = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  return flat.length > 600 ? `${flat.slice(0, 600)}…` : flat;
}

let activeSnippetsPopoverTab = 'snippets';
let activeSnippetsUndoTimer = null;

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
  const card = resolveTmActiveComposerCard(cardEl);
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

function createPopoverSearchBox(roleAttr, placeholderText, initialValue) {
  const wrap = document.createElement('div');
  wrap.style.cssText = `display:flex;align-items:center;gap:6px;height:28px;padding:0 8px;border-radius:7px;border:1px solid var(--border);background:${TM_BG_SUBTLE};flex-shrink:0;`;

  const iconEl = document.createElement('span');
  iconEl.style.cssText = 'display:inline-flex;align-items:center;color:var(--muted-foreground);flex-shrink:0;';
  iconEl.innerHTML = TM_SVG_SEARCH(12);

  const inp = document.createElement('input');
  inp.type = 'text';
  inp.setAttribute('data-agyplus-role', roleAttr);
  inp.value = initialValue || '';
  inp.placeholder = placeholderText;
  inp.spellcheck = false;
  inp.autocomplete = 'off';
  inp.style.cssText =
    'flex:1;min-width:0;height:100%;border:none;background:transparent;color:var(--foreground);font-size:11.5px;outline:none;padding:0;';

  wrap.appendChild(iconEl);
  wrap.appendChild(inp);
  return { wrap, input: inp };
}

function renderSentHistoryTab(searchSlot, listContainer, cardEl, sentHistory, getFilter, setFilter) {
  searchSlot.textContent = '';
  listContainer.textContent = '';

  if (sentHistory.length === 0) {
    const empty = document.createElement('div');
    empty.style.cssText =
      'padding:24px 8px;text-align:center;color:var(--muted-foreground);font-size:12px;';
    empty.textContent = tmT('暂无已发送的历史指令记录', 'No sent prompt history yet');
    listContainer.appendChild(empty);
    return;
  }

  const cmdTone = tmTone('purple', true);
  const ctxTone = tmTone('accent', true);
  const accentTone = tmTone('accent');
  const { wrap: searchWrap, input: searchInp } = createPopoverSearchBox(
    'snippets-history-search',
    tmT('搜索历史指令（↑↓ 选择，Enter 填入）…', 'Search sent prompts (↑↓ select, Enter insert)…'),
    getFilter() || ''
  );
  searchSlot.appendChild(searchWrap);

  const listWrap = document.createElement('div');
  listWrap.style.cssText = 'display:flex;flex-direction:column;gap:3px;';
  listContainer.appendChild(listWrap);

  let visibleItems = [];
  let rowEls = [];
  let selectedIdx = 0;

  const syncSelection = (scrollIntoView = false) => {
    for (let i = 0; i < rowEls.length; i += 1) {
      const el = rowEls[i];
      const active = i === selectedIdx;
      el.setAttribute('data-agyplus-selected', active ? 'true' : 'false');
      el.style.background = active ? 'var(--secondary)' : 'transparent';
    }
    if (scrollIntoView && rowEls[selectedIdx]) {
      try {
        rowEls[selectedIdx].scrollIntoView({ block: 'nearest' });
      } catch {}
    }
  };

  const drawItems = () => {
    listWrap.textContent = '';
    rowEls = [];
    const q = String(getFilter() || '').trim().toLowerCase();
    visibleItems = q
      ? sentHistory.filter(
          (it) =>
            it.text.toLowerCase().includes(q) ||
            it.sourceLabel.toLowerCase().includes(q) ||
            it.chips.some((c) => c.label.toLowerCase().includes(q))
        )
      : sentHistory;

    if (visibleItems.length === 0) {
      selectedIdx = -1;
      const noRes = document.createElement('div');
      noRes.style.cssText =
        'padding:18px 8px;text-align:center;color:var(--muted-foreground);font-size:11.5px;';
      noRes.textContent = tmT('未找到匹配的历史指令', 'No matching sent prompts');
      listWrap.appendChild(noRes);
      return;
    }

    if (selectedIdx < 0 || selectedIdx >= visibleItems.length) {
      selectedIdx = 0;
    }

    visibleItems.forEach((item, idx) => {
      const row = document.createElement('div');
      row.setAttribute('data-agyplus-role', 'history-item-row');
      row.style.cssText =
        'width:100%;display:flex;align-items:flex-start;justify-content:space-between;gap:6px;padding:6px 8px;border-radius:8px;cursor:pointer;transition:background 120ms ease;';
      row.addEventListener('mouseenter', () => {
        selectedIdx = idx;
        syncSelection(false);
      });

      const leftCol = document.createElement('div');
      leftCol.style.cssText = 'min-width:0;flex:1;display:flex;flex-direction:column;gap:3px;';

      const topLine = document.createElement('div');
      topLine.style.cssText =
        'display:flex;align-items:center;gap:4px;min-width:0;overflow:hidden;';

      for (const chip of item.chips.slice(0, 2)) {
        const pill = document.createElement('span');
        const isCmd = chip.kind === 'command';
        const cTone = isCmd ? cmdTone : ctxTone;
        pill.style.cssText = `font-size:10px;font-family:var(--font-mono, ui-monospace, monospace);padding:0 5px;border-radius:4px;flex-shrink:0;background:${cTone.bg};color:${cTone.fg};border:1px solid ${cTone.bd};`;
        pill.textContent = chip.label;
        topLine.appendChild(pill);
      }

      const txtSpan = document.createElement('span');
      txtSpan.style.cssText =
        'font-size:12px;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;';
      const oneLine = (item.text || '').replace(/\s+/g, ' ').trim();
      const previewFull = oneLine || item.chips.map((c) => c.label).join(' ');
      txtSpan.textContent = previewFull;
      topLine.appendChild(txtSpan);

      const subLine = document.createElement('div');
      subLine.style.cssText =
        'display:flex;align-items:center;gap:6px;font-size:10.5px;color:var(--muted-foreground);';
      const srcSpan = document.createElement('span');
      srcSpan.style.cssText = `overflow:hidden;text-overflow:ellipsis;white-space:nowrap;${
        item.isCurrent ? `color:${accentTone.fg};font-weight:500;` : ''
      }`;
      srcSpan.textContent = item.sourceLabel;
      subLine.appendChild(srcSpan);

      leftCol.appendChild(topLine);
      leftCol.appendChild(subLine);
      row.title = buildSnippetPreviewTooltip(previewFull);

      const pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      pinBtn.setAttribute('data-agyplus-role', 'history-save-snippet-btn');
      pinBtn.setAttribute('aria-label', tmT('收藏到快捷模板库', 'Save to custom snippets'));
      pinBtn.title = tmT('收藏到快捷模板库', 'Save to custom snippets');
      pinBtn.style.cssText =
        'width:22px;height:22px;border-radius:6px;border:none;background:transparent;color:var(--muted-foreground);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;opacity:0.75;transition:opacity 120ms ease,background 120ms ease,color 120ms ease;';
      pinBtn.innerHTML = TM_SVG_BOOKMARK(12);
      pinBtn.addEventListener('mouseenter', () => {
        pinBtn.style.opacity = '1';
        pinBtn.style.background = TM_BG_SUBTLE;
      });
      pinBtn.addEventListener('mouseleave', () => {
        pinBtn.style.opacity = '0.75';
        pinBtn.style.background = 'transparent';
      });
      pinBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const promptBody = item.text || item.chips.map((c) => c.label).join(' ');
        if (!promptBody) return;
        const clean = promptBody.trim();
        const title = buildAutoSnippetTitle(clean);
        const list = loadCustomSnippets();
        if (!list.some((x) => x.prompt === clean)) {
          list.unshift({
            id: 'c_' + Date.now(),
            title,
            prompt: clean
          });
          saveCustomSnippets(list);
        }
        pinBtn.innerHTML = TM_SVG_CHECK(12, TM_COLOR_SUCCESS);
        pinBtn.style.color = TM_COLOR_SUCCESS;
        pinBtn.style.opacity = '1';
      });

      row.appendChild(leftCol);
      row.appendChild(pinBtn);
      row.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        ctx.closeSnippetsPopover();
        restoreSentHistoryIntoComposer(cardEl, item);
      });

      rowEls.push(row);
      listWrap.appendChild(row);
    });

    syncSelection(false);
  };

  searchInp.addEventListener('input', () => {
    setFilter(searchInp.value);
    selectedIdx = 0;
    drawItems();
  });

  searchInp.addEventListener('keydown', (e) => {
    if (visibleItems.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedIdx = (selectedIdx + 1) % visibleItems.length;
      syncSelection(true);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedIdx = (selectedIdx - 1 + visibleItems.length) % visibleItems.length;
      syncSelection(true);
    } else if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      const target = visibleItems[selectedIdx] || visibleItems[0];
      if (target) {
        ctx.closeSnippetsPopover();
        restoreSentHistoryIntoComposer(cardEl, target);
      }
    }
  });

  drawItems();
  setTimeout(() => {
    if (searchInp.isConnected) searchInp.focus();
  }, 20);
}

ctx.closeSnippetsPopover = function closeSnippetsPopover() {
  if (window.__AGYPLUS_SNIPPETS_ESC_HANDLER__) {
    window.removeEventListener('keydown', window.__AGYPLUS_SNIPPETS_ESC_HANDLER__, true);
    delete window.__AGYPLUS_SNIPPETS_ESC_HANDLER__;
  }
  if (activeSnippetsUndoTimer) {
    clearTimeout(activeSnippetsUndoTimer);
    activeSnippetsUndoTimer = null;
  }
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
  overlay.setAttribute('data-popover-popup', 'true');
  overlay.setAttribute('translate', 'no');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:5130;-webkit-app-region:no-drag;';

  const card = document.createElement('div');
  card.setAttribute('role', 'dialog');
  card.setAttribute('data-browser-occluder', 'true');
  card.className = 'bg-background text-foreground rounded-xl border border-border shadow-2xl select-none';
  card.style.cssText = `position:fixed;width:356px;max-width:calc(100vw - 24px);max-height:432px;padding:10px;display:flex;flex-direction:column;gap:6px;font-size:12px;z-index:5131;background-color:var(--background);color:var(--foreground);border:1px solid var(--border);border-radius:12px;overflow:hidden;box-shadow:${TM_SHADOW_POP};`;

  let snippetsFilter = '';
  let historyFilter = '';
  let editorState = null; // { mode: 'create' | 'edit', id: string | null, title: string, prompt: string }
  let undoState = null; // { item, index }
  let pendingDeleteId = '';
  let pendingDeleteTimer = null;
  let snippetSelectedIdx = 0;
  let snippetVisibleEntries = [];
  let snippetRowEls = [];

  const sentHistory = extractSentPromptHistory();

  const reposition = () => {
    positionPopoverNearAnchor(card, anchorEl, {
      align: 'right',
      margin: 12,
      fallbackW: 356,
      fallbackH: 380
    });
  };

  const clearPendingDeleteConfirm = () => {
    pendingDeleteId = '';
    if (pendingDeleteTimer) {
      clearTimeout(pendingDeleteTimer);
      pendingDeleteTimer = null;
    }
  };

  // Persistent structural containers inside card so list refreshes preserve scrollTop cleanly
  const headerSlot = document.createElement('div');
  headerSlot.style.cssText = 'flex-shrink:0;';
  const editorSlot = document.createElement('div');
  editorSlot.style.cssText = 'flex-shrink:0;';
  const searchSlot = document.createElement('div');
  searchSlot.style.cssText = 'flex-shrink:0;';
  const bodyScroll = document.createElement('div');
  bodyScroll.setAttribute('data-agyplus-role', 'snippets-scroll-body');
  bodyScroll.style.cssText =
    'flex:1;min-height:0;max-height:300px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;';
  const undoSlot = document.createElement('div');
  undoSlot.style.cssText = 'flex-shrink:0;';

  card.appendChild(headerSlot);
  card.appendChild(editorSlot);
  card.appendChild(searchSlot);
  card.appendChild(bodyScroll);
  card.appendChild(undoSlot);

  const syncSnippetSelection = (scrollIntoView = false) => {
    for (let i = 0; i < snippetRowEls.length; i += 1) {
      const el = snippetRowEls[i];
      const active = i === snippetSelectedIdx;
      el.setAttribute('data-agyplus-selected', active ? 'true' : 'false');
      el.style.background = active ? 'var(--secondary)' : 'transparent';
    }
    if (scrollIntoView && snippetRowEls[snippetSelectedIdx]) {
      try {
        snippetRowEls[snippetSelectedIdx].scrollIntoView({ block: 'nearest' });
      } catch {}
    }
  };

  const renderUndoBar = () => {
    undoSlot.textContent = '';
    if (!undoState || activeSnippetsPopoverTab !== 'snippets') return;

    const bar = document.createElement('div');
    bar.setAttribute('data-agyplus-role', 'snippets-undo-bar');
    bar.style.cssText = `display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 8px;border-radius:8px;border:1px solid var(--border);background:${TM_BG_SUBTLE};font-size:11.5px;color:var(--foreground);`;

    const msg = document.createElement('span');
    msg.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1;';
    msg.textContent = tmT(
      `已删除「${undoState.item.title}」`,
      `Deleted "${undoState.item.title}"`
    );

    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.setAttribute('data-agyplus-role', 'snippets-undo-btn');
    const accentTone = tmTone('accent', true);
    undoBtn.style.cssText = `padding:2px 8px;border-radius:6px;font-size:11px;font-weight:600;background:${accentTone.bg};color:${accentTone.fg};border:1px solid ${accentTone.bd};cursor:pointer;flex-shrink:0;`;
    undoBtn.textContent = tmT('撤销', 'Undo');
    undoBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!undoState) return;
      const toRestore = undoState;
      undoState = null;
      if (activeSnippetsUndoTimer) {
        clearTimeout(activeSnippetsUndoTimer);
        activeSnippetsUndoTimer = null;
      }
      const list = loadCustomSnippets();
      if (!list.some((x) => x.id === toRestore.item.id)) {
        const idx = Math.max(0, Math.min(list.length, toRestore.index));
        list.splice(idx, 0, toRestore.item);
        saveCustomSnippets(list);
      }
      renderUndoBar();
      renderSnippetsItemsInPlace(true);
      reposition();
    });

    bar.appendChild(msg);
    bar.appendChild(undoBtn);
    undoSlot.appendChild(bar);
  };

  const renderEditorForm = () => {
    editorSlot.textContent = '';
    if (!editorState || activeSnippetsPopoverTab !== 'snippets') return;

    const form = document.createElement('div');
    form.setAttribute('data-agyplus-role', 'snippet-editor-form');
    form.style.cssText = `display:flex;flex-direction:column;gap:6px;padding:8px;border-radius:9px;border:1px solid var(--border);background:${TM_BG_CARD};`;

    const formTitle = document.createElement('div');
    formTitle.style.cssText = 'font-size:11px;font-weight:600;color:var(--muted-foreground);';
    formTitle.textContent =
      editorState.mode === 'edit'
        ? tmT('编辑模板', 'Edit Snippet')
        : tmT('新建模板', 'New Snippet');

    const titleInp = document.createElement('input');
    titleInp.type = 'text';
    titleInp.setAttribute('data-agyplus-role', 'snippet-form-title');
    titleInp.value = editorState.title || '';
    titleInp.placeholder = tmT('模板标题（留空将自动截取正文）', 'Snippet title (optional)');
    titleInp.spellcheck = false;
    titleInp.style.cssText =
      'width:100%;height:26px;padding:0 8px;border-radius:6px;border:1px solid var(--border);background:var(--background);color:var(--foreground);font-size:11.5px;outline:none;';

    const promptArea = document.createElement('textarea');
    promptArea.setAttribute('data-agyplus-role', 'snippet-form-prompt');
    promptArea.rows = 3;
    promptArea.value = editorState.prompt || '';
    promptArea.placeholder = tmT(
      '输入提示词正文（支持 $1..$9、$ARGUMENTS、$KEY 占位符）…',
      'Enter prompt content (supports $1..$9, $ARGUMENTS, $KEY placeholders)…'
    );
    promptArea.spellcheck = false;
    promptArea.style.cssText =
      'width:100%;padding:6px 8px;border-radius:6px;border:1px solid var(--border);background:var(--background);color:var(--foreground);font-size:11.5px;line-height:1.45;resize:vertical;min-height:60px;max-height:130px;outline:none;font-family:inherit;';

    const formActions = document.createElement('div');
    formActions.style.cssText = 'display:flex;align-items:center;justify-content:flex-end;gap:6px;';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.setAttribute('data-agyplus-role', 'snippet-form-cancel');
    cancelBtn.className =
      'inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer border border-border outline-none';
    cancelBtn.style.cssText = 'font-size:11px;background:transparent;';
    cancelBtn.textContent = tmT('取消', 'Cancel');

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.setAttribute('data-agyplus-role', 'snippet-form-save');
    saveBtn.style.cssText =
      'display:inline-flex;align-items:center;padding:3px 10px;border-radius:6px;font-size:11px;font-weight:600;background:var(--primary, #2563eb);color:var(--primary-foreground, #ffffff);border:none;cursor:pointer;outline:none;';
    saveBtn.textContent = tmT('保存', 'Save');

    const submitForm = () => {
      const cleanPrompt = String(promptArea.value || '').trim();
      if (!cleanPrompt) {
        promptArea.style.borderColor = TM_COLOR_DANGER;
        promptArea.focus();
        return;
      }
      const cleanTitle = String(titleInp.value || '').trim() || buildAutoSnippetTitle(cleanPrompt);
      const list = loadCustomSnippets();
      if (editorState.mode === 'edit' && editorState.id) {
        const idx = list.findIndex((x) => x.id === editorState.id);
        if (idx >= 0) {
          list[idx] = { ...list[idx], title: cleanTitle, prompt: cleanPrompt };
        } else {
          list.unshift({ id: editorState.id, title: cleanTitle, prompt: cleanPrompt });
        }
      } else {
        list.unshift({
          id: 'c_' + Date.now(),
          title: cleanTitle,
          prompt: cleanPrompt
        });
      }
      saveCustomSnippets(list);
      editorState = null;
      renderEditorForm();
      renderSnippetsItemsInPlace(true);
      reposition();
    };

    cancelBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      editorState = null;
      renderEditorForm();
      reposition();
    });
    saveBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      submitForm();
    });
    titleInp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        submitForm();
      }
    });
    promptArea.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        submitForm();
      }
    });
    promptArea.addEventListener('input', () => {
      promptArea.style.borderColor = 'var(--border)';
    });

    formActions.appendChild(cancelBtn);
    formActions.appendChild(saveBtn);
    form.appendChild(formTitle);
    form.appendChild(titleInp);
    form.appendChild(promptArea);
    form.appendChild(formActions);
    editorSlot.appendChild(form);

    setTimeout(() => {
      if (editorState && editorState.prompt && titleInp.isConnected) {
        titleInp.focus();
        titleInp.select();
      } else if (promptArea.isConnected) {
        promptArea.focus();
      }
    }, 15);
  };

  const renderSnippetsItemsInPlace = (preserveScroll = false) => {
    const prevScroll = preserveScroll ? bodyScroll.scrollTop : 0;
    bodyScroll.textContent = '';
    snippetVisibleEntries = [];
    snippetRowEls = [];

    const q = String(snippetsFilter || '').trim().toLowerCase();
    const customs = loadCustomSnippets();
    const filteredCustoms = q
      ? customs.filter(
          (it) =>
            String(it.title || '').toLowerCase().includes(q) ||
            String(it.prompt || '').toLowerCase().includes(q)
        )
      : customs;
    const filteredBuiltins = q
      ? BUILTIN_SNIPPETS.filter((tpl) => {
          const title = tmT(tpl.zhTitle, tpl.enTitle).toLowerCase();
          const prompt = tmT(tpl.zhPrompt, tpl.enPrompt).toLowerCase();
          return title.includes(q) || prompt.includes(q);
        })
      : BUILTIN_SNIPPETS;

    if (filteredCustoms.length === 0 && filteredBuiltins.length === 0) {
      snippetSelectedIdx = -1;
      const noRes = document.createElement('div');
      noRes.style.cssText =
        'padding:18px 8px;text-align:center;color:var(--muted-foreground);font-size:11.5px;';
      noRes.textContent = tmT('未找到匹配的快捷模板', 'No matching snippets');
      bodyScroll.appendChild(noRes);
      return;
    }

    if (filteredCustoms.length > 0) {
      const customLabel = document.createElement('div');
      customLabel.style.cssText =
        'padding:2px 4px 0;font-size:10.5px;color:var(--muted-foreground);font-weight:600;display:flex;align-items:center;justify-content:space-between;';
      customLabel.innerHTML = `<span>${tmT('我的收藏模板', 'Saved Custom Snippets')}</span><span style="font-variant-numeric:tabular-nums;opacity:0.75;">${customs.length}/${MAX_CUSTOM_SNIPPETS}</span>`;
      bodyScroll.appendChild(customLabel);

      for (const item of filteredCustoms) {
        const entryIndex = snippetVisibleEntries.length;
        snippetVisibleEntries.push({ title: item.title, prompt: item.prompt });

        const row = document.createElement('div');
        row.setAttribute('data-agyplus-role', 'custom-snippet-row');
        row.style.cssText =
          'display:flex;align-items:center;gap:4px;width:100%;border-radius:8px;padding:4px 6px;transition:background 120ms ease;';
        row.addEventListener('mouseenter', () => {
          snippetSelectedIdx = entryIndex;
          syncSnippetSelection(false);
        });

        const pickBtn = document.createElement('button');
        pickBtn.type = 'button';
        pickBtn.className =
          'flex-1 min-w-0 text-left cursor-pointer border-none bg-transparent outline-none p-0';
        pickBtn.style.cssText = 'display:flex;flex-direction:column;gap:1px;min-width:0;';
        const titleSpan = document.createElement('span');
        titleSpan.className = 'truncate w-full';
        titleSpan.style.cssText = 'font-size:12px;font-weight:500;color:var(--foreground);';
        titleSpan.textContent = item.title;
        const subSpan = document.createElement('span');
        subSpan.className = 'truncate w-full';
        subSpan.style.cssText = 'font-size:10.5px;color:var(--muted-foreground);';
        subSpan.textContent = String(item.prompt || '').replace(/\s+/g, ' ').trim();
        pickBtn.appendChild(titleSpan);
        pickBtn.appendChild(subSpan);
        pickBtn.title = buildSnippetPreviewTooltip(item.prompt);
        pickBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          ctx.closeSnippetsPopover();
          applySnippetSelectionToComposer(item.title, item.prompt, cardEl);
        });

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.setAttribute('data-agyplus-role', 'snippet-edit-btn');
        editBtn.setAttribute('aria-label', tmT('编辑此模板', 'Edit snippet'));
        editBtn.title = tmT('编辑此模板', 'Edit snippet');
        editBtn.style.cssText =
          'width:22px;height:22px;border-radius:6px;border:none;background:transparent;color:var(--muted-foreground);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;opacity:0.72;';
        editBtn.innerHTML = TM_SVG_EDIT(12);
        editBtn.addEventListener('mouseenter', () => {
          editBtn.style.opacity = '1';
          editBtn.style.color = 'var(--foreground)';
          editBtn.style.background = TM_BG_SUBTLE;
        });
        editBtn.addEventListener('mouseleave', () => {
          editBtn.style.opacity = '0.72';
          editBtn.style.color = 'var(--muted-foreground)';
          editBtn.style.background = 'transparent';
        });
        editBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          clearPendingDeleteConfirm();
          editorState = {
            mode: 'edit',
            id: item.id,
            title: item.title || '',
            prompt: item.prompt || ''
          };
          renderEditorForm();
          reposition();
        });

        const isConfirming = pendingDeleteId === item.id;
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.setAttribute('data-agyplus-role', 'snippet-delete-btn');
        delBtn.setAttribute('data-agyplus-confirm', isConfirming ? 'true' : 'false');
        delBtn.setAttribute('aria-label', tmT('删除此模板', 'Delete snippet'));
        delBtn.title = isConfirming
          ? tmT('再次点击确认删除', 'Click again to confirm deletion')
          : tmT('删除此模板', 'Delete snippet');

        if (isConfirming) {
          delBtn.style.cssText = `height:22px;padding:0 6px;border-radius:6px;border:1px solid ${TM_BD_DANGER};background:${TM_BG_DANGER};color:${TM_COLOR_DANGER};font-size:10.5px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;white-space:nowrap;`;
          delBtn.textContent = tmT('确认删除?', 'Delete?');
        } else {
          delBtn.style.cssText =
            'width:22px;height:22px;border-radius:6px;border:none;background:transparent;color:var(--muted-foreground);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;opacity:0.72;';
          delBtn.innerHTML = TM_SVG_TRASH(12);
          delBtn.addEventListener('mouseenter', () => {
            delBtn.style.opacity = '1';
            delBtn.style.color = TM_COLOR_DANGER;
            delBtn.style.background = TM_BG_DANGER;
          });
          delBtn.addEventListener('mouseleave', () => {
            delBtn.style.opacity = '0.72';
            delBtn.style.color = 'var(--muted-foreground)';
            delBtn.style.background = 'transparent';
          });
        }

        delBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (pendingDeleteId !== item.id) {
            clearPendingDeleteConfirm();
            pendingDeleteId = item.id;
            pendingDeleteTimer = setTimeout(() => {
              if (pendingDeleteId === item.id) {
                pendingDeleteId = '';
                pendingDeleteTimer = null;
                renderSnippetsItemsInPlace(true);
              }
            }, 3500);
            renderSnippetsItemsInPlace(true);
            return;
          }
          clearPendingDeleteConfirm();
          const curList = loadCustomSnippets();
          const origIdx = curList.findIndex((x) => x.id === item.id);
          const next = curList.filter((x) => x.id !== item.id);
          saveCustomSnippets(next);
          if (editorState && editorState.id === item.id) {
            editorState = null;
            renderEditorForm();
          }
          undoState = { item, index: origIdx >= 0 ? origIdx : 0 };
          if (activeSnippetsUndoTimer) clearTimeout(activeSnippetsUndoTimer);
          activeSnippetsUndoTimer = setTimeout(() => {
            undoState = null;
            activeSnippetsUndoTimer = null;
            renderUndoBar();
            reposition();
          }, 3500);
          renderUndoBar();
          renderSnippetsItemsInPlace(true);
          reposition();
        });

        row.appendChild(pickBtn);
        row.appendChild(editBtn);
        row.appendChild(delBtn);
        snippetRowEls.push(row);
        bodyScroll.appendChild(row);
      }
    }

    if (filteredBuiltins.length > 0) {
      const builtinLabel = document.createElement('div');
      builtinLabel.style.cssText =
        'padding:2px 4px 0;font-size:10.5px;color:var(--muted-foreground);font-weight:600;';
      builtinLabel.textContent = tmT('内置高频工程模板', 'Built-in Engineering Templates');
      bodyScroll.appendChild(builtinLabel);

      for (const tpl of filteredBuiltins) {
        const promptText = tmT(tpl.zhPrompt, tpl.enPrompt);
        const entryIndex = snippetVisibleEntries.length;
        snippetVisibleEntries.push({ title: tmT(tpl.zhTitle, tpl.enTitle), prompt: promptText });

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('data-agyplus-role', 'builtin-snippet-row');
        btn.className =
          'w-full flex flex-col gap-0.5 px-2 py-1.5 rounded-lg text-left transition-colors cursor-pointer border-none bg-transparent outline-none';
        btn.innerHTML = `<span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:500;color:var(--foreground);">${getBuiltinSnippetIconSvg(
          tpl.icon
        )}<span>${tmEsc(
          tmT(tpl.zhTitle, tpl.enTitle)
        )}</span></span><span class="truncate w-full" style="font-size:11px;color:var(--muted-foreground);"></span>`;
        if (btn.lastElementChild) btn.lastElementChild.textContent = promptText;
        btn.title = buildSnippetPreviewTooltip(promptText);
        btn.addEventListener('mouseenter', () => {
          snippetSelectedIdx = entryIndex;
          syncSnippetSelection(false);
        });
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          ctx.closeSnippetsPopover();
          applySnippetSelectionToComposer(tmT(tpl.zhTitle, tpl.enTitle), promptText, cardEl);
        });
        snippetRowEls.push(btn);
        bodyScroll.appendChild(btn);
      }
    }

    if (snippetSelectedIdx < 0 || snippetSelectedIdx >= snippetVisibleEntries.length) {
      snippetSelectedIdx = 0;
    }
    syncSnippetSelection(false);
    if (preserveScroll && prevScroll > 0) {
      bodyScroll.scrollTop = prevScroll;
    }
  };

  const renderPopoverView = () => {
    headerSlot.textContent = '';
    editorSlot.textContent = '';
    searchSlot.textContent = '';
    bodyScroll.textContent = '';
    undoSlot.textContent = '';

    const header = document.createElement('div');
    header.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:6px;padding:0 2px 6px;border-bottom:1px solid var(--border);';

    const tabGroup = document.createElement('div');
    tabGroup.style.cssText = `display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:8px;background:${TM_BG_SUBTLE};border:1px solid var(--border);`;

    const makeTabBtn = (tabId, iconSvg, labelText, roleAttr) => {
      const active = activeSnippetsPopoverTab === tabId;
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-agyplus-role', roleAttr);
      b.style.cssText = `display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 8px;border-radius:6px;border:none;font-size:11.5px;font-weight:${
        active ? '600' : '400'
      };cursor:pointer;background:${active ? 'var(--background)' : 'transparent'};color:${
        active ? 'var(--foreground)' : 'var(--muted-foreground)'
      };box-shadow:${active ? '0 1px 2px rgba(0,0,0,0.16)' : 'none'};outline:none;`;
      b.innerHTML = `${iconSvg}<span>${tmEsc(labelText)}</span>`;
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (activeSnippetsPopoverTab !== tabId) {
          activeSnippetsPopoverTab = tabId;
          clearPendingDeleteConfirm();
          renderPopoverView();
        }
      });
      return b;
    };

    tabGroup.appendChild(
      makeTabBtn('snippets', TM_SVG_BOLT(12), tmT('快捷模板', 'Snippets'), 'snippets-tab-tpl')
    );
    tabGroup.appendChild(
      makeTabBtn(
        'history',
        TM_SVG_CLOCK(12),
        tmT(`历史指令 (${sentHistory.length})`, `History (${sentHistory.length})`),
        'snippets-tab-hist'
      )
    );
    header.appendChild(tabGroup);

    if (activeSnippetsPopoverTab === 'snippets') {
      const currentDraft =
        typeof ctx.extractActiveComposerText === 'function'
          ? String(ctx.extractActiveComposerText(cardEl) || '').trim()
          : '';
      const hasDraft = currentDraft.length > 0;

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.setAttribute('data-agyplus-role', 'snippets-add-btn');
      addBtn.className =
        'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-secondary/80 text-foreground hover:bg-secondary transition-colors cursor-pointer border border-border outline-none shrink-0';
      addBtn.style.fontSize = '11px';
      addBtn.innerHTML = `${TM_SVG_PLUS(11)}<span>${tmEsc(
        hasDraft ? tmT('保存当前输入', 'Save Draft') : tmT('新建模板', 'New Snippet')
      )}</span>`;
      addBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        clearPendingDeleteConfirm();
        const latestDraft =
          typeof ctx.extractActiveComposerText === 'function'
            ? String(ctx.extractActiveComposerText(cardEl) || '').trim()
            : '';
        if (editorState && editorState.mode === 'create' && !latestDraft) {
          editorState = null;
        } else {
          editorState = {
            mode: 'create',
            id: null,
            title: latestDraft ? buildAutoSnippetTitle(latestDraft) : '',
            prompt: latestDraft
          };
        }
        renderEditorForm();
        reposition();
      });
      header.appendChild(addBtn);
    }
    headerSlot.appendChild(header);

    if (activeSnippetsPopoverTab === 'history') {
      renderSentHistoryTab(searchSlot, bodyScroll, cardEl, sentHistory, () => historyFilter, (v) => {
        historyFilter = v;
      });
      reposition();
      return;
    }

    const { wrap: searchWrap, input: searchInp } = createPopoverSearchBox(
      'snippets-search-input',
      tmT('搜索模板（↑↓ 选择，Enter 填入）…', 'Search snippets (↑↓ select, Enter insert)…'),
      snippetsFilter
    );
    searchInp.addEventListener('input', () => {
      snippetsFilter = searchInp.value;
      snippetSelectedIdx = 0;
      renderSnippetsItemsInPlace(false);
    });
    searchInp.addEventListener('keydown', (e) => {
      if (snippetVisibleEntries.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        snippetSelectedIdx = (snippetSelectedIdx + 1) % snippetVisibleEntries.length;
        syncSnippetSelection(true);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        snippetSelectedIdx =
          (snippetSelectedIdx - 1 + snippetVisibleEntries.length) % snippetVisibleEntries.length;
        syncSnippetSelection(true);
      } else if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        const target = snippetVisibleEntries[snippetSelectedIdx] || snippetVisibleEntries[0];
        if (target) {
          ctx.closeSnippetsPopover();
          applySnippetSelectionToComposer(target.title || '', target.prompt, cardEl);
        }
      }
    });
    searchSlot.appendChild(searchWrap);

    renderEditorForm();
    renderSnippetsItemsInPlace(false);
    renderUndoBar();
    reposition();

    if (!editorState) {
      setTimeout(() => {
        if (searchInp.isConnected) searchInp.focus();
      }, 20);
    }
  };

  overlay.appendChild(card);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) ctx.closeSnippetsPopover();
  });

  window.__AGYPLUS_SNIPPETS_ESC_HANDLER__ = (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    if (editorState) {
      editorState = null;
      renderEditorForm();
      reposition();
      return;
    }
    ctx.closeSnippetsPopover();
  };
  window.addEventListener('keydown', window.__AGYPLUS_SNIPPETS_ESC_HANDLER__, true);

  document.body.appendChild(overlay);
  renderPopoverView();
};

function ensureComposerRightSlot(card) {
  if (!card || isTmCollapsedFloatingCard(card)) return null;
  const footer = card.querySelector('.agy-composer-footer');
  const rightGroup = footer ? footer.lastElementChild : null;
  if (!rightGroup) return null;

  const footerWidth =
    typeof footer.getBoundingClientRect === 'function'
      ? Math.round(footer.getBoundingClientRect().width || 0)
      : 0;
  const isCompact = isTmFloatingCard(card) || (footerWidth > 0 && footerWidth < 580);
  const nextCls = isCompact
    ? 'inline-flex items-center gap-0.5 shrink-0'
    : 'inline-flex items-center gap-1 shrink-0';

  let slot = rightGroup.querySelector(`[data-agyplus-ext="${COMPOSER_RIGHT_SLOT_ATTR}"]`);
  if (!slot) {
    slot = document.createElement('div');
    slot.setAttribute('data-agyplus-ext', COMPOSER_RIGHT_SLOT_ATTR);
    slot.setAttribute('translate', 'no');
    slot.className = nextCls;
    const sendCluster = rightGroup.lastElementChild;
    if (sendCluster) {
      rightGroup.insertBefore(slot, sendCluster);
    } else {
      rightGroup.appendChild(slot);
    }
  } else if (slot.className !== nextCls) {
    slot.className = nextCls;
  }
  return slot;
}

ctx.syncPromptSnippetsButtons = function syncPromptSnippetsButtons() {
  if (ctx.state.nativePreviewMode || ctx.state.promptSnippetsEnabled === false) {
    document
      .querySelectorAll(`[data-agyplus-ext="${SNIPPETS_BTN_ATTR}"]`)
      .forEach((el) => el.remove());
    ctx.closeSnippetsPopover();
    return;
  }

  const colorKey = isColorModeActive() ? 'color' : 'mono';
  const cards = document.querySelectorAll('.surface-composer-card');
  for (const card of cards) {
    if (isTmCollapsedFloatingCard(card)) {
      card
        .querySelectorAll(`[data-agyplus-ext="${SNIPPETS_BTN_ATTR}"]`)
        .forEach((el) => el.remove());
      continue;
    }
    const slot = ensureComposerRightSlot(card);
    if (!slot) continue;

    let btn = card.querySelector(`[data-agyplus-ext="${SNIPPETS_BTN_ATTR}"]`);
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-agyplus-ext', SNIPPETS_BTN_ATTR);
      btn.setAttribute('translate', 'no');
      btn.className =
        'flex items-center justify-center rounded-full w-7 h-7 p-1.5 text-secondary-foreground hover:text-foreground hover:bg-secondary transition-all cursor-pointer border-none bg-transparent outline-none select-none';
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
    }

    // Always mount inside composer-right-slot (never nested inside prompt-optimizer-bar)
    if (btn.parentElement !== slot) {
      const optBar = slot.querySelector('[data-agyplus-ext="prompt-optimizer-bar"]');
      if (optBar) {
        slot.insertBefore(btn, optBar);
      } else {
        slot.insertBefore(btn, slot.firstChild);
      }
    }

    if (btn.getAttribute('data-agyplus-color-mode') !== colorKey) {
      btn.setAttribute('data-agyplus-color-mode', colorKey);
      btn.innerHTML = getSnippetsBoltSvg();
    }

    const isMac = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/i.test(navigator.platform || '');
    const hk = isMac ? '⌥S' : 'Alt+S';
    const nextTitle = tmT(`快捷指令模板库 (${hk})`, `Quick Prompt Snippets (${hk})`);
    if (btn.title !== nextTitle) {
      btn.title = nextTitle;
    }
  }
};

// === P1-6: Parameterized Prompt Template Expansion (/tpl:<name> <args...>) ===
const PARAM_TEMPLATE_BAR_ATTR = 'param-template-bar';

function tokenizeTemplateArgs(argStr) {
  const raw = String(argStr || '').trim();
  const tokens = [];
  let i = 0;
  while (i < raw.length) {
    while (i < raw.length && /\s/.test(raw[i])) i += 1;
    if (i >= raw.length) break;
    let tok = '';
    let inQuote = '';
    while (i < raw.length) {
      const ch = raw[i];
      if (inQuote) {
        if (ch === '\\' && i + 1 < raw.length) {
          tok += raw[i + 1];
          i += 2;
          continue;
        }
        if (ch === inQuote) {
          inQuote = '';
          i += 1;
          continue;
        }
        tok += ch;
        i += 1;
      } else {
        if (/\s/.test(ch)) break;
        if (ch === '"' || ch === "'") {
          inQuote = ch;
          i += 1;
          continue;
        }
        if (ch === '\\' && i + 1 < raw.length) {
          tok += raw[i + 1];
          i += 2;
          continue;
        }
        tok += ch;
        i += 1;
      }
    }
    tokens.push(tok);
  }

  const positional = [];
  const named = {};
  for (const token of tokens) {
    const namedMatch = token.match(/^\$?([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (namedMatch) {
      const key = namedMatch[1];
      const val = namedMatch[2];
      named[key] = val;
      named[key.toUpperCase()] = val;
    } else {
      positional.push(token);
    }
  }

  return { rawArgs: raw, tokens, positional, named };
}

function extractTemplatePlaceholders(templateText) {
  const src = String(templateText || '');
  const positional = [];
  const positionalSet = new Set();
  const named = [];
  const namedSet = new Set();
  const namedDefaults = {};
  let hasArguments = false;

  const re = /\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}|\$(ARGUMENTS|[1-9]|[A-Za-z_][A-Za-z0-9_]*)/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    if (m[1]) {
      const key = m[1];
      if (key === 'ARGUMENTS') {
        hasArguments = true;
      } else {
        if (!namedSet.has(key)) {
          namedSet.add(key);
          named.push(key);
        }
        if (m[2] !== undefined) namedDefaults[key] = m[2];
      }
    } else if (m[3]) {
      const tok = m[3];
      if (tok === 'ARGUMENTS') {
        hasArguments = true;
      } else if (/^[1-9]$/.test(tok)) {
        const idx = Number(tok);
        if (!positionalSet.has(idx)) {
          positionalSet.add(idx);
          positional.push(idx);
        }
      } else if (!namedSet.has(tok)) {
        namedSet.add(tok);
        named.push(tok);
      }
    }
  }
  positional.sort((a, b) => a - b);
  return { positional, named, namedDefaults, hasArguments };
}

function expandParameterizedTemplate(templateText, argStr = '', extraValues = {}) {
  const src = String(templateText || '');
  const parsedArgs = tokenizeTemplateArgs(argStr);
  const ph = extractTemplatePlaceholders(src);

  const namedValues = { ...parsedArgs.named };
  const positionalValues = [...parsedArgs.positional];
  if (extraValues && typeof extraValues === 'object') {
    for (const [k, v] of Object.entries(extraValues)) {
      if (v == null) continue;
      const valStr = String(v);
      if (/^[1-9]$/.test(k)) {
        positionalValues[Number(k) - 1] = valStr;
      } else if (k === 'ARGUMENTS') {
        parsedArgs.rawArgs = valStr;
      } else {
        namedValues[k] = valStr;
      }
    }
  }

  const missingNamed = [];
  for (const key of ph.named) {
    const resolved =
      namedValues[key] !== undefined
        ? namedValues[key]
        : namedValues[key.toUpperCase()] !== undefined
        ? namedValues[key.toUpperCase()]
        : ph.namedDefaults[key];
    if (resolved === undefined || String(resolved).trim() === '') {
      missingNamed.push(key);
    }
  }

  const missingPositional = [];
  for (const idx of ph.positional) {
    if (positionalValues[idx - 1] === undefined || String(positionalValues[idx - 1]).trim() === '') {
      missingPositional.push(idx);
    }
  }

  const re = /\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}|\$(ARGUMENTS|[1-9]|[A-Za-z_][A-Za-z0-9_]*)/g;
  const expandedText = src.replace(re, (full, bracedKey, defVal, bareTok) => {
    const key = bracedKey || bareTok;
    if (key === 'ARGUMENTS') {
      return parsedArgs.rawArgs || '';
    }
    if (/^[1-9]$/.test(key)) {
      const v = positionalValues[Number(key) - 1];
      return v !== undefined ? String(v) : '';
    }
    if (namedValues[key] !== undefined) return String(namedValues[key]);
    if (namedValues[key.toUpperCase()] !== undefined) return String(namedValues[key.toUpperCase()]);
    if (defVal !== undefined) return String(defVal);
    return full;
  });

  return {
    ok: missingNamed.length === 0,
    expandedText,
    missingNamed,
    missingPositional,
    placeholders: ph,
    parsedArgs
  };
}

function findTemplateByName(rawName) {
  const needle = String(rawName || '')
    .trim()
    .replace(/^["']|["']$/g, '');
  if (!needle) return null;
  const norm = (s) =>
    String(s || '')
      .trim()
      .toLowerCase()
      .replace(/[\s_-]+/g, '');
  const needleLow = needle.toLowerCase();
  const needleNorm = norm(needle);

  const customs = loadCustomSnippets();
  for (const it of customs) {
    const tLow = String(it.title || '').trim().toLowerCase();
    const idLow = String(it.id || '').trim().toLowerCase();
    if (tLow === needleLow || idLow === needleLow || norm(it.title) === needleNorm) {
      return { id: it.id, title: it.title, prompt: it.prompt, source: 'custom' };
    }
  }
  for (const tpl of BUILTIN_SNIPPETS) {
    const cands = [tpl.id, tpl.zhTitle, tpl.enTitle];
    if (
      cands.some((c) => {
        const s = String(c || '').trim().toLowerCase();
        return s === needleLow || norm(s) === needleNorm;
      })
    ) {
      return {
        id: tpl.id,
        title: tmT(tpl.zhTitle, tpl.enTitle),
        prompt: tmT(tpl.zhPrompt, tpl.enPrompt),
        source: 'builtin'
      };
    }
  }
  return null;
}

function parseTemplateInvocationText(rawText) {
  const text = String(rawText || '').trim();
  if (!/^\/tpl:/i.test(text)) return null;
  const quoted = text.match(/^\/tpl:"([^"]+)"(?:\s+([\s\S]*))?$/i);
  if (quoted) {
    return { name: quoted[1], argStr: String(quoted[2] || '') };
  }
  const simple = text.match(/^\/tpl:([^\s]+)(?:\s+([\s\S]*))?$/i);
  if (simple) {
    return { name: simple[1], argStr: String(simple[2] || '') };
  }
  return null;
}

ctx.tokenizeTemplateArgs = tokenizeTemplateArgs;
ctx.extractTemplatePlaceholders = extractTemplatePlaceholders;
ctx.expandParameterizedTemplate = expandParameterizedTemplate;
ctx.findTemplateByName = findTemplateByName;
ctx.parseTemplateInvocationText = parseTemplateInvocationText;

ctx.closeParamTemplateBar = function closeParamTemplateBar() {
  document
    .querySelectorAll(`[data-agyplus-ext="${PARAM_TEMPLATE_BAR_ATTR}"]`)
    .forEach((el) => el.remove());
};

function triggerComposerSendButton(cardEl) {
  const card = resolveTmActiveComposerCard(cardEl);
  if (!card) return false;
  const sendBtn = card.querySelector(
    '[data-testid="input-send-button"], button[aria-label="Send"], button[aria-label="发送"]'
  );
  if (sendBtn && !sendBtn.disabled) {
    sendBtn.setAttribute('data-agyplus-tpl-bypass', 'true');
    sendBtn.click();
    setTimeout(() => {
      if (sendBtn.isConnected) sendBtn.removeAttribute('data-agyplus-tpl-bypass');
    }, 80);
    return true;
  }
  return false;
}

function openParamTemplateFillBar(cardEl, opts = {}) {
  ctx.closeParamTemplateBar();
  const card = resolveTmActiveComposerCard(cardEl);
  if (!card || !card.parentElement) return;

  const {
    title = '',
    prompt = '',
    argStr = '',
    missingNamed = [],
    missingPositional = [],
    notFoundName = '',
    rawDraft = ''
  } = opts;

  const bar = document.createElement('div');
  bar.setAttribute('data-agyplus-ext', PARAM_TEMPLATE_BAR_ATTR);
  bar.setAttribute('translate', 'no');
  bar.style.cssText = `margin:0 0 6px;padding:8px 10px;border-radius:10px;border:1px solid ${TM_BD_ACCENT};background:var(--background);color:var(--foreground);box-shadow:${TM_SHADOW_POP};display:flex;flex-direction:column;gap:7px;font-size:12px;`;

  const hdr = document.createElement('div');
  hdr.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;';

  const hdrLeft = document.createElement('div');
  hdrLeft.style.cssText = 'display:inline-flex;align-items:center;gap:6px;min-width:0;font-weight:600;font-size:12px;';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', tmT('关闭', 'Close'));
  closeBtn.style.cssText =
    'width:22px;height:22px;border-radius:6px;border:none;background:transparent;color:var(--muted-foreground);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;outline:none;';
  closeBtn.innerHTML = TM_SVG_CLOSE(13);
  closeBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    ctx.closeParamTemplateBar();
  });

  if (notFoundName) {
    hdrLeft.innerHTML = `${TM_SVG_ALERT(13, TM_COLOR_WARNING)}<span>${tmEsc(
      tmT(`未找到模板「${notFoundName}」`, `Template "${notFoundName}" not found`)
    )}</span>`;
    hdr.appendChild(hdrLeft);
    hdr.appendChild(closeBtn);
    bar.appendChild(hdr);

    const actRow = document.createElement('div');
    actRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;';
    const hint = document.createElement('span');
    hint.style.cssText = 'font-size:11px;color:var(--muted-foreground);';
    hint.textContent = tmT(
      '可打开模板库查看可用名称，或按原样发送当前内容',
      'Open snippets library to check names, or send text as-is'
    );
    const sendRawBtn = document.createElement('button');
    sendRawBtn.type = 'button';
    sendRawBtn.style.cssText =
      'padding:3px 9px;border-radius:6px;font-size:11px;font-weight:600;border:1px solid var(--border);background:var(--secondary);color:var(--foreground);cursor:pointer;outline:none;';
    sendRawBtn.textContent = tmT('仍按原样发送', 'Send As-Is');
    sendRawBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      ctx.closeParamTemplateBar();
      card.setAttribute('data-agyplus-tpl-skip-once', rawDraft);
      triggerComposerSendButton(card);
    });
    actRow.appendChild(hint);
    actRow.appendChild(sendRawBtn);
    bar.appendChild(actRow);
    card.parentElement.insertBefore(bar, card);
    return;
  }

  const parsed = tokenizeTemplateArgs(argStr);
  const ph = extractTemplatePlaceholders(prompt);
  const fieldsToFill = [];
  for (const key of ph.named) {
    const existingVal =
      parsed.named[key] ?? parsed.named[key.toUpperCase()] ?? ph.namedDefaults[key] ?? '';
    fieldsToFill.push({
      key,
      label: `$${key}`,
      required: missingNamed.includes(key) || ph.namedDefaults[key] === undefined,
      value: existingVal
    });
  }
  for (const idx of ph.positional) {
    fieldsToFill.push({
      key: String(idx),
      label: `$${idx}`,
      required: false,
      value: parsed.positional[idx - 1] ?? ''
    });
  }
  if (ph.hasArguments && fieldsToFill.length === 0) {
    fieldsToFill.push({
      key: 'ARGUMENTS',
      label: '$ARGUMENTS',
      required: false,
      value: parsed.rawArgs || ''
    });
  }

  hdrLeft.innerHTML = `${TM_SVG_BOLT(13, TM_COLOR_ACCENT)}<span>${tmEsc(
    tmT(
      `补填模板参数${title ? ` · ${title}` : ''}`,
      `Fill Template Parameters${title ? ` · ${title}` : ''}`
    )
  )}</span>`;
  hdr.appendChild(hdrLeft);
  hdr.appendChild(closeBtn);
  bar.appendChild(hdr);

  const grid = document.createElement('div');
  grid.style.cssText =
    'display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:6px;';
  const inputsMap = new Map();

  for (const field of fieldsToFill) {
    const cell = document.createElement('label');
    cell.style.cssText = 'display:flex;flex-direction:column;gap:3px;min-width:0;';
    const lbl = document.createElement('span');
    lbl.style.cssText =
      'font-size:11px;font-weight:500;color:var(--muted-foreground);display:inline-flex;align-items:center;gap:4px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;';
    lbl.textContent = field.label + (field.required ? ' *' : '');
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.value = field.value;
    inp.spellcheck = false;
    inp.setAttribute('data-agyplus-tpl-field', field.key);
    inp.placeholder = field.required
      ? tmT('必填参数值…', 'Required value…')
      : tmT('可选参数值…', 'Optional value…');
    inp.style.cssText = `height:26px;padding:0 8px;border-radius:6px;border:1px solid ${
      field.required && !field.value ? TM_BD_WARNING : 'var(--border)'
    };background:var(--secondary);color:var(--foreground);font-size:11.5px;outline:none;width:100%;`;
    inp.addEventListener('input', () => {
      inp.style.borderColor = 'var(--border)';
    });
    cell.appendChild(lbl);
    cell.appendChild(inp);
    grid.appendChild(cell);
    inputsMap.set(field.key, { field, inp });
  }
  bar.appendChild(grid);

  const footer = document.createElement('div');
  footer.style.cssText = 'display:flex;align-items:center;justify-content:flex-end;gap:6px;';

  const collectAndExpand = () => {
    const extra = {};
    let firstMissing = null;
    for (const [k, { field, inp }] of inputsMap.entries()) {
      const v = String(inp.value || '').trim();
      if (field.required && !v) {
        inp.style.borderColor = TM_COLOR_DANGER;
        if (!firstMissing) firstMissing = inp;
      }
      extra[k] = v;
    }
    if (firstMissing) {
      firstMissing.focus();
      return null;
    }
    const res = expandParameterizedTemplate(prompt, argStr, extra);
    if (!res.ok) return null;
    return res.expandedText;
  };

  const applyExpanded = (andSend) => {
    const expanded = collectAndExpand();
    if (expanded == null) return;
    ctx.closeParamTemplateBar();
    if (typeof ctx.insertPromptIntoActiveComposer === 'function') {
      ctx.insertPromptIntoActiveComposer(expanded, { cardEl: card });
    }
    if (andSend) {
      requestAnimationFrame(() => triggerComposerSendButton(card));
    }
  };

  const fillBtn = document.createElement('button');
  fillBtn.type = 'button';
  fillBtn.setAttribute('data-agyplus-role', 'param-tpl-fill-btn');
  fillBtn.style.cssText =
    'padding:3px 10px;border-radius:6px;font-size:11px;font-weight:600;border:1px solid var(--border);background:var(--secondary);color:var(--foreground);cursor:pointer;outline:none;';
  fillBtn.textContent = tmT('展开填入', 'Expand & Fill');
  fillBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    applyExpanded(false);
  });

  const sendBtn = document.createElement('button');
  sendBtn.type = 'button';
  sendBtn.setAttribute('data-agyplus-role', 'param-tpl-send-btn');
  sendBtn.style.cssText =
    'padding:3px 10px;border-radius:6px;font-size:11px;font-weight:600;border:none;background:var(--primary, #2563eb);color:var(--primary-foreground, #ffffff);cursor:pointer;outline:none;';
  sendBtn.textContent = tmT('展开并发送', 'Expand & Send');
  sendBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    applyExpanded(true);
  });

  bar.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      ctx.closeParamTemplateBar();
    } else if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      e.stopPropagation();
      applyExpanded(Boolean(e.ctrlKey || e.metaKey));
    }
  });

  footer.appendChild(fillBtn);
  footer.appendChild(sendBtn);
  bar.appendChild(footer);

  card.parentElement.insertBefore(bar, card);
  const firstEmpty = Array.from(inputsMap.values()).find((x) => !x.inp.value)?.inp;
  const firstAny = Array.from(inputsMap.values())[0]?.inp;
  setTimeout(() => {
    const targetInp = firstEmpty || firstAny;
    if (targetInp && targetInp.isConnected) targetInp.focus();
  }, 16);
}

function applySnippetSelectionToComposer(title, promptText, cardEl) {
  const ph = extractTemplatePlaceholders(promptText);
  if (ph.named.length > 0 || ph.positional.length > 0) {
    openParamTemplateFillBar(cardEl, {
      title,
      prompt: promptText,
      argStr: '',
      missingNamed: ph.named.filter((k) => ph.namedDefaults[k] === undefined),
      missingPositional: ph.positional
    });
    return;
  }
  if (typeof ctx.insertPromptIntoActiveComposer === 'function') {
    ctx.insertPromptIntoActiveComposer(promptText, { cardEl });
  }
}

function tryInterceptParamTemplateSend(cardEl, event) {
  if (ctx.state.nativePreviewMode || ctx.state.promptSnippetsEnabled === false) return false;
  const card = resolveTmActiveComposerCard(cardEl);
  if (!card) return false;
  const draft =
    typeof ctx.extractActiveComposerText === 'function'
      ? String(ctx.extractActiveComposerText(card) || '').trim()
      : '';
  if (!draft || !/^\/tpl:/i.test(draft)) return false;

  const skipOnce = card.getAttribute('data-agyplus-tpl-skip-once');
  if (skipOnce && skipOnce === draft) {
    card.removeAttribute('data-agyplus-tpl-skip-once');
    return false;
  }

  const inv = parseTemplateInvocationText(draft);
  if (!inv) return false;

  if (event) {
    event.preventDefault();
    if (typeof event.stopImmediatePropagation === 'function') {
      event.stopImmediatePropagation();
    } else if (typeof event.stopPropagation === 'function') {
      event.stopPropagation();
    }
  }

  const tpl = findTemplateByName(inv.name);
  if (!tpl) {
    openParamTemplateFillBar(card, { notFoundName: inv.name, rawDraft: draft });
    return true;
  }

  const res = expandParameterizedTemplate(tpl.prompt, inv.argStr);
  if (!res.ok) {
    openParamTemplateFillBar(card, {
      title: tpl.title,
      prompt: tpl.prompt,
      argStr: inv.argStr,
      missingNamed: res.missingNamed,
      missingPositional: res.missingPositional
    });
    return true;
  }

  if (typeof ctx.insertPromptIntoActiveComposer === 'function') {
    ctx.insertPromptIntoActiveComposer(res.expandedText, { cardEl: card });
    requestAnimationFrame(() => triggerComposerSendButton(card));
  }
  return true;
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const onParamTplKeyDown = (e) => {
    if (ctx.state.nativePreviewMode || ctx.state.promptSnippetsEnabled === false) return;
    if (e.key !== 'Enter' || e.isComposing || e.shiftKey || e.altKey) return;
    const target = e.target;
    if (!target || typeof target.closest !== 'function') return;
    const ed = target.closest('[data-lexical-editor="true"]');
    if (!ed) return;
    const card = ed.closest('.surface-composer-card');
    if (!card || isTmCollapsedFloatingCard(card)) return;
    const isCtrlMode = ctx.state.sendKeyMode === 'ctrl-enter';
    const isSendGesture = isCtrlMode ? Boolean(e.ctrlKey || e.metaKey) : !e.ctrlKey && !e.metaKey;
    if (!isSendGesture) return;
    tryInterceptParamTemplateSend(card, e);
  };

  const onParamTplSendClick = (e) => {
    if (ctx.state.nativePreviewMode || ctx.state.promptSnippetsEnabled === false) return;
    const target = e.target;
    if (!target || typeof target.closest !== 'function') return;
    const sendBtn = target.closest(
      '[data-testid="input-send-button"], button[aria-label="Send"], button[aria-label="发送"]'
    );
    if (!sendBtn || sendBtn.getAttribute('data-agyplus-tpl-bypass') === 'true') return;
    const card = sendBtn.closest('.surface-composer-card');
    if (!card || isTmCollapsedFloatingCard(card)) return;
    tryInterceptParamTemplateSend(card, e);
  };

  window.__AGYPLUS_TPL_KEYDOWN_HANDLER__ = onParamTplKeyDown;
  window.__AGYPLUS_TPL_SUBMIT_CLICK_HANDLER__ = onParamTplSendClick;
  if (typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', onParamTplKeyDown, true);
  }
  if (typeof document.addEventListener === 'function') {
    document.addEventListener('click', onParamTplSendClick, true);
  }
}

// === B2: Safe Auto-Approve (with High-Risk Command Guardrail) & Auto-Retry on Transient Error ===
const autoApprovedSteps = new Set();
const cancelledAutoApproveSteps = new Set();
let pendingAutoApproveTimer = null;
let pendingAutoApproveKey = '';

const retryCountByConvo = new Map();
const cancelledRetryIds = new Set();
let pendingRetryTimer = null;
let pendingRetryInterval = null;
let pendingRetryDeadlineMs = 0;
let pendingRetryKey = '';

function clearPendingRetryTimers() {
  if (pendingRetryTimer) {
    clearTimeout(pendingRetryTimer);
    pendingRetryTimer = null;
  }
  if (pendingRetryInterval) {
    clearInterval(pendingRetryInterval);
    pendingRetryInterval = null;
  }
  if (window.__AGYPLUS_AUTOPILOT_RETRY_TIMER__) {
    clearTimeout(window.__AGYPLUS_AUTOPILOT_RETRY_TIMER__);
    delete window.__AGYPLUS_AUTOPILOT_RETRY_TIMER__;
  }
  if (window.__AGYPLUS_AUTOPILOT_RETRY_INTERVAL__) {
    clearInterval(window.__AGYPLUS_AUTOPILOT_RETRY_INTERVAL__);
    delete window.__AGYPLUS_AUTOPILOT_RETRY_INTERVAL__;
  }
  pendingRetryDeadlineMs = 0;
  pendingRetryKey = '';
}

// === Native Model Retry Circuit Breaker (caps built-in 9-attempt / long-backoff loops) ===
const nativeRetryTrippedByConvo = new Map();
const nativeRetryCooldownCountByTurn = new Map();
const nativeRetryInFlightUntilByConvo = new Map();
let pendingNativeCooldownTimer = null;
let pendingNativeCooldownInterval = null;
let pendingNativeCooldownConvoId = '';

function clearPendingNativeCooldownTimers() {
  if (pendingNativeCooldownTimer) {
    clearTimeout(pendingNativeCooldownTimer);
    pendingNativeCooldownTimer = null;
  }
  if (pendingNativeCooldownInterval) {
    clearInterval(pendingNativeCooldownInterval);
    pendingNativeCooldownInterval = null;
  }
  if (window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_TIMER__) {
    clearTimeout(window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_TIMER__);
    delete window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_TIMER__;
  }
  if (window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_INTERVAL__) {
    clearInterval(window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_INTERVAL__);
    delete window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_INTERVAL__;
  }
  pendingNativeCooldownConvoId = '';
}

function parseRetryAtMs(raw) {
  if (raw === null || raw === undefined) return 0;
  if (raw instanceof Date) {
    const ms = raw.getTime();
    return Number.isFinite(ms) && ms > 0 ? ms : 0;
  }
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    return raw > 1e11 ? Math.round(raw) : Math.round(raw * 1000);
  }
  if (typeof raw === 'bigint') {
    const num = Number(raw);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return num > 1e11 ? Math.round(num) : Math.round(num * 1000);
  }
  if (typeof raw === 'string') {
    const s = raw.trim();
    if (!s) return 0;
    const asNum = Number(s);
    if (Number.isFinite(asNum) && asNum > 0) {
      return asNum > 1e11 ? Math.round(asNum) : Math.round(asNum * 1000);
    }
    const parsed = Date.parse(s);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }
  if (typeof raw === 'object') {
    const sec = protoTsToSec(raw);
    return sec > 0 ? Math.round(sec * 1000) : 0;
  }
  return 0;
}

function parseNativeRetryBannerText(rawText) {
  const s = String(rawText || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s || s.length > 160) return null;

  let m = s.match(
    /^Model\s+unavailable,\s*retrying(?:\s+in\s+(\d+)\s*s)?(?:\s*\(attempt\s+(\d+)\s*\/\s*(\d+)\))?$/i
  );
  if (m) {
    return {
      active: true,
      source: 'dom',
      remainingSec: m[1] ? Math.max(0, parseInt(m[1], 10) || 0) : 0,
      attempt: m[2] ? Math.max(0, parseInt(m[2], 10) || 0) : 0,
      maxAttempts: m[3] ? Math.max(0, parseInt(m[3], 10) || 0) : 0,
      retryAtMs: 0
    };
  }

  m = s.match(
    /^模型暂不可用[，,]\s*(?:(\d+)\s*秒后重试|正在重试)(?:\s*[（(]第\s*(\d+)\s*\/\s*(\d+)\s*次[)）])?$/
  );
  if (m) {
    return {
      active: true,
      source: 'dom',
      remainingSec: m[1] ? Math.max(0, parseInt(m[1], 10) || 0) : 0,
      attempt: m[2] ? Math.max(0, parseInt(m[2], 10) || 0) : 0,
      maxAttempts: m[3] ? Math.max(0, parseInt(m[3], 10) || 0) : 0,
      retryAtMs: 0
    };
  }

  return null;
}
ctx.parseNativeRetryBannerText = parseNativeRetryBannerText;

function readActiveNativeRetryState(stOverride, nowMsOverride) {
  const nowMs =
    typeof nowMsOverride === 'number' && Number.isFinite(nowMsOverride)
      ? nowMsOverride
      : Date.now();
  const st = stOverride !== undefined ? stOverride : findCascadeAgentState();
  const execStatus = st && st.executionStatus;
  if (execStatus && execStatus.status && execStatus.status.case === 'modelRequest') {
    const val = execStatus.status.value || {};
    const attempt = Math.max(0, Number(val.attempt) || 0);
    const maxAttempts = Math.max(0, Number(val.maxAttempts) || 0);
    const retryAtMs = parseRetryAtMs(val.retryAt);
    const remainingSec = retryAtMs > 0 ? Math.max(0, Math.ceil((retryAtMs - nowMs) / 1000)) : 0;
    return {
      active: true,
      source: 'state',
      attempt,
      maxAttempts,
      retryAtMs,
      remainingSec
    };
  }

  // Strict DOM fallback: only inspect the host loading status indicator while the run is actively cancelable
  if (
    stOverride === undefined &&
    typeof document !== 'undefined' &&
    document.querySelector('[data-testid="input-cancel-button"]')
  ) {
    const loadingEl = document.querySelector(
      '[data-testid="conversation-view"] [data-testid="agent-loading"]'
    );
    if (loadingEl) {
      const parsed = parseNativeRetryBannerText(loadingEl.textContent);
      if (parsed) return parsed;
    }
  }

  return {
    active: false,
    source: '',
    attempt: 0,
    maxAttempts: 0,
    retryAtMs: 0,
    remainingSec: 0
  };
}
ctx.readActiveNativeRetryState = readActiveNativeRetryState;

function evaluateNativeRetryGuard(retryState, cfg = ctx.state) {
  const rawMaxAtt = cfg && cfg.nativeRetryMaxAttempts !== undefined ? cfg.nativeRetryMaxAttempts : 3;
  const maxAllowedAttempts =
    typeof ctx.clampInt === 'function'
      ? ctx.clampInt(rawMaxAtt, 0, 8, 3)
      : Math.max(0, Math.min(8, Math.round(Number.isNaN(Number(rawMaxAtt)) ? 3 : Number(rawMaxAtt))));
  const rawMaxWait = cfg && cfg.nativeRetryMaxWaitSec !== undefined ? cfg.nativeRetryMaxWaitSec : 30;
  const maxAllowedWaitSec =
    typeof ctx.clampStep === 'function'
      ? ctx.clampStep(rawMaxWait, 10, 240, 10, 30)
      : Math.max(
          10,
          Math.min(
            240,
            10 + Math.round(((Number.isNaN(Number(rawMaxWait)) ? 30 : Number(rawMaxWait)) - 10) / 10) * 10
          )
        );

  const attempt = Math.max(0, Number(retryState && retryState.attempt) || 0);
  const maxAttempts = Math.max(0, Number(retryState && retryState.maxAttempts) || 0);
  const remainingSec = Math.max(0, Number(retryState && retryState.remainingSec) || 0);
  const enabled = Boolean(cfg && cfg.nativeRetryGuardEnabled);

  if (!enabled || !retryState || !retryState.active) {
    return {
      shouldTrip: false,
      reason: '',
      attempt,
      maxAttempts,
      remainingSec,
      maxAllowedAttempts,
      maxAllowedWaitSec
    };
  }

  if (attempt > 0 && attempt > maxAllowedAttempts) {
    return {
      shouldTrip: true,
      reason: 'attempts',
      attempt,
      maxAttempts,
      remainingSec,
      maxAllowedAttempts,
      maxAllowedWaitSec
    };
  }

  if (remainingSec > 0 && remainingSec > maxAllowedWaitSec) {
    return {
      shouldTrip: true,
      reason: 'wait',
      attempt,
      maxAttempts,
      remainingSec,
      maxAllowedAttempts,
      maxAllowedWaitSec
    };
  }

  return {
    shouldTrip: false,
    reason: '',
    attempt,
    maxAttempts,
    remainingSec,
    maxAllowedAttempts,
    maxAllowedWaitSec
  };
}
ctx.evaluateNativeRetryGuard = evaluateNativeRetryGuard;

function openNativeModelSelector(cardEl) {
  const activeCard = resolveTmActiveComposerCard(cardEl);
  const seeds = [
    activeCard,
    document.querySelector('[data-testid="conversation-view"]'),
    document.querySelector('.surface-composer-card')
  ].filter(Boolean);

  for (const el of seeds) {
    const fk = Object.keys(el).find((k) => k.startsWith('__reactFiber$'));
    let cur = fk ? el[fk] : null;
    let hops = 0;
    while (cur && hops++ < 70) {
      const p = cur.memoizedProps;
      const layout =
        p?.cascadeContext?.layout || p?.value?.layout || p?.layout || null;
      if (layout && typeof layout.setIsModelSelectorOpen === 'function') {
        try {
          layout.setIsModelSelectorOpen(true);
          return true;
        } catch {}
      }
      cur = cur.return;
    }
  }

  const scope = activeCard || document;
  const trigger =
    scope.querySelector('[data-testid="model-selector-trigger"]') ||
    scope.querySelector('button[aria-label*="Select model" i], button[aria-label*="选择模型"]');
  if (trigger) {
    trigger.click();
    return true;
  }
  return false;
}

function readComposerPlainDraftText(cardEl) {
  const ed = cardEl ? cardEl.querySelector('[contenteditable="true"]') : null;
  if (!ed) return '';
  return String(ed.textContent || '')
    .replace(/\u200B/g, '')
    .trim();
}

function triggerNativeRetryResume(convoId, cardEl, options = {}) {
  const { isAuto = false } = options;
  const errCard = document.querySelector('[data-testid="input-box-notification-card"]');
  if (errCard) {
    const buttons = [...errCard.querySelectorAll('button')].filter(
      (b) => !b.closest('[data-agyplus-ext]')
    );
    const retryBtn = buttons.find((b) =>
      /^(Try again|Retry|重试|再试一次)$/i.test(String(b.textContent || '').trim())
    );
    if (retryBtn) {
      retryBtn.click();
      return true;
    }
  }

  const card = resolveTmActiveComposerCard(cardEl);
  if (!card) return false;
  if (document.querySelector('[data-testid="input-cancel-button"]')) return false;

  const existingDraft = readComposerPlainDraftText(card);
  if (existingDraft.length > 0) {
    if (!isAuto) {
      const ed = card.querySelector('[contenteditable="true"]');
      if (ed) ed.focus();
    }
    return false;
  }

  if (typeof ctx.insertPromptIntoActiveComposer === 'function') {
    const ok = ctx.insertPromptIntoActiveComposer(tmT('继续', 'Continue'), { cardEl: card });
    if (ok) {
      setTimeout(() => {
        const liveCard =
          card.isConnected && !isTmCollapsedFloatingCard(card)
            ? card
            : resolveTmActiveComposerCard();
        if (!liveCard || document.querySelector('[data-testid="input-cancel-button"]')) return;
        const sendBtn = liveCard.querySelector('.agy-send-button:not(:disabled)');
        if (sendBtn) sendBtn.click();
      }, 120);
      return true;
    }
  }
  return false;
}

async function triggerNativeRetryStop(convoId) {
  let stopped = false;
  if (convoId && typeof ctx.stopConversationById === 'function') {
    try {
      stopped = Boolean(await ctx.stopConversationById(convoId));
    } catch {}
  }
  if (!stopped) {
    const cancelBtn = document.querySelector('[data-testid="input-cancel-button"]');
    if (cancelBtn) {
      try {
        cancelBtn.click();
        stopped = true;
      } catch {}
    }
  }
  return stopped;
}

function removeNativeRetryGuardBanners() {
  document
    .querySelectorAll(`[data-agyplus-ext="${NATIVE_RETRY_GUARD_BANNER_ATTR}"]`)
    .forEach((el) => el.remove());
}

function formatNativeRetryTripHeadline(trip) {
  const attemptTag =
    trip.attempt > 0 && trip.maxAttempts > 0
      ? ` (${trip.attempt}/${trip.maxAttempts})`
      : trip.attempt > 0
      ? ` (#${trip.attempt})`
      : '';
  if (trip.phase === 'cooldown') {
    const remSec = Math.max(1, Math.ceil(Math.max(0, (trip.cooldownDeadlineMs || 0) - Date.now()) / 1000));
    return tmT(
      `已熔断长退避${attemptTag}，${remSec}s 后重发 (${trip.cooldownUsed}/${NATIVE_RETRY_MAX_COOLDOWN_RETRIES})`,
      `Long backoff cut${attemptTag}, retrying in ${remSec}s (${trip.cooldownUsed}/${NATIVE_RETRY_MAX_COOLDOWN_RETRIES})`
    );
  }
  if (trip.cooldownExhausted) {
    return tmT(
      `短退避重发已达 ${NATIVE_RETRY_MAX_COOLDOWN_RETRIES} 次上限并停止，建议换模型或压缩上下文`,
      `Short-backoff retries reached ${NATIVE_RETRY_MAX_COOLDOWN_RETRIES} limit and stopped`
    );
  }
  if (trip.reason === 'wait' && trip.remainingSec > 0) {
    return tmT(
      `已熔断底层重试：单次等待 ${trip.remainingSec}s 超过 ${trip.maxAllowedWaitSec}s 上限${attemptTag}`,
      `Retry halted: ${trip.remainingSec}s wait exceeded ${trip.maxAllowedWaitSec}s cap${attemptTag}`
    );
  }
  return tmT(
    `已熔断底层重试：已达第 ${trip.attempt} 次（上限 ${trip.maxAllowedAttempts} 次）`,
    `Retry halted: reached attempt ${trip.attempt} (limit ${trip.maxAllowedAttempts})`
  );
}

function syncNativeRetryGuardBanner(convoId) {
  const card = resolveTmActiveComposerCard();
  const trip = convoId ? nativeRetryTrippedByConvo.get(convoId) : null;
  if (!card || !trip || ctx.state.nativePreviewMode || isTmCollapsedFloatingCard(card)) {
    removeNativeRetryGuardBanners();
    return;
  }

  // Remove stale retry guard banners on any other card (including collapsed floating pills)
  document
    .querySelectorAll(`[data-agyplus-ext="${NATIVE_RETRY_GUARD_BANNER_ATTR}"]`)
    .forEach((el) => {
      if (el.parentElement !== card) el.remove();
    });

  const isFloatingBanner = isTmFloatingCard(card);
  const tone = trip.phase === 'cooldown' ? tmTone('accent', true) : tmTone('warning', true);
  const sig = `${convoId}:${trip.phase}:${trip.reason}:${trip.attempt}:${trip.remainingSec}:${trip.cooldownUsed}:${trip.cooldownExhausted ? 1 : 0}:${ctx.state.language}:${isColorModeActive() ? 1 : 0}:${isFloatingBanner ? 1 : 0}`;
  let banner = card.querySelector(`[data-agyplus-ext="${NATIVE_RETRY_GUARD_BANNER_ATTR}"]`);

  if (banner && banner.getAttribute('data-agyplus-sig') === sig) {
    if (trip.phase === 'cooldown') {
      const txtEl = banner.querySelector('[data-agyplus-role="native-retry-guard-text"]');
      if (txtEl) {
        const nextTxt = formatNativeRetryTripHeadline(trip);
        if (txtEl.textContent !== nextTxt) txtEl.textContent = nextTxt;
      }
    }
    return;
  }

  if (banner) banner.remove();
  banner = document.createElement('div');
  banner.setAttribute('data-agyplus-ext', NATIVE_RETRY_GUARD_BANNER_ATTR);
  banner.setAttribute('data-agyplus-sig', sig);
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');
  banner.setAttribute('translate', 'no');
  banner.style.cssText = `display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:${
    isFloatingBanner ? '5px 8px' : '6px 10px'
  };margin:0 0 6px 0;border-radius:8px;border:1px solid ${tone.bd};background:${tone.bg};font-size:11.5px;line-height:1.35;font-variant-numeric:tabular-nums;`;

  const left = document.createElement('div');
  left.style.cssText = 'display:flex;align-items:center;gap:6px;min-width:0;flex:1;';
  const iconWrap = document.createElement('span');
  iconWrap.style.cssText = `display:inline-flex;align-items:center;color:${tone.fg};flex-shrink:0;`;
  iconWrap.innerHTML =
    trip.phase === 'cooldown' ? TM_SVG_REFRESH(13, tone.fg) : TM_SVG_SHIELD(13, tone.fg);

  const textSpan = document.createElement('span');
  textSpan.setAttribute('data-agyplus-role', 'native-retry-guard-text');
  textSpan.style.cssText =
    'color:var(--foreground);font-weight:500;min-width:0;overflow:hidden;text-overflow:ellipsis;';
  textSpan.textContent = formatNativeRetryTripHeadline(trip);

  left.appendChild(iconWrap);
  left.appendChild(textSpan);

  const right = document.createElement('div');
  right.style.cssText = 'display:inline-flex;align-items:center;gap:5px;flex-shrink:0;';

  const makeActionBtn = (role, label, svgHtml, isPrimary, onClick) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('data-agyplus-role', role);
    const btnBg = isPrimary
      ? isColorModeActive()
        ? TM_BG_ACCENT
        : 'var(--secondary)'
      : 'var(--background)';
    const btnBd = isPrimary ? (isColorModeActive() ? TM_BD_ACCENT : 'var(--border)') : 'var(--border)';
    const btnFg = isPrimary ? (isColorModeActive() ? TM_COLOR_ACCENT : 'var(--foreground)') : 'var(--foreground)';
    btn.style.cssText = `height:22px;padding:0 8px;border-radius:6px;border:1px solid ${btnBd};background:${btnBg};color:${btnFg};font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:4px;outline:none;`;
    btn.innerHTML = svgHtml ? `${svgHtml}<span>${tmEsc(label)}</span>` : `<span>${tmEsc(label)}</span>`;
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick();
    });
    return btn;
  };

  if (trip.phase === 'cooldown') {
    right.appendChild(
      makeActionBtn(
        'native-retry-guard-cancel-btn',
        tmT('取消重发', 'Cancel'),
        '',
        false,
        () => {
          clearPendingNativeCooldownTimers();
          trip.phase = 'stopped';
          trip.cooldownDeadlineMs = 0;
          syncNativeRetryGuardBanner(convoId);
        }
      )
    );
  } else {
    right.appendChild(
      makeActionBtn(
        'native-retry-guard-retry-btn',
        tmT('重试', 'Retry'),
        TM_SVG_REFRESH(11),
        true,
        () => {
          clearPendingNativeCooldownTimers();
          nativeRetryTrippedByConvo.delete(convoId);
          if (trip.convoTurnKey) cancelledRetryIds.delete(trip.convoTurnKey);
          banner.remove();
          triggerNativeRetryResume(convoId, card, { isAuto: false });
        }
      )
    );
    right.appendChild(
      makeActionBtn(
        'native-retry-guard-model-btn',
        tmT('换模型', 'Switch Model'),
        '',
        false,
        () => {
          openNativeModelSelector(card);
        }
      )
    );
    right.appendChild(
      makeActionBtn(
        'native-retry-guard-compact-btn',
        '/compact',
        TM_SVG_COMPRESS(11),
        false,
        () => {
          clearPendingNativeCooldownTimers();
          nativeRetryTrippedByConvo.delete(convoId);
          banner.remove();
          if (typeof ctx.insertPromptIntoActiveComposer === 'function') {
            ctx.insertPromptIntoActiveComposer('', { slashCommand: 'compact' });
          }
        }
      )
    );
  }

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.setAttribute('data-agyplus-role', 'native-retry-guard-dismiss-btn');
  closeBtn.setAttribute('aria-label', tmT('关闭提示', 'Dismiss'));
  closeBtn.style.cssText =
    'width:20px;height:20px;border-radius:5px;border:none;background:transparent;color:var(--muted-foreground);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;outline:none;';
  closeBtn.innerHTML = TM_SVG_CLOSE(12);
  closeBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    clearPendingNativeCooldownTimers();
    nativeRetryTrippedByConvo.delete(convoId);
    banner.remove();
  });
  right.appendChild(closeBtn);

  banner.appendChild(left);
  banner.appendChild(right);
  card.insertBefore(banner, card.firstChild);
}

ctx.syncNativeRetryGuard = function syncNativeRetryGuard() {
  if (ctx.state.nativePreviewMode) {
    clearPendingNativeCooldownTimers();
    removeNativeRetryGuardBanners();
    return;
  }

  const st = findCascadeAgentState();
  const ts = st && st.trajectorySlice;
  const convoId = resolveActiveConvoId(st, ts) || 'default';
  const tm = cachedTelemetry || null;
  const turnCount = Number(tm?.turnCount || 0);
  const convoTurnKey = `${convoId}:turn_${turnCount}`;

  const retryState = readActiveNativeRetryState();
  const decision = evaluateNativeRetryGuard(retryState, ctx.state);

  if (!ctx.state.nativeRetryGuardEnabled) {
    clearPendingNativeCooldownTimers();
    if (nativeRetryTrippedByConvo.has(convoId)) {
      nativeRetryTrippedByConvo.delete(convoId);
    }
    removeNativeRetryGuardBanners();
    return;
  }

  // If the conversation is actively generating normally (no longer retrying), clear stale trip banner
  const existingTrip = nativeRetryTrippedByConvo.get(convoId);
  if (
    existingTrip &&
    existingTrip.phase === 'stopped' &&
    !retryState.active &&
    document.querySelector('[data-testid="input-cancel-button"]') &&
    Date.now() - (existingTrip.trippedAtMs || 0) > 2500
  ) {
    nativeRetryTrippedByConvo.delete(convoId);
    removeNativeRetryGuardBanners();
    return;
  }

  if (decision.shouldTrip) {
    const now = Date.now();
    const lockUntil = nativeRetryInFlightUntilByConvo.get(convoId) || 0;
    if (now < lockUntil) {
      syncNativeRetryGuardBanner(convoId);
      return;
    }
    nativeRetryInFlightUntilByConvo.set(convoId, now + 2600);

    const actionMode =
      ctx.state.nativeRetryGuardAction === 'cooldown-retry' ? 'cooldown-retry' : 'stop';
    const prevCooldownUsed = nativeRetryCooldownCountByTurn.get(convoTurnKey) || 0;
    const canCooldownRetry =
      actionMode === 'cooldown-retry' && prevCooldownUsed < NATIVE_RETRY_MAX_COOLDOWN_RETRIES;

    // Prevent post-error autoRetryInterrupted from undoing an explicit Stop-Only circuit break
    if (!canCooldownRetry) {
      cancelledRetryIds.add(convoTurnKey);
    }

    const tripRecord = {
      convoId,
      convoTurnKey,
      reason: decision.reason,
      attempt: decision.attempt,
      maxAttempts: decision.maxAttempts,
      remainingSec: decision.remainingSec,
      maxAllowedAttempts: decision.maxAllowedAttempts,
      maxAllowedWaitSec: decision.maxAllowedWaitSec,
      trippedAtMs: now,
      phase: canCooldownRetry ? 'cooldown' : 'stopped',
      cooldownUsed: canCooldownRetry ? prevCooldownUsed + 1 : prevCooldownUsed,
      cooldownExhausted:
        actionMode === 'cooldown-retry' && prevCooldownUsed >= NATIVE_RETRY_MAX_COOLDOWN_RETRIES,
      cooldownDeadlineMs: canCooldownRetry ? now + NATIVE_RETRY_COOLDOWN_SEC * 1000 : 0
    };
    nativeRetryTrippedByConvo.set(convoId, tripRecord);
    dispatchWebhookEvent('error', {
      conversationId: convoId,
      title: getConversationTitleFallback(convoId),
      summary: formatNativeRetryTripHeadline(tripRecord),
      dedupeKey: `breaker_${tripRecord.reason}_${tripRecord.attempt}`
    });
    if (canCooldownRetry) {
      nativeRetryCooldownCountByTurn.set(convoTurnKey, tripRecord.cooldownUsed);
    }

    clearPendingNativeCooldownTimers();
    syncNativeRetryGuardBanner(convoId);

    triggerNativeRetryStop(convoId).then(() => {
      if (!canCooldownRetry) return;
      const liveTrip = nativeRetryTrippedByConvo.get(convoId);
      if (!liveTrip || liveTrip.phase !== 'cooldown' || liveTrip.trippedAtMs !== now) return;

      pendingNativeCooldownConvoId = convoId;
      pendingNativeCooldownInterval = setInterval(() => {
        if (pendingNativeCooldownConvoId !== convoId) return;
        syncNativeRetryGuardBanner(convoId);
      }, 250);
      window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_INTERVAL__ = pendingNativeCooldownInterval;

      const waitMs = Math.max(1000, liveTrip.cooldownDeadlineMs - Date.now());
      pendingNativeCooldownTimer = setTimeout(() => {
        clearPendingNativeCooldownTimers();
        const latest = nativeRetryTrippedByConvo.get(convoId);
        if (!latest || latest.phase !== 'cooldown' || latest.trippedAtMs !== now) return;
        if (!ctx.state.nativeRetryGuardEnabled || ctx.state.nativeRetryGuardAction !== 'cooldown-retry') {
          latest.phase = 'stopped';
          syncNativeRetryGuardBanner(convoId);
          return;
        }
        const liveCard = resolveTmActiveComposerCard();
        const resumed = triggerNativeRetryResume(convoId, liveCard, { isAuto: true });
        if (resumed) {
          nativeRetryTrippedByConvo.delete(convoId);
          removeNativeRetryGuardBanners();
        } else {
          latest.phase = 'stopped';
          latest.cooldownDeadlineMs = 0;
          syncNativeRetryGuardBanner(convoId);
        }
      }, waitMs);
      window.__AGYPLUS_NATIVE_RETRY_COOLDOWN_TIMER__ = pendingNativeCooldownTimer;
    });
    return;
  }

  syncNativeRetryGuardBanner(convoId);
};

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
  if (
    errInfo &&
    (errInfo.category === 'network_error' || errInfo.category === 'timeout') &&
    ctx.hostMode !== 'web' &&
    !window.__AGYPLUS_GATEWAY_ACTIVE__ &&
    typeof ctx.openSettingsTab === 'function'
  ) {
    const sig = `netproxy:${errInfo.category}:${ctx.state.language}`;
    if (existing && existing.getAttribute('data-agyplus-sig') === sig) return;
    if (existing) existing.remove();
    const bar = document.createElement('div');
    bar.setAttribute('data-agyplus-ext', ERROR_DIAG_BANNER_ATTR);
    bar.setAttribute('data-agyplus-sig', sig);
    bar.setAttribute('translate', 'no');
    bar.style.cssText = `margin-top:6px;padding:6px 10px;border-radius:8px;font-size:11.5px;background:${TM_BG_ACCENT};color:${TM_COLOR_ACCENT};border:1px solid ${TM_BD_ACCENT};display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;`;
    const msg = document.createElement('span');
    msg.style.cssText = 'display:inline-flex;align-items:center;gap:6px;font-weight:500;';
    msg.innerHTML = `${TM_SVG_INFO(13)}<span>${tmEsc(
      tmT(
        '若未开启 TUN 模式，可配置非 TUN 代理直通并重启应用',
        'Without TUN mode, configure Non-TUN proxy and restart'
      )
    )}</span>`;
    const proxyBtn = document.createElement('button');
    proxyBtn.type = 'button';
    proxyBtn.setAttribute('data-agyplus-role', 'error-open-proxy-btn');
    proxyBtn.style.cssText = `display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:600;background:color-mix(in srgb, var(--primary, #2563eb) 14%, var(--background));color:${TM_COLOR_ACCENT};border:1px solid ${TM_BD_ACCENT};cursor:pointer;outline:none;`;
    proxyBtn.textContent = tmT('配置网络代理', 'Proxy Settings');
    proxyBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      ctx.openSettingsTab('system', { scrollToRole: 'startup-network-section' });
    });
    bar.appendChild(msg);
    bar.appendChild(proxyBtn);
    errCard.appendChild(bar);
    return;
  }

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
    bar.style.cssText = `margin-top:6px;padding:6px 10px;border-radius:8px;font-size:11.5px;background:${TM_BG_WARNING};color:${TM_COLOR_WARNING};border:1px solid ${TM_BD_WARNING};display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;`;
    const msg = document.createElement('span');
    msg.style.cssText = 'display:inline-flex;align-items:center;gap:6px;font-weight:500;';
    msg.innerHTML = `${TM_SVG_ALERT(13)}<span>${tmEsc(
      tmT(
        '诊断：上下文窗口已触顶，无法继续自动重试',
        'Context window full; auto-retry skipped'
      )
    )}</span>`;
    const actBtn = document.createElement('button');
    actBtn.type = 'button';
    actBtn.style.cssText = `display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:600;background:color-mix(in srgb, var(--agyplus-warning, #d97706) 18%, var(--background));color:${TM_COLOR_WARNING};border:1px solid ${TM_BD_WARNING};cursor:pointer;outline:none;`;
    actBtn.innerHTML = `${TM_SVG_COMPRESS(11)}<span>${tmEsc(
      tmT('填入 /compact', 'Insert /compact')
    )}</span>`;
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
    bar.style.cssText = `margin-top:6px;padding:6px 10px;border-radius:8px;font-size:11.5px;background:${TM_BG_ACCENT};color:${TM_COLOR_ACCENT};border:1px solid ${TM_BD_ACCENT};display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;`;
    const msg = document.createElement('span');
    msg.style.cssText = 'display:inline-flex;align-items:center;gap:6px;font-weight:500;';
    msg.innerHTML = `${TM_SVG_INFO(13)}<span>${tmEsc(
      tmT(`诊断：${errInfo.labelZh}`, `Diagnosis: ${errInfo.labelEn}`)
    )}</span>`;
    const swBtn = document.createElement('button');
    swBtn.type = 'button';
    swBtn.style.cssText =
      'display:inline-flex;align-items:center;gap:4px;padding:2px 9px;border-radius:6px;font-size:11px;font-weight:600;background:var(--primary, #2563eb);color:var(--primary-foreground, #ffffff);border:1px solid transparent;cursor:pointer;outline:none;';
    swBtn.innerHTML = `${TM_SVG_BOLT(11)}<span>${tmEsc(
      tmT(
        `立即热切至 ${rec.displayName}${pctSuffix}`,
        `Hot-Switch to ${rec.displayName}${pctSuffix}`
      )
    )}</span>`;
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
    const qCardInfo = !info ? inspectInteractiveQuestionCard(takeoverCard) : null;
    if (qCardInfo) {
      const tmCur = cachedTelemetry;
      dispatchWebhookEvent('approval', {
        conversationId: tmCur?.conversationId || '',
        title: getConversationTitleFallback(tmCur?.conversationId || ''),
        summary: qCardInfo.preview || tmT('对话出现交互式确认卡片，等待人工选择', 'Interactive question waiting for user input'),
        dedupeKey: `question_${qCardInfo.key}`
      });
    }
    if (info) {
      const safety = evaluatePermissionSafety(info.permProps.permissionSpec, info.editorText);
      const needsHumanApproval =
        !safety.safe || !ctx.state.autoAcceptSafe || cancelledAutoApproveSteps.has(info.stepKey);
      if (needsHumanApproval) {
        const tmCur = cachedTelemetry;
        const permReason = !safety.safe
          ? tmT(`高危护栏拦截待确认：${safety.reason}`, `High-risk guardrail pending approval: ${safety.reason}`)
          : tmT('检测到待人工审批的工具或命令请求', 'Pending manual approval for tool or command');
        dispatchWebhookEvent('approval', {
          conversationId: tmCur?.conversationId || '',
          title: getConversationTitleFallback(tmCur?.conversationId || ''),
          summary: permReason,
          dedupeKey: `perm_${info.stepKey}`
        });
      }
      let banner = takeoverCard.querySelector(`[data-agyplus-ext="${GUARDRAIL_BANNER_ATTR}"]`);

      if (!safety.safe) {
        // High-risk command detected -> block auto-approve and display prominent guardrail warning
        if (pendingAutoApproveTimer) {
          clearTimeout(pendingAutoApproveTimer);
          pendingAutoApproveTimer = null;
          pendingAutoApproveKey = '';
        }
        const sig = `blocked:${safety.reason}:${ctx.state.language}`;
        if (!banner || banner.getAttribute('data-agyplus-sig') !== sig) {
          if (banner) banner.remove();
          banner = document.createElement('div');
          banner.setAttribute('data-agyplus-ext', GUARDRAIL_BANNER_ATTR);
          banner.setAttribute('data-agyplus-sig', sig);
          banner.setAttribute('translate', 'no');
          banner.style.cssText = `margin:4px 6px 2px;padding:6px 10px;border-radius:8px;font-size:11.5px;font-weight:500;background:${TM_BG_DANGER};color:${TM_COLOR_DANGER};border:1px solid ${TM_BD_DANGER};display:flex;align-items:center;justify-content:space-between;gap:8px;`;
          const msgSpan = document.createElement('span');
          msgSpan.style.cssText = 'display:inline-flex;align-items:center;gap:6px;min-width:0;';
          msgSpan.innerHTML = `${TM_SVG_SHIELD(13)}<span>${tmEsc(
            tmT(
              `AGY+ 高危护栏已拦截自动放行：检测到 ${safety.reason}，请人工核对`,
              `AGY+ Guardrail blocked auto-approve: ${safety.reason}`
            )
          )}</span>`;
          banner.appendChild(msgSpan);
          takeoverCard.insertBefore(banner, takeoverCard.firstChild);
        }
      } else if (
        ctx.state.autoAcceptSafe &&
        !autoApprovedSteps.has(info.stepKey) &&
        !cancelledAutoApproveSteps.has(info.stepKey)
      ) {
        const sig = `approving:${info.stepKey}:${ctx.state.language}`;
        if (!banner || banner.getAttribute('data-agyplus-sig') !== sig) {
          if (banner) banner.remove();
          banner = document.createElement('div');
          banner.setAttribute('data-agyplus-ext', GUARDRAIL_BANNER_ATTR);
          banner.setAttribute('data-agyplus-sig', sig);
          banner.setAttribute('translate', 'no');
          banner.style.cssText = `margin:4px 6px 2px;padding:5px 10px;border-radius:8px;font-size:11.5px;font-weight:500;background:${TM_BG_SUCCESS};color:${TM_COLOR_SUCCESS};border:1px solid ${TM_BD_SUCCESS};display:flex;align-items:center;justify-content:space-between;gap:8px;`;

          const msgSpan = document.createElement('span');
          msgSpan.style.cssText = 'display:inline-flex;align-items:center;gap:6px;min-width:0;';
          msgSpan.innerHTML = `${TM_SVG_BOLT(13)}<span>${tmEsc(
            tmT(
              'AGY+ 已通过安全护栏校验，正在自动放行…',
              'AGY+ Safe Auto-Approve in progress…'
            )
          )}</span>`;

          const cancelBtn = document.createElement('button');
          cancelBtn.type = 'button';
          cancelBtn.setAttribute('data-agyplus-role', 'autopilot-cancel-btn');
          cancelBtn.style.cssText = `padding:2px 8px;border-radius:6px;font-size:11px;font-weight:600;background:var(--background);color:${TM_COLOR_SUCCESS};border:1px solid ${TM_BD_SUCCESS};cursor:pointer;flex-shrink:0;outline:none;`;
          cancelBtn.textContent = tmT('取消', 'Cancel');
          cancelBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            cancelledAutoApproveSteps.add(info.stepKey);
            if (pendingAutoApproveTimer) {
              clearTimeout(pendingAutoApproveTimer);
              pendingAutoApproveTimer = null;
              pendingAutoApproveKey = '';
            }
            banner.remove();
          });

          banner.appendChild(msgSpan);
          banner.appendChild(cancelBtn);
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
    clearPendingRetryTimers();
    return;
  }

  const cardText = extractNativeErrorCardText(errCard);
  const errInfo = classifyConversationError(cardText);
  const tm = cachedTelemetry || ctx.extractConversationTelemetry();

  if (errInfo && errInfo.category !== 'none') {
    dispatchWebhookEvent('error', {
      conversationId: tm?.conversationId || '',
      title: getConversationTitleFallback(tm?.conversationId || ''),
      summary: `${tmT(errInfo.labelZh || '异常中断', errInfo.labelEn || 'Interrupted')}: ${String(
        cardText || ''
      )
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 180)}`,
      dedupeKey: `err_${errInfo.category}_${String(cardText || '').slice(0, 40)}`
    });
  }

  syncErrorDiagnosticRecoveryBanner(errCard, errInfo, tm);

  if (!ctx.state.autoRetryInterrupted || !errInfo.retryable) {
    clearPendingRetryTimers();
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
    clearPendingRetryTimers();
    errCard
      .querySelectorAll(`[data-agyplus-ext="${AUTORETRY_BANNER_ATTR}"]`)
      .forEach((el) => el.remove());
    return;
  }

  const convoKey = `${tm?.conversationId || 'default'}:turn_${tm?.turnCount || 0}`;
  const usedRetries = retryCountByConvo.get(convoKey) || 0;
  const maxRetries = 3;

  if (usedRetries >= maxRetries || cancelledRetryIds.has(convoKey)) {
    clearPendingRetryTimers();
    return;
  }

  const backoffSec = Math.round(Math.min(120, Math.max(2.5, Number(errInfo.retryAfterSec) || 2.5)) * 10) / 10;
  const backoffMs = Math.round(backoffSec * 1000);
  const catTagZh = errInfo.labelZh ? `[${errInfo.labelZh}] ` : '';
  const catTagEn = errInfo.labelEn ? `[${errInfo.labelEn}] ` : '';

  const formatCountdownText = (secLeft) =>
    tmT(
      `AGY+ ${catTagZh}将在 ${secLeft} 秒后自动重试 (${usedRetries + 1}/${maxRetries})`,
      `AGY+ ${catTagEn}auto-retrying in ${secLeft}s (${usedRetries + 1}/${maxRetries})`
    );

  let retryBanner = errCard.querySelector(`[data-agyplus-ext="${AUTORETRY_BANNER_ATTR}"]`);
  const sig = `${convoKey}:${usedRetries + 1}:${errInfo.category}:${backoffSec}:${ctx.state.language}`;
  if (!retryBanner || retryBanner.getAttribute('data-agyplus-sig') !== sig) {
    if (retryBanner) retryBanner.remove();
    retryBanner = document.createElement('div');
    retryBanner.setAttribute('data-agyplus-ext', AUTORETRY_BANNER_ATTR);
    retryBanner.setAttribute('data-agyplus-sig', sig);
    retryBanner.setAttribute('translate', 'no');
    retryBanner.style.cssText = `margin-top:6px;padding:5px 10px;border-radius:8px;font-size:11.5px;font-weight:500;background:${TM_BG_ACCENT};color:${TM_COLOR_ACCENT};border:1px solid ${TM_BD_ACCENT};display:flex;align-items:center;justify-content:space-between;gap:8px;`;

    const msgSpan = document.createElement('span');
    msgSpan.style.cssText =
      'display:inline-flex;align-items:center;gap:6px;min-width:0;font-variant-numeric:tabular-nums;';
    const initialSecs = Math.max(1, Math.ceil(backoffMs / 1000));
    msgSpan.innerHTML = `${TM_SVG_REFRESH(12)}<span data-agyplus-role="autoretry-countdown">${tmEsc(
      formatCountdownText(initialSecs)
    )}</span>`;

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.setAttribute('data-agyplus-role', 'autoretry-cancel-btn');
    cancelBtn.style.cssText = `padding:2px 8px;border-radius:6px;font-size:11px;font-weight:600;background:var(--background);color:${TM_COLOR_ACCENT};border:1px solid ${TM_BD_ACCENT};cursor:pointer;flex-shrink:0;outline:none;`;
    cancelBtn.textContent = tmT('取消', 'Cancel');
    cancelBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      cancelledRetryIds.add(convoKey);
      clearPendingRetryTimers();
      retryBanner.remove();
    });

    retryBanner.appendChild(msgSpan);
    retryBanner.appendChild(cancelBtn);
    errCard.appendChild(retryBanner);
  }

  if (pendingRetryKey !== sig) {
    clearPendingRetryTimers();
    pendingRetryKey = sig;
    pendingRetryDeadlineMs = Date.now() + backoffMs;

    const updateCountdownLabel = () => {
      const liveBanner = document.querySelector(`[data-agyplus-ext="${AUTORETRY_BANNER_ATTR}"]`);
      const cdEl = liveBanner
        ? liveBanner.querySelector('[data-agyplus-role="autoretry-countdown"]')
        : null;
      if (!cdEl) return;
      const remMs = Math.max(0, pendingRetryDeadlineMs - Date.now());
      const remSec = Math.max(1, Math.ceil(remMs / 1000));
      const nextText = formatCountdownText(remSec);
      if (cdEl.textContent !== nextText) {
        cdEl.textContent = nextText;
      }
    };
    updateCountdownLabel();

    pendingRetryInterval = setInterval(updateCountdownLabel, 250);
    window.__AGYPLUS_AUTOPILOT_RETRY_INTERVAL__ = pendingRetryInterval;

    pendingRetryTimer = setTimeout(() => {
      clearPendingRetryTimers();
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
  clearPendingRetryTimers();
  ctx.syncComposerTelemetryPill();
  ctx.syncTurnTelemetryBadges();
  ctx.syncPromptSnippetsButtons();
  ctx.syncSafeAutoApproveAndRetry();
  ctx.syncNativeRetryGuard();

  const timer = setInterval(() => {
    ctx.syncComposerTelemetryPill();
    ctx.syncTurnTelemetryBadges();
    ctx.syncPromptSnippetsButtons();
    ctx.syncSafeAutoApproveAndRetry();
    ctx.syncNativeRetryGuard();
    checkWebhookCompletionEvents(cachedTelemetry);
    if (typeof ctx.syncTelemetryMonitorModal === 'function') {
      ctx.syncTelemetryMonitorModal();
    }
  }, 900);

  window.__AGYPLUS_TELEMETRY_TIMER__ = timer;
};
