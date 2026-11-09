const ENTRY_BTN_ATTR = 'entry-btn';
const MODAL_ATTR = 'settings-modal';

const UI_FONT_PRESETS = [13, 14, 15, 16, 18];
const CODE_FONT_PRESETS = [12, 13, 14, 15, 16];
const CHAT_WIDTH_PRESETS = [800, 960, 1120, 1280];

// Note: Do NOT add bg-transparent to GROUP_ITEM_CLS or nav items;
// in Antigravity's CSS bundle, .bg-transparent overrides .data-[pressed]:bg-secondary and .bg-sidebar-secondary.
const GROUP_WRAP_CLS =
  'inline-flex items-center rounded-lg border border-border bg-secondary/20 p-0.5 gap-0.5 select-none h-8';
const GROUP_ITEM_CLS =
  'inline-flex items-center justify-center transition-colors text-secondary-foreground outline-none cursor-pointer border-none shrink-0 select-none h-full hover:text-foreground data-[pressed]:bg-secondary data-[pressed]:text-foreground disabled:opacity-50 disabled:pointer-events-none text-sm px-2 rounded-md gap-1.5 tabular-nums';

let activeTab = window.__AGYPLUS_ACTIVE_TAB__ || 'general';
if (!['general', 'appearance', 'labs'].includes(activeTab)) {
  activeTab = 'general';
}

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
    h3.className = 'm-0 text-sm font-medium';
    h3.textContent = titleText;
    sec.appendChild(h3);
  }
  const card = document.createElement('div');
  card.className = 'agy-card bg-transparent rounded-xl border border-border overflow-hidden divide-y divide-border';
  sec.appendChild(card);
  return { sec, card };
}

function createRow(label, controlEl, tooltipText) {
  const row = document.createElement('div');
  row.className = 'py-2.5 px-3 w-full bg-transparent flex justify-between gap-4 items-center';

  const left = document.createElement('div');
  left.className = 'flex-1 flex items-center gap-1.5 min-w-0';

  const titleEl = document.createElement('span');
  titleEl.className = 'text-sm text-foreground truncate';
  titleEl.textContent = label;
  left.appendChild(titleEl);

  if (tooltipText) {
    const infoIcon = document.createElement('span');
    infoIcon.className = 'cursor-pointer inline-flex items-center text-muted-foreground hover:text-foreground shrink-0';
    infoIcon.title = tooltipText;
    infoIcon.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
    left.appendChild(infoIcon);
  }

  const right = document.createElement('div');
  right.className = 'shrink-0 flex items-center gap-2';
  if (controlEl) right.appendChild(controlEl);

  row.appendChild(left);
  row.appendChild(right);
  return row;
}

function createSwitch(checked, onChange) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.setAttribute('role', 'switch');
  btn.setAttribute('aria-checked', String(checked));
  btn.className = `relative inline-flex items-center rounded-full transition-colors duration-200 ease-in-out shrink-0 h-6 w-11 cursor-pointer border-none outline-none ${
    checked ? 'bg-primary' : 'bg-secondary'
  }`;

  const thumb = document.createElement('span');
  thumb.className =
    'inline-block rounded-full bg-white transition-transform duration-200 ease-in-out shadow-sm h-4 w-4 pointer-events-none';
  thumb.style.transform = checked ? 'translateX(24px)' : 'translateX(4px)';
  btn.appendChild(thumb);

  btn.addEventListener('click', (e) => {
    e.preventDefault();
    onChange(!checked);
  });
  return btn;
}

function createToggleGroup(options, currentVal, onSelect) {
  const group = document.createElement('div');
  group.setAttribute('role', 'group');
  group.setAttribute('data-slot', 'toggle-group');
  group.className = GROUP_WRAP_CLS;

  for (const opt of options) {
    const isActive = opt.value === currentVal;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = GROUP_ITEM_CLS;
    btn.setAttribute('aria-pressed', String(isActive));
    if (isActive) btn.setAttribute('data-pressed', '');
    btn.textContent = opt.label;
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      onSelect(opt.value);
    });
    group.appendChild(btn);
  }
  return group;
}

