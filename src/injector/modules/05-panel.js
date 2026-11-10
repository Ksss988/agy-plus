const ENTRY_BTN_ATTR = 'entry-btn';
const MODAL_ATTR = 'settings-modal';
const ACCOUNT_POPOVER_ATTR = 'account-popover';
const KNOWN_ACCOUNTS_KEY = 'agyplus_known_accounts_v1';

const APPEARANCE_DEFAULTS = {
  fontSize: 14,
  codeFontSize: 13,
  customChatWidthEnabled: false,
  customChatWidthPx: 960,
  sidebarProjectMaxConvos: 6,
  colorMode: 'off',
  compactMode: false,
  codeBlockWordWrap: false,
  collapseLongCodeBlocks: false,
  thinScrollbars: true
};

const RESET_ICON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`;

function getAgyPlusLogoSvg(size = 18) {
  const archD =
    ctx.OFFICIAL_QAA_ARCH_D ||
    'M85.9734 89.3438C91.2234 93.2812 99.0984 90.6562 91.8796 83.4375C70.2234 62.4375 74.8171 4.6875 47.9109 4.6875C21.0046 4.6875 25.5984 62.4375 3.94213 83.4375C-3.93287 91.3125 4.59838 93.2812 9.84838 89.3438C30.1921 75.5625 28.8796 51.2812 47.9109 51.2812C66.9421 51.2812 65.6296 75.5625 85.9734 89.3438Z';
  const blobs = ctx.OFFICIAL_QAA_BLOBS || '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" class="shrink-0" style="filter: drop-shadow(0 1px 4px rgba(49, 134, 255, 0.35));"><g clip-path="url(#agyplus-qaa-clip)"><g transform="translate(-3, 2) scale(0.92)"><path d="${archD}" fill="#3186FF"/><g mask="url(#agyplus-qaa-mask)">${blobs}</g></g><path d="M76 5C77.6569 5 79 6.34315 79 8V16H87C88.6569 16 90 17.3431 90 19C90 20.6569 88.6569 22 87 22H79V30C79 31.6569 77.6569 33 76 33C74.3431 33 73 31.6569 73 30V22H65C63.3431 22 62 20.6569 62 19C62 17.3431 63.3431 16 65 16H73V8C73 6.34315 74.3431 5 76 5Z" fill="url(#agyplus-plus-grad)"/></g></svg>`;
}

// Note: Do NOT add bg-transparent to GROUP_ITEM_CLS or nav items;
// in Antigravity's CSS bundle, .bg-transparent overrides .data-[pressed]:bg-secondary and .bg-sidebar-secondary.
const GROUP_WRAP_CLS =
  'inline-flex items-center rounded-lg border border-border bg-secondary/20 p-0.5 gap-0.5 select-none h-8';
const GROUP_ITEM_CLS =
  'inline-flex items-center justify-center transition-colors text-secondary-foreground outline-none cursor-pointer border-none shrink-0 select-none h-full hover:text-foreground data-[pressed]:bg-secondary data-[pressed]:text-foreground disabled:opacity-50 disabled:pointer-events-none text-xs px-2 rounded-md gap-1.5 tabular-nums';

