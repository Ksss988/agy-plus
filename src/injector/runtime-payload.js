(function mountAgyPlusRuntime() {
  const STORAGE_KEY = 'agyplus_appearance_settings';
  const STYLE_NODE_ID = 'agyplus-theme-patch';
  const SETTING_ROW_ID = 'agyplus-font-size-setting-row';

  const runtimeBootstrap = window.__AGYPLUS_BOOTSTRAP__ || {
    fontSize: 15,
    minFontSize: 12,
    maxFontSize: 24,
    defaultFontSize: 14,
    bridgePort: 47835,
    revision: '0.1.0'
  };

  if (window.__AGYPLUS_OBSERVER__) {
    try {
      window.__AGYPLUS_OBSERVER__.disconnect();
    } catch {}
    delete window.__AGYPLUS_OBSERVER__;
  }

  for (const staleId of [SETTING_ROW_ID, STYLE_NODE_ID]) {
    const node = document.getElementById(staleId);
    if (node) node.remove();
  }
  document.querySelectorAll('.agyplus-setting-row').forEach((el) => el.remove());

  window.__AGYPLUS_REVISION__ = runtimeBootstrap.revision || '0.1.0';

  function hydrateSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return { ...runtimeBootstrap, ...JSON.parse(raw) };
      }
    } catch {}
    return { ...runtimeBootstrap };
  }

  const state = hydrateSettings();
  if (typeof runtimeBootstrap.fontSize === 'number') {
    state.fontSize = runtimeBootstrap.fontSize;
  }

  const FONT_PRESETS = [
    { size: 13, label: '13px' },
    { size: 14, label: '14px' },
    { size: 15, label: '15px' },
    { size: 16, label: '16px' },
    { size: 18, label: '18px' }
  ];

  const GROUP_CONTAINER_CLS =
    'inline-flex items-center rounded-lg border border-border bg-secondary/20 p-0.5 gap-0.5 select-none h-8';
  const GROUP_BUTTON_CLS =
    'inline-flex items-center justify-center transition-colors text-secondary-foreground outline-none cursor-pointer border-none shrink-0 select-none h-full hover:text-foreground data-[pressed]:bg-secondary data-[pressed]:text-foreground text-sm px-2 rounded-md gap-1.5 tabular-nums';

  function compileTypographyStyles(pxSize) {
    const resolvedSize = Number(pxSize) || 14;
    const baseline = Number(state.defaultFontSize) || 14;
    const scaleFactor = (resolvedSize / baseline).toFixed(4);

    return `
:root {
  --agyplus-font-size: ${resolvedSize}px !important;
  --agyplus-font-scale: ${scaleFactor} !important;
}
html[data-agyplus-font-scaled="true"] {
  font-size: calc(16px * ${scaleFactor}) !important;
}
html[data-agyplus-font-scaled="true"] .prose,
html[data-agyplus-font-scaled="true"] .markdown-body,
html[data-agyplus-font-scaled="true"] [class*="markdown"],
html[data-agyplus-font-scaled="true"] [class*="message-content"],
html[data-agyplus-font-scaled="true"] [class*="chat-message"],
html[data-agyplus-font-scaled="true"] main p,
html[data-agyplus-font-scaled="true"] main li,
html[data-agyplus-font-scaled="true"] main td,
html[data-agyplus-font-scaled="true"] main th,
html[data-agyplus-font-scaled="true"] main blockquote,
html[data-agyplus-font-scaled="true"] main textarea,
html[data-agyplus-font-scaled="true"] main [contenteditable="true"] {
  font-size: var(--agyplus-font-size) !important;
  line-height: 1.62 !important;
}
`.trim();
  }

  function syncRowControls(activeSize) {
    const rowNode = document.getElementById(SETTING_ROW_ID);
    if (!rowNode) return;

    const readout = rowNode.querySelector('[data-agyplus-role="readout"]');
    if (readout) {
      readout.textContent = `${activeSize}px`;
    }

    rowNode.querySelectorAll('button[data-agyplus-preset]').forEach((btn) => {
      const targetVal = Number(btn.getAttribute('data-agyplus-preset'));
      const isSelected = targetVal === activeSize;
      if (isSelected) {
        btn.setAttribute('data-pressed', '');
        btn.setAttribute('aria-pressed', 'true');
      } else {
        btn.removeAttribute('data-pressed');
        btn.setAttribute('aria-pressed', 'false');
      }
    });
  }

  function commitFontSize(nextSize, persistBridge = true) {
    const bounded = Math.max(
      state.minFontSize || 12,
      Math.min(state.maxFontSize || 24, Math.round(Number(nextSize) || 14))
    );
    state.fontSize = bounded;

    let styleTag = document.getElementById(STYLE_NODE_ID);
    if (!styleTag) {
      styleTag = document.createElement('style');
      styleTag.id = STYLE_NODE_ID;
      (document.head || document.documentElement).appendChild(styleTag);
    }

    styleTag.textContent = compileTypographyStyles(bounded);

    if (bounded === (state.defaultFontSize || 14)) {
      document.documentElement.removeAttribute('data-agyplus-font-scaled');
    } else {
      document.documentElement.setAttribute('data-agyplus-font-scaled', 'true');
    }

    syncRowControls(bounded);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}

    const port = state.bridgePort || state.daemonPort;
    if (persistBridge && port) {
      fetch(`http://127.0.0.1:${port}/api/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fontSize: bounded })
      }).catch(() => {});
    }
  }

  function queryAppearanceCardNode() {
    const cardNodes = Array.from(document.querySelectorAll('.agy-card'));
    for (const card of cardNodes) {
      const groups = card.querySelectorAll('[data-slot="toggle-group"]');
      const hasFontDropdown = Boolean(card.querySelector('.agy-select-trigger'));
      if (groups.length >= 2 && hasFontDropdown) {
        return card;
      }
    }
    for (const card of cardNodes) {
      const content = card.innerText || '';
      if (/(Theme|主题)/i.test(content) && /(Contrast|对比度|Font|字体)/i.test(content)) {
        return card;
      }
    }
    return null;
  }

  function buildAppearanceFontSizeRow(cardNode) {
    const isZh = /[\u4e00-\u9fa5]/.test(cardNode.innerText || '');
    const titleText = isZh ? '字体大小' : 'Font Size';

    const rowContainer = document.createElement('div');
    rowContainer.id = SETTING_ROW_ID;
    rowContainer.className = 'w-full';

    const innerLayout = document.createElement('div');
    innerLayout.className = 'py-2 px-3 w-full bg-transparent flex justify-between gap-4 items-center';

    const labelSide = document.createElement('div');
    labelSide.className = 'flex-1 flex flex-col gap-0.5';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'flex items-center gap-1.5';

    const titleLabel = document.createElement('span');
    titleLabel.className = 'text-sm';
    titleLabel.textContent = titleText;

    titleWrap.appendChild(titleLabel);
    labelSide.appendChild(titleWrap);

    const controlSide = document.createElement('div');
    controlSide.className = 'shrink-0 flex items-center gap-1.5';

    const presetBar = document.createElement('div');
    presetBar.setAttribute('data-slot', 'toggle-group');
    presetBar.className = GROUP_CONTAINER_CLS;

    FONT_PRESETS.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = GROUP_BUTTON_CLS;
      btn.textContent = item.label;
      btn.setAttribute('data-agyplus-preset', String(item.size));
      if (state.fontSize === item.size) {
        btn.setAttribute('data-pressed', '');
        btn.setAttribute('aria-pressed', 'true');
      } else {
        btn.setAttribute('aria-pressed', 'false');
      }
      btn.addEventListener('click', () => commitFontSize(item.size));
      presetBar.appendChild(btn);
    });

    const stepperBar = document.createElement('div');
    stepperBar.setAttribute('data-slot', 'toggle-group');
    stepperBar.className = GROUP_CONTAINER_CLS;
    stepperBar.title = isZh ? '步进微调 (12px – 24px)' : 'Step fine-tune (12px – 24px)';

    const decBtn = document.createElement('button');
    decBtn.type = 'button';
    decBtn.className = GROUP_BUTTON_CLS;
    decBtn.textContent = '−';
    decBtn.addEventListener('click', () => commitFontSize(state.fontSize - 1));

    const sizeReadout = document.createElement('span');
    sizeReadout.setAttribute('data-agyplus-role', 'readout');
    sizeReadout.className =
      'inline-flex items-center justify-center text-foreground text-xs font-medium px-1.5 tabular-nums select-none min-w-[38px]';
    sizeReadout.textContent = `${state.fontSize}px`;

    const incBtn = document.createElement('button');
    incBtn.type = 'button';
    incBtn.className = GROUP_BUTTON_CLS;
    incBtn.textContent = '+';
    incBtn.addEventListener('click', () => commitFontSize(state.fontSize + 1));

    stepperBar.appendChild(decBtn);
    stepperBar.appendChild(sizeReadout);
    stepperBar.appendChild(incBtn);

    controlSide.appendChild(presetBar);
    controlSide.appendChild(stepperBar);

    innerLayout.appendChild(labelSide);
    innerLayout.appendChild(controlSide);
    rowContainer.appendChild(innerLayout);

    return rowContainer;
  }

  function ensureAppearanceRowMounted() {
    if (!document.body || document.getElementById(SETTING_ROW_ID)) return;
    const cardNode = queryAppearanceCardNode();
    if (!cardNode) return;
    cardNode.appendChild(buildAppearanceFontSizeRow(cardNode));
  }

  commitFontSize(state.fontSize, false);
  ensureAppearanceRowMounted();

  const domObserver = new MutationObserver(() => {
    if (!document.getElementById(STYLE_NODE_ID)) {
      commitFontSize(state.fontSize, false);
    }
    if (!document.getElementById(SETTING_ROW_ID)) {
      ensureAppearanceRowMounted();
    }
  });

  domObserver.observe(document.documentElement, {
    childList: true,
    subtree: true
  });

  window.__AGYPLUS_OBSERVER__ = domObserver;
  window.__AGYPLUS_SET_FONT_SIZE__ = commitFontSize;
})();
