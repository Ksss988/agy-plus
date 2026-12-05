const FLAG_STORAGE_KEY = 'jetski.developer.customFlagOverrides';

const LAB_FEATURES = [
  {
    id: 'conversationForking',
    status: 'active',
    flags: [
      'enable-conversation-forking',
      'enable-fork-at-historical-step',
      'enable-fork-in-new-worktree'
    ],
    graduatedFlags: [],
    zhTitle: '对话历史分支与 Worktree',
    enTitle: 'Conversation Fork & Worktree',
    zhTip: '从历史步骤分支会话或切入新 Worktree',
    enTip: 'Fork chat from any step or into a Git worktree'
  },
  {
    id: 'sideQuestionRework',
    status: 'active',
    flags: ['enable-side-question-rework'],
    graduatedSince: '2.35.0',
    graduatedFlags: ['enable-aux-pane-redesign'],
    zhTitle: '持久化旁路追问标签页 (/btw)',
    enTitle: 'Persistent Side Questions (/btw)',
    zhTip: '跨端同步 /btw 旁路对话并在右侧栏独立展示',
    enTip: 'Sync /btw side chats across devices in side panel tabs'
  },
  {
    id: 'selectionQuoting',
    status: 'graduated',
    graduatedSince: '2.35.0',
    flags: [],
    graduatedFlags: ['enable-conversation-selection-quoting'],
    zhTitle: '划词引用提问',
    enTitle: 'Selection Quoting',
    zhTip: '选中对话或文档文本后一键引用提问',
    enTip: 'Quote selected text directly into composer'
  },
  {
    id: 'chapterNavigator',
    status: 'active',
    flags: ['enable-conversation-navigator-chapter-titles'],
    graduatedSince: '2.35.0',
    graduatedFlags: ['enable-conversation-navigator'],
    zhTitle: '对话章节目录导航',
    enTitle: 'Chapter Navigator',
    zhTip: '在右侧轮次导航条显示章节标题',
    enTip: 'Show auto chapter titles on turn navigator'
  },
  {
    id: 'splitView',
    status: 'graduated',
    graduatedSince: '2.35.0',
    flags: [],
    graduatedFlags: ['enable-split-view'],
    zhTitle: '多面板分屏视图',
    enTitle: 'Split View',
    zhTip: '开启并排多面板分屏视图',
    enTip: 'Enable side-by-side split pane layout'
  },
  {
    id: 'bottomTerminal',
    status: 'active',
    flags: ['enable-bottom-terminal-panel'],
    graduatedSince: '2.35.0',
    graduatedFlags: ['enable-jetbox-terminal-v2'],
    zhTitle: '底部终端面板',
    enTitle: 'Bottom Terminal Panel',
    zhTip: '支持终端底部停靠与新版终端界面',
    enTip: 'Dock terminal at bottom with v2 UI'
  },
  {
    id: 'keybindingCustomization',
    status: 'active',
    flags: ['enable-keybinding-customization'],
    graduatedFlags: [],
    zhTitle: '快捷键自定义面板',
    enTitle: 'Keybinding Customization',
    zhTip: '在原生设置中解锁快捷键编辑面板',
    enTip: 'Unlock native shortcut customization panel'
  },
  {
    id: 'workspaceTools',
    status: 'active',
    flags: [
      'enable-code-search-palette',
      'enable-file-explorer-tab',
      'enable-pdf-viewer',
      'enable-notebook-rendering'
    ],
    graduatedFlags: [],
    zhTitle: '代码搜索与文档预览套件',
    enTitle: 'Code Search & File Viewers',
    zhTip: '解锁代码搜索、文件树与 PDF 预览',
    enTip: 'Unlock code search, file tree, PDF & Notebook'
  },
  {
    id: 'thoughtSteering',
    status: 'graduated',
    graduatedSince: '2.35.0',
    flags: [],
    graduatedFlags: ['enable-thought-editing', 'enable-thought-steering-from-selection'],
    zhTitle: '思考流干预引导',
    enTitle: 'Thought Steering',
    zhTip: '允许选中并引导 Agent 思考过程',
    enTip: 'Steer or edit reasoning steps from selection'
  },
  {
    id: 'developerTools',
    status: 'active',
    flags: ['enable-resource-manager', 'enable-developer-mode', 'enable-trajectory-debug-tools'],
    graduatedFlags: [],
    zhTitle: '开发者调试与资源管理',
    enTitle: 'Developer & Trajectory Tools',
    zhTip: '解锁资源管理器、轨迹调试与 Flags 面板',
    enTip: 'Unlock resource manager, debug & Flags tools'
  }
];

const ACTIVE_LAB_FEATURES = LAB_FEATURES.filter((item) => item.status !== 'graduated');
const GRADUATED_LAB_FEATURES = LAB_FEATURES.filter((item) => item.status === 'graduated');
// Standalone flags that previously lived in Labs or localStorage overrides and graduated out of host /main.js.
const LEGACY_GRADUATED_FLAGS = [
  'enable-context-usage-indicator'
];

function collectAllGraduatedFlags() {
  const deadSet = new Set(LEGACY_GRADUATED_FLAGS);
  for (const item of LAB_FEATURES) {
    if (Array.isArray(item.graduatedFlags)) {
      for (const deadFlag of item.graduatedFlags) {
        if (deadFlag) deadSet.add(deadFlag);
      }
    }
  }
  return Array.from(deadSet);
}

