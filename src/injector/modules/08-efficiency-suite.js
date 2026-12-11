const DRAFT_QUEUE_BAR_ATTR = 'draft-queue-bar';
const DRAFT_QUEUE_BTN_ATTR = 'draft-queue-add-btn';
const CONVO_TOOLS_ATTR = 'convo-quick-tools';
const CONVO_TOAST_ATTR = 'convo-tools-toast';
const CONVO_OUTLINE_POPOVER_ATTR = 'convo-outline-popover';
const CONVO_MORE_MENU_ATTR = 'convo-tools-more-menu';
const TURN_BOOKMARK_BTN_ATTR = 'turn-bookmark-btn';
const EFF_COMPOSER_RIGHT_SLOT_ATTR = 'composer-right-slot';
const MAX_MESSAGE_BOOKMARKS = 200;
const IS_MAC_PLATFORM = /mac|iphone|ipad|ipod/i.test(
  (typeof navigator !== 'undefined' && (navigator.platform || navigator.userAgent)) || ''
);

const EFF_TONE = {
  accent: 'var(--agyplus-accent, color-mix(in srgb, #2563eb 78%, var(--foreground, #18181b)))',
  accentBg: 'color-mix(in srgb, var(--agyplus-accent, #2563eb) 13%, transparent)',
  accentBorder: 'color-mix(in srgb, var(--agyplus-accent, #2563eb) 34%, var(--border, transparent))',
  success: 'var(--agyplus-success, color-mix(in srgb, #16a34a 78%, var(--foreground, #18181b)))',
  successBg: 'color-mix(in srgb, var(--agyplus-success, #16a34a) 13%, transparent)',
  successBorder: 'color-mix(in srgb, var(--agyplus-success, #16a34a) 34%, var(--border, transparent))',
  warning: 'var(--agyplus-warning, color-mix(in srgb, #d97706 82%, var(--foreground, #18181b)))',
  warningBg: 'color-mix(in srgb, var(--agyplus-warning, #d97706) 13%, transparent)',
  warningBorder: 'color-mix(in srgb, var(--agyplus-warning, #d97706) 36%, var(--border, transparent))',
  danger: 'var(--agyplus-danger, color-mix(in srgb, #dc2626 80%, var(--foreground, #18181b)))',
  dangerBg: 'color-mix(in srgb, var(--agyplus-danger, #dc2626) 13%, transparent)',
  dangerBorder: 'color-mix(in srgb, var(--agyplus-danger, #dc2626) 36%, var(--border, transparent))',
  shadowPop: 'var(--agyplus-shadow-pop, 0 14px 36px -8px rgba(0,0,0,0.38))'
};

