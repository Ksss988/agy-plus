const ENTRY_BTN_ATTR = 'entry-btn';
const MODAL_ATTR = 'settings-modal';

const UI_FONT_PRESETS = [13, 14, 15, 16, 18];
const CODE_FONT_PRESETS = [12, 13, 14, 15, 16];
const UI_SCALE_PRESETS = [90, 100, 110, 125];
const CHAT_WIDTH_PRESETS = [800, 960, 1120, 1280];

const GROUP_WRAP_CLS =
  'inline-flex items-center rounded-lg border border-border bg-secondary/20 p-0.5 gap-0.5 select-none h-8';
const GROUP_ITEM_CLS =
  'inline-flex items-center justify-center transition-colors text-secondary-foreground outline-none cursor-pointer border-none bg-transparent shrink-0 select-none h-full hover:text-foreground data-[pressed]:bg-secondary data-[pressed]:text-foreground text-sm px-2 rounded-md gap-1.5 tabular-nums';

let activeTab = window.__AGYPLUS_ACTIVE_TAB__ || 'appearance';
let bridgeOnline = true;

function isZh() {
  return ctx.state.language !== 'en-US';
}

function t(zh, en) {
  return isZh() ? zh : en;
}

function createEntryButtonElement(referenceBtn) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.setAttribute('data-agyplus-ext', ENTRY_BTN_ATTR);
  btn.setAttribute('translate', 'no');
  btn.className =
    referenceBtn?.className ||
    'agy-button agy-button-custom inline-flex items-center font-normal transition-colors select-none outline-none cursor-pointer flex-grow w-full justify-start h-8 min-w-0 gap-1.5 px-2 py-1 rounded-lg bg-transparent text-secondary-foreground hover:bg-sidebar-muted hover:text-foreground';
  btn.title = t('AGY+ 设置 (Alt+P)', 'AGY+ Settings (Alt+P)');

  const iconWrap = document.createElement('span');
  iconWrap.className = 'shrink-0 flex items-center text-muted-foreground';
  iconWrap.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z"/></svg>`;

  const labelWrap = document.createElement('span');
  labelWrap.className = 'flex-grow text-start truncate min-w-0 text-sm';
  labelWrap.textContent = 'AGY+';

  const badge = document.createElement('span');
  badge.setAttribute('data-agyplus-role', 'entry-badge');
  badge.className = 'text-[10px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground font-mono shrink-0';
  badge.textContent = `${ctx.state.fontSize}px`;

  btn.appendChild(iconWrap);
  btn.appendChild(labelWrap);
  btn.appendChild(badge);

  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    ctx.toggleModal();
  });

  return btn;
}

ctx.refreshEntryButton = function refreshEntryButton() {
  const btn = document.querySelector(`[data-agyplus-ext="${ENTRY_BTN_ATTR}"]`);
  if (!btn) return;
  btn.title = t('AGY+ 设置 (Alt+P)', 'AGY+ Settings (Alt+P)');
  const badge = btn.querySelector('[data-agyplus-role="entry-badge"]');
  if (badge) badge.textContent = `${ctx.state.fontSize}px`;
};

ctx.ensureEntryButton = function ensureEntryButton() {
  if (document.querySelector(`[data-agyplus-ext="${ENTRY_BTN_ATTR}"]`)) return true;
  const settingsBtn = document.querySelector('[data-testid="settings-button"]');
  if (!settingsBtn) return false;
  const rowContainer = settingsBtn.parentElement;
  if (!rowContainer || !rowContainer.parentElement) return false;
  const entryRow = document.createElement('div');
  entryRow.setAttribute('data-agyplus-ext', 'entry-row');
  entryRow.className = rowContainer.className || 'flex items-center gap-1 min-w-0';
  entryRow.appendChild(createEntryButtonElement(settingsBtn));
  rowContainer.parentElement.insertBefore(entryRow, rowContainer);
  return true;
};