let activeTab = window.__AGYPLUS_ACTIVE_TAB__ || 'appearance';
if (!['general', 'appearance', 'efficiency', 'labs'].includes(activeTab)) {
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
    (s.colorMode || 'off') !== APPEARANCE_DEFAULTS.colorMode ||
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

function getKnownAccounts() {
  try {
    const raw = localStorage.getItem(KNOWN_ACCOUNTS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveKnownAccount(user) {
  if (!user || (!user.email && !user.name)) return;
  const email = String(user.email || '').trim();
  const name = String(user.name || email || '').trim();
  if (!email && !name) return;
  const list = getKnownAccounts();
  const key = email || name;
  const entry = {
    key,
    name,
    email,
    profilePictureUrl: user.profilePictureUrl || '',
    tierDescription: user.userTier?.description || user.tierDescription || '',
    lastActiveAt: Date.now()
  };
  const filtered = list.filter((item) => (item.email || item.name) !== key);
  filtered.unshift(entry);
  try {
    localStorage.setItem(KNOWN_ACCOUNTS_KEY, JSON.stringify(filtered.slice(0, 8)));
  } catch {}
}

function removeKnownAccount(key) {
  const list = getKnownAccounts().filter((item) => (item.email || item.name) !== key);
  try {
    localStorage.setItem(KNOWN_ACCOUNTS_KEY, JSON.stringify(list));
  } catch {}
}

function getUserAccountInfo() {
  const { store, authService } =
    typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : {};
  let user = null;
  let authState = 'signedOut';
  if (store && typeof store.getState === 'function') {
    if (!ctx._storeSubscribed && typeof store.subscribe === 'function') {
      ctx._storeSubscribed = true;
      let lastSig = '';
      store.subscribe(() => {
        try {
          const st = store.getState();
          const u = typeof window.mu === 'function' ? window.mu(st) : null;
          const a = typeof window.Il === 'function' ? window.Il(st) : null;
          const sig = `${a?.state || ''}|${u?.email || ''}|${u?.name || ''}`;
          if (sig !== lastSig) {
            lastSig = sig;
            if (typeof ctx.refreshEntryButton === 'function') ctx.refreshEntryButton();
          }
        } catch {}
      });
    }
    try {
      const st = store.getState();
      if (typeof window.mu === 'function') user = window.mu(st);
      if (typeof window.Il === 'function') {
        const a = window.Il(st);
        if (a && a.state) authState = a.state;
      } else if (user && (user.email || user.name)) {
        authState = 'signedIn';
      }
    } catch {}
  }
  if (user && (user.email || user.name)) {
    saveKnownAccount(user);
  }
  return { user, authState, store, authService };
}

function renderAvatarHtml(user, sizePx = 18) {
  const name = (user && (user.name || user.email)) || '?';
  const initial = name.trim().charAt(0).toUpperCase() || 'U';
  if (user && user.profilePictureUrl) {
    return `<img src="${user.profilePictureUrl}" alt="" style="width:${sizePx}px;height:${sizePx}px;border-radius:9999px;object-fit:cover;display:block;" class="shrink-0" />`;
  }
  const fontSize = Math.max(9, Math.round(sizePx * 0.52));
  return `<span style="width:${sizePx}px;height:${sizePx}px;border-radius:9999px;background:linear-gradient(135deg,#3186ff,#8b5cf6);color:#fff;font-size:${fontSize}px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;line-height:1;" class="shrink-0">${initial}</span>`;
}

ctx.closeAccountPopover = function closeAccountPopover() {
  const pop = document.querySelector(`[data-agyplus-ext="${ACCOUNT_POPOVER_ATTR}"]`);
  if (pop) pop.remove();
};

ctx.openAccountPopover = function openAccountPopover(anchorEl) {
  ctx.closeAccountPopover();
  const { user, authState, store, authService } = getUserAccountInfo();
  const isSignedIn = Boolean(user && (user.email || user.name)) || authState === 'signedIn';

  const overlay = document.createElement('div');
  overlay.setAttribute('data-agyplus-ext', ACCOUNT_POPOVER_ATTR);
  overlay.setAttribute('translate', 'no');
  overlay.className = 'fixed inset-0 z-[5100]';
  overlay.style.webkitAppRegion = 'no-drag';

  const card = document.createElement('div');
  card.className =
    'fixed bg-background text-foreground rounded-xl border border-border shadow-2xl overflow-hidden flex flex-col select-none animate-modalScaleIn';
  card.style.width = '268px';
  card.style.fontSize = '13px';
  card.style.zIndex = '5101';

  const rect = anchorEl ? anchorEl.getBoundingClientRect() : { left: 16, top: window.innerHeight - 80, bottom: window.innerHeight - 48 };
  const bottomOffset = Math.max(12, window.innerHeight - rect.top + 6);
  const leftOffset = Math.max(12, Math.min(window.innerWidth - 280, rect.left));
  card.style.bottom = `${bottomOffset}px`;
  card.style.left = `${leftOffset}px`;

  const profileSec = document.createElement('div');
  profileSec.className = 'p-3 border-b border-border flex items-center gap-2.5';
  profileSec.style.background =
    'linear-gradient(135deg, rgba(49, 134, 255, 0.10) 0%, rgba(139, 92, 246, 0.06) 100%)';

  const avatarWrap = document.createElement('div');
  avatarWrap.className = 'shrink-0 relative flex items-center justify-center';
  avatarWrap.innerHTML = renderAvatarHtml(user, 36);

  const infoCol = document.createElement('div');
  infoCol.className = 'min-w-0 flex-1 flex flex-col gap-0.5';

  const nameRow = document.createElement('div');
  nameRow.className = 'flex items-center gap-1.5 min-w-0';

  const nameSpan = document.createElement('span');
  nameSpan.className = 'text-sm font-medium text-foreground truncate';
  nameSpan.textContent = isSignedIn ? user?.name || user?.email || 'User' : t('未登录', 'Not Signed In');
  nameRow.appendChild(nameSpan);

  const tierText = user?.userTier?.description || '';
  if (tierText) {
    const tierBadge = document.createElement('span');
    tierBadge.className = 'text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0';
    tierBadge.style.background = 'rgba(49, 134, 255, 0.18)';
    tierBadge.style.color = '#60a5fa';
    tierBadge.textContent = tierText.replace(/^Google AI\s+/i, '');
    nameRow.appendChild(tierBadge);
  }
  infoCol.appendChild(nameRow);

  if (user?.email) {
    const emailSpan = document.createElement('span');
    emailSpan.className = 'text-xs text-muted-foreground truncate';
    emailSpan.textContent = user.email;
    infoCol.appendChild(emailSpan);
  }

  profileSec.appendChild(avatarWrap);
  profileSec.appendChild(infoCol);
  card.appendChild(profileSec);

  if (isSignedIn && typeof ctx.renderMiniQuotaSection === 'function') {
    const quotaSlot = document.createElement('div');
    quotaSlot.setAttribute('data-agyplus-role', 'account-quota-slot');
    card.appendChild(quotaSlot);
    ctx.renderMiniQuotaSection(quotaSlot);
  }

  const known = getKnownAccounts();
  if (known.length > 0) {
    const listWrap = document.createElement('div');
    listWrap.className = 'p-1.5 border-b border-border flex flex-col gap-0.5 overflow-y-auto';
    listWrap.style.maxHeight = '148px';
    const curKey = (user && (user.email || user.name)) || '';

    for (const acc of known) {
      const accKey = acc.email || acc.name;
      const isCurrent = isSignedIn && accKey === curKey;
      const row = document.createElement('div');
      row.className =
        'flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-secondary/60 transition-colors cursor-pointer';
      row.innerHTML = `${renderAvatarHtml(acc, 20)}<div class="min-w-0 flex-1 flex flex-col"><span class="text-xs font-medium text-foreground truncate">${acc.name || acc.email}</span>${acc.email ? `<span class="text-[10px] text-muted-foreground truncate">${acc.email}</span>` : ''}</div>`;

      if (isCurrent) {
        const curBadge = document.createElement('span');
        curBadge.className = 'text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0';
        curBadge.style.background = 'rgba(0, 185, 92, 0.16)';
        curBadge.style.color = '#34d399';
        curBadge.textContent = t('当前', 'Active');
        row.appendChild(curBadge);
      } else {
        const switchSpan = document.createElement('span');
        switchSpan.className = 'text-[10px] px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground hover:text-foreground shrink-0';
        switchSpan.textContent = t('切换', 'Switch');
        row.appendChild(switchSpan);
      }

      row.addEventListener('click', async (e) => {
        e.stopPropagation();
        ctx.closeAccountPopover();
        if (isCurrent) return;
        try {
          if (isSignedIn && authService && typeof authService.logout === 'function') {
            await authService.logout();
          }
          if (authService && typeof authService.showLoginFlow === 'function') {
            await authService.showLoginFlow();
          }
        } catch {}
      });
      listWrap.appendChild(row);
    }
    card.appendChild(listWrap);
  }

  const actionsWrap = document.createElement('div');
  actionsWrap.className = 'p-1.5 flex flex-col gap-0.5';

  function addMenuBtn(iconSvg, label, onClick, danger = false) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className =
      'w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs border-none bg-transparent cursor-pointer transition-colors hover:bg-secondary text-left outline-none';
    b.style.color = danger ? '#fc413d' : 'var(--foreground)';
    b.innerHTML = `<span class="shrink-0 flex items-center opacity-85">${iconSvg}</span><span class="truncate flex-1">${label}</span>`;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      ctx.closeAccountPopover();
      onClick();
    });
    actionsWrap.appendChild(b);
  }

  addMenuBtn(
    `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>`,
    isSignedIn ? t('切换 / 登录其他账号', 'Switch / Add Account') : t('登录账号', 'Sign In'),
    async () => {
      try {
        if (isSignedIn && authService && typeof authService.logout === 'function') {
          await authService.logout();
        }
        if (authService && typeof authService.showLoginFlow === 'function') {
          await authService.showLoginFlow();
        }
      } catch {}
    }
  );

  addMenuBtn(
    `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    t('账号与订阅管理', 'Account & Plan Settings'),
    () => {
      try {
        if (store && typeof store.dispatch === 'function' && typeof window.nw === 'function') {
          store.dispatch(window.nw('Account'));
        }
        const settingsBtn = document.querySelector('[data-testid="settings-button"]');
        if (settingsBtn) settingsBtn.click();
        requestAnimationFrame(() => {
          if (store && typeof store.dispatch === 'function' && typeof window.nw === 'function') {
            store.dispatch(window.nw('Account'));
          }
        });
      } catch {}
    }
  );

  if (isSignedIn) {
    addMenuBtn(
      `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fc413d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
      t('退出当前账号', 'Sign Out'),
      async () => {
        try {
          if (authService && typeof authService.logout === 'function') {
            await authService.logout();
          }
        } catch {}
      },
      true
    );
  }

  card.appendChild(actionsWrap);
  overlay.appendChild(card);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) ctx.closeAccountPopover();
  });
  document.body.appendChild(overlay);
};
function buildAccountPillInner(user, authState) {
  const isSignedIn = Boolean(user && (user.email || user.name)) || authState === 'signedIn';
  const displayName = isSignedIn
    ? user?.name || (user?.email ? user.email.split('@')[0] : 'User')
    : t('未登录', 'Sign In');
  return `${renderAvatarHtml(user, 16)}<span class="truncate text-xs text-foreground/90 font-normal" style="max-width:86px;">${displayName}</span><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 opacity-60"><polyline points="6 9 12 15 18 9"/></svg>`;
}