const EFF_ICONS = {
  close: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  chevronUp: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>`,
  chevronDown: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`,
  check: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
  copy: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`,
  download: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>`,
  terminal: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>`,
  more: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/><circle cx="5" cy="12" r="1.2"/></svg>`,
  trash: `<svg width="11.5" height="11.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>`,
  outline: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/></svg>`,
  bookmark: `<svg width="12.5" height="12.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`,
  bookmarkFilled: `<svg width="12.5" height="12.5" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`,
  top: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/><path d="M6 6h12"/></svg>`
};

function effColorMode() {
  return (ctx.state && !ctx.state.nativePreviewMode && ctx.state.colorMode) || 'off';
}

function isEffColorful() {
  return effColorMode() !== 'off';
}

function applyEffTooltip(el, text) {
  if (!el) return;
  const next = String(text || '');
  if (el.getAttribute && el.getAttribute('data-agyplus-tip-text') === next) return;
  if (el.setAttribute) {
    el.setAttribute('data-agyplus-tip-text', next);
    if (next) el.setAttribute('aria-label', next);
  }
  if (ctx.panelUi && typeof ctx.panelUi.attachTooltip === 'function') {
    ctx.panelUi.attachTooltip(el, next);
    if (el.hasAttribute && el.hasAttribute('title')) el.removeAttribute('title');
  } else if (el.title !== next) {
    el.title = next;
  }
}

const draftQueuesByConvo = new Map();
const pendingStopConfirmMap = new Map();
let autoSendPaused = false;
let autoSendPendingTimer = null;
let sidebarMonitorDocClickHandler = null;
let convoToolsMoreDocClickHandler = null;
let convoToolsMoreEscHandler = null;

let busyRunStartedAt = 0;
let wasAgentRunning = false;
let idleConfirmTimer = null;

function effT(zh, en) {
  return ctx.state.language === 'en-US' ? en : zh;
}

function getCurrentConvoKey() {
  const m = location.pathname.match(/\/c\/([a-f0-9-]{16,})/i);
  return m ? m[1] : '__home__';
}

function getQueueForCurrentConvo() {
  const key = getCurrentConvoKey();
  if (!draftQueuesByConvo.has(key)) {
    draftQueuesByConvo.set(key, []);
  }
  return draftQueuesByConvo.get(key);
}

// Multi-preset WebAudio completion sound (harmonic / crystal / terminal)
ctx.playCompletionChime = function playCompletionChime(presetOverride) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ac = new AudioCtx();
    const preset =
      presetOverride || (ctx.state && ctx.state.chimeSoundPreset) || 'harmonic';
    let notes;
    if (preset === 'crystal') {
      notes = [
        { freq: 880.0, start: 0, dur: 0.32, type: 'sine', peak: 0.09 },
        { freq: 1318.51, start: 0.08, dur: 0.45, type: 'sine', peak: 0.08 }
      ];
    } else if (preset === 'terminal') {
      notes = [
        { freq: 740.0, start: 0, dur: 0.11, type: 'triangle', peak: 0.08 },
        { freq: 1108.73, start: 0.09, dur: 0.16, type: 'triangle', peak: 0.085 }
      ];
    } else {
      notes = [
        { freq: 523.25, start: 0, dur: 0.24, type: 'sine', peak: 0.085 },
        { freq: 659.25, start: 0.09, dur: 0.28, type: 'sine', peak: 0.085 },
        { freq: 783.99, start: 0.18, dur: 0.42, type: 'sine', peak: 0.085 }
      ];
    }
    const now = ac.currentTime;
    for (const n of notes) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = n.type || 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(n.peak || 0.085, now + n.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
    setTimeout(() => {
      try {
        ac.close();
      } catch {}
    }, 900);
  } catch {}
};

function notifyTaskCompleted() {
  if (ctx.state.taskCompleteNotify === false) return;
  ctx.playCompletionChime();

  if ((document.hidden || !document.hasFocus()) && 'Notification' in window) {
    const sendSysNotif = () => {
      try {
        const title = document.title
          ? document.title.replace(/\s*-\s*Antigravity.*$/i, '').trim()
          : 'Antigravity';
        new Notification(effT('Agent 任务已完成', 'Agent Task Completed'), {
          body: title || effT('当前对话回合已执行完毕', 'The current turn has finished running'),
          silent: true
        });
      } catch {}
    };
    if (Notification.permission === 'granted') {
      sendSysNotif();
    } else if (Notification.permission === 'default') {
      Notification.requestPermission().then((p) => {
        if (p === 'granted') sendSysNotif();
      });
    }
  }
}

function readPlainComposerText(ed) {
  if (!ed) return '';
  return String(ed.innerText || '').trim();
}

function clearLexicalComposer(ed) {
  const lex = ed?.__lexicalEditor;
  const ParaKlass = lex?._nodes?.get('paragraph')?.klass;
  if (lex && typeof lex.update === 'function' && ParaKlass) {
    lex.update(() => {
      const activeMap = lex._pendingEditorState?._nodeMap || lex._editorState?._nodeMap;
      const root = activeMap ? activeMap.get('root') : null;
      if (!root || typeof root.clear !== 'function') return;
      const w = typeof root.getWritable === 'function' ? root.getWritable() : root;
      w.clear();
      const p = new ParaKlass();
      w.append(p);
      if (typeof p.selectEnd === 'function') p.selectEnd();
    });
    ed.focus();
    return;
  }
  ed.focus();
  document.execCommand('selectAll', false, null);
  document.execCommand('delete', false, null);
}

function restoreQueueItemIntoComposer(ed, item) {
  if (!ed || !item) return false;
  const lex = ed.__lexicalEditor;
  if (lex && item.editorState && typeof lex.setEditorState === 'function') {
    try {
      lex.setEditorState(item.editorState);
      ed.focus();
      return true;
    } catch {}
  }
  const ParaKlass = lex?._nodes?.get('paragraph')?.klass;
  const TextKlass = lex?._nodes?.get('text')?.klass;
  if (lex && typeof lex.update === 'function' && ParaKlass && TextKlass && item.text) {
    lex.update(() => {
      const activeMap = lex._pendingEditorState?._nodeMap || lex._editorState?._nodeMap;
      const root = activeMap ? activeMap.get('root') : null;
      if (!root || typeof root.clear !== 'function') return;
      const w = typeof root.getWritable === 'function' ? root.getWritable() : root;
      w.clear();
      for (const line of String(item.text).split('\n')) {
        const p = new ParaKlass();
        if (line) p.append(new TextKlass(line));
        w.append(p);
      }
    });
    ed.focus();
    return true;
  }
  return false;
}

function isCollapsedFloatingCard(cardEl) {
  if (!cardEl) return false;
  if (typeof ctx.isCollapsedFloatingComposerCard === 'function') {
    return Boolean(ctx.isCollapsedFloatingComposerCard(cardEl));
  }
  return Boolean(
    typeof cardEl.closest === 'function' &&
      cardEl.closest('[data-testid="aux-pane-floating-composer"][data-mode="collapsed"]')
  );
}

function resolveActiveComposerCard(preferredCard) {
  if (typeof ctx.getActiveComposerCard === 'function') {
    return ctx.getActiveComposerCard(preferredCard);
  }
  if (
    preferredCard &&
    !isCollapsedFloatingCard(preferredCard) &&
    typeof preferredCard.querySelector === 'function' &&
    preferredCard.querySelector('[data-lexical-editor="true"]')
  ) {
    return preferredCard;
  }
  if (typeof document.querySelectorAll === 'function') {
    const cards = document.querySelectorAll('.surface-composer-card');
    for (const c of cards) {
      if (
        c &&
        !isCollapsedFloatingCard(c) &&
        typeof c.querySelector === 'function' &&
        c.querySelector('[data-lexical-editor="true"]')
      ) {
        return c;
      }
    }
  }
  return typeof document.querySelector === 'function'
    ? document.querySelector('.surface-composer-card')
    : null;
}

ctx.enqueueCurrentComposerDraft = function enqueueCurrentComposerDraft(cardEl) {
  if (ctx.state.draftQueueEnabled === false) return false;
  const card = resolveActiveComposerCard(cardEl);
  if (!card || isCollapsedFloatingCard(card)) return false;
  const ed = card.querySelector('[data-lexical-editor="true"]');
  if (!ed) return false;

  const text = readPlainComposerText(ed);
  if (!text) return false;

  const lex = ed.__lexicalEditor;
  const editorState = lex && typeof lex.getEditorState === 'function' ? lex.getEditorState() : null;
  const queue = getQueueForCurrentConvo();
  queue.push({
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    text,
    editorState,
    createdAt: Date.now()
  });

  clearLexicalComposer(ed);
  ctx.syncDraftQueueUi();
  return true;
};

function renderQueueStripOnCard(cardEl) {
  const queue = getQueueForCurrentConvo();
  let bar = cardEl.querySelector(`[data-agyplus-ext="${DRAFT_QUEUE_BAR_ATTR}"]`);

  if (
    ctx.state.draftQueueEnabled === false ||
    queue.length === 0 ||
    isCollapsedFloatingCard(cardEl) ||
    !cardEl.querySelector('[data-lexical-editor="true"]')
  ) {
    if (bar) bar.remove();
    return;
  }

  const colorful = isEffColorful();
  const sig = JSON.stringify({
    paused: autoSendPaused,
    lang: ctx.state.language,
    cm: effColorMode(),
    items: queue.map((q) => ({ id: q.id, t: q.text.slice(0, 60) }))
  });

  if (bar && bar.getAttribute('data-agyplus-sig') === sig) return;

  if (!bar) {
    bar = document.createElement('div');
    bar.setAttribute('data-agyplus-ext', DRAFT_QUEUE_BAR_ATTR);
    bar.setAttribute('translate', 'no');
    cardEl.insertBefore(bar, cardEl.firstElementChild);
  }
  bar.style.cssText = [
    'margin:4px 6px 2px',
    'padding:6px 8px',
    'border-radius:10px',
    `border:1px solid ${colorful ? EFF_TONE.accentBorder : 'var(--border, rgba(148,163,184,0.22))'}`,
    `background:${colorful ? EFF_TONE.accentBg : 'var(--secondary, rgba(148,163,184,0.08))'}`,
    'display:flex',
    'flex-direction:column',
    'gap:5px',
    'font-size:12px',
    'max-height:132px',
    'overflow-y:auto'
  ].join(';');
  bar.setAttribute('data-agyplus-sig', sig);
  bar.textContent = '';

  const header = document.createElement('div');
  header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0;';

  const leftTitle = document.createElement('span');
  leftTitle.style.cssText = `font-size:11px;font-weight:600;color:${
    colorful ? EFF_TONE.accent : 'var(--foreground, #f4f4f5)'
  };display:inline-flex;align-items:center;gap:5px;`;
  leftTitle.textContent = `${effT('待发指令队列', 'Queued Prompts')} (${queue.length})`;

  const rightControls = document.createElement('div');
  rightControls.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-shrink:0;';

  const pauseBtn = document.createElement('button');
  pauseBtn.type = 'button';
  pauseBtn.setAttribute('data-agyplus-role', 'draft-queue-pause-btn');
  pauseBtn.className = 'rounded px-1.5 py-0.5 text-xs cursor-pointer outline-none transition-colors';
  if (colorful) {
    pauseBtn.style.cssText = `font-size:10.5px;height:20px;padding:0 7px;border-radius:5px;background:${
      autoSendPaused ? EFF_TONE.warningBg : EFF_TONE.successBg
    };color:${autoSendPaused ? EFF_TONE.warning : EFF_TONE.success};border:1px solid ${
      autoSendPaused ? EFF_TONE.warningBorder : EFF_TONE.successBorder
    };font-weight:500;`;
  } else {
    pauseBtn.style.cssText = `font-size:10.5px;height:20px;padding:0 7px;border-radius:5px;background:${
      autoSendPaused ? 'transparent' : 'var(--background, rgba(148,163,184,0.14))'
    };color:${
      autoSendPaused ? 'var(--muted-foreground, #a1a1aa)' : 'var(--foreground, #f4f4f5)'
    };border:1px solid var(--border, rgba(148,163,184,0.28));font-weight:500;`;
  }
  pauseBtn.textContent = autoSendPaused ? effT('已暂停', 'Paused') : effT('自动连发', 'Auto-Send');
  pauseBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    autoSendPaused = !autoSendPaused;
    ctx.syncDraftQueueUi();
  });

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.setAttribute('data-agyplus-role', 'draft-queue-clear-btn');
  clearBtn.className =
    'inline-flex items-center gap-1 rounded px-1.5 text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer border-none bg-transparent outline-none transition-colors';
  clearBtn.style.cssText = 'font-size:10.5px;height:20px;padding:0 5px;border-radius:5px;';
  clearBtn.innerHTML = `${EFF_ICONS.trash}<span>${effT('清空', 'Clear')}</span>`;
  applyEffTooltip(clearBtn, effT('清空待发队列', 'Clear queued prompts'));
  clearBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    queue.length = 0;
    ctx.syncDraftQueueUi();
  });

  rightControls.appendChild(pauseBtn);
  rightControls.appendChild(clearBtn);
  header.appendChild(leftTitle);
  header.appendChild(rightControls);
  bar.appendChild(header);

  const ed = cardEl.querySelector('[data-lexical-editor="true"]');

  queue.forEach((item, idx) => {
    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:6px;padding:3px 6px;border-radius:6px;background:var(--background, rgba(0,0,0,0.22));border:1px solid var(--border, rgba(148,163,184,0.16));flex-shrink:0;';

    const txtSpan = document.createElement('span');
    txtSpan.className = 'truncate flex-1 text-foreground';
    txtSpan.style.cssText = 'font-size:11.5px;min-width:0;';
    const cleanItemText = item.text.replace(/\s+/g, ' ');
    txtSpan.textContent = `${idx + 1}. ${cleanItemText}`;
    txtSpan.title = cleanItemText;

    const actions = document.createElement('div');
    actions.style.cssText = 'display:inline-flex;align-items:center;gap:3px;flex-shrink:0;';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.setAttribute('data-agyplus-role', 'draft-queue-edit-btn');
    applyEffTooltip(
      editBtn,
      effT('取回编辑（输入框非空时自动与当前草稿互换）', 'Edit draft (swaps with current input if non-empty)')
    );
    editBtn.className =
      'rounded px-1.5 py-0.5 text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer border-none bg-transparent outline-none transition-colors';
    editBtn.style.fontSize = '10.5px';
    editBtn.textContent = effT('取回', 'Edit');
    editBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const currentText = readPlainComposerText(ed);
      if (currentText.length > 0) {
        const lex = ed?.__lexicalEditor;
        const currentState =
          lex && typeof lex.getEditorState === 'function' ? lex.getEditorState() : null;
        queue.splice(idx, 1, {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          text: currentText,
          editorState: currentState,
          createdAt: Date.now()
        });
      } else {
        queue.splice(idx, 1);
      }
      restoreQueueItemIntoComposer(ed, item);
      ctx.syncDraftQueueUi();
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.setAttribute('data-agyplus-role', 'draft-queue-remove-btn');
    applyEffTooltip(delBtn, effT('移除此条', 'Remove'));
    delBtn.className =
      'inline-flex items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer border-none bg-transparent outline-none transition-colors';
    delBtn.style.cssText = 'width:20px;height:20px;padding:0;';
    delBtn.innerHTML = EFF_ICONS.close;
    delBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      queue.splice(idx, 1);
      ctx.syncDraftQueueUi();
    });

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);
    row.appendChild(txtSpan);
    row.appendChild(actions);
    bar.appendChild(row);
  });
}

function syncQueueButtonOnCard(cardEl) {
  if (isCollapsedFloatingCard(cardEl)) {
    const staleBtn = cardEl.querySelector(`[data-agyplus-ext="${DRAFT_QUEUE_BTN_ATTR}"]`);
    if (staleBtn) staleBtn.remove();
    return;
  }
  const footer = cardEl.querySelector('.agy-composer-footer');
  const ed = cardEl.querySelector('[data-lexical-editor="true"]');
  if (!footer || !ed) return;
  const rightGroup = footer.lastElementChild;
  if (!rightGroup) return;

  let qBtn = rightGroup.querySelector(`[data-agyplus-ext="${DRAFT_QUEUE_BTN_ATTR}"]`);
  if (ctx.state.draftQueueEnabled === false) {
    if (qBtn) qBtn.remove();
    return;
  }

  if (!qBtn) {
    qBtn = document.createElement('button');
    qBtn.type = 'button';
    qBtn.setAttribute('data-agyplus-ext', DRAFT_QUEUE_BTN_ATTR);
    qBtn.setAttribute('translate', 'no');
    qBtn.className =
      'inline-flex items-center gap-1 rounded-full px-2 h-7 text-xs text-secondary-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer border-none bg-transparent outline-none select-none shrink-0';

    qBtn.addEventListener('mousedown', (e) => e.preventDefault());
    qBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      ctx.enqueueCurrentComposerDraft(cardEl);
    });

    const rightSlot = rightGroup.querySelector(`[data-agyplus-ext="${EFF_COMPOSER_RIGHT_SLOT_ATTR}"]`);
    const optBar = rightGroup.querySelector('[data-agyplus-ext="prompt-optimizer-bar"]');
    if (rightSlot && rightSlot.parentElement === rightGroup) {
      rightGroup.insertBefore(qBtn, rightSlot);
    } else if (optBar && optBar.parentElement === rightGroup) {
      rightGroup.insertBefore(qBtn, optBar);
    } else if (rightGroup.lastElementChild) {
      rightGroup.insertBefore(qBtn, rightGroup.lastElementChild);
    } else {
      rightGroup.appendChild(qBtn);
    }
  }

  const isConvoBusy = Boolean(cardEl.querySelector('[data-testid="input-cancel-button"]'));
  const hasDraft = readPlainComposerText(ed).length > 0;
  const queueLen = getQueueForCurrentConvo().length;
  const shouldShow = hasDraft && (isConvoBusy || queueLen > 0);
  const nextDisp = shouldShow ? 'inline-flex' : 'none';
  if (qBtn.style.display !== nextDisp) qBtn.style.display = nextDisp;

  const nextLabel = effT('+ 暂存', '+ Queue');
  if (qBtn.textContent !== nextLabel) qBtn.textContent = nextLabel;

  const nextTitle = effT(
    `加入待发队列 (${IS_MAC_PLATFORM ? '⌥Q' : 'Alt+Q'})`,
    `Add to queue (${IS_MAC_PLATFORM ? '⌥Q' : 'Alt+Q'})`
  );
  applyEffTooltip(qBtn, nextTitle);
}

function tryFlushNextQueuedDraft() {
  if (ctx.state.draftQueueEnabled === false || autoSendPaused) return;
  const queue = getQueueForCurrentConvo();
  if (queue.length === 0) return;

  const card = resolveActiveComposerCard();
  if (!card || isCollapsedFloatingCard(card)) return;
  if (card.querySelector('[data-testid="input-cancel-button"]')) return;

  const ed = card.querySelector('[data-lexical-editor="true"]');
  if (!ed) return;
  // Never overwrite if the user is actively typing something new in the composer
  if (readPlainComposerText(ed).length > 0) return;

  if (autoSendPendingTimer) return;
  autoSendPendingTimer = setTimeout(() => {
    autoSendPendingTimer = null;
    if (autoSendPaused || ctx.state.draftQueueEnabled === false) return;
    const latestQueue = getQueueForCurrentConvo();
    if (latestQueue.length === 0) return;
    const liveCard = resolveActiveComposerCard();
    const liveEd = liveCard?.querySelector('[data-lexical-editor="true"]');
    if (
      !liveCard ||
      isCollapsedFloatingCard(liveCard) ||
      !liveEd ||
      liveCard.querySelector('[data-testid="input-cancel-button"]')
    ) {
      return;
    }
    if (readPlainComposerText(liveEd).length > 0) return;

    const nextItem = latestQueue.shift();
    if (restoreQueueItemIntoComposer(liveEd, nextItem)) {
      ctx.syncDraftQueueUi();
      setTimeout(() => {
        const sendBtn = liveCard.querySelector('.agy-send-button:not(:disabled)');
        if (sendBtn) {
          sendBtn.click();
        } else {
          liveEd.dispatchEvent(
            new KeyboardEvent('keydown', {
              key: 'Enter',
              code: 'Enter',
              bubbles: true,
              cancelable: true
            })
          );
        }
      }, 140);
    }
  }, 1100);
}

ctx.syncDraftQueueUi = function syncDraftQueueUi() {
  if (ctx.state.nativePreviewMode) {
    document
      .querySelectorAll(
        `[data-agyplus-ext="${DRAFT_QUEUE_BAR_ATTR}"], [data-agyplus-ext="${DRAFT_QUEUE_BTN_ATTR}"]`
      )
      .forEach((el) => el.remove());
    return;
  }
  const cards = document.querySelectorAll('.surface-composer-card');
  for (const card of cards) {
    renderQueueStripOnCard(card);
    syncQueueButtonOnCard(card);
  }
};

// === Conversation Quick Toolbar: Outline / Jump Top / Copy MD / Export & More Menu ===
function showConvoToolToast(anchorParent, msg, isError = false) {
  document.querySelectorAll(`[data-agyplus-ext="${CONVO_TOAST_ATTR}"]`).forEach((n) => n.remove());
  if (!anchorParent) return;
  const toast = document.createElement('div');
  toast.setAttribute('data-agyplus-ext', CONVO_TOAST_ATTR);
  toast.setAttribute('data-browser-occluder', 'true');
  toast.setAttribute('role', isError ? 'alert' : 'status');
  toast.setAttribute('translate', 'no');
  toast.style.cssText = [
    'position:absolute',
    'top:46px',
    'right:16px',
    'z-index:45',
    'max-width:min(340px, calc(100% - 32px))',
    'padding:6px 10px',
    'border-radius:8px',
    'font-size:12px',
    'line-height:1.4',
    `box-shadow:${EFF_TONE.shadowPop}`,
    'pointer-events:none',
    isError
      ? `background:color-mix(in srgb, var(--agyplus-danger, #dc2626) 13%, var(--background, #18181b));color:${EFF_TONE.danger};border:1px solid ${EFF_TONE.dangerBorder}`
      : 'background:var(--background, #18181b);color:var(--foreground, #fafafa);border:1px solid var(--border, rgba(148,163,184,0.28))'
  ].join(';');
  toast.textContent = msg;
  anchorParent.appendChild(toast);
  setTimeout(() => {
    if (toast.isConnected) toast.remove();
  }, isError ? 3400 : 2400);
}

async function exportCurrentConversationMarkdown() {
  const convoId = getCurrentConvoKey();
  const svc = ctx._quotaAgentSvc;
  if (convoId !== '__home__' && svc && typeof svc.convertTrajectoryToMarkdown === 'function') {
    try {
      const resp = await svc.convertTrajectoryToMarkdown({ conversationId: convoId });
      if (resp && resp.markdown) return resp.markdown;
    } catch {}
  }

  // Fallback DOM extraction
  const view = document.querySelector('[data-testid="conversation-view"]');
  if (!view) return '';
  const blocks = [
    ...view.querySelectorAll('[data-testid="user-input-step"], [data-testid="planner-response-text"]')
  ];
  return blocks
    .map((el) => {
      const isUser = el.getAttribute('data-testid') === 'user-input-step';
      return `### ${isUser ? 'User' : 'Assistant'}\n\n${String(el.innerText || '').trim()}`;
    })
    .join('\n\n---\n\n');
}

function extractConversationOutlineItems(view) {
  // 1. Try reading full trajectorySlice steps & navigateTo from conversation-view React Fiber
  if (view) {
    const fk = Object.keys(view).find((k) => k.startsWith('__reactFiber$'));
    if (fk && view[fk]) {
      const visited = new Set();
      const queue = [view[fk]];
      let steps = 0;
      while (queue.length > 0 && steps++ < 450) {
        const n = queue.shift();
        if (!n || visited.has(n)) continue;
        visited.add(n);
        const p = n.memoizedProps;
        if (p && p.trajectorySlice && Array.isArray(p.trajectorySlice.stepsInSlice)) {
          const navFn = typeof p.navigateTo === 'function' ? p.navigateTo : null;
          const items = [];
          const sliceSteps = p.trajectorySlice.stepsInSlice;
          sliceSteps.forEach((st, idx) => {
            if (st?.step?.case === 'userInput') {
              const chunks = st.step.value?.items || [];
              const txt = chunks
                .map((c) => (c?.chunk?.case === 'text' ? c.chunk.value : ''))
                .join(' ')
                .replace(/\s+/g, ' ')
                .trim();
              if (txt) {
                items.push({
                  turnNum: items.length + 1,
                  stepIndex: idx,
                  text: txt,
                  navigate: navFn ? () => navFn(idx) : null
                });
              }
            }
          });
          if (items.length > 0) return items;
        }
        if (n.child) queue.push(n.child);
        if (n.sibling) queue.push(n.sibling);
      }
    }
  }

  // 2. Fallback to mounted DOM user prompt elements only (never mix AI responses into turn outline)
  const domNodes = view ? [...view.querySelectorAll('[data-testid="user-input-step"]')] : [];
  const items = [];
  for (let i = 0; i < domNodes.length; i++) {
    const el = domNodes[i];
    const text = String(el.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) continue;
    items.push({
      turnNum: items.length + 1,
      stepIndex: i,
      text,
      navigate: () => el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    });
  }
  return items;
}

ctx.closeConvoToolsMenu = function closeConvoToolsMenu() {
  if (convoToolsMoreDocClickHandler) {
    document.removeEventListener('mousedown', convoToolsMoreDocClickHandler, true);
    convoToolsMoreDocClickHandler = null;
  }
  if (convoToolsMoreEscHandler) {
    window.removeEventListener('keydown', convoToolsMoreEscHandler, true);
    convoToolsMoreEscHandler = null;
  }
  document
    .querySelectorAll(`[data-agyplus-ext="${CONVO_MORE_MENU_ATTR}"]`)
    .forEach((el) => el.remove());
};

ctx.closeConvoOutlinePopover = function closeConvoOutlinePopover() {
  document
    .querySelectorAll(`[data-agyplus-ext="${CONVO_OUTLINE_POPOVER_ATTR}"]`)
    .forEach((el) => el.remove());
};

let pendingBookmarkJumpTimer = null;

function clearPendingBookmarkJump() {
  if (pendingBookmarkJumpTimer) {
    clearInterval(pendingBookmarkJumpTimer);
    pendingBookmarkJumpTimer = null;
  }
}

function normalizeMessageBookmarkItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const conversationId = String(raw.conversationId || '').trim();
  const turnIndex = Math.max(1, Math.round(Number(raw.turnIndex) || 1));
  if (!conversationId) return null;
  const id = String(raw.id || `bm_${conversationId}_${turnIndex}`).trim();
  const title = String(raw.title || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const excerpt = String(raw.excerpt || '').replace(/\s+/g, ' ').trim().slice(0, 220);
  const projectName = String(raw.projectName || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const createdAt = Number(raw.createdAt) > 0 ? Number(raw.createdAt) : Date.now();
  return { id, conversationId, turnIndex, title, excerpt, projectName, createdAt };
}

function getMessageBookmarks() {
  const raw = Array.isArray(ctx.state?.messageBookmarks) ? ctx.state.messageBookmarks : [];
  const out = [];
  const seen = new Set();
  for (const item of raw) {
    const norm = normalizeMessageBookmarkItem(item);
    if (!norm) continue;
    const key = `${norm.conversationId}::${norm.turnIndex}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(norm);
    if (out.length >= MAX_MESSAGE_BOOKMARKS) break;
  }
  return out;
}

function saveMessageBookmarks(nextList) {
  const normalized = [];
  const seen = new Set();
  for (const item of Array.isArray(nextList) ? nextList : []) {
    const norm = normalizeMessageBookmarkItem(item);
    if (!norm) continue;
    const key = `${norm.conversationId}::${norm.turnIndex}`;
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(norm);
    if (normalized.length >= MAX_MESSAGE_BOOKMARKS) break;
  }
  if (typeof ctx.persistState === 'function') {
    ctx.persistState({ messageBookmarks: normalized }, true);
  } else if (ctx.state) {
    ctx.state.messageBookmarks = normalized;
  }
  return normalized;
}

function resolveCurrentBookmarkConvoMeta(fallbackExcerpt = '') {
  const urlCid = getCurrentConvoKey();
  const cliCtx = resolveActiveConvoCliContext();
  const conversationId =
    (urlCid && urlCid !== '__home__' ? urlCid : '') || String(cliCtx.cascadeId || '').trim();
  let title = '';
  let projectName = '';
  let projectId = '';

  try {
    const { store } = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : {};
    const st = store && typeof store.getState === 'function' ? store.getState() : null;
    if (st && conversationId) {
      const sum = st.trajectorySummaries?.summaries?.[conversationId] || null;
      if (sum) {
        title = String(sum.summary || sum.title || '').trim();
        projectId = String(sum.trajectoryMetadata?.projectId || '').trim();
      }
      const projects = Array.isArray(st.sidebarProjects?.projects) ? st.sidebarProjects.projects : [];
      if (!projectId) {
        const byProject = st.trajectorySummaries?.indexes?.byProject || {};
        for (const [pid, bucket] of Object.entries(byProject)) {
          if (bucket && typeof bucket === 'object' && conversationId in bucket) {
            projectId = String(pid);
            break;
          }
        }
      }
      if (projectId && projectId !== 'outside-of-project') {
        const proj = projects.find((p) => p && String(p.id) === projectId);
        if (proj && proj.name) projectName = String(proj.name).trim();
      }
    }
  } catch {}

  if (!projectName && projectId && typeof ctx.getKnownSidebarProjects === 'function') {
    try {
      const known = ctx.getKnownSidebarProjects();
      const matched = Array.isArray(known) ? known.find((p) => p && String(p.id) === projectId) : null;
      if (matched && matched.label) projectName = String(matched.label).trim();
    } catch {}
  }

  if (!projectName && cliCtx.workspaceUri) {
    try {
      const decoded = decodeURIComponent(String(cliCtx.workspaceUri)).replace(/\\/g, '/').replace(/\/+$/, '');
      const base = decoded.split('/').filter(Boolean).pop() || '';
      if (base) projectName = base;
    } catch {}
  }

  if (!title) {
    const docTitle = String(document.title || '')
      .replace(/\s*-\s*Antigravity.*$/i, '')
      .trim();
    if (docTitle && !/^antigravity$/i.test(docTitle)) {
      title = docTitle;
    }
  }
  if (!title) {
    title = String(fallbackExcerpt || '').replace(/\s+/g, ' ').trim().slice(0, 48) || effT('未命名会话', 'Untitled Conversation');
  }

  return { conversationId, title, projectName, projectId };
}

function isTurnBookmarked(conversationId, turnIndex) {
  if (!conversationId) return false;
  const targetTurn = Math.max(1, Math.round(Number(turnIndex) || 1));
  return getMessageBookmarks().some(
    (b) => b.conversationId === conversationId && Number(b.turnIndex) === targetTurn
  );
}

function toggleTurnBookmark({ conversationId, turnIndex, title, excerpt, projectName }) {
  const meta = resolveCurrentBookmarkConvoMeta(excerpt);
  const cid = String(conversationId || meta.conversationId || '').trim();
  if (!cid) return { added: false, bookmark: null };
  const tIdx = Math.max(1, Math.round(Number(turnIndex) || 1));
  const current = getMessageBookmarks();
  const existingIdx = current.findIndex(
    (b) => b.conversationId === cid && Number(b.turnIndex) === tIdx
  );
  if (existingIdx >= 0) {
    const removed = current[existingIdx];
    const next = current.filter((_, i) => i !== existingIdx);
    saveMessageBookmarks(next);
    ctx.syncTurnBookmarkButtons?.();
    return { added: false, bookmark: removed };
  }
  const entry = normalizeMessageBookmarkItem({
    id: `bm_${cid}_${tIdx}`,
    conversationId: cid,
    turnIndex: tIdx,
    title: title || meta.title,
    excerpt: excerpt || '',
    projectName: projectName ?? meta.projectName,
    createdAt: Date.now()
  });
  if (!entry) return { added: false, bookmark: null };
  saveMessageBookmarks([entry, ...current]);
  ctx.syncTurnBookmarkButtons?.();
  return { added: true, bookmark: entry };
}

function removeMessageBookmark(bookmarkId) {
  if (!bookmarkId) return false;
  const current = getMessageBookmarks();
  const next = current.filter((b) => b.id !== bookmarkId);
  if (next.length === current.length) return false;
  saveMessageBookmarks(next);
  ctx.syncTurnBookmarkButtons?.();
  return true;
}

function highlightBookmarkedTurnEl(el) {
  if (!el || !el.isConnected) return;
  try {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch {
    try {
      el.scrollIntoView(true);
    } catch {}
  }
  const prevTransition = el.style.transition;
  const prevOutline = el.style.outline;
  const prevOutlineOffset = el.style.outlineOffset;
  const prevBorderRadius = el.style.borderRadius;
  const accent = isEffColorful() ? EFF_TONE.accent : 'var(--primary, #2563eb)';
  el.style.transition = 'outline-color 220ms ease, box-shadow 220ms ease';
  el.style.outline = `2px solid ${accent}`;
  el.style.outlineOffset = '3px';
  if (!el.style.borderRadius) el.style.borderRadius = '10px';
  setTimeout(() => {
    if (!el.isConnected) return;
    el.style.outline = prevOutline;
    el.style.outlineOffset = prevOutlineOffset;
    el.style.borderRadius = prevBorderRadius;
    el.style.transition = prevTransition;
  }, 2200);
}

function tryLocateAndHighlightTurnInView(view, turnIndex, excerpt = '') {
  if (!view) return false;
  const targetTurn = Math.max(1, Math.round(Number(turnIndex) || 1));
  const items = extractConversationOutlineItems(view);
  const domTurns = [...view.querySelectorAll('[data-testid="user-input-step"]')];
  const matchedItem = items.find((it) => Number(it.turnNum) === targetTurn) || null;
  let targetEl = domTurns[targetTurn - 1] || null;
  if (!targetEl && excerpt) {
    const needle = String(excerpt).replace(/\s+/g, ' ').trim().slice(0, 40).toLowerCase();
    if (needle) {
      targetEl =
        domTurns.find((el) =>
          String(el.textContent || '')
            .replace(/\s+/g, ' ')
            .toLowerCase()
            .includes(needle)
        ) || null;
    }
  }
  if (matchedItem && typeof matchedItem.navigate === 'function') {
    matchedItem.navigate();
    setTimeout(() => {
      const freshTurns = [...view.querySelectorAll('[data-testid="user-input-step"]')];
      const highlightEl = freshTurns[targetTurn - 1] || targetEl;
      if (highlightEl) highlightBookmarkedTurnEl(highlightEl);
    }, 180);
    return true;
  }
  if (targetEl) {
    highlightBookmarkedTurnEl(targetEl);
    return true;
  }
  return false;
}

function resolveProjectIdForConversation(cid) {
  if (!cid) return '';
  try {
    const { store } = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : {};
    const st = store && typeof store.getState === 'function' ? store.getState() : null;
    if (!st) return '';
    const sum = st.trajectorySummaries?.summaries?.[cid];
    if (sum?.trajectoryMetadata?.projectId) return String(sum.trajectoryMetadata.projectId);
    const byProject = st.trajectorySummaries?.indexes?.byProject || {};
    for (const [pid, bucket] of Object.entries(byProject)) {
      if (bucket && typeof bucket === 'object' && cid in bucket) return String(pid);
    }
  } catch {}
  return '';
}

function jumpToMessageBookmark(bm) {
  if (!bm || !bm.conversationId) return false;
  clearPendingBookmarkJump();
  ctx.closeConvoOutlinePopover();
  const curMeta = resolveCurrentBookmarkConvoMeta();
  const view = document.querySelector('[data-testid="conversation-view"]');

  if (curMeta.conversationId === bm.conversationId && view) {
    return tryLocateAndHighlightTurnInView(view, bm.turnIndex, bm.excerpt);
  }

  const projectId = resolveProjectIdForConversation(bm.conversationId);
  navigateToMonitorConversation(bm.conversationId, projectId);

  const deadline = Date.now() + 9000;
  pendingBookmarkJumpTimer = setInterval(() => {
    if (Date.now() > deadline) {
      clearPendingBookmarkJump();
      return;
    }
    const liveMeta = resolveCurrentBookmarkConvoMeta();
    const liveView = document.querySelector('[data-testid="conversation-view"]');
    if (liveMeta.conversationId === bm.conversationId && liveView) {
      const located = tryLocateAndHighlightTurnInView(liveView, bm.turnIndex, bm.excerpt);
      if (located) {
        clearPendingBookmarkJump();
      }
    }
  }, 220);
  return true;
}

function styleBookmarkIconButton(btn, bookmarked) {
  if (!btn) return;
  const activeColor = isEffColorful() ? EFF_TONE.accent : 'var(--primary, #2563eb)';
  btn.setAttribute('data-agyplus-bookmarked', bookmarked ? '1' : '0');
  btn.innerHTML = bookmarked ? EFF_ICONS.bookmarkFilled : EFF_ICONS.bookmark;
  btn.style.color = bookmarked ? activeColor : 'var(--muted-foreground, #a1a1aa)';
  btn.style.opacity = bookmarked ? '1' : '0.62';
  applyEffTooltip(
    btn,
    bookmarked ? effT('取消收藏该轮次', 'Remove bookmark') : effT('收藏该轮次到书签', 'Bookmark this turn')
  );
}

ctx.syncTurnBookmarkButtons = function syncTurnBookmarkButtons() {
  const view = document.querySelector('[data-testid="conversation-view"]');
  const meta = resolveCurrentBookmarkConvoMeta();
  if (
    ctx.state.nativePreviewMode ||
    ctx.state.convoQuickToolsEnabled === false ||
    !view ||
    !meta.conversationId
  ) {
    document
      .querySelectorAll(`[data-testid="conversation-view"] [data-agyplus-ext="${TURN_BOOKMARK_BTN_ATTR}"]`)
      .forEach((el) => el.remove());
    return;
  }

  const turnNodes = [...view.querySelectorAll('[data-testid="user-input-step"]')];
  const bookmarkedTurns = new Set(
    getMessageBookmarks()
      .filter((b) => b.conversationId === meta.conversationId)
      .map((b) => Number(b.turnIndex))
  );

  for (let i = 0; i < turnNodes.length; i++) {
    const stepEl = turnNodes[i];
    const turnIndex = i + 1;
    const isSaved = bookmarkedTurns.has(turnIndex);
    let btn = stepEl.querySelector(`:scope > [data-agyplus-ext="${TURN_BOOKMARK_BTN_ATTR}"]`);
    if (!btn) {
      if (getComputedStyle(stepEl).position === 'static') {
        stepEl.style.position = 'relative';
      }
      btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-agyplus-ext', TURN_BOOKMARK_BTN_ATTR);
      btn.setAttribute('data-agyplus-role', 'turn-bookmark-inline-btn');
      btn.setAttribute('translate', 'no');
      btn.style.cssText =
        'position:absolute;top:4px;right:6px;z-index:6;width:22px;height:22px;border-radius:6px;border:none;background:color-mix(in srgb, var(--background, #18181b) 78%, transparent);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;outline:none;transition:opacity 140ms ease, color 140ms ease, background 140ms ease;';
      btn.addEventListener('mouseenter', () => {
        btn.style.opacity = '1';
        btn.style.background = 'var(--secondary, rgba(148,163,184,0.18))';
      });
      btn.addEventListener('mouseleave', () => {
        const saved = btn.getAttribute('data-agyplus-bookmarked') === '1';
        btn.style.opacity = saved ? '1' : '0.62';
        btn.style.background = 'color-mix(in srgb, var(--background, #18181b) 78%, transparent)';
      });
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const curIdx = Number(btn.getAttribute('data-agyplus-turn-index')) || turnIndex;
        const curText = String(stepEl.textContent || '')
          .replace(/\s+/g, ' ')
          .trim();
        const res = toggleTurnBookmark({
          turnIndex: curIdx,
          excerpt: curText
        });
        showConvoToolToast(
          view,
          res.added
            ? effT(`已收藏第 #${curIdx} 轮到书签`, `Bookmarked turn #${curIdx}`)
            : effT(`已取消第 #${curIdx} 轮书签`, `Removed bookmark for turn #${curIdx}`)
        );
      });
      stepEl.appendChild(btn);
    }
    btn.setAttribute('data-agyplus-turn-index', String(turnIndex));
    const sig = `${meta.conversationId}:${turnIndex}:${isSaved ? 1 : 0}:${effColorMode()}:${ctx.state.language || 'zh-CN'}`;
    if (btn.getAttribute('data-agyplus-sig') !== sig) {
      btn.setAttribute('data-agyplus-sig', sig);
      styleBookmarkIconButton(btn, isSaved);
    }
  }
};

ctx.getMessageBookmarks = getMessageBookmarks;
ctx.toggleTurnBookmark = toggleTurnBookmark;
ctx.removeMessageBookmark = removeMessageBookmark;
ctx.jumpToMessageBookmark = jumpToMessageBookmark;