function createSection(titleText) {
  const sec = document.createElement('div');
  sec.className = 'space-y-2';
  if (titleText) {
    const h3 = document.createElement('h3');
    h3.className = 'm-0 text-sm font-medium text-foreground';
    h3.textContent = titleText;
    sec.appendChild(h3);
  }
  const card = document.createElement('div');
  card.className = 'agy-card bg-transparent rounded-xl border border-border overflow-hidden divide-y divide-border';
  sec.appendChild(card);
  return { sec, card };
}

function createRow(label, desc, rightControl) {
  const row = document.createElement('div');
  row.className = 'py-2 px-3 w-full bg-transparent flex justify-between gap-4 items-center';

  const left = document.createElement('div');
  left.className = 'flex-1 flex flex-col gap-0.5 min-w-0';

  const titleEl = document.createElement('span');
  titleEl.className = 'text-sm text-foreground';
  titleEl.textContent = label;
  left.appendChild(titleEl);

  if (desc) {
    const descEl = document.createElement('span');
    descEl.className = 'text-xs text-muted-foreground whitespace-pre-wrap';
    descEl.textContent = desc;
    left.appendChild(descEl);
  }

  const right = document.createElement('div');
  right.className = 'shrink-0 flex items-center gap-2';
  if (rightControl) right.appendChild(rightControl);

  row.appendChild(left);
  row.appendChild(right);
  return row;
}

function createNativeSwitch(checked, onToggle) {
  const sw = document.createElement('button');
  sw.type = 'button';
  sw.setAttribute('role', 'switch');
  sw.setAttribute('aria-checked', String(Boolean(checked)));
  sw.className = `relative inline-flex items-center rounded-full transition-colors duration-200 ease-in-out shrink-0 h-6 w-11 cursor-pointer border-none outline-none ${
    checked ? 'bg-primary' : 'bg-secondary'
  }`;

  const thumb = document.createElement('span');
  thumb.className =
    'inline-block rounded-full bg-white transition-transform duration-200 ease-in-out shadow-sm h-4 w-4 pointer-events-none';
  thumb.style.transform = `translateX(${checked ? '24px' : '4px'})`;
  sw.appendChild(thumb);

  sw.addEventListener('click', () => onToggle(!checked));
  return sw;
}

function createToggleGroup(options, currentVal, onSelect) {
  const group = document.createElement('div');
  group.className = GROUP_WRAP_CLS;
  for (const opt of options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = GROUP_ITEM_CLS;
    if (String(opt.value) === String(currentVal)) {
      btn.setAttribute('data-pressed', '');
    }
    btn.textContent = opt.label;
    btn.addEventListener('click', () => onSelect(opt.value));
    group.appendChild(btn);
  }
  return group;
}

function createStepperGroup(presets, currentVal, minVal, maxVal, unit, onChange, step = 1) {
  const wrap = document.createElement('div');
  wrap.className = 'inline-flex items-center gap-1.5 flex-wrap justify-end';

  const presetOpts = presets.map((v) => ({ value: v, label: `${v}${unit}` }));
  wrap.appendChild(createToggleGroup(presetOpts, currentVal, onChange));

  const stepGroup = document.createElement('div');
  stepGroup.className = GROUP_WRAP_CLS;

  const minus = document.createElement('button');
  minus.type = 'button';
  minus.className = GROUP_ITEM_CLS;
  minus.textContent = '−';
  minus.disabled = currentVal <= minVal;
  minus.addEventListener('click', () => onChange(Math.max(minVal, currentVal - step)));

  const badge = document.createElement('span');
  badge.className = 'inline-flex items-center justify-center text-xs font-medium text-foreground px-2 min-w-[44px] tabular-nums select-none';
  badge.textContent = `${currentVal}${unit}`;

  const plus = document.createElement('button');
  plus.type = 'button';
  plus.className = GROUP_ITEM_CLS;
  plus.textContent = '+';
  plus.disabled = currentVal >= maxVal;
  plus.addEventListener('click', () => onChange(Math.min(maxVal, currentVal + step)));

  stepGroup.appendChild(minus);
  stepGroup.appendChild(badge);
  stepGroup.appendChild(plus);
  wrap.appendChild(stepGroup);
  return wrap;
}