function createEntryButtonElement(referenceBtn) {
  const btn = document.createElement('div');
  btn.setAttribute('role', 'button');
  btn.tabIndex = 0;
  btn.setAttribute('data-agyplus-ext', ENTRY_BTN_ATTR);
  btn.setAttribute('translate', 'no');
  btn.className =
    referenceBtn?.className ||
    'agy-button agy-button-custom inline-flex items-center font-normal transition-colors select-none outline-none cursor-pointer flex-grow w-full justify-start h-8 min-w-0 gap-1.5 px-2 py-1 rounded-lg bg-transparent text-secondary-foreground hover:bg-sidebar-muted hover:text-foreground';
  btn.title = t(`AGY+ 设置 (${(/mac|iphone|ipad|ipod/i.test((typeof navigator !== 'undefined' && (navigator.platform || navigator.userAgent)) || '')) ? '⌥P' : 'Alt+P'})`, `AGY+ Settings (${(/mac|iphone|ipad|ipod/i.test((typeof navigator !== 'undefined' && (navigator.platform || navigator.userAgent)) || '')) ? '⌥P' : 'Alt+P'})`);

  const iconWrap = document.createElement('span');
  iconWrap.className = 'shrink-0 flex items-center';
  iconWrap.innerHTML = getAgyPlusLogoSvg(16);

  const labelWrap = document.createElement('span');
  labelWrap.className = 'flex-grow text-start truncate min-w-0 text-sm font-medium';
  labelWrap.style.background = 'linear-gradient(90deg, #60a5fa 0%, #a78bfa 55%, #f472b6 100%)';
  labelWrap.style.webkitBackgroundClip = 'text';
  labelWrap.style.webkitTextFillColor = 'transparent';
  labelWrap.textContent = 'AGY+';

  const accountPill = document.createElement('span');
  accountPill.setAttribute('data-agyplus-role', 'account-trigger');
  accountPill.className =
    'inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-md bg-secondary/45 hover:bg-secondary text-secondary-foreground hover:text-foreground transition-colors shrink-0 cursor-pointer';
  accountPill.title = t('点击快速切换或管理账号', 'Click to switch or manage account');

  const { user, authState } = getUserAccountInfo();
  accountPill.innerHTML = buildAccountPillInner(user, authState);

  accountPill.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const existing = document.querySelector(`[data-agyplus-ext="${ACCOUNT_POPOVER_ATTR}"]`);
    if (existing) {
      ctx.closeAccountPopover();
    } else {
      ctx.openAccountPopover(btn);
    }
  });

  btn.appendChild(iconWrap);
  btn.appendChild(labelWrap);
  btn.appendChild(accountPill);

  btn.addEventListener('click', (e) => {
    if (e.target && e.target.closest && e.target.closest('[data-agyplus-role="account-trigger"]')) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    ctx.toggleModal();
  });

  return btn;
}

ctx.refreshEntryButton = function refreshEntryButton() {
  const btn = document.querySelector(`[data-agyplus-ext="${ENTRY_BTN_ATTR}"]`);
  if (!btn) return;
  btn.title = t(`AGY+ 设置 (${(/mac|iphone|ipad|ipod/i.test((typeof navigator !== 'undefined' && (navigator.platform || navigator.userAgent)) || '')) ? '⌥P' : 'Alt+P'})`, `AGY+ Settings (${(/mac|iphone|ipad|ipod/i.test((typeof navigator !== 'undefined' && (navigator.platform || navigator.userAgent)) || '')) ? '⌥P' : 'Alt+P'})`);
  const accountPill = btn.querySelector('[data-agyplus-role="account-trigger"]');
  if (accountPill) {
    accountPill.title = t('点击快速切换或管理账号', 'Click to switch or manage account');
    const { user, authState } = getUserAccountInfo();
    accountPill.innerHTML = buildAccountPillInner(user, authState);
  }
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

function createToggleGroup(options, currentVal, onSelect, defaultValue) {
  const wrap = document.createElement('div');
  wrap.className = 'flex items-center gap-2 select-none';

  if (defaultValue !== undefined) {
    const defOpt = options.find((o) => o.value === defaultValue);
    const defLabel = defOpt ? defOpt.label : String(defaultValue);
    const resetBtn = createResetIconBtn(
      t(`还原默认 (${defLabel})`, `Reset to default (${defLabel})`),
      currentVal !== defaultValue,
      () => onSelect(defaultValue)
    );
    wrap.appendChild(resetBtn);
  }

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
    if (opt.iconSvg) {
      btn.innerHTML = `<span class="shrink-0 flex items-center">${opt.iconSvg}</span><span>${opt.label}</span>`;
    } else {
      btn.textContent = opt.label;
    }
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      onSelect(opt.value);
    });
    group.appendChild(btn);
  }

  wrap.appendChild(group);
  return wrap;
}

