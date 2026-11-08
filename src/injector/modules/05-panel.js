const ENTRY_BTN_ATTR = 'entry-btn';
const MODAL_ATTR = 'settings-modal';

const UI_FONT_PRESETS = [13, 14, 15, 16, 18];
const CODE_FONT_PRESETS = [12, 13, 14, 15, 16];

const GROUP_WRAP_CLS =
  'inline-flex items-center rounded-lg border border-border bg-secondary/20 p-0.5 gap-0.5 select-none h-8';
const GROUP_ITEM_CLS =
  'inline-flex items-center justify-center transition-colors text-secondary-foreground outline-none cursor-pointer border-none shrink-0 select-none h-full hover:text-foreground data-[pressed]:bg-secondary data-[pressed]:text-foreground text-xs px-2.5 rounded-md gap-1 tabular-nums';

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
  btn.title = t('AGY+ 控制中心 (Alt+P)', 'AGY+ Control Center (Alt+P)');

  const iconWrap = document.createElement('span');
  iconWrap.className = 'shrink-0 flex items-center';
  iconWrap.innerHTML =
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z"/></svg>';

  const label = document.createElement('span');
  label.className = 'truncate text-sm';
  label.textContent = 'AGY+';

  const shortcutBadge = document.createElement('span');
  shortcutBadge.className =
    'ml-auto text-[10px] opacity-60 font-mono px-1 py-0.5 rounded border border-border/60 leading-none';
  shortcutBadge.textContent = 'Alt+P';

  btn.appendChild(iconWrap);
  btn.appendChild(label);
  btn.appendChild(shortcutBadge);

  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    ctx.toggleModal();
  });

  return btn;
}

ctx.ensureEntryButton = function ensureEntryButton() {
  if (!document.body) return;
  if (document.querySelector(`[data-agyplus-ext="${ENTRY_BTN_ATTR}"]`)) return;

  const settingsBtn = document.querySelector('[data-testid="settings-button"]');
  if (!settingsBtn || !settingsBtn.parentElement) return;

  const entryBtn = createEntryButtonElement(settingsBtn);
  settingsBtn.insertAdjacentElement('afterend', entryBtn);
};

ctx.refreshEntryButton = function refreshEntryButton() {
  const btn = document.querySelector(`[data-agyplus-ext="${ENTRY_BTN_ATTR}"]`);
  if (btn) {
    btn.title = t('AGY+ 控制中心 (Alt+P)', 'AGY+ Control Center (Alt+P)');
  }
};

function createSettingRow(labelTitle, tooltipText, rightControl) {
  const row = document.createElement('div');
  row.className = 'py-2.5 px-3.5 w-full flex justify-between gap-4 items-center';

  const left = document.createElement('div');
  left.className = 'flex items-center gap-1.5 min-w-0';

  const titleEl = document.createElement('span');
  titleEl.className = 'text-sm text-foreground truncate';
  titleEl.textContent = labelTitle;
  left.appendChild(titleEl);

  if (tooltipText) {
    const infoBadge = document.createElement('span');
    infoBadge.className =
      'inline-flex items-center justify-center text-muted-foreground hover:text-foreground cursor-help text-xs select-none shrink-0';
    infoBadge.textContent = 'ⓘ';
    infoBadge.title = tooltipText;
    left.appendChild(infoBadge);
  }

  const right = document.createElement('div');
  right.className = 'shrink-0 flex items-center gap-1.5';
  right.appendChild(rightControl);

  row.appendChild(left);
  row.appendChild(right);
  return row;
}

function buildFontControlGroup(presets, currentVal, minVal, maxVal, onChange) {
  const wrap = document.createElement('div');
  wrap.className = 'flex items-center gap-1.5';

  const presetGroup = document.createElement('div');
  presetGroup.setAttribute('data-slot', 'toggle-group');
  presetGroup.className = GROUP_WRAP_CLS;

  presets.forEach((size) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = GROUP_ITEM_CLS;
    btn.textContent = `${size}`;
    if (currentVal === size) {
      btn.setAttribute('data-pressed', '');
      btn.setAttribute('aria-pressed', 'true');
    } else {
      btn.setAttribute('aria-pressed', 'false');
    }
    btn.addEventListener('click', () => onChange(size));
    presetGroup.appendChild(btn);
  });

  const stepperGroup = document.createElement('div');
  stepperGroup.setAttribute('data-slot', 'toggle-group');
  stepperGroup.className = GROUP_WRAP_CLS;
  stepperGroup.title = `${minVal}px – ${maxVal}px`;

  const decBtn = document.createElement('button');
  decBtn.type = 'button';
  decBtn.className = GROUP_ITEM_CLS;
  decBtn.textContent = '−';
  decBtn.addEventListener('click', () => onChange(currentVal - 1));

  const readout = document.createElement('span');
  readout.className =
    'inline-flex items-center justify-center text-foreground text-xs font-medium px-1.5 tabular-nums select-none min-w-[40px]';
  readout.textContent = `${currentVal}px`;

  const incBtn = document.createElement('button');
  incBtn.type = 'button';
  incBtn.className = GROUP_ITEM_CLS;
  incBtn.textContent = '+';
  incBtn.addEventListener('click', () => onChange(currentVal + 1));

  stepperGroup.appendChild(decBtn);
  stepperGroup.appendChild(readout);
  stepperGroup.appendChild(incBtn);

  wrap.appendChild(presetGroup);
  wrap.appendChild(stepperGroup);
  return wrap;
}

