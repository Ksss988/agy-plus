#!/usr/bin/env node
'use strict';

const fs = require('fs');
const http = require('http');
const https = require('https');
const path = require('path');
const vm = require('vm');

const {
  fetchJson,
  executeCdpBatch,
  isSwarmSidecarUrl,
  filterInspectablePages,
  discoverInspectablePages
} = require('../src/core/cdp-client');
const { detectRunningHostWithoutCdp } = require('../src/core/process-launcher');
const { normalizeModelPricingKey } = require('../src/core/usage-ledger');

const REPO_ROOT = path.resolve(__dirname, '..');
const DEFAULT_CDP_PORT = 9229;
const FALLBACK_TESTED_HOST_VERSION = '2.39.0';
const FALLBACK_MIN_HOST_VERSION = '2.30.0';

const OFFICIAL_OVERLAP_SPECS = [
  {
    hostKey: 'sendMessageShortcut',
    agyPlusFeature: '发送键模式 (sendKeyMode)',
    agyPlusStateKey: 'sendKeyMode',
    relation: '并存（已实现防冲突退让：官方设为 modEnter 时 AGY+ 自动退让）'
  },
  {
    hostKey: 'fontSize',
    agyPlusFeature: '双轨字号 (fontSize / codeFontSize)',
    agyPlusStateKey: 'fontSize',
    relation: '并存（AGY+ 额外提供代码块独立字号控制）'
  },
  {
    hostKey: 'conversationWidth',
    agyPlusFeature: '自定义对话内容宽度 (customChatWidthEnabled / Px)',
    agyPlusStateKey: 'customChatWidthEnabled',
    relation: '并存（原生档位与 AGY+ 精确像素滑块可按需选择）'
  },
  {
    hostKey: 'queuedMessageDeliveryStrategy',
    agyPlusFeature: '待发指令队列 (draftQueueEnabled)',
    agyPlusStateKey: 'draftQueueEnabled',
    relation: '并存（AGY+ 提供可视化排队条、暂停与草稿取回编辑）'
  },
  {
    hostKey: 'contextUsageIndicatorEnabled',
    agyPlusFeature: '上下文圆环与实时遥测 (telemetryPillEnabled)',
    agyPlusStateKey: 'telemetryPillEnabled',
    relation: '并存（AGY+ 补充轮次耗时、速率及独立监测弹窗）'
  },
  {
    hostKey: 'enableNotifications',
    agyPlusFeature: '长任务完成提醒与提示音 (taskCompleteNotify)',
    agyPlusStateKey: 'taskCompleteNotify',
    relation: '并存（同时开启时可能触发双重桌面通知，AGY+ 侧重三音色音效）'
  },
  {
    hostKey: 'terminalPlacement',
    agyPlusFeature: '底部终端实验开关 (labs.bottomTerminal)',
    agyPlusStateKey: 'labs.bottomTerminal',
    relation: '并存（原生设置已支持终端停靠位置配置）'
  },
  {
    hostKey: 'customContextMenusEnabled',
    agyPlusFeature: '原生右键菜单汉化与项目置顶钩子 (RYa / IDc / Qx / p4)',
    agyPlusStateKey: 'nativePreviewMode',
    relation: '协作依赖（官方启用原生菜单时由 AGY+ 钩子完成汉化与置顶注入）'
  }
];

const CORE_HOOK_SPECS = [
  {
    key: '__AGYPLUS_BOOT_OK__',
    label: '运行时启动就绪标记',
    kind: 'boolean',
    required: true
  },
  {
    key: '__AGYPLUS_CTX_MENU_BUILDER_NAME__',
    label: '原生右键菜单模板构造器 (RYa)',
    kind: 'wrappedFnName',
    wrapFlag: '__agyplusWrapped',
    required: true
  },
  {
    key: '__AGYPLUS_PARTITION_RESOLVER_NAME__',
    label: '共享浏览器分区解析器 (TB)',
    kind: 'wrappedFnName',
    wrapFlag: '__agyplusPartitionWrapped',
    required: true
  },
  {
    key: '__AGYPLUS_WCV_GETTER_NAME__',
    label: 'WCV 桥接获取器 (Qeb)',
    kind: 'wrappedFnName',
    wrapFlag: '__agyplusWcvGetterWrapped',
    required: true
  },
  {
    key: '__AGYPLUS_ORIG_POOL_ACQUIRE__',
    label: '内置浏览器池 acquire 钩子',
    kind: 'function',
    required: true
  },
  {
    key: '__AGYPLUS_FLAT_ITEMS_FN_NAME__',
    label: '侧边栏项目分组展开函数 (FQb)',
    kind: 'wrappedFnName',
    wrapFlag: '__agyplusWrapped',
    required: true
  },
  {
    key: '__AGYPLUS_SHOW_MORE_COMP_NAME__',
    label: '侧边栏渐进展开行组件 (eEc)',
    kind: 'wrappedFnName',
    wrapFlag: '__agyplusWrapped',
    required: true
  },
  {
    key: '__AGYPLUS_CONVO_MENU_FN_NAME__',
    label: '会话菜单生成器 (IDc)',
    kind: 'wrappedFnName',
    wrapFlag: '__agyplusWrapped',
    required: true
  },
  {
    key: '__AGYPLUS_QX_FN_NAME__',
    label: '右键菜单事件求值器 (Qx)',
    kind: 'wrappedFnName',
    wrapFlag: '__agyplusWrapped',
    required: true
  },
  {
    key: '__AGYPLUS_P4_FN_NAME__',
    label: '更多菜单下拉渲染器 (p4)',
    kind: 'wrappedFnName',
    wrapFlag: '__agyplusWrapped',
    required: true
  },
  {
    key: '__AGYPLUS_PROJECT_HEADER_FN_NAME__',
    label: '项目标题与菜单容器 (dVd)',
    kind: 'wrappedFnName',
    wrapFlag: '__agyplusWrapped',
    required: true
  },
  {
    key: '__AGYPLUS_PROJECT_MENU_FN_NAME__',
    label: '项目选项菜单生成器 (yTd)',
    kind: 'wrappedFnName',
    wrapFlag: '__agyplusWrapped',
    required: true
  },
  {
    key: 'quotaService',
    label: '配额与模型配置服务 (getQuotaAgentService)',
    kind: 'quotaService',
    required: true
  }
];

const HIGH_VALUE_FLAG_KEYWORDS = [
  'conversation',
  'composer',
  'terminal',
  'editor',
  'browser',
  'sidebar',
  'search',
  'split',
  'panel',
  'keybinding',
  'shortcut',
  'context',
  'quota',
  'model',
  'fork',
  'swarm',
  'agent',
  'mcp',
  'skill',
  'rule',
  'plugin',
  'diff',
  'review',
  'theme',
  'font',
  'layout',
  'worktree',
  'navigator',
  'voice',
  'audio',
  'pdf',
  'notebook',
  'plan',
  'schedule',
  'notification',
  'permission',
  'memory',
  'thinking',
  'thought',
  'ssh',
  'remote',
  'git',
  'code',
  'file',
  'artifact',
  'aux',
  'tab',
  'side-question',
  'orchestrator'
];

const LOW_VALUE_FLAG_RE =
  /(?:^|-)(?:test|testing|mock|fake|dummy|dogfood|internal|google3|telemetry|metrics|logging|canary|staging|debug-only|experiment-dummy|abfs|chatski)(?:-|$)/i;

function normText(s) {
  if (!s) return '';
  return String(s)
    .replace(/\s+/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, '...')
    .trim();
}