function createPageScaffold(title, desc) {
  const outer = document.createElement('div');
  outer.className = 'p-6 flex flex-col gap-4 w-full max-w-2xl mx-auto';

  const header = document.createElement('div');
  header.className = 'flex flex-col gap-2 w-full mb-2 bg-transparent';
  header.innerHTML = `<div class="flex justify-between items-start gap-4 w-full bg-transparent pr-8 lg:pr-0"><div class="flex-1 flex flex-col gap-1 min-w-0 bg-transparent"><h2 class="text-xl m-0 font-medium truncate flex-1 text-foreground"></h2><div class="text-sm text-muted-foreground bg-transparent"></div></div></div>`;
  header.querySelector('h2').textContent = title;
  header.querySelector('div.text-sm').textContent = desc;

  const sections = document.createElement('div');
  sections.className = 'flex flex-col gap-8 w-full';

  outer.appendChild(header);
  outer.appendChild(sections);
  return { outer, sections };
}

function renderAppearanceTab(container) {
  const s = ctx.state;
  const { outer, sections } = createPageScaffold(
    t('外观与排版', 'Appearance & Typography'),
    t('定制界面语言、全局缩放比例、正文与代码字体排版。', 'Configure interface language, zoom scale, and typography.')
  );

  const langSec = createSection(t('语言与全局缩放', 'Language & Interface Scale'));
  langSec.card.appendChild(
    createRow(
      t('界面显示语言', 'Interface Language'),
      t('实时切换客户端界面中英文显示（自动隔离代码块与对话正文）。', 'Switch UI language between Chinese and English in real time.'),
      createToggleGroup(
        [
          { value: 'zh-CN', label: '简体中文' },
          { value: 'en-US', label: 'English' }
        ],
        s.language,
        (val) => ctx.setLanguage(val)
      )
    )
  );
  langSec.card.appendChild(
    createRow(
      t('窗口整体缩放', 'Interface Zoom'),
      t('按比例缩放整体界面视图（75% – 150%，默认 100%）。', 'Scale overall interface viewport (75% – 150%, default 100%).'),
      createStepperGroup(UI_SCALE_PRESETS, s.uiScale || 100, 75, 150, '%', (val) => ctx.updateSetting({ uiScale: val }), 5)
    )
  );
  sections.appendChild(langSec.sec);

  const fontSec = createSection(t('字号与字体排版', 'Typography & Fonts'));
  fontSec.card.appendChild(
    createRow(
      t('对话与界面字号', 'UI & Chat Font Size'),
      t('调节对话消息、Markdown 文档及表单正文字号（默认 14px）。', 'Adjust font size for conversation messages and markdown prose (default 14px).'),
      createStepperGroup(UI_FONT_PRESETS, s.fontSize, s.minFontSize, s.maxFontSize, 'px', (val) => ctx.setFontSize(val), 1)
    )
  );
  fontSec.card.appendChild(
    createRow(
      t('对话正文行高', 'Conversation Line Height'),
      t('调节长篇回复与文档阅读的段落行间距。', 'Adjust line spacing for conversation messages and markdown blocks.'),
      createToggleGroup(
        [
          { value: 'compact', label: t('紧凑', 'Compact') },
          { value: 'default', label: t('标准', 'Default') },
          { value: 'relaxed', label: t('宽松', 'Relaxed') }
        ],
        s.chatLineHeight || 'default',
        (val) => ctx.updateSetting({ chatLineHeight: val })
      )
    )
  );
  fontSec.card.appendChild(
    createRow(
      t('代码与终端字号', 'Code & Terminal Font Size'),
      t('独立调节代码块、Monaco 编辑器与内置终端字号（默认 13px）。', 'Adjust font size for code blocks, Monaco editor, and terminal (default 13px).'),
      createStepperGroup(CODE_FONT_PRESETS, s.codeFontSize, s.minCodeFontSize, s.maxCodeFontSize, 'px', (val) => ctx.setCodeFontSize(val), 1)
    )
  );
  fontSec.card.appendChild(
    createRow(
      t('代码等宽字体', 'Code Font Family'),
      t('选择代码区块与终端优先使用的等宽编程字体。', 'Select preferred monospace font family for code blocks and terminal.'),
      createToggleGroup(
        [
          { value: 'default', label: t('系统默认', 'Default') },
          { value: 'JetBrains Mono', label: 'JetBrains' },
          { value: 'Fira Code', label: 'Fira Code' },
          { value: 'Cascadia Code', label: 'Cascadia' },
          { value: 'Consolas', label: 'Consolas' }
        ],
        s.codeFontFamily || 'default',
        (val) => ctx.updateSetting({ codeFontFamily: val })
      )
    )
  );
  sections.appendChild(fontSec.sec);

  container.appendChild(outer);
}