ctx.openConvoOutlinePopover = function openConvoOutlinePopover(
  anchorEl,
  view,
  initialTab = 'outline'
) {
  ctx.closeConvoToolsMenu();
  ctx.closeConvoOutlinePopover();
  const items = extractConversationOutlineItems(view);
  const convoMeta = resolveCurrentBookmarkConvoMeta();
  const isColorful = isEffColorful();
  let activeTab = initialTab === 'bookmarks' ? 'bookmarks' : 'outline';

  const overlay = document.createElement('div');
  overlay.setAttribute('data-agyplus-ext', CONVO_OUTLINE_POPOVER_ATTR);
  overlay.setAttribute('translate', 'no');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:5120;-webkit-app-region:no-drag;';

  const card = document.createElement('div');
  card.setAttribute('data-browser-occluder', 'true');
  card.tabIndex = -1;
  card.className = 'bg-background text-foreground rounded-xl border border-border shadow-2xl select-none';
  card.style.cssText = `position:fixed;width:min(344px, calc(100vw - 16px));max-height:min(420px, calc(100vh - 24px));padding:8px;display:flex;flex-direction:column;gap:6px;font-size:12px;z-index:5121;background-color:var(--background, #18181b);color:var(--foreground, #f4f4f5);border:1px solid var(--border, rgba(148,163,184,0.24));border-radius:12px;box-shadow:${EFF_TONE.shadowPop};overflow:hidden;outline:none;`;

  // Dual-tab header: 本会话目录 | 全部书签
  const tabBar = document.createElement('div');
  tabBar.setAttribute('role', 'tablist');
  tabBar.style.cssText =
    'display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:3px;border-radius:8px;background:color-mix(in srgb, var(--secondary, rgba(148,163,184,0.14)) 70%, transparent);border:1px solid var(--border, rgba(148,163,184,0.18));flex-shrink:0;';

  const makeTabBtn = (tabKey, iconSvg) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('data-agyplus-role', `convo-outline-tab-${tabKey}`);
    btn.style.cssText =
      'height:26px;padding:0 8px;border-radius:6px;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;font-size:11.5px;font-weight:600;outline:none;transition:background 140ms ease, color 140ms ease;white-space:nowrap;';
    btn.innerHTML = `<span style="display:inline-flex;align-items:center;flex-shrink:0;">${iconSvg}</span><span data-agyplus-tab-label="1"></span>`;
    return btn;
  };

  const outlineTabBtn = makeTabBtn('outline', EFF_ICONS.outline);
  const bookmarksTabBtn = makeTabBtn('bookmarks', EFF_ICONS.bookmark);
  tabBar.appendChild(outlineTabBtn);
  tabBar.appendChild(bookmarksTabBtn);
  card.appendChild(tabBar);

  const searchInp = document.createElement('input');
  searchInp.type = 'text';
  searchInp.setAttribute('data-agyplus-role', 'convo-outline-search');
  searchInp.spellcheck = false;
  searchInp.autocomplete = 'off';
  searchInp.style.cssText =
    'width:100%;height:27px;padding:0 8px;border-radius:7px;border:1px solid var(--border, rgba(148,163,184,0.24));background:var(--secondary, rgba(148,163,184,0.12));color:var(--foreground, #f4f4f5);font-size:11.5px;outline:none;flex-shrink:0;';
  card.appendChild(searchInp);

  const listEl = document.createElement('div');
  listEl.style.cssText =
    'flex:1;min-height:0;max-height:306px;overflow-y:auto;display:flex;flex-direction:column;gap:2px;';
  card.appendChild(listEl);

  let filterText = '';
  let filteredEntries = [];
  let selectedIdx = 0;
  let rowEls = [];

  const updateTabHeaderState = () => {
    const bmCount = getMessageBookmarks().length;
    const outlineLbl = outlineTabBtn.querySelector('[data-agyplus-tab-label="1"]');
    const bmLbl = bookmarksTabBtn.querySelector('[data-agyplus-tab-label="1"]');
    if (outlineLbl) outlineLbl.textContent = `${effT('本会话目录', 'Outline')} (${items.length})`;
    if (bmLbl) bmLbl.textContent = `${effT('全部书签', 'Bookmarks')} (${bmCount})`;

    const applyTabStyle = (btn, active) => {
      btn.setAttribute('aria-selected', String(active));
      if (active) {
        btn.style.background = 'var(--background, #18181b)';
        btn.style.color = 'var(--foreground, #f4f4f5)';
        btn.style.boxShadow = '0 1px 2px rgba(0,0,0,0.14)';
      } else {
        btn.style.background = 'transparent';
        btn.style.color = 'var(--muted-foreground, #a1a1aa)';
        btn.style.boxShadow = 'none';
      }
    };
    applyTabStyle(outlineTabBtn, activeTab === 'outline');
    applyTabStyle(bookmarksTabBtn, activeTab === 'bookmarks');

    searchInp.placeholder =
      activeTab === 'outline'
        ? effT('搜索本会话轮次（↑↓选择，Enter跳转）…', 'Filter turns (↑↓ select, Enter jump)…')
        : effT('搜索全部书签（标题、摘录、项目名）…', 'Search bookmarks (title, excerpt, project)…');
  };

  const syncSelectedRow = (scrollIntoView = false) => {
    rowEls.forEach((r, idx) => {
      const isSel = idx === selectedIdx;
      r.setAttribute('data-agyplus-selected', isSel ? '1' : '0');
      r.style.background = isSel ? 'var(--secondary, rgba(148,163,184,0.16))' : 'transparent';
      if (isSel && scrollIntoView && typeof r.scrollIntoView === 'function') {
        r.scrollIntoView({ block: 'nearest' });
      }
    });
  };

  const renderActiveList = () => {
    updateTabHeaderState();
    listEl.textContent = '';
    rowEls = [];

    if (activeTab === 'outline') {
      filteredEntries = filterText
        ? items.filter(
            (it) =>
              it.text.toLowerCase().includes(filterText) ||
              `#${it.turnNum}`.includes(filterText)
          )
        : items.slice();

      if (filteredEntries.length === 0) {
        selectedIdx = -1;
        const empty = document.createElement('div');
        empty.style.cssText =
          'padding:18px 6px;color:var(--muted-foreground, #a1a1aa);text-align:center;font-size:11.5px;';
        empty.textContent =
          items.length === 0
            ? effT('当前暂无可跳转的轮次', 'No turns available')
            : effT('未匹配到相关轮次', 'No matching turns');
        listEl.appendChild(empty);
        return;
      }

      if (selectedIdx < 0 || selectedIdx >= filteredEntries.length) selectedIdx = 0;

      filteredEntries.forEach((item, idx) => {
        const row = document.createElement('div');
        row.style.cssText =
          'width:100%;display:flex;align-items:center;gap:3px;padding:3px 6px;border-radius:8px;transition:background 120ms ease;';
        row.addEventListener('mouseenter', () => {
          selectedIdx = idx;
          syncSelectedRow(false);
        });

        const jumpBtn = document.createElement('button');
        jumpBtn.type = 'button';
        jumpBtn.style.cssText =
          'flex:1;min-width:0;display:flex;align-items:center;gap:6px;padding:2px 0;text-align:left;cursor:pointer;border:none;background:transparent;color:var(--foreground, #f4f4f5);outline:none;';
        const numColor = isColorful ? EFF_TONE.accent : 'var(--muted-foreground, #a1a1aa)';
        jumpBtn.innerHTML = `<span style="font-variant-numeric:tabular-nums;font-size:10.5px;color:${numColor};font-weight:600;flex-shrink:0;">#${item.turnNum}</span><span style="font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;"></span>`;
        const span = jumpBtn.lastElementChild;
        if (span) span.textContent = item.text.slice(0, 120);
        jumpBtn.title = item.text;
        jumpBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          ctx.closeConvoOutlinePopover();
          if (typeof item.navigate === 'function') item.navigate();
        });

        const bmBtn = document.createElement('button');
        bmBtn.type = 'button';
        bmBtn.setAttribute('data-agyplus-ext', TURN_BOOKMARK_BTN_ATTR);
        bmBtn.setAttribute('data-agyplus-role', 'convo-outline-bookmark-btn');
        bmBtn.style.cssText =
          'width:22px;height:22px;border-radius:6px;border:none;background:transparent;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;transition:opacity 120ms ease, color 120ms ease;';
        styleBookmarkIconButton(bmBtn, isTurnBookmarked(convoMeta.conversationId, item.turnNum));
        bmBtn.addEventListener('mouseenter', () => {
          bmBtn.style.opacity = '1';
        });
        bmBtn.addEventListener('mouseleave', () => {
          const saved = bmBtn.getAttribute('data-agyplus-bookmarked') === '1';
          bmBtn.style.opacity = saved ? '1' : '0.62';
        });
        bmBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const res = toggleTurnBookmark({
            conversationId: convoMeta.conversationId,
            turnIndex: item.turnNum,
            title: convoMeta.title,
            excerpt: item.text,
            projectName: convoMeta.projectName
          });
          styleBookmarkIconButton(bmBtn, res.added);
          updateTabHeaderState();
        });

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.setAttribute('data-agyplus-role', 'convo-outline-copy-btn');
        applyEffTooltip(copyBtn, effT('复制本轮提问', 'Copy turn prompt'));
        copyBtn.style.cssText =
          'width:22px;height:22px;border-radius:6px;border:none;background:transparent;color:var(--muted-foreground, #a1a1aa);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;opacity:0.7;transition:opacity 120ms ease, color 120ms ease;';
        const copyIconSvg = `<svg width="11.5" height="11.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`;
        copyBtn.innerHTML = copyIconSvg;
        copyBtn.addEventListener('mouseenter', () => {
          copyBtn.style.opacity = '1';
          copyBtn.style.color = 'var(--foreground, #f4f4f5)';
        });
        copyBtn.addEventListener('mouseleave', () => {
          copyBtn.style.opacity = '0.7';
          copyBtn.style.color = 'var(--muted-foreground, #a1a1aa)';
        });
        copyBtn.addEventListener('click', async (e) => {
          e.preventDefault();
          e.stopPropagation();
          try {
            await navigator.clipboard.writeText(item.text);
            const okColor = isColorful ? EFF_TONE.success : 'var(--foreground, #f4f4f5)';
            copyBtn.innerHTML = `<span style="color:${okColor};display:inline-flex;align-items:center;justify-content:center;">${EFF_ICONS.check}</span>`;
            setTimeout(() => {
              if (copyBtn.isConnected) copyBtn.innerHTML = copyIconSvg;
            }, 1200);
          } catch {
            showConvoToolToast(
              view,
              effT('复制失败，请检查剪贴板权限', 'Copy failed; please check clipboard permissions'),
              true
            );
          }
        });

        row.appendChild(jumpBtn);
        row.appendChild(bmBtn);
        row.appendChild(copyBtn);
        listEl.appendChild(row);
        rowEls.push(row);
      });
      syncSelectedRow(false);
      return;
    }

    // Bookmarks tab (cross-session)
    const allBookmarks = getMessageBookmarks();
    filteredEntries = filterText
      ? allBookmarks.filter((bm) => {
          const hay = `${bm.title} ${bm.excerpt} ${bm.projectName} #${bm.turnIndex}`.toLowerCase();
          return hay.includes(filterText);
        })
      : allBookmarks;

    if (filteredEntries.length === 0) {
      selectedIdx = -1;
      const empty = document.createElement('div');
      empty.style.cssText =
        'padding:18px 8px;color:var(--muted-foreground, #a1a1aa);text-align:center;font-size:11.5px;line-height:1.5;';
      empty.textContent =
        allBookmarks.length === 0
          ? effT('暂无书签，点击轮次右上角或目录中的书签图标即可收藏', 'No bookmarks yet — click the bookmark icon on any turn to save')
          : effT('未匹配到相关书签', 'No matching bookmarks');
      listEl.appendChild(empty);
      return;
    }

    if (selectedIdx < 0 || selectedIdx >= filteredEntries.length) selectedIdx = 0;

    filteredEntries.forEach((bm, idx) => {
      const isSameConvo = Boolean(convoMeta.conversationId && bm.conversationId === convoMeta.conversationId);
      const row = document.createElement('div');
      row.setAttribute('data-agyplus-role', 'bookmark-list-row');
      row.style.cssText =
        'width:100%;display:flex;align-items:flex-start;gap:4px;padding:5px 6px;border-radius:8px;transition:background 120ms ease;';
      row.addEventListener('mouseenter', () => {
        selectedIdx = idx;
        syncSelectedRow(false);
      });

      const jumpBtn = document.createElement('button');
      jumpBtn.type = 'button';
      jumpBtn.style.cssText =
        'flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;padding:0;text-align:left;cursor:pointer;border:none;background:transparent;color:var(--foreground, #f4f4f5);outline:none;';

      const topLine = document.createElement('div');
      topLine.style.cssText = 'display:flex;align-items:center;gap:5px;min-width:0;width:100%;';

      const turnTag = document.createElement('span');
      const numColor = isColorful ? EFF_TONE.accent : 'var(--muted-foreground, #a1a1aa)';
      turnTag.style.cssText = `font-variant-numeric:tabular-nums;font-size:10px;color:${numColor};font-weight:600;flex-shrink:0;`;
      turnTag.textContent = `#${bm.turnIndex}`;
      topLine.appendChild(turnTag);

      const titleSpan = document.createElement('span');
      titleSpan.style.cssText =
        'font-size:11.5px;font-weight:600;color:var(--foreground, #f4f4f5);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;';
      titleSpan.textContent = bm.title || effT('未命名会话', 'Untitled Conversation');
      topLine.appendChild(titleSpan);

      if (bm.projectName) {
        const projBadge = document.createElement('span');
        projBadge.style.cssText =
          'font-size:9.5px;padding:0 4px;border-radius:4px;background:rgba(148,163,184,0.14);color:var(--muted-foreground, #a1a1aa);max-width:86px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex-shrink:0;';
        projBadge.textContent = bm.projectName;
        topLine.appendChild(projBadge);
      } else if (isSameConvo) {
        const curBadge = document.createElement('span');
        curBadge.style.cssText =
          'font-size:9.5px;padding:0 4px;border-radius:4px;background:rgba(148,163,184,0.14);color:var(--muted-foreground, #a1a1aa);flex-shrink:0;';
        curBadge.textContent = effT('本会话', 'Current');
        topLine.appendChild(curBadge);
      }

      const excerptSpan = document.createElement('span');
      excerptSpan.style.cssText =
        'font-size:11px;color:var(--muted-foreground, #a1a1aa);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;width:100%;';
      excerptSpan.textContent = bm.excerpt || bm.title;

      jumpBtn.appendChild(topLine);
      jumpBtn.appendChild(excerptSpan);
      jumpBtn.title = `${bm.title}\n#${bm.turnIndex} ${bm.excerpt}`;
      jumpBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        jumpToMessageBookmark(bm);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.setAttribute('data-agyplus-role', 'bookmark-delete-btn');
      applyEffTooltip(delBtn, effT('删除该书签', 'Delete bookmark'));
      delBtn.style.cssText =
        'width:22px;height:22px;border-radius:6px;border:none;background:transparent;color:var(--muted-foreground, #a1a1aa);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;opacity:0.65;transition:opacity 120ms ease, color 120ms ease;';
      delBtn.innerHTML = EFF_ICONS.trash;
      delBtn.addEventListener('mouseenter', () => {
        delBtn.style.opacity = '1';
        delBtn.style.color = EFF_TONE.danger;
      });
      delBtn.addEventListener('mouseleave', () => {
        delBtn.style.opacity = '0.65';
        delBtn.style.color = 'var(--muted-foreground, #a1a1aa)';
      });
      delBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        removeMessageBookmark(bm.id);
        renderActiveList();
      });

      row.appendChild(jumpBtn);
      row.appendChild(delBtn);
      listEl.appendChild(row);
      rowEls.push(row);
    });
    syncSelectedRow(false);
  };

  const handleNavKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      ctx.closeConvoOutlinePopover();
      return;
    }
    if (filteredEntries.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedIdx = (selectedIdx + 1) % filteredEntries.length;
      syncSelectedRow(true);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedIdx = (selectedIdx - 1 + filteredEntries.length) % filteredEntries.length;
      syncSelectedRow(true);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredEntries[selectedIdx];
      if (!target) return;
      if (activeTab === 'outline') {
        ctx.closeConvoOutlinePopover();
        if (typeof target.navigate === 'function') target.navigate();
      } else {
        jumpToMessageBookmark(target);
      }
    }
  };

  outlineTabBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (activeTab !== 'outline') {
      activeTab = 'outline';
      selectedIdx = 0;
      renderActiveList();
      searchInp.focus();
    }
  });
  bookmarksTabBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (activeTab !== 'bookmarks') {
      activeTab = 'bookmarks';
      selectedIdx = 0;
      renderActiveList();
      searchInp.focus();
    }
  });
  searchInp.addEventListener('input', () => {
    filterText = searchInp.value.trim().toLowerCase();
    selectedIdx = 0;
    renderActiveList();
  });
  searchInp.addEventListener('keydown', handleNavKey);
  card.addEventListener('keydown', handleNavKey);

  renderActiveList();
  setTimeout(() => {
    if (searchInp.isConnected) searchInp.focus();
  }, 20);

  overlay.appendChild(card);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) ctx.closeConvoOutlinePopover();
  });
  document.body.appendChild(overlay);

  // Measure and clamp strictly within viewport bounds
  const rect = anchorEl
    ? anchorEl.getBoundingClientRect()
    : { top: 44, right: (window.innerWidth || 1280) - 24, bottom: 68, left: (window.innerWidth || 1280) - 52 };
  const cardRect = card.getBoundingClientRect();
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 800;
  const clampedLeft = Math.max(
    8,
    Math.min(Math.round(rect.right - cardRect.width), vw - Math.round(cardRect.width) - 8)
  );
  let clampedTop = Math.round(rect.bottom + 6);
  if (clampedTop + cardRect.height > vh - 8) {
    const aboveTop = Math.round(rect.top - cardRect.height - 6);
    clampedTop = aboveTop >= 8 ? aboveTop : Math.max(8, vh - Math.round(cardRect.height) - 8);
  }
  card.style.left = `${clampedLeft}px`;
  card.style.top = `${Math.max(8, clampedTop)}px`;
};

function resolveActiveConvoCliContext() {
  let cascadeId = '';
  let workspaceUri = '';
  try {
    const { store } = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : {};
    const st = store && typeof store.getState === 'function' ? store.getState() : null;
    if (st) {
      cascadeId =
        (typeof ctx.getActiveCascadeId === 'function' ? ctx.getActiveCascadeId(st) : '') ||
        st.conversation?.convoState?.cascadeId ||
        '';
      const sum = cascadeId ? st.trajectorySummaries?.summaries?.[cascadeId] : null;
      if (sum) {
        workspaceUri =
          sum.workspaces?.[0]?.workspaceFolderAbsoluteUri ||
          sum.trajectoryMetadata?.workspaces?.[0]?.workspaceFolderAbsoluteUri ||
          '';
        if (!workspaceUri) {
          const pid = sum.trajectoryMetadata?.projectId;
          const projects = st.sidebarProjects?.projects || [];
          const matchedProj = pid ? projects.find((p) => p && p.id === pid) : null;
          const resources = matchedProj?.projectResources?.resources || [];
          for (const r of resources) {
            const u = r?.gitFolder?.folderUri || r?.folderUri || '';
            if (u) {
              workspaceUri = u;
              break;
            }
          }
        }
      }
    }
  } catch {}
  return { cascadeId: String(cascadeId || ''), workspaceUri: String(workspaceUri || '') };
}

async function copyConversationMarkdownAction(view) {
  const md = await exportCurrentConversationMarkdown();
  if (!md) {
    showConvoToolToast(view, effT('当前暂无可导出的对话内容', 'No conversation content to copy'));
    return;
  }
  try {
    await navigator.clipboard.writeText(md);
    showConvoToolToast(
      view,
      effT('已复制完整会话 Markdown 到剪贴板', 'Copied conversation Markdown to clipboard')
    );
  } catch {
    showConvoToolToast(
      view,
      effT('复制失败，请检查剪贴板权限', 'Copy failed; please check clipboard permissions'),
      true
    );
  }
}

async function downloadConversationMarkdownAction(view) {
  const md = await exportCurrentConversationMarkdown();
  if (!md) {
    showConvoToolToast(view, effT('当前暂无可导出的对话内容', 'No conversation content to export'));
    return;
  }
  const rawTitle = (document.title || 'conversation')
    .replace(/\s*-\s*Antigravity.*$/i, '')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .trim()
    .slice(0, 60);
  const dateTag = new Date().toISOString().slice(0, 10);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${rawTitle || 'conversation'}_${dateTag}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showConvoToolToast(view, effT('已导出 Markdown 文件', 'Exported Markdown file'));
}

async function launchWorkspaceCliAction(view, triggerEl) {
  if (triggerEl && triggerEl.getAttribute('data-agyplus-busy') === '1') return;
  if (triggerEl) triggerEl.setAttribute('data-agyplus-busy', '1');
  try {
    const { cascadeId, workspaceUri } = resolveActiveConvoCliContext();
    const resp = await ctx.bridgeFetch('/api/host/launch-cli', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cascadeId, workspaceUri })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || data.ok === false) {
      showConvoToolToast(
        view,
        data.error || effT('启动 agy CLI 失败', 'Failed to launch agy CLI'),
        true
      );
    } else {
      const folderLabel = String(data.cwd || '')
        .replace(/\\/g, '/')
        .replace(/\/+$/, '')
        .split('/')
        .pop();
      showConvoToolToast(
        view,
        effT(
          `已在工作区打开 agy CLI${folderLabel ? ` (${folderLabel})` : ''}`,
          `Launched agy CLI${folderLabel ? ` in ${folderLabel}` : ''}`
        )
      );
    }
  } catch {
    showConvoToolToast(
      view,
      effT(
        '桌面伴随服务未连接，无法打开终端',
        'Desktop companion service is unavailable; cannot open terminal'
      ),
      true
    );
  } finally {
    if (triggerEl) triggerEl.removeAttribute('data-agyplus-busy');
  }
}