function createStepperGroup({ value, min, max, step = 1, unit = 'px', presets, onChange }) {
  const wrap = document.createElement('div');
  wrap.className = 'inline-flex items-center gap-1.5 flex-wrap justify-end';

  if (Array.isArray(presets) && presets.length) {
    wrap.appendChild(
      createToggleGroup(
        presets.map((p) => ({ value: p, label: `${p}` })),
        value,
        (v) => onChange(v)
      )
    );
  }

  const stepGroup = document.createElement('div');
  stepGroup.setAttribute('role', 'group');
  stepGroup.setAttribute('data-slot', 'toggle-group');
  stepGroup.className = GROUP_WRAP_CLS;

  const minusBtn = document.createElement('button');
  minusBtn.type = 'button';
  minusBtn.className = GROUP_ITEM_CLS;
  minusBtn.disabled = value <= min;
  minusBtn.textContent = '−';
  minusBtn.addEventListener('click', () => onChange(Math.max(min, value - step)));

  const valLabel = document.createElement('span');
  valLabel.className = 'text-xs font-mono text-foreground px-2 select-none tabular-nums';
  valLabel.textContent = `${value}${unit}`;

  const plusBtn = document.createElement('button');
  plusBtn.type = 'button';
  plusBtn.className = GROUP_ITEM_CLS;
  plusBtn.disabled = value >= max;
  plusBtn.textContent = '+';
  plusBtn.addEventListener('click', () => onChange(Math.min(max, value + step)));

  stepGroup.appendChild(minusBtn);
  stepGroup.appendChild(valLabel);
  stepGroup.appendChild(plusBtn);
  wrap.appendChild(stepGroup);

  return wrap;
}

function createPageShell(titleText, rightAction) {
  const outer = document.createElement('div');
  outer.className = 'p-6 flex flex-col gap-4 w-full max-w-2xl mx-auto';

  const headerRow = document.createElement('div');
  headerRow.className = 'flex items-center justify-between gap-2';

  const h2 = document.createElement('h2');
  h2.className = 'text-xl m-0 font-medium truncate flex-1 text-foreground';
  h2.textContent = titleText;
  headerRow.appendChild(h2);

  if (rightAction) {
    headerRow.appendChild(rightAction);
  }

  const sections = document.createElement('div');
  sections.className = 'space-y-6';

  outer.appendChild(headerRow);
  outer.appendChild(sections);
  return { outer, sections };
}

function createActionButton(label, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className =
    'agy-button agy-button-sm inline-flex items-center justify-center h-7 px-2.5 text-xs font-medium rounded-lg border border-border bg-secondary/40 text-foreground hover:bg-secondary cursor-pointer transition-colors';
  btn.textContent = label;
  btn.addEventListener('click', onClick);
  return btn;
}

function renderGeneralTab(container) {
  const { outer, sections } = createPageShell(t('常规', 'General'));

  const langSec = createSection(t('语言', 'Language'));
  langSec.card.appendChild(
    createRow(
      t('界面语言', 'Display Language'),
      createToggleGroup(
        [
          { value: 'zh-CN', label: '简体中文' },
          { value: 'en-US', label: 'English' }
        ],
        ctx.state.language,
        (next) => ctx.setLanguage(next, true)
      )
    )
  );

  const inputSec = createSection(t('输入', 'Input'));
  inputSec.card.appendChild(
    createRow(
      t('粘贴富文本自动转纯文本', 'Paste Rich Text as Plain Text'),
      createSwitch(ctx.state.pastePlainTextFix, (next) =>
        ctx.updateSetting({ pastePlainTextFix: next }, true)
      )
    )
  );

  const resetSec = createSection(t('重置', 'Reset'));
  resetSec.card.appendChild(
    createRow(
      t('恢复默认设置', 'Reset All Settings'),
      createActionButton(t('重置', 'Reset'), () => {
        ctx.updateSetting(
          {
            fontSize: 15,
            codeFontSize: 13,
            customChatWidthEnabled: false,
            customChatWidthPx: 960,
            compactMode: false,
            codeBlockWordWrap: false,
            collapseLongCodeBlocks: false,
            pastePlainTextFix: false,
            thinScrollbars: true
          },
          true
        );
      })
    )
  );

  sections.appendChild(langSec.sec);
  sections.appendChild(inputSec.sec);
  sections.appendChild(resetSec.sec);
  container.appendChild(outer);
}