function renderConversationTab(container) {
  const s = ctx.state;
  const { outer, sections } = createPageScaffold(
    t('对话与阅读', 'Conversation & Reading'),
    t('优化大屏阅读宽度、消息间距、长代码块展示与输入框粘贴体验。', 'Optimize conversation width, spacing, code block display, and paste behavior.')
  );

  const layoutSec = createSection(t('对话流布局', 'Conversation Layout'));
  layoutSec.card.appendChild(
    createRow(
      t('自定义对话最大宽度', 'Custom Conversation Max Width'),
      t('突破官方固定四档宽度限制，按像素值自由设定大屏居中阅读宽度。', 'Override default preset widths with a custom pixel max-width.'),
      createNativeSwitch(Boolean(s.customChatWidthEnabled), (val) => ctx.updateSetting({ customChatWidthEnabled: val }))
    )
  );
  if (s.customChatWidthEnabled) {
    layoutSec.card.appendChild(
      createRow(
        t('最大宽度数值 (px)', 'Max Width (px)'),
        t('设定主对话流与输入框的最大像素宽度（680px – 1600px）。', 'Set maximum width in pixels (680px – 1600px).'),
        createStepperGroup(
          CHAT_WIDTH_PRESETS,
          s.customChatWidthPx || 960,
          680,
          1600,
          'px',
          (val) => ctx.updateSetting({ customChatWidthPx: val }),
          40
        )
      )
    );
  }
  layoutSec.card.appendChild(
    createRow(
      t('紧凑消息间距', 'Compact Message Spacing'),
      t('缩减多轮对话与工具步骤之间的垂直留白，单屏展示更多上下文。', 'Reduce vertical padding between conversation turns for higher density.'),
      createNativeSwitch(Boolean(s.compactMode), (val) => ctx.updateSetting({ compactMode: val }))
    )
  );
  layoutSec.card.appendChild(
    createRow(
      t('精简细滚动条', 'Sleek Thin Scrollbars'),
      t('将全局滚动条优化为 5px 半透明圆角样式。', 'Use sleek 5px auto-dimming scrollbars across panels.'),
      createNativeSwitch(s.thinScrollbars !== false, (val) => ctx.updateSetting({ thinScrollbars: val }))
    )
  );
  sections.appendChild(layoutSec.sec);

  const codeSec = createSection(t('代码块与输入优化', 'Code Blocks & Input'));
  codeSec.card.appendChild(
    createRow(
      t('代码块自动换行', 'Code Block Word Wrap'),
      t('在对话回复的代码块中自动折行超长代码，免去频繁横向滚动。', 'Wrap long lines inside chat code blocks instead of scrolling horizontally.'),
      createNativeSwitch(Boolean(s.codeBlockWordWrap), (val) => ctx.updateSetting({ codeBlockWordWrap: val }))
    )
  );
  codeSec.card.appendChild(
    createRow(
      t('长代码块自动限高', 'Cap Long Code Block Height'),
      t('将对话中超过 360px 的长代码块转为内部独立滚动，避免单段代码刷屏。', 'Constrain chat code blocks to 360px max-height with internal scrolling.'),
      createNativeSwitch(Boolean(s.collapseLongCodeBlocks), (val) => ctx.updateSetting({ collapseLongCodeBlocks: val }))
    )
  );
  codeSec.card.appendChild(
    createRow(
      t('富文本粘贴纯净化', 'Paste Plain-Text Fix'),
      t('从网页、飞书或 Word 粘贴文本到输入框时自动剥离冗余格式（不影响截图粘贴）。', 'Strip rich-text HTML noise when pasting into the composer while preserving image pastes.'),
      createNativeSwitch(Boolean(s.pastePlainTextFix), (val) => ctx.updateSetting({ pastePlainTextFix: val }))
    )
  );
  sections.appendChild(codeSec.sec);

  container.appendChild(outer);
}