function compareSemver(a, b) {
  const parse = (raw) => {
    const m = String(raw || '').trim().match(/^v?(\d+)\.(\d+)\.(\d+)/i);
    if (!m) return null;
    return [Number(m[1]), Number(m[2]), Number(m[3])];
  };
  const pa = parse(a);
  const pb = parse(b);
  if (!pa || !pb) return null;
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

function readVersionBaseline(repoRoot = REPO_ROOT) {
  const pkgPath = path.join(repoRoot, 'package.json');
  let pkg = {};
  try {
    pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  } catch {}
  const agyPlusMeta = pkg && typeof pkg.agyPlus === 'object' && pkg.agyPlus ? pkg.agyPlus : {};
  const testedFromPkg = String(agyPlusMeta.testedHostVersion || '').trim();
  const minFromPkg = String(agyPlusMeta.minHostVersion || '').trim();
  return {
    agyPlusVersion: String(pkg.version || '0.0.0').trim(),
    testedHostVersion: testedFromPkg || FALLBACK_TESTED_HOST_VERSION,
    testedHostVersionSource: testedFromPkg ? 'package.json' : 'fallback',
    minHostVersion: minFromPkg || FALLBACK_MIN_HOST_VERSION,
    minHostVersionSource: minFromPkg ? 'package.json' : 'fallback'
  };
}

function parseLabFeaturesFromSource(sourceText) {
  const src = String(sourceText || '');
  if (!src.trim()) return [];
  const sandbox = {
    ctx: { state: { labs: {} }, persistState: () => {} },
    window: { dispatchEvent: () => {} },
    document: { querySelector: () => null },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    StorageEvent: function StorageEvent() {},
    setTimeout: () => 0,
    clearTimeout: () => {}
  };
  try {
    vm.runInNewContext(src, sandbox, { filename: '03-labs.js', timeout: 1000 });
    if (Array.isArray(sandbox.ctx.LAB_FEATURES)) {
      return sandbox.ctx.LAB_FEATURES.map((item) => ({
        id: String(item.id || ''),
        status: item.status === 'graduated' ? 'graduated' : 'active',
        graduatedSince: item.graduatedSince ? String(item.graduatedSince) : '',
        flags: Array.isArray(item.flags) ? item.flags.map(String) : [],
        prerequisiteFlags: Array.isArray(item.prerequisiteFlags)
          ? item.prerequisiteFlags.map(String)
          : [],
        graduatedFlags: Array.isArray(item.graduatedFlags)
          ? item.graduatedFlags.map(String)
          : [],
        zhTitle: String(item.zhTitle || ''),
        enTitle: String(item.enTitle || '')
      }));
    }
  } catch {}
  return [];
}

function loadLocalLabFeatures(repoRoot = REPO_ROOT) {
  const labsPath = path.join(repoRoot, 'src', 'injector', 'modules', '03-labs.js');
  try {
    return parseLabFeaturesFromSource(fs.readFileSync(labsPath, 'utf8'));
  } catch {
    return [];
  }
}

function parseLegacyGraduatedFlagsFromSource(sourceText) {
  const src = String(sourceText || '');
  if (!src.trim()) return [];
  const sandbox = {
    ctx: { state: { labs: {} }, persistState: () => {} },
    window: { dispatchEvent: () => {} },
    document: { querySelector: () => null },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    StorageEvent: function StorageEvent() {},
    setTimeout: () => 0,
    clearTimeout: () => {}
  };
  try {
    vm.runInNewContext(src, sandbox, { filename: '03-labs.js', timeout: 1000 });
    if (Array.isArray(sandbox.ctx.LEGACY_GRADUATED_FLAGS)) {
      return Array.from(sandbox.ctx.LEGACY_GRADUATED_FLAGS, (f) => String(f || '').trim()).filter(Boolean);
    }
  } catch {}
  return [];
}

function loadLocalLegacyGraduatedFlags(repoRoot = REPO_ROOT) {
  const labsPath = path.join(repoRoot, 'src', 'injector', 'modules', '03-labs.js');
  try {
    return parseLegacyGraduatedFlagsFromSource(fs.readFileSync(labsPath, 'utf8'));
  } catch {
    return [];
  }
}

function extractMainJsFlags(mainJsSource) {
  const src = String(mainJsSource || '');
  if (!src) return [];
  const matches = src.match(/\benable-[a-z0-9-]+\b/g) || [];
  const unique = new Set();
  for (const m of matches) {
    if (m.length >= 9 && !m.endsWith('-')) {
      unique.add(m);
    }
  }
  return Array.from(unique).sort();
}

function isHighValueHostFlag(flagName) {
  const s = String(flagName || '').toLowerCase();
  if (!s.startsWith('enable-') || LOW_VALUE_FLAG_RE.test(s)) return false;
  return HIGH_VALUE_FLAG_KEYWORDS.some((kw) => s.includes(kw));
}

function diffLabFlags(hostFlags, labFeatures, legacyGraduatedFlags) {
  const hostList = Array.from(
    new Set(
      (hostFlags instanceof Set ? Array.from(hostFlags) : Array.isArray(hostFlags) ? hostFlags : [])
        .map((f) => String(f || '').trim())
        .filter(Boolean)
    )
  ).sort();
  const hostSet = new Set(hostList);

  const useLocalDefaults = !Array.isArray(labFeatures);
  const features = useLocalDefaults ? loadLocalLabFeatures() : labFeatures;
  const legacyGraduated = Array.isArray(legacyGraduatedFlags)
    ? legacyGraduatedFlags
    : useLocalDefaults
    ? loadLocalLegacyGraduatedFlags()
    : [];
  const activeRefs = [];
  const activeFlagSet = new Set();
  const graduatedFlagSet = new Set();
  const knownFlagSet = new Set();
  let activeFeatureCount = 0;
  let graduatedFeatureCount = 0;

  for (const raw of legacyGraduated) {
    const flag = String(raw || '').trim();
    if (!flag) continue;
    knownFlagSet.add(flag);
    graduatedFlagSet.add(flag);
  }

  for (const item of features) {
    if (!item || typeof item !== 'object') continue;
    const featureId = String(item.id || 'unknown');
    const isGraduated = item.status === 'graduated';
    if (isGraduated) {
      graduatedFeatureCount += 1;
    } else {
      activeFeatureCount += 1;
    }

    const pushActive = (list, field) => {
      for (const raw of Array.isArray(list) ? list : []) {
        const flag = String(raw || '').trim();
        if (!flag) continue;
        knownFlagSet.add(flag);
        if (isGraduated) {
          graduatedFlagSet.add(flag);
        } else {
          activeFlagSet.add(flag);
          activeRefs.push({ flag, featureId, field });
        }
      }
    };

    pushActive(item.flags, 'flags');
    pushActive(item.prerequisiteFlags, 'prerequisiteFlags');

    for (const raw of Array.isArray(item.graduatedFlags) ? item.graduatedFlags : []) {
      const flag = String(raw || '').trim();
      if (!flag) continue;
      knownFlagSet.add(flag);
      graduatedFlagSet.add(flag);
    }
  }

  const activeValidFlags = [];
  const staleActiveFlagSet = new Set();
  const staleActiveFlagDetails = [];

  for (const ref of activeRefs) {
    if (hostSet.has(ref.flag)) {
      if (!activeValidFlags.includes(ref.flag)) {
        activeValidFlags.push(ref.flag);
      }
    } else {
      staleActiveFlagSet.add(ref.flag);
      staleActiveFlagDetails.push(ref);
    }
  }

  const staleActiveFlags = Array.from(staleActiveFlagSet).sort();
  activeValidFlags.sort();

  const graduatedTrackedFlags = Array.from(graduatedFlagSet).sort();
  const reappearedGraduatedFlags = graduatedTrackedFlags.filter((f) => hostSet.has(f));

  const untrackedHostFlags = hostList.filter((f) => !knownFlagSet.has(f));
  const highValueNewFlags = untrackedHostFlags.filter(isHighValueHostFlag);

  return {
    hostFlagCount: hostList.length,
    featureCount: features.length,
    activeFeatureCount,
    graduatedFeatureCount,
    activeReferencedFlags: Array.from(activeFlagSet).sort(),
    activeValidFlags,
    staleActiveFlags,
    staleActiveFlagDetails,
    graduatedTrackedFlags,
    reappearedGraduatedFlags,
    untrackedHostFlags,
    highValueNewFlags,
    ok: staleActiveFlags.length === 0
  };
}

function auditModelPricingCoverage(modelConfigs, options = {}) {
  const normalizeFn =
    typeof options.normalizeModelPricingKey === 'function'
      ? options.normalizeModelPricingKey
      : normalizeModelPricingKey;
  const includeDisabled = Boolean(options.includeDisabled);
  const rawList = Array.isArray(modelConfigs) ? modelConfigs : [];

  const models = [];
  const priced = [];
  const unpriced = [];
  const leavingSoonOrNotice = [];

  for (const item of rawList) {
    if (!item) continue;
    const isString = typeof item === 'string';
    const label = isString ? item.trim() : String(item.label || '').trim();
    const rawModelId = isString
      ? ''
      : item.modelOrAlias?.choice?.value ?? item.modelOrAlias?.value ?? item.modelId ?? '';
    const modelId = rawModelId === null || rawModelId === undefined ? '' : String(rawModelId).trim();
    const disabled = isString ? false : Boolean(item.disabled);
    const tagTitle = isString ? '' : String(item.tagTitle || '').trim();
    const tagDescription = isString ? '' : String(item.tagDescription || '').trim();

    if (!label && !modelId) continue;

    const byLabel = label ? String(normalizeFn(label) || '').trim() : '';
    const byId = modelId ? String(normalizeFn(modelId) || '').trim() : '';
    const pricingKey = byLabel || byId || '';
    const exactPriced = Boolean(pricingKey && pricingKey !== 'baseline-default');

    const record = {
      label: label || modelId,
      modelId,
      disabled,
      tagTitle,
      tagDescription,
      pricingKey: pricingKey || 'baseline-default',
      exactPriced
    };
    models.push(record);

    if (disabled && !includeDisabled) continue;

    if (exactPriced) {
      priced.push(record);
    } else {
      unpriced.push({
        ...record,
        reason: pricingKey === 'baseline-default' ? 'fallback-baseline-default' : 'empty-pricing-key'
      });
    }

    if (/(?:leaving\s+soon|notice|deprecated|will\s+be\s+removed)/i.test(`${tagTitle} ${tagDescription}`)) {
      leavingSoonOrNotice.push({
        label: record.label,
        modelId: record.modelId,
        tagTitle,
        tagDescription
      });
    }
  }

  return {
    total: models.length,
    checkedCount: priced.length + unpriced.length,
    pricedCount: priced.length,
    unpricedCount: unpriced.length,
    ok: unpriced.length === 0,
    priced,
    unpriced,
    leavingSoonOrNotice,
    models
  };
}

function auditFastModelSelection(modelConfigs, optimizerSource = '') {
  const src =
    optimizerSource ||
    (() => {
      try {
        return fs.readFileSync(
          path.join(REPO_ROOT, 'src', 'injector', 'modules', '06-prompt-optimizer.js'),
          'utf8'
        );
      } catch {
        return '';
      }
    })();

  const staticGuards = {
    filtersDisabled: /!c\.disabled/.test(src),
    excludesOrchestrator: /!\/orchestrator\/i\.test/.test(src),
    excludesLeavingSoon: /!\/leaving soon\/i\.test/.test(src),
    prefersHydrogenOrFlash: /\/hydrogen\/i\.test/.test(src) && /\/flash\/i\.test/.test(src)
  };

  const rawConfigs = Array.isArray(modelConfigs) ? modelConfigs : [];
  const validConfigs = rawConfigs.filter(
    (c) =>
      c &&
      !c.disabled &&
      !/orchestrator/i.test(c.label || '') &&
      (!c.modelOrAlias?.choice?.case || c.modelOrAlias.choice.case === 'model')
  );
  const configs = validConfigs.length > 0 ? validConfigs : rawConfigs;
  const activeConfigs = configs.filter((c) => !/leaving soon/i.test(c.tagTitle || ''));
  const pickFast = (list) =>
    list.find((c) => /hydrogen/i.test(c.label || '') && /low/i.test(c.label || '')) ||
    list.find((c) => /flash/i.test(c.label || '') && /low/i.test(c.label || '')) ||
    list.find((c) => /hydrogen/i.test(c.label || '') && /medium/i.test(c.label || '')) ||
    list.find((c) => /hydrogen/i.test(c.label || '')) ||
    list.find((c) => /flash/i.test(c.label || '')) ||
    list.find((c) => /low/i.test(c.label || ''));
  const chosen = pickFast(activeConfigs) || pickFast(configs) || configs[0] || null;

  const chosenLabel = chosen ? String(chosen.label || '') : '';
  const chosenModelId = chosen
    ? chosen.modelOrAlias?.choice?.value ?? chosen.modelOrAlias?.value ?? chosen.modelId ?? null
    : null;
  const chosenTagTitle = chosen ? String(chosen.tagTitle || '') : '';
  const chosenTagDesc = chosen ? String(chosen.tagDescription || '') : '';

  const hitsOrchestrator = Boolean(chosen && /orchestrator/i.test(chosenLabel));
  const hitsDisabled = Boolean(chosen && chosen.disabled);
  const hitsDeprecated = Boolean(
    chosen && /(?:leaving\s+soon|notice|deprecated|will\s+be\s+removed)/i.test(`${chosenTagTitle} ${chosenTagDesc}`)
  );

  const staticOk =
    staticGuards.filtersDisabled &&
    staticGuards.excludesOrchestrator &&
    staticGuards.excludesLeavingSoon;
  const selectionOk =
    rawConfigs.length === 0
      ? staticOk
      : Boolean(chosen) && !hitsOrchestrator && !hitsDisabled && !hitsDeprecated;

  return {
    ok: staticOk && selectionOk,
    chosenLabel,
    chosenModelId,
    chosenTagTitle,
    hitsOrchestrator,
    hitsDisabled,
    hitsDeprecated,
    staticGuards
  };
}

function isLikelyUiEnglishText(raw) {
  const s = normText(raw);
  if (!s || s.length < 3 || s.length > 180) return false;
  if (!/[A-Za-z]{2,}/.test(s)) return false;
  if (/[\u4e00-\u9fff]/.test(s)) return false;
  if (
    /^(https?:\/\/|file:\/\/|vscode-file:\/\/|app:\/\/|plugin:\/\/|sidecar:\/\/|data:|mailto:|javascript:)/i.test(
      s
    )
  ) {
    return false;
  }
  if (/^[a-zA-Z]:[\\/]/.test(s) || /^\/[a-zA-Z0-9._/-]*$/.test(s)) return false;
  if (/[\\{}<>`$]/.test(s)) return false;
  if (/^[a-z0-9_.:/-]+$/.test(s)) return false;
  if (/^[A-Z0-9_.-]+$/.test(s)) return false;
  if (/^[a-z]+[A-Z][A-Za-z0-9]*$/.test(s)) return false;
  if (/^[A-Z][a-z0-9]+(?:[A-Z][a-z0-9]+)+$/.test(s) && !s.includes(' ')) return false;
  if (
    /^(text|bg|border|flex|grid|gap|px|py|mt|mb|ml|mr|w|h|min|max|hover|focus|dark|sm|md|lg|xl)-/.test(
      s
    )
  ) {
    return false;
  }
  if (/^[a-z0-9-]+\/[a-z0-9.+_-]+$/i.test(s)) return false;
  if (/^--[a-z0-9-]+$/i.test(s)) return false;
  if (/_[a-z0-9]+/i.test(s) && !s.includes(' ')) return false;
  if (!/^[A-Za-z0-9("']/.test(s)) return false;

  if (!s.includes(' ')) {
    return /^[A-Z][a-z]{3,}$/.test(s);
  }
  if (!/\b[A-Za-z]{3,}\b/.test(s)) return false;
  const words = s.split(' ');
  const cssLike = words.filter((w) =>
    /^(?:[a-z]+-[a-z0-9[\]/.:-]+|(?:hover|focus|dark|group-hover|data-\[[^\]]+\]):.+)$/.test(w)
  ).length;
  if (words.length >= 2 && cssLike / words.length >= 0.5) return false;
  return true;
}

function loadLocalI18nDictSets(repoRoot = REPO_ROOT) {
  const dictPath = path.join(repoRoot, 'src', 'injector', 'modules', '03b-i18n-dict.js');
  const exact = new Set();
  const lower = new Set();
  try {
    const src = fs.readFileSync(dictPath, 'utf8');
    const sandbox = { window: {} };
    vm.runInNewContext(src, sandbox, { filename: '03b-i18n-dict.js', timeout: 2000 });
    const dict = sandbox.window.__AGYPLUS_I18N_DICT__ || {};
    for (const key of Object.keys(dict)) {
      const n = normText(key);
      if (!n) continue;
      exact.add(n);
      lower.add(n.toLowerCase());
    }
  } catch {}
  return { exact, lower, size: exact.size };
}

function extractMainJsUiStrings(mainJsSource, dictSets = null, options = {}) {
  const src = String(mainJsSource || '');
  const limit = Math.max(1, Number(options.limit) || 40);
  const dicts = dictSets || loadLocalI18nDictSets();
  const exactSet = dicts.exact || new Set();
  const lowerSet = dicts.lower || new Set();

  const allExtracted = new Map();
  const propRe = /\b(label|title|description|placeholder)\s*:\s*"((?:[^"\\]|\\["'\\nrt]){3,180})"/g;
  const jsxAttrRe = /\b(title|placeholder|description)\s*=\s*"((?:[^"\\]|\\["'\\nrt]){3,180})"/g;

  const collectFromRegex = (re) => {
    let m;
    while ((m = re.exec(src)) !== null) {
      const field = m[1];
      let raw = m[2];
      if (raw.includes('\\n') || raw.includes('\\t') || raw.includes('\\r')) continue;
      raw = raw.replace(/\\"/g, '"').replace(/\\'/g, "'").replace(/\\\\/g, '\\');
      const normalized = normText(raw);
      if (!isLikelyUiEnglishText(normalized)) continue;
      const existing = allExtracted.get(normalized);
      if (existing) {
        existing.count += 1;
        existing.fields.add(field);
      } else {
        allExtracted.set(normalized, { text: normalized, fields: new Set([field]), count: 1 });
      }
    }
  };

  collectFromRegex(propRe);
  collectFromRegex(jsxAttrRe);

  let coveredCount = 0;
  const unlisted = [];
  for (const item of allExtracted.values()) {
    if (exactSet.has(item.text) || lowerSet.has(item.text.toLowerCase())) {
      coveredCount += 1;
    } else {
      unlisted.push({
        text: item.text,
        fields: Array.from(item.fields).sort(),
        count: item.count
      });
    }
  }

  const scoreItem = (x) => {
    let s = 0;
    if (x.text.includes(' ')) s += 20;
    if (x.fields.includes('label') || x.fields.includes('title')) s += 15;
    if (x.fields.includes('placeholder')) s += 12;
    if (x.fields.includes('description')) s += 8;
    if (x.text.length >= 8 && x.text.length <= 90) s += 10;
    s += Math.min(10, x.count * 2);
    return s;
  };

  unlisted.sort((a, b) => scoreItem(b) - scoreItem(a) || a.text.localeCompare(b.text));

  return {
    dictEntryCount: dicts.size || exactSet.size,
    totalExtracted: allExtracted.size,
    coveredCount,
    unlistedTotal: unlisted.length,
    topUnlisted: unlisted.slice(0, limit)
  };
}

function redactUrlToken(rawUrl) {
  return String(rawUrl || '').replace(/([?&]token=)[^&\s"']+/gi, '$1[REDACTED]');
}

function auditCdpTargets(rawTargets, discoveredPages = []) {
  const rawList = Array.isArray(rawTargets) ? rawTargets : [];
  const pages = Array.isArray(discoveredPages) ? discoveredPages : [];
  const filtered = filterInspectablePages(rawList);
  const filteredIds = new Set(
    filtered.map((t) => String(t.id || t.webSocketDebuggerUrl || t.url || ''))
  );

  const typeBreakdown = {};
  const protocolTargets = [];
  const uncoveredProtocolTargets = [];

  for (const t of rawList) {
    if (!t || typeof t !== 'object') continue;
    const type = String(t.type || 'unknown');
    typeBreakdown[type] = (typeBreakdown[type] || 0) + 1;

    const url = String(t.url || '').trim();
    if (/^(?:plugin|sidecar):\/\//i.test(url)) {
      const key = String(t.id || t.webSocketDebuggerUrl || url);
      const matchedSwarm = isSwarmSidecarUrl(url);
      const matchedFilter = filteredIds.has(key);
      const info = {
        id: String(t.id || ''),
        type,
        title: redactUrlToken(t.title || ''),
        url: redactUrlToken(url),
        matchedSwarmSidecarUrl: matchedSwarm,
        matchedFilterInspectablePages: matchedFilter
      };
      protocolTargets.push(info);
      if (!matchedSwarm || !matchedFilter) {
        uncoveredProtocolTargets.push(info);
      }
    }
  }

  const workbenchTargets = pages.filter(
    (p) => p && p.targetKind !== 'swarm-sidecar' && !isSwarmSidecarUrl(p.url)
  );
  const swarmSidecarTargets = pages.filter(
    (p) => p && (p.targetKind === 'swarm-sidecar' || isSwarmSidecarUrl(p.url))
  );

  return {
    rawTargetCount: rawList.length,
    discoveredPageCount: pages.length,
    workbenchCount: workbenchTargets.length,
    swarmSidecarCount: swarmSidecarTargets.length,
    typeBreakdown,
    protocolTargets,
    uncoveredProtocolTargets,
    ok: uncoveredProtocolTargets.length === 0
  };
}

function fetchLoopbackText(targetUrl, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(targetUrl);
    } catch (err) {
      reject(err);
      return;
    }
    const client = parsed.protocol === 'https:' ? https : http;
    const reqOpts = {
      timeout: timeoutMs,
      ...(parsed.protocol === 'https:' ? { rejectUnauthorized: false } : {})
    };
    const req = client.get(parsed, reqOpts, (res) => {
      if (res.statusCode && res.statusCode >= 400) {
        res.resume();
        reject(new Error(`HTTP ${res.statusCode} for ${targetUrl}`));
        return;
      }
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error(`HTTP timeout for ${targetUrl}`)));
  });
}

async function evaluateCdpExpression(wsUrl, expression, { awaitPromise = false, timeoutMs = 10000 } = {}) {
  const res = await executeCdpBatch(
    wsUrl,
    [
      {
        method: 'Runtime.evaluate',
        params: {
          expression,
          awaitPromise,
          returnByValue: true
        }
      }
    ],
    timeoutMs
  );
  const entry = res && res[1];
  if (entry && entry.result && entry.result.exceptionDetails) {
    const desc =
      entry.result.exceptionDetails.exception?.description ||
      entry.result.exceptionDetails.text ||
      'Runtime.evaluate exception';
    throw new Error(desc);
  }
  return entry?.result?.result?.value;
}

async function fetchMainJsBundle(mainPage, scriptPaths = []) {
  const pageUrl = String((mainPage && mainPage.url) || '');
  const candidateRelPaths = [
    '/main.js',
    ...(Array.isArray(scriptPaths)
      ? scriptPaths.filter((s) => typeof s === 'string' && /main\.js(?:[?#]|$)/i.test(s))
      : [])
  ];
  const uniquePaths = Array.from(new Set(candidateRelPaths));

  if (/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(pageUrl)) {
    const origin = new URL(pageUrl).origin;
    for (const rel of uniquePaths) {
      const fullUrl = new URL(rel, origin).toString();
      try {
        const text = await fetchLoopbackText(fullUrl, 12000);
        if (text && text.length > 1000) {
          return { ok: true, source: fullUrl, bytes: Buffer.byteLength(text, 'utf8'), text };
        }
      } catch {}
    }
  }

  if (mainPage && mainPage.webSocketDebuggerUrl) {
    for (const rel of uniquePaths) {
      try {
        const text = await evaluateCdpExpression(
          mainPage.webSocketDebuggerUrl,
          `(async () => {
            const resp = await fetch(${JSON.stringify(rel)});
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            return await resp.text();
          })()`,
          { awaitPromise: true, timeoutMs: 15000 }
        );
        if (typeof text === 'string' && text.length > 1000) {
          return { ok: true, source: `cdp-fetch:${rel}`, bytes: Buffer.byteLength(text, 'utf8'), text };
        }
      } catch {}
    }
  }

  return { ok: false, source: '', bytes: 0, text: '', error: '无法从运行中宿主拉取 /main.js' };
}

function buildMainWorkbenchProbeExpression() {
  const prefKeysJson = JSON.stringify(OFFICIAL_OVERLAP_SPECS.map((s) => s.hostKey));
  const hookSpecsJson = JSON.stringify(CORE_HOOK_SPECS);
  return `(async () => {
    const prefKeys = ${prefKeysJson};
    const hookSpecs = ${hookSpecsJson};
    const ctx = window.__AGYPLUS_CTX__ || null;
    const out = {
      href: String(location.href || ''),
      origin: String(location.origin || ''),
      appVersion: String((window.__APP_CONFIG__ && window.__APP_CONFIG__.appVersion) || ''),
      releaseChannel: String((window.__APP_CONFIG__ && window.__APP_CONFIG__.releaseChannel) || ''),
      scripts: Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') || ''),
      ctxPresent: Boolean(ctx),
      ctxLanguage: ctx && ctx.state ? String(ctx.state.language || '') : '',
      domLanguage: String(document.documentElement?.getAttribute('data-agyplus-lang') || ''),
      nativePreviewMode: Boolean(ctx && ctx.state && ctx.state.nativePreviewMode),
      agyPlusRevision: String(window.__AGYPLUS_REVISION__ || ''),
      agyPlusState: ctx && ctx.state ? {
        sendKeyMode: ctx.state.sendKeyMode,
        fontSize: ctx.state.fontSize,
        codeFontSize: ctx.state.codeFontSize,
        customChatWidthEnabled: ctx.state.customChatWidthEnabled,
        customChatWidthPx: ctx.state.customChatWidthPx,
        draftQueueEnabled: ctx.state.draftQueueEnabled,
        telemetryPillEnabled: ctx.state.telemetryPillEnabled,
        taskCompleteNotify: ctx.state.taskCompleteNotify,
        nativePreviewMode: ctx.state.nativePreviewMode,
        labs: ctx.state.labs || {}
      } : null,
      hostPrefs: {},
      hooks: {},
      defense: {
        hasReconcileWcvBrowserHoles: Boolean(ctx && typeof ctx.reconcileWcvBrowserHoles === 'function'),
        activeBrowserHoleCount: document.querySelectorAll('[data-browser-hole]:not([data-browser-hole="false"])').length,
        ancestorHoleAttrCount: document.querySelectorAll('[data-has-browser-hole],[data-has-drawer-browser-hole],[data-has-three-layer-browser-hole]').length
      },
      localStorageEnabledFlags: [],
      serverI18n: {
        totalTested: 0,
        translatedCount: 0,
        untranslatedCount: 0,
        untranslated: [],
        modelsCount: 0,
        quotaGroupsCount: 0,
        error: ''
      },
      modelConfigs: [],
      liveDom: {
        visibleTextNodeCount: 0,
        englishCandidateCount: 0,
        englishSample: []
      }
    };

    try {
      const rawOverrides = localStorage.getItem('jetski.developer.customFlagOverrides');
      if (rawOverrides) {
        const parsed = JSON.parse(rawOverrides);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          out.localStorageEnabledFlags = Object.keys(parsed).filter((k) => parsed[k] === true).sort();
        }
      }
    } catch {}

    if (ctx && typeof ctx.getHostPref === 'function') {
      for (const k of prefKeys) {
        try {
          const v = ctx.getHostPref(k, '__UNSET__');
          out.hostPrefs[k] = v === '__UNSET__' ? null : v;
        } catch {
          out.hostPrefs[k] = null;
        }
      }
    }

    const quotaSvc =
      ctx && typeof ctx.getQuotaAgentService === 'function'
        ? (() => {
            try {
              return ctx.getQuotaAgentService();
            } catch {
              return null;
            }
          })()
        : null;

    for (const spec of hookSpecs) {
      if (spec.kind === 'boolean') {
        const val = window[spec.key];
        out.hooks[spec.key] = {
          ok: val === true,
          value: val === true,
          detail: String(val)
        };
      } else if (spec.kind === 'function') {
        const val = window[spec.key];
        out.hooks[spec.key] = {
          ok: typeof val === 'function',
          value: typeof val,
          detail: typeof val === 'function' ? 'function' : String(val)
        };
      } else if (spec.kind === 'wrappedFnName') {
        const fnName = window[spec.key];
        let wrapped = false;
        if (typeof fnName === 'string' && fnName) {
          if (fnName.startsWith('react:useMemo:')) {
            wrapped = Boolean(window.React && window.React.useMemo && window.React.useMemo.__agyplusWrapped);
          } else if (fnName.startsWith('react:createElement:')) {
            wrapped = Boolean(
              window.React && window.React.createElement && window.React.createElement.__agyplusWrapped
            );
          } else if (fnName === 'window:builtinBrowserHost') {
            wrapped = Boolean(window.builtinBrowserHost && window.builtinBrowserHost.__agyplusWcvWrapped);
          } else if (fnName === 'dom:webview:partition') {
            wrapped = Boolean(
              typeof Document !== 'undefined' &&
                Document.prototype &&
                Document.prototype.createElement &&
                Document.prototype.createElement.__agyplusWebviewWrapped
            );
          } else {
            const targetFn = window[fnName];
            wrapped = Boolean(targetFn && spec.wrapFlag && targetFn[spec.wrapFlag]);
          }
        }
        out.hooks[spec.key] = {
          ok: Boolean(typeof fnName === 'string' && fnName.length > 0 && wrapped),
          value: fnName || null,
          wrapped,
          detail: fnName ? (wrapped ? fnName + ' (wrapped)' : fnName + ' (not wrapped)') : 'missing'
        };
      } else if (spec.kind === 'quotaService') {
        const hasStatus = Boolean(quotaSvc && typeof quotaSvc.getUserStatus === 'function');
        const hasSummary = Boolean(quotaSvc && typeof quotaSvc.retrieveUserQuotaSummary === 'function');
        out.hooks[spec.key] = {
          ok: hasStatus || hasSummary,
          hasGetUserStatus: hasStatus,
          hasRetrieveUserQuotaSummary: hasSummary,
          detail: hasStatus && hasSummary
            ? 'getUserStatus + retrieveUserQuotaSummary'
            : hasStatus
            ? 'getUserStatus'
            : hasSummary
            ? 'retrieveUserQuotaSummary'
            : 'unavailable'
        };
      }
    }

    // Channel 1: Server Protobuf / Redux payload i18n verification via detached div + translateSubtree
    if (!ctx || typeof ctx.translateSubtree !== 'function') {
      out.serverI18n.error = 'ctx.translateSubtree 不可用';
    } else if (!quotaSvc) {
      out.serverI18n.error = 'ctx.getQuotaAgentService() 未就绪';
    } else {
      let cfgs = [];
      let groups = [];
      const errors = [];

      if (typeof quotaSvc.getUserStatus === 'function') {
        try {
          const us = await quotaSvc.getUserStatus({});
          cfgs = us?.userStatus?.cascadeModelConfigData?.clientModelConfigs || [];
        } catch (err) {
          errors.push('getUserStatus: ' + String(err && err.message || err));
        }
      }
      if (cfgs.length === 0 && typeof ctx.getHostServices === 'function') {
        try {
          const st = ctx.getHostServices()?.store?.getState?.();
          const usFallback = st?.userStatus?.userStatus || st?.userStatus;
          cfgs = usFallback?.cascadeModelConfigData?.clientModelConfigs || [];
        } catch {}
      }

      if (typeof quotaSvc.retrieveUserQuotaSummary === 'function') {
        try {
          const qs = await quotaSvc.retrieveUserQuotaSummary({});
          groups = qs?.response?.groups || qs?.groups || [];
        } catch (err) {
          errors.push('retrieveUserQuotaSummary: ' + String(err && err.message || err));
        }
      }
      if (groups.length === 0 && typeof ctx.getHostServices === 'function') {
        try {
          const st = ctx.getHostServices()?.store?.getState?.();
          const qMap = st?.modelQuotaApi?.queries;
          if (qMap && typeof qMap === 'object') {
            for (const qEntry of Object.values(qMap)) {
              if (qEntry && Array.isArray(qEntry.data?.groups) && qEntry.data.groups.length > 0) {
                groups = qEntry.data.groups;
                break;
              }
            }
          }
        } catch {}
      }

      out.serverI18n.modelsCount = cfgs.length;
      out.serverI18n.quotaGroupsCount = groups.length;
      if (errors.length > 0) {
        out.serverI18n.error = errors.join('; ');
      }

      out.modelConfigs = cfgs.map((c) => ({
        label: String(c?.label || ''),
        disabled: Boolean(c?.disabled),
        modelId: c?.modelOrAlias?.choice?.value ?? c?.modelOrAlias?.value ?? c?.modelId ?? null,
        choiceCase: String(c?.modelOrAlias?.choice?.case || ''),
        tagTitle: String(c?.tagTitle || ''),
        tagDescription: String(c?.tagDescription || ''),
        description: String(c?.description || ''),
        warning: String(c?.warning || c?.betaWarningMessage || '')
      }));

      const seenTexts = new Set();
      const testString = (source, rawVal) => {
        const s = String(rawVal || '').trim();
        if (!s || !/[A-Za-z]/.test(s)) return;
        const dedupeKey = source + '::' + s;
        if (seenTexts.has(dedupeKey)) return;
        seenTexts.add(dedupeKey);
        const div = document.createElement('div');
        div.textContent = s;
        ctx.translateSubtree(div, 'zh-CN');
        const after = String(div.textContent || '').trim();
        const changed = after !== s;
        const hasCjk = /[\\u4e00-\\u9fff]/.test(after);
        out.serverI18n.totalTested += 1;
        if (changed && hasCjk) {
          out.serverI18n.translatedCount += 1;
        } else {
          out.serverI18n.untranslated.push({ source, original: s, translated: after });
        }
      };

      for (const c of cfgs) {
        const tag = String(c?.label || c?.modelId || 'unknown');
        testString('model:' + tag + '.tagTitle', c?.tagTitle);
        testString('model:' + tag + '.tagDescription', c?.tagDescription);
        testString('model:' + tag + '.description', c?.description);
        testString('model:' + tag + '.warning', c?.warning);
        testString('model:' + tag + '.betaWarningMessage', c?.betaWarningMessage);
      }
      for (const g of groups) {
        const gName = String(g?.displayName || 'group');
        testString('quotaGroup:' + gName + '.displayName', g?.displayName);
        testString('quotaGroup:' + gName + '.description', g?.description);
        for (const b of (Array.isArray(g?.buckets) ? g.buckets : [])) {
          const bId = String(b?.bucketId || b?.window || 'bucket');
          testString('quotaBucket:' + bId + '.displayName', b?.displayName);
          testString('quotaBucket:' + bId + '.description', b?.description);
        }
      }
      out.serverI18n.untranslatedCount = out.serverI18n.untranslated.length;
    }

    // Channel 3: Live DOM visible text sampling (excluding code/editor/chat content)
    try {
      const isolationSel = [
        '[data-agyplus-ext]',
        '[translate="no"]:not(html)',
        '.notranslate',
        'pre',
        'code',
        '.monaco-editor',
        '.cm-editor',
        '.xterm',
        '.terminal',
        '[contenteditable]',
        '[data-lexical-editor]',
        '[data-file-uri]',
        '[data-uri]',
        '[data-project-card="true"]',
        '[data-testid="conversation-row-sidebar"] span.truncate',
        '[data-testid="user-input-step"]',
        '[data-testid="planner-response-text"]',
        '[data-testid="thinking-collapsible-trigger"] ~ div',
        '.font-mono'
      ].join(',');

      const skipBrandOrModelRe = /^(?:Antigravity|AGY\\+?|Gemini(?:\\s+\\d[\\d.]*)?(?:\\s+\\w+){0,3}(?:\\s*\\([^)]+\\))?|Claude(?:\\s+\\w+){1,3}(?:\\s*\\([^)]+\\))?|GPT[-\\s].*|Orchestrator\\s*\\([^)]+\\)|MCP|SSH|Git|PDF|HTML|CSS|JSON|CLI|API|URL|ID|OK|Pro|Ultra|Free|New|Beta|v?\\d+(?:\\.\\d+)+)$/i;
      const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
      const sampleSet = new Set();
      let node;
      let checked = 0;
      while ((node = walker.nextNode()) && checked < 4000) {
        checked += 1;
        const txt = String(node.nodeValue || '').replace(/\\s+/g, ' ').trim();
        if (!txt || txt.length < 3 || txt.length > 120) continue;
        const parent = node.parentElement;
        if (!parent) continue;
        const tag = parent.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'SVG' || tag === 'PATH') continue;
        if (parent.closest && parent.closest(isolationSel)) continue;
        const rect = parent.getBoundingClientRect ? parent.getBoundingClientRect() : null;
        if (!rect || rect.width <= 0 || rect.height <= 0) continue;

        out.liveDom.visibleTextNodeCount += 1;
        if (/[\\u4e00-\\u9fff]/.test(txt)) continue;
        if (!/[A-Za-z]{3,}/.test(txt)) continue;
        if (skipBrandOrModelRe.test(txt)) continue;
        if (/^[a-zA-Z]:[\\\\/]|^\\/|^https?:\\/\\//i.test(txt)) continue;
        if (/^[a-z0-9_.:/-]+$/.test(txt) && !txt.includes(' ')) continue;

        out.liveDom.englishCandidateCount += 1;
        if (sampleSet.size < 25) sampleSet.add(txt);
      }
      out.liveDom.englishSample = Array.from(sampleSet);
    } catch {}

    return out;
  })()`;
}

function buildSidecarProbeExpression() {
  return `(() => {
    const out = {
      url: String(location.href || ''),
      sidecarI18n: Boolean(window.__AGYPLUS_SIDECAR_I18N__),
      lang: window.__AGYPLUS_LANG__ || null,
      domLang: document.documentElement?.getAttribute('data-agyplus-lang') || null,
      revision: window.__AGYPLUS_REVISION__ || null,
      visibleTextNodeCount: 0,
      englishSample: []
    };
    try {
      const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
      const samples = new Set();
      let node;
      let scanned = 0;
      while ((node = walker.nextNode()) && scanned < 1500) {
        scanned += 1;
        const txt = String(node.nodeValue || '').replace(/\\s+/g, ' ').trim();
        if (!txt || txt.length < 3 || txt.length > 80) continue;
        const parent = node.parentElement;
        if (!parent) continue;
        if (parent.closest && parent.closest('pre,code,.font-mono,[translate="no"]:not(html),.notranslate')) continue;
        const rect = parent.getBoundingClientRect ? parent.getBoundingClientRect() : null;
        if (!rect || rect.width <= 0 || rect.height <= 0) continue;
        out.visibleTextNodeCount += 1;
        if (/[\\u4e00-\\u9fff]/.test(txt)) continue;
        if (!/[A-Za-z]{3,}/.test(txt)) continue;
        if (/^(?:@[a-z0-9_-]+|#[0-9]+|[a-z0-9_-]+\\.[a-z0-9]+|[a-z0-9_-]+-[0-9]+|Swarm|MCP|CDP|RPC|API|JSON|GIF)$/i.test(txt)) continue;
        if (samples.size < 10) samples.add(txt);
      }
      out.englishSample = Array.from(samples);
    } catch {}
    return out;
  })()`;
}

async function runHostAudit(options = {}) {
  const startedAt = Date.now();
  const port = Number(options.port) || DEFAULT_CDP_PORT;
  const repoRoot = options.repoRoot || REPO_ROOT;
  const strict = Boolean(options.strict);

  const versionBaseline = readVersionBaseline(repoRoot);
  const discovery = await discoverInspectablePages(port);

  const report = {
    timestamp: new Date().toISOString(),
    portRequested: port,
    strict,
    durationMs: 0,
    cdp: {
      connected: Boolean(discovery.connected),
      activePort: discovery.activePort || null,
      hostWithoutCdp: null,
      targets: null
    },
    version: {
      ...versionBaseline,
      liveHostVersion: '',
      releaseChannel: '',
      comparison: 'unknown',
      semverDiff: null,
      belowMinHost: false
    },
    i18n: {
      channel1Server: null,
      channel2StaticMainJs: null,
      channel3LiveDom: {
        workbench: null,
        sidecars: []
      }
    },
    overlappingSettings: [],
    labs: null,
    hooks: {
      checks: {},
      passedCount: 0,
      totalCount: CORE_HOOK_SPECS.length,
      failedCoreHooks: [],
      defense: null,
      ok: false
    },
    models: {
      pricing: null,
      fastModelAudit: null
    },
    strictFailures: [],
    warnings: [],
    ok: false
  };

  if (!discovery.connected) {
    const flaglessInfo = detectRunningHostWithoutCdp('', port);
    report.cdp.hostWithoutCdp = flaglessInfo;
    report.strictFailures.push(
      flaglessInfo.runningWithoutCdp
        ? `CDP 未连接：检测到无 --remote-debugging-port 的 Antigravity 主进程 (PID: ${flaglessInfo.pids.join(', ')})`
        : `CDP 未连接：未发现端口 ${port} 或 DevToolsActivePort 上的活跃客户端`
    );
    report.durationMs = Date.now() - startedAt;
    return report;
  }

  // A. Raw /json/list protocol audit
  let rawTargets = [];
  try {
    rawTargets = await fetchJson(`http://127.0.0.1:${discovery.activePort}/json/list`, 2000);
  } catch {
    try {
      rawTargets = await fetchJson(`http://127.0.0.1:${discovery.activePort}/json`, 2000);
    } catch {}
  }
  report.cdp.targets = auditCdpTargets(rawTargets, discovery.pages);
  if (report.cdp.targets.uncoveredProtocolTargets.length > 0) {
    report.warnings.push(
      `发现 ${report.cdp.targets.uncoveredProtocolTargets.length} 个未被覆盖的 plugin:// 或 sidecar:// 子视图目标`
    );
  }

  const mainPage =
    discovery.pages.find((p) => p.targetKind === 'workbench' || !isSwarmSidecarUrl(p.url)) ||
    discovery.pages[0] ||
    null;
  const sidecarPages = discovery.pages.filter(
    (p) => p.targetKind === 'swarm-sidecar' || isSwarmSidecarUrl(p.url)
  );

  if (!mainPage || !mainPage.webSocketDebuggerUrl) {
    report.strictFailures.push('已连接 CDP，但未找到可审计的主工作台页面目标');
    report.durationMs = Date.now() - startedAt;
    return report;
  }

  // Run main workbench probe + sidecar probes in parallel
  const mainProbePromise = evaluateCdpExpression(
    mainPage.webSocketDebuggerUrl,
    buildMainWorkbenchProbeExpression(),
    { awaitPromise: true, timeoutMs: 12000 }
  );
  const sidecarProbeExpr = buildSidecarProbeExpression();
  const sidecarProbesPromise = Promise.all(
    sidecarPages.map(async (sc) => {
      try {
        const val = await evaluateCdpExpression(sc.webSocketDebuggerUrl, sidecarProbeExpr, {
          awaitPromise: false,
          timeoutMs: 3500
        });
        return {
          ok: true,
          id: sc.id,
          title: redactUrlToken(sc.title),
          ...(val || {}),
          url: redactUrlToken((val && val.url) || sc.url)
        };
      } catch (err) {
        return {
          ok: false,
          id: sc.id,
          title: redactUrlToken(sc.title),
          url: redactUrlToken(sc.url),
          sidecarI18n: false,
          lang: null,
          error: String((err && err.message) || err)
        };
      }
    })
  );

  const [mainProbe, sidecarResults] = await Promise.all([mainProbePromise, sidecarProbesPromise]);

  // G. Version baseline comparison
  const liveHostVer = String((mainProbe && mainProbe.appVersion) || '').trim();
  report.version.liveHostVersion = liveHostVer;
  report.version.releaseChannel = String((mainProbe && mainProbe.releaseChannel) || '').trim();
  const semverDiff = compareSemver(liveHostVer, report.version.testedHostVersion);
  report.version.semverDiff = semverDiff;
  const minDiff = compareSemver(liveHostVer, report.version.minHostVersion);
  report.version.belowMinHost = minDiff !== null && minDiff < 0;
  if (semverDiff === 0) {
    report.version.comparison = 'matched';
  } else if (semverDiff !== null && semverDiff > 0) {
    report.version.comparison = 'newer-than-baseline';
    report.warnings.push(
      `宿主版本 v${liveHostVer} 高于已验证基线 v${report.version.testedHostVersion}，建议核验并同步基线`
    );
  } else if (semverDiff !== null && semverDiff < 0) {
    report.version.comparison = 'older-than-baseline';
  }

  // Fetch /main.js bundle
  const mainJsBundle = await fetchMainJsBundle(mainPage, mainProbe?.scripts || []);
  const mainJsText = mainJsBundle.ok ? mainJsBundle.text : '';
  if (!mainJsBundle.ok) {
    report.warnings.push(mainJsBundle.error || '未能拉取宿主 /main.js，跳过静态包扫描');
  }

  // B. Three-channel i18n audit
  report.i18n.channel1Server = mainProbe?.serverI18n || {
    totalTested: 0,
    translatedCount: 0,
    untranslatedCount: 0,
    untranslated: [],
    error: '主工作台探针无返回'
  };
  if (report.i18n.channel1Server.error) {
    report.warnings.push(`通道 1 服务端探针存在异常：${report.i18n.channel1Server.error}`);
  }
  if (report.i18n.channel1Server.untranslatedCount > 0) {
    report.strictFailures.push(
      `服务端模型/配额文案存在 ${report.i18n.channel1Server.untranslatedCount} 处漏译`
    );
  }

  if (mainJsText) {
    const dictSets = loadLocalI18nDictSets(repoRoot);
    const staticUi = extractMainJsUiStrings(mainJsText, dictSets, { limit: 40 });
    report.i18n.channel2StaticMainJs = {
      ok: true,
      source: mainJsBundle.source,
      bundleBytes: mainJsBundle.bytes,
      ...staticUi
    };
  } else {
    report.i18n.channel2StaticMainJs = {
      ok: false,
      error: mainJsBundle.error || '未获取到 /main.js'
    };
  }

  report.i18n.channel3LiveDom = {
    workbench: {
      url: mainProbe?.href || mainPage.url,
      ctxLanguage: mainProbe?.ctxLanguage || '',
      domLanguage: mainProbe?.domLanguage || '',
      nativePreviewMode: Boolean(mainProbe?.nativePreviewMode),
      visibleTextNodeCount: mainProbe?.liveDom?.visibleTextNodeCount || 0,
      englishCandidateCount: mainProbe?.liveDom?.englishCandidateCount || 0,
      englishSample: mainProbe?.liveDom?.englishSample || []
    },
    sidecars: sidecarResults
  };
  const uninjectedSidecars = sidecarResults.filter((s) => !s.sidecarI18n);
  if (uninjectedSidecars.length > 0) {
    report.warnings.push(
      `${uninjectedSidecars.length}/${sidecarResults.length} 个 Swarm sidecar iframe 未检测到 __AGYPLUS_SIDECAR_I18N__`
    );
  }

  // C. Official overlapping settings audit
  const hostPrefs = (mainProbe && mainProbe.hostPrefs) || {};
  const agyState = (mainProbe && mainProbe.agyPlusState) || {};
  report.overlappingSettings = OFFICIAL_OVERLAP_SPECS.map((spec) => {
    const inMainJs = mainJsText ? mainJsText.includes(spec.hostKey) : null;
    const hostPrefValue = Object.prototype.hasOwnProperty.call(hostPrefs, spec.hostKey)
      ? hostPrefs[spec.hostKey]
      : null;

    let agyPlusValue = null;
    if (spec.hostKey === 'fontSize' && agyState) {
      agyPlusValue =
        agyState.fontSize !== undefined
          ? `${agyState.fontSize}px / 代码 ${agyState.codeFontSize ?? '-'}px`
          : null;
    } else if (spec.hostKey === 'conversationWidth' && agyState) {
      agyPlusValue = agyState.customChatWidthEnabled
        ? `开启 (${agyState.customChatWidthPx || 960}px)`
        : '关闭';
    } else if (spec.hostKey === 'customContextMenusEnabled' && agyState) {
      agyPlusValue = agyState.nativePreviewMode ? '原生对比暂停' : '钩子启用';
    } else if (spec.agyPlusStateKey.startsWith('labs.')) {
      const labKey = spec.agyPlusStateKey.slice(5);
      agyPlusValue = agyState.labs ? agyState.labs[labKey] : null;
    } else if (agyState && Object.prototype.hasOwnProperty.call(agyState, spec.agyPlusStateKey)) {
      agyPlusValue = agyState[spec.agyPlusStateKey];
    }

    let status = 'coexist-ok';
    let note = spec.relation;
    if (inMainJs === false) {
      status = 'host-key-missing';
      note = '宿主 /main.js 中未检出该配置键（可能已更名或移除）';
    } else if (spec.hostKey === 'sendMessageShortcut' && hostPrefValue === 'modEnter' && agyPlusValue === 'ctrlEnter') {
      status = 'coexist-guarded';
      note = '双方均为 Ctrl/Cmd+Enter，02-observer.js 自动退让避免双重拦截';
    } else if (spec.hostKey === 'enableNotifications' && hostPrefValue === true && agyPlusValue === true) {
      status = 'double-notify-notice';
      note = '官方通知与 AGY+ 完成提醒同时开启，可能产生双重系统通知';
    } else if (spec.hostKey === 'customContextMenusEnabled' && hostPrefValue === false) {
      status = 'native-menu-disabled';
      note = '宿主关闭了自定义原生右键菜单，相关菜单钩子暂不触发';
    }

    return {
      hostKey: spec.hostKey,
      inMainJs,
      hostPrefValue,
      agyPlusFeature: spec.agyPlusFeature,
      agyPlusValue,
      status,
      note
    };
  });

  // D. Labs flags reconciliation
  const localLabFeatures = loadLocalLabFeatures(repoRoot);
  const localLegacyGraduatedFlags = loadLocalLegacyGraduatedFlags(repoRoot);
  const hostFlags = mainJsText ? extractMainJsFlags(mainJsText) : [];
  const labDiff = diffLabFlags(hostFlags, localLabFeatures, localLegacyGraduatedFlags);
  const hostFlagSet = new Set(hostFlags);
  const liveLocalStorageFlags = Array.isArray(mainProbe?.localStorageEnabledFlags)
    ? mainProbe.localStorageEnabledFlags
    : [];
  const liveDeadLocalStorageOverrides = mainJsText
    ? liveLocalStorageFlags.filter((f) => !hostFlagSet.has(f))
    : [];

  report.labs = {
    ...labDiff,
    mainJsAvailable: Boolean(mainJsText),
    liveLocalStorageEnabledFlags: liveLocalStorageFlags,
    liveDeadLocalStorageOverrides
  };
  if (mainJsText && labDiff.staleActiveFlags.length > 0) {
    report.warnings.push(
      `03-labs.js 活跃引用中存在 ${labDiff.staleActiveFlags.length} 个已在宿主移除/转正的 Flag：${labDiff.staleActiveFlags.join(', ')}`
    );
  }
  if (liveDeadLocalStorageOverrides.length > 0) {
    report.warnings.push(
      `本机 localStorage customFlagOverrides 残留 ${liveDeadLocalStorageOverrides.length} 个失效 Flag：${liveDeadLocalStorageOverrides.join(', ')}`
    );
  }

  // E. Obfuscated hooks & black-screen defense health
  const liveHooks = (mainProbe && mainProbe.hooks) || {};
  const failedCoreHooks = [];
  let passedHooks = 0;
  for (const spec of CORE_HOOK_SPECS) {
    const rec = liveHooks[spec.key] || { ok: false, detail: 'missing' };
    report.hooks.checks[spec.key] = {
      label: spec.label,
      required: spec.required,
      ...rec
    };
    if (rec.ok) {
      passedHooks += 1;
    } else if (spec.required) {
      failedCoreHooks.push(`${spec.key} (${spec.label}: ${rec.detail || 'failed'})`);
    }
  }
  report.hooks.passedCount = passedHooks;
  report.hooks.failedCoreHooks = failedCoreHooks;
  report.hooks.ok = failedCoreHooks.length === 0;

  const isThreeLayerStackMatches = mainJsText ? (mainJsText.match(/\bisThreeLayerStack\b/g) || []).length : 0;
  const wcvBrowserMatches = mainJsText ? (mainJsText.match(/\bwcvBrowser\b/g) || []).length : 0;
  const activeHoles = Number(mainProbe?.defense?.activeBrowserHoleCount || 0);
  const ancestorHoleAttrs = Number(mainProbe?.defense?.ancestorHoleAttrCount || 0);
  const orphanHoleSuspected = activeHoles === 0 && ancestorHoleAttrs > 0;

  report.hooks.defense = {
    mainJsIsThreeLayerStackCount: isThreeLayerStackMatches,
    mainJsWcvBrowserCount: wcvBrowserMatches,
    hasReconcileWcvBrowserHoles: Boolean(mainProbe?.defense?.hasReconcileWcvBrowserHoles),
    activeBrowserHoleCount: activeHoles,
    ancestorHoleAttrCount: ancestorHoleAttrs,
    orphanHoleSuspected,
    ok:
      Boolean(mainProbe?.defense?.hasReconcileWcvBrowserHoles) &&
      (!mainJsText || (isThreeLayerStackMatches > 0 && wcvBrowserMatches > 0)) &&
      !orphanHoleSuspected
  };

  if (failedCoreHooks.length > 0) {
    report.strictFailures.push(`核心混淆钩子失效 (${failedCoreHooks.length} 项)：${failedCoreHooks.join('; ')}`);
  }
  if (orphanHoleSuspected) {
    report.warnings.push(`检测到疑似孤立 WCV 浏览器挖洞属性（activeHoles=0, ancestorAttrs=${ancestorHoleAttrs}）`);
  }

  // F. Model catalog, fast model & token pricing coverage
  const liveModels = Array.isArray(mainProbe?.modelConfigs) ? mainProbe.modelConfigs : [];
  const pricingAudit = auditModelPricingCoverage(liveModels);
  const fastModelAudit = auditFastModelSelection(liveModels);
  report.models = {
    pricing: pricingAudit,
    fastModelAudit
  };
  if (pricingAudit.unpricedCount > 0) {
    report.strictFailures.push(
      `发现 ${pricingAudit.unpricedCount} 个未定价模型（落入 baseline-default）：${pricingAudit.unpriced.map((m) => m.label).join(', ')}`
    );
  }
  if (!fastModelAudit.ok) {
    report.strictFailures.push(
      `提示词优化快手模型选型异常（命中=${fastModelAudit.chosenLabel || 'none'}，deprecated=${fastModelAudit.hitsDeprecated}，orchestrator=${fastModelAudit.hitsOrchestrator}）`
    );
  }

  report.ok = report.strictFailures.length === 0;
  report.durationMs = Date.now() - startedAt;
  return report;
}