function renderAppearancePane() {
  const card = document.createElement('div');
  card.className = 'agy-card rounded-xl border border-border bg-secondary/10 divide-y divide-border';

  const langGroup = document.createElement('div');
  langGroup.setAttribute('data-slot', 'toggle-group');
  langGroup.className = GROUP_WRAP_CLS;

  const langs = [
    { id: 'zh-CN', label: '简体中文' },
    { id: 'en-US', label: 'English' }
  ];
  langs.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = GROUP_ITEM_CLS;
    btn.textContent = item.label;
    if (ctx.state.language === item.id) {
      btn.setAttribute('data-pressed', '');
      btn.setAttribute('aria-pressed', 'true');
    } else {
      btn.setAttribute('aria-pressed', 'false');
    }
    btn.addEventListener('click', () => ctx.setLanguage(item.id));
    langGroup.appendChild(btn);
  });

  card.appendChild(
    createSettingRow(
      t('界面语言', 'Interface Language'),
      t(
        '基于 WeakMap 实时切换界面中英文，不修改 app.asar，自动跳过代码与终端区域',
        'Live WeakMap DOM translation without modifying app.asar; skips code and terminal nodes'
      ),
      langGroup
    )
  );

  card.appendChild(
    createSettingRow(
      t('界面与对话字号', 'UI & Chat Font Size'),
      t('调整全局界面与对话排版字号 (12px – 24px)', 'Scale UI and conversation text size (12px – 24px)'),
      buildFontControlGroup(
        UI_FONT_PRESETS,
        ctx.state.fontSize,
        ctx.state.minFontSize,
        ctx.state.maxFontSize,
        (val) => ctx.setFontSize(val)
      )
    )
  );

  card.appendChild(
    createSettingRow(
      t('代码与终端字号', 'Code & Terminal Font Size'),
      t(
        '独立调整代码块、编辑器与终端字号 (11px – 22px)',
        'Independently scale code blocks, editor lines, and terminal text (11px – 22px)'
      ),
      buildFontControlGroup(
        CODE_FONT_PRESETS,
        ctx.state.codeFontSize,
        ctx.state.minCodeFontSize,
        ctx.state.maxCodeFontSize,
        (val) => ctx.setCodeFontSize(val)
      )
    )
  );

  return card;
}

function createSwitchControl(checked, onToggle, testAttr) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.setAttribute('role', 'switch');
  btn.setAttribute('aria-checked', String(Boolean(checked)));
  if (testAttr) btn.setAttribute('data-agyplus-lab', testAttr);
  btn.className = 'inline-flex items-center cursor-pointer border-none outline-none bg-transparent p-0';
  btn.style.cssText = [
    'width: 36px',
    'height: 20px',
    'border-radius: 9999px',
    'padding: 2px',
    'transition: background-color 0.15s ease',
    `background-color: ${checked ? '#10b981' : 'rgba(128,128,128,0.35)'}`
  ].join(';');

  const thumb = document.createElement('span');
  thumb.style.cssText = [
    'display: block',
    'width: 16px',
    'height: 16px',
    'border-radius: 9999px',
    'background-color: #ffffff',
    'transition: transform 0.15s ease',
    `transform: translateX(${checked ? '16px' : '0px'})`
  ].join(';');

  btn.appendChild(thumb);
  btn.addEventListener('click', () => onToggle(!checked));
  return btn;
}