function renderLabsTab(container) {
  const features = ctx.LAB_FEATURES || [];
  const activeCount = typeof ctx.getActiveCustomFlagCount === 'function' ? ctx.getActiveCustomFlagCount() : 0;

  const { outer, sections } = createPageScaffold(
    t('实验特性', 'Native Labs'),
    t(
      `一键开启客户端内置但默认未公开的实验特性（当前已激活 ${activeCount} 项底层开关）。`,
      `Unlock built-in gated capabilities (${activeCount} active flag overrides).`
    )
  );

  const labSec = createSection(t('内置特性开关', 'Built-in Feature Flags'));
  for (const item of features) {
    const enabled = Boolean(ctx.state.labs && ctx.state.labs[item.id]);
    labSec.card.appendChild(
      createRow(
        isZh() ? item.zhTitle : item.enTitle,
        isZh() ? item.zhTip : item.enTip,
        createNativeSwitch(enabled, (next) => ctx.toggleLabFeature(item.id, next))
      )
    );
  }
  sections.appendChild(labSec.sec);

  container.appendChild(outer);
}

function renderAboutTab(container) {
  const { outer, sections } = createPageScaffold(
    t('工具与关于', 'Tools & About'),
    t('本地回环服务状态、窗口快捷操作与版本信息。', 'Loopback bridge status, window tools, and version info.')
  );

  const statusSec = createSection(t('运行状态与操作', 'Runtime Status & Actions'));

  const statusBadge = document.createElement('span');
  statusBadge.className = `text-xs font-medium px-2 py-0.5 rounded-md ${
    bridgeOnline ? 'bg-secondary text-foreground' : 'bg-secondary/50 text-muted-foreground'
  }`;
  statusBadge.textContent = bridgeOnline
    ? t(`已连接 (127.0.0.1:${ctx.state.bridgePort})`, `Connected (127.0.0.1:${ctx.state.bridgePort})`)
    : t('离线 (仅本地缓存)', 'Offline (LocalStorage)');

  statusSec.card.appendChild(
    createRow(
      t('本地守护桥接服务', 'Local Bridge Daemon'),
      t('负责持久化配置文件并在文件更新时自动热重载注入。', 'Persists settings to disk and hot-reloads runtime modules.'),
      statusBadge
    )
  );

  const cdpBadge = document.createElement('span');
  cdpBadge.className = 'text-xs font-mono px-2 py-0.5 rounded-md bg-secondary text-muted-foreground';
  cdpBadge.textContent = `127.0.0.1:${ctx.state.cdpPort} · rev ${ctx.state.revision || '0.2.0'}`;
  statusSec.card.appendChild(
    createRow(
      t('调试端口与模块版本', 'CDP Port & Revision'),
      t('非侵入式回环连接，不修改官方安装包与签名。', 'Non-invasive loopback attachment without modifying app.asar.'),
      cdpBadge
    )
  );

  const actionGroup = document.createElement('div');
  actionGroup.className = GROUP_WRAP_CLS;
  const reloadBtn = document.createElement('button');
  reloadBtn.type = 'button';
  reloadBtn.className = GROUP_ITEM_CLS;
  reloadBtn.textContent = t('重载界面窗口', 'Reload Window');
  reloadBtn.addEventListener('click', () => window.location.reload());
  actionGroup.appendChild(reloadBtn);

  statusSec.card.appendChild(
    createRow(
      t('重新加载客户端视图', 'Reload Client View'),
      t('当切换需要启动期读取的实验特性开关后，可一键重载窗口使其生效。', 'Reload renderer window to apply startup-gated feature flags.'),
      actionGroup
    )
  );

  sections.appendChild(statusSec.sec);
  container.appendChild(outer);
}

