const FLAG_STORAGE_KEY = 'jetski.developer.customFlagOverrides';

const LAB_FEATURES = [
  {
    id: 'contextUsage',
    flags: ['enable-context-usage-indicator'],
    prefKey: 'contextUsageIndicatorEnabled',
    zhTitle: 'Context 与配额圆环',
    enTitle: 'Context & Quota Ring',
    zhTip: '在输入框底栏显示 Context 占用百分比圆环与 Token 遥测浮层 (enable-context-usage-indicator)',
    enTip: 'Show context window usage ring and token telemetry popover in composer footer (enable-context-usage-indicator)'
  },
  {
    id: 'conversationForking',
    flags: [
      'enable-conversation-forking',
      'enable-fork-at-historical-step',
      'enable-fork-in-new-worktree'
    ],
    zhTitle: '对话历史分支与 Worktree',
    enTitle: 'Conversation Fork & Worktree',
    zhTip: '支持从任意历史步骤分支出新会话，或直接切入独立 Git Worktree (enable-conversation-forking)',
    enTip: 'Fork conversation from any historical step or into a new Git worktree (enable-conversation-forking)'
  },
  {
    id: 'selectionQuoting',
    flags: ['enable-conversation-selection-quoting'],
    zhTitle: '划词引用提问',
    enTitle: 'Selection Quoting',
    zhTip: '选中对话或文档文本后一键作为引用块插入输入框 (enable-conversation-selection-quoting)',
    enTip: 'Quote selected text from chat or artifacts directly into the input box (enable-conversation-selection-quoting)'
  },
  {
    id: 'chapterNavigator',
    flags: ['enable-conversation-navigator', 'enable-conversation-navigator-chapter-titles'],
    zhTitle: '对话章节目录导航',
    enTitle: 'Chapter Navigator',
    zhTip: '在右侧轮次导航条上显示自动归纳的章节标题 (enable-conversation-navigator-chapter-titles)',
    enTip: 'Display chapter titles on the right-side turn navigator (enable-conversation-navigator-chapter-titles)'
  },
  {
    id: 'splitView',
    flags: ['enable-split-view'],
    zhTitle: '多面板分屏视图',
    enTitle: 'Split View',
    zhTip: '解锁并排多面板分屏查看能力 (enable-split-view)',
    enTip: 'Unlock side-by-side split pane layout (enable-split-view)'
  },
  {
    id: 'bottomTerminal',
    flags: ['enable-bottom-terminal-panel', 'enable-jetbox-terminal-v2'],
    zhTitle: '底部终端面板',
    enTitle: 'Bottom Terminal Panel',
    zhTip: '支持将终端切换至底部停靠并启用新版终端组件 (enable-bottom-terminal-panel)',
    enTip: 'Allow docking terminal panel at the bottom with v2 terminal UI (enable-bottom-terminal-panel)'
  },
  {
    id: 'keybindingCustomization',
    flags: ['enable-keybinding-customization'],
    zhTitle: '快捷键自定义面板',
    enTitle: 'Keybinding Customization',
    zhTip: '在设置中解锁原生快捷键绑定编辑面板 (enable-keybinding-customization)',
    enTip: 'Unlock native shortcut keybinding customization screen (enable-keybinding-customization)'
  },
  {
    id: 'workspaceTools',
    flags: [
      'enable-code-search-palette',
      'enable-file-explorer-tab',
      'enable-pdf-viewer',
      'enable-notebook-rendering'
    ],
    zhTitle: '代码搜索与文档预览套件',
    enTitle: 'Code Search & File Viewers',
    zhTip: '解锁代码搜索面板、侧边文件树 Tab、内置 PDF 预览器与 Notebook 渲染',
    enTip: 'Unlock code search palette, file explorer tab, PDF viewer, and notebook rendering'
  },
  {
    id: 'thoughtSteering',
    flags: ['enable-thought-editing', 'enable-thought-steering-from-selection'],
    zhTitle: '思考流干预引导',
    enTitle: 'Thought Steering',
    zhTip: '允许选中或干预 Agent 的思考过程 (enable-thought-steering-from-selection)',
    enTip: 'Steer or edit reasoning steps from selection (enable-thought-steering-from-selection)'
  },
  {
    id: 'developerTools',
    flags: ['enable-resource-manager', 'enable-developer-mode', 'enable-trajectory-debug-tools'],
    zhTitle: '开发者调试与资源管理',
    enTitle: 'Developer & Trajectory Tools',
    zhTip: '解锁侧边栏运行资源管理器、轨迹调试工具与官方 Developer (Custom Flags) 面板',
    enTip: 'Unlock resource manager, trajectory debug tools, and official Developer (Custom Flags) screen'
  }
];

