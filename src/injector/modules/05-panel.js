const ENTRY_BTN_ATTR = 'entry-btn';
const MODAL_ATTR = 'settings-modal';

const APPEARANCE_DEFAULTS = {
  fontSize: 14,
  codeFontSize: 13,
  customChatWidthEnabled: false,
  customChatWidthPx: 960,
  sidebarProjectMaxConvos: 6,
  colorfulMode: true,
  compactMode: false,
  codeBlockWordWrap: false,
  collapseLongCodeBlocks: false,
  thinScrollbars: true
};

const RESET_ICON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`;

function getAgyPlusLogoSvg(size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" class="shrink-0" style="filter: drop-shadow(0 1px 4px rgba(49, 134, 255, 0.35));"><path d="M78.5 86.2C83.3 89.8 90.5 87.4 83.9 80.8C64.1 61.6 68.3 8.8 43.7 8.8C19.1 8.8 23.3 61.6 3.5 80.8C-3.7 88.0 4.1 89.8 8.9 86.2C27.5 73.6 26.3 51.4 43.7 51.4C61.1 51.4 59.9 73.6 78.5 86.2Z" fill="url(#agyplus-arch-grad)"/><path d="M75 6C76.6569 6 78 7.34315 78 9V17H86C87.6569 17 89 18.3431 89 20C89 21.6569 87.6569 23 86 23H78V31C78 32.6569 76.6569 34 75 34C73.3431 34 72 32.6569 72 31V23H64C62.3431 23 61 21.6569 61 20C61 18.3431 62.3431 17 64 17H72V9C72 7.34315 73.3431 6 75 6Z" fill="url(#agyplus-plus-grad)"/></svg>`;
}

// Note: Do NOT add bg-transparent to GROUP_ITEM_CLS or nav items;
// in Antigravity's CSS bundle, .bg-transparent overrides .data-[pressed]:bg-secondary and .bg-sidebar-secondary.
const GROUP_WRAP_CLS =
  'inline-flex items-center rounded-lg border border-border bg-secondary/20 p-0.5 gap-0.5 select-none h-8';
const GROUP_ITEM_CLS =
  'inline-flex items-center justify-center transition-colors text-secondary-foreground outline-none cursor-pointer border-none shrink-0 select-none h-full hover:text-foreground data-[pressed]:bg-secondary data-[pressed]:text-foreground disabled:opacity-50 disabled:pointer-events-none text-sm px-2 rounded-md gap-1.5 tabular-nums';

let activeTab = window.__AGYPLUS_ACTIVE_TAB__ || 'appearance';
if (!['general', 'appearance', 'labs'].includes(activeTab)) {
  activeTab = 'appearance';
}

function isZh() {
  return ctx.state.language !== 'en-US';
}

function t(zh, en) {
  return isZh() ? zh : en;
}

function isAppearanceModified() {
  const s = ctx.state;
  return (
    s.fontSize !== APPEARANCE_DEFAULTS.fontSize ||
    s.codeFontSize !== APPEARANCE_DEFAULTS.codeFontSize ||
    Boolean(s.customChatWidthEnabled) !== APPEARANCE_DEFAULTS.customChatWidthEnabled ||
    (s.customChatWidthEnabled && s.customChatWidthPx !== APPEARANCE_DEFAULTS.customChatWidthPx) ||
    (Number(s.sidebarProjectMaxConvos) || 6) !== APPEARANCE_DEFAULTS.sidebarProjectMaxConvos ||
    (s.colorfulMode !== false) !== APPEARANCE_DEFAULTS.colorfulMode ||
    Boolean(s.compactMode) !== APPEARANCE_DEFAULTS.compactMode ||
    Boolean(s.codeBlockWordWrap) !== APPEARANCE_DEFAULTS.codeBlockWordWrap ||
    Boolean(s.collapseLongCodeBlocks) !== APPEARANCE_DEFAULTS.collapseLongCodeBlocks ||
    (s.thinScrollbars !== false) !== APPEARANCE_DEFAULTS.thinScrollbars
  );
}