function renderAppearanceTab(container) {
  const { outer, sections } = createPageShell(t('外观', 'Appearance'));

  const fontSec = createSection(t('字号', 'Font Size'));
  fontSec.card.appendChild(
    createRow(
      t('界面字号', 'UI Font Size'),
      createStepperGroup({
        value: ctx.state.fontSize,
        min: ctx.state.minFontSize,
        max: ctx.state.maxFontSize,
        step: 1,
        unit: 'px',
        presets: UI_FONT_PRESETS,
        onChange: (next) => ctx.setFontSize(next, true)
      })
    )
  );
  fontSec.card.appendChild(
    createRow(
      t('代码字号', 'Code Font Size'),
      createStepperGroup({
        value: ctx.state.codeFontSize,
        min: ctx.state.minCodeFontSize,
        max: ctx.state.maxCodeFontSize,
        step: 1,
        unit: 'px',
        presets: CODE_FONT_PRESETS,
        onChange: (next) => ctx.setCodeFontSize(next, true)
      })
    )
  );

  const layoutSec = createSection(t('布局与代码块', 'Layout & Code Blocks'));
  layoutSec.card.appendChild(
    createRow(
      t('自定义对话宽度', 'Custom Conversation Width'),
      createSwitch(ctx.state.customChatWidthEnabled, (next) =>
        ctx.updateSetting({ customChatWidthEnabled: next }, true)
      )
    )
  );

  if (ctx.state.customChatWidthEnabled) {
    layoutSec.card.appendChild(
      createRow(
        t('对话最大宽度', 'Max Conversation Width'),
        createStepperGroup({
          value: ctx.state.customChatWidthPx,
          min: 680,
          max: 1600,
          step: 40,
          unit: 'px',
          presets: CHAT_WIDTH_PRESETS,
          onChange: (next) => ctx.updateSetting({ customChatWidthPx: next }, true)
        })
      )
    );
  }

  layoutSec.card.appendChild(
    createRow(
      t('紧凑布局', 'Compact Layout'),
      createSwitch(ctx.state.compactMode, (next) => ctx.updateSetting({ compactMode: next }, true))
    )
  );
  layoutSec.card.appendChild(
    createRow(
      t('代码块自动折行', 'Code Block Word Wrap'),
      createSwitch(ctx.state.codeBlockWordWrap, (next) =>
        ctx.updateSetting({ codeBlockWordWrap: next }, true)
      )
    )
  );
  layoutSec.card.appendChild(
    createRow(
      t('长代码块限高滚动', 'Collapse Long Code Blocks'),
      createSwitch(ctx.state.collapseLongCodeBlocks, (next) =>
        ctx.updateSetting({ collapseLongCodeBlocks: next }, true)
      )
    )
  );
  layoutSec.card.appendChild(
    createRow(
      t('极细滚动条', 'Thin Scrollbars'),
      createSwitch(ctx.state.thinScrollbars !== false, (next) =>
        ctx.updateSetting({ thinScrollbars: next }, true)
      )
    )
  );

  sections.appendChild(fontSec.sec);
  sections.appendChild(layoutSec.sec);
  container.appendChild(outer);
}

