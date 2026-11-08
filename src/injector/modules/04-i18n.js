const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'PRE',
  'CODE',
  'TEXTAREA',
  'INPUT',
  'SVG',
  'PATH'
]);

const ISOLATED_SELECTOR = [
  '[data-agyplus-ext]',
  'pre',
  'code',
  '.code-block',
  '.code-line',
  '.line-content',
  '.xterm',
  '.terminal',
  '.monaco-editor',
  '.prose',
  '.markdown-body',
  '.agy-user-bubble-frame',
  '[contenteditable="true"]',
  '[contenteditable=""]',
  '[data-lexical-editor]',
  '[aria-label="File Viewer"]',
  '[data-file-uri]',
  '[data-uri]',
  '.token',
  '.hljs',
  '[data-testid="file-title-name"]',
  '[data-testid="entity-pill"]',
  '[data-testid="conversation-row-sidebar"] span.truncate',
  '[data-testid="planner-response-text"]',
  '[data-testid="thinking-collapsible-trigger"] + div',
  '[data-testid="thinking-collapsible-trigger"] ~ div'
].join(', ');

const EN_TO_ZH = {
  'Workspace': '工作区',
  'View': '视图',
  'Window': '窗口',
  'New Conversation': '新建会话',
  'New conversation': '新建会话',
  'No conversations': '暂无会话',
  'Show less': '收起',
  'Projects': '项目列表',
  'Customizations': '个性化定制',
  'Automations': '自动化',
  'Settings': '设置',
  'Resource Manager': '资源管理器',
  'Search': '搜索',
  'Search by name': '按名称搜索',
  'Search by name or Cascade ID...': '按名称或 Cascade ID 搜索...',
  'Type to search...': '输入以搜索...',
  'Filter': '筛选',
  'Clear filter': '清除筛选',
  'Archive': '归档',
  'Archive Conversation': '归档会话',
  'Pin': '置顶',
  'Pin Conversation': '置顶会话',
  'Unpin': '取消置顶',
  'Rename': '重命名',
  'Delete': '删除',
  'Close': '关闭',
  'Cancel': '取消',
  'Save': '保存',
  'Confirm': '确认',
  'Edit': '编辑',
  'Back': '返回',
  'Go Back': '后退',
  'Forward': '前进',
  'Refresh': '刷新',
  'Retry': '重试',
  'Try Again': '重试',
  'Dismiss': '忽略',
  'Proceed': '继续',
  'Approve': '批准',
  'Reject': '驳回',
  'Accept': '接受',
  'Accept all': '全部接受',
  'Reject all': '全部驳回',
  'Skip': '跳过',
  'Copy': '复制',
  'Copied': '已复制',
  'Copy Content': '复制内容',
  'Copy Path': '复制路径',
  'Terminal': '终端',
  'Browser': '浏览器',
  'Editor': '编辑器',
  'Open Editor': '打开编辑器',
  'Open IDE': '打开 IDE',
  'Toggle Editor': '切换编辑器',
  'Toggle Terminal': '切换终端',
  'Toggle sidebar': '切换侧边栏',
  'Toggle overview panel': '切换概览面板',
  'Split View': '分屏视图',
  'Code Search': '代码搜索',
  'Files': '文件',
  'Recent Files': '最近的文件',
  'Review': '评审',
  'Review Changes': '评审更改',
  'Turn Duration': '单轮耗时',
  'Agent Edits': '智能体编辑',
  'No earlier messages': '没有更早的消息了',
  'Load earlier messages': '加载更早的消息',
  'Ask anything, @ to mention, / for actions': '提问任何问题，使用 @ 提及，/ 执行操作',
  'Turbo': '极速 (Turbo)',
  'Artifacts': '交付件列表(Artifacts)',
  'Artifact': '交付件(Artifact)',
  'Context': '上下文',
  'Context window': '上下文窗口',
  'Context Window': '上下文窗口',
  'CONTEXT WINDOW': '上下文窗口',
  'tokens used': 'Tokens 已用',
  '% left': '% 剩余',
  'Instructions and tools': '说明与工具',
  'Conversation': '对话记录',
  'Free': '免费',
  'When it fills up, older turns are summarized to make room.':
    '当上下文占满时，较早的对话轮次会被汇总压缩以腾出空间。',
  'Usage': '使用量',
  'Refreshing...': '正在刷新...',
  'Gemini Models': 'Gemini 模型',
  'Claude and GPT models': 'Claude 和 GPT 模型',
  'Claude & GPT Models': 'Claude 和 GPT 模型',
  'Weekly limit': '周限额',
  'Weekly Limit': '周限额',
  '5h limit': '5 小时限额',
  '5-Hour Limit': '5 小时限额',
  'Model Quota': '模型配额',
  'Thought Process': '思维过程',
  'Thinking': '思考中',
  'Message input': '消息输入框',
  'Send message': '发送消息',
  'Stop execution': '停止执行',
  'Sidebar': '侧边栏',
  'Display options': '显示选项',
  'Create new project': '创建新项目',
  'Project options': '项目选项',
  'New conversation in project': '在此项目中新建对话',
  'More options': '更多选项',
  'More actions': '更多操作',
  'Good response': '回答得好',
  'Bad response': '回答得不好',
  'Scroll to bottom': '滚动到底部',
  'Add to context': '添加到上下文',
  'Record voice memo': '录制语音备忘录',
  'Start voice mode': '开启语音模式',
  'New tab': '新标签页',
  'Search conversations': '搜索会话',
  'Maximize pane': '最大化面板',
  'Notification settings': '通知设置',
  'Quote Selection': '引用选中内容',
  'Quote in reply': '在回复中引用',
  'Fork Conversation': '分支会话',
  'Fork conversation': '创建对话分支 (Fork)',
  'Fork here': '从此处分支',
  'Fork at this step': '从此步骤分支',
  'Fork in new worktree': '在新 Worktree 中分支',
  'General': '常规',
  'Appearance': '外观',
  'Account': '账号',
  'Notifications': '通知',
  'Models': '模型',
  'Models & Usage': '模型与用量',
  'Keybindings': '快捷键',
  'Developer': '开发者',
  'App': '应用',
  'Theme': '主题',
  'Dark': '深色',
  'Light': '浅色',
  'System': '跟随系统',
  'Contrast': '对比度',
  'Standard': '标准',
  'High': '高对比度',
  'Font': '字体',
  'Chat': '对话',
  'Chat Width': '对话宽度',
  'Markdown Artifact Width': '文档面板宽度',
  'Default': '默认',
  'Wide': '宽屏',
  'Fill': '铺满',
  'Context and Quota Indicator': '上下文与配额指示器',
  'Show how full the context window is next to the send button. Click it for a breakdown and to see your model quota.':
    '在发送按钮旁显示上下文窗口占用比例，点击可查看详细构成与模型配额。',
  'Terminal Placement': '终端位置',
  'Right Sidebar': '右侧边栏',
  'Bottom Panel': '底部面板',
  'Accessibility': '无障碍',
  'Custom Context Menus': '自定义右键菜单',
  'Screen Reader Mode': '屏幕阅读器模式',
  'Execution': '执行策略',
  'Queued Messages': '排队消息发送策略',
  'Prevent Sleep': '防止系统休眠',
  'Keep In Menu Bar': '保持在菜单栏运行',
  'Auto Check For Updates': '自动检查更新',
  'Custom Flags': '自定义特性开关',
  'just now': '刚刚'
};