function findSettingsProviderState() {
  const rootEl = document.querySelector('#root, #app') || (document.body && document.body.firstElementChild);
  if (rootEl) {
    const rk = Object.keys(rootEl).find(
      (k) => k.startsWith('__reactContainer') || k.startsWith('__reactFiber') || k.startsWith('__reactInternalInstance')
    );
    if (rk && rootEl[rk]) {
      const queue = [rootEl[rk]];
      const visited = new Set();
      let steps = 0;
      while (queue.length > 0 && steps++ < 450) {
        const node = queue.shift();
        if (!node || visited.has(node)) continue;
        visited.add(node);
        const val = node.memoizedProps && node.memoizedProps.value;
        if (val && typeof val.getState === 'function') {
          try {
            const st = val.getState();
            if (st && typeof st.setPrefValue === 'function') {
              return st;
            }
          } catch {}
        }
        if (node.child) queue.push(node.child);
        if (node.sibling) queue.push(node.sibling);
      }
    }
  }
  return null;
}

function syncNativePrefs(labsConfig, attempt = 0) {
  const providerState = findSettingsProviderState();
  if (!providerState) {
    if (attempt < 6) {
      setTimeout(() => syncNativePrefs(labsConfig, attempt + 1), 350);
    }
    return;
  }

  for (const item of LAB_FEATURES) {
    if (!item.prefKey) continue;
    const desired = Boolean(labsConfig && labsConfig[item.id]);
    try {
      const currentVal = providerState.getPrefValue ? providerState.getPrefValue(item.prefKey) : null;
      if (currentVal !== desired) {
        providerState.setPrefValue(item.prefKey, desired);
      }
    } catch {}
  }
}

ctx.LAB_FEATURES = LAB_FEATURES;

ctx.getActiveCustomFlagCount = function getActiveCustomFlagCount() {
  try {
    const raw = localStorage.getItem(FLAG_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return Object.values(parsed || {}).filter((v) => v === true).length;
  } catch {
    return 0;
  }
};

ctx.applyLabs = function applyLabs(labsConfig = ctx.state.labs) {
  let overrides = {};
  try {
    const raw = localStorage.getItem(FLAG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        overrides = { ...parsed };
      }
    }
  } catch {}

  for (const item of LAB_FEATURES) {
    const enabled = Boolean(labsConfig && labsConfig[item.id]);
    for (const flagName of item.flags) {
      overrides[flagName] = enabled;
    }
  }

  const nextJson = JSON.stringify(overrides);
  try {
    localStorage.setItem(FLAG_STORAGE_KEY, nextJson);
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: FLAG_STORAGE_KEY,
        newValue: nextJson,
        storageArea: window.localStorage
      })
    );
  } catch {}

  syncNativePrefs(labsConfig);
};

ctx.toggleLabFeature = function toggleLabFeature(featureId, nextVal) {
  const current = Boolean(ctx.state.labs && ctx.state.labs[featureId]);
  const target = typeof nextVal === 'boolean' ? nextVal : !current;
  ctx.persistState({ labs: { [featureId]: target } }, true);
  ctx.applyLabs(ctx.state.labs);
  if (typeof ctx.syncComposerTelemetryPill === 'function') {
    ctx.syncComposerTelemetryPill();
  }
  if (typeof ctx.refreshModalControls === 'function') {
    ctx.refreshModalControls();
  }
};