function parseCliArgs(argv = process.argv.slice(2)) {
  const opts = {
    port: DEFAULT_CDP_PORT,
    jsonMode: false,
    jsonPath: '',
    strict: false,
    help: false
  };
  const args = Array.isArray(argv) ? argv : [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = String(args[i] || '').trim();
    if (!arg) continue;
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--strict') {
      opts.strict = true;
    } else if (arg === '--json') {
      opts.jsonMode = true;
    } else if (arg.startsWith('--json=')) {
      opts.jsonMode = true;
      opts.jsonPath = arg.slice('--json='.length).trim();
    } else if (arg.startsWith('--port=')) {
      const p = Number(arg.slice('--port='.length));
      if (Number.isInteger(p) && p > 0 && p <= 65535) opts.port = p;
    } else if (arg === '--port' && i + 1 < args.length) {
      const p = Number(args[i + 1]);
      if (Number.isInteger(p) && p > 0 && p <= 65535) {
        opts.port = p;
        i += 1;
      }
    }
  }
  return opts;
}

function formatValueForDisplay(val) {
  if (val === null || val === undefined) return '未设置/默认';
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  return String(val);
}

function formatAuditReport(report) {
  const lines = [];
  const hr = '----------------------------------------------------------------';
  lines.push('================================================================');
  lines.push('  AGY+ 实机 8 维宿主升级审计报告 (Host Upgrade Audit)');
  lines.push('================================================================');
  lines.push(
    `时间: ${report.timestamp} | 耗时: ${report.durationMs}ms | 模式: ${report.strict ? 'STRICT' : 'STANDARD'}`
  );

  // A. CDP & Target Protocol
  lines.push('');
  lines.push('[A] CDP 与目标协议审计');
  lines.push(hr);
  if (!report.cdp.connected) {
    const flagless = report.cdp.hostWithoutCdp;
    lines.push(`  状态: [失败] 未连接到活跃 CDP 调试端口（已探测 DevToolsActivePort 及 ${report.portRequested}）`);
    if (flagless && flagless.runningWithoutCdp) {
      lines.push(
        `  诊断: 检测到正在运行但未携带 --remote-debugging-port 的 Antigravity 主进程 (PID: ${flagless.pids.join(', ')})`
      );
      lines.push('  建议: 执行 `node bin/agy-plus.js start --relaunch` 平滑重启，或执行 `node bin/agy-plus.js patch-shortcut` 修复快捷方式');
    } else {
      lines.push('  诊断: 未检测到运行中的 Antigravity 客户端进程，请先通过 AGY+ 启动客户端后再审计');
    }
    return lines.join('\n');
  }

  const tgt = report.cdp.targets;
  const typesStr = Object.entries(tgt.typeBreakdown || {})
    .map(([k, v]) => `${k}:${v}`)
    .join(', ');
  lines.push(
    `  CDP 端口: ${report.cdp.activePort} | 原始 /json/list: ${tgt.rawTargetCount} (${typesStr}) | 已纳管: 工作台 ${tgt.workbenchCount}, Swarm Sidecar ${tgt.swarmSidecarCount}`
  );
  if (tgt.uncoveredProtocolTargets.length === 0) {
    lines.push(
      `  协议覆盖: [通过] 全部 ${tgt.protocolTargets.length} 个 plugin:// / sidecar:// 目标均已被 isSwarmSidecarUrl & filterInspectablePages 覆盖`
    );
  } else {
    lines.push(
      `  协议覆盖: [警告] 发现 ${tgt.uncoveredProtocolTargets.length} 个未覆盖的 plugin:// / sidecar:// 目标:`
    );
    for (const u of tgt.uncoveredProtocolTargets) {
      lines.push(
        `    - [${u.type}] ${u.url} (swarmMatch=${u.matchedSwarmSidecarUrl}, filterMatch=${u.matchedFilterInspectablePages})`
      );
    }
  }

  // B. Three-channel i18n
  lines.push('');
  lines.push('[B] 三通道汉化漏译审计');
  lines.push(hr);
  const c1 = report.i18n.channel1Server || {};
  const c1Badge = c1.untranslatedCount === 0 && !c1.error ? '[通过]' : c1.untranslatedCount > 0 ? '[失败]' : '[警告]';
  lines.push(
    `  通道 1 (服务端 Protobuf / Redux 动态载荷): ${c1Badge} 实测 ${c1.totalTested || 0} 条（模型 ${c1.modelsCount || 0} 个 / 配额组 ${c1.quotaGroupsCount || 0} 组），已译 ${c1.translatedCount || 0}，漏译 ${c1.untranslatedCount || 0}`
  );
  if (c1.error) {
    lines.push(`    异常: ${c1.error}`);
  }
  if (Array.isArray(c1.untranslated) && c1.untranslated.length > 0) {
    for (const item of c1.untranslated.slice(0, 20)) {
      lines.push(`    - [${item.source}] "${item.original}" -> "${item.translated}"`);
    }
  }

  const c2 = report.i18n.channel2StaticMainJs || {};
  if (c2.ok) {
    const mb = (c2.bundleBytes / (1024 * 1024)).toFixed(2);
    lines.push(
      `  通道 2 (静态 /main.js 增量设置与命令): [信息] Bundle ${mb} MB | 本地词典 ${c2.dictEntryCount} 条 | 抽取候选 ${c2.totalExtracted} 条（已收录 ${c2.coveredCount}，未收录 ${c2.unlistedTotal}）`
    );
    if (Array.isArray(c2.topUnlisted) && c2.topUnlisted.length > 0) {
      lines.push(`    前 ${c2.topUnlisted.length} 条高优先未收录英文文案:`);
      c2.topUnlisted.forEach((item, idx) => {
        const num = String(idx + 1).padStart(2, ' ');
        lines.push(`      ${num}. [${item.fields.join(',')}] ${item.text}`);
      });
    }
  } else {
    lines.push(`  通道 2 (静态 /main.js): [跳过] ${c2.error || '未能获取 /main.js'}`);
  }

  const c3Wb = report.i18n.channel3LiveDom?.workbench || {};
  const c3Sc = report.i18n.channel3LiveDom?.sidecars || [];
  lines.push(
    `  通道 3 (实时 DOM 抽样): 主工作台 lang=${c3Wb.ctxLanguage || '未知'} (DOM=${c3Wb.domLanguage || '无'}, 原生对比=${c3Wb.nativePreviewMode ? '开' : '关'}) | 可见文本 ${c3Wb.visibleTextNodeCount}，疑似未译英文 ${c3Wb.englishCandidateCount}`
  );
  if (Array.isArray(c3Wb.englishSample) && c3Wb.englishSample.length > 0) {
    lines.push(`    主工作台未译抽样: ${c3Wb.englishSample.slice(0, 10).join(' | ')}`);
  }
  lines.push(`    Swarm Sidecar iframe (${c3Sc.length} 个):`);
  if (c3Sc.length === 0) {
    lines.push('      (当前无挂载中的 Swarm Sidecar iframe)');
  } else {
    for (const sc of c3Sc) {
      const badge = sc.sidecarI18n ? '[已注入]' : '[未注入]';
      lines.push(
        `      - ${badge} __AGYPLUS_SIDECAR_I18N__=${Boolean(sc.sidecarI18n)} | __AGYPLUS_LANG__=${sc.lang || 'null'} | DOM=${sc.domLang || 'null'} | ${sc.url}`
      );
      if (Array.isArray(sc.englishSample) && sc.englishSample.length > 0) {
        lines.push(`        未译抽样: ${sc.englishSample.slice(0, 6).join(' | ')}`);
      }
    }
  }

  // C. Overlapping official settings
  lines.push('');
  lines.push('[C] 官方重叠设置项检测');
  lines.push(hr);
  for (const row of report.overlappingSettings || []) {
    const mainTag = row.inMainJs === true ? 'main.js:有' : row.inMainJs === false ? 'main.js:缺失' : 'main.js:未知';
    const badge =
      row.status === 'host-key-missing'
        ? '[警告]'
        : row.status === 'double-notify-notice'
        ? '[提示]'
        : '[并存]';
    lines.push(
      `  ${badge} ${row.hostKey} (${mainTag}) | 宿主值=${formatValueForDisplay(row.hostPrefValue)} | AGY+=${formatValueForDisplay(row.agyPlusValue)}`
    );
    lines.push(`        对照: ${row.agyPlusFeature} — ${row.note}`);
  }

  // D. Labs flags reconciliation
  lines.push('');
  lines.push('[D] Labs 实验特性 Flag 全量对账');
  lines.push(hr);
  const labs = report.labs || {};
  if (!labs.mainJsAvailable) {
    lines.push('  状态: [跳过] 未获取到 /main.js，无法执行全量 Flag 对账');
  } else {
    const labBadge = labs.staleActiveFlags.length === 0 ? '[通过]' : '[警告]';
    lines.push(
      `  状态: ${labBadge} 宿主共 ${labs.hostFlagCount} 个 enable-* Flag | 03-labs.js 共 ${labs.featureCount} 项（活跃 ${labs.activeFeatureCount}，已转正 ${labs.graduatedFeatureCount}）`
    );
    lines.push(
      `  活跃引用校验: 有效 ${labs.activeValidFlags.length} 个，已失效/已转正残留 ${labs.staleActiveFlags.length} 个，已归档转正 ${labs.graduatedTrackedFlags.length} 个`
    );
    if (labs.staleActiveFlags.length > 0) {
      lines.push('  已失效/已转正的活跃引用 Flag:');
      for (const detail of labs.staleActiveFlagDetails || []) {
        lines.push(`    - ${detail.flag} (来自 ${detail.featureId}.${detail.field})`);
      }
    }
    if (labs.reappearedGraduatedFlags && labs.reappearedGraduatedFlags.length > 0) {
      lines.push(`  已归档但宿主重新出现的 Flag: ${labs.reappearedGraduatedFlags.join(', ')}`);
    }
    if (labs.liveDeadLocalStorageOverrides && labs.liveDeadLocalStorageOverrides.length > 0) {
      lines.push(
        `  本机 localStorage 残留失效覆写 (${labs.liveDeadLocalStorageOverrides.length}): ${labs.liveDeadLocalStorageOverrides.join(', ')}`
      );
    }
    lines.push(
      `  宿主新增未收录高价值 Flag (${labs.highValueNewFlags.length} / 总未收录 ${labs.untrackedHostFlags.length}):`
    );
    for (const f of (labs.highValueNewFlags || []).slice(0, 25)) {
      lines.push(`    - ${f}`);
    }
    if ((labs.highValueNewFlags || []).length > 25) {
      lines.push(`    ... 其余 ${labs.highValueNewFlags.length - 25} 项请加 --json 查看完整列表`);
    }
  }

  // E. Obfuscated hooks & black-screen defense
  lines.push('');
  lines.push('[E] 混淆钩子与黑屏防线健康度');
  lines.push(hr);
  const hkBadge = report.hooks.ok ? '[通过]' : '[失败]';
  lines.push(`  运行时钩子: ${hkBadge} ${report.hooks.passedCount}/${report.hooks.totalCount} 正常`);
  for (const spec of CORE_HOOK_SPECS) {
    const rec = report.hooks.checks[spec.key] || { ok: false, detail: 'missing' };
    lines.push(`    - [${rec.ok ? 'OK' : 'FAIL'}] ${spec.key} (${spec.label}): ${rec.detail || ''}`);
  }
  const def = report.hooks.defense || {};
  lines.push(
    `  黑屏防线: [${def.ok ? '通过' : '警告'}] main.js isThreeLayerStack=${def.mainJsIsThreeLayerStackCount}, wcvBrowser=${def.mainJsWcvBrowserCount} | reconcileWcvBrowserHoles=${def.hasReconcileWcvBrowserHoles ? '就绪' : '缺失'} | activeHoles=${def.activeBrowserHoleCount}, ancestorAttrs=${def.ancestorHoleAttrCount}`
  );

  // F. Model catalog, fast model & token pricing
  lines.push('');
  lines.push('[F] 模型目录、快手模型与 Token 单价审计');
  lines.push(hr);
  const pr = report.models.pricing || {};
  const fm = report.models.fastModelAudit || {};
  lines.push(
    `  Token 单价覆盖: [${pr.ok ? '通过' : '失败'}] 在线模型 ${pr.total || 0} 个，已精确映射 ${pr.pricedCount || 0} 个，未定价 ${pr.unpricedCount || 0} 个`
  );
  if (Array.isArray(pr.unpriced) && pr.unpriced.length > 0) {
    for (const m of pr.unpriced) {
      lines.push(`    - [未定价] ${m.label} (id=${m.modelId || 'N/A'}, key=${m.pricingKey})`);
    }
  }
  if (Array.isArray(pr.leavingSoonOrNotice) && pr.leavingSoonOrNotice.length > 0) {
    lines.push(`  即将下线/公告模型 (${pr.leavingSoonOrNotice.length} 个):`);
    for (const m of pr.leavingSoonOrNotice) {
      lines.push(`    - ${m.label} [${m.tagTitle}]: ${m.tagDescription || '(无说明)'}`);
    }
  }
  lines.push(
    `  提示词优化快手模型核验 (06-prompt-optimizer.js): [${fm.ok ? '通过' : '失败'}] 模拟命中="${fm.chosenLabel || '无'}" (id=${fm.chosenModelId ?? 'N/A'}, tag="${fm.chosenTagTitle || ''}") | 排除Orchestrator=${!fm.hitsOrchestrator} | 排除下线=${!fm.hitsDeprecated}`
  );

  // G. Version baseline
  lines.push('');
  lines.push('[G] 版本基线对比');
  lines.push(hr);
  const ver = report.version;
  const cmpZh =
    ver.comparison === 'matched'
      ? '与基线一致'
      : ver.comparison === 'newer-than-baseline'
      ? '宿主高于当前基线（需跟进升级审计）'
      : ver.comparison === 'older-than-baseline'
      ? '宿主低于当前基线'
      : '未知';
  lines.push(`  AGY+ 版本: v${ver.agyPlusVersion}`);
  lines.push(
    `  已验证宿主基线: v${ver.testedHostVersion} (来源: ${ver.testedHostVersionSource}) | 最低兼容: v${ver.minHostVersion}`
  );
  lines.push(
    `  实机宿主版本: ${ver.liveHostVersion ? `v${ver.liveHostVersion}` : '未知'}${ver.releaseChannel ? ` (${ver.releaseChannel})` : ''} -> ${cmpZh}`
  );

  // Summary
  lines.push('');
  lines.push('================================================================');
  lines.push(
    `  总结: 严格失败项 ${report.strictFailures.length} | 关注警告项 ${report.warnings.length} | 结论: ${
      report.strictFailures.length === 0 ? '通过 (PASS)' : '存在阻断项 (FAIL)'
    }`
  );
  if (report.strictFailures.length > 0) {
    lines.push('  严格阻断明细:');
    for (const f of report.strictFailures) {
      lines.push(`    [!] ${f}`);
    }
  }
  if (report.warnings.length > 0) {
    lines.push('  警告与待跟进项:');
    for (const w of report.warnings) {
      lines.push(`    [*] ${w}`);
    }
  }
  lines.push('================================================================');
  return lines.join('\n');
}