function checkBridgeStatus() {
  const port = ctx.state.bridgePort;
  if (!port) return;
  fetch(`http://127.0.0.1:${port}/api/health`)
    .then((r) => r.json())
    .then((d) => {
      const next = Boolean(d && d.ok);
      if (next !== bridgeOnline) {
        bridgeOnline = next;
        if (activeTab === 'about') ctx.refreshModalControls();
      }
    })
    .catch(() => {
      if (bridgeOnline) {
        bridgeOnline = false;
        if (activeTab === 'about') ctx.refreshModalControls();
      }
    });
}

ctx.refreshModalControls = function refreshModalControls() {
  ctx.refreshEntryButton();
  const modal = document.querySelector(`[data-agyplus-ext="${MODAL_ATTR}"]`);
  if (!modal) return;

  const navCol = modal.querySelector('[data-agyplus-role="nav-items"]');
  const bodyCol = modal.querySelector('[data-agyplus-role="body"]');
  if (!navCol || !bodyCol) return;

  const tabs = [
    { id: 'appearance', label: t('外观与排版', 'Appearance') },
    { id: 'conversation', label: t('对话与阅读', 'Conversation') },
    { id: 'labs', label: t('实验特性', 'Native Labs') },
    { id: 'about', label: t('工具与关于', 'Tools & About') }
  ];

  navCol.innerHTML = '';
  for (const tab of tabs) {
    const isActive = activeTab === tab.id;
    const itemWrap = document.createElement('div');
    itemWrap.className = 'relative group/nav-item mx-2';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `flex items-center gap-1.5 w-full px-2 py-1 rounded-lg cursor-pointer border-none bg-transparent text-left transition-all outline-none ${
      isActive ? 'bg-sidebar-secondary' : 'hover:bg-sidebar-muted'
    }`;

    const span = document.createElement('span');
    span.className = `text-sm transition-colors select-none truncate flex-1 ${
      isActive ? 'text-foreground' : 'text-secondary-foreground group-hover/nav-item:text-foreground'
    }`;
    span.textContent = tab.label;

    btn.appendChild(span);
    btn.addEventListener('click', () => {
      activeTab = tab.id;
      window.__AGYPLUS_ACTIVE_TAB__ = activeTab;
      if (activeTab === 'about') checkBridgeStatus();
      ctx.refreshModalControls();
    });

    itemWrap.appendChild(btn);
    navCol.appendChild(itemWrap);
  }

  bodyCol.innerHTML = '';
  if (activeTab === 'appearance') {
    renderAppearanceTab(bodyCol);
  } else if (activeTab === 'conversation') {
    renderConversationTab(bodyCol);
  } else if (activeTab === 'labs') {
    renderLabsTab(bodyCol);
  } else {
    renderAboutTab(bodyCol);
  }
};