function syncAppearanceHeaderResetBtn() {
  const btn = document.querySelector('[data-agyplus-role="appearance-reset-all"]');
  if (!btn) return;
  const dirty = isAppearanceModified();
  btn.style.visibility = dirty ? 'visible' : 'hidden';
  btn.style.opacity = dirty ? '1' : '0';
  btn.style.pointerEvents = dirty ? 'auto' : 'none';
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
  iconWrap.className = 'shrink-0 flex items-center';
  iconWrap.innerHTML = getAgyPlusLogoSvg(16);

  const labelWrap = document.createElement('span');
  labelWrap.className = 'flex-grow text-start truncate min-w-0 text-sm font-medium';
  labelWrap.style.background = 'linear-gradient(90deg, #60a5fa 0%, #a78bfa 55%, #f472b6 100%)';
  labelWrap.style.webkitBackgroundClip = 'text';
  labelWrap.style.webkitTextFillColor = 'transparent';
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

function createResetIconBtn(tooltip, isVisible, onClick, roleAttr) {
  const btn = document.createElement('button');
  btn.type = 'button';
  if (roleAttr) btn.setAttribute('data-agyplus-role', roleAttr);
  btn.title = tooltip;
  btn.setAttribute('aria-label', tooltip);
  btn.className =
    'inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer border-none bg-transparent transition-all outline-none shrink-0';
  btn.style.width = '24px';
  btn.style.height = '24px';
  btn.style.visibility = isVisible ? 'visible' : 'hidden';
  btn.style.opacity = isVisible ? '1' : '0';
  btn.style.pointerEvents = isVisible ? 'auto' : 'none';
  btn.innerHTML = RESET_ICON_SVG;
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    onClick();
  });
  return btn;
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

function createTickSlider({
  value,
  defaultValue,
  min,
  max,
  step = 1,
  unit = 'px',
  marks = [],
  onInput,
  onCommit
}) {
  const wrap = document.createElement('div');
  wrap.className = 'flex items-center gap-2.5 select-none';

  const hasDefault = typeof defaultValue === 'number';
  let resetBtn = null;
  if (hasDefault) {
    resetBtn = createResetIconBtn(
      t(`还原默认 (${defaultValue}${unit})`, `Reset to default (${defaultValue}${unit})`),
      value !== defaultValue,
      () => {
        input.value = String(defaultValue);
        syncVisuals(defaultValue);
        if (onInput) onInput(defaultValue);
        if (onCommit) onCommit(defaultValue);
        syncAppearanceHeaderResetBtn();
      }
    );
    wrap.appendChild(resetBtn);
  }

  const trackCol = document.createElement('div');
  trackCol.className = 'flex flex-col gap-1';
  trackCol.style.width = '184px';

  const sliderBox = document.createElement('div');
  sliderBox.className = 'relative flex items-center w-full h-5';

  const tickRow = document.createElement('div');
  tickRow.className = 'absolute flex justify-between items-center pointer-events-none z-10';
  tickRow.style.left = '7px';
  tickRow.style.right = '7px';
  tickRow.style.top = '50%';
  tickRow.style.transform = 'translateY(-50%)';

  const totalSteps = Math.max(1, Math.round((max - min) / step));
  const tickDots = [];
  const tickCount = totalSteps <= 20 ? totalSteps + 1 : marks.length || 5;

  for (let i = 0; i < tickCount; i++) {
    const tickVal =
      totalSteps <= 20
        ? min + i * step
        : marks[i] !== undefined
        ? marks[i]
        : Math.round(min + (i / (tickCount - 1)) * (max - min));
    const dot = document.createElement('span');
    dot.dataset.val = String(tickVal);
    dot.style.width = '3px';
    dot.style.height = '3px';
    dot.style.borderRadius = '9999px';
    dot.style.transition = 'background-color 120ms ease';
    tickRow.appendChild(dot);
    tickDots.push(dot);
  }

  const input = document.createElement('input');
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  input.className = 'agyplus-range-slider w-full cursor-pointer outline-none relative z-20';

  const valBadge = document.createElement('span');
  valBadge.className = 'text-xs font-mono font-medium text-foreground text-right tabular-nums shrink-0';
  valBadge.style.width = '42px';

  const labelRow = document.createElement('div');
  labelRow.className = 'relative text-[10px] font-mono text-muted-foreground';
  labelRow.style.height = '14px';
  labelRow.style.marginLeft = '7px';
  labelRow.style.marginRight = '7px';
  const markBtns = [];

  const displayMarks = marks.length ? marks : [min, Math.round((min + max) / 2), max];
  for (const mVal of displayMarks) {
    const pct = ((mVal - min) / (max - min)) * 100;
    const mBtn = document.createElement('button');
    mBtn.type = 'button';
    mBtn.dataset.val = String(mVal);
    mBtn.className =
      'absolute top-0 border-none p-0 cursor-pointer transition-colors hover:text-foreground tabular-nums';
    mBtn.style.left = `${pct}%`;
    mBtn.style.transform = 'translateX(-50%)';
    mBtn.style.background = 'transparent';
    mBtn.style.lineHeight = '1';
    mBtn.textContent = `${mVal}`;
    mBtn.addEventListener('click', (e) => {
      e.preventDefault();
      input.value = String(mVal);
      syncVisuals(mVal);
      if (onInput) onInput(mVal);
      if (onCommit) onCommit(mVal);
      syncAppearanceHeaderResetBtn();
    });
    labelRow.appendChild(mBtn);
    markBtns.push(mBtn);
  }

  function syncVisuals(cur) {
    const pct = Math.max(0, Math.min(100, ((cur - min) / (max - min)) * 100));
    input.style.background = `linear-gradient(to right, var(--primary) ${pct}%, var(--secondary) ${pct}%)`;
    valBadge.textContent = `${cur}${unit}`;
    if (resetBtn) {
      const isDiff = cur !== defaultValue;
      resetBtn.style.visibility = isDiff ? 'visible' : 'hidden';
      resetBtn.style.opacity = isDiff ? '1' : '0';
      resetBtn.style.pointerEvents = isDiff ? 'auto' : 'none';
    }
    for (const d of tickDots) {
      const tv = Number(d.dataset.val);
      d.style.backgroundColor = tv <= cur ? 'rgba(255, 255, 255, 0.85)' : 'rgba(148, 163, 184, 0.45)';
    }
    for (const mb of markBtns) {
      const mv = Number(mb.dataset.val);
      mb.style.color = mv === cur ? 'var(--foreground)' : '';
      mb.style.fontWeight = mv === cur ? '600' : '400';
    }
  }

  syncVisuals(value);

  input.addEventListener('input', () => {
    const next = Number(input.value);
    syncVisuals(next);
    if (onInput) onInput(next);
    syncAppearanceHeaderResetBtn();
  });

  input.addEventListener('change', () => {
    const next = Number(input.value);
    syncVisuals(next);
    if (onCommit) onCommit(next);
    syncAppearanceHeaderResetBtn();
  });

  sliderBox.appendChild(tickRow);
  sliderBox.appendChild(input);
  trackCol.appendChild(sliderBox);
  trackCol.appendChild(labelRow);
  wrap.appendChild(trackCol);
  wrap.appendChild(valBadge);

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
      createSwitch(ctx.state.pastePlainTextFix, (next) => ctx.updateSetting({ pastePlainTextFix: next }),
        false
      )
    )
  );

  sections.appendChild(langSec.sec);
  sections.appendChild(inputSec.sec);
  container.appendChild(outer);
}

