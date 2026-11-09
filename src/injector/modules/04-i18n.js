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
  'or', 'file', 'files', 'help', 'app', 'plan', 'search'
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

const i18nCache = window.__AGYPLUS_I18N_CACHE__ || {
  origTextMap: new WeakMap(),
  lastZhTextMap: new WeakMap(),
  origAttrMap: new WeakMap()
};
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

function translateUsageText(value) {
  const limit = value.match(/^([0-9]+)(?:h|[- ]hours?)\s+limit$/i);
  if (limit) return limit[1] + ' 小时限额';
  const remaining = value.match(/^([0-9]+(?:\.[0-9]+)?\s*%|%)\s+left$/i);
  if (remaining) return remaining[1] + ' 剩余';
  const reset = value.match(/^(?:Resets|Refreshes)\s+in\s+(.+)$/i);
  if (reset) {
    const duration = formatUsageDuration(reset[1]);
    if (duration) return duration + ' 后重置';
  }
  return null;
}

function translateDynamicString(valNorm, node) {
  if (!valNorm || isFilePathOrUri(valNorm)) return null;
  const usageTrans = translateUsageText(valNorm);
  if (usageTrans) return usageTrans;
  const shortcutTrans = translateWithShortcut(valNorm);
  if (shortcutTrans) return shortcutTrans;
  if (map.has(valNorm)) return map.get(valNorm);
  const valLower = valNorm.toLowerCase();
  if (lowerMap.has(valLower)) return lowerMap.get(valLower);

  let m;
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
  if ((m = valNorm.match(/^See all\s*\((\d+)\)$/i))) return `显示全部 (${m[1]})`;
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
    for (const [key, translated] of longEntries) {
      if (key.length <= valNorm.length && valNorm.includes(key)) {
        return valNorm.split(key).join(translated);
      } else if (isTruncated && cleanVal.length >= 30 && key.toLowerCase().startsWith(cleanVal)) {
        return translated;
      }
    }
  }

  void node;
  return null;
}

function translateContextMenuItems(items) {
  if (!Array.isArray(items) || ctx.state.language === 'en-US') return items;
  return items.map((item) => {
    if (!item || typeof item !== 'object') return item;
    const next = { ...item };
    if (typeof next.label === 'string') {
      let trimmed = norm(next.label);
      let isDefault = false;
      if (/\s*\((?:Default|默认)\)$/i.test(trimmed)) {
        trimmed = trimmed.replace(/\s*\((?:Default|默认)\)$/i, '').trim();
        isDefault = true;
      }
      const zh = translateDynamicString(trimmed, null);
      if (zh) {
        next.label = isDefault ? `${zh} (默认)` : zh;
      }
    }
    if (Array.isArray(next.submenu)) next.submenu = translateContextMenuItems(next.submenu);
    if (Array.isArray(next.items)) next.items = translateContextMenuItems(next.items);
    return next;
  });
}

try {
  if (window.electronNative && !window.electronNative._agyplusCtxMenuHooked) {
    const origShow = window.electronNative.showContextMenu;
    if (typeof origShow === 'function') {
      window.electronNative._agyplusCtxMenuHooked = true;
      window.electronNative.showContextMenu = function (items) {
        try {
          items = translateContextMenuItems(items);
        } catch {}
        return origShow.call(this, items);
      };
    }
  }
} catch {}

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
  if (raw && targetLang !== 'en-US' && lastZh === raw) return;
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
  if (zhCore && zhCore !== origRec.origEn) {
    const nextVal = (origRec.lead || '') + zhCore.trim() + (origRec.trail || '');
    lastZhTextMap.set(node, nextVal);
    if (node.nodeValue !== nextVal) {
      node.nodeValue = nextVal;
    }
  } else {
    const fallbackVal = raw || origRec.raw || origRec.origEn;
    lastZhTextMap.set(node, fallbackVal);
    if (node.nodeValue !== fallbackVal) {
      node.nodeValue = fallbackVal;
    }
  }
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

    if (current && targetLang !== 'en-US' && rec && rec.lastZh === current) continue;
    if (current && targetLang === 'en-US' && rec && rec.origRaw === current) continue;

    if (!checkedIsolation) {
      if (isCodeOrEditor(el)) return;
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
      if (zh && current !== zh) {
        entry.lastZh = zh;
        el.setAttribute(attr, zh);
      } else {
        const fallbackAttr = current || entry.origRaw || entry.origEn;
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
  if (isIsolatedElementSelf(node)) return;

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
  if (typeof ctx.refreshModalControls === 'function') ctx.refreshModalControls();
};

ctx.handleDomMutations = function handleDomMutations(mutations) {
  const lang = ctx.state.language;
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