const ZH_TO_EN = {
  '新建对话': 'New conversation',
  '新建会话': 'New conversation',
  '暂无对话': 'No conversations',
  '暂无会话': 'No conversations',
  '显示更少': 'Show less',
  '收起': 'Show less',
  '指令与工具': 'Instructions and tools',
  '说明与工具': 'Instructions and tools',
  '当前对话': 'Conversation',
  '会话': 'Conversation',
  '对话记录': 'Conversation',
  '剩余可用': 'Free',
  '免费': 'Free',
  'Claude 与 GPT 模型': 'Claude and GPT models',
  'Claude 和 GPT 模型': 'Claude and GPT models'
};
for (const [en, zh] of Object.entries(EN_TO_ZH)) {
  if (!(zh in ZH_TO_EN)) {
    ZH_TO_EN[zh] = en;
  }
}

const originalTextMap = new WeakMap();
const lastTranslatedTextMap = new WeakMap();
const originalAttrMap = new WeakMap();

function isSkippedNode(node) {
  if (!node) return true;
  const el = node.nodeType === 1 ? node : node.parentElement;
  if (!el) return true;
  if (SKIP_TAGS.has(el.tagName)) return true;
  if (el.isContentEditable) return true;
  if (typeof el.closest === 'function' && el.closest(ISOLATED_SELECTOR)) {
    return true;
  }
  return false;
}