function createStepperControl({
  value,
  defaultValue,
  min,
  max,
  step = 1,
  unit = '',
  onChange
}) {
  let cur = Number(value);
  if (Number.isNaN(cur)) cur = defaultValue ?? min;

  const wrap = document.createElement('div');
  wrap.className = 'flex items-center gap-2 select-none';

  let resetBtn = null;
  if (typeof defaultValue === 'number') {
    resetBtn = createResetIconBtn(
      t(`还原默认 (${defaultValue}${unit})`, `Reset to default (${defaultValue}${unit})`),
      cur !== defaultValue,
      () => applyValue(defaultValue)
    );
    wrap.appendChild(resetBtn);
  }

  const box = document.createElement('div');
  box.setAttribute('data-agyplus-role', 'stepper');
  box.className =
    'inline-flex items-center rounded-lg border border-border bg-secondary/20 p-0.5 h-8 select-none';

  const minusBtn = document.createElement('button');
  minusBtn.type = 'button';
  minusBtn.setAttribute('data-agyplus-role', 'stepper-minus');
  minusBtn.setAttribute('aria-label', t('减少', 'Decrease'));
  minusBtn.className =
    'inline-flex items-center justify-center h-full w-7 rounded-md text-secondary-foreground hover:text-foreground hover:bg-secondary disabled:opacity-35 disabled:pointer-events-none cursor-pointer border-none bg-transparent transition-colors font-mono text-sm outline-none';
  minusBtn.textContent = '−';

  const valSpan = document.createElement('span');
  valSpan.setAttribute('data-agyplus-role', 'stepper-value');
  valSpan.className =
    'px-2.5 text-xs font-mono font-medium text-foreground tabular-nums text-center select-none';
  valSpan.style.minWidth = unit ? '54px' : '38px';

  const plusBtn = document.createElement('button');
  plusBtn.type = 'button';
  plusBtn.setAttribute('data-agyplus-role', 'stepper-plus');
  plusBtn.setAttribute('aria-label', t('增加', 'Increase'));
  plusBtn.className =
    'inline-flex items-center justify-center h-full w-7 rounded-md text-secondary-foreground hover:text-foreground hover:bg-secondary disabled:opacity-35 disabled:pointer-events-none cursor-pointer border-none bg-transparent transition-colors font-mono text-sm outline-none';
  plusBtn.textContent = '+';

  function syncStepperUi() {
    valSpan.textContent = `${cur}${unit}`;
    minusBtn.disabled = cur <= min;
    plusBtn.disabled = cur >= max;
    if (resetBtn) {
      const isDiff = cur !== defaultValue;
      resetBtn.style.visibility = isDiff ? 'visible' : 'hidden';
      resetBtn.style.opacity = isDiff ? '1' : '0';
      resetBtn.style.pointerEvents = isDiff ? 'auto' : 'none';
    }
  }

  function applyValue(nextRaw) {
    const clamped = Math.max(min, Math.min(max, nextRaw));
    if (clamped === cur) return;
    cur = clamped;
    syncStepperUi();
    if (onChange) onChange(cur);
    syncAppearanceHeaderResetBtn();
  }

  minusBtn.addEventListener('click', (e) => {
    e.preventDefault();
    applyValue(cur - step);
  });

  plusBtn.addEventListener('click', (e) => {
    e.preventDefault();
    applyValue(cur + step);
  });

  syncStepperUi();
  box.appendChild(minusBtn);
  box.appendChild(valSpan);
  box.appendChild(plusBtn);
  wrap.appendChild(box);
  return wrap;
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
  outer.className = 'p-5 flex flex-col gap-3.5 w-full';

  const headerRow = document.createElement('div');
  headerRow.setAttribute('data-agyplus-role', 'page-header');
  headerRow.className = 'flex items-center justify-between gap-2 select-none';
  headerRow.style.paddingRight = '36px';
  headerRow.style.cursor = 'grab';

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

  function createCompactInput({ value, placeholder, type = 'text', widthPx = 220, onSave }) {
    const inp = document.createElement('input');
    inp.type = type;
    inp.value = value || '';
    inp.placeholder = placeholder || '';
    inp.spellcheck = false;
    inp.autocomplete = 'off';
    inp.className =
      'rounded-md border border-border bg-secondary/40 text-foreground outline-none focus:border-primary transition-colors font-mono';
    inp.style.width = `${widthPx}px`;
    inp.style.height = '28px';
    inp.style.padding = '0 8px';
    inp.style.fontSize = '12px';
    inp.addEventListener('input', () => {
      onSave(inp.value, false);
    });
    inp.addEventListener('change', () => {
      onSave(inp.value, true);
    });
    inp.addEventListener('blur', () => {
      onSave(inp.value, true);
    });
    return inp;
  }

  const inputSec = createSection(t('输入', 'Input'));
  inputSec.card.appendChild(
    createRow(
      t('输入框提示词优化按钮', 'Prompt Optimizer Button'),
      createSwitch(
        ctx.state.promptOptimizerEnabled !== false,
        (next) => ctx.updateSetting({ promptOptimizerEnabled: next })
      ),
      t(
        '在输入框底部工具栏显示 ✨ 智能提示词优化按钮（快捷键 Alt+O），支持原地替换与一键还原',
        'Show ✨ Prompt Optimizer button in the composer footer (shortcut Alt+O) with one-click undo'
      )
    )
  );

  if (ctx.state.promptOptimizerEnabled !== false) {
    inputSec.card.appendChild(
      createRow(
        t('提示词优化通道', 'Optimizer Channel'),
        createToggleGroup(
          [
            { value: 'native', label: t('内置免配', 'Built-in') },
            { value: 'custom', label: t('自定义 API', 'Custom API') }
          ],
          ctx.state.promptOptimizerProvider === 'custom' ? 'custom' : 'native',
          (next) => ctx.updateSetting({ promptOptimizerProvider: next })
        ),
        t(
          '内置免配：零配置直接复用当前登录账号轻量模型；自定义 API：兼容 OpenAI / DeepSeek / Gemini 等接口',
          'Built-in: zero-config using your signed-in lightweight model; Custom API: OpenAI-compatible endpoint'
        )
      )
    );

    if (ctx.state.promptOptimizerProvider === 'custom') {
      inputSec.card.appendChild(
        createRow(
          t('接口地址', 'API Base URL'),
          createCompactInput({
            value: ctx.state.promptOptimizerBaseUrl,
            placeholder: 'https://api.openai.com/v1',
            widthPx: 236,
            onSave: (val, sync) => ctx.persistState({ promptOptimizerBaseUrl: val.trim() }, sync)
          })
        )
      );
      inputSec.card.appendChild(
        createRow(
          'API Key',
          createCompactInput({
            value: ctx.state.promptOptimizerApiKey,
            placeholder: 'sk-...',
            type: 'password',
            widthPx: 236,
            onSave: (val, sync) => ctx.persistState({ promptOptimizerApiKey: val.trim() }, sync)
          })
        )
      );
      inputSec.card.appendChild(
        createRow(
          t('模型名称', 'Model ID'),
          createCompactInput({
            value: ctx.state.promptOptimizerModel,
            placeholder: 'gpt-4o-mini',
            widthPx: 180,
            onSave: (val, sync) =>
              ctx.persistState({ promptOptimizerModel: val.trim() || 'gpt-4o-mini' }, sync)
          })
        )
      );
    }
  }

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
        min: 12,
        max: 20,
        step: 2,
        unit: 'px',
        marks: [12, 14, 16, 18, 20],
        onInput: (next) => {
          ctx.persistState({ fontSize: next }, false);
          ctx.applyTypographyStyles();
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
        min: 11,
        max: 19,
        step: 2,
        unit: 'px',
        marks: [11, 13, 15, 17, 19],
        onInput: (next) => {
          ctx.persistState({ codeFontSize: next }, false);
          ctx.applyTypographyStyles();
        },
        onCommit: (next) => ctx.persistState({ codeFontSize: next }, true)
      })
    )
  );

  const colorOffSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="5.6" y1="5.6" x2="18.4" y2="18.4"/></svg>`;
  const colorSubtleSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z"/></svg>`;
  const colorVibrantSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f472b6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="#fbbc04"/><circle cx="17.5" cy="10.5" r=".5" fill="#fc413d"/><circle cx="8.5" cy="7.5" r=".5" fill="#00b95c"/><circle cx="6.5" cy="12.5" r=".5" fill="#3186ff"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-5-4.5-9.6-10-9.6z"/></svg>`;

  const layoutSec = createSection(t('布局与代码块', 'Layout & Code Blocks'));
  layoutSec.card.appendChild(
    createRow(
      t('彩色模式', 'Color Mode'),
      createToggleGroup(
        [
          { value: 'off', label: t('无彩色', 'Off'), iconSvg: colorOffSvg },
          { value: 'subtle', label: t('有点彩色', 'Subtle'), iconSvg: colorSubtleSvg },
          { value: 'vibrant', label: t('彩色面板', 'Vibrant'), iconSvg: colorVibrantSvg }
        ],
        ctx.state.colorMode || 'off',
        (next) => ctx.updateSetting({ colorMode: next }),
        APPEARANCE_DEFAULTS.colorMode
      )
    )
  );
  layoutSec.card.appendChild(
    createRow(
      t('项目展开会话数', 'Conversations per Project'),
      createStepperControl({
        value: ctx.state.sidebarProjectMaxConvos ?? APPEARANCE_DEFAULTS.sidebarProjectMaxConvos,
        defaultValue: APPEARANCE_DEFAULTS.sidebarProjectMaxConvos,
        min: 1,
        max: 10,
        step: 1,
        unit: '',
        onChange: (next) => {
          ctx.persistState({ sidebarProjectMaxConvos: next }, true);
          ctx.applySidebarConvoLimit();
        }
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
        createStepperControl({
          value: ctx.state.customChatWidthPx,
          defaultValue: APPEARANCE_DEFAULTS.customChatWidthPx,
          min: 680,
          max: 1600,
          step: 40,
          unit: 'px',
          onChange: (next) => {
            ctx.persistState({ customChatWidthPx: next }, true);
            ctx.applyTypographyStyles();
          }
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

function renderEfficiencyTab(container) {
  const { outer, sections } = createPageShell(t('效率', 'Efficiency'));

  const autoSec = createSection(t('自动化与提醒', 'Automation & Alerts'));

  const chimeControlWrap = document.createElement('div');
  chimeControlWrap.className = 'flex items-center gap-2';
  chimeControlWrap.appendChild(
    createActionButton(t('试听', 'Test'), () => {
      if (typeof ctx.playCompletionChime === 'function') {
        ctx.playCompletionChime();
      }
    })
  );
  chimeControlWrap.appendChild(
    createSwitch(
      ctx.state.taskCompleteNotify !== false,
      (next) => ctx.updateSetting({ taskCompleteNotify: next })
    )
  );

  autoSec.card.appendChild(
    createRow(
      t('长任务完成提示音与通知', 'Task Completion Chime & Alert'),
      chimeControlWrap,
      t(
        '当持续运行超过 6 秒的 Agent 任务执行完毕时播放柔和提示音，若窗口处于后台则同步发送系统桌面通知',
        'Play a soft harmonic chime when a task (>6s) finishes, plus a desktop notification when window is unfocused'
      )
    )
  );

  autoSec.card.appendChild(
    createRow(
      t('输入框待发指令队列', 'Composer Draft Queue'),
      createSwitch(
        ctx.state.draftQueueEnabled !== false,
        (next) => ctx.updateSetting({ draftQueueEnabled: next })
      ),
      t(
        'Agent 运行期间输入新草稿会出现「+ 暂存」按钮（快捷键 Alt+Q），支持多条排队并在当前回合结束后自动依次发送',
        'Queue follow-up prompts while Agent is busy (shortcut Alt+Q) and auto-send sequentially when idle'
      )
    )
  );

  autoSec.card.appendChild(
    createRow(
      t('安全权限自动放行', 'Safe Permission Auto-Approve'),
      createSwitch(
        Boolean(ctx.state.autoAcceptSafe),
        (next) => ctx.updateSetting({ autoAcceptSafe: next })
      ),
      t(
        '自动确认安全的命令与工具授权请求；内置高危红线护栏（rm -rf、reset --hard、push -f、DROP TABLE、UAC 提权等将始终拦截并高亮提醒）',
        'Auto-approve safe tool & command requests while strictly blocking high-risk destructive commands with a guardrail banner'
      )
    )
  );

  autoSec.card.appendChild(
    createRow(
      t('异常中断自动重试', 'Auto-Retry on Transient Error'),
      createSwitch(
        Boolean(ctx.state.autoRetryInterrupted),
        (next) => ctx.updateSetting({ autoRetryInterrupted: next })
      ),
      t(
        '当对话因临时网络波动或容量限流中断时，自动倒计时触发重试（单轮最多自动重试 3 次，认证过期除外）',
        'Automatically retry when an agent turn stops due to a transient error (up to 3 retries per turn)'
      )
    )
  );

  const toolsSec = createSection(t('会话与配额辅助', 'Conversation & Quota'));
  toolsSec.card.appendChild(
    createRow(
      t('实时模型配额监控胶囊', 'Live Model Quota Pill'),
      createSwitch(
        ctx.state.quotaMonitorEnabled !== false,
        (next) => ctx.updateSetting({ quotaMonitorEnabled: next })
      ),
      t(
        '在输入框模型选择器旁实时显示配额百分比，点击查看 Gemini 与 Claude/GPT 双池 5h/周度进度与重置倒计时',
        'Show remaining quota pill next to model selector; click for 5h & weekly pool bars and reset countdowns'
      )
    )
  );

  toolsSec.card.appendChild(
    createRow(
      t('对话右上角快捷工具条', 'Conversation Quick Toolbar'),
      createSwitch(
        ctx.state.convoQuickToolsEnabled !== false,
        (next) => ctx.updateSetting({ convoQuickToolsEnabled: next })
      ),
      t(
        '在会话视图右上角悬浮提供一键滚至顶部、滚至底部、复制全文 Markdown 与下载 .md 文件按钮',
        'Floating quick actions at top-right of conversation: scroll top/bottom, copy Markdown, and export .md'
      )
    )
  );

  toolsSec.card.appendChild(
    createRow(
      t('Context 圆环与 Token 遥测', 'Context Ring & Token Telemetry'),
      createSwitch(
        ctx.state.telemetryPillEnabled !== false,
        (next) => ctx.updateSetting({ telemetryPillEnabled: next })
      ),
      t(
        '在输入框底栏展示当前会话上下文 Token 占用与对话轮次，点击可查看缓存命中率、生成速率 (tok/s) 并一键插入 /compact 压缩上下文',
        'Show live context window usage and turn count in composer; click for cache hit rate, tok/s speed, and one-click /compact'
      )
    )
  );

  toolsSec.card.appendChild(
    createRow(
      t('输入框快捷指令模板库', 'Quick Prompt Snippets'),
      createSwitch(
        ctx.state.promptSnippetsEnabled !== false,
        (next) => ctx.updateSetting({ promptSnippetsEnabled: next })
      ),
      t(
        '在提示词优化按钮旁提供 ⚡ 快捷模板按钮（快捷键 Alt+S），内置 6 项高频工程模板并支持一键收藏自定义草稿',
        'Provide a ⚡ quick snippets button (shortcut Alt+S) next to prompt optimizer with built-in templates and custom draft saving'
      )
    )
  );

  sections.appendChild(autoSec.sec);
  sections.appendChild(toolsSec.sec);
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
    { id: 'efficiency', label: t('效率', 'Efficiency') },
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
  } else if (activeTab === 'efficiency') {
    renderEfficiencyTab(bodyCol);
  } else {
    renderLabsTab(bodyCol);
  }
};

const COMPACT_MODAL_W = 712;
const COMPACT_MODAL_H = 702;
const COMPACT_SIDEBAR_W = 200;

function syncFloatingDialogPosition(dialog) {
  if (!dialog) return;
  const vw = Math.max(380, window.innerWidth || 1024);
  const vh = Math.max(320, window.innerHeight || 768);
  const w = Math.min(COMPACT_MODAL_W, vw - 24);
  const h = Math.min(COMPACT_MODAL_H, vh - 24);
  dialog.style.width = `${w}px`;
  dialog.style.height = `${h}px`;

  const pos = window.__AGYPLUS_MODAL_POS__ || { dx: 0, dy: 0 };
  const baseLeft = Math.round((vw - w) / 2);
  const baseTop = Math.round((vh - h) / 2);
  const clampedLeft = Math.max(8, Math.min(vw - w - 8, baseLeft + (Number(pos.dx) || 0)));
  const clampedTop = Math.max(8, Math.min(vh - h - 8, baseTop + (Number(pos.dy) || 0)));
  pos.dx = clampedLeft - baseLeft;
  pos.dy = clampedTop - baseTop;
  window.__AGYPLUS_MODAL_POS__ = pos;

  dialog.style.left = `${clampedLeft}px`;
  dialog.style.top = `${clampedTop}px`;
}

ctx.openModal = function openModal() {
  let modal = document.querySelector(`[data-agyplus-ext="${MODAL_ATTR}"]`);
  if (modal) {
    ctx.refreshModalControls();
    syncFloatingDialogPosition(modal.querySelector('[role="dialog"]'));
    return;
  }

  // Non-dimming pass-through container so users can freely observe and scroll the main UI behind AGY+
  modal = document.createElement('div');
  modal.setAttribute('data-agyplus-ext', MODAL_ATTR);
  modal.setAttribute('translate', 'no');
  modal.className = 'fixed inset-0 pointer-events-none';
  modal.style.webkitAppRegion = 'no-drag';
  modal.style.zIndex = '5050';
  modal.style.background = 'transparent';

  const dialog = document.createElement('div');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-label', 'AGY+ Settings');
  dialog.className =
    'agy-dialog bg-background text-foreground overflow-hidden flex flex-col fixed outline-none rounded-2xl border border-border animate-modalScaleIn opacity-100 pointer-events-auto';
  dialog.style.boxShadow =
    '0 22px 54px -10px rgba(0, 0, 0, 0.58), 0 8px 20px -6px rgba(0, 0, 0, 0.34), 0 0 0 1px rgba(148, 163, 184, 0.14)';

  const dragBar = document.createElement('div');
  dragBar.setAttribute('data-agyplus-role', 'drag-bar');
  dragBar.style.cssText =
    'position:absolute;top:0;left:0;right:44px;height:14px;z-index:25;cursor:grab;display:flex;align-items:center;justify-content:center;';
  dragBar.innerHTML = '<span data-agyplus-role="drag-pill"></span>';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', t('关闭', 'Close'));
  closeBtn.className =
    'agy-button agy-button-icon-lg inline-flex items-center font-medium transition-colors select-none outline-none cursor-pointer justify-center disabled:opacity-50 bg-transparent text-muted-foreground hover:text-foreground hover:bg-secondary focus-visible:text-foreground focus-visible:bg-secondary h-7 w-7 shrink-0 flex items-center justify-center rounded-lg absolute z-30 no-focus-ring top-3.5 right-3.5';
  closeBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 -960 960 960" fill="currentColor"><path d="M480-437.85L277.08-234.92q-8.31,8.31-20.88,8.5t-21.27-8.5T226.23-256t8.69-21.08L437.85-480L234.92-682.92q-8.31-8.31-8.5-20.88t8.5-21.27T256-733.77t21.08,8.69L480-522.15L682.92-725.08q8.31,8.31 20.88-8.5t21.27,8.5T733.77-704t-8.69,21.08L522.15-480L725.08-277.08q8.31,8.31 8.5,20.88t-8.5,21.27T704-226.23t-21.08-8.69L480-437.85Z"></path></svg>`;
  closeBtn.addEventListener('click', () => ctx.closeModal());

  const splitWrap = document.createElement('div');
  splitWrap.className = 'flex-1 overflow-hidden min-h-0 flex w-full h-full relative';

  // Fixed-width navigation sidebar (never shifts with label length)
  const sidebar = document.createElement('div');
  sidebar.setAttribute('data-agyplus-role', 'modal-sidebar');
  sidebar.className = 'h-full shrink-0 flex flex-col bg-sidebar select-none overflow-hidden';
  sidebar.style.width = `${COMPACT_SIDEBAR_W}px`;
  sidebar.style.minWidth = `${COMPACT_SIDEBAR_W}px`;
  sidebar.style.maxWidth = `${COMPACT_SIDEBAR_W}px`;
  sidebar.style.flex = `0 0 ${COMPACT_SIDEBAR_W}px`;
  sidebar.style.cursor = 'grab';
  sidebar.innerHTML = `<div class="flex-1 flex flex-col gap-1.5 py-3 overflow-y-auto"><div class="px-4 py-1 flex items-center gap-2">${getAgyPlusLogoSvg(18)}<h1 class="m-0 text-sm font-semibold select-none" style="background:linear-gradient(90deg,#38bdf8 0%,#818cf8 50%,#f472b6 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;">AGY+</h1></div><div data-agyplus-role="nav-items" class="flex flex-col gap-0.5"></div></div>`;

  const sash = document.createElement('div');
  sash.className = 'bg-border flex-shrink-0 relative z-30 h-full';
  sash.style.width = '1px';
  sash.style.flex = '0 0 1px';

  const rightPane = document.createElement('div');
  rightPane.setAttribute('data-agyplus-role', 'modal-right-pane');
  rightPane.className = 'relative h-full min-h-0 min-w-0 flex-1 flex flex-col';
  rightPane.style.minWidth = '0';
  rightPane.style.flex = '1 1 0%';

  const scrollWrap = document.createElement('div');
  scrollWrap.setAttribute('data-agyplus-role', 'body');
  scrollWrap.className = 'w-full bg-transparent h-full overflow-y-auto';

  rightPane.appendChild(scrollWrap);
  splitWrap.appendChild(sidebar);
  splitWrap.appendChild(sash);
  splitWrap.appendChild(rightPane);

  dialog.appendChild(dragBar);
  dialog.appendChild(closeBtn);
  dialog.appendChild(splitWrap);
  modal.appendChild(dialog);

  // Dragging support via top drag bar, sidebar background/header, or right page title header
  let dragSession = null;
  const canStartDrag = (target) => {
    if (!target || typeof target.closest !== 'function') return false;
    if (
      target.closest(
        'button, input, a, select, textarea, [role="button"], [role="switch"], [role="group"]'
      )
    ) {
      return false;
    }
    return Boolean(
      target.closest(
        '[data-agyplus-role="drag-bar"], [data-agyplus-role="modal-sidebar"], [data-agyplus-role="page-header"]'
      )
    );
  };

  dialog.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !canStartDrag(e.target)) return;
    e.preventDefault();
    const pos = window.__AGYPLUS_MODAL_POS__ || { dx: 0, dy: 0 };
    dragSession = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origDx: Number(pos.dx) || 0,
      origDy: Number(pos.dy) || 0
    };
    dialog.setAttribute('data-dragging', 'true');
    try {
      dialog.setPointerCapture(e.pointerId);
    } catch {}
  });

  dialog.addEventListener('pointermove', (e) => {
    if (!dragSession || e.pointerId !== dragSession.pointerId) return;
    window.__AGYPLUS_MODAL_POS__ = {
      dx: dragSession.origDx + (e.clientX - dragSession.startX),
      dy: dragSession.origDy + (e.clientY - dragSession.startY)
    };
    syncFloatingDialogPosition(dialog);
  });

  const endDrag = (e) => {
    if (!dragSession || (e && e.pointerId !== undefined && e.pointerId !== dragSession.pointerId)) {
      return;
    }
    const pid = dragSession.pointerId;
    dragSession = null;
    dialog.removeAttribute('data-dragging');
    try {
      dialog.releasePointerCapture(pid);
    } catch {}
  };
  dialog.addEventListener('pointerup', endDrag);
  dialog.addEventListener('pointercancel', endDrag);

  dialog.addEventListener('dblclick', (e) => {
    if (!canStartDrag(e.target)) return;
    window.__AGYPLUS_MODAL_POS__ = { dx: 0, dy: 0 };
    syncFloatingDialogPosition(dialog);
  });

  // Isolate AGY+ modal from root rem scaling so dragging UI font size never shifts the slider under the cursor
  const animStyle = document.createElement('style');
  animStyle.textContent = `
    @keyframes modalScaleIn {
      from { opacity: 0; transform: scale(0.96); }
      to { opacity: 1; transform: scale(1); }
    }
    .animate-modalScaleIn { animation: modalScaleIn 180ms cubic-bezier(0.16, 1, 0.3, 1) forwards; }
    [data-agyplus-ext="settings-modal"] { font-size: 14px !important; }
    [data-agyplus-ext="settings-modal"] [role="dialog"][data-dragging="true"],
    [data-agyplus-ext="settings-modal"] [role="dialog"][data-dragging="true"] * {
      cursor: grabbing !important;
      user-select: none !important;
    }
    [data-agyplus-ext="settings-modal"] [data-agyplus-role="drag-pill"] {
      width: 32px;
      height: 3.5px;
      border-radius: 9999px;
      background: currentColor;
      opacity: 0.2;
      transition: opacity 140ms ease, width 140ms ease;
    }
    [data-agyplus-ext="settings-modal"] [data-agyplus-role="drag-bar"]:hover [data-agyplus-role="drag-pill"] {
      opacity: 0.48;
      width: 40px;
    }
    [data-agyplus-ext="settings-modal"] [data-agyplus-role="modal-sidebar"] {
      width: ${COMPACT_SIDEBAR_W}px !important;
      min-width: ${COMPACT_SIDEBAR_W}px !important;
      max-width: ${COMPACT_SIDEBAR_W}px !important;
      flex: 0 0 ${COMPACT_SIDEBAR_W}px !important;
      overflow: hidden !important;
    }
    [data-agyplus-ext="settings-modal"] [data-agyplus-role="modal-right-pane"] {
      flex: 1 1 0% !important;
      min-width: 0 !important;
    }
    [data-agyplus-ext="settings-modal"] .rounded-2xl { border-radius: 16px !important; }
    [data-agyplus-ext="settings-modal"] .rounded-xl { border-radius: 12px !important; }
    [data-agyplus-ext="settings-modal"] .rounded-lg { border-radius: 8px !important; }
    [data-agyplus-ext="settings-modal"] .rounded-md { border-radius: 6px !important; }
    [data-agyplus-ext="settings-modal"] .p-5 { padding: 20px !important; }
    [data-agyplus-ext="settings-modal"] .py-3 { padding-top: 12px !important; padding-bottom: 12px !important; }
    [data-agyplus-ext="settings-modal"] .px-4 { padding-left: 16px !important; padding-right: 16px !important; }
    [data-agyplus-ext="settings-modal"] .px-3 { padding-left: 12px !important; padding-right: 12px !important; }
    [data-agyplus-ext="settings-modal"] .px-2 { padding-left: 8px !important; padding-right: 8px !important; }
    [data-agyplus-ext="settings-modal"] .py-2\\.5 { padding-top: 9px !important; padding-bottom: 9px !important; }
    [data-agyplus-ext="settings-modal"] .py-1 { padding-top: 4px !important; padding-bottom: 4px !important; }
    [data-agyplus-ext="settings-modal"] .p-0\\.5 { padding: 2px !important; }
    [data-agyplus-ext="settings-modal"] .mx-2 { margin-left: 8px !important; margin-right: 8px !important; }
    [data-agyplus-ext="settings-modal"] .gap-4 { gap: 16px !important; }
    [data-agyplus-ext="settings-modal"] .gap-3\\.5 { gap: 14px !important; }
    [data-agyplus-ext="settings-modal"] .gap-2\\.5 { gap: 10px !important; }
    [data-agyplus-ext="settings-modal"] .gap-2 { gap: 8px !important; }
    [data-agyplus-ext="settings-modal"] .gap-1\\.5 { gap: 6px !important; }
    [data-agyplus-ext="settings-modal"] .gap-1 { gap: 4px !important; }
    [data-agyplus-ext="settings-modal"] .gap-0\\.5 { gap: 2px !important; }
    [data-agyplus-ext="settings-modal"] .space-y-6 > :not([hidden]) ~ :not([hidden]) { margin-top: 18px !important; }
    [data-agyplus-ext="settings-modal"] .space-y-2 > :not([hidden]) ~ :not([hidden]) { margin-top: 7px !important; }
    [data-agyplus-ext="settings-modal"] .h-8 { height: 32px !important; }
    [data-agyplus-ext="settings-modal"] .h-7 { height: 28px !important; }
    [data-agyplus-ext="settings-modal"] .w-7 { width: 28px !important; }
    [data-agyplus-ext="settings-modal"] .h-6 { height: 24px !important; }
    [data-agyplus-ext="settings-modal"] .w-11 { width: 44px !important; }
    [data-agyplus-ext="settings-modal"] .h-5 { height: 20px !important; }
    [data-agyplus-ext="settings-modal"] .h-4 { height: 16px !important; }
    [data-agyplus-ext="settings-modal"] .w-4 { width: 16px !important; }
    [data-agyplus-ext="settings-modal"] .top-3\\.5 { top: 14px !important; }
    [data-agyplus-ext="settings-modal"] .right-3\\.5 { right: 14px !important; }
    [data-agyplus-ext="settings-modal"] .text-xl { font-size: 18px !important; line-height: 26px !important; }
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

  document.body.appendChild(modal);
  syncFloatingDialogPosition(dialog);

  if (window.__AGYPLUS_MODAL_RESIZE__) {
    window.removeEventListener('resize', window.__AGYPLUS_MODAL_RESIZE__);
  }
  window.__AGYPLUS_MODAL_RESIZE__ = () => syncFloatingDialogPosition(dialog);
  window.addEventListener('resize', window.__AGYPLUS_MODAL_RESIZE__);

  ctx.refreshModalControls();
};

ctx.closeModal = function closeModal() {
  if (typeof ctx.closeAccountPopover === 'function') {
    ctx.closeAccountPopover();
  }
  if (window.__AGYPLUS_MODAL_RESIZE__) {
    window.removeEventListener('resize', window.__AGYPLUS_MODAL_RESIZE__);
    delete window.__AGYPLUS_MODAL_RESIZE__;
  }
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

const existingDialog = document.querySelector(`[data-agyplus-ext="${MODAL_ATTR}"] [role="dialog"]`);
if (existingDialog) {
  syncFloatingDialogPosition(existingDialog);
}