function openConvoToolsMenu(anchorEl, view) {
  ctx.closeConvoOutlinePopover();
  const existing = document.querySelector(`[data-agyplus-ext="${CONVO_MORE_MENU_ATTR}"]`);
  if (existing) {
    ctx.closeConvoToolsMenu();
    return;
  }

  const menu = document.createElement('div');
  menu.setAttribute('data-agyplus-ext', CONVO_MORE_MENU_ATTR);
  menu.setAttribute('data-browser-occluder', 'true');
  menu.setAttribute('role', 'menu');
  menu.setAttribute('translate', 'no');
  menu.className = 'bg-background text-foreground rounded-xl border border-border select-none';
  menu.style.cssText = `position:fixed;z-index:5125;min-width:196px;padding:4px;display:flex;flex-direction:column;gap:2px;font-size:12px;background-color:var(--background, #18181b);color:var(--foreground, #f4f4f5);border:1px solid var(--border, rgba(148,163,184,0.24));border-radius:10px;box-shadow:${EFF_TONE.shadowPop};-webkit-app-region:no-drag;`;

  const addMenuItem = (role, svg, label, onClick) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('role', 'menuitem');
    btn.setAttribute('data-agyplus-role', role);
    btn.style.cssText =
      'width:100%;display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:7px;border:none;background:transparent;color:var(--foreground, #f4f4f5);font-size:12px;text-align:left;cursor:pointer;outline:none;transition:background 120ms ease;';
    btn.innerHTML = `<span style="display:inline-flex;align-items:center;justify-content:center;color:var(--muted-foreground, #a1a1aa);flex-shrink:0;">${svg}</span><span style="flex:1;white-space:nowrap;">${label}</span>`;
    btn.addEventListener('mouseenter', () => {
      btn.style.background = 'var(--secondary, rgba(148,163,184,0.14))';
    });
    btn.addEventListener('mouseleave', () => {
      btn.style.background = 'transparent';
    });
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      ctx.closeConvoToolsMenu();
      onClick(btn);
    });
    menu.appendChild(btn);
  };

  addMenuItem(
    'convo-menu-copy-md',
    EFF_ICONS.copy,
    effT('复制完整 Markdown', 'Copy as Markdown'),
    () => copyConversationMarkdownAction(view)
  );
  addMenuItem(
    'convo-menu-download-md',
    EFF_ICONS.download,
    effT('下载 Markdown (.md)', 'Download .md File'),
    () => downloadConversationMarkdownAction(view)
  );
  if (ctx.hostMode !== 'web' && ctx.state && ctx.state.bridgePort) {
    addMenuItem(
      'convo-tool-cli',
      EFF_ICONS.terminal,
      effT('在工作区打开 agy CLI', 'Open agy CLI Terminal'),
      (btn) => launchWorkspaceCliAction(view, btn)
    );
  }

  document.body.appendChild(menu);

  const rect = anchorEl.getBoundingClientRect();
  const menuRect = menu.getBoundingClientRect();
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 800;
  const left = Math.max(8, Math.min(Math.round(rect.right - menuRect.width), vw - Math.round(menuRect.width) - 8));
  let top = Math.round(rect.bottom + 6);
  if (top + menuRect.height > vh - 8) {
    top = Math.max(8, Math.round(rect.top - menuRect.height - 6));
  }
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;

  convoToolsMoreDocClickHandler = (e) => {
    if (!menu.isConnected) {
      ctx.closeConvoToolsMenu();
      return;
    }
    if (!menu.contains(e.target) && !anchorEl.contains(e.target)) {
      ctx.closeConvoToolsMenu();
    }
  };
  convoToolsMoreEscHandler = (e) => {
    if (e.key === 'Escape') {
      ctx.closeConvoToolsMenu();
    }
  };
  document.addEventListener('mousedown', convoToolsMoreDocClickHandler, true);
  window.addEventListener('keydown', convoToolsMoreEscHandler, true);
}

ctx.syncConvoQuickTools = function syncConvoQuickTools() {
  const view = document.querySelector('[data-testid="conversation-view"]');
  if (
    ctx.state.nativePreviewMode ||
    !view ||
    ctx.state.convoQuickToolsEnabled === false ||
    getCurrentConvoKey() === '__home__'
  ) {
    document.querySelectorAll(`[data-agyplus-ext="${CONVO_TOOLS_ATTR}"]`).forEach((el) => el.remove());
    ctx.syncTurnBookmarkButtons?.();
    ctx.closeConvoToolsMenu();
    return;
  }
  ctx.syncTurnBookmarkButtons?.();

  let bar = view.querySelector(`[data-agyplus-ext="${CONVO_TOOLS_ATTR}"]`);
  const langSig = `${ctx.state.language || 'zh-CN'}:v5:${ctx.hostMode || 'desktop'}:${
    ctx.state && ctx.state.bridgePort ? 1 : 0
  }`;
  if (bar && bar.getAttribute('data-agyplus-lang') === langSig) return;

  if (!bar) {
    if (getComputedStyle(view).position === 'static') {
      view.style.position = 'relative';
    }
    bar = document.createElement('div');
    bar.setAttribute('data-agyplus-ext', CONVO_TOOLS_ATTR);
    bar.setAttribute('translate', 'no');
    bar.className = 'inline-flex items-center gap-0.5 rounded-full select-none';
    bar.style.cssText =
      'padding:3px;border-radius:9999px;border:1px solid var(--border, rgba(148,163,184,0.28));background:color-mix(in srgb, var(--background, #18181b) 88%, transparent);box-shadow:0 2px 8px rgba(0,0,0,0.08);backdrop-filter:blur(8px);transition:border-color 150ms ease, box-shadow 150ms ease;';
    bar.addEventListener('mouseenter', () => {
      bar.style.boxShadow = '0 4px 14px rgba(0,0,0,0.14)';
    });
    bar.addEventListener('mouseleave', () => {
      bar.style.boxShadow = '0 2px 8px rgba(0,0,0,0.08)';
    });
    view.appendChild(bar);
  }

  bar.setAttribute('data-agyplus-lang', langSig);
  bar.textContent = '';

  const makeToolBtn = (role, svg, title, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('data-agyplus-role', role);
    applyEffTooltip(b, title);
    b.className =
      'inline-flex items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer border-none bg-transparent outline-none transition-colors';
    b.style.cssText = 'width:24px;height:24px;';
    b.innerHTML = svg;
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick(b);
    });
    return b;
  };

  const getViewport = () =>
    view.querySelector('[data-testid="autoscroll-viewport"]') ||
    view.querySelector('.overflow-y-auto');

  const outlineBtn = makeToolBtn(
    'convo-tool-outline',
    EFF_ICONS.outline,
    effT('会话轮次目录与书签', 'Outline & Bookmarks'),
    () => {
      if (document.querySelector(`[data-agyplus-ext="${CONVO_OUTLINE_POPOVER_ATTR}"]`)) {
        ctx.closeConvoOutlinePopover();
      } else {
        ctx.openConvoOutlinePopover(outlineBtn, view, 'outline');
      }
    }
  );
  bar.appendChild(outlineBtn);

  bar.appendChild(
    makeToolBtn(
      'convo-tool-top',
      EFF_ICONS.top,
      effT('滚动到对话顶部', 'Scroll to top'),
      () => {
        const vp = getViewport();
        if (vp) vp.scrollTo({ top: 0, behavior: 'smooth' });
      }
    )
  );

  bar.appendChild(
    makeToolBtn(
      'convo-tool-copy',
      EFF_ICONS.copy,
      effT('复制完整会话 Markdown', 'Copy conversation as Markdown'),
      () => copyConversationMarkdownAction(view)
    )
  );

  const moreBtn = makeToolBtn(
    'convo-tool-more',
    EFF_ICONS.more,
    effT('导出与更多操作', 'Export & more actions'),
    (btn) => openConvoToolsMenu(btn, view)
  );
  bar.appendChild(moreBtn);
};

