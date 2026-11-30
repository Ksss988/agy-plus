const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'PRE',
  'CODE',
  'SVG',
  'PATH'
]);

const CODE_ISOLATION_SELECTOR = [
  '[data-agyplus-ext]',
  '[translate="no"]:not(html)',
  '.notranslate',
  'pre',
  'code',
  '.monaco-editor',
  '.cm-editor',
  '.cm-line',
  '[contenteditable="true"]',
  '[contenteditable="plaintext-only"]',
  '[contenteditable=""]',
  '[data-lexical-editor]',
  '.terminal',
  '.xterm',
  '.code-line',
  '.code-block',
  '.line-content',
  '[aria-label="File Viewer"]',
  '[data-file-uri]',
  '[data-uri]',
  '[class*="diffEditor"]',
  '.token',
  '.hljs',
  '[class*="mtk"]',
  '.font-mono',
  '[data-quotable-inline="true"]',
  '.context-scope-mention',
  '[data-testid="file-title-name"]',
  '[data-testid="entity-pill"]',
  '[data-project-card="true"]',
  '[data-testid="conversation-row-sidebar"] span.truncate',
  '.md-divider-spacing',
  '.cursor-edit',
  '[data-testid="user-input-step"] [data-quotable="true"]',
  '[data-testid="user-input-step"] .whitespace-pre-wrap',
  '[data-testid="planner-response-text"]',
  '[data-testid="thinking-collapsible-trigger"] + div',
  '[data-testid="thinking-collapsible-trigger"] ~ div'
].join(', ');

const dictSource = window.__AGYPLUS_I18N_DICT__ || {};
const legacyReverseSource = window.__AGYPLUS_I18N_LEGACY_REVERSE__ || {};

const map = new Map(Object.entries(dictSource));
const lowerMap = new Map();
const reverseMap = new Map();

const LOWER_WORDS_EXCLUDE = new Set([
  'on', 'in', 'to', 'at', 'by', 'for', 'with', 'as', 'system',
  'review', 'active', 'browser', 'global', 'including', 'and',
  'or', 'file', 'files', 'help', 'app', 'plan', 'search',
  'schedule', 'automation', 'project', 'compact', 'swarm',
  'goal', 'boost', 'learn', 'teamwork', 'plugin', 'plugins',
  'self', 'research', 'clear', 'reset', 'new', 'open', 'edit',
  'run', 'test', 'build', 'debug', 'status', 'doctor', 'update'
]);

for (const [k, v] of map.entries()) {
  const lowerK = k.toLowerCase();
  if (!LOWER_WORDS_EXCLUDE.has(lowerK) || k === lowerK) {
    lowerMap.set(lowerK, v);
  }
  if (!reverseMap.has(v)) {
    reverseMap.set(v, k);
  }
}

for (const [oldZh, enKey] of Object.entries(legacyReverseSource)) {
  if (!reverseMap.has(oldZh)) {
    reverseMap.set(oldZh, enKey);
  }
}

const longEntries = Array.from(map.entries())
  .filter(([k, v]) => k.length > 15 && k.includes(' ') && k !== v && !v.includes(k))
  .sort((a, b) => b[0].length - a[0].length);

const longEntriesByLeadToken = new Map();
const miscLongEntries = [];
for (let i = 0; i < longEntries.length; i += 1) {
  const [k, v] = longEntries[i];
  const leadMatch = k.match(/^([A-Za-z0-9]+)(?=[^A-Za-z0-9])/);
  const record = [k, v, i];
  if (leadMatch && leadMatch[1].length <= 24) {
    const token = leadMatch[1].toLowerCase();
    let bucket = longEntriesByLeadToken.get(token);
    if (!bucket) {
      bucket = [];
      longEntriesByLeadToken.set(token, bucket);
    }
    bucket.push(record);
  } else {
    miscLongEntries.push(record);
  }
}

const i18nCache = window.__AGYPLUS_I18N_CACHE__ || {
  origTextMap: new WeakMap(),
  lastZhTextMap: new WeakMap(),
  origAttrMap: new WeakMap()
};
i18nCache.lastZhTextMap = new WeakMap();
i18nCache.runId = (i18nCache.runId || 0) + 1;
const currentRunId = i18nCache.runId;
window.__AGYPLUS_I18N_CACHE__ = i18nCache;
const { origTextMap, lastZhTextMap, origAttrMap } = i18nCache;

function norm(s) {
  if (!s) return '';
  return s
    .replace(/\s+/g, ' ')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .trim();
}

function isFilePathOrUri(s) {
  if (!s) return false;
  if (/^(?:Global|Workspace):\s*Installed in\s+/i.test(s)) return false;
  return (
    /^[a-zA-Z]:[\\/]/.test(s) ||
    /^[\\/~].*[\\/]/.test(s) ||
    /[\\/]SKILL\.md/i.test(s) ||
    /[\\/]\.gemini[\\/]/i.test(s) ||
    /^file:\/\//i.test(s)
  );
}

function isCodeOrEditor(node) {
  try {
    if (!node) return false;
    let el = node.nodeType === 1 ? node : node.parentElement;
    if (!el && typeof node.getRootNode === 'function') {
      el = node.getRootNode().host || null;
    }
    if (!el) return false;
    if (el.isContentEditable) return true;
    if (node.nodeType === 3 && el) {
      if (el.tagName === 'TEXTAREA') return true;
      if (el.tagName === 'OPTION' && !el.hasAttribute('value')) return true;
    }
    const active = document.activeElement;
    if (
      active &&
      (active.isContentEditable ||
        active.tagName === 'INPUT' ||
        active.tagName === 'TEXTAREA' ||
        (active.getAttribute && active.getAttribute('data-lexical-editor') === 'true')) &&
      (active === el || active.contains(el))
    ) {
      return true;
    }
    while (el) {
      if (el.isContentEditable) return true;
      if (typeof el.closest === 'function' && el.closest(CODE_ISOLATION_SELECTOR)) {
        return true;
      }
      const root = typeof el.getRootNode === 'function' ? el.getRootNode() : null;
      el = root && root.host ? root.host : null;
    }
    return false;
  } catch {
    return false;
  }
}

function translateWithShortcut(val) {
  if (!val) return null;
  const match = val.match(
    /^(.+?)\s*\(((?:Ctrl|Cmd|Alt|Shift|⌘|⌥|⇧|⌃)\+?[^)]*|Enter|Escape|Esc|Space|Tab|Backspace|Delete|⏎|Aa|ab|\.\*|-|0|[a-zA-Z0-9])\)$/i
  );
  if (match) {
    const prefix = match[1].trim();
    const normPref = norm(prefix);
    const lowerPref = normPref.toLowerCase();
    const transPref = map.get(normPref) || lowerMap.get(lowerPref) || null;
    if (transPref) {
      return transPref + ' (' + match[2] + ')';
    }
  }
  return null;
}

function formatUsageDuration(value) {
  const text = value.trim();
  const tokens =
    /([0-9]+(?:\.[0-9]+)?)\s*(years?|yr|months?|mo|weeks?|w|days?|d|hours?|h|minutes?|min|m|seconds?|sec|s)(?![a-z])/gi;
  const parts = [];
  let end = 0;
  for (const match of text.matchAll(tokens)) {
    const gap = text.slice(end, match.index);
    if (!/^[\s,]*$/.test(gap) && !(end === 0 && gap.trim() === '<')) return null;
    const unit = match[2].toLowerCase();
    const name = /^(year|yr)/.test(unit)
      ? '年'
      : /^(month|mo)/.test(unit)
      ? '个月'
      : /^(week|w)/.test(unit)
      ? '周'
      : /^(day|d)/.test(unit)
      ? '天'
      : /^(hour|h)/.test(unit)
      ? '小时'
      : /^(minute|min|m)$/.test(unit) || /^minutes$/.test(unit)
      ? '分钟'
      : '秒';
    parts.push((end === 0 && gap.trim() === '<' ? '<' : '') + match[1] + ' ' + name);
    end = match.index + match[0].length;
  }
  return parts.length && !text.slice(end).trim() ? parts.join(' ') : null;
}