function translateDynamicString(str, targetLang) {
  const trimmed = str.trim();
  if (!trimmed) return null;

  if (targetLang === 'zh-CN') {
    if (EN_TO_ZH[trimmed]) return EN_TO_ZH[trimmed];
    let m;
    if ((m = trimmed.match(/^Context window (\d+)% full$/i))) return `上下文窗口已用 ${m[1]}%`;
    if ((m = trimmed.match(/^Turn (\d+) of (\d+)$/i))) return `第 ${m[1]} / ${m[2]} 轮`;
    if ((m = trimmed.match(/^Show all\s*\((\d+)\)$/i))) return `显示全部 (${m[1]})`;
    if ((m = trimmed.match(/^(\d+)m(?:\s+ago)?$/i))) return `${m[1]}分钟前`;
    if ((m = trimmed.match(/^(\d+)h(?:\s+ago)?$/i))) return `${m[1]}小时前`;
    if ((m = trimmed.match(/^(\d+)d(?:\s+ago)?$/i))) return `${m[1]}天前`;
    if ((m = trimmed.match(/^(\d+)w(?:\s+ago)?$/i))) return `${m[1]}周前`;
    if ((m = trimmed.match(/^(\d+)%\s+(?:left|remaining)$/i))) return `${m[1]}% 剩余`;
    if ((m = trimmed.match(/^Resets in\s+(.+)$/i))) return `${m[1]} 后重置`;
    if ((m = trimmed.match(/^([\d.]+K?)\s+of\s+([\d.]+K?)\s+tokens\s+used$/i))) {
      return `已用 ${m[1]} / ${m[2]} Tokens`;
    }
    if ((m = trimmed.match(/^Worked for\s+(\d+)\s*(?:minute|minutes|min|m)$/i))) {
      return `已工作 ${m[1]} 分钟`;
    }
    if ((m = trimmed.match(/^Worked for\s+(\d+)\s*(?:second|seconds|sec|s)$/i))) {
      return `已工作 ${m[1]} 秒`;
    }
    if ((m = trimmed.match(/^Thought for\s+(\d+)\s*(?:second|seconds|sec|s)$/i))) {
      return `已思考 ${m[1]} 秒`;
    }
    if ((m = trimmed.match(/^Thought for\s+(\d+)\s*(?:minute|minutes|min|m)$/i))) {
      return `已思考 ${m[1]} 分钟`;
    }
  } else {
    if (ZH_TO_EN[trimmed]) return ZH_TO_EN[trimmed];
    let m;
    if ((m = trimmed.match(/^上下文窗口已用\s*(\d+)%$/))) return `Context window ${m[1]}% full`;
    if ((m = trimmed.match(/^第\s*(\d+)\s*\/\s*(\d+)\s*轮$/))) return `Turn ${m[1]} of ${m[2]}`;
    if ((m = trimmed.match(/^显示全部\s*\((\d+)\)$/))) return `Show all (${m[1]})`;
    if ((m = trimmed.match(/^(\d+)\s*分钟前$/))) return `${m[1]}m`;
    if ((m = trimmed.match(/^(\d+)\s*小时前$/))) return `${m[1]}h`;
    if ((m = trimmed.match(/^(\d+)\s*天前$/))) return `${m[1]}d`;
    if ((m = trimmed.match(/^(\d+)\s*周前$/))) return `${m[1]}w`;
    if ((m = trimmed.match(/^(\d+)%\s*剩余$/))) return `${m[1]}% left`;
    if ((m = trimmed.match(/^(.+?)\s*后重置$/))) return `Resets in ${m[1]}`;
    if ((m = trimmed.match(/^已用\s*([\d.]+K?)\s*\/\s*([\d.]+K?)\s*Tokens$/i))) {
      return `${m[1]} of ${m[2]} tokens used`;
    }
    if ((m = trimmed.match(/^已工作\s*(\d+)\s*分钟$/))) return `Worked for ${m[1]}m`;
    if ((m = trimmed.match(/^已工作\s*(\d+)\s*秒$/))) return `Worked for ${m[1]}s`;
    if ((m = trimmed.match(/^已思考\s*(\d+)\s*秒$/))) return `Thought for ${m[1]}s`;
    if ((m = trimmed.match(/^已思考\s*(\d+)\s*分钟$/))) return `Thought for ${m[1]}m`;
  }
  return null;
}