function formatMonitorRelativeAge(sec) {
  if (!sec || sec <= 0) return '';
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - sec);
  if (diff < 60) return effT('刚刚', 'now');
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}d`;
}

function classifyWaitingStepIcon(ws) {
  const rawTool = String((ws && ws.step && ws.step.metadata && ws.step.metadata.toolCall && ws.step.metadata.toolCall.name) || '').trim();
  const shortTool = rawTool ? rawTool.split(':').pop() : '';
  if (shortTool === 'ask_question') return { iconKind: 'help', toolName: shortTool };
  if (
    shortTool === 'run_command' ||
    shortTool === 'command_status' ||
    shortTool === 'send_command_input' ||
    shortTool === 'read_terminal' ||
    shortTool === 'manage_task' ||
    shortTool === 'build_cleaner' ||
    shortTool === 'build_targets' ||
    shortTool === 'test_targets'
  ) {
    return { iconKind: 'terminal', toolName: shortTool };
  }
  if (
    shortTool === 'view_file' ||
    shortTool === 'read_resource' ||
    shortTool === 'write_to_file' ||
    shortTool === 'replace_file_content' ||
    shortTool === 'multi_replace_file_content' ||
    shortTool === 'sed_file' ||
    shortTool === 'notebook_edit' ||
    shortTool === 'read_file' ||
    shortTool === 'write_file' ||
    shortTool === 'edit_file'
  ) {
    return { iconKind: 'doc', toolName: shortTool };
  }
  return { iconKind: 'bell', toolName: shortTool };
}

function resolvePendingInteraction(cid, s, summaries, indexes, byParentMap) {
  if (!s || s.killed) return { isPending: false, iconKind: 'bell', toolName: '' };
  if (Array.isArray(s.waitingSteps) && s.waitingSteps.length > 0) {
    return { isPending: true, ...classifyWaitingStepIcon(s.waitingSteps[0]) };
  }
  if (indexes && indexes.hasWaitingSteps && indexes.hasWaitingSteps[cid]) {
    return { isPending: true, iconKind: 'bell', toolName: '' };
  }
  if (
    s.battleModeInfo &&
    !s.battleModeInfo.selectedConversationId &&
    Array.isArray(s.battleModeInfo.childrenConversationIds)
  ) {
    for (const subId of s.battleModeInfo.childrenConversationIds) {
      const sub = summaries[subId];
      if (!sub || sub.killed) continue;
      if (Array.isArray(sub.waitingSteps) && sub.waitingSteps.length > 0) {
        return { isPending: true, ...classifyWaitingStepIcon(sub.waitingSteps[0]) };
      }
      if (indexes && indexes.hasWaitingSteps && indexes.hasWaitingSteps[subId]) {
        return { isPending: true, iconKind: 'bell', toolName: '' };
      }
    }
  }
  if (byParentMap) {
    const queue = [cid];
    const visited = new Set([cid]);
    while (queue.length > 0) {
      const cur = queue.shift();
      const childBucket = byParentMap[cur];
      if (!childBucket) continue;
      const childIds = Array.isArray(childBucket) ? childBucket : Object.keys(childBucket);
      for (const childId of childIds) {
        if (!childId || visited.has(childId)) continue;
        visited.add(childId);
        const sub = summaries[childId];
        if (!sub || sub.killed) continue;
        if (Array.isArray(sub.waitingSteps) && sub.waitingSteps.length > 0) {
          return { isPending: true, ...classifyWaitingStepIcon(sub.waitingSteps[0]) };
        }
        if (indexes && indexes.hasWaitingSteps && indexes.hasWaitingSteps[childId]) {
          return { isPending: true, iconKind: 'bell', toolName: '' };
        }
        queue.push(childId);
      }
    }
  }
  return { isPending: false, iconKind: 'bell', toolName: '' };
}

function collectSidebarMonitorData() {
  const runningList = [];
  const bgTaskList = [];
  const unreadList = [];
  const pendingList = [];
  let st = null;
  try {
    const { store } = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : {};
    if (store && typeof store.getState === 'function') st = store.getState();
  } catch {}
  const summaries = (st && st.trajectorySummaries && st.trajectorySummaries.summaries) || {};
  const indexes = (st && st.trajectorySummaries && st.trajectorySummaries.indexes) || {};
  const localTimes = (st && st.conversation && st.conversation.localLastViewedTimes) || {};
  const activeCid =
    (typeof ctx.getActiveCascadeId === 'function'
      ? ctx.getActiveCascadeId(st)
      : st && st.conversation && st.conversation.convoState && st.conversation.convoState.cascadeId) ||
    null;
  const hasFocus = typeof document.hasFocus === 'function' ? document.hasFocus() : true;
  const hostHooks = typeof ctx.resolveHostHooks === 'function' ? ctx.resolveHostHooks() || {} : {};
  const qcbFn = hostHooks.Qcb && typeof hostHooks.Qcb.fn === 'function' ? hostHooks.Qcb.fn : null;
  const pcbFn = hostHooks.Pcb && typeof hostHooks.Pcb.fn === 'function' ? hostHooks.Pcb.fn : null;
  const unreadEvalOpts = { activeCid, hasFocus, hostHooks };

  let byParentMap = indexes.byParent || null;
  if (!byParentMap) {
    byParentMap = {};
    for (const [k, v] of Object.entries(summaries)) {
      const pCid =
        (v && v.trajectoryMetadata && v.trajectoryMetadata.parentConversationId) ||
        (v && v.forkParentConversationId);
      if (pCid) {
        if (!byParentMap[pCid]) byParentMap[pCid] = {};
        byParentMap[pCid][k] = true;
      }
    }
  }

  const projects = (st && st.sidebarProjects && st.sidebarProjects.projects) || [];
  const projNameMap = {};
  for (const p of projects) {
    if (p && p.id && p.name) projNameMap[p.id] = p.name;
  }

  const resolveProject = (cid, sum) => {
    const pid = sum && sum.trajectoryMetadata && sum.trajectoryMetadata.projectId;
    if (pid && pid !== 'outside-of-project' && projNameMap[pid]) {
      return { projectId: pid, projectName: projNameMap[pid] };
    }
    if (indexes.byProject) {
      for (const [k, bucket] of Object.entries(indexes.byProject)) {
        if (bucket && bucket[cid] && projNameMap[k] && k !== 'outside-of-project') {
          return { projectId: k, projectName: projNameMap[k] };
        }
      }
    }
    const wsUri = sum && sum.workspaces && sum.workspaces[0] && sum.workspaces[0].workspaceFolderAbsoluteUri;
    if (wsUri) {
      try {
        const clean = decodeURIComponent(wsUri).replace(/\\/g, '/').replace(/\/+$/, '');
        const base = clean.split('/').pop();
        if (base) return { projectId: null, projectName: base };
      } catch {}
    }
    return { projectId: null, projectName: effT('独立会话', 'Standalone') };
  };

  const checkCidUnread = (cid, sum) => {
    if (typeof ctx.isConversationUnread === 'function') {
      return Boolean(ctx.isConversationUnread(st, cid, sum, unreadEvalOpts));
    }
    if (!cid || !sum || (sum.annotations && (sum.annotations.archived || sum.annotations.deleted))) {
      return false;
    }
    if (
      sum.trajectoryMetadata &&
      sum.trajectoryMetadata.sourceMetadata &&
      sum.trajectoryMetadata.sourceMetadata.hideFromConversationList
    ) {
      return false;
    }
    const localSec = Number(localTimes[cid]) || 0;
    const localArg = localSec > 0 ? localSec : undefined;
    if (typeof qcbFn === 'function' && st && st.trajectorySummaries && st.trajectorySummaries.summaries?.[cid]) {
      try {
        return Boolean(
          qcbFn(st.trajectorySummaries, cid, cid === activeCid, localArg, hasFocus)
        );
      } catch {}
    }
    if (sum.notFullyIdle) return false;
    if (sum.annotations && sum.annotations.markedAsUnread) return true;
    if (cid === activeCid && hasFocus) return false;
    const serverUnread = indexes.serverUnread;
    if (serverUnread && !serverUnread[cid]) return false;
    if (typeof pcbFn === 'function') {
      try {
        return Boolean(pcbFn(sum, localArg));
      } catch {}
    }
    const modSec = Number(
      sum.lastModifiedTime && sum.lastModifiedTime.seconds != null ? sum.lastModifiedTime.seconds : 0
    );
    if (!Number.isFinite(modSec) || modSec <= 0) return false;
    const viewTs = sum.annotations && sum.annotations.lastUserViewTime;
    const viewSec = viewTs
      ? Number(viewTs.seconds || 0) + Math.round(Number(viewTs.nanos || 0) / 1e6) / 1000
      : 0;
    if (!(modSec > viewSec)) return false;
    return modSec > localSec;
  };

  for (const cid of Object.keys(summaries)) {
    const s = summaries[cid];
    if (!s || (s.annotations && (s.annotations.archived || s.annotations.deleted))) continue;
    if (
      s.trajectoryMetadata &&
      s.trajectoryMetadata.sourceMetadata &&
      s.trajectoryMetadata.sourceMetadata.hideFromConversationList
    ) {
      continue;
    }
    const isTop = indexes.topLevel
      ? Boolean(indexes.topLevel[cid])
      : !s.trajectoryMetadata?.parentConversationId &&
        !s.forkParentConversationId &&
        !s.trajectoryMetadata?.isBattleModeFork;
    if (!isTop) continue;

    const title =
      (s.annotations && s.annotations.title) ||
      s.summary ||
      effT('未命名会话', 'Untitled Conversation');
    const updatedSec = Number((s.lastModifiedTime && s.lastModifiedTime.seconds) || 0);
    const { projectId, projectName } = resolveProject(cid, s);

    const pending = resolvePendingInteraction(cid, s, summaries, indexes, byParentMap);
    const isWaiting = Boolean(pending && pending.isPending);
    const status = s.status || 0;
    const hasActiveSub = Boolean(
      s.hasRunningSubagents ||
        (indexes.activeSubagentsByParent && indexes.activeSubagentsByParent[cid])
    );
    const isWorking = !s.killed && !isWaiting && (status === 2 || status === 3 || status === 4 || hasActiveSub);
    const isBgWorking = !s.killed && !isWorking && !isWaiting && Boolean(s.notFullyIdle);

    if (isWorking) {
      runningList.push({
        cid,
        title,
        projectId,
        projectName,
        updatedSec,
        isCurrent: cid === activeCid,
        isWaiting: false,
        statusLabel:
          status === 3 ? effT('正在取消', 'Canceling') : effT('运行中', 'Working')
      });
    } else if (isBgWorking) {
      const bgCount = Math.max(1, Number(s.backgroundTaskCount || 1));
      bgTaskList.push({
        cid,
        title,
        projectId,
        projectName,
        updatedSec,
        bgCount,
        isCurrent: cid === activeCid,
        statusLabel: effT(`${bgCount} 个任务运行中`, `${bgCount} task${bgCount === 1 ? '' : 's'} running`)
      });
    }

    const isUnread = checkCidUnread(cid, s);
    if (isWaiting || isUnread) {
      const unreadItem = {
        cid,
        title,
        projectId,
        projectName,
        updatedSec,
        isCurrent: cid === activeCid,
        isWaiting,
        canMarkRead: Boolean(isUnread && !isWaiting),
        iconKind: isWaiting ? pending.iconKind : 'unread',
        toolName: isWaiting ? pending.toolName : '',
        statusLabel: isWaiting ? effT('待操作', 'Action Required') : ''
      };
      unreadList.push(unreadItem);
      if (isWaiting) {
        pendingList.push(unreadItem);
      }
    }
  }

  runningList.sort((a, b) => {
    if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
    return b.updatedSec - a.updatedSec;
  });
  bgTaskList.sort((a, b) => b.updatedSec - a.updatedSec);
  pendingList.sort((a, b) => b.updatedSec - a.updatedSec);
  unreadList.sort((a, b) => {
    if (Boolean(a.isWaiting) !== Boolean(b.isWaiting)) return a.isWaiting ? -1 : 1;
    return b.updatedSec - a.updatedSec;
  });

  return { runningList, bgTaskList, unreadList, pendingList };
}

function isColorfulMonitorEnabled() {
  return Boolean(ctx.state && !ctx.state.nativePreviewMode && (ctx.state.colorMode || 'off') !== 'off');
}

function createNativeStatusIcon(mode, active = true, size = 14, hasPending = false) {
  const isColorful = isColorfulMonitorEnabled();
  if (mode === 'running') {
    const d = Math.max(3, Math.round(size / 4));
    const f = Math.max(2, Math.round(size / 8));
    const wrap = document.createElement('span');
    wrap.setAttribute('aria-hidden', 'true');
    const opacity = !active ? '0.35' : isColorful ? '1' : '0.72';
    wrap.style.cssText = `display:inline-grid;place-content:center;width:${size}px;height:${size}px;grid-template-columns:repeat(2,${d}px);gap:${f}px;flex-shrink:0;opacity:${opacity};${
      active && !isColorful ? 'color:var(--foreground, currentColor);' : ''
    }`;
    const dotConfigs = [
      { delay: '0s', bg: EFF_TONE.accent },
      { delay: '-1.05s', bg: EFF_TONE.danger },
      { delay: '-0.35s', bg: EFF_TONE.success },
      { delay: '-0.7s', bg: EFF_TONE.warning }
    ];
    for (const cfg of dotConfigs) {
      const dot = document.createElement('span');
      if (active) dot.setAttribute('data-agent-state-dot', '');
      const dotBg = active && isColorful ? cfg.bg : 'currentColor';
      const dotAnim = active ? `animation:agentStateDot 1.4s ease-in-out ${cfg.delay} infinite;` : '';
      dot.style.cssText = `width:${d}px;height:${d}px;border-radius:9999px;background:${dotBg};${dotAnim}`;
      wrap.appendChild(dot);
    }
    return wrap;
  }

  if (mode === 'bgtask') {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.4');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    const opacity = !active ? '0.35' : isColorful ? '1' : '0.72';
    svg.style.cssText = `flex-shrink:0;opacity:${opacity};${
      active && !isColorful ? 'color:var(--foreground, currentColor);' : ''
    }`;
    const p1 = document.createElementNS(ns, 'path');
    p1.setAttribute('d', 'M3.7 5.2L6.7 8L3.7 10.8');
    if (active && isColorful) p1.setAttribute('stroke', EFF_TONE.accent);
    const p2 = document.createElementNS(ns, 'path');
    p2.setAttribute('d', 'M8.3 10.8H12.3');
    if (active) {
      if (isColorful) p2.setAttribute('stroke', EFF_TONE.success);
      p2.setAttribute('data-agent-state-caret', '');
      p2.style.animation = 'agentStateCaret 2.8s ease-in-out infinite';
    }
    svg.appendChild(p1);
    svg.appendChild(p2);
    return svg;
  }

  const isPendingDot = Boolean(active && (mode === 'unread-pending' || hasPending));
  const wrap = document.createElement('span');
  wrap.setAttribute('aria-hidden', 'true');
  if (isPendingDot) wrap.setAttribute('data-agyplus-unread-dot-state', 'pending');
  wrap.style.cssText = `position:relative;display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;flex-shrink:0;opacity:${
    active ? '1' : '0.35'
  };`;
  if (active) {
    const halo = document.createElement('span');
    if (isPendingDot) {
      halo.style.cssText = isColorful
        ? `position:absolute;width:13px;height:13px;border-radius:9999px;background:${EFF_TONE.warning};opacity:0.2;`
        : 'position:absolute;width:13px;height:13px;border-radius:9999px;background:var(--foreground, currentColor);opacity:0.16;';
    } else if (isColorful) {
      halo.style.cssText = `position:absolute;width:13px;height:13px;border-radius:9999px;background:${EFF_TONE.accent};opacity:0.18;`;
    } else {
      halo.className = 'rounded-full bg-primary';
      halo.style.cssText =
        'position:absolute;width:13px;height:13px;border-radius:9999px;background-color:var(--primary, currentColor);opacity:0.12;';
    }
    wrap.appendChild(halo);
  }
  const core = document.createElement('span');
  if (!active) {
    core.style.cssText = 'width:6px;height:6px;border-radius:9999px;background:currentColor;';
  } else if (isPendingDot) {
    core.style.cssText = isColorful
      ? `width:6px;height:6px;border-radius:9999px;background:${EFF_TONE.warning};`
      : 'width:6px;height:6px;border-radius:9999px;background:var(--foreground, currentColor);';
  } else if (isColorful) {
    core.style.cssText = `width:6px;height:6px;border-radius:9999px;background:${EFF_TONE.accent};`;
  } else {
    core.className = 'rounded-full bg-primary';
    core.style.cssText =
      'width:6px;height:6px;border-radius:9999px;background-color:var(--primary, currentColor);';
  }
  wrap.appendChild(core);
  return wrap;
}

function createPendingActionIcon(iconKind = 'bell', size = 14) {
  const isColorful = isColorfulMonitorEnabled();
  const wrap = document.createElement('span');
  wrap.setAttribute('aria-hidden', 'true');
  wrap.setAttribute('data-agyplus-pending-icon-kind', iconKind || 'bell');
  wrap.style.cssText = `position:relative;display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;flex-shrink:0;`;

  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.4');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.style.cssText = isColorful
    ? `color:${EFF_TONE.warning};flex-shrink:0;`
    : 'color:var(--foreground, currentColor);opacity:0.82;flex-shrink:0;';

  const addPath = (d) => {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
  };

  if (iconKind === 'terminal') {
    const rect = document.createElementNS(ns, 'rect');
    rect.setAttribute('x', '2');
    rect.setAttribute('y', '2.5');
    rect.setAttribute('width', '12');
    rect.setAttribute('height', '11');
    rect.setAttribute('rx', '2');
    svg.appendChild(rect);
    addPath('M4.8 6.2L7.2 8L4.8 9.8');
    addPath('M8.4 9.8H11.2');
  } else if (iconKind === 'help') {
    const circle = document.createElementNS(ns, 'circle');
    circle.setAttribute('cx', '8');
    circle.setAttribute('cy', '8');
    circle.setAttribute('r', '5.8');
    svg.appendChild(circle);
    addPath('M6.3 6.3a1.75 1.75 0 0 1 3.25 0.85c0 1.05-1.55 1.35-1.55 2.25');
    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', '8');
    dot.setAttribute('cy', '11.5');
    dot.setAttribute('r', '0.65');
    dot.setAttribute('fill', 'currentColor');
    dot.setAttribute('stroke', 'none');
    svg.appendChild(dot);
  } else if (iconKind === 'doc') {
    addPath('M4.5 2.5h4.8L12 5.2v8.3a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1z');
    addPath('M9 2.5v3h3');
  } else {
    addPath('M8 2.5a3.8 3.8 0 0 0-3.8 3.8c0 2.1-.8 3.2-1.4 3.9h10.4c-.6-.7-1.4-1.8-1.4-3.9A3.8 3.8 0 0 0 8 2.5z');
    addPath('M6.6 12.3a1.5 1.5 0 0 0 2.8 0');
  }
  wrap.appendChild(svg);

  const attnDot = document.createElement('span');
  attnDot.setAttribute('data-agyplus-role', 'pending-attention-dot');
  attnDot.style.cssText = isColorful
    ? `position:absolute;top:-1px;right:-1px;width:4.5px;height:4.5px;border-radius:9999px;background:${EFF_TONE.warning};`
    : 'position:absolute;top:-1px;right:-1px;width:4.5px;height:4.5px;border-radius:9999px;background:var(--foreground, currentColor);';
  wrap.appendChild(attnDot);
  return wrap;
}

function navigateToMonitorConversation(cid, projectId) {
  if (!cid) return;
  const rowLink = document.querySelector(
    `[data-testid="conversation-row-sidebar"][data-cascade-id="${cid}"] a[href^="/c/"]`
  );
  if (rowLink) {
    rowLink.click();
    return;
  }
  const navRoot = document.querySelector('[role="navigation"].bg-sidebar') || document.body;
  const rfk = Object.keys(navRoot).find(
    (k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')
  );
  let f = rfk ? navRoot[rfk] : null;
  while (f) {
    const router = f.memoizedProps && f.memoizedProps.value;
    if (
      router &&
      typeof router === 'object' &&
      typeof router.navigate === 'function' &&
      router.state &&
      router.state.location
    ) {
      try {
        router.navigate({
          to: '/c/$cascadeId',
          params: { cascadeId: cid },
          search: (prev) => {
            const next = { ...(prev || {}) };
            delete next.q;
            delete next.focused;
            if (projectId && projectId !== 'outside-of-project') {
              next.project = projectId;
            }
            return next;
          }
        });
        return;
      } catch {}
    }
    f = f.return;
  }
  window.history.pushState({}, '', `/c/${cid}`);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

let activeSidebarMonitorTab = 'running';
let cachedEffAgentService = null;

function getEfficiencyAgentService() {
  if (
    cachedEffAgentService &&
    typeof cachedEffAgentService.updateConversationAnnotations === 'function'
  ) {
    return cachedEffAgentService;
  }
  if (ctx._quotaAgentSvc && typeof ctx._quotaAgentSvc.updateConversationAnnotations === 'function') {
    cachedEffAgentService = ctx._quotaAgentSvc;
    return cachedEffAgentService;
  }
  const rootEl =
    document.querySelector('#root, [role="navigation"], [data-testid="conversation-view"]') ||
    document.body?.firstElementChild;
  if (!rootEl) return null;
  const fk = Object.keys(rootEl).find(
    (k) => k.startsWith('__reactFiber$') || k.startsWith('__reactContainer$')
  );
  if (!fk || !rootEl[fk]) return null;
  const visited = new Set();
  const queue = [rootEl[fk]];
  let steps = 0;
  while (queue.length > 0 && steps++ < 700) {
    const n = queue.shift();
    if (!n || visited.has(n)) continue;
    visited.add(n);
    const val = n.memoizedProps && n.memoizedProps.value;
    if (val && typeof val === 'object') {
      if (typeof val.updateConversationAnnotations === 'function') {
        cachedEffAgentService = val;
        return val;
      }
      for (const sub of Object.values(val)) {
        if (sub && typeof sub === 'object' && typeof sub.updateConversationAnnotations === 'function') {
          cachedEffAgentService = sub;
          return sub;
        }
      }
    }
    if (n.child) queue.push(n.child);
    if (n.sibling) queue.push(n.sibling);
  }
  return null;
}

function resolveMarkReadThunk() {
  if (
    typeof window.__AGYPLUS_MARK_READ_THUNK__ === 'function' &&
    window.__AGYPLUS_MARK_READ_THUNK__.typePrefix === 'trajectorySummaries/markConversationAsReadThunk'
  ) {
    return window.__AGYPLUS_MARK_READ_THUNK__;
  }
  try {
    for (const k of Object.getOwnPropertyNames(window)) {
      if (!k || /^\d+$/.test(k) || k.length > 8 || k.startsWith('__')) continue;
      let fn = null;
      try {
        fn = window[k];
      } catch {
        continue;
      }
      if (
        typeof fn === 'function' &&
        fn.typePrefix === 'trajectorySummaries/markConversationAsReadThunk'
      ) {
        window.__AGYPLUS_MARK_READ_THUNK__ = fn;
        return fn;
      }
    }
  } catch {}
  return null;
}

ctx.markConversationsAsRead = async function markConversationsAsRead(cids) {
  const list = [...new Set((Array.isArray(cids) ? cids : [cids]).filter(Boolean))];
  if (list.length === 0) return false;
  let store = null;
  let st = null;
  try {
    const hs = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : {};
    store = hs && hs.store;
    if (store && typeof store.getState === 'function') st = store.getState();
  } catch {}
  const summaries = (st && st.trajectorySummaries && st.trajectorySummaries.summaries) || {};
  const svc = getEfficiencyAgentService();
  const markReadThunk = resolveMarkReadThunk();
  const pendingOps = [];

  for (const cid of list) {
    const sum = summaries[cid] || null;
    if (typeof ctx.recordLocalReadFloor === 'function') {
      try {
        ctx.recordLocalReadFloor(cid, sum);
      } catch {}
    }
    if (store && typeof store.dispatch === 'function') {
      try {
        store.dispatch({ type: 'conversation/markViewedLocally', payload: { cascadeId: cid } });
      } catch {}
      try {
        store.dispatch({
          type: 'trajectorySummaries/applyOptimisticAnnotation',
          payload: { cascadeId: cid, annotations: { markedAsUnread: false } }
        });
      } catch {}
    }

    if (
      store &&
      typeof store.dispatch === 'function' &&
      typeof markReadThunk === 'function' &&
      svc &&
      typeof svc.updateConversationAnnotations === 'function'
    ) {
      try {
        const op = store.dispatch(
          markReadThunk({
            cascadeId: cid,
            agentService: {
              updateConversationAnnotations: svc.updateConversationAnnotations.bind(svc)
            }
          })
        );
        if (op && typeof op.then === 'function') pendingOps.push(op);
      } catch {}
    } else if (svc && typeof svc.updateConversationAnnotations === 'function') {
      try {
        let op;
        if (svc.updateConversationAnnotations.length >= 2) {
          const modSec = Number(
            sum && sum.lastModifiedTime && sum.lastModifiedTime.seconds != null
              ? sum.lastModifiedTime.seconds
              : 0
          );
          const safeMs = Math.max(
            Date.now(),
            Number.isFinite(modSec) && modSec > 0 ? (modSec + 1) * 1000 : 0
          );
          const secInt = Math.floor(safeMs / 1000);
          const nanos = (safeMs % 1000) * 1e6;
          const lastUserViewTime = {
            seconds: typeof BigInt === 'function' ? BigInt(secInt) : secInt,
            nanos
          };
          op = svc.updateConversationAnnotations(
            cid,
            { markedAsUnread: false, lastUserViewTime },
            true
          );
        } else {
          op = svc.updateConversationAnnotations({
            cascadeId: cid,
            annotations: { markedAsUnread: false }
          });
        }
        if (op && typeof op.then === 'function') pendingOps.push(op);
      } catch {}
    }
  }

  if (typeof ctx.applySidebarConvoLimit === 'function') {
    ctx.applySidebarConvoLimit();
  }
  if (typeof ctx.syncSidebarStatusMonitorBar === 'function') {
    ctx.syncSidebarStatusMonitorBar();
  }

  if (pendingOps.length > 0) {
    await Promise.allSettled(pendingOps);
    if (typeof ctx.refreshSidebarConvoList === 'function') {
      ctx.refreshSidebarConvoList();
    } else if (typeof ctx.applySidebarConvoLimit === 'function') {
      ctx.applySidebarConvoLimit();
    }
    if (typeof ctx.syncSidebarStatusMonitorBar === 'function') {
      ctx.syncSidebarStatusMonitorBar();
    }
  }
  return true;
};

ctx.stopConversationById = async function stopConversationById(cid) {
  if (!cid) return false;
  const svc = getEfficiencyAgentService();
  if (!svc) return false;
  try {
    if (typeof svc.forceStopCascadeTree === 'function') {
      await svc.forceStopCascadeTree({ conversationId: cid });
    } else if (typeof svc.cancelCascadeInvocation === 'function') {
      await svc.cancelCascadeInvocation({ cascadeId: cid });
    }
  } catch {}
  setTimeout(() => {
    if (typeof ctx.syncSidebarStatusMonitorBar === 'function') ctx.syncSidebarStatusMonitorBar();
  }, 180);
  setTimeout(() => {
    if (typeof ctx.syncSidebarStatusMonitorBar === 'function') ctx.syncSidebarStatusMonitorBar();
  }, 750);
  return true;
};

function syncSidebarMonitorPillPressed(bar) {
  const targetBar = bar || document.querySelector('[data-agyplus-ext="sidebar-convo-monitor-row"]');
  if (!targetBar) return;
  const openPopover = document.querySelector('[data-agyplus-ext="sidebar-convo-monitor-popover"]');
  const isColorful = isColorfulMonitorEnabled();
  targetBar.querySelectorAll('[data-agyplus-monitor-btn]').forEach((btn) => {
    const mode = btn.getAttribute('data-agyplus-monitor-btn');
    const pressed = Boolean(openPopover) && activeSidebarMonitorTab === mode;
    if (pressed) {
      btn.setAttribute('data-pressed', 'true');
      btn.setAttribute('aria-expanded', 'true');
      btn.style.background = 'var(--sidebar-secondary, var(--secondary, rgba(148,163,184,0.18)))';
      btn.style.borderColor = isColorful
        ? EFF_TONE.accentBorder
        : 'color-mix(in srgb, var(--foreground, #f4f4f5) 36%, var(--border, transparent))';
      btn.style.color = 'var(--foreground, #f4f4f5)';
    } else {
      btn.removeAttribute('data-pressed');
      btn.setAttribute('aria-expanded', 'false');
      btn.style.background = '';
      btn.style.borderColor = 'var(--border, rgba(148,163,184,0.22))';
      btn.style.color = '';
    }
  });
}

function closeSidebarMonitorPopover() {
  if (sidebarMonitorDocClickHandler) {
    document.removeEventListener('mousedown', sidebarMonitorDocClickHandler, true);
    sidebarMonitorDocClickHandler = null;
  }
  const existing = document.querySelector('[data-agyplus-ext="sidebar-convo-monitor-popover"]');
  if (existing) existing.remove();
  syncSidebarMonitorPillPressed();
}

ctx.closeSidebarMonitorPopover = closeSidebarMonitorPopover;

function computeMonitorSig(runningList, bgTaskList, unreadList) {
  const now = Date.now();
  const confirmKeys = [];
  for (const [cid, rec] of pendingStopConfirmMap.entries()) {
    if (rec && rec.expiresAt > now) {
      confirmKeys.push(cid);
    } else {
      if (rec && rec.timer) clearTimeout(rec.timer);
      pendingStopConfirmMap.delete(cid);
    }
  }
  return `${activeSidebarMonitorTab}|${ctx.state.language || 'zh-CN'}|${
    isColorfulMonitorEnabled() ? '1' : '0'
  }|${confirmKeys.join(',')}|${runningList
    .map((x) => `${x.cid}:${x.statusLabel}`)
    .join(',')}|${bgTaskList.map((x) => `${x.cid}:${x.bgCount}`).join(',')}|${unreadList
    .map((x) => `${x.cid}:${x.isWaiting ? '1' : '0'}:${x.iconKind || ''}:${x.canMarkRead ? '1' : '0'}`)
    .join(',')}`;
}

function renderSidebarMonitorPopoverContent(popover, anchorRow) {
  const prevListEl = popover.querySelector('[data-agyplus-role="monitor-popover-list"]');
  const prevScrollTop = prevListEl ? prevListEl.scrollTop : 0;

  const isColorful = isColorfulMonitorEnabled();
  const { runningList, bgTaskList, unreadList } = collectSidebarMonitorData();
  popover.setAttribute('data-agyplus-sig', computeMonitorSig(runningList, bgTaskList, unreadList));
  popover.textContent = '';

  const rect = anchorRow.getBoundingClientRect();
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 800;
  const width = Math.min(Math.max(Math.round(rect.width), 296), Math.max(240, vw - 16));
  const left = Math.max(8, Math.min(Math.round(rect.left), vw - width - 8));
  const desiredTop = Math.round(rect.bottom + 6);
  let maxPopoverH = Math.min(368, Math.max(140, vh - 16));
  let top = desiredTop;
  if (desiredTop + 180 > vh - 8) {
    top = Math.max(8, vh - maxPopoverH - 8);
  }
  top = Math.max(8, top);
  maxPopoverH = Math.max(120, Math.min(368, vh - top - 8));

  popover.style.width = `${width}px`;
  popover.style.left = `${left}px`;
  popover.style.top = `${top}px`;
  popover.style.maxHeight = `${maxPopoverH}px`;

  const items =
    activeSidebarMonitorTab === 'running'
      ? runningList
      : activeSidebarMonitorTab === 'bgtask'
      ? bgTaskList
      : unreadList;

  const popHeader = document.createElement('div');
  popHeader.setAttribute('data-agyplus-role', 'monitor-popover-header');
  popHeader.style.cssText =
    'padding:7px 10px;border-bottom:1px solid var(--border, rgba(148,163,184,0.2));display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0;';

  const popTitle = document.createElement('span');
  popTitle.style.cssText =
    'font-size:11.5px;font-weight:600;color:var(--foreground, #f4f4f5);display:inline-flex;align-items:center;gap:6px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
  const tabTitleLabel =
    activeSidebarMonitorTab === 'running'
      ? effT('运行中会话', 'Running Conversations')
      : activeSidebarMonitorTab === 'bgtask'
      ? effT('后台任务', 'Background Tasks')
      : effT('未读会话', 'Unread Conversations');
  popTitle.textContent = `${tabTitleLabel} · ${items.length}`;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', effT('关闭面板', 'Close popover'));
  closeBtn.style.cssText =
    'width:20px;height:20px;border-radius:6px;border:none;background:transparent;color:var(--muted-foreground, #a1a1aa);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0;flex-shrink:0;transition:background 120ms ease, color 120ms ease;';
  closeBtn.innerHTML = EFF_ICONS.close;
  closeBtn.addEventListener('mouseenter', () => {
    closeBtn.style.background = 'var(--secondary, rgba(148,163,184,0.14))';
    closeBtn.style.color = 'var(--foreground, #f4f4f5)';
  });
  closeBtn.addEventListener('mouseleave', () => {
    closeBtn.style.background = 'transparent';
    closeBtn.style.color = 'var(--muted-foreground, #a1a1aa)';
  });
  closeBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    closeSidebarMonitorPopover();
  });

  popHeader.appendChild(popTitle);
  popHeader.appendChild(closeBtn);
  popover.appendChild(popHeader);

  const listWrap = document.createElement('div');
  listWrap.setAttribute('data-agyplus-role', 'monitor-popover-list');
  const maxListH = Math.max(84, maxPopoverH - 80);
  listWrap.style.cssText = `flex:1;min-height:0;max-height:${maxListH}px;overflow-y:auto;padding:5px;display:flex;flex-direction:column;gap:2px;`;

  if (items.length === 0) {
    const empty = document.createElement('div');
    empty.style.cssText =
      'padding:26px 12px;text-align:center;font-size:12px;color:var(--muted-foreground, #a1a1aa);';
    empty.textContent =
      activeSidebarMonitorTab === 'running'
        ? effT('当前没有运行中的会话', 'No running conversations')
        : activeSidebarMonitorTab === 'bgtask'
        ? effT('当前没有后台任务运行中的会话', 'No background tasks running')
        : effT('当前没有未读或待操作会话', 'No unread or action-required conversations');
    listWrap.appendChild(empty);
  } else {
    const nowMs = Date.now();
    items.forEach((it) => {
      const row = document.createElement('div');
      row.setAttribute('role', 'button');
      row.setAttribute('data-agyplus-monitor-cid', it.cid);
      if (it.isWaiting) row.setAttribute('data-agyplus-monitor-waiting', '1');
      row.tabIndex = 0;
      row.style.cssText =
        'width:100%;text-align:left;padding:7px 9px;border-radius:8px;cursor:pointer;border:none;background:transparent;color:var(--foreground, #f4f4f5);display:flex;align-items:center;gap:8px;transition:background 120ms ease;outline:none;';
      row.addEventListener('mouseenter', () => {
        row.style.background = 'var(--sidebar-muted, rgba(148,163,184,0.14))';
      });
      row.addEventListener('mouseleave', () => {
        row.style.background = 'transparent';
      });
      row.addEventListener('focus', () => {
        row.style.background = 'var(--sidebar-muted, rgba(148,163,184,0.14))';
      });
      row.addEventListener('blur', () => {
        row.style.background = 'transparent';
      });

      const iconWrap = document.createElement('span');
      iconWrap.style.cssText =
        'display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;';
      iconWrap.appendChild(
        activeSidebarMonitorTab === 'unread' && it.isWaiting
          ? createPendingActionIcon(it.iconKind, 14)
          : createNativeStatusIcon(activeSidebarMonitorTab, true, 14)
      );

      const main = document.createElement('div');
      main.style.cssText = 'min-width:0;flex:1;display:flex;flex-direction:column;gap:2px;';

      const titleRow = document.createElement('div');
      titleRow.style.cssText =
        'display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;';

      const titleSpan = document.createElement('span');
      titleSpan.style.cssText =
        'font-size:12px;font-weight:500;color:var(--foreground, #f4f4f5);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
      titleSpan.textContent = it.title;
      titleRow.appendChild(titleSpan);

      const badgeSpan = document.createElement('span');
      const isActionReq = Boolean(it.isWaiting);
      badgeSpan.style.cssText = isActionReq
        ? isColorful
          ? `font-size:10.5px;font-family:var(--font-mono, monospace);flex-shrink:0;padding:1px 6px;border-radius:4px;background:${EFF_TONE.warningBg};color:${EFF_TONE.warning};border:1px solid ${EFF_TONE.warningBorder};font-weight:600;`
          : 'font-size:10.5px;font-family:var(--font-mono, monospace);flex-shrink:0;padding:1px 6px;border-radius:4px;background:var(--secondary, rgba(148,163,184,0.16));color:var(--foreground, #f4f4f5);border:1px solid var(--border, rgba(148,163,184,0.28));font-weight:600;'
        : 'font-size:10.5px;font-family:var(--font-mono, monospace);flex-shrink:0;padding:1px 6px;border-radius:4px;background:var(--secondary, rgba(148,163,184,0.16));color:var(--muted-foreground, #a1a1aa);';
      badgeSpan.textContent =
        activeSidebarMonitorTab === 'unread' && !it.isWaiting
          ? formatMonitorRelativeAge(it.updatedSec)
          : it.statusLabel || effT('待操作', 'Action Required');
      titleRow.appendChild(badgeSpan);

      const subRow = document.createElement('div');
      subRow.style.cssText =
        'display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;color:var(--muted-foreground, #a1a1aa);';

      const projSpan = document.createElement('span');
      projSpan.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
      projSpan.textContent = it.projectName;
      subRow.appendChild(projSpan);

      if (it.isCurrent) {
        const curTag = document.createElement('span');
        curTag.style.cssText = 'font-size:10px;opacity:0.8;flex-shrink:0;';
        curTag.textContent = effT('当前窗口', 'Current');
        subRow.appendChild(curTag);
      }

      main.appendChild(titleRow);
      main.appendChild(subRow);
      row.appendChild(iconWrap);
      row.appendChild(main);

      if (activeSidebarMonitorTab === 'unread' && !it.isWaiting) {
        const markBtn = document.createElement('button');
        markBtn.type = 'button';
        markBtn.setAttribute('data-agyplus-role', 'monitor-mark-read-btn');
        applyEffTooltip(markBtn, effT('标为已读', 'Mark as read'));
        markBtn.style.cssText =
          'width:24px;height:24px;border-radius:6px;border:1px solid var(--border, rgba(148,163,184,0.22));background:transparent;color:var(--muted-foreground, #a1a1aa);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;transition:all 120ms ease;';
        markBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
        markBtn.addEventListener('mouseenter', () => {
          if (isColorful) {
            markBtn.style.color = EFF_TONE.accent;
            markBtn.style.borderColor = EFF_TONE.accentBorder;
            markBtn.style.background = EFF_TONE.accentBg;
          } else {
            markBtn.style.color = 'var(--foreground, #f4f4f5)';
            markBtn.style.borderColor = 'var(--border, rgba(148,163,184,0.28))';
            markBtn.style.background = 'var(--secondary, rgba(148,163,184,0.16))';
          }
        });
        markBtn.addEventListener('mouseleave', () => {
          markBtn.style.color = 'var(--muted-foreground, #a1a1aa)';
          markBtn.style.borderColor = 'var(--border, rgba(148,163,184,0.22))';
          markBtn.style.background = 'transparent';
        });
        markBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          ctx.markConversationsAsRead([it.cid]);
        });
        row.appendChild(markBtn);
      } else if (activeSidebarMonitorTab === 'running') {
        const confirmEntry = pendingStopConfirmMap.get(it.cid);
        const isConfirming = Boolean(confirmEntry && confirmEntry.expiresAt > nowMs);
        const stopBtn = document.createElement('button');
        stopBtn.type = 'button';
        stopBtn.setAttribute('data-agyplus-role', 'monitor-stop-convo-btn');
        if (isConfirming) {
          stopBtn.setAttribute('data-agyplus-confirming', '1');
          applyEffTooltip(stopBtn, effT('再次点击确认停止该会话', 'Click again to confirm stopping'));
          stopBtn.style.cssText = `height:24px;padding:0 7px;border-radius:6px;border:1px solid ${EFF_TONE.dangerBorder};background:${EFF_TONE.dangerBg};color:${EFF_TONE.danger};font-size:10.5px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;white-space:nowrap;transition:all 120ms ease;`;
          stopBtn.textContent = effT('确认停止?', 'Confirm?');
        } else {
          applyEffTooltip(stopBtn, effT('停止运行', 'Stop execution'));
          stopBtn.style.cssText =
            'width:24px;height:24px;border-radius:6px;border:1px solid var(--border, rgba(148,163,184,0.22));background:transparent;color:var(--muted-foreground, #a1a1aa);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;transition:all 120ms ease;';
          stopBtn.innerHTML = `<svg width="10" height="10" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="3" width="10" height="10" rx="2"/></svg>`;
          stopBtn.addEventListener('mouseenter', () => {
            if (isColorful) {
              stopBtn.style.color = EFF_TONE.danger;
              stopBtn.style.borderColor = EFF_TONE.dangerBorder;
              stopBtn.style.background = EFF_TONE.dangerBg;
            } else {
              stopBtn.style.color = 'var(--foreground, #f4f4f5)';
              stopBtn.style.borderColor = 'var(--border, rgba(148,163,184,0.28))';
              stopBtn.style.background = 'var(--secondary, rgba(148,163,184,0.16))';
            }
          });
          stopBtn.addEventListener('mouseleave', () => {
            stopBtn.style.color = 'var(--muted-foreground, #a1a1aa)';
            stopBtn.style.borderColor = 'var(--border, rgba(148,163,184,0.22))';
            stopBtn.style.background = 'transparent';
          });
        }
        stopBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const curEntry = pendingStopConfirmMap.get(it.cid);
          if (curEntry && curEntry.expiresAt > Date.now()) {
            if (curEntry.timer) clearTimeout(curEntry.timer);
            pendingStopConfirmMap.delete(it.cid);
            stopBtn.style.opacity = '0.45';
            ctx.stopConversationById(it.cid);
            return;
          }
          if (curEntry && curEntry.timer) clearTimeout(curEntry.timer);
          const timer = setTimeout(() => {
            pendingStopConfirmMap.delete(it.cid);
            const openPop = document.querySelector('[data-agyplus-ext="sidebar-convo-monitor-popover"]');
            if (openPop && anchorRow && anchorRow.isConnected) {
              renderSidebarMonitorPopoverContent(openPop, anchorRow);
            }
          }, 3000);
          pendingStopConfirmMap.set(it.cid, { expiresAt: Date.now() + 3000, timer });
          renderSidebarMonitorPopoverContent(popover, anchorRow);
        });
        row.appendChild(stopBtn);
      }

      row.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeSidebarMonitorPopover();
        navigateToMonitorConversation(it.cid, it.projectId);
      });
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          if (e.target !== row) return;
          e.preventDefault();
          e.stopPropagation();
          closeSidebarMonitorPopover();
          navigateToMonitorConversation(it.cid, it.projectId);
        }
      });

      listWrap.appendChild(row);
    });
  }

  popover.appendChild(listWrap);
  if (prevScrollTop > 0) {
    listWrap.scrollTop = prevScrollTop;
  }

  const markableUnreadList =
    activeSidebarMonitorTab === 'unread' ? unreadList.filter((u) => !u.isWaiting) : [];
  if (markableUnreadList.length > 0) {
    const footer = document.createElement('div');
    footer.style.cssText =
      'padding:5px 6px;border-top:1px solid var(--border, rgba(148,163,184,0.2));background:rgba(148,163,184,0.03);display:flex;align-items:center;justify-content:center;flex-shrink:0;';
    const markAllBtn = document.createElement('button');
    markAllBtn.type = 'button';
    markAllBtn.setAttribute('data-agyplus-role', 'monitor-mark-all-read-btn');
    const markAllColor = isColorful ? EFF_TONE.accent : 'var(--primary, var(--foreground, #f4f4f5))';
    const markAllHoverBg = isColorful
      ? EFF_TONE.accentBg
      : 'var(--sidebar-muted, rgba(148,163,184,0.14))';
    markAllBtn.style.cssText = `width:100%;height:26px;border-radius:7px;border:none;background:transparent;color:${markAllColor};font-size:11.5px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;transition:background 120ms ease;`;
    markAllBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 7 17l-5-5"/><path d="m22 10-7.5 7.5L13 16"/></svg><span>${effT(
      `全部标为已读 (${markableUnreadList.length})`,
      `Mark all as read (${markableUnreadList.length})`
    )}</span>`;
    markAllBtn.addEventListener('mouseenter', () => {
      markAllBtn.style.background = markAllHoverBg;
    });
    markAllBtn.addEventListener('mouseleave', () => {
      markAllBtn.style.background = 'transparent';
    });
    markAllBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const allCids = markableUnreadList.map((u) => u.cid);
      if (markableUnreadList.length === unreadList.length) {
        closeSidebarMonitorPopover();
      }
      ctx.markConversationsAsRead(allCids);
    });
    footer.appendChild(markAllBtn);
    popover.appendChild(footer);
  }
}