function translateSubTerm(s) {
  if (!s) return s;
  const n = norm(s);
  return map.get(n) || lowerMap.get(n.toLowerCase()) || s;
}

function translateUsageLimitPhrase(text) {
  const trimmed = text.trim();
  if (/^daily\s+limit$/i.test(trimmed)) return '每日限额';
  if (/^weekly\s+limit$/i.test(trimmed)) return map.get('Weekly limit') || '周限额';
  const limit = trimmed.match(/^([0-9]+)(?:[- ]*(s|sec|seconds?|m|min|minutes?|h|hr|hours?|d|days?|w|weeks?))\s+limit$/i);
  if (!limit) return null;
  const u = limit[2].toLowerCase();
  const unitZh = /^w/.test(u)
    ? '周'
    : /^d/.test(u)
    ? '天'
    : /^h/.test(u)
    ? '小时'
    : /^m/.test(u)
    ? '分钟'
    : '秒';
  return `${limit[1]} ${unitZh}限额`;
}

function translateUsageResetPhrase(text) {
  const reset = text.trim().match(/^(?:Resets|Refreshes)\s+in\s+(.+)$/i);
  if (!reset) return null;
  const rawDur = reset[1].trim().replace(/\.$/, '');
  if (/^(?:less than a minute|<\s*1\s*m(?:in(?:ute)?s?)?)$/i.test(rawDur)) {
    return '不到 1 分钟后重置';
  }
  const duration = formatUsageDuration(rawDur);
  return duration ? duration + ' 后重置' : null;
}