function renderLabsPane() {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-2.5';

  const features = ctx.LAB_FEATURES || [];
  const enabledCount = features.filter((f) => ctx.state.labs && ctx.state.labs[f.id]).length;

  const headerBar = document.createElement('div');
  headerBar.className = 'flex items-center justify-between px-1';

  const summaryBadge = document.createElement('span');
  summaryBadge.className = 'text-xs text-muted-foreground tabular-nums';
  summaryBadge.textContent = t(
    `已启用 ${enabledCount} / ${features.length} 项原生隐藏特性`,
    `${enabledCount} / ${features.length} native hidden features enabled`
  );

  const quickBtn = document.createElement('button');
  quickBtn.type = 'button';
  quickBtn.className =
    'text-xs px-2.5 py-1 rounded-md border border-border bg-secondary/20 hover:bg-secondary text-foreground cursor-pointer transition-colors';
  const allOn = enabledCount === features.length;
  quickBtn.textContent = allOn ? t('恢复推荐预设', 'Reset Defaults') : t('全部开启', 'Enable All');
  quickBtn.addEventListener('click', () => {
    const nextLabs = {};
    for (const f of features) {
      nextLabs[f.id] = allOn ? Boolean(ctx.DEFAULT_LABS[f.id]) : true;
    }
    ctx.persistState({ labs: nextLabs }, true);
    ctx.applyLabs(ctx.state.labs);
    ctx.refreshModalControls();
  });

  headerBar.appendChild(summaryBadge);
  headerBar.appendChild(quickBtn);
  wrap.appendChild(headerBar);

  const card = document.createElement('div');
  card.className = 'agy-card rounded-xl border border-border bg-secondary/10 divide-y divide-border';

  features.forEach((item) => {
    const active = Boolean(ctx.state.labs && ctx.state.labs[item.id]);
    const sw = createSwitchControl(
      active,
      (nextVal) => ctx.toggleLabFeature(item.id, nextVal),
      item.id
    );
    card.appendChild(
      createSettingRow(
        isZh() ? item.zhTitle : item.enTitle,
        isZh() ? item.zhTip : item.enTip,
        sw
      )
    );
  });

  wrap.appendChild(card);
  return wrap;
}

function renderRuntimePane() {
  const card = document.createElement('div');
  card.className = 'agy-card rounded-xl border border-border bg-secondary/10 divide-y divide-border';

  const makeReadout = (text, highlight = false) => {
    const span = document.createElement('span');
    span.className = `text-xs font-mono px-2 py-1 rounded border border-border/60 ${
      highlight ? 'text-emerald-500' : 'text-secondary-foreground'
    }`;
    span.textContent = text;
    return span;
  };

  card.appendChild(
    createSettingRow(
      t('本地 Bridge 服务', 'Local Bridge Service'),
      t('负责持久化配置与文件保存热更新 (HMR)', 'Persists settings and drives HMR reload'),
      makeReadout(
        `127.0.0.1:${ctx.state.bridgePort} (${bridgeOnline ? 'ONLINE' : 'STANDALONE'})`,
        bridgeOnline
      )
    )
  );

  card.appendChild(
    createSettingRow(
      t('CDP 调试端口', 'CDP Endpoint'),
      t('零侵入回环调试注入端口', 'Loopback DevTools protocol port'),
      makeReadout(`127.0.0.1:${ctx.state.cdpPort}`)
    )
  );

  card.appendChild(
    createSettingRow(
      t('运行时版本 Hash', 'Payload Revision'),
      null,
      makeReadout(String(ctx.state.revision || '0.1.0'))
    )
  );

  card.appendChild(
    createSettingRow(
      t('已注入官方 Flag 数量', 'Active Custom Flags'),
      'localStorage: jetski.developer.customFlagOverrides',
      makeReadout(`${ctx.getActiveCustomFlagCount()} active`)
    )
  );

  const reloadBtn = document.createElement('button');
  reloadBtn.type = 'button';
  reloadBtn.className =
    'text-xs px-3 py-1.5 rounded-lg border border-border bg-secondary/30 hover:bg-secondary text-foreground cursor-pointer transition-colors';
  reloadBtn.textContent = t('立即同步并重刷', 'Sync & Refresh');
  reloadBtn.addEventListener('click', () => {
    ctx.applyTypographyStyles();
    ctx.applyLabs(ctx.state.labs);
    ctx.applyLanguage(ctx.state.language);
    fetch(`http://127.0.0.1:${ctx.state.bridgePort}/api/reload`, { method: 'POST' })
      .then(() => {
        bridgeOnline = true;
        ctx.refreshModalControls();
      })
      .catch(() => {
        bridgeOnline = false;
        ctx.refreshModalControls();
      });
  });

  card.appendChild(
    createSettingRow(
      t('热重载注入载荷', 'Hot-Reload Payload'),
      t('无需重启客户端立即重新同步所有样式与开关', 'Re-apply styles and flags without restarting client'),
      reloadBtn
    )
  );

  return card;
}

function pingBridgeHealth() {
  if (!ctx.state.bridgePort) return;
  fetch(`http://127.0.0.1:${ctx.state.bridgePort}/api/health`)
    .then((r) => r.json())
    .then((data) => {
      bridgeOnline = Boolean(data && data.ok);
    })
    .catch(() => {
      bridgeOnline = false;
    });
}