function toggleSidebarMonitorPopover(anchorRow, mode) {
  const existing = document.querySelector('[data-agyplus-ext="sidebar-convo-monitor-popover"]');
  if (existing) {
    if (activeSidebarMonitorTab === mode) {
      closeSidebarMonitorPopover();
      return;
    }
    activeSidebarMonitorTab = mode;
    renderSidebarMonitorPopoverContent(existing, anchorRow);
    syncSidebarMonitorPillPressed(anchorRow);
    return;
  }

  activeSidebarMonitorTab = mode;
  const popover = document.createElement('div');
  popover.setAttribute('data-agyplus-ext', 'sidebar-convo-monitor-popover');
  popover.setAttribute('data-agyplus-ignore', '1');
  popover.setAttribute('data-browser-occluder', 'true');
  popover.className =
    'bg-background text-foreground rounded-xl border border-border shadow-2xl select-none';
  popover.style.cssText = `position:fixed;z-index:2147483645;background-color:var(--background, #18181b);color:var(--foreground, #f4f4f5);border:1px solid var(--border, rgba(148,163,184,0.24));border-radius:12px;box-shadow:${EFF_TONE.shadowPop};overflow:hidden;user-select:none;-webkit-app-region:no-drag;pointer-events:auto;display:flex;flex-direction:column;`;
  renderSidebarMonitorPopoverContent(popover, anchorRow);
  document.body.appendChild(popover);
  syncSidebarMonitorPillPressed(anchorRow);

  if (sidebarMonitorDocClickHandler) {
    document.removeEventListener('mousedown', sidebarMonitorDocClickHandler, true);
  }
  sidebarMonitorDocClickHandler = (e) => {
    if (!popover.isConnected) {
      closeSidebarMonitorPopover();
      return;
    }
    if (!popover.contains(e.target) && !anchorRow.contains(e.target)) {
      closeSidebarMonitorPopover();
    }
  };
  document.addEventListener('mousedown', sidebarMonitorDocClickHandler, true);
}

ctx.syncSidebarStatusMonitorBar = function syncSidebarStatusMonitorBar() {
  if (ctx.state.nativePreviewMode || ctx.state.sidebarMonitorBarEnabled === false) {
    document
      .querySelectorAll('[data-agyplus-ext="sidebar-convo-monitor-row"]')
      .forEach((el) => el.remove());
    closeSidebarMonitorPopover();
    return;
  }

  const navItems = document.querySelector('[data-testid="sidebar-navigation-items"]');
  if (!navItems || !navItems.parentElement) return;

  let bar = navItems.parentElement.querySelector('[data-agyplus-ext="sidebar-convo-monitor-row"]');
  if (bar && bar.getAttribute('data-agyplus-ver') !== 'v6') {
    bar.remove();
    bar = null;
  }
  if (!bar) {
    bar = document.createElement('div');
    bar.setAttribute('data-agyplus-ext', 'sidebar-convo-monitor-row');
    bar.setAttribute('data-agyplus-ignore', '1');
    bar.setAttribute('data-agyplus-ver', 'v6');
    bar.className = 'mt-1.5 select-none';
    bar.style.cssText =
      'display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-top:6px;user-select:none;-webkit-app-region:no-drag;pointer-events:auto;position:relative;z-index:20;';

    const createPill = (mode) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-agyplus-monitor-btn', mode);
      btn.setAttribute('aria-expanded', 'false');
      btn.className =
        'agy-button agy-button-custom inline-flex items-center justify-between h-7 min-w-0 px-2 rounded-lg border border-border bg-sidebar-muted hover:bg-sidebar-secondary text-xs text-secondary-foreground hover:text-foreground transition-colors cursor-pointer outline-none';
      btn.style.cssText =
        'height:28px;min-width:0;padding:0 7px;border-radius:8px;border:1px solid var(--border, rgba(148,163,184,0.22));display:inline-flex;align-items:center;justify-content:space-between;cursor:pointer;font-size:11.5px;-webkit-app-region:no-drag;pointer-events:auto;';

      const left = document.createElement('span');
      left.style.cssText =
        'display:inline-flex;align-items:center;gap:4px;min-width:0;overflow:hidden;';
      const iconSlot = document.createElement('span');
      iconSlot.setAttribute('data-agyplus-monitor-icon', mode);
      iconSlot.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;';
      const label = document.createElement('span');
      label.setAttribute('data-agyplus-monitor-label', mode);
      label.style.cssText =
        'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:400;';
      left.appendChild(iconSlot);
      left.appendChild(label);

      const count = document.createElement('span');
      count.setAttribute('data-agyplus-monitor-count', mode);
      count.style.cssText =
        'font-family:var(--font-mono, monospace);font-variant-numeric:tabular-nums;font-size:11px;font-weight:600;flex-shrink:0;margin-left:3px;';

      btn.appendChild(left);
      btn.appendChild(count);

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleSidebarMonitorPopover(bar, mode);
      });
      return btn;
    };

    bar.appendChild(createPill('running'));
    bar.appendChild(createPill('bgtask'));
    bar.appendChild(createPill('unread'));
    navItems.insertAdjacentElement('afterend', bar);
  }

  const { runningList, bgTaskList, unreadList, pendingList = [] } = collectSidebarMonitorData();
  const hasPendingUnread = pendingList.length > 0;
  const openPopover = document.querySelector('[data-agyplus-ext="sidebar-convo-monitor-popover"]');

  // Show 2 columns (Running / Unread) when bgTaskList is empty; expand to 3 columns only when background tasks exist
  const showBgPill = bgTaskList.length > 0 || (Boolean(openPopover) && activeSidebarMonitorTab === 'bgtask');
  const bgBtn = bar.querySelector('[data-agyplus-monitor-btn="bgtask"]');
  const nextGridCols = showBgPill ? '1fr 1fr 1fr' : '1fr 1fr';
  if (bar.style.gridTemplateColumns !== nextGridCols) {
    bar.style.gridTemplateColumns = nextGridCols;
  }
  if (bgBtn) {
    const nextBgDisp = showBgPill ? 'inline-flex' : 'none';
    if (bgBtn.style.display !== nextBgDisp) bgBtn.style.display = nextBgDisp;
  }

  const updatePillState = (mode, labelText, countVal, hasPending = false) => {
    const isAct = countVal > 0;
    const iconSlot = bar.querySelector(`[data-agyplus-monitor-icon="${mode}"]`);
    const labelEl = bar.querySelector(`[data-agyplus-monitor-label="${mode}"]`);
    const countEl = bar.querySelector(`[data-agyplus-monitor-count="${mode}"]`);
    if (labelEl && labelEl.textContent !== labelText) {
      labelEl.textContent = labelText;
    }
    if (countEl) {
      const nextStr = String(countVal);
      if (countEl.textContent !== nextStr) countEl.textContent = nextStr;
      countEl.style.opacity = isAct ? '1' : '0.45';
    }
    if (iconSlot) {
      const prevAct = iconSlot.getAttribute('data-agyplus-active');
      const nextAct = `${isAct ? '1' : '0'}:${isColorfulMonitorEnabled() ? '1' : '0'}:${hasPending ? '1' : '0'}`;
      if (prevAct !== nextAct || !iconSlot.firstChild) {
        iconSlot.setAttribute('data-agyplus-active', nextAct);
        iconSlot.textContent = '';
        iconSlot.appendChild(createNativeStatusIcon(mode, isAct, 13, hasPending));
      }
    }
  };

  updatePillState('running', effT('运行中', 'Working'), runningList.length, false);
  updatePillState('bgtask', effT('后台', 'Tasks'), bgTaskList.length, false);
  updatePillState('unread', effT('未读', 'Unread'), unreadList.length, hasPendingUnread);
  syncSidebarMonitorPillPressed(bar);

  const sig = computeMonitorSig(runningList, bgTaskList, unreadList);
  if (openPopover && openPopover.getAttribute('data-agyplus-sig') !== sig) {
    openPopover.setAttribute('data-agyplus-sig', sig);
    renderSidebarMonitorPopoverContent(openPopover, bar);
  }
};

ctx.createNativeStatusIcon = createNativeStatusIcon;
ctx.createPendingActionIcon = createPendingActionIcon;
ctx.collectSidebarMonitorData = collectSidebarMonitorData;
ctx.navigateToMonitorConversation = navigateToMonitorConversation;