function translateUsageText(value) {
  const combined = value.match(/^(.+?),\s*((?:resets|refreshes)\s+in\s+.+)$/i);
  if (combined) {
    const leftZh = translateUsageLimitPhrase(combined[1]);
    const rightZh = translateUsageResetPhrase(combined[2]);
    if (leftZh && rightZh) return `${leftZh}，${rightZh}`;
  }
  const limitOnly = translateUsageLimitPhrase(value);
  if (limitOnly && !/^(?:daily|weekly)\s+limit$/i.test(value.trim())) return limitOnly;
  const remaining = value.match(/^([0-9]+(?:\.[0-9]+)?\s*%|%)\s+left$/i);
  if (remaining) return remaining[1] + ' 剩余';
  const resetOnly = translateUsageResetPhrase(value);
  if (resetOnly) return resetOnly;
  const quotaDesc = value.match(
    /^You (?:have )?(used some of|used all of|reached|not used any of|haven't used any of) your (weekly|5-hour|five-hour|daily) limit(?:,\s*it will fully refresh in\s+(.+?))?\.?$/i
  );
  if (quotaDesc) {
    const stateRaw = quotaDesc[1].toLowerCase();
    const stateZh =
      stateRaw === 'used some of'
        ? '已使用部分'
        : stateRaw === 'used all of'
        ? '已用尽'
        : stateRaw === 'reached'
        ? '已达到'
        : '尚未使用任何';
    const periodRaw = quotaDesc[2].toLowerCase();
    const periodZh =
      periodRaw === 'weekly'
        ? '每周限额'
        : periodRaw === 'daily'
        ? '每日限额'
        : '5 小时限额';
    if (!quotaDesc[3]) {
      return `您${stateZh}${periodZh}。`;
    }
    const durRaw = quotaDesc[3].trim().replace(/\.$/, '');
    const durZh = /^(?:less than a minute|<\s*1\s*m(?:in(?:ute)?s?)?)$/i.test(durRaw)
      ? '不到 1 分钟'
      : formatUsageDuration(durRaw) || durRaw;
    return `您${stateZh}${periodZh}，将在 ${durZh} 后完全刷新。`;
  }
  return null;
}

const PERMISSION_TARGET_ZH = {
  'read access to this path': '读取此路径',
  'write access to this path': '写入此路径',
  'reading this url': '读取此 URL',
  'executing actions on this url': '在此 URL 上执行操作',
  'browser downloads from this site': '从此站点通过浏览器下载文件',
  'running this command': '运行此命令',
  'running this command outside the sandbox': '在沙盒外运行此命令',
  'using this mcp tool': '使用此 MCP 工具',
  'a one-time administrator (uac) elevation': '一次性管理员 (UAC) 提权',
  'access to this resource': '访问此资源'
};

function translateDynamicString(valNorm, node) {
  if (!valNorm || isFilePathOrUri(valNorm)) return null;
  if (/^\/[a-z][a-z0-9_:-]*$/.test(valNorm)) return null;
  if (node) {
    const el = node.nodeType === 1 ? node : node.parentElement;
    if (el && typeof el.closest === 'function') {
      if (
        (el.closest('[data-testid="menu-option-label"]') &&
          !el.closest('[data-testid="menu-category-row"]') &&
          !/^(?:Sign in to |Reconnect |Authentication required$)/i.test(valNorm)) ||
        el.closest('[data-mention-menu] [data-testid="hover-card-title"]')
      ) {
        return null;
      }
    }
  }
  const valLower = valNorm.toLowerCase();

  if (valLower === 'yet' && node && node.parentElement && node.parentElement.closest('[data-testid="sidecar-list-empty"]')) {
    return '';
  }
  if (valLower === 'new' && node && node.parentElement && node.parentElement.closest('[data-testid="sidecar-new-button"]')) {
    return '新建';
  }
  if (valNorm === 'Type' && node && node.parentElement && node.parentElement.querySelector('code')) {
    return '输入';
  }
  if (valLower === 'of' && node && node.parentElement && node.parentElement.closest('[data-testid="context-usage-panel"]')) {
    return '/';
  }
  if (node && node.parentElement && typeof node.parentElement.closest === 'function') {
    if (
      (valLower === 'comment' || valLower === 'comments') &&
      node.parentElement.closest('[data-testid="aux-pane-floating-composer-comment-badge"]')
    ) {
      return '条评论';
    }
    if (
      valLower === 'attached' &&
      node.parentElement.closest('[data-testid="aux-pane-floating-composer-attachment-badge"]')
    ) {
      return '个附件';
    }
  }

  const usageTrans = translateUsageText(valNorm);
  if (usageTrans) return usageTrans;
  const shortcutTrans = translateWithShortcut(valNorm);
  if (shortcutTrans) return shortcutTrans;
  if (map.has(valNorm)) return map.get(valNorm);
  if (lowerMap.has(valLower)) return lowerMap.get(valLower);

  let m;
  if ((m = valNorm.match(/^Select Sidebar Item\s+(\d+)$/i))) {
    return `选中侧边栏第 ${m[1]} 项`;
  }
  if ((m = valNorm.match(/^((?:Ctrl|Cmd|Alt)\+Enter|Enter|[⌘⌥]?⏎)\s+Sends immediately$/i))) {
    return `${m[1]} 立即发送`;
  }
  if ((m = valNorm.match(/^((?:Ctrl|Cmd|Alt)\+Enter|Enter|[⌘⌥]?⏎)\s+Queues after the turn$/i))) {
    return `${m[1]} 当前回合结束后发送`;
  }
  if ((m = valNorm.match(/^((?:Ctrl|Cmd|Alt)\+Enter|Enter|[⌘⌥]?⏎)\s+On empty prompt,\s*sends next in queue$/i))) {
    return `${m[1]} 输入框为空时发送下一条排队消息`;
  }
  if ((m = valNorm.match(/^Send now:\s*(.+)$/i))) {
    return `立即发送：${m[1]}`;
  }
  if ((m = valNorm.match(/^(\d+)\s+of\s+(\d+)\s+tasks?\s+done$/i))) {
    return `已完成 ${m[1]} / ${m[2]} 项任务`;
  }
  if ((m = valNorm.match(/^(\d+)\s+of\s+(\d+)\s+done$/i))) {
    return `已完成 ${m[1]} / ${m[2]}`;
  }
  if ((m = valNorm.match(/^(\d+)\s+posts?\s+over\s+(.+)$/i))) {
    return `共 ${m[1]} 条发言 · 历时 ${m[2]}`;
  }
  if (
    ctx.isSidecarI18n ||
    window.__AGYPLUS_SIDECAR_I18N__ ||
    /^(?:plugin|sidecar):/i.test((typeof location !== 'undefined' && location.protocol) || '')
  ) {
    if ((m = valNorm.match(/^(\d+)\s+of\s+(\d+)$/i))) {
      return `${m[1]} / ${m[2]}`;
    }
    if ((m = valNorm.match(/^From\s+(.+)$/))) {
      return `来自 ${m[1]}`;
    }
    if ((m = valNorm.match(/^To\s+(.+)$/))) {
      return `发给 ${m[1]}`;
    }
    if ((m = valNorm.match(/^(.+?)\s*\(you\)$/i))) {
      return `${m[1]}（你）`;
    }
    if ((m = valNorm.match(/^(\d+)\s+posts?$/i))) {
      return `${m[1]} 条发言`;
    }
    if ((m = valNorm.match(/^over\s+(.+)$/i))) {
      const dur = m[1]
        .replace(/(\d+)\s*d/gi, '$1天')
        .replace(/(\d+)\s*h/gi, '$1小时')
        .replace(/(\d+)\s*m/gi, '$1分')
        .replace(/(\d+)\s*s/gi, '$1秒');
      return `历时 ${dur}`;
    }
    if ((m = valNorm.match(/^Go to\s+#(\d+)\s+on the Board$/i))) {
      return `在看板中跳至 #${m[1]}`;
    }
    if ((m = valNorm.match(/^Go to\s+#(\d+)(?:\s+\((.+)\))?$/i))) {
      return `跳至 #${m[1]}${m[2] ? ` (${m[2]})` : ''}`;
    }
    if ((m = valNorm.match(/^Latest action:\s*(.+)$/i))) {
      return `最近操作：${m[1]}`;
    }
    if ((m = valNorm.match(/^Thinking:\s*(.+)$/i))) {
      return `思考中：${m[1]}`;
    }
    if ((m = valNorm.match(/^Waiting on\s+(@?\S+)$/i))) {
      return `等待 ${m[1]}`;
    }
    if ((m = valNorm.match(/^Working for\s+(@?\S+)$/i))) {
      return `为 ${m[1]} 工作中`;
    }
    if ((m = valNorm.match(/^last seen\s+(\d+)([mhd])\s+ago$/i))) {
      const u = m[2].toLowerCase() === 'd' ? '天' : m[2].toLowerCase() === 'h' ? '小时' : '分钟';
      return `上次活跃于 ${m[1]} ${u}前`;
    }
    if ((m = valNorm.match(/^(\d+)\s+waiting on\s+(@?\S+)$/i))) {
      return `${m[1]} 项等待 ${m[2]}`;
    }
    if ((m = valNorm.match(/^(\d+)\s+stuck$/i))) {
      return `${m[1]} 项停滞`;
    }
    if ((m = valNorm.match(/^(\d+)\s+bees?$/i))) {
      return `${m[1]} 位成员`;
    }
    if ((m = valNorm.match(/^Everyone in\s+(#\S+)$/i))) {
      return `${m[1]} 全体成员`;
    }
    if ((m = valNorm.match(/^Posted in\s+(#\S+);\s*click to show only\s+(#\S+)$/i))) {
      return `发布于 ${m[1]}；点击仅看 ${m[2]}`;
    }
    if ((m = valNorm.match(/^Exporting\s+(.+?)(\.\.\.|…)?$/i))) {
      return `正在导出 ${m[1]}...`;
    }
    if ((m = valNorm.match(/^Rendering\s+(.+?)(\.\.\.|…)?$/i))) {
      return `正在渲染 ${m[1]}...`;
    }
    if ((m = valNorm.match(/^Download\s+(.+\.gif)$/i))) {
      return `下载 ${m[1]}`;
    }
    if (/(?:Click to hide from the board|Click to show on the board|Click to open conversation)$/i.test(valNorm)) {
      return valNorm
        .replace(/\s*\(you\)/gi, '（你）')
        .replace(/·\s*worker\b/gi, '· 成员')
        .replace(/·\s*coordinator\b/gi, '· 协调者')
        .replace(/·\s*monitor\b/gi, '· 监控器')
        .replace(/·\s*Active\b/g, '· 活跃')
        .replace(/·\s*Working\b/g, '· 工作中')
        .replace(/·\s*Waiting\b/g, '· 待命中')
        .replace(/·\s*Killed\b/g, '· 已结束')
        .replace(/·\s*Stopped\b/g, '· 已停止')
        .replace(/(\d+)\s+posts?\b/gi, '$1 条发言')
        .replace(/(\d+)\s+steps?\b/gi, '$1 步')
        .replace(/(\d+)\s+unread\b/gi, '$1 条未读')
        .replace(/Click to hide from the board$/i, '点击在看板中隐藏')
        .replace(/Click to show on the board$/i, '点击在看板中显示')
        .replace(/Click to open conversation$/i, '点击打开对话');
    }
  }
  if ((m = valNorm.match(/^Board\s+(\d+)$/i))) {
    return `看板 ${m[1]}`;
  }
  if ((m = valNorm.match(/^Members\s+(\d+)$/i))) {
    return `成员 ${m[1]}`;
  }
  if ((m = valNorm.match(/^Context window about (\d+(?:\.\d+)?%?) full,\s*compacted since the last response$/i))) {
    return `上下文窗口约已用 ${m[1]}，自上次回复后已压缩`;
  }
  if ((m = valNorm.match(/^Context window (\d+(?:\.\d+)?%?) full$/i))) return `上下文窗口已用 ${m[1]}`;
  if ((m = valNorm.match(/^Model unavailable,\s*retrying(?:\s+in\s+(\d+)\s*s)?(?:\s*\(attempt\s+(\d+)\s*\/\s*(\d+)\))?$/i))) {
    const attemptPart = m[2] && m[3] ? ` (第 ${m[2]}/${m[3]} 次)` : '';
    return m[1]
      ? `模型暂不可用，${m[1]} 秒后重试${attemptPart}`
      : `模型暂不可用，正在重试${attemptPart}`;
  }
  if ((m = valNorm.match(/^(\d+(?:\.\d+)?%?)\s+of the context window used$/i))) return `已使用 ${m[1]} 的上下文窗口`;
  if ((m = valNorm.match(/^Select model,\s*current:\s*(.+?)\.\s+(.+)$/i))) {
    const suffixZh = translateDynamicString(m[2], node) || m[2];
    return `选择模型，当前：${m[1]}。${suffixZh}`;
  }
  if ((m = valNorm.match(/^Select model,\s*current:\s*(.+)$/i))) return `选择模型，当前：${m[1]}`;
  if ((m = valNorm.match(/^Select project,\s*current:\s*(.+)$/i))) return `选择项目，当前：${m[1]}`;
  if ((m = valNorm.match(/^Select harnesses,\s*current:\s*(.+)$/i))) return `选择执行环境，当前：${m[1]}`;
  if ((m = valNorm.match(/^Where the agent runs,\s*current:\s*(.+)$/i))) return `智能体运行位置，当前：${m[1]}`;
  if ((m = valNorm.match(/^(?:Agent permissions? preset selector|智能体权限预设选择器),\s*current:\s*(.+)$/i))) {
    return `智能体权限预设选择器，当前：${translateSubTerm(m[1])}`;
  }
  if ((m = valNorm.match(/^Agent permissions? preset:\s*(.+?),\s*(.+)$/i))) {
    return `智能体权限预设：${translateSubTerm(m[1])}，${translateSubTerm(m[2])}`;
  }
  if ((m = valNorm.match(/^Branch,\s*current:\s*(.+)$/i))) return `分支，当前：${m[1]}`;
  if ((m = valNorm.match(/^(?:Go to turn|Turn)\s+(\d+)\s+of\s+(\d+)$/i))) return `第 ${m[1]} / ${m[2]} 轮`;
  if ((m = valNorm.match(/^Question\s+(\d+)\s+of\s+(\d+)$/i))) return `第 ${m[1]} / ${m[2]} 个问题`;
  if ((m = valNorm.match(/^(?:Load older messages|加载更早的消息),\s*showing\s+(\d+)\s+of\s+(\d+)$/i))) {
    return `加载更早的消息（当前显示 ${m[1]} / ${m[2]}）`;
  }
  if ((m = valNorm.match(/^(?:No more older messages|没有更早的消息了?),\s*showing\s+(\d+)\s+of\s+(\d+)$/i))) {
    return `没有更早的消息了（当前显示 ${m[1]} / ${m[2]}）`;
  }
  if ((m = valNorm.match(/^(\d+)\s+Side Questions?$/i))) return `${m[1]} 个旁路提问`;
  if ((m = valNorm.match(/^View\s+(\d+)\s+side questions?$/i))) return `查看 ${m[1]} 个旁路提问`;
  if ((m = valNorm.match(/^Sort and filter conversations\s*\((\d+)\s+active\)$/i))) return `排序与筛选会话（已启用 ${m[1]} 项）`;
  if ((m = valNorm.match(/^Shortcut\s+(.+?)\s+for\s+(.+)$/i))) return `${translateSubTerm(m[2])} 的快捷键 ${m[1]}`;
  if ((m = valNorm.match(/^Remove shortcut\s+(.+?)\s+for\s+(.+)$/i))) return `移除 ${translateSubTerm(m[2])} 的快捷键 ${m[1]}`;
  if ((m = valNorm.match(/^Add shortcut for\s+(.+)$/i))) return `为 ${translateSubTerm(m[1])} 添加快捷键`;
  if ((m = valNorm.match(/^Reset\s+(.+?)\s+to default$/i))) return `将 ${translateSubTerm(m[1])} 重置为默认值`;
  if ((m = valNorm.match(/^Recording shortcut for\s+(.+?)\.\s*Press keys to bind,\s*Enter to save,\s*Escape to cancel\.$/i))) {
    return `正在为 ${translateSubTerm(m[1])} 录制快捷键。请按下按键进行绑定，按 Enter 保存，按 Escape 取消。`;
  }
  if ((m = valNorm.match(/^Filter\s+(.+?):\s*(.+)$/i))) return `筛选 ${translateSubTerm(m[1])}：${translateSubTerm(m[2])}`;
  if ((m = valNorm.match(/^More (?:actions )?for\s+(.+)$/i))) return `${translateSubTerm(m[1])} 的更多操作`;
  if ((m = valNorm.match(/^Details for\s+(.+)$/i))) return `${m[1]} 的详情`;
  if ((m = valNorm.match(/^Global:\s*Installed in\s+(.+)$/i))) return `全局：安装于 ${m[1]}`;
  if ((m = valNorm.match(/^Workspace:\s*Installed in\s+(.+)$/i))) return `工作区：安装于 ${m[1]}`;
  if ((m = valNorm.match(/^Plugins in\s+(.+)$/i))) return `${translateSubTerm(m[1])} 中的插件`;
  if ((m = valNorm.match(/^See more in\s+(.+)$/i))) return `在“${translateSubTerm(m[1])}”中查看更多`;
  if ((m = valNorm.match(/^Opens external link:\s*(.+)$/i))) return `打开外部链接：${m[1]}`;
  if ((m = valNorm.match(/^Install\s+(.+)$/i))) return `安装 ${translateSubTerm(m[1])}`;
  if ((m = valNorm.match(/^Add\s+(.+)$/i))) return `添加 ${translateSubTerm(m[1])}`;
  if ((m = valNorm.match(/^Close\s+(.+)$/i))) return `关闭 ${translateSubTerm(m[1])}`;
  if ((m = valNorm.match(/^Toggle\s+(.+)$/i))) return `切换 ${translateSubTerm(m[1])}`;
  if ((m = valNorm.match(/^Reset\s+(\d+)\s+overrides?$/i))) return `重置 ${m[1]} 项覆盖配置`;
  if ((m = valNorm.match(/^gates\s+(.+?)(?:\s+\+(\d+)\s+more)?$/i))) {
    return m[2] ? `控制 ${m[1]} 等另外 ${m[2]} 项` : `控制 ${m[1]}`;
  }
  if ((m = valNorm.match(/^Stop\s+(\d+)\s+selected$/i))) return `停止所选的 ${m[1]} 项`;
  if ((m = valNorm.match(/^Stop\s+(\d+)\s+(tasks?|terminals?|items?)\??$/i))) {
    return `停止 ${m[1]} 项${/terminal/i.test(m[2]) ? '终端' : '任务'}？`;
  }
  if ((m = valNorm.match(/^Stop\s+(.+)$/i))) return `停止 ${translateSubTerm(m[1])}`;
  if ((m = valNorm.match(/^(\d+)\s+selected$/i))) return `已选择 ${m[1]} 项`;
  if ((m = valNorm.match(/^(\d+)\s+lines? added,\s*(\d+)\s+lines? removed$/i))) return `新增 ${m[1]} 行，删除 ${m[2]} 行`;
  if ((m = valNorm.match(/^(Fold|Unfold)\s+lines\s+(\d+)-(\d+)$/i))) {
    return `${/^fold$/i.test(m[1]) ? '折叠' : '展开'}第 ${m[2]}-${m[3]} 行`;
  }
  if ((m = valNorm.match(/^Send message\s+(Enter|⏎|\u23ce)$/i))) return `发送消息 ${m[1]}`;
  if ((m = valNorm.match(/^Queue message\s+(Enter|⏎|\u23ce)$/i))) return `排队发送消息 ${m[1]}`;
  if ((m = valNorm.match(/^Hi\s+(.+?),\s+what can we get done today\??$/i))) {
    return `嗨 ${m[1]}，今天有什么我们可以一起完成的？`;
  }
  if (/^What can we get done today\??$/i.test(valNorm)) return '今天有什么我们可以一起完成的？';
  if ((m = valNorm.match(/^(\d+)\s+tools?\s+enabled$/i))) return `${m[1]} 个工具已启用`;
  if ((m = valNorm.match(/^(\d+)\s+tools?\s+excluded$/i))) return `${m[1]} 个工具已排除`;
  if ((m = valNorm.match(/^(\d+)\s+tools$/i))) return `${m[1]} 个工具`;
  if ((m = valNorm.match(/^Show\s+(\d+)\s+more(\s+(results?|items?|commands?|options?))?(\.\.\.|…)?$/i))) {
    const type = m[3] || '';
    if (/result/i.test(type)) return `显示另外 ${m[1]} 个结果...`;
    if (/command/i.test(type)) return `显示另外 ${m[1]} 个命令...`;
    if (/item/i.test(type)) return `显示另外 ${m[1]} 个项目...`;
    if (/option/i.test(type)) return `显示另外 ${m[1]} 个选项...`;
    return `显示另外 ${m[1]} 个...`;
  }
  if ((m = valNorm.match(/^Show\s+(\d+)\s+breakdown(s)?$/i))) return `显示 ${m[1]} 项细目`;
  if (/^Hide\s+breakdown(s)?$/i.test(valNorm)) return '收起细目';
  if (/^Show\s+breakdown(s)?$/i.test(valNorm)) return '显示细目';
  if (/^Hide\s+tools$/i.test(valNorm)) return '收起工具';
  if ((m = valNorm.match(/^Expand\s*\((\d+)\)$/i))) return `展开 (${m[1]})`;
  if ((m = valNorm.match(/^See all\s*\((\d+)\)$/i))) return `显示全部 (${m[1]})`;
  if ((m = valNorm.match(/^(\d+)\s+tasks?\s+running$/i))) return `${m[1]} 个任务运行中`;
  if ((m = valNorm.match(/^(\d+)\s+subagents?\s+running$/i))) return `${m[1]} 个子智能体运行中`;
  if ((m = valNorm.match(/^(.+?)\s*[—–-]\s*restore split view$/i))) {
    const labelZh = translateDynamicString(m[1], node) || translateSubTerm(m[1]);
    return `${labelZh} — 恢复分屏视图`;
  }
  if ((m = valNorm.match(/^Reply in thread to\s+(.+)$/i))) return `在话题中回复 ${m[1]}`;
  if ((m = valNorm.match(/^Started voice chat\s*\u00b7\s*(.+)$/i))) return `开始语音通话 \u00b7 ${m[1]}`;
  if ((m = valNorm.match(/^Stopped voice chat\s*\u00b7\s*(.+)$/i))) return `结束语音通话 \u00b7 ${m[1]}`;
  if ((m = valNorm.match(/^Open\s+(Live transcript|Voice transcript),\s*(.+?)\.\s*Summarizing call$/i))) {
    const kindZh = /live/i.test(m[1]) ? '实时语音转写' : '语音通话记录';
    return `打开${kindZh}，${m[2]}。正在总结通话`;
  }
  if ((m = valNorm.match(/^Open\s+(Live transcript|Voice transcript),\s*(.+?)(?:\.\s*(.+))?$/i))) {
    const kindZh = /live/i.test(m[1]) ? '实时语音转写' : '语音通话记录';
    return m[3] ? `打开${kindZh}，${m[2]}。${m[3]}` : `打开${kindZh}，${m[2]}`;
  }
  if ((m = valNorm.match(/^(.+?)\s+needs?\s+the terminal sandbox,\s*which isn't available on this host\.?$/i))) {
    return `${m[1]} 需要终端沙盒，但当前主机不可用。`;
  }
  if ((m = valNorm.match(/^No settings match\s+(.+)$/i))) return `未找到匹配 ${m[1]} 的设置`;
  if ((m = valNorm.match(/^Show in Sidebar\s*\((\d+)\/(\d+)\)$/i))) return `在侧边栏显示 (${m[1]}/${m[2]})`;
  if ((m = valNorm.match(/^Hide non-admin\s*\((\d+)\)$/i))) return `隐藏非管理员 (${m[1]})`;
  if ((m = valNorm.match(/^Show all\s*\((\d+)\s+hidden\)$/i))) return `显示全部（已隐藏 ${m[1]} 项）`;
  if ((m = valNorm.match(/^Resume\s+(\d+)\s+comment\s+drafts?$/i))) return `继续编辑 ${m[1]} 条评论草稿`;
  if ((m = valNorm.match(/^Forked from\s+(.+)$/i))) return `分叉自 ${m[1]}`;
  if ((m = valNorm.match(/^Updated\s+(.+)$/i))) return `更新于 ${m[1]}`;
  if ((m = valNorm.match(/^Marked\s+(\d+)\s+conversations?\s+as\s+read$/i))) return `已将 ${m[1]} 个会话标为已读`;
  if ((m = valNorm.match(/^(\d+)\s+unread\s+conversations?$/i))) return `${m[1]} 个未读会话已在上方展示`;
  if ((m = valNorm.match(/^(?:\+\s*)?See\s+(\d+)\s+more(?:\s+(.+))?$/i))) {
    return (/^\+/.test(valNorm) ? '+ ' : '') + `展开另外 ${m[1]} 项`;
  }
  if ((m = valNorm.match(/^Available AI Credits:\s*(\d+)$/i))) return `可用 AI 额度: ${m[1]}`;
  if ((m = valNorm.match(/^Version\s+([\d.]+)$/i))) return `版本 ${m[1]}`;
  if ((m = valNorm.match(/^(Rules|Skills|Mcp Tools):\s*([\d,]+)\s+tokens$/i))) {
    const kindMap = { Rules: '规则', Skills: '技能', 'Mcp Tools': 'MCP 工具' };
    return `${kindMap[m[1]] || m[1]}：${m[2]} Token`;
  }
  if ((m = valNorm.match(/^(Thought|Thinking|Worked) for\s+(.+)$/i))) {
    const vZh = /^Thought/i.test(m[1]) ? '已思考 ' : /^Thinking/i.test(m[1]) ? '正在思考 ' : '已工作 ';
    const dZh = m[2]
      .trim()
      .replace(/(\d+)\s*h(?:ours?|r)?/gi, '$1 小时')
      .replace(/(\d+)\s*m(?:inutes?|in)?/gi, '$1 分钟')
      .replace(/(\d+)\s*s(?:econds?|ec)?/gi, '$1 秒');
    return vZh + dZh;
  }
  if ((m = valNorm.match(/^(\d+)(s|m|h|d|w|mo|yr)\s+ago$/i))) {
    const uMap = { s: '秒前', m: '分钟前', h: '小时前', d: '天前', w: '周前', mo: '个月前', yr: '年前' };
    return m[1] + (uMap[m[2].toLowerCase()] || m[2]);
  }
  if (/^just now$/i.test(valNorm)) return '刚刚';
  if ((m = valNorm.match(/^(Minimal|Low|Medium|High|Extra High|XHigh|Extra|Max)\s*\u00b7\s*(.+)$/i))) {
    return `${translateSubTerm(m[1])} \u00b7 ${m[2]}`;
  }
  if ((m = valNorm.match(/^((?:Gemini|Claude|GPT-OSS)[^()]*?)\s+(\(?(?:Extra High|XHigh|Minimal|Low|Medium|High|Extra|Max)\)?)$/i))) {
    const rawEffort = m[2];
    const hasParen = rawEffort.startsWith('(') && rawEffort.endsWith(')');
    const coreEffort = hasParen ? rawEffort.slice(1, -1) : rawEffort;
    const effZh = translateSubTerm(coreEffort);
    if (effZh && effZh !== coreEffort) {
      return `${m[1]} ${hasParen ? `(${effZh})` : effZh}`;
    }
  }
  const formatEnDateZh = (rawDate) => {
    const monthMap = {
      jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3,
      apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
      aug: 8, august: 8, sep: 9, sept: 9, september: 9,
      oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
    };
    const dm = String(rawDate || '').trim().match(/^([A-Za-z]+)\.?\s+(\d{1,2})(?:,\s*(\d{4}))?$/);
    if (!dm) return String(rawDate || '').trim();
    const mon = monthMap[dm[1].toLowerCase()];
    if (!mon) return String(rawDate || '').trim();
    return dm[3] ? `${dm[3]} 年 ${mon} 月 ${dm[2]} 日` : `${mon} 月 ${dm[2]} 日`;
  };
  if ((m = valNorm.match(/^(.+?)(?:\.\s*|\s+)Leaving on\s+([A-Za-z]+\.?\s+\d{1,2}(?:,\s*\d{4})?)\.?$/i))) {
    const baseRaw = m[1].trim().replace(/\.$/, '');
    const baseZh = translateDynamicString(baseRaw, node) || baseRaw;
    const baseClean = baseZh.replace(/[。.]$/, '');
    return `${baseClean}。将于 ${formatEnDateZh(m[2])} 下线。`;
  }
  if ((m = valNorm.match(/^Leaving on\s+([A-Za-z]+\.?\s+\d{1,2}(?:,\s*\d{4})?)\.?$/i))) {
    return `将于 ${formatEnDateZh(m[1])} 下线。`;
  }
  if ((m = valNorm.match(/^Use\s+(.+?)\s+for better quality with lower quota usage\.?$/i))) {
    return `改用 ${m[1]} 可获得更高质量且消耗更低配额`;
  }
  if ((m = valNorm.match(/^(\S+)\s+that may offload routine steps to\s+(\S+)\.\s*Same\s+\S+-level quality,\s*fewer tokens used\.$/i))) {
    return `以 ${m[1]} 为主，可将常规步骤分流至 ${m[2]}；保持 ${m[1]} 同等质量，消耗更少 Token。`;
  }
  if ((m = valNorm.match(/^Models within this group:\s*(.+)$/i))) {
    return `该分组包含的模型：${m[1]}`;
  }
  if ((m = valNorm.match(/^Introducing\s+(Gemini\s+\S+(?:\s+\S+)?|Claude\s+\S+(?:\s+\S+)?|Orchestrator(?:\s*\([^)]+\))?)$/i))) {
    return `全新推出 ${m[1]}`;
  }
  if ((m = valNorm.match(/^(\d+)\s+models\s+selected$/i))) return `已选择 ${m[1]} 个模型`;
  if ((m = valNorm.match(/^Select model with\s+(.+)$/i))) return `使用 ${m[1]} 选择模型`;
  if ((m = valNorm.match(/^(.+?)\s+will be removed from Antigravity on\s+(.+?)\.?$/i))) {
    return `${m[1]} 将于 ${formatEnDateZh(m[2])} 从 Antigravity 下线。`;
  }
  if ((m = valNorm.match(/^([A-Za-z]+),\s*voice\s+(\d+)\s+of\s+(\d+)$/i))) {
    return `${m[1]}，第 ${m[2]} / ${m[3]} 个音色`;
  }
  if ((m = valNorm.match(/^Use\s+(Fola|Arlo|Cleo|Finn|Gero|Lora|Neno|Olin|Tari)$/))) {
    return `使用 ${m[1]}`;
  }
  if ((m = valNorm.match(/^Voice speed,\s*(.+)$/i))) return `语速，${m[1]}`;
  if ((m = valNorm.match(/^(Mute|Unmute)\s+(.+)$/i))) {
    return `${/^mute$/i.test(m[1]) ? '静音' : '取消静音'} ${translateSubTerm(m[2])}`;
  }
  if ((m = valNorm.match(/^(\d+)\s+calls?\s*\u00b7\s*([\d.]+\s*MB)$/i))) return `${m[1]} 通通话 \u00b7 ${m[2]}`;
  if ((m = valNorm.match(/^Deleted\s+(\d+)\s+recordings?\s*\(([\d.]+\s*MB)\)$/i))) {
    return `已删除 ${m[1]} 条录音（${m[2]}）`;
  }
  if ((m = valNorm.match(/^This deletes\s+(\d+)\s+call recordings?\s*\(([\d.]+\s*MB)\)\s+from your machine\.\s*You can't undo this\.$/i))) {
    return `这将从您的设备删除 ${m[1]} 条通话录音（${m[2]}），此操作无法撤销。`;
  }
  if ((m = valNorm.match(/^Save rule to always allow\s+(.+)\?$/i))) {
    const tZh = PERMISSION_TARGET_ZH[m[1].trim().toLowerCase()];
    return tZh ? `保存规则以始终允许${tZh}吗？` : `保存规则以始终允许 ${m[1]} 吗？`;
  }
  if ((m = valNorm.match(/^Allow\s+(.+)\?$/i))) {
    const tZh = PERMISSION_TARGET_ZH[m[1].trim().toLowerCase()];
    return tZh ? `允许${tZh}吗？` : `允许 ${m[1]} 吗？`;
  }
  if ((m = valNorm.match(/^Requesting permission to\s+(read|write|run \(unsandboxed\)|run|use|download from|grant administrator access for|access)\s+(.+)$/i))) {
    const actMap = {
      read: '读取',
      write: '写入',
      run: '运行',
      'run (unsandboxed)': '在沙盒外运行',
      use: '使用',
      'download from': '从此来源下载',
      'grant administrator access for': '授予管理员权限给',
      access: '访问'
    };
    return `正在请求权限以${actMap[m[1].toLowerCase()] || '访问'} ${m[2]}`;
  }
  if ((m = valNorm.match(/^Agent needs permission to act on\s+(.+)$/i))) return `智能体需要权限才能操作 ${m[1]}`;
  if ((m = valNorm.match(/^Yes,\s*allow downloads from\s+(.+?)\s+for this run$/i))) return `是，本次运行允许从 ${m[1]} 下载`;
  if ((m = valNorm.match(/^Yes,\s*allow downloads from\s+(.+?)\s+in this conversation$/i))) return `是，在当前对话中允许从 ${m[1]} 下载`;
  if ((m = valNorm.match(/^Yes,\s*always allow downloads from\s+(.+)$/i))) return `是，始终允许从 ${m[1]} 下载`;
  if ((m = valNorm.match(/^Yes,\s*save rule for\s+'(.+?)'\s+in this conversation$/i))) return `是，在当前对话中为 '${m[1]}' 保存规则`;
  if ((m = valNorm.match(/^Yes,\s*save rule for\s+'(.+?)'\s+globally$/i))) return `是，为 '${m[1]}' 保存全局规则`;
  if ((m = valNorm.match(/^Yes,\s*and always allow\s+'(.+?)'\s+in this conversation$/i))) return `是，并在当前对话中始终允许 '${m[1]}'`;
  if ((m = valNorm.match(/^Yes,\s*and always allow\s+'(.+?)'$/i))) return `是，并始终允许 '${m[1]}'`;
  if ((m = valNorm.match(/^Yes,\s*allow\s+(.+?)\s+in this conversation$/i))) return `是，在当前对话中允许 ${m[1]}`;
  if ((m = valNorm.match(/^Yes,\s*always allow\s+(.+)$/i))) return `是，始终允许 ${m[1]}`;
  if ((m = valNorm.match(/^Conflicts with your configured Ask permission:\s*(.+)$/i))) return `与您配置的询问权限规则冲突：${m[1]}`;
  if ((m = valNorm.match(/^Requires manual confirmation:\s*(.+)$/i))) return `需要手动确认：${m[1]}`;
  if ((m = valNorm.match(/^Failed to save cloud permission settings:\s*(.+)$/i))) return `保存云端权限设置失败：${m[1]}`;
  if ((m = valNorm.match(/^(\d+)\s+projects$/i))) return `${m[1]} 个项目`;
  if ((m = valNorm.match(/^(\d+)\s+tools?\s+disabled$/i))) return `${m[1]} 个工具已禁用`;
  if ((m = valNorm.match(/^(Enable|Disable)\s+(.+?)\s+tool for\s+(.+)$/i))) {
    return `为 ${m[3]} ${/^enable$/i.test(m[1]) ? '启用' : '禁用'} ${m[2]} 工具`;
  }
  if ((m = valNorm.match(/^Auth code for\s+(.+)$/i))) return `${m[1]} 的授权码`;
  if ((m = valNorm.match(/^Searching as\s+(.+)$/i))) return `正在以 ${m[1]} 身份搜索`;
  if ((m = valNorm.match(/^Sign in to\s+(.+)$/i))) return `登录 ${m[1]}`;
  if ((m = valNorm.match(/^Reconnect\s+(.+)$/i))) return `重新连接 ${m[1]}`;
  if ((m = valNorm.match(/^Unable to search\s+(@\S+)$/i))) return `无法搜索 ${m[1]}`;
  if ((m = valNorm.match(/^System default\s*\((.+)\)$/i))) return `系统默认（${m[1]}）`;
  if ((m = valNorm.match(/^No audio from\s+(.+)$/i))) return `未检测到来自 ${m[1]} 的音频`;
  if ((m = valNorm.match(/^Show\s+(\d+)\s+earlier steps?$/i))) return `显示前 ${m[1]} 个步骤`;
  if ((m = valNorm.match(/^(\d+)\s+browser steps?$/i))) return `${m[1]} 个浏览器步骤`;
  if ((m = valNorm.match(/^Start Best-of-(\d+)$/i))) return `启动 ${m[1]} 模型对比 (Best-of-${m[1]})`;
  if ((m = valNorm.match(/^Hey\s+(.+?),\s*what should we build today\?$/i))) return `你好 ${m[1]}，今天我们构建点什么？`;
  if ((m = valNorm.match(/^Welcome back,\s*(.+?)\.\s*Where should we pick up\?$/i))) return `欢迎回来，${m[1]}。我们从哪里继续？`;
  if ((m = valNorm.match(/^Good to see you,\s*(.+?)\.\s*What's next\?$/i))) return `很高兴见到你，${m[1]}。接下来做什么？`;
  if (
    /^(?:(Exploring|Explored|Editing|Edited|Running|Ran)\s+)?(\d+)\s+(files?|folders?|searches?|commands?|tasks?|pages?|browsers?|images?|actions?|artifacts?)(?:,\s*(?:(Exploring|Explored|Editing|Edited|Running|Ran)\s+)?(\d+)\s+(files?|folders?|searches?|commands?|tasks?|pages?|browsers?|images?|actions?|artifacts?))*$/i.test(
      valNorm
    )
  ) {
    const verbMap = {
      exploring: '正在探索',
      explored: '已探索',
      editing: '正在编辑',
      edited: '已编辑',
      running: '正在运行',
      ran: '已运行'
    };
    const nounMap = {
      file: '个文件', files: '个文件', folder: '个文件夹', folders: '个文件夹',
      search: '次搜索', searches: '次搜索', command: '个命令', commands: '个命令',
      task: '个任务', tasks: '个任务', page: '个网页', pages: '个网页',
      browser: '次浏览器操作', browsers: '次浏览器操作', image: '张图片', images: '张图片',
      action: '项操作', actions: '项操作', artifact: '个产物', artifacts: '个产物'
    };
    return valNorm
      .split(/\s*,\s*/)
      .map((part) => {
        const pm = part.match(
          /^(?:(Exploring|Explored|Editing|Edited|Running|Ran)\s+)?(\d+)\s+(files?|folders?|searches?|commands?|tasks?|pages?|browsers?|images?|actions?|artifacts?)$/i
        );
        if (!pm) return part;
        const v = pm[1] ? (verbMap[pm[1].toLowerCase()] || pm[1]) + ' ' : '';
        const n = nounMap[pm[3].toLowerCase()] || pm[3];
        return `${v}${pm[2]} ${n}`;
      })
      .join('，');
  }

  if (valNorm.length > 15 && valNorm.includes(' ')) {
    const isTruncated = (valNorm.endsWith('...') || valNorm.endsWith('…')) && valNorm.length >= 35;
    const cleanVal = isTruncated ? valNorm.replace(/(\.\.\.|…)$/, '').trim().toLowerCase() : '';
    const wordTokens = valNorm.toLowerCase().match(/[a-z0-9]+/g);
    let candidateBuckets = null;
    if (wordTokens && wordTokens.length > 0) {
      let seenTokens = null;
      for (let ti = 0; ti < wordTokens.length; ti += 1) {
        const tok = wordTokens[ti];
        const b = longEntriesByLeadToken.get(tok);
        if (!b) continue;
        if (!candidateBuckets) {
          candidateBuckets = [b];
          seenTokens = new Set([tok]);
        } else if (!seenTokens.has(tok)) {
          seenTokens.add(tok);
          candidateBuckets.push(b);
        }
      }
    }
    if (miscLongEntries.length > 0) {
      if (!candidateBuckets) candidateBuckets = [miscLongEntries];
      else candidateBuckets.push(miscLongEntries);
    }
    if (candidateBuckets) {
      let candidates;
      if (candidateBuckets.length === 1) {
        candidates = candidateBuckets[0];
      } else {
        candidates = [];
        for (let bi = 0; bi < candidateBuckets.length; bi += 1) {
          const arr = candidateBuckets[bi];
          for (let ai = 0; ai < arr.length; ai += 1) candidates.push(arr[ai]);
        }
        candidates.sort((a, b) => a[2] - b[2]);
      }
      for (let ci = 0; ci < candidates.length; ci += 1) {
        const [key, translated] = candidates[ci];
        if (key.length <= valNorm.length && valNorm.includes(key)) {
          return valNorm.split(key).join(translated);
        } else if (isTruncated && cleanVal.length >= 30 && key.toLowerCase().startsWith(cleanVal)) {
          return translated;
        }
      }
    }
  }

  void node;
  return null;
}

function translateContextMenuItems(items) {
  if (!Array.isArray(items)) return items;
  const isNativePreview = Boolean(ctx.state && ctx.state.nativePreviewMode);
  const isEn = isNativePreview || ctx.state.language === 'en-US';
  const filtered = isNativePreview
    ? items.filter((item) => !item || item.id !== 'agyplus-project-pin')
    : items;
  return filtered.map((item) => {
    if (!item || typeof item !== 'object') return item;
    const next = { ...item };
    if (typeof next.label === 'string') {
      let trimmed = norm(next.label);
      let isDefault = false;
      if (/\s*\((?:Default|默认)\)$/i.test(trimmed)) {
        trimmed = trimmed.replace(/\s*\((?:Default|默认)\)$/i, '').trim();
        isDefault = true;
      }
      if (isEn) {
        const en = reverseMap.get(trimmed);
        if (en) {
          next.label = isDefault ? `${en} (Default)` : en;
        }
      } else {
        const origEn = reverseMap.get(trimmed) || trimmed;
        const zh = translateDynamicString(origEn, null);
        if (zh) {
          next.label = isDefault ? `${zh} (默认)` : zh;
        }
      }
    }
    if (Array.isArray(next.submenu)) next.submenu = translateContextMenuItems(next.submenu);
    if (Array.isArray(next.items)) next.items = translateContextMenuItems(next.items);
    return next;
  });
}

ctx.translateContextMenuItems = translateContextMenuItems;

ctx.installContextMenuI18nHook = function installContextMenuI18nHook() {
  try {
    let ryaName = window.__AGYPLUS_CTX_MENU_BUILDER_NAME__;
    let origRya = window.__AGYPLUS_ORIG_CTX_MENU_BUILDER__;
    if (!origRya || !ryaName) {
      if (typeof ctx.resolveHostHooks === 'function') {
        const resolved = ctx.resolveHostHooks();
        if (resolved && resolved.RYa && typeof resolved.RYa.fn === 'function') {
          ryaName = resolved.RYa.name;
          origRya = resolved.RYa.fn;
        }
      }
      if (!origRya || !ryaName) {
        if (
          typeof window.RYa === 'function' &&
          !window.RYa.__agyplusWrapped &&
          Function.prototype.toString.call(window.RYa).includes('-sub')
        ) {
          ryaName = 'RYa';
          origRya = window.RYa;
        } else {
          for (const k of Object.getOwnPropertyNames(window)) {
            try {
              const v = window[k];
              if (typeof v === 'function' && !v.__agyplusWrapped) {
                const s = Function.prototype.toString.call(v);
                if (s.includes('-sub') && s.includes('.submenu=') && s.includes('accelerator:')) {
                  ryaName = k;
                  origRya = v;
                  break;
                }
              }
            } catch {}
          }
        }
      }
      if (ryaName && origRya) {
        window.__AGYPLUS_CTX_MENU_BUILDER_NAME__ = ryaName;
        window.__AGYPLUS_ORIG_CTX_MENU_BUILDER__ = origRya;
      }
    }
    if (ryaName && typeof origRya === 'function') {
      const wrappedRya = function agyplusNativeMenuBuilderWrapper(a, b, c) {
        const res = origRya.call(this, a, b, c);
        try {
          return translateContextMenuItems(res);
        } catch {
          return res;
        }
      };
      wrappedRya.__agyplusWrapped = true;
      window[ryaName] = wrappedRya;
    }
  } catch {}
};

if (!ctx.isSidecarI18n) {
  ctx.installContextMenuI18nHook();
}

function isIsolatedElementSelf(el) {
  if (!el || el.nodeType !== 1) return false;
  const tag = el.tagName;
  if (SKIP_TAGS.has(tag) || tag === 'DATALIST') return true;
  if (tag === 'OPTION' && !el.hasAttribute('value')) return true;
  if (el.isContentEditable) return true;
  if (typeof el.matches === 'function' && el.matches(CODE_ISOLATION_SELECTOR)) return true;
  return false;
}

function processTextNode(node, targetLang, skipIsolationCheck = false) {
  if (!node || node.nodeType !== 3) return;
  let origRec = origTextMap.get(node);
  if (typeof origRec === 'string') {
    origRec = { raw: origRec, origEn: origRec, lead: '', trail: '' };
    origTextMap.set(node, origRec);
  }

  const raw = node.nodeValue || '';
  if (!raw.trim()) {
    if (!origRec || !origRec.origEn) return;
  }

  const lastZh = lastZhTextMap.get(node);

  // Fast O(1) short-circuit to prevent MutationObserver microtask loops
  if (targetLang !== 'en-US' && lastZh !== undefined && lastZh === raw) return;
  if (raw && targetLang === 'en-US' && origRec && origRec.raw === raw) return;

  if (!skipIsolationCheck && isCodeOrEditor(node)) return;

  const valNorm = norm(raw);
  if (valNorm && isFilePathOrUri(valNorm)) return;

  if (valNorm && (!origRec || (raw !== lastZh && raw !== origRec.raw && !reverseMap.has(valNorm)))) {
    const leadMatch = raw.match(/^\s*/);
    const trailMatch = raw.match(/\s*$/);
    const lead = leadMatch ? leadMatch[0] : '';
    const trail = trailMatch ? trailMatch[0] : '';
    const origEn = reverseMap.has(valNorm) ? reverseMap.get(valNorm) : valNorm;
    origRec = {
      raw: reverseMap.has(valNorm) ? lead + origEn + trail : raw,
      origEn,
      lead,
      trail
    };
    origTextMap.set(node, origRec);
  }

  if (!origRec || !origRec.origEn) return;

  if (targetLang === 'en-US') {
    const restored = origRec.raw || origRec.origEn;
    if (node.nodeValue !== restored) {
      node.nodeValue = restored;
    }
    return;
  }

  const zhCore = translateDynamicString(origRec.origEn, node);
  if (zhCore !== null && zhCore !== origRec.origEn) {
    const nextVal = zhCore === '' ? '' : (origRec.lead || '') + zhCore.trim() + (origRec.trail || '');
    lastZhTextMap.set(node, nextVal);
    if (node.nodeValue !== nextVal) {
      node.nodeValue = nextVal;
    }
  } else {
    const fallbackVal = (origRec && (origRec.raw || origRec.origEn)) || raw;
    lastZhTextMap.set(node, fallbackVal);
    if (node.nodeValue !== fallbackVal) {
      node.nodeValue = fallbackVal;
    }
  }
}

function isIsolatedForAttrs(el) {
  if (!el || el.nodeType !== 1) return false;
  if ( typeof el.closest === 'function' ) {
    if (el.closest('[data-agyplus-ext], [translate="no"]:not(html), .notranslate, pre, code, .monaco-editor, .cm-editor, .xterm, [aria-label="File Viewer"]')) {
      return true;
    }
  }
  return false;
}

function processElementAttrs(el, targetLang, skipIsolationCheck = false) {
  if (!el || el.nodeType !== 1) return;
  if (SKIP_TAGS.has(el.tagName)) return;

  let attrBag = origAttrMap.get(el);
  let checkedIsolation = skipIsolationCheck;

  for (const attr of ['placeholder', 'title', 'aria-label']) {
    let rec = attrBag && attrBag[attr];
    if (typeof rec === 'string') {
      rec = { origRaw: rec, origEn: rec, lastZh: null };
      attrBag[attr] = rec;
    }

    let current = el.getAttribute(attr);
    if (current === 'undefined') current = '';
    if ((!current || !current.trim()) && (!rec || !rec.origEn)) continue;

    if (current && targetLang !== 'en-US' && rec && rec.runId === currentRunId && rec.lastZh === current) continue;
    if (current && targetLang === 'en-US' && rec && rec.origRaw === current) continue;

    if (!checkedIsolation) {
      if (isIsolatedForAttrs(el)) return;
      checkedIsolation = true;
    }

    const t = norm(current || '');
    if (t && isFilePathOrUri(t)) continue;

    if (!attrBag) {
      attrBag = {};
      origAttrMap.set(el, attrBag);
    }

    let entry = rec;
    if (t && (!entry || (current !== entry.lastZh && current !== entry.origRaw && !reverseMap.has(t)))) {
      const origEn = reverseMap.get(t) || t;
      entry = {
        origRaw: reverseMap.has(t) ? origEn : current,
        origEn,
        lastZh: null
      };
      attrBag[attr] = entry;
    }

    if (!entry || !entry.origEn) continue;

    if (targetLang === 'en-US') {
      if (current !== entry.origRaw) el.setAttribute(attr, entry.origRaw);
    } else {
      const zh = translateDynamicString(entry.origEn, el);
      entry.runId = currentRunId;
      if (zh) {
        entry.lastZh = zh;
        if (current !== zh) el.setAttribute(attr, zh);
      } else {
        const fallbackAttr = (entry && (entry.origRaw || entry.origEn)) || current;
        entry.lastZh = fallbackAttr;
        if (current !== fallbackAttr) el.setAttribute(attr, fallbackAttr);
      }
    }
  }
}

function walkCleanSubtree(node, targetLang) {
  if (!node) return;
  const nt = node.nodeType;
  if (nt === 3) {
    processTextNode(node, targetLang, true);
    return;
  }
  if (nt === 11) {
    for (let c = node.firstChild; c; c = c.nextSibling) {
      walkCleanSubtree(c, targetLang);
    }
    return;
  }
  if (nt !== 1) return;
  if (node.tagName === 'INPUT' || node.tagName === 'TEXTAREA') {
    processElementAttrs(node, targetLang, true);
    return;
  }
  if (isIsolatedElementSelf(node)) {
    if (node.isContentEditable || (node.getAttribute && node.getAttribute('data-lexical-editor') === 'true')) {
      processElementAttrs(node, targetLang, true);
    }
    return;
  }

  processElementAttrs(node, targetLang, true);
  if (node.shadowRoot) {
    walkCleanSubtree(node.shadowRoot, targetLang);
  }
  for (let c = node.firstChild; c; c = c.nextSibling) {
    walkCleanSubtree(c, targetLang);
  }
}

ctx.translateSubtree = function translateSubtree(root, targetLang = ctx.state.language) {
  if (!root || ctx.isInsideExt(root)) return;
  if (root.nodeType === 3) {
    processTextNode(root, targetLang, false);
    return;
  }
  if (root.nodeType !== 1 && root.nodeType !== 11) return;
  if (root.nodeType === 1 && (SKIP_TAGS.has(root.tagName) || isCodeOrEditor(root))) return;
  if (root.nodeType === 11 && root.host && isCodeOrEditor(root.host)) return;
  walkCleanSubtree(root, targetLang);
};

ctx.applyLanguage = function applyLanguage(lang = ctx.state.language) {
  const normalized = lang === 'en-US' ? 'en-US' : 'zh-CN';
  document.documentElement.setAttribute('translate', 'no');
  document.documentElement.setAttribute('data-agyplus-lang', normalized);
  if (document.body) {
    ctx.translateSubtree(document.body, normalized);
  }
};

ctx.setLanguage = function setLanguage(nextLang, notifyBridge = true) {
  const normalized = nextLang === 'en-US' ? 'en-US' : 'zh-CN';
  ctx.persistState({ language: normalized }, notifyBridge);
  ctx.applyLanguage(normalized);
  if (typeof ctx.refreshEntryButton === 'function') ctx.refreshEntryButton();
  if (typeof ctx.refreshPromptOptimizerLabels === 'function') ctx.refreshPromptOptimizerLabels();
  if (typeof ctx.syncAllComposerQuotaPills === 'function') ctx.syncAllComposerQuotaPills();
  if (typeof ctx.syncDraftQueueUi === 'function') ctx.syncDraftQueueUi();
  if (typeof ctx.syncConvoQuickTools === 'function') ctx.syncConvoQuickTools();
  if (typeof ctx.syncProjectPinRowIndicators === 'function') ctx.syncProjectPinRowIndicators();
  if (typeof ctx.refreshModalControls === 'function') ctx.refreshModalControls();
};

ctx.handleDomMutations = function handleDomMutations(mutations) {
  const lang = ctx.state.nativePreviewMode ? 'en-US' : ctx.state.language;
  for (const m of mutations) {
    if (ctx.isInsideExt(m.target)) continue;
    if (m.type === 'childList') {
      for (const added of m.addedNodes) {
        if (!ctx.isInsideExt(added)) ctx.translateSubtree(added, lang);
      }
    } else if (m.type === 'characterData') {
      processTextNode(m.target, lang);
    } else if (m.type === 'attributes') {
      processElementAttrs(m.target, lang);
    }
  }
};

window.__AGYPLUS_SET_LANGUAGE__ = ctx.setLanguage;