function renderLabsTab(container) {
  const actionWrap = document.createElement('div');
  actionWrap.className = 'flex items-center gap-1.5';
  actionWrap.appendChild(
    createActionButton(t('全部开启', 'Enable All'), () => {
      const allOn = {};
      for (const item of ctx.LAB_FEATURES) allOn[item.id] = true;
      ctx.persistState({ labs: allOn }, true);
      ctx.applyLabs(ctx.state.labs);
      ctx.refreshModalControls();
    })
  );
  actionWrap.appendChild(
    createActionButton(t('恢复默认', 'Reset'), () => {
      ctx.persistState({ labs: { ...ctx.DEFAULT_LABS } }, true);
      ctx.applyLabs(ctx.state.labs);
      ctx.refreshModalControls();
    })
  );

  const { outer, sections } = createPageShell(t('实验特性', 'Labs'), actionWrap);

  const labsSec = createSection('');
  for (const item of ctx.LAB_FEATURES) {
    const enabled = Boolean(ctx.state.labs && ctx.state.labs[item.id]);
    labsSec.card.appendChild(
      createRow(
        isZh() ? item.zhTitle : item.enTitle,
        createSwitch(enabled, (next) => ctx.toggleLabFeature(item.id, next)),
        isZh() ? item.zhTip : item.enTip
      )
    );
  }

  sections.appendChild(labsSec.sec);
  container.appendChild(outer);
}

ctx.refreshModalControls = function refreshModalControls() {
  ctx.refreshEntryButton();
  const modal = document.querySelector(`[data-agyplus-ext="${MODAL_ATTR}"]`);
  if (!modal) return;

  const navCol = modal.querySelector('[data-agyplus-role="nav-items"]');
  const bodyCol = modal.querySelector('[data-agyplus-role="body"]');
  if (!navCol || !bodyCol) return;

  const tabs = [
    { id: 'general', label: t('常规', 'General') },
    { id: 'appearance', label: t('外观', 'Appearance') },
    { id: 'labs', label: t('实验特性', 'Labs') }
  ];

  navCol.innerHTML = '';
  for (const tab of tabs) {
    const isActive = activeTab === tab.id;
    const itemWrap = document.createElement('div');
    itemWrap.className = 'relative group/nav-item mx-2';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `flex items-center gap-1.5 w-full px-2 py-1 rounded-lg cursor-pointer border-none text-left transition-all outline-none ${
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
      ctx.refreshModalControls();
    });

    itemWrap.appendChild(btn);
    navCol.appendChild(itemWrap);
  }

  bodyCol.innerHTML = '';
  if (activeTab === 'general') {
    renderGeneralTab(bodyCol);
  } else if (activeTab === 'appearance') {
    renderAppearanceTab(bodyCol);
  } else {
    renderLabsTab(bodyCol);
  }
};

ctx.openModal = function openModal() {
  let modal = document.querySelector(`[data-agyplus-ext="${MODAL_ATTR}"]`);
  if (modal) {
    ctx.refreshModalControls();
    return;
  }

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
    'agy-button agy-button-icon-lg inline-flex items-center font-medium transition-colors select-none outline-none cursor-pointer justify-center disabled:opacity-50 bg-transparent text-muted-foreground hover:text-foreground hover:bg-secondary focus-visible:text-foreground focus-visible:bg-secondary h-7 w-7 shrink-0 flex items-center justify-center rounded-lg absolute z-30 no-focus-ring top-4 right-4';
  closeBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 -960 960 960" fill="currentColor"><path d="M480-437.85L277.08-234.92q-8.31,8.31-20.88,8.5t-21.27-8.5T226.23-256t8.69-21.08L437.85-480L234.92-682.92q-8.31-8.31-8.5-20.88t8.5-21.27T256-733.77t21.08,8.69L480-522.15L682.92-725.08q8.31-8.31 20.88-8.5t21.27,8.5T733.77-704t-8.69,21.08L522.15-480L725.08-277.08q8.31,8.31 8.5,20.88t-8.5,21.27T704-226.23t-21.08-8.69L480-437.85Z"></path></svg>`;
  closeBtn.addEventListener('click', () => ctx.closeModal());

  const splitWrap = document.createElement('div');
  splitWrap.className = 'flex-1 overflow-hidden min-h-0 flex w-full h-full relative';

  const sidebar = document.createElement('div');
  sidebar.className = 'w-[200px] h-full shrink-0 flex flex-col bg-sidebar select-none';
  sidebar.innerHTML = `<div class="flex-1 flex flex-col gap-1 py-3 overflow-y-auto"><div class="px-4"><h1 class="m-0 text-xs font-medium text-muted-foreground select-none">AGY+</h1></div><div data-agyplus-role="nav-items" class="flex flex-col gap-0.5"></div></div>`;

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