const TASK_HEARTBEAT_STORAGE_KEY = 'agyplus.runningTasksHeartbeat.v1';
const INTERRUPTED_TASKS_STORAGE_KEY = 'agyplus.interruptedTasks.v1';
const PAGE_BOOT_ID =
  window.__AGYPLUS_BOOT_ID__ ||
  (window.__AGYPLUS_BOOT_ID__ = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`);

if (window.__AGYPLUS_PREV_BOOT_CHECKED__ !== PAGE_BOOT_ID) {
  window.__AGYPLUS_PREV_BOOT_CHECKED__ = PAGE_BOOT_ID;
  try {
    const rawHb = localStorage.getItem(TASK_HEARTBEAT_STORAGE_KEY);
    if (rawHb) {
      const parsedHb = JSON.parse(rawHb);
      if (
        parsedHb &&
        parsedHb.bootId &&
        parsedHb.bootId !== PAGE_BOOT_ID &&
        Array.isArray(parsedHb.items) &&
        parsedHb.items.length > 0 &&
        Date.now() - Number(parsedHb.savedAt || 0) < 12 * 3600 * 1000
      ) {
        window.__AGYPLUS_PREV_BOOT_SNAPSHOT__ = parsedHb.items;
      }
    }
  } catch {}
}

const liveObservedActiveTasks = window.__AGYPLUS_LIVE_ACTIVE_MAP__ || new Map();
window.__AGYPLUS_LIVE_ACTIVE_MAP__ = liveObservedActiveTasks;
let lastHeartbeatSig = '';
let interruptedCardCollapsed = false;

function readStoredInterruptedTasks() {
  try {
    const raw = localStorage.getItem(INTERRUPTED_TASKS_STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    const cutoff = Date.now() - 24 * 3600 * 1000;
    return arr.filter((it) => it && it.cid && Number(it.interruptedAt || 0) > cutoff);
  } catch {
    return [];
  }
}

function writeStoredInterruptedTasks(list) {
  try {
    const clean = Array.isArray(list) ? list.slice(0, 12) : [];
    if (clean.length === 0) {
      localStorage.removeItem(INTERRUPTED_TASKS_STORAGE_KEY);
    } else {
      localStorage.setItem(INTERRUPTED_TASKS_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {}
}

ctx.getInterruptedTasks = readStoredInterruptedTasks;

ctx.recordInterruptedTasks = function recordInterruptedTasks(items, reason = 'restart') {
  if (!Array.isArray(items) || items.length === 0) return;
  const existing = readStoredInterruptedTasks();
  const byCid = new Map(existing.map((it) => [it.cid, it]));
  const now = Date.now();
  for (const it of items) {
    if (!it || !it.cid) continue;
    byCid.set(it.cid, {
      cid: it.cid,
      title: it.title || effT('未命名会话', 'Untitled Conversation'),
      projectId: it.projectId || null,
      projectName: it.projectName || effT('独立会话', 'Standalone'),
      statusLabel: it.statusLabel || effT('运行中', 'Working'),
      reason,
      interruptedAt: now
    });
  }
  const merged = [...byCid.values()].sort((a, b) => (b.interruptedAt || 0) - (a.interruptedAt || 0));
  writeStoredInterruptedTasks(merged);
  interruptedCardCollapsed = false;
  ctx.syncInterruptedTasksCard();
};

ctx.dismissInterruptedTask = function dismissInterruptedTask(cid) {
  if (!cid) return;
  const next = readStoredInterruptedTasks().filter((it) => it.cid !== cid);
  writeStoredInterruptedTasks(next);
  ctx.syncInterruptedTasksCard();
};

ctx.clearAllInterruptedTasks = function clearAllInterruptedTasks() {
  writeStoredInterruptedTasks([]);
  ctx.syncInterruptedTasksCard();
};

ctx.resumeConversationWithPrompt = function resumeConversationWithPrompt(
  cid,
  projectId,
  customPrompt,
  options = {}
) {
  if (!cid) return;
  const shouldAutoSend = options.autoSend !== false;
  ctx.dismissInterruptedTask(cid);
  navigateToMonitorConversation(cid, projectId);

  const resumeText =
    customPrompt ||
    effT(
      '请检查刚才中断前的执行进度，继续完成未跑完的任务。',
      'Please check the progress before interruption and continue completing the unfinished task.'
    );

  let attempts = 0;
  const pollTimer = setInterval(() => {
    attempts += 1;
    const matchedRoute = getCurrentConvoKey() === cid;
    const card = resolveActiveComposerCard();
    const ed = card ? card.querySelector('[data-lexical-editor="true"]') : null;
    if ((matchedRoute && ed) || attempts >= 18) {
      clearInterval(pollTimer);
      if (!card || !ed) return;
      if (card.querySelector('[data-testid="input-cancel-button"]')) {
        ed.focus();
        return;
      }
      const existingText = readPlainComposerText(ed);
      if (existingText.length > 0) {
        if (!shouldAutoSend && typeof ctx.insertPromptIntoActiveComposer === 'function') {
          ctx.insertPromptIntoActiveComposer(resumeText, { append: true, cardEl: card });
        }
        ed.focus();
        return;
      }
      if (restoreQueueItemIntoComposer(ed, { text: resumeText })) {
        if (shouldAutoSend) {
          setTimeout(() => {
            const sendBtn = card.querySelector('.agy-send-button:not(:disabled)');
            if (sendBtn) {
              sendBtn.click();
            } else {
              ed.focus();
            }
          }, 180);
        } else {
          ed.focus();
        }
      }
    }
  }, 160);
};

ctx.syncInterruptedTasksCard = function syncInterruptedTasksCard() {
  const existingCard = document.querySelector('[data-agyplus-ext="interrupted-tasks-card"]');
  if (ctx.hostMode === 'web' || ctx.state.nativePreviewMode) {
    if (existingCard) existingCard.remove();
    return;
  }

  const items = readStoredInterruptedTasks();
  if (items.length === 0) {
    if (existingCard) existingCard.remove();
    return;
  }

  const isColorful = isEffColorful();
  const quickTools = document.querySelector(`[data-agyplus-ext="${CONVO_TOOLS_ATTR}"]`);
  const safeTopPx =
    quickTools && typeof quickTools.getBoundingClientRect === 'function'
      ? Math.max(56, Math.round(quickTools.getBoundingClientRect().bottom + 10))
      : 56;

  const sig = `${ctx.state.language}|${effColorMode()}|${safeTopPx}|${
    interruptedCardCollapsed ? '1' : '0'
  }|${items.map((x) => `${x.cid}:${x.title}:${x.reason || ''}`).join(',')}`;
  if (existingCard && existingCard.getAttribute('data-agyplus-sig') === sig) {
    return;
  }

  const card = existingCard || document.createElement('div');
  card.setAttribute('data-agyplus-ext', 'interrupted-tasks-card');
  card.setAttribute('data-agyplus-ignore', '1');
  card.setAttribute('data-browser-occluder', 'true');
  card.setAttribute('translate', 'no');
  card.setAttribute('data-agyplus-sig', sig);
  card.className = 'bg-background text-foreground border border-border shadow-2xl select-none';
  card.style.cssText = [
    'position:fixed',
    `top:${safeTopPx}px`,
    'right:18px',
    `width:${interruptedCardCollapsed ? '248px' : 'min(392px, calc(100vw - 36px))'}`,
    `max-height:calc(100vh - ${safeTopPx + 20}px)`,
    'z-index:2147483644',
    'background-color:var(--background, #18181b)',
    'color:var(--foreground, #f4f4f5)',
    `border:1px solid ${isColorful ? EFF_TONE.warningBorder : 'var(--border, rgba(148,163,184,0.28))'}`,
    'border-radius:12px',
    `box-shadow:${EFF_TONE.shadowPop}`,
    'overflow:hidden',
    'user-select:none',
    '-webkit-app-region:no-drag',
    'pointer-events:auto',
    'display:flex',
    'flex-direction:column'
  ].join(';');
  card.textContent = '';

  const header = document.createElement('div');
  header.style.cssText = [
    'padding:8px 11px',
    'display:flex',
    'align-items:center',
    'justify-content:space-between',
    'gap:8px',
    `background:${isColorful ? EFF_TONE.warningBg : 'var(--secondary, rgba(148,163,184,0.08))'}`,
    `border-bottom:${
      interruptedCardCollapsed ? 'none' : '1px solid var(--border, rgba(148,163,184,0.2))'
    }`,
    'flex-shrink:0'
  ].join(';');

  const hLeft = document.createElement('button');
  hLeft.type = 'button';
  hLeft.style.cssText =
    'display:inline-flex;align-items:center;gap:6px;min-width:0;border:none;background:transparent;padding:0;cursor:pointer;color:var(--foreground, #f4f4f5);text-align:left;outline:none;';
  const dot = document.createElement('span');
  dot.style.cssText = isColorful
    ? `width:7px;height:7px;border-radius:9999px;background:${EFF_TONE.warning};flex-shrink:0;`
    : 'width:7px;height:7px;border-radius:9999px;background:var(--foreground, currentColor);opacity:0.72;flex-shrink:0;';
  const hTitle = document.createElement('span');
  hTitle.style.cssText =
    'font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
  hTitle.textContent = effT(
    `未跑完任务恢复 (${items.length})`,
    `Interrupted Tasks (${items.length})`
  );
  hLeft.appendChild(dot);
  hLeft.appendChild(hTitle);
  hLeft.addEventListener('click', () => {
    interruptedCardCollapsed = !interruptedCardCollapsed;
    card.removeAttribute('data-agyplus-sig');
    ctx.syncInterruptedTasksCard();
  });

  const hRight = document.createElement('div');
  hRight.style.cssText = 'display:inline-flex;align-items:center;gap:4px;flex-shrink:0;';

  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.setAttribute('data-agyplus-role', 'interrupted-toggle-btn');
  applyEffTooltip(
    toggleBtn,
    interruptedCardCollapsed ? effT('展开列表', 'Expand') : effT('收起卡片', 'Minimize')
  );
  toggleBtn.style.cssText =
    'width:22px;height:22px;border-radius:6px;border:none;background:transparent;color:var(--muted-foreground, #a1a1aa);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0;outline:none;transition:background 120ms ease, color 120ms ease;';
  toggleBtn.innerHTML = interruptedCardCollapsed ? EFF_ICONS.chevronDown : EFF_ICONS.chevronUp;
  toggleBtn.addEventListener('mouseenter', () => {
    toggleBtn.style.background = 'var(--secondary, rgba(148,163,184,0.14))';
    toggleBtn.style.color = 'var(--foreground, #f4f4f5)';
  });
  toggleBtn.addEventListener('mouseleave', () => {
    toggleBtn.style.background = 'transparent';
    toggleBtn.style.color = 'var(--muted-foreground, #a1a1aa)';
  });
  toggleBtn.addEventListener('click', () => {
    interruptedCardCollapsed = !interruptedCardCollapsed;
    card.removeAttribute('data-agyplus-sig');
    ctx.syncInterruptedTasksCard();
  });

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.setAttribute('data-agyplus-role', 'interrupted-clear-all-btn');
  applyEffTooltip(clearBtn, effT('忽略全部提醒', 'Dismiss all'));
  clearBtn.style.cssText =
    'height:22px;padding:0 6px;border-radius:6px;border:none;background:transparent;color:var(--muted-foreground, #a1a1aa);font-size:11px;cursor:pointer;outline:none;transition:background 120ms ease, color 120ms ease;';
  clearBtn.textContent = effT('忽略', 'Clear');
  clearBtn.addEventListener('mouseenter', () => {
    clearBtn.style.background = 'var(--secondary, rgba(148,163,184,0.14))';
    clearBtn.style.color = 'var(--foreground, #f4f4f5)';
  });
  clearBtn.addEventListener('mouseleave', () => {
    clearBtn.style.background = 'transparent';
    clearBtn.style.color = 'var(--muted-foreground, #a1a1aa)';
  });
  clearBtn.addEventListener('click', () => {
    ctx.clearAllInterruptedTasks();
  });

  hRight.appendChild(toggleBtn);
  hRight.appendChild(clearBtn);
  header.appendChild(hLeft);
  header.appendChild(hRight);
  card.appendChild(header);

  if (!interruptedCardCollapsed) {
    const listEl = document.createElement('div');
    listEl.style.cssText =
      'max-height:224px;overflow-y:auto;padding:6px 8px;display:flex;flex-direction:column;gap:5px;';

    for (const it of items) {
      const row = document.createElement('div');
      row.style.cssText =
        'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:8px;border:1px solid var(--border, rgba(148,163,184,0.18));background:rgba(148,163,184,0.04);';

      const info = document.createElement('div');
      info.style.cssText = 'min-width:0;flex:1;display:flex;flex-direction:column;gap:2px;';

      const tEl = document.createElement('div');
      tEl.style.cssText =
        'font-size:12px;font-weight:500;color:var(--foreground, #f4f4f5);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
      tEl.textContent = it.title;
      tEl.title = it.title;

      const sEl = document.createElement('div');
      sEl.style.cssText =
        'font-size:10.5px;color:var(--muted-foreground, #a1a1aa);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
      sEl.textContent = `${it.projectName} · ${it.statusLabel || effT('已中断', 'Stopped')}`;

      info.appendChild(tEl);
      info.appendChild(sEl);

      const acts = document.createElement('div');
      acts.style.cssText = 'display:inline-flex;align-items:center;gap:4px;flex-shrink:0;';

      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.setAttribute('data-agyplus-role', 'interrupted-open-btn');
      applyEffTooltip(openBtn, effT('定位打开该会话', 'Open this conversation'));
      openBtn.style.cssText =
        'height:24px;padding:0 7px;border-radius:6px;border:1px solid var(--border, rgba(148,163,184,0.24));background:transparent;color:var(--muted-foreground, #a1a1aa);font-size:11px;cursor:pointer;white-space:nowrap;outline:none;transition:background 120ms ease, color 120ms ease;';
      openBtn.textContent = effT('查看', 'Open');
      openBtn.addEventListener('mouseenter', () => {
        openBtn.style.background = 'var(--secondary, rgba(148,163,184,0.14))';
        openBtn.style.color = 'var(--foreground, #f4f4f5)';
      });
      openBtn.addEventListener('mouseleave', () => {
        openBtn.style.background = 'transparent';
        openBtn.style.color = 'var(--muted-foreground, #a1a1aa)';
      });
      openBtn.addEventListener('click', () => {
        navigateToMonitorConversation(it.cid, it.projectId);
      });

      const fillBtn = document.createElement('button');
      fillBtn.type = 'button';
      fillBtn.setAttribute('data-agyplus-role', 'interrupted-fill-btn');
      applyEffTooltip(
        fillBtn,
        effT('填入续跑提示词到输入框（不自动发送，可先审阅修改）', 'Insert resume prompt into composer without auto-sending')
      );
      fillBtn.style.cssText =
        'height:24px;padding:0 7px;border-radius:6px;border:1px solid var(--border, rgba(148,163,184,0.28));background:var(--secondary, rgba(148,163,184,0.14));color:var(--foreground, #f4f4f5);font-size:11px;font-weight:500;cursor:pointer;white-space:nowrap;outline:none;transition:opacity 120ms ease;';
      fillBtn.textContent = effT('填入', 'Fill');
      fillBtn.addEventListener('click', () => {
        ctx.resumeConversationWithPrompt(it.cid, it.projectId, undefined, { autoSend: false });
      });

      const resumeBtn = document.createElement('button');
      resumeBtn.type = 'button';
      resumeBtn.setAttribute('data-agyplus-role', 'interrupted-resume-btn');
      applyEffTooltip(
        resumeBtn,
        effT('填入续跑指令并立即发送继续执行', 'Insert resume prompt and send immediately')
      );
      resumeBtn.style.cssText = isColorful
        ? `height:24px;padding:0 8px;border-radius:6px;border:1px solid ${EFF_TONE.accentBorder};background:${EFF_TONE.accentBg};color:${EFF_TONE.accent};font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap;outline:none;`
        : 'height:24px;padding:0 8px;border-radius:6px;border:1px solid var(--border, rgba(148,163,184,0.34));background:var(--secondary, rgba(148,163,184,0.22));color:var(--foreground, #f4f4f5);font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap;outline:none;';
      resumeBtn.textContent = effT('立即续跑', 'Resume');
      resumeBtn.addEventListener('click', () => {
        ctx.resumeConversationWithPrompt(it.cid, it.projectId, undefined, { autoSend: true });
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.setAttribute('data-agyplus-role', 'interrupted-dismiss-btn');
      applyEffTooltip(delBtn, effT('忽略此条提醒', 'Dismiss this item'));
      delBtn.style.cssText =
        'width:22px;height:24px;border:none;border-radius:6px;background:transparent;color:var(--muted-foreground, #a1a1aa);cursor:pointer;padding:0;display:inline-flex;align-items:center;justify-content:center;outline:none;transition:background 120ms ease, color 120ms ease;';
      delBtn.innerHTML = EFF_ICONS.close;
      delBtn.addEventListener('mouseenter', () => {
        delBtn.style.background = 'var(--secondary, rgba(148,163,184,0.14))';
        delBtn.style.color = 'var(--foreground, #f4f4f5)';
      });
      delBtn.addEventListener('mouseleave', () => {
        delBtn.style.background = 'transparent';
        delBtn.style.color = 'var(--muted-foreground, #a1a1aa)';
      });
      delBtn.addEventListener('click', () => {
        ctx.dismissInterruptedTask(it.cid);
      });

      acts.appendChild(openBtn);
      acts.appendChild(fillBtn);
      acts.appendChild(resumeBtn);
      acts.appendChild(delBtn);

      row.appendChild(info);
      row.appendChild(acts);
      listEl.appendChild(row);
    }
    card.appendChild(listEl);
  }

  if (!existingCard) {
    document.body.appendChild(card);
  }
};

function syncRunningTasksPersistence() {
  if (ctx.hostMode === 'web') return;
  let st = null;
  try {
    const { store } = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : {};
    if (store && typeof store.getState === 'function') st = store.getState();
  } catch {}
  const summaries = (st && st.trajectorySummaries && st.trajectorySummaries.summaries) || null;
  if (!summaries || Object.keys(summaries).length === 0) {
    return;
  }

  const { runningList, bgTaskList, pendingList = [] } = collectSidebarMonitorData();
  const activeItems = [...runningList, ...bgTaskList, ...pendingList];
  const activeCids = new Set(activeItems.map((it) => it.cid));

  // 1. Auto-clear interrupted reminders once a conversation starts running again
  if (activeCids.size > 0) {
    const stored = readStoredInterruptedTasks();
    if (stored.some((it) => activeCids.has(it.cid))) {
      writeStoredInterruptedTasks(stored.filter((it) => !activeCids.has(it.cid)));
    }
  }

  // 2. Reconcile previous window/app boot snapshot once Redux summaries are hydrated
  if (Array.isArray(window.__AGYPLUS_PREV_BOOT_SNAPSHOT__)) {
    const prevBootItems = window.__AGYPLUS_PREV_BOOT_SNAPSHOT__;
    window.__AGYPLUS_PREV_BOOT_SNAPSHOT__ = null;
    const newlyInterrupted = prevBootItems.filter((it) => {
      if (!it || !it.cid || activeCids.has(it.cid)) return false;
      const sum = summaries[it.cid];
      if (sum && sum.annotations && sum.annotations.archived) return false;
      return true;
    });
    if (newlyInterrupted.length > 0) {
      ctx.recordInterruptedTasks(newlyInterrupted, 'restart');
    }
  }

  // 3. Detect tasks killed mid-flight during live session (e.g. server crash/restart)
  const killedMidFlight = [];
  for (const [cid, prevItem] of liveObservedActiveTasks.entries()) {
    if (!activeCids.has(cid)) {
      const sum = summaries[cid];
      if (sum && sum.killed) {
        killedMidFlight.push(prevItem);
      }
      liveObservedActiveTasks.delete(cid);
    }
  }
  for (const it of activeItems) {
    liveObservedActiveTasks.set(it.cid, it);
  }
  if (killedMidFlight.length > 0) {
    ctx.recordInterruptedTasks(killedMidFlight, 'killed');
  }

  // 4. Persist lightweight heartbeat for crash/restart recovery
  const nextHbSig = activeItems.map((it) => `${it.cid}:${it.statusLabel}`).join('|');
  if (nextHbSig !== lastHeartbeatSig || activeItems.length > 0) {
    lastHeartbeatSig = nextHbSig;
    try {
      localStorage.setItem(
        TASK_HEARTBEAT_STORAGE_KEY,
        JSON.stringify({
          bootId: PAGE_BOOT_ID,
          savedAt: Date.now(),
          items: activeItems.slice(0, 12).map((it) => ({
            cid: it.cid,
            title: it.title,
            projectId: it.projectId,
            projectName: it.projectName,
            statusLabel: it.statusLabel
          }))
        })
      );
    } catch {}
  }

  ctx.syncInterruptedTasksCard();
}

const CODE_EXT_MAP = {
  js: 'js',
  javascript: 'js',
  mjs: 'mjs',
  cjs: 'cjs',
  ts: 'ts',
  typescript: 'ts',
  tsx: 'tsx',
  jsx: 'jsx',
  py: 'py',
  python: 'py',
  sh: 'sh',
  bash: 'sh',
  zsh: 'sh',
  shell: 'sh',
  ps1: 'ps1',
  powershell: 'ps1',
  pwsh: 'ps1',
  cmd: 'bat',
  bat: 'bat',
  batch: 'bat',
  json: 'json',
  jsonc: 'json',
  html: 'html',
  xml: 'xml',
  svg: 'svg',
  css: 'css',
  scss: 'scss',
  less: 'less',
  sql: 'sql',
  go: 'go',
  golang: 'go',
  rs: 'rs',
  rust: 'rs',
  java: 'java',
  kt: 'kt',
  kotlin: 'kt',
  cpp: 'cpp',
  'c++': 'cpp',
  c: 'c',
  cs: 'cs',
  csharp: 'cs',
  rb: 'rb',
  ruby: 'rb',
  php: 'php',
  swift: 'swift',
  yaml: 'yml',
  yml: 'yml',
  toml: 'toml',
  ini: 'ini',
  md: 'md',
  markdown: 'md',
  dockerfile: 'Dockerfile'
};

const CODE_DOWNLOAD_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;
function getCodeCheckSvg() {
  const strokeColor = isEffColorful() ? EFF_TONE.success : 'var(--foreground, currentColor)';
  return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5"><polyline points="20 6 9 17 4 12"/></svg>`;
}
const CODE_COLLAPSE_UP_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5"><polyline points="18 15 12 9 6 15"/></svg>`;
const CODE_EXPAND_DOWN_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5"><polyline points="6 9 12 15 18 9"/></svg>`;

function computeCodeLineCount(codeText) {
  if (!codeText) return 0;
  return codeText.replace(/\r?\n$/, '').split(/\r?\n/).length;
}

ctx.syncCodeBlockActionBars = function syncCodeBlockActionBars() {
  if (ctx.state.nativePreviewMode || ctx.state.codeBlockActionsEnabled === false) {
    document
      .querySelectorAll(
        '[data-agyplus-ext="code-line-badge"], [data-agyplus-ext="code-download-btn"], [data-agyplus-ext="code-collapse-btn"]'
      )
      .forEach((el) => el.remove());
    document.querySelectorAll('[data-agyplus-code-collapsed="1"]').forEach((box) => {
      box.removeAttribute('data-agyplus-code-collapsed');
      delete box.__agyplusCodeMeta;
      const header = box.firstElementChild;
      if (header) header.style.borderBottomColor = '';
      Array.from(box.children)
        .slice(1)
        .forEach((child) => {
          child.style.display = '';
        });
    });
    return;
  }

  const langNow = ctx.state.language || 'zh-CN';
  const colorNow = effColorMode();
  const boxes = document.querySelectorAll('pre > div.rounded-xl.bg-muted.border');
  for (const box of boxes) {
    const headerBar = box.firstElementChild;
    if (!headerBar || headerBar.children.length < 2) continue;
    const copyBtn = headerBar.querySelector('button[aria-label*="Copy"], button[aria-label*="复制"]');
    if (!copyBtn) continue;

    const langSlot = headerBar.firstElementChild;
    const btnGroup = headerBar.lastElementChild;
    const bodyChildren = Array.from(box.children).slice(1);
    if (!langSlot || !btnGroup || bodyChildren.length === 0) continue;

    let rawLang = langSlot.getAttribute('data-agyplus-orig-lang');
    if (rawLang === null) {
      rawLang = String(langSlot.textContent || '').trim();
      langSlot.setAttribute('data-agyplus-orig-lang', rawLang);
    }

    const isCollapsed = box.getAttribute('data-agyplus-code-collapsed') === '1';

    // Zero-reflow textContent length + edge signature caching
    let totalLen = 0;
    let firstTail = '';
    let lastTail = '';
    const textChunks = [];
    for (let i = 0; i < bodyChildren.length; i++) {
      const txt = bodyChildren[i].textContent || '';
      textChunks.push(txt);
      totalLen += txt.length;
      if (i === 0) firstTail = txt.slice(0, 20);
      if (i === bodyChildren.length - 1) lastTail = txt.slice(-20);
    }
    const contentSig = `${bodyChildren.length}:${totalLen}:${firstTail}:${lastTail}`;
    const fullSig = `${contentSig}|${isCollapsed ? '1' : '0'}|${langNow}|${colorNow}`;

    let badge = langSlot.querySelector('[data-agyplus-ext="code-line-badge"]');
    let dlBtn = btnGroup.querySelector('[data-agyplus-ext="code-download-btn"]');
    let foldBtn = btnGroup.querySelector('[data-agyplus-ext="code-collapse-btn"]');

    const cachedMeta = box.__agyplusCodeMeta;
    if (cachedMeta && cachedMeta.fullSig === fullSig && badge && dlBtn && foldBtn) {
      continue;
    }

    let lineCount = 0;
    if (cachedMeta && cachedMeta.contentSig === contentSig && typeof cachedMeta.lineCount === 'number') {
      lineCount = cachedMeta.lineCount;
    } else {
      const rawCode = textChunks.join('\n');
      lineCount = computeCodeLineCount(rawCode);
    }
    box.__agyplusCodeMeta = { contentSig, fullSig, lineCount };

    if (langSlot.style.minWidth !== '0px') langSlot.style.minWidth = '0px';
    if (langSlot.style.overflow !== 'hidden') langSlot.style.overflow = 'hidden';
    if (langSlot.style.display !== 'inline-flex') langSlot.style.display = 'inline-flex';
    if (langSlot.style.alignItems !== 'center') langSlot.style.alignItems = 'center';

    if (btnGroup.style.display !== 'inline-flex') btnGroup.style.display = 'inline-flex';
    if (btnGroup.style.alignItems !== 'center') btnGroup.style.alignItems = 'center';
    if (btnGroup.style.gap !== '4px') btnGroup.style.gap = '4px';
    if (btnGroup.style.flexShrink !== '0') btnGroup.style.flexShrink = '0';

    if (!badge) {
      badge = document.createElement('span');
      badge.setAttribute('data-agyplus-ext', 'code-line-badge');
      badge.setAttribute('data-agyplus-ignore', '1');
      badge.setAttribute('translate', 'no');
      badge.className = 'shrink-0';
      badge.style.cssText =
        'display:inline-flex;align-items:center;gap:5px;flex-shrink:0;white-space:nowrap;font-size:11px;opacity:0.74;font-family:var(--font-mono,monospace);margin-left:6px;user-select:none;';
      langSlot.appendChild(badge);
    }

    const lineText = `· ${lineCount} ${effT('行', 'lines')}`;
    const badgeStateKey = `${lineText}|${isCollapsed ? '1' : '0'}`;
    if (badge.getAttribute('data-agyplus-badge-sig') !== badgeStateKey) {
      badge.setAttribute('data-agyplus-badge-sig', badgeStateKey);
      badge.textContent = '';
      const countSpan = document.createElement('span');
      countSpan.textContent = lineText;
      badge.appendChild(countSpan);
      if (isCollapsed) {
        const foldedTag = document.createElement('span');
        foldedTag.setAttribute('data-agyplus-role', 'code-folded-tag');
        foldedTag.style.cssText =
          'display:inline-flex;align-items:center;padding:0 6px;height:16px;border-radius:9999px;font-size:10px;font-weight:500;background:var(--secondary, rgba(148,163,184,0.18));color:var(--muted-foreground, currentColor);border:1px solid var(--border, rgba(148,163,184,0.26));';
        foldedTag.textContent = effT('已折叠', 'Folded');
        badge.appendChild(foldedTag);
      }
    }

    const dlTip = effT('保存代码为文件', 'Save code as file');
    if (!dlBtn) {
      dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.setAttribute('data-agyplus-ext', 'code-download-btn');
      dlBtn.setAttribute('data-agyplus-ignore', '1');
      dlBtn.className =
        'appearance-none bg-transparent border-0 p-0 cursor-pointer text-secondary-foreground hover:text-foreground hover:bg-secondary rounded-md transition-colors inline-flex items-center justify-center shrink-0';
      dlBtn.style.cssText = 'width:24px;height:24px;border-radius:6px;';
      dlBtn.innerHTML = CODE_DOWNLOAD_SVG;
      dlBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const codeNow = Array.from(box.children)
          .slice(1)
          .map((el) => el.textContent || '')
          .join('\n');
        const liveLineCount = computeCodeLineCount(codeNow);
        const langKey = String(langSlot.getAttribute('data-agyplus-orig-lang') || 'text')
          .trim()
          .toLowerCase();
        const ext = CODE_EXT_MAP[langKey] || 'txt';
        const safePrefix = (langKey.replace(/[^a-z0-9_-]/g, '') || 'snippet').slice(0, 16);
        const filename = ext === 'Dockerfile' ? 'Dockerfile' : `${safePrefix}-${liveLineCount}L.${ext}`;
        const blob = new Blob([codeNow], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        dlBtn.innerHTML = getCodeCheckSvg();
        setTimeout(() => {
          if (dlBtn.isConnected) dlBtn.innerHTML = CODE_DOWNLOAD_SVG;
        }, 1400);
      });
      btnGroup.insertBefore(dlBtn, btnGroup.firstElementChild);
    }
    applyEffTooltip(dlBtn, dlTip);

    const foldTip = isCollapsed
      ? effT('展开代码块', 'Expand code block')
      : effT('折叠代码块', 'Collapse code block');
    if (!foldBtn) {
      foldBtn = document.createElement('button');
      foldBtn.type = 'button';
      foldBtn.setAttribute('data-agyplus-ext', 'code-collapse-btn');
      foldBtn.setAttribute('data-agyplus-ignore', '1');
      foldBtn.className =
        'appearance-none bg-transparent border-0 p-0 cursor-pointer text-secondary-foreground hover:text-foreground hover:bg-secondary rounded-md transition-colors inline-flex items-center justify-center shrink-0';
      foldBtn.style.cssText = 'width:24px;height:24px;border-radius:6px;';
      foldBtn.innerHTML = isCollapsed ? CODE_EXPAND_DOWN_SVG : CODE_COLLAPSE_UP_SVG;
      foldBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const nowCollapsed = box.getAttribute('data-agyplus-code-collapsed') !== '1';
        if (nowCollapsed) {
          box.setAttribute('data-agyplus-code-collapsed', '1');
          headerBar.style.borderBottomColor = 'transparent';
          Array.from(box.children)
            .slice(1)
            .forEach((c) => {
              c.style.display = 'none';
            });
          foldBtn.innerHTML = CODE_EXPAND_DOWN_SVG;
        } else {
          box.removeAttribute('data-agyplus-code-collapsed');
          headerBar.style.borderBottomColor = '';
          Array.from(box.children)
            .slice(1)
            .forEach((c) => {
              c.style.display = '';
            });
          foldBtn.innerHTML = CODE_COLLAPSE_UP_SVG;
        }
        delete box.__agyplusCodeMeta;
        ctx.syncCodeBlockActionBars();
      });
      btnGroup.appendChild(foldBtn);
    }
    const nextFoldIcon = isCollapsed ? CODE_EXPAND_DOWN_SVG : CODE_COLLAPSE_UP_SVG;
    if (foldBtn.getAttribute('data-agyplus-fold-state') !== (isCollapsed ? '1' : '0')) {
      foldBtn.setAttribute('data-agyplus-fold-state', isCollapsed ? '1' : '0');
      foldBtn.innerHTML = nextFoldIcon;
    }
    foldBtn.setAttribute('aria-expanded', isCollapsed ? 'false' : 'true');
    applyEffTooltip(foldBtn, foldTip);
  }
};