function cleanupGraduatedFlags(targetOverrides) {
  const allGraduatedFlags = collectAllGraduatedFlags();
  if (targetOverrides && typeof targetOverrides === 'object' && !Array.isArray(targetOverrides)) {
    const removed = [];
    for (const deadFlag of allGraduatedFlags) {
      if (Object.prototype.hasOwnProperty.call(targetOverrides, deadFlag)) {
        delete targetOverrides[deadFlag];
        removed.push(deadFlag);
      }
    }
    return removed;
  }

  const removed = [];
  try {
    const raw = localStorage.getItem(FLAG_STORAGE_KEY);
    if (!raw) return removed;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return removed;
    const next = { ...parsed };
    for (const deadFlag of allGraduatedFlags) {
      if (Object.prototype.hasOwnProperty.call(next, deadFlag)) {
        delete next[deadFlag];
        removed.push(deadFlag);
      }
    }
    if (removed.length === 0) return removed;
    if (Object.keys(next).length === 0) {
      localStorage.removeItem(FLAG_STORAGE_KEY);
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: FLAG_STORAGE_KEY,
          newValue: null,
          storageArea: window.localStorage
        })
      );
    } else {
      const nextJson = JSON.stringify(next);
      localStorage.setItem(FLAG_STORAGE_KEY, nextJson);
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: FLAG_STORAGE_KEY,
          newValue: nextJson,
          storageArea: window.localStorage
        })
      );
    }
  } catch {}
  return removed;
}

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
    if (item.status === 'graduated' || !item.prefKey) continue;
    const desired = Boolean(labsConfig && labsConfig[item.id]);
    try {
      const currentVal = providerState.getPrefValue ? providerState.getPrefValue(item.prefKey) : null;
      if (currentVal !== desired) {
        providerState.setPrefValue(item.prefKey, desired);
      }
    } catch {}
  }
}

const RECOMMENDED_LABS = {
  conversationForking: true,
  sideQuestionRework: true,
  selectionQuoting: false,
  chapterNavigator: true,
  splitView: false,
  bottomTerminal: true,
  keybindingCustomization: true,
  workspaceTools: true,
  thoughtSteering: false,
  developerTools: false
};

ctx.LAB_FEATURES = LAB_FEATURES;
ctx.ACTIVE_LAB_FEATURES = ACTIVE_LAB_FEATURES;
ctx.GRADUATED_LAB_FEATURES = GRADUATED_LAB_FEATURES;
ctx.LEGACY_GRADUATED_FLAGS = LEGACY_GRADUATED_FLAGS;
ctx.RECOMMENDED_LABS = RECOMMENDED_LABS;
ctx.cleanupGraduatedFlags = cleanupGraduatedFlags;

ctx.getHostPref = function getHostPref(prefKey, fallback = false) {
  try {
    const providerState = findSettingsProviderState();
    if (providerState && typeof providerState.getPrefValue === 'function') {
      const val = providerState.getPrefValue(prefKey);
      return val !== undefined && val !== null ? val : fallback;
    }
  } catch {}
  return fallback;
};

ctx.setHostPref = function setHostPref(prefKey, value) {
  try {
    const providerState = findSettingsProviderState();
    if (providerState && typeof providerState.setPrefValue === 'function') {
      providerState.setPrefValue(prefKey, value);
      return true;
    }
  } catch {}
  return false;
};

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
  let hadExistingStorage = false;
  try {
    const raw = localStorage.getItem(FLAG_STORAGE_KEY);
    if (raw !== null) {
      hadExistingStorage = true;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          overrides = { ...parsed };
        }
      }
    }
  } catch {}

  cleanupGraduatedFlags(overrides);

  for (const item of LAB_FEATURES) {
    if (item.status === 'graduated') {
      continue;
    }
    const enabled = Boolean(labsConfig && labsConfig[item.id]);
    for (const flagName of item.flags) {
      if (enabled) {
        overrides[flagName] = true;
      } else {
        delete overrides[flagName];
      }
    }
    if (Array.isArray(item.prerequisiteFlags)) {
      for (const prereqFlag of item.prerequisiteFlags) {
        if (enabled) {
          overrides[prereqFlag] = true;
        } else {
          delete overrides[prereqFlag];
        }
      }
    }
  }

  try {
    if (Object.keys(overrides).length === 0) {
      if (hadExistingStorage) {
        localStorage.removeItem(FLAG_STORAGE_KEY);
        window.dispatchEvent(
          new StorageEvent('storage', {
            key: FLAG_STORAGE_KEY,
            newValue: null,
            storageArea: window.localStorage
          })
        );
      }
    } else {
      const nextJson = JSON.stringify(overrides);
      localStorage.setItem(FLAG_STORAGE_KEY, nextJson);
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: FLAG_STORAGE_KEY,
          newValue: nextJson,
          storageArea: window.localStorage
        })
      );
    }
  } catch {}

  syncNativePrefs(labsConfig);
};

ctx.toggleLabFeature = function toggleLabFeature(featureId, nextVal) {
  const feature = LAB_FEATURES.find((item) => item.id === featureId);
  if (feature && feature.status === 'graduated') {
    return;
  }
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