function renderAppearanceTab(container) {
  const headerResetBtn = createResetIconBtn(
    t('还原默认外观设置', 'Reset appearance to defaults'),
    isAppearanceModified(),
    () => {
      ctx.updateSetting({ ...APPEARANCE_DEFAULTS }, true);
    },
    'appearance-reset-all'
  );

  const { outer, sections } = createPageShell(t('外观', 'Appearance'), headerResetBtn);

  const fontSec = createSection(t('字号', 'Font Size'));
  fontSec.card.appendChild(
    createRow(
      t('界面字号', 'UI Font Size'),
      createTickSlider({
        value: ctx.state.fontSize,
        defaultValue: APPEARANCE_DEFAULTS.fontSize,
        min: ctx.state.minFontSize,
        max: ctx.state.maxFontSize,
        step: 1,
        unit: 'px',
        marks: [12, 14, 16, 18, 20, 22, 24],
        onInput: (next) => {
          ctx.persistState({ fontSize: next }, false);
          ctx.applyTypographyStyles();
          ctx.refreshEntryButton();
        },
        onCommit: (next) => ctx.persistState({ fontSize: next }, true)
      })
    )
  );
  fontSec.card.appendChild(
    createRow(
      t('代码字号', 'Code Font Size'),
      createTickSlider({
        value: ctx.state.codeFontSize,
        defaultValue: APPEARANCE_DEFAULTS.codeFontSize,
        min: ctx.state.minCodeFontSize,
        max: ctx.state.maxCodeFontSize,
        step: 1,
        unit: 'px',
        marks: [11, 13, 15, 17, 19, 22],
        onInput: (next) => {
          ctx.persistState({ codeFontSize: next }, false);
          ctx.applyTypographyStyles();
        },
        onCommit: (next) => ctx.persistState({ codeFontSize: next }, true)
      })
    )
  );

  const layoutSec = createSection(t('布局与代码块', 'Layout & Code Blocks'));
  layoutSec.card.appendChild(
    createRow(
      t('缤纷彩色界面', 'Colorful Interface'),
      createSwitch(
        ctx.state.colorfulMode !== false,
        (next) => ctx.updateSetting({ colorfulMode: next }),
        APPEARANCE_DEFAULTS.colorfulMode
      )
    )
  );
  layoutSec.card.appendChild(
    createRow(
      t('项目默认展示会话数', 'Conversations per Project'),
      createTickSlider({
        value: ctx.state.sidebarProjectMaxConvos ?? APPEARANCE_DEFAULTS.sidebarProjectMaxConvos,
        defaultValue: APPEARANCE_DEFAULTS.sidebarProjectMaxConvos,
        min: 1,
        max: 20,
        step: 1,
        unit: '',
        marks: [1, 3, 6, 10, 15, 20],
        onInput: (next) => {
          ctx.persistState({ sidebarProjectMaxConvos: next }, false);
          ctx.applySidebarConvoLimit();
        },
        onCommit: (next) => ctx.persistState({ sidebarProjectMaxConvos: next }, true)
      })
    )
  );
  layoutSec.card.appendChild(
    createRow(
      t('自定义对话宽度', 'Custom Conversation Width'),
      createSwitch(ctx.state.customChatWidthEnabled, (next) => ctx.updateSetting({ customChatWidthEnabled: next }),
        APPEARANCE_DEFAULTS.customChatWidthEnabled
      )
    )
  );

  if (ctx.state.customChatWidthEnabled) {
    layoutSec.card.appendChild(
      createRow(
        t('对话最大宽度', 'Max Conversation Width'),
        createTickSlider({
          value: ctx.state.customChatWidthPx,
          defaultValue: APPEARANCE_DEFAULTS.customChatWidthPx,
          min: 680,
          max: 1600,
          step: 40,
          unit: 'px',
          marks: [680, 960, 1280, 1600],
          onInput: (next) => {
            ctx.persistState({ customChatWidthPx: next }, false);
            ctx.applyTypographyStyles();
          },
          onCommit: (next) => ctx.persistState({ customChatWidthPx: next }, true)
        })
      )
    );
  }

  layoutSec.card.appendChild(
    createRow(
      t('紧凑布局', 'Compact Layout'),
      createSwitch(ctx.state.compactMode, (next) => ctx.updateSetting({ compactMode: next }),
        APPEARANCE_DEFAULTS.compactMode
      )
    )
  );
  layoutSec.card.appendChild(
    createRow(
      t('代码块自动折行', 'Code Block Word Wrap'),
      createSwitch(ctx.state.codeBlockWordWrap, (next) => ctx.updateSetting({ codeBlockWordWrap: next }),
        APPEARANCE_DEFAULTS.codeBlockWordWrap
      )
    )
  );
  layoutSec.card.appendChild(
    createRow(
      t('长代码块限高滚动', 'Collapse Long Code Blocks'),
      createSwitch(ctx.state.collapseLongCodeBlocks, (next) => ctx.updateSetting({ collapseLongCodeBlocks: next }),
        APPEARANCE_DEFAULTS.collapseLongCodeBlocks
      )
    )
  );
  layoutSec.card.appendChild(
    createRow(
      t('极细滚动条', 'Thin Scrollbars'),
      createSwitch(ctx.state.thinScrollbars !== false, (next) => ctx.updateSetting({ thinScrollbars: next }),
        APPEARANCE_DEFAULTS.thinScrollbars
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
        createSwitch(
          enabled,
          (next) => ctx.toggleLabFeature(item.id, next),
          Boolean(ctx.DEFAULT_LABS[item.id])
        ),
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
  sidebar.innerHTML = `<div class="flex-1 flex flex-col gap-1.5 py-3 overflow-y-auto"><div class="px-4 py-1 flex items-center gap-2">${getAgyPlusLogoSvg(18)}<h1 class="m-0 text-sm font-semibold select-none" style="background:linear-gradient(90deg,#38bdf8 0%,#818cf8 50%,#f472b6 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;">AGY+</h1></div><div data-agyplus-role="nav-items" class="flex flex-col gap-0.5"></div></div>`;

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

  // Isolate AGY+ modal from root rem scaling so dragging UI font size never shifts the slider under the cursor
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
    [data-agyplus-ext="settings-modal"] { padding: 32px !important; font-size: 14px !important; }
    [data-agyplus-ext="settings-modal"] .max-w-5xl { max-width: 1024px !important; }
    [data-agyplus-ext="settings-modal"] .max-w-2xl { max-width: 672px !important; }
    [data-agyplus-ext="settings-modal"] .rounded-2xl { border-radius: 16px !important; }
    [data-agyplus-ext="settings-modal"] .rounded-xl { border-radius: 12px !important; }
    [data-agyplus-ext="settings-modal"] .rounded-lg { border-radius: 8px !important; }
    [data-agyplus-ext="settings-modal"] .rounded-md { border-radius: 6px !important; }
    [data-agyplus-ext="settings-modal"] .p-6 { padding: 24px !important; }
    [data-agyplus-ext="settings-modal"] .py-3 { padding-top: 12px !important; padding-bottom: 12px !important; }
    [data-agyplus-ext="settings-modal"] .px-4 { padding-left: 16px !important; padding-right: 16px !important; }
    [data-agyplus-ext="settings-modal"] .px-3 { padding-left: 12px !important; padding-right: 12px !important; }
    [data-agyplus-ext="settings-modal"] .px-2 { padding-left: 8px !important; padding-right: 8px !important; }
    [data-agyplus-ext="settings-modal"] .py-2\\.5 { padding-top: 10px !important; padding-bottom: 10px !important; }
    [data-agyplus-ext="settings-modal"] .py-1 { padding-top: 4px !important; padding-bottom: 4px !important; }
    [data-agyplus-ext="settings-modal"] .p-0\\.5 { padding: 2px !important; }
    [data-agyplus-ext="settings-modal"] .mx-2 { margin-left: 8px !important; margin-right: 8px !important; }
    [data-agyplus-ext="settings-modal"] .gap-4 { gap: 16px !important; }
    [data-agyplus-ext="settings-modal"] .gap-2\\.5 { gap: 10px !important; }
    [data-agyplus-ext="settings-modal"] .gap-2 { gap: 8px !important; }
    [data-agyplus-ext="settings-modal"] .gap-1\\.5 { gap: 6px !important; }
    [data-agyplus-ext="settings-modal"] .gap-1 { gap: 4px !important; }
    [data-agyplus-ext="settings-modal"] .gap-0\\.5 { gap: 2px !important; }
    [data-agyplus-ext="settings-modal"] .space-y-6 > :not([hidden]) ~ :not([hidden]) { margin-top: 24px !important; }
    [data-agyplus-ext="settings-modal"] .space-y-2 > :not([hidden]) ~ :not([hidden]) { margin-top: 8px !important; }
    [data-agyplus-ext="settings-modal"] .h-8 { height: 32px !important; }
    [data-agyplus-ext="settings-modal"] .h-7 { height: 28px !important; }
    [data-agyplus-ext="settings-modal"] .w-7 { width: 28px !important; }
    [data-agyplus-ext="settings-modal"] .h-6 { height: 24px !important; }
    [data-agyplus-ext="settings-modal"] .w-11 { width: 44px !important; }
    [data-agyplus-ext="settings-modal"] .h-5 { height: 20px !important; }
    [data-agyplus-ext="settings-modal"] .h-4 { height: 16px !important; }
    [data-agyplus-ext="settings-modal"] .w-4 { width: 16px !important; }
    [data-agyplus-ext="settings-modal"] .top-4 { top: 16px !important; }
    [data-agyplus-ext="settings-modal"] .right-4 { right: 16px !important; }
    [data-agyplus-ext="settings-modal"] .text-xl { font-size: 20px !important; line-height: 28px !important; }
    [data-agyplus-ext="settings-modal"] .text-sm { font-size: 14px !important; line-height: 20px !important; }
    [data-agyplus-ext="settings-modal"] .text-xs { font-size: 12px !important; line-height: 16px !important; }
    [data-agyplus-ext="settings-modal"] .text-\\[10px\\] { font-size: 10px !important; line-height: 14px !important; }
    .agyplus-range-slider {
      -webkit-appearance: none;
      appearance: none;
      height: 6px;
      border-radius: 9999px;
      margin: 0;
    }
    .agyplus-range-slider::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: 14px;
      height: 14px;
      border-radius: 9999px;
      background: var(--primary, #2f71e3);
      border: 2px solid #ffffff;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
      cursor: pointer;
      transition: transform 120ms ease;
    }
    .agyplus-range-slider::-webkit-slider-thumb:hover {
      transform: scale(1.12);
    }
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