const HIDDEN_PROJ_EYE_OFF_SVG =
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
const HIDDEN_PROJ_EYE_SVG =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
const HIDDEN_PROJ_FOLDER_SVG =
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>';

function closeHiddenProjectsPopover() {
  document
    .querySelectorAll('[data-agyplus-ext="hidden-projects-popover"]')
    .forEach((el) => el.remove());
  if (window.__AGYPLUS_HIDDEN_PROJECTS_DOC_CLICK__) {
    document.removeEventListener('mousedown', window.__AGYPLUS_HIDDEN_PROJECTS_DOC_CLICK__, true);
    delete window.__AGYPLUS_HIDDEN_PROJECTS_DOC_CLICK__;
  }
  const triggerBtn = document.querySelector('[data-agyplus-ext="sidebar-hidden-projects-btn"]');
  if (triggerBtn) {
    triggerBtn.setAttribute('aria-expanded', 'false');
    triggerBtn.style.opacity = '0.82';
  }
}
ctx.closeHiddenProjectsPopover = closeHiddenProjectsPopover;

function positionHiddenProjectsPopover(popover, anchorBtn) {
  if (!popover || !anchorBtn || typeof anchorBtn.getBoundingClientRect !== 'function') return;
  const rect = anchorBtn.getBoundingClientRect();
  const vw = window.innerWidth || 1024;
  const vh = window.innerHeight || 768;
  const popWidth = Math.min(252, Math.max(210, vw - 16));
  popover.style.width = `${popWidth}px`;

  const secHeader = anchorBtn.closest('[data-testid="section-header"]');
  const secRect =
    secHeader && typeof secHeader.getBoundingClientRect === 'function'
      ? secHeader.getBoundingClientRect()
      : rect;

  let left = secRect.left;
  if (left + popWidth > vw - 8) left = rect.right - popWidth;
  left = Math.max(8, Math.min(vw - popWidth - 8, left));

  const estHeight = Math.min(340, popover.offsetHeight || 220);
  let top = rect.bottom + 6;
  if (top + estHeight > vh - 10) {
    const flippedTop = rect.top - estHeight - 6;
    top = flippedTop >= 10 ? flippedTop : Math.max(10, vh - estHeight - 10);
  }
  popover.style.left = `${Math.round(left)}px`;
  popover.style.top = `${Math.round(top)}px`;
}

function renderHiddenProjectsPopoverContent(popover, anchorBtn) {
  const prevList = popover.querySelector('[data-agyplus-role="hidden-projects-list"]');
  const prevScrollTop = prevList ? prevList.scrollTop : 0;
  const hiddenList =
    typeof ctx.getHiddenProjectsList === 'function' ? ctx.getHiddenProjectsList() : [];

  if (hiddenList.length === 0) {
    closeHiddenProjectsPopover();
    return;
  }

  popover.innerHTML = '';

  const header = document.createElement('div');
  header.style.cssText =
    'padding:8px 10px;border-bottom:1px solid var(--border, rgba(148,163,184,0.2));display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0;';

  const titleWrap = document.createElement('div');
  titleWrap.style.cssText =
    'display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--foreground, #f4f4f5);min-width:0;';
  titleWrap.innerHTML = `${HIDDEN_PROJ_EYE_OFF_SVG}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${effT(
    `已隐藏项目 (${hiddenList.length})`,
    `Hidden Projects (${hiddenList.length})`
  )}</span>`;
  header.appendChild(titleWrap);

  const showAllBtn = document.createElement('button');
  showAllBtn.type = 'button';
  showAllBtn.setAttribute('data-agyplus-role', 'hidden-projects-show-all-btn');
  showAllBtn.style.cssText =
    'height:22px;padding:0 7px;border-radius:6px;border:none;background:transparent;color:var(--muted-foreground, #a1a1aa);font-size:11px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;flex-shrink:0;transition:background 120ms ease,color 120ms ease;';
  showAllBtn.textContent = effT('全部显示', 'Show All');
  showAllBtn.addEventListener('mouseenter', () => {
    showAllBtn.style.background = 'var(--sidebar-muted, rgba(148,163,184,0.14))';
    showAllBtn.style.color = 'var(--foreground, #f4f4f5)';
  });
  showAllBtn.addEventListener('mouseleave', () => {
    showAllBtn.style.background = 'transparent';
    showAllBtn.style.color = 'var(--muted-foreground, #a1a1aa)';
  });
  showAllBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    closeHiddenProjectsPopover();
    if (typeof ctx.unhideAllProjects === 'function') {
      ctx.unhideAllProjects();
    }
  });
  header.appendChild(showAllBtn);
  popover.appendChild(header);

  const listWrap = document.createElement('div');
  listWrap.setAttribute('data-agyplus-role', 'hidden-projects-list');
  listWrap.style.cssText =
    'max-height:260px;overflow-y:auto;padding:4px;display:flex;flex-direction:column;gap:2px;';

  for (const proj of hiddenList) {
    const row = document.createElement('div');
    row.setAttribute('data-agyplus-hidden-project-id', proj.id);
    row.style.cssText =
      'min-height:30px;padding:4px 6px;border-radius:7px;display:flex;align-items:center;justify-content:space-between;gap:8px;transition:background 120ms ease;';
    row.addEventListener('mouseenter', () => {
      row.style.background = 'var(--sidebar-muted, rgba(148,163,184,0.12))';
    });
    row.addEventListener('mouseleave', () => {
      row.style.background = 'transparent';
    });

    const left = document.createElement('div');
    left.style.cssText =
      'display:flex;align-items:center;gap:6px;min-width:0;flex:1;color:var(--foreground, #f4f4f5);';

    const iconEl = document.createElement('span');
    iconEl.style.cssText =
      'display:inline-flex;align-items:center;justify-content:center;color:var(--muted-foreground, #a1a1aa);flex-shrink:0;';
    iconEl.innerHTML = HIDDEN_PROJ_FOLDER_SVG;
    left.appendChild(iconEl);

    const nameEl = document.createElement('span');
    nameEl.style.cssText =
      'font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1;';
    nameEl.textContent = proj.label || proj.id;
    if (proj.folderPath) {
      applyEffTooltip(nameEl, proj.folderPath);
    }
    left.appendChild(nameEl);

    if (proj.count > 0) {
      const cntEl = document.createElement('span');
      cntEl.style.cssText =
        'font-size:10.5px;font-family:var(--font-mono, monospace);font-variant-numeric:tabular-nums;color:var(--muted-foreground, #a1a1aa);flex-shrink:0;opacity:0.8;';
      cntEl.textContent = String(proj.count);
      left.appendChild(cntEl);
    }

    const restoreBtn = document.createElement('button');
    restoreBtn.type = 'button';
    restoreBtn.setAttribute('data-agyplus-role', 'hidden-project-unhide-btn');
    restoreBtn.setAttribute('aria-label', effT(`显示项目 ${proj.label || proj.id}`, `Show project ${proj.label || proj.id}`));
    restoreBtn.style.cssText =
      'height:22px;padding:0 7px;border-radius:6px;border:1px solid var(--border, rgba(148,163,184,0.22));background:transparent;color:var(--secondary-foreground, #d4d4d8);font-size:11px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;gap:4px;flex-shrink:0;transition:background 120ms ease,color 120ms ease;';
    restoreBtn.innerHTML = `${HIDDEN_PROJ_EYE_SVG}<span>${effT('显示', 'Show')}</span>`;
    restoreBtn.addEventListener('mouseenter', () => {
      restoreBtn.style.background = 'var(--secondary, rgba(148,163,184,0.18))';
      restoreBtn.style.color = 'var(--foreground, #f4f4f5)';
    });
    restoreBtn.addEventListener('mouseleave', () => {
      restoreBtn.style.background = 'transparent';
      restoreBtn.style.color = 'var(--secondary-foreground, #d4d4d8)';
    });
    restoreBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (typeof ctx.unhideProject === 'function') {
        ctx.unhideProject(proj.id);
      }
      if (popover.isConnected) {
        renderHiddenProjectsPopoverContent(popover, anchorBtn);
      }
    });

    row.appendChild(left);
    row.appendChild(restoreBtn);
    listWrap.appendChild(row);
  }

  popover.appendChild(listWrap);
  if (prevScrollTop > 0) {
    listWrap.scrollTop = prevScrollTop;
  }

  const footer = document.createElement('div');
  footer.style.cssText =
    'padding:5px 6px;border-top:1px solid var(--border, rgba(148,163,184,0.2));background:rgba(148,163,184,0.03);display:flex;align-items:center;justify-content:center;flex-shrink:0;';
  const manageBtn = document.createElement('button');
  manageBtn.type = 'button';
  manageBtn.setAttribute('data-agyplus-role', 'hidden-projects-manage-all-btn');
  manageBtn.style.cssText =
    'width:100%;height:24px;border-radius:6px;border:none;background:transparent;color:var(--muted-foreground, #a1a1aa);font-size:11px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background 120ms ease,color 120ms ease;';
  manageBtn.textContent = effT('管理全部项目…', 'Manage All Projects…');
  manageBtn.addEventListener('mouseenter', () => {
    manageBtn.style.background = 'var(--sidebar-muted, rgba(148,163,184,0.14))';
    manageBtn.style.color = 'var(--foreground, #f4f4f5)';
  });
  manageBtn.addEventListener('mouseleave', () => {
    manageBtn.style.background = 'transparent';
    manageBtn.style.color = 'var(--muted-foreground, #a1a1aa)';
  });
  manageBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    closeHiddenProjectsPopover();
    window.__AGYPLUS_EXPAND_HIDDEN_PROJECTS__ = true;
    if (typeof ctx.openSettingsTab === 'function') {
      ctx.openSettingsTab('workspace', { scrollToRole: 'hidden-projects-row' });
    } else if (typeof ctx.openSettingsModal === 'function') {
      ctx.openSettingsModal();
    }
  });
  footer.appendChild(manageBtn);
  popover.appendChild(footer);

  if (popover.isConnected) {
    positionHiddenProjectsPopover(popover, anchorBtn);
  }
}

function toggleHiddenProjectsPopover(anchorBtn) {
  const existing = document.querySelector('[data-agyplus-ext="hidden-projects-popover"]');
  if (existing) {
    closeHiddenProjectsPopover();
    return;
  }
  const hiddenList =
    typeof ctx.getHiddenProjectsList === 'function' ? ctx.getHiddenProjectsList() : [];
  if (hiddenList.length === 0) return;

  const popover = document.createElement('div');
  popover.setAttribute('data-agyplus-ext', 'hidden-projects-popover');
  popover.setAttribute('data-agyplus-ignore', '1');
  popover.setAttribute('data-browser-occluder', 'true');
  popover.setAttribute('data-popover-popup', 'true');
  popover.className =
    'bg-background text-foreground rounded-xl border border-border shadow-2xl select-none';
  popover.style.cssText = `position:fixed;z-index:2147483645;background-color:var(--background, #18181b);color:var(--foreground, #f4f4f5);border:1px solid var(--border, rgba(148,163,184,0.24));border-radius:12px;box-shadow:${EFF_TONE.shadowPop};overflow:hidden;user-select:none;-webkit-app-region:no-drag;pointer-events:auto;display:flex;flex-direction:column;`;
  renderHiddenProjectsPopoverContent(popover, anchorBtn);
  document.body.appendChild(popover);
  positionHiddenProjectsPopover(popover, anchorBtn);
  anchorBtn.setAttribute('aria-expanded', 'true');
  anchorBtn.style.opacity = '1';

  if (window.__AGYPLUS_HIDDEN_PROJECTS_DOC_CLICK__) {
    document.removeEventListener('mousedown', window.__AGYPLUS_HIDDEN_PROJECTS_DOC_CLICK__, true);
  }
  const onDocMouseDown = (e) => {
    if (!popover.isConnected) {
      closeHiddenProjectsPopover();
      return;
    }
    if (!popover.contains(e.target) && !anchorBtn.contains(e.target)) {
      closeHiddenProjectsPopover();
    }
  };
  window.__AGYPLUS_HIDDEN_PROJECTS_DOC_CLICK__ = onDocMouseDown;
  document.addEventListener('mousedown', onDocMouseDown, true);
}

ctx.syncSidebarHiddenProjectsControl = function syncSidebarHiddenProjectsControl() {
  const hiddenList =
    typeof ctx.getHiddenProjectsList === 'function' ? ctx.getHiddenProjectsList() : [];
  if (ctx.state.nativePreviewMode || hiddenList.length === 0) {
    document
      .querySelectorAll('[data-agyplus-ext="sidebar-hidden-projects-btn"]')
      .forEach((el) => el.remove());
    closeHiddenProjectsPopover();
    return;
  }

  const mainSec =
    document.querySelector('[data-testid="section-header"][data-section-id="main-section-header"]') ||
    document.querySelector('[data-testid="section-header"][data-title="Projects"]') ||
    document.querySelector('[data-testid="section-header"][data-title="Workspaces"]');
  if (!mainSec) return;

  const actionsContainer =
    mainSec.querySelector('.flex.items-center.justify-end') ||
    (mainSec.querySelector('[data-testid="customize-sidebar-button"]') &&
      mainSec.querySelector('[data-testid="customize-sidebar-button"]').parentElement);
  if (!actionsContainer) return;

  let btn = actionsContainer.querySelector('[data-agyplus-ext="sidebar-hidden-projects-btn"]');
  if (!btn) {
    btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('data-agyplus-ext', 'sidebar-hidden-projects-btn');
    btn.setAttribute('data-agyplus-ignore', '1');
    btn.setAttribute('aria-expanded', 'false');
    btn.className =
      'agy-button agy-button-icon-sm inline-flex items-center font-medium transition-colors select-none outline-none cursor-pointer justify-center text-muted-foreground hover:text-foreground rounded-md hover:bg-sidebar-secondary shrink-0';
    btn.style.cssText =
      'height:20px;padding:0 5px;gap:3px;border:none;border-radius:6px;background:var(--sidebar-muted, rgba(148,163,184,0.12));font-size:11px;line-height:1;opacity:0.82;-webkit-app-region:no-drag;pointer-events:auto;';
    btn.innerHTML = `${HIDDEN_PROJ_EYE_OFF_SVG}<span data-agyplus-role="hidden-projects-count" style="font-family:var(--font-mono, monospace);font-variant-numeric:tabular-nums;font-weight:600;"></span>`;
    btn.addEventListener('mouseenter', () => {
      btn.style.opacity = '1';
    });
    btn.addEventListener('mouseleave', () => {
      if (btn.getAttribute('aria-expanded') !== 'true') {
        btn.style.opacity = '0.82';
      }
    });
    btn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleHiddenProjectsPopover(btn);
    });
    actionsContainer.insertBefore(btn, actionsContainer.firstChild);
  }

  const countSpan = btn.querySelector('[data-agyplus-role="hidden-projects-count"]');
  const nextCountText = String(hiddenList.length);
  if (countSpan && countSpan.textContent !== nextCountText) {
    countSpan.textContent = nextCountText;
  }
  const tipText = effT(
    `已隐藏 ${hiddenList.length} 个项目（点击恢复）`,
    `${hiddenList.length} hidden project${hiddenList.length === 1 ? '' : 's'} (click to restore)`
  );
  if (btn.getAttribute('aria-label') !== tipText) {
    btn.setAttribute('aria-label', tipText);
  }
  applyEffTooltip(btn, tipText);

  const openPop = document.querySelector('[data-agyplus-ext="hidden-projects-popover"]');
  if (openPop) {
    const sig = `${ctx.state.language || 'zh-CN'}:${hiddenList.map((p) => `${p.id}:${p.label}:${p.count}`).join('|')}`;
    if (openPop.getAttribute('data-agyplus-sig') !== sig) {
      openPop.setAttribute('data-agyplus-sig', sig);
      renderHiddenProjectsPopoverContent(openPop, btn);
    }
  }
};

ctx.startEfficiencyLoop = function startEfficiencyLoop() {
  if (window.__AGYPLUS_EFFICIENCY_TIMER__) {
    clearInterval(window.__AGYPLUS_EFFICIENCY_TIMER__);
  }
  ctx.syncDraftQueueUi();
  ctx.syncConvoQuickTools();
  ctx.syncSidebarStatusMonitorBar();
  ctx.syncSidebarHiddenProjectsControl();
  ctx.syncCodeBlockActionBars();
  syncRunningTasksPersistence();

  const timer = setInterval(() => {
    ctx.syncDraftQueueUi();
    ctx.syncConvoQuickTools();
    ctx.syncSidebarStatusMonitorBar();
    ctx.syncSidebarHiddenProjectsControl();
    ctx.syncCodeBlockActionBars();
    syncRunningTasksPersistence();

    const isRunningNow = Boolean(
      document.querySelector(
        '[data-testid="input-cancel-button"], [data-testid="conversation-view"] [data-testid="status-loading-spinner"]'
      )
    );

    if (isRunningNow) {
      if (!wasAgentRunning) {
        busyRunStartedAt = Date.now();
      }
      if (idleConfirmTimer) {
        clearTimeout(idleConfirmTimer);
        idleConfirmTimer = null;
      }
      wasAgentRunning = true;
    } else if (wasAgentRunning) {
      if (!idleConfirmTimer) {
        const elapsedMs = Date.now() - busyRunStartedAt;
        idleConfirmTimer = setTimeout(() => {
          idleConfirmTimer = null;
          const stillRunning = Boolean(
            document.querySelector(
              '[data-testid="input-cancel-button"], [data-testid="conversation-view"] [data-testid="status-loading-spinner"]'
            )
          );
          if (!stillRunning) {
            wasAgentRunning = false;
            // Play completion chime if the task ran for at least 6 seconds
            if (elapsedMs >= 6000) {
              notifyTaskCompleted();
            }
            tryFlushNextQueuedDraft();
          }
        }, 1200);
      }
    } else {
      tryFlushNextQueuedDraft();
    }
  }, 1000);

  window.__AGYPLUS_EFFICIENCY_TIMER__ = timer;
  window.__AGYPLUS_OPT_CLEANUPS__ = window.__AGYPLUS_OPT_CLEANUPS__ || [];
  window.__AGYPLUS_OPT_CLEANUPS__.push(() => {
    clearPendingBookmarkJump();
    ctx.closeConvoOutlinePopover?.();
    ctx.closeConvoToolsMenu?.();
  });
};