function processTextNode(textNode, targetLang) {
  if (isSkippedNode(textNode)) return;
  const currentRaw = textNode.nodeValue;
  if (!currentRaw || !currentRaw.trim()) return;

  const lastTrans = lastTranslatedTextMap.get(textNode);
  if (
    !originalTextMap.has(textNode) ||
    (lastTrans !== undefined && currentRaw !== lastTrans && !/[\u4e00-\u9fa5]/.test(currentRaw))
  ) {
    originalTextMap.set(textNode, currentRaw);
  }

  if (targetLang === 'en-US') {
    const cached = originalTextMap.get(textNode);
    const cachedTrimmed = cached ? cached.trim() : '';
    if (cached && !/[\u4e00-\u9fa5]/.test(cachedTrimmed)) {
      if (textNode.nodeValue !== cached) {
        textNode.nodeValue = cached;
      }
      lastTranslatedTextMap.set(textNode, cached);
      return;
    }
  }

  const leading = currentRaw.match(/^\s*/)[0];
  const trailing = currentRaw.match(/\s*$/)[0];
  const mapped = translateDynamicString(currentRaw, targetLang);
  if (mapped) {
    const nextVal = `${leading}${mapped}${trailing}`;
    if (textNode.nodeValue !== nextVal) {
      textNode.nodeValue = nextVal;
    }
    lastTranslatedTextMap.set(textNode, nextVal);
    if (targetLang === 'en-US' && !/[\u4e00-\u9fa5]/.test(mapped)) {
      originalTextMap.set(textNode, nextVal);
    }
  }
}

function processElementAttrs(el, targetLang) {
  if (isSkippedNode(el)) return;
  let attrCache = originalAttrMap.get(el);
  if (!attrCache) {
    attrCache = { orig: {}, last: {} };
    originalAttrMap.set(el, attrCache);
  }

  for (const attr of ['placeholder', 'title', 'aria-label']) {
    const val = el.getAttribute(attr);
    if (!val || !val.trim()) continue;
    const lastTrans = attrCache.last[attr];
    if (
      !(attr in attrCache.orig) ||
      (lastTrans !== undefined && val !== lastTrans && !/[\u4e00-\u9fa5]/.test(val))
    ) {
      attrCache.orig[attr] = val;
    }

    if (targetLang === 'en-US') {
      const orig = attrCache.orig[attr];
      if (orig && !/[\u4e00-\u9fa5]/.test(orig)) {
        if (val !== orig) el.setAttribute(attr, orig);
        attrCache.last[attr] = orig;
        continue;
      }
    }

    const mapped = translateDynamicString(val, targetLang);
    if (mapped && val !== mapped) {
      el.setAttribute(attr, mapped);
      attrCache.last[attr] = mapped;
      if (targetLang === 'en-US' && !/[\u4e00-\u9fa5]/.test(mapped)) {
        attrCache.orig[attr] = mapped;
      }
    }
  }
}

ctx.translateSubtree = function translateSubtree(root, targetLang = ctx.state.language) {
  if (!root || ctx.isInsideExt(root)) return;

  if (root.nodeType === 3) {
    processTextNode(root, targetLang);
    return;
  }

  if (root.nodeType !== 1) return;
  if (isSkippedNode(root)) return;

  processElementAttrs(root, targetLang);

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT
  );
  let node;
  while ((node = walker.nextNode())) {
    if (node.nodeType === 3) {
      processTextNode(node, targetLang);
    } else if (node.nodeType === 1) {
      processElementAttrs(node, targetLang);
    }
  }
};

ctx.applyLanguage = function applyLanguage(lang = ctx.state.language) {
  const normalized = lang === 'en-US' ? 'en-US' : 'zh-CN';
  // Keep translate="no" on html so external preload observers never mutate nodes behind WeakMap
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
  if (typeof ctx.refreshEntryButton === 'function') {
    ctx.refreshEntryButton();
  }
  if (typeof ctx.refreshModalControls === 'function') {
    ctx.refreshModalControls();
  }
};

ctx.handleDomMutations = function handleDomMutations(mutations) {
  const lang = ctx.state.language;
  for (const m of mutations) {
    if (ctx.isInsideExt(m.target)) continue;
    if (m.type === 'childList') {
      for (const added of m.addedNodes) {
        if (!ctx.isInsideExt(added)) {
          ctx.translateSubtree(added, lang);
        }
      }
    } else if (m.type === 'attributes') {
      processElementAttrs(m.target, lang);
    }
  }
};

window.__AGYPLUS_SET_LANGUAGE__ = ctx.setLanguage;