function printCliHelp() {
  console.log(
    [
      '用法: node scripts/audit-host.js [选项]',
      '',
      '选项:',
      '  --port=<num>      指定 CDP 调试端口（默认 9229，优先自动读取 DevToolsActivePort）',
      '  --json[=<path>]   输出 JSON 报告；不带路径时直接打印到 stdout，带路径时写入文件',
      '  --strict          严格模式：存在核心钩子失效、服务端文案漏译、未定价模型或快手选型异常时返回非零退出码',
      '  -h, --help        显示帮助信息'
    ].join('\n')
  );
}

async function main() {
  const cli = parseCliArgs(process.argv.slice(2));
  if (cli.help) {
    printCliHelp();
    return;
  }

  const report = await runHostAudit({
    port: cli.port,
    strict: cli.strict
  });

  if (cli.jsonMode && !cli.jsonPath) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    if (cli.jsonMode && cli.jsonPath) {
      const outFile = path.resolve(cli.jsonPath);
      fs.mkdirSync(path.dirname(outFile), { recursive: true });
      fs.writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    }
    console.log(formatAuditReport(report));
    if (cli.jsonMode && cli.jsonPath) {
      console.log(`\nJSON 报告已写入: ${path.resolve(cli.jsonPath)}`);
    }
  }

  if (!report.cdp.connected) {
    process.exitCode = 1;
  } else if (cli.strict && report.strictFailures.length > 0) {
    process.exitCode = 1;
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('[audit-host] 执行异常:', err && err.stack ? err.stack : err);
    process.exitCode = 1;
  });
}

module.exports = {
  REPO_ROOT,
  DEFAULT_CDP_PORT,
  FALLBACK_TESTED_HOST_VERSION,
  FALLBACK_MIN_HOST_VERSION,
  OFFICIAL_OVERLAP_SPECS,
  CORE_HOOK_SPECS,
  normText,
  compareSemver,
  readVersionBaseline,
  parseLabFeaturesFromSource,
  loadLocalLabFeatures,
  parseLegacyGraduatedFlagsFromSource,
  loadLocalLegacyGraduatedFlags,
  extractMainJsFlags,
  diffLabFlags,
  auditModelPricingCoverage,
  auditFastModelSelection,
  isLikelyUiEnglishText,
  loadLocalI18nDictSets,
  extractMainJsUiStrings,
  auditCdpTargets,
  parseCliArgs,
  formatAuditReport,
  runHostAudit
};