ctx.openModal = function openModal() {
  let modal = document.querySelector(`[data-agyplus-ext="${MODAL_ATTR}"]`);
  if (modal) {
    ctx.refreshModalControls();
    return;
  }

  checkBridgeStatus();

  modal = document.createElement('div');
  modal.setAttribute('data-agyplus-ext', MODAL_ATTR);
  modal.setAttribute('translate', 'no');
  modal.className =
    'fixed inset-0 z-[5000] flex items-center justify-center settings-modal-backdrop p-8 animate-modalFadeIn bg-black/30';
  modal.style.webkitAppRegion = 'no-drag';
  modal.style.zIndex = '5000';

  const dialog = document.createElement('div');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-label', 'AGY+ Settings');
  dialog.className =
    'agy-dialog bg-background text-foreground w-full h-full overflow-hidden flex flex-col relative settings-modal-container outline-none max-w-5xl max-h-[80vh] rounded-2xl shadow-2xl border border-border animate-modalScaleIn opacity-100';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', t('关闭', 'Close'));
  closeBtn.className =
    'absolute z-30 no-focus-ring top-4 right-4 w-7 h-7 rounded-lg inline-flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/60 cursor-pointer border-none bg-transparent transition-colors';
  closeBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
  closeBtn.addEventListener('click', () => ctx.closeModal());

  const splitWrap = document.createElement('div');
  splitWrap.className = 'flex-1 overflow-hidden min-h-0 flex w-full h-full relative';

  const sidebar = document.createElement('div');
  sidebar.className = 'w-[200px] h-full shrink-0 flex flex-col bg-sidebar select-none';
  sidebar.innerHTML = `<div class="flex-1 flex flex-col gap-1 py-3 overflow-y-auto"><div class="px-4"><h1 class="m-0 text-xs font-medium text-muted-foreground select-none">AGY+</h1></div><div data-agyplus-role="nav-items" class="flex flex-col gap-1"></div></div>`;

  const sash = document.createElement('div');
  sash.className = 'bg-border flex-shrink-0 relative z-30 w-[1px] h-full';

  const rightPane = document.createElement('div');
  rightPane.className = 'relative w-full h-full min-h-0 flex-grow flex flex-col';

  const scrollWrap = document.createElement('div');
  scrollWrap.setAttribute('data-agyplus-role', 'body');
  scrollWrap.className = 'w-full bg-transparent h-full overflow-y-auto';

  rightPane.appendChild(scrollWrap);
  splitWrap.appendChild(sidebar);
  splitWrap.appendChild(sash);
  splitWrap.appendChild(rightPane);

  dialog.appendChild(closeBtn);
  dialog.appendChild(splitWrap);
  modal.appendChild(dialog);

  const animStyle = document.createElement('style');
  animStyle.textContent = `
    @keyframes modalFadeIn {
      from { opacity: 0; background-color: transparent; }
      to { opacity: 1; background-color: var(--bg-overlay-subtle, rgba(0, 0, 0, 0.3)); }
    }
    @keyframes modalScaleIn {
      from { opacity: 0; transform: scale(0.95); }
      to { opacity: 1; transform: scale(1); }
    }
    .animate-modalFadeIn { animation: modalFadeIn 200ms cubic-bezier(0.16, 1, 0.3, 1) forwards; }
    .animate-modalScaleIn { animation: modalScaleIn 200ms cubic-bezier(0.16, 1, 0.3, 1) forwards; }
  `;
  modal.appendChild(animStyle);

  modal.addEventListener('click', (e) => {
    if (e.target === modal) ctx.closeModal();
  });

  document.body.appendChild(modal);
  ctx.refreshModalControls();
};

ctx.closeModal = function closeModal() {
  const modal = document.querySelector(`[data-agyplus-ext="${MODAL_ATTR}"]`);
  if (modal) modal.remove();
};

ctx.toggleModal = function toggleModal() {
  const modal = document.querySelector(`[data-agyplus-ext="${MODAL_ATTR}"]`);
  if (modal) {
    ctx.closeModal();
  } else {
    ctx.openModal();
  }
};

window.__AGYPLUS_OPEN_MODAL__ = ctx.openModal;
window.__AGYPLUS_CLOSE_MODAL__ = ctx.closeModal;
window.__AGYPLUS_TOGGLE_MODAL__ = ctx.toggleModal;