ctx.refreshModalControls = function refreshModalControls() {
  const modal = document.querySelector(`[data-agyplus-ext="${MODAL_ATTR}"]`);
  if (!modal) return;

  const navHost = modal.querySelector('[data-agyplus-role="nav"]');
  const bodyHost = modal.querySelector('[data-agyplus-role="body"]');
  const headerTitle = modal.querySelector('[data-agyplus-role="title"]');
  if (!navHost || !bodyHost) return;

  if (headerTitle) {
    headerTitle.textContent = t('AGY+ 控制中心', 'AGY+ Control Center');
  }

  navHost.innerHTML = '';
  const tabs = [
    { id: 'appearance', label: t('外观与语言', 'Appearance') },
    { id: 'labs', label: t('原生实验室', 'Native Labs') },
    { id: 'runtime', label: t('运行状态', 'Runtime') }
  ];

  tabs.forEach((tab) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('data-agyplus-tab', tab.id);
    const isCurrent = activeTab === tab.id;
    btn.className = `w-full text-left px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer border-none outline-none ${
      isCurrent
        ? 'bg-secondary text-foreground font-medium'
        : 'bg-transparent text-secondary-foreground hover:bg-secondary/40 hover:text-foreground'
    }`;
    btn.textContent = tab.label;
    btn.addEventListener('click', () => {
      activeTab = tab.id;
      window.__AGYPLUS_ACTIVE_TAB__ = activeTab;
      if (tab.id === 'runtime') pingBridgeHealth();
      ctx.refreshModalControls();
    });
    navHost.appendChild(btn);
  });

  bodyHost.innerHTML = '';
  if (activeTab === 'appearance') {
    bodyHost.appendChild(renderAppearancePane());
  } else if (activeTab === 'labs') {
    bodyHost.appendChild(renderLabsPane());
  } else {
    bodyHost.appendChild(renderRuntimePane());
  }
};

ctx.openModal = function openModal() {
  let modal = document.querySelector(`[data-agyplus-ext="${MODAL_ATTR}"]`);
  if (modal) {
    ctx.refreshModalControls();
    return;
  }

  pingBridgeHealth();

  modal = document.createElement('div');
  modal.setAttribute('data-agyplus-ext', MODAL_ATTR);
  modal.setAttribute('translate', 'no');
  modal.className = 'fixed inset-0 z-[9999] flex items-center justify-center p-4 select-none';
  modal.style.backgroundColor = 'rgba(0, 0, 0, 0.55)';
  modal.style.backdropFilter = 'blur(4px)';

  const dialog = document.createElement('div');
  dialog.className =
    'bg-background text-foreground border border-border rounded-2xl shadow-2xl w-full flex flex-col overflow-hidden';
  dialog.style.maxWidth = '680px';
  dialog.style.maxHeight = '82vh';

  const header = document.createElement('div');
  header.className = 'flex items-center justify-between px-5 py-3.5 border-b border-border';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'flex items-center gap-2';

  const titleText = document.createElement('span');
  titleText.setAttribute('data-agyplus-role', 'title');
  titleText.className = 'text-base font-semibold';
  titleText.textContent = t('AGY+ 控制中心', 'AGY+ Control Center');

  const verPill = document.createElement('span');
  verPill.className =
    'text-[11px] font-mono px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground';
  verPill.textContent = 'v0.1.0';

  titleWrap.appendChild(titleText);
  titleWrap.appendChild(verPill);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.setAttribute('data-agyplus-role', 'close');
  closeBtn.className =
    'w-7 h-7 rounded-lg inline-flex items-center justify-center text-secondary-foreground hover:bg-secondary hover:text-foreground cursor-pointer border-none bg-transparent';
  closeBtn.textContent = '✕';
  closeBtn.addEventListener('click', () => ctx.closeModal());

  header.appendChild(titleWrap);
  header.appendChild(closeBtn);

  const contentLayout = document.createElement('div');
  contentLayout.className = 'flex flex-1 min-h-0 overflow-hidden';

  const navCol = document.createElement('div');
  navCol.setAttribute('data-agyplus-role', 'nav');
  navCol.className = 'w-40 shrink-0 border-r border-border p-3 flex flex-col gap-1';

  const bodyCol = document.createElement('div');
  bodyCol.setAttribute('data-agyplus-role', 'body');
  bodyCol.className = 'flex-1 p-4 overflow-y-auto';

  contentLayout.appendChild(navCol);
  contentLayout.appendChild(bodyCol);

  dialog.appendChild(header);
  dialog.appendChild(contentLayout);
  modal.appendChild(dialog);

  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      ctx.closeModal();
    }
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
