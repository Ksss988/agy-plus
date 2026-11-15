const DRAFT_QUEUE_BAR_ATTR = 'draft-queue-bar';
const DRAFT_QUEUE_BTN_ATTR = 'draft-queue-add-btn';
const CONVO_TOOLS_ATTR = 'convo-quick-tools';
const CONVO_TOAST_ATTR = 'convo-tools-toast';
const CONVO_OUTLINE_POPOVER_ATTR = 'convo-outline-popover';
const IS_MAC_PLATFORM = /mac|iphone|ipad|ipod/i.test(
  (typeof navigator !== 'undefined' && (navigator.platform || navigator.userAgent)) || ''
);

const draftQueuesByConvo = new Map();
let autoSendPaused = false;
let autoSendPendingTimer = null;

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

ctx.enqueueCurrentComposerDraft = function enqueueCurrentComposerDraft(cardEl) {
  if (ctx.state.draftQueueEnabled === false) return false;
  const card = cardEl || document.querySelector('.surface-composer-card');
  if (!card) return false;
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

  if (ctx.state.draftQueueEnabled === false || queue.length === 0) {
    if (bar) bar.remove();
    return;
  }

  const sig = JSON.stringify({
    paused: autoSendPaused,
    lang: ctx.state.language,
    items: queue.map((q) => ({ id: q.id, t: q.text.slice(0, 60) }))
  });

  if (bar && bar.getAttribute('data-agyplus-sig') === sig) return;

  if (!bar) {
    bar = document.createElement('div');
    bar.setAttribute('data-agyplus-ext', DRAFT_QUEUE_BAR_ATTR);
    bar.setAttribute('translate', 'no');
    bar.style.cssText =
      'margin:4px 6px 2px;padding:6px 8px;border-radius:10px;border:1px solid var(--border, rgba(255,255,255,0.1));background:rgba(66,133,244,0.06);display:flex;flex-direction:column;gap:5px;font-size:12px;';
    cardEl.insertBefore(bar, cardEl.firstElementChild);
  }
  bar.setAttribute('data-agyplus-sig', sig);
  bar.innerHTML = '';

  const header = document.createElement('div');
  header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;';

  const leftTitle = document.createElement('span');
  leftTitle.style.cssText =
    'font-size:11px;font-weight:600;color:#60a5fa;display:inline-flex;align-items:center;gap:5px;';
  leftTitle.textContent = `${effT('待发指令队列', 'Queued Prompts')} (${queue.length})`;

  const rightControls = document.createElement('div');
  rightControls.style.cssText = 'display:inline-flex;align-items:center;gap:6px;';

  const pauseBtn = document.createElement('button');
  pauseBtn.type = 'button';
  pauseBtn.className =
    'rounded px-1.5 py-0.5 text-xs cursor-pointer border-none outline-none transition-colors';
  pauseBtn.style.cssText = `font-size:10.5px;background:${
    autoSendPaused ? 'rgba(251,188,4,0.18)' : 'rgba(52,168,83,0.18)'
  };color:${autoSendPaused ? '#fbbc04' : '#34a853'};`;
  pauseBtn.textContent = autoSendPaused
    ? effT('已暂停自动连发', 'Paused')
    : effT('回合结束自动发送', 'Auto-Send On');
  pauseBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    autoSendPaused = !autoSendPaused;
    ctx.syncDraftQueueUi();
  });

  rightControls.appendChild(pauseBtn);
  header.appendChild(leftTitle);
  header.appendChild(rightControls);
  bar.appendChild(header);

  const ed = cardEl.querySelector('[data-lexical-editor="true"]');

  queue.forEach((item, idx) => {
    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:6px;padding:3px 6px;border-radius:6px;background:var(--background, rgba(0,0,0,0.22));';

    const txtSpan = document.createElement('span');
    txtSpan.className = 'truncate flex-1 text-foreground';
    txtSpan.style.fontSize = '11.5px';
    const cleanItemText = item.text.replace(/\s+/g, ' ');
    txtSpan.textContent = `${idx + 1}. ${cleanItemText}`;
    txtSpan.title = cleanItemText.length > 42 ? `${cleanItemText.slice(0, 42)}…` : cleanItemText;

    const actions = document.createElement('div');
    actions.style.cssText = 'display:inline-flex;align-items:center;gap:3px;shrink:0;';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.title = effT('取回编辑', 'Edit draft');
    editBtn.className =
      'rounded px-1.5 py-0.5 text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer border-none bg-transparent outline-none';
    editBtn.style.fontSize = '10.5px';
    editBtn.textContent = effT('取回', 'Edit');
    editBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      queue.splice(idx, 1);
      restoreQueueItemIntoComposer(ed, item);
      ctx.syncDraftQueueUi();
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.title = effT('移除此条', 'Remove');
    delBtn.className =
      'rounded px-1.5 py-0.5 text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer border-none bg-transparent outline-none';
    delBtn.style.fontSize = '11px';
    delBtn.textContent = '×';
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

    const optBar = rightGroup.querySelector('[data-agyplus-ext="prompt-optimizer-bar"]');
    if (optBar) {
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
  if (qBtn.title !== nextTitle) qBtn.title = nextTitle;
}

function tryFlushNextQueuedDraft() {
  if (ctx.state.draftQueueEnabled === false || autoSendPaused) return;
  const queue = getQueueForCurrentConvo();
  if (queue.length === 0) return;

  const card = document.querySelector('.surface-composer-card');
  if (!card) return;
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
    const liveCard = document.querySelector('.surface-composer-card');
    const liveEd = liveCard?.querySelector('[data-lexical-editor="true"]');
    if (!liveCard || !liveEd || liveCard.querySelector('[data-testid="input-cancel-button"]')) {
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

// === Conversation Quick Toolbar: Jump Top / Jump Bottom / Copy & Export Markdown ===
function showConvoToolToast(anchorParent, msg) {
  document.querySelectorAll(`[data-agyplus-ext="${CONVO_TOAST_ATTR}"]`).forEach((n) => n.remove());
  if (!anchorParent) return;
  const toast = document.createElement('div');
  toast.setAttribute('data-agyplus-ext', CONVO_TOAST_ATTR);
  toast.setAttribute('translate', 'no');
  toast.style.cssText =
    'position:absolute;top:44px;right:16px;z-index:45;padding:5px 10px;border-radius:8px;font-size:12px;background:var(--secondary,#27272a);color:var(--foreground,#fafafa);border:1px solid var(--border,#3f3f46);box-shadow:0 8px 20px -4px rgba(0,0,0,0.45);pointer-events:none;';
  toast.textContent = msg;
  anchorParent.appendChild(toast);
  setTimeout(() => toast.remove(), 2400);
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

  // 2. Fallback to mounted DOM user/planner step elements
  const domNodes = view
    ? [
        ...view.querySelectorAll(
          '[data-testid="user-input-step"], [data-testid="planner-response-text"]'
        )
      ]
    : [];
  return domNodes
    .map((el, i) => ({
      turnNum: i + 1,
      stepIndex: i,
      text: String(el.innerText || '')
        .replace(/\s+/g, ' ')
        .trim(),
      navigate: () => el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }))
    .filter((it) => it.text.length > 0);
}

ctx.closeConvoOutlinePopover = function closeConvoOutlinePopover() {
  document
    .querySelectorAll(`[data-agyplus-ext="${CONVO_OUTLINE_POPOVER_ATTR}"]`)
    .forEach((el) => el.remove());
};

ctx.openConvoOutlinePopover = function openConvoOutlinePopover(anchorEl, view) {
  ctx.closeConvoOutlinePopover();
  const items = extractConversationOutlineItems(view);

  const overlay = document.createElement('div');
  overlay.setAttribute('data-agyplus-ext', CONVO_OUTLINE_POPOVER_ATTR);
  overlay.setAttribute('translate', 'no');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:5120;-webkit-app-region:no-drag;';

  const card = document.createElement('div');
  card.setAttribute('data-browser-occluder', 'true');
  card.className = 'bg-background text-foreground rounded-xl border border-border shadow-2xl select-none';
  card.style.cssText =
    'position:fixed;width:308px;max-height:368px;padding:8px;display:flex;flex-direction:column;gap:6px;font-size:12px;z-index:5121;background-color:var(--background, #18181b);color:var(--foreground, #f4f4f5);border:1px solid var(--border, rgba(148,163,184,0.24));border-radius:12px;box-shadow:0 20px 48px -10px rgba(0,0,0,0.62);overflow:hidden;';

  const rect = anchorEl ? anchorEl.getBoundingClientRect() : { top: 44, right: window.innerWidth - 24, bottom: 68 };
  card.style.top = `${Math.max(12, rect.bottom + 6)}px`;
  card.style.right = `${Math.max(12, window.innerWidth - rect.right)}px`;

  const header = document.createElement('div');
  header.style.cssText =
    'padding:2px 6px 5px;font-size:11.5px;font-weight:600;color:var(--muted-foreground, #a1a1aa);border-bottom:1px solid var(--border, rgba(148,163,184,0.2));display:flex;align-items:center;justify-content:space-between;';
  header.textContent = `${effT('会话轮次目录', 'Conversation Outline')} (${items.length})`;
  card.appendChild(header);

  if (items.length === 0) {
    const empty = document.createElement('div');
    empty.style.cssText = 'padding:16px 6px;color:var(--muted-foreground, #a1a1aa);text-align:center;';
    empty.textContent = effT('当前暂无可跳转的轮次', 'No turns available');
    card.appendChild(empty);
  } else {
    let filterText = '';
    if (items.length > 1) {
      const searchInp = document.createElement('input');
      searchInp.type = 'text';
      searchInp.setAttribute('data-agyplus-role', 'convo-outline-search');
      searchInp.placeholder = effT('搜索本会话轮次提问…', 'Filter turns…');
      searchInp.spellcheck = false;
      searchInp.autocomplete = 'off';
      searchInp.style.cssText =
        'width:100%;height:26px;padding:0 8px;border-radius:7px;border:1px solid var(--border, rgba(148,163,184,0.24));background:var(--secondary, rgba(148,163,184,0.12));color:var(--foreground, #f4f4f5);font-size:11.5px;outline:none;flex-shrink:0;';
      card.appendChild(searchInp);
      searchInp.addEventListener('input', () => {
        filterText = searchInp.value.trim().toLowerCase();
        renderTurnRows();
      });
      setTimeout(() => {
        if (searchInp.isConnected) searchInp.focus();
      }, 20);
    }

    const listEl = document.createElement('div');
    listEl.style.cssText =
      'max-height:286px;overflow-y:auto;display:flex;flex-direction:column;gap:2px;';
    card.appendChild(listEl);

    function renderTurnRows() {
      listEl.textContent = '';
      const filtered = filterText
        ? items.filter(
            (it) =>
              it.text.toLowerCase().includes(filterText) ||
              `#${it.turnNum}`.includes(filterText)
          )
        : items;
      if (filtered.length === 0) {
        const noMatch = document.createElement('div');
        noMatch.style.cssText =
          'padding:14px 6px;color:var(--muted-foreground, #a1a1aa);text-align:center;font-size:11.5px;';
        noMatch.textContent = effT('未匹配到相关轮次', 'No matching turns');
        listEl.appendChild(noMatch);
        return;
      }
      for (const item of filtered) {
        const row = document.createElement('div');
        row.style.cssText =
          'width:100%;display:flex;align-items:center;gap:4px;padding:3px 6px;border-radius:8px;transition:background 120ms ease;';
        row.addEventListener('mouseenter', () => {
          row.style.background = 'var(--secondary, rgba(148,163,184,0.14))';
        });
        row.addEventListener('mouseleave', () => {
          row.style.background = 'transparent';
        });

        const jumpBtn = document.createElement('button');
        jumpBtn.type = 'button';
        jumpBtn.style.cssText =
          'flex:1;min-width:0;display:flex;align-items:center;gap:6px;padding:2px 0;text-align:left;cursor:pointer;border:none;background:transparent;color:var(--foreground, #f4f4f5);outline:none;';
        jumpBtn.innerHTML = `<span style="font-variant-numeric:tabular-nums;font-size:10.5px;color:#60a5fa;font-weight:600;flex-shrink:0;">#${item.turnNum}</span><span style="font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;"></span>`;
        const span = jumpBtn.lastElementChild;
        if (span) span.textContent = item.text.slice(0, 90);
        jumpBtn.title = item.text.length > 42 ? `${item.text.slice(0, 42)}…` : item.text;
        jumpBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          ctx.closeConvoOutlinePopover();
          if (typeof item.navigate === 'function') item.navigate();
        });

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.setAttribute('data-agyplus-role', 'convo-outline-copy-btn');
        copyBtn.title = effT('复制本轮提问', 'Copy turn prompt');
        copyBtn.style.cssText =
          'width:22px;height:22px;border-radius:6px;border:none;background:transparent;color:var(--muted-foreground, #a1a1aa);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;opacity:0.65;transition:opacity 120ms ease, color 120ms ease;';
        const copyIconSvg = `<svg width="11.5" height="11.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`;
        copyBtn.innerHTML = copyIconSvg;
        copyBtn.addEventListener('mouseenter', () => {
          copyBtn.style.opacity = '1';
          copyBtn.style.color = 'var(--foreground, #f4f4f5)';
        });
        copyBtn.addEventListener('mouseleave', () => {
          copyBtn.style.opacity = '0.65';
          copyBtn.style.color = 'var(--muted-foreground, #a1a1aa)';
        });
        copyBtn.addEventListener('click', async (e) => {
          e.preventDefault();
          e.stopPropagation();
          try {
            await navigator.clipboard.writeText(item.text);
            copyBtn.innerHTML = `<span style="color:#34d399;font-size:11px;font-weight:700;">✓</span>`;
            setTimeout(() => {
              if (copyBtn.isConnected) copyBtn.innerHTML = copyIconSvg;
            }, 1200);
          } catch {}
        });

        row.appendChild(jumpBtn);
        row.appendChild(copyBtn);
        listEl.appendChild(row);
      }
    }

    renderTurnRows();
  }

  overlay.appendChild(card);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) ctx.closeConvoOutlinePopover();
  });
  document.body.appendChild(overlay);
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

ctx.syncConvoQuickTools = function syncConvoQuickTools() {
  const view = document.querySelector('[data-testid="conversation-view"]');
  if (
    ctx.state.nativePreviewMode ||
    !view ||
    ctx.state.convoQuickToolsEnabled === false ||
    getCurrentConvoKey() === '__home__'
  ) {
    document.querySelectorAll(`[data-agyplus-ext="${CONVO_TOOLS_ATTR}"]`).forEach((el) => el.remove());
    return;
  }

  let bar = view.querySelector(`[data-agyplus-ext="${CONVO_TOOLS_ATTR}"]`);
  const langSig = `${ctx.state.language || 'zh-CN'}:v3:${ctx.hostMode || 'desktop'}:${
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
    bar.className =
      'inline-flex items-center gap-0.5 rounded-full border border-border bg-background/85 shadow-sm select-none';
    bar.style.cssText =
      'position:absolute;top:10px;right:18px;z-index:35;padding:2px;opacity:0.52;transition:opacity 160ms ease;backdrop-filter:blur(8px);';
    bar.addEventListener('mouseenter', () => {
      bar.style.opacity = '1';
    });
    bar.addEventListener('mouseleave', () => {
      bar.style.opacity = '0.52';
    });
    view.appendChild(bar);
  }

  bar.setAttribute('data-agyplus-lang', langSig);
  bar.innerHTML = '';

  const makeToolBtn = (svg, title, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = title;
    b.className =
      'inline-flex items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer border-none bg-transparent outline-none transition-colors';
    b.style.cssText = 'width:24px;height:24px;';
    b.innerHTML = svg;
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick();
    });
    return b;
  };

  const getViewport = () =>
    view.querySelector('[data-testid="autoscroll-viewport"]') ||
    view.querySelector('.overflow-y-auto');

  const monitorBtn = makeToolBtn(
    `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>`,
    effT('会话实时状态监测面板', 'Live Session Telemetry Monitor'),
    () => {
      if (typeof ctx.toggleTelemetryMonitorModal === 'function') {
        ctx.toggleTelemetryMonitorModal();
      }
    }
  );
  monitorBtn.setAttribute('data-agyplus-role', 'convo-tool-monitor');
  bar.appendChild(monitorBtn);

  if (ctx.hostMode !== 'web' && ctx.state && ctx.state.bridgePort) {
    const cliBtn = makeToolBtn(
      `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>`,
      effT(
        '在当前会话所属项目工作区启动 agy CLI 终端',
        'Launch agy CLI terminal in active conversation workspace'
      ),
      async () => {
        if (cliBtn.getAttribute('data-agyplus-busy') === '1') return;
        cliBtn.setAttribute('data-agyplus-busy', '1');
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
              data.error || effT('启动 agy CLI 失败', 'Failed to launch agy CLI')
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
            effT('本地桥接未响应，无法启动 agy CLI', 'Bridge unreachable; cannot launch agy CLI')
          );
        } finally {
          cliBtn.removeAttribute('data-agyplus-busy');
        }
      }
    );
    cliBtn.setAttribute('data-agyplus-role', 'convo-tool-cli');
    bar.appendChild(cliBtn);
  }

  const outlineBtn = makeToolBtn(
    `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/></svg>`,
    effT('会话轮次快速跳转目录', 'Conversation turn outline'),
    () => {
      if (document.querySelector(`[data-agyplus-ext="${CONVO_OUTLINE_POPOVER_ATTR}"]`)) {
        ctx.closeConvoOutlinePopover();
      } else {
        ctx.openConvoOutlinePopover(outlineBtn, view);
      }
    }
  );
  bar.appendChild(outlineBtn);

  bar.appendChild(
    makeToolBtn(
      `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/><path d="M6 6h12"/></svg>`,
      effT('滚动到对话顶部', 'Scroll to top'),
      () => {
        const vp = getViewport();
        if (vp) vp.scrollTo({ top: 0, behavior: 'smooth' });
      }
    )
  );

  bar.appendChild(
    makeToolBtn(
      `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/><path d="M6 18h12"/></svg>`,
      effT('滚动到对话底部', 'Scroll to bottom'),
      () => {
        const vp = getViewport();
        if (vp) vp.scrollTo({ top: vp.scrollHeight, behavior: 'smooth' });
      }
    )
  );

  bar.appendChild(
    makeToolBtn(
      `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`,
      effT('复制整段会话为 Markdown', 'Copy full conversation as Markdown'),
      async () => {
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
        } catch {}
      }
    )
  );

  bar.appendChild(
    makeToolBtn(
      `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>`,
      effT('下载整段会话为 .md 文件', 'Download conversation as .md file'),
      async () => {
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
    )
  );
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
  const qcbFn = (hostHooks.Qcb && hostHooks.Qcb.fn) || window.Qcb;
  const pcbFn = (hostHooks.Pcb && hostHooks.Pcb.fn) || window.Pcb;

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
    if (!cid || !sum || (sum.annotations && sum.annotations.archived)) return false;
    if (typeof qcbFn === 'function' && st && st.trajectorySummaries) {
      try {
        return Boolean(
          qcbFn(st.trajectorySummaries, cid, cid === activeCid, localTimes[cid], hasFocus)
        );
      } catch {}
    }
    if (sum.annotations && sum.annotations.markedAsUnread) return true;
    const serverUnread = indexes.serverUnread;
    if (serverUnread && !serverUnread[cid]) return false;
    if (typeof pcbFn === 'function') {
      try {
        if (cid === activeCid && hasFocus) return false;
        return Boolean(pcbFn(sum, localTimes[cid]));
      } catch {}
    }
    return false;
  };

  for (const cid of Object.keys(summaries)) {
    const s = summaries[cid];
    if (!s || (s.annotations && s.annotations.archived)) continue;
    const isTop = indexes.topLevel
      ? Boolean(indexes.topLevel[cid])
      : !s.trajectoryMetadata?.parentConversationId && !s.forkParentConversationId;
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
    const opacity = !active ? '0.35' : isColorful ? '1' : '0.7';
    wrap.style.cssText = `display:inline-grid;place-content:center;width:${size}px;height:${size}px;grid-template-columns:repeat(2,${d}px);gap:${f}px;flex-shrink:0;opacity:${opacity};${
      active && !isColorful ? 'color:var(--foreground, currentColor);' : ''
    }`;
    const dotConfigs = [
      { delay: '0s', bg: '#3186ff', shadow: '0 0 6px rgba(49, 134, 255, 0.8)' },
      { delay: '-1.05s', bg: '#fc413d', shadow: '0 0 6px rgba(252, 65, 61, 0.8)' },
      { delay: '-0.35s', bg: '#00b95c', shadow: '0 0 6px rgba(0, 185, 92, 0.8)' },
      { delay: '-0.7s', bg: '#fbbc04', shadow: '0 0 6px rgba(251, 188, 4, 0.8)' }
    ];
    for (const cfg of dotConfigs) {
      const dot = document.createElement('span');
      if (active) dot.setAttribute('data-agent-state-dot', '');
      const dotBg = active && isColorful ? cfg.bg : 'currentColor';
      const dotShadow = active && isColorful ? `box-shadow:${cfg.shadow};` : '';
      const dotAnim = active ? `animation:agentStateDot 1.4s ease-in-out ${cfg.delay} infinite;` : '';
      dot.style.cssText = `width:${d}px;height:${d}px;border-radius:9999px;background:${dotBg};${dotShadow}${dotAnim}`;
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
    const opacity = !active ? '0.35' : isColorful ? '1' : '0.7';
    svg.style.cssText = `flex-shrink:0;opacity:${opacity};${
      active && isColorful
        ? 'filter:drop-shadow(0 0 5px rgba(56, 189, 248, 0.5));'
        : active
        ? 'color:var(--foreground, currentColor);'
        : ''
    }`;
    const p1 = document.createElementNS(ns, 'path');
    p1.setAttribute('d', 'M3.7 5.2L6.7 8L3.7 10.8');
    if (active && isColorful) p1.setAttribute('stroke', '#38bdf8');
    const p2 = document.createElementNS(ns, 'path');
    p2.setAttribute('d', 'M8.3 10.8H12.3');
    if (active) {
      if (isColorful) p2.setAttribute('stroke', '#34d399');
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
        ? 'position:absolute;width:13px;height:13px;border-radius:9999px;background:#fbbc04;opacity:0.22;'
        : 'position:absolute;width:13px;height:13px;border-radius:9999px;background:#fbbc04;opacity:0.14;';
    } else if (isColorful) {
      halo.style.cssText =
        'position:absolute;width:13px;height:13px;border-radius:9999px;background:#38bdf8;opacity:0.18;';
    } else {
      halo.className = 'rounded-full bg-primary';
      halo.style.cssText =
        'position:absolute;width:13px;height:13px;border-radius:9999px;background-color:var(--primary, currentColor);opacity:0.1;';
    }
    wrap.appendChild(halo);
  }
  const core = document.createElement('span');
  if (!active) {
    core.style.cssText = 'width:6px;height:6px;border-radius:9999px;background:currentColor;';
  } else if (isPendingDot) {
    core.style.cssText = isColorful
      ? 'width:6px;height:6px;border-radius:9999px;background:#fbbc04;box-shadow:0 0 6px rgba(251, 188, 4, 0.88);'
      : 'width:6px;height:6px;border-radius:9999px;background:#fbbc04;';
  } else if (isColorful) {
    core.style.cssText =
      'width:6px;height:6px;border-radius:9999px;background:#38bdf8;box-shadow:0 0 6px rgba(56, 189, 248, 0.85);';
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
    ? 'color:#fbbc04;filter:drop-shadow(0 0 4px rgba(251, 188, 4, 0.45));flex-shrink:0;'
    : 'color:var(--foreground, currentColor);opacity:0.78;flex-shrink:0;';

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
    ? 'position:absolute;top:-1px;right:-1px;width:4.5px;height:4.5px;border-radius:9999px;background:#fbbc04;box-shadow:0 0 5px rgba(251, 188, 4, 0.85);'
    : 'position:absolute;top:-1px;right:-1px;width:4.5px;height:4.5px;border-radius:9999px;background:#fbbc04;';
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
      if (!k || /^\d+$/.test(k) || k.length > 6 || k.startsWith('__')) continue;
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
  const list = (Array.isArray(cids) ? cids : [cids]).filter(Boolean);
  if (list.length === 0) return false;
  let store = null;
  try {
    const hs = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : {};
    store = hs && hs.store;
  } catch {}
  const svc = getEfficiencyAgentService();
  const markReadThunk = resolveMarkReadThunk();

  if (store && typeof store.dispatch === 'function') {
    for (const cid of list) {
      try {
        store.dispatch({ type: 'conversation/markViewedLocally', payload: { cascadeId: cid } });
        store.dispatch({ type: 'conversation/markViewedLocally', payload: cid });
      } catch {}
      try {
        store.dispatch({
          type: 'trajectorySummaries/applyOptimisticAnnotation',
          payload: { cascadeId: cid, annotations: { markedAsUnread: false } }
        });
      } catch {}
      if (
        typeof markReadThunk === 'function' &&
        svc &&
        typeof svc.updateConversationAnnotations === 'function'
      ) {
        try {
          store.dispatch(
            markReadThunk({
              cascadeId: cid,
              agentService: {
                updateConversationAnnotations: svc.updateConversationAnnotations.bind(svc)
              }
            })
          );
        } catch {}
      } else if (svc && typeof svc.updateConversationAnnotations === 'function') {
        try {
          Promise.resolve(
            svc.updateConversationAnnotations({
              cascadeId: cid,
              annotations: { markedAsUnread: false }
            })
          ).catch(() => {});
        } catch {}
      }
    }
  }

  if (typeof ctx.applySidebarConvoLimit === 'function') {
    ctx.applySidebarConvoLimit();
  }
  if (typeof ctx.syncSidebarStatusMonitorBar === 'function') {
    ctx.syncSidebarStatusMonitorBar();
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

function closeSidebarMonitorPopover() {
  const existing = document.querySelector('[data-agyplus-ext="sidebar-convo-monitor-popover"]');
  if (existing) existing.remove();
}

function computeMonitorSig(runningList, bgTaskList, unreadList) {
  return `${isColorfulMonitorEnabled() ? '1' : '0'}|${runningList
    .map((x) => `${x.cid}:${x.statusLabel}`)
    .join(',')}|${bgTaskList.map((x) => `${x.cid}:${x.bgCount}`).join(',')}|${unreadList
    .map((x) => `${x.cid}:${x.isWaiting ? '1' : '0'}:${x.iconKind || ''}:${x.canMarkRead ? '1' : '0'}`)
    .join(',')}`;
}

function renderSidebarMonitorPopoverContent(popover, anchorRow) {
  const isColorful = isColorfulMonitorEnabled();
  const { runningList, bgTaskList, unreadList } = collectSidebarMonitorData();
  popover.setAttribute('data-agyplus-sig', computeMonitorSig(runningList, bgTaskList, unreadList));
  popover.textContent = '';

  const rect = anchorRow.getBoundingClientRect();
  const width = Math.max(Math.round(rect.width), 296);
  const left = Math.max(8, Math.min(Math.round(rect.left), window.innerWidth - width - 8));
  const top = Math.min(Math.round(rect.bottom + 6), window.innerHeight - 330);
  popover.style.width = `${width}px`;
  popover.style.left = `${left}px`;
  popover.style.top = `${top}px`;

  const listWrap = document.createElement('div');
  listWrap.style.cssText =
    'max-height:276px;overflow-y:auto;padding:5px;display:flex;flex-direction:column;gap:2px;';

  const items =
    activeSidebarMonitorTab === 'running'
      ? runningList
      : activeSidebarMonitorTab === 'bgtask'
      ? bgTaskList
      : unreadList;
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
    items.forEach((it) => {
      const row = document.createElement('div');
      row.setAttribute('role', 'button');
      row.setAttribute('data-agyplus-monitor-cid', it.cid);
      if (it.isWaiting) row.setAttribute('data-agyplus-monitor-waiting', '1');
      row.tabIndex = 0;
      row.style.cssText =
        'width:100%;text-align:left;padding:7px 9px;border-radius:8px;cursor:pointer;border:none;background:transparent;color:var(--foreground, #f4f4f5);display:flex;align-items:center;gap:8px;transition:background 120ms ease;';
      row.addEventListener('mouseenter', () => {
        row.style.background = 'var(--sidebar-muted, rgba(148,163,184,0.14))';
      });
      row.addEventListener('mouseleave', () => {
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
          ? 'font-size:10.5px;font-family:var(--font-mono, monospace);flex-shrink:0;padding:1px 6px;border-radius:4px;background:rgba(251,188,4,0.16);color:#fbbc04;border:1px solid rgba(251,188,4,0.32);font-weight:600;'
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
        markBtn.title = effT('标为已读', 'Mark as read');
        markBtn.style.cssText =
          'width:24px;height:24px;border-radius:6px;border:1px solid var(--border, rgba(148,163,184,0.22));background:transparent;color:var(--muted-foreground, #a1a1aa);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;transition:all 120ms ease;';
        markBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
        markBtn.addEventListener('mouseenter', () => {
          if (isColorful) {
            markBtn.style.color = '#38bdf8';
            markBtn.style.borderColor = 'rgba(56,189,248,0.45)';
            markBtn.style.background = 'rgba(56,189,248,0.12)';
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
        const stopBtn = document.createElement('button');
        stopBtn.type = 'button';
        stopBtn.setAttribute('data-agyplus-role', 'monitor-stop-convo-btn');
        stopBtn.title = effT('停止运行', 'Stop execution');
        stopBtn.style.cssText =
          'width:24px;height:24px;border-radius:6px;border:1px solid var(--border, rgba(148,163,184,0.22));background:transparent;color:var(--muted-foreground, #a1a1aa);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;transition:all 120ms ease;';
        stopBtn.innerHTML = `<svg width="10" height="10" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="3" width="10" height="10" rx="2"/></svg>`;
        stopBtn.addEventListener('mouseenter', () => {
          if (isColorful) {
            stopBtn.style.color = '#fc413d';
            stopBtn.style.borderColor = 'rgba(252,65,61,0.45)';
            stopBtn.style.background = 'rgba(252,65,61,0.14)';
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
        stopBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          stopBtn.style.opacity = '0.45';
          ctx.stopConversationById(it.cid);
        });
        row.appendChild(stopBtn);
      }

      row.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeSidebarMonitorPopover();
        navigateToMonitorConversation(it.cid, it.projectId);
      });

      listWrap.appendChild(row);
    });
  }

  popover.appendChild(listWrap);

  const markableUnreadList =
    activeSidebarMonitorTab === 'unread' ? unreadList.filter((u) => !u.isWaiting) : [];
  if (markableUnreadList.length > 0) {
    const footer = document.createElement('div');
    footer.style.cssText =
      'padding:5px 6px;border-top:1px solid var(--border, rgba(148,163,184,0.2));background:rgba(148,163,184,0.03);display:flex;align-items:center;justify-content:center;';
    const markAllBtn = document.createElement('button');
    markAllBtn.type = 'button';
    markAllBtn.setAttribute('data-agyplus-role', 'monitor-mark-all-read-btn');
    const markAllColor = isColorful ? '#38bdf8' : 'var(--primary, var(--foreground, #f4f4f5))';
    const markAllHoverBg = isColorful
      ? 'rgba(56,189,248,0.12)'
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
      existing.remove();
      return;
    }
    activeSidebarMonitorTab = mode;
    renderSidebarMonitorPopoverContent(existing, anchorRow);
    return;
  }

  activeSidebarMonitorTab = mode;
  const popover = document.createElement('div');
  popover.setAttribute('data-agyplus-ext', 'sidebar-convo-monitor-popover');
  popover.setAttribute('data-agyplus-ignore', '1');
  popover.setAttribute('data-browser-occluder', 'true');
  popover.className =
    'bg-background text-foreground rounded-xl border border-border shadow-2xl select-none';
  popover.style.cssText =
    'position:fixed;z-index:2147483645;background-color:var(--background, #18181b);color:var(--foreground, #f4f4f5);border:1px solid var(--border, rgba(148,163,184,0.24));border-radius:12px;box-shadow:0 20px 48px -10px rgba(0,0,0,0.62),0 0 0 1px rgba(148,163,184,0.14);overflow:hidden;user-select:none;-webkit-app-region:no-drag;pointer-events:auto;display:flex;flex-direction:column;';
  renderSidebarMonitorPopoverContent(popover, anchorRow);
  document.body.appendChild(popover);

  const onDocClick = (e) => {
    if (!popover.isConnected) {
      document.removeEventListener('mousedown', onDocClick, true);
      return;
    }
    if (!popover.contains(e.target) && !anchorRow.contains(e.target)) {
      popover.remove();
      document.removeEventListener('mousedown', onDocClick, true);
    }
  };
  document.addEventListener('mousedown', onDocClick, true);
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
  if (bar && bar.getAttribute('data-agyplus-ver') !== 'v5') {
    bar.remove();
    bar = null;
  }
  if (!bar) {
    bar = document.createElement('div');
    bar.setAttribute('data-agyplus-ext', 'sidebar-convo-monitor-row');
    bar.setAttribute('data-agyplus-ignore', '1');
    bar.setAttribute('data-agyplus-ver', 'v5');
    bar.className = 'mt-1.5 select-none';
    bar.style.cssText =
      'display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px;margin-top:6px;user-select:none;-webkit-app-region:no-drag;pointer-events:auto;position:relative;z-index:20;';

    const createPill = (mode) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-agyplus-monitor-btn', mode);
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

  const sig = computeMonitorSig(runningList, bgTaskList, unreadList);
  const openPopover = document.querySelector('[data-agyplus-ext="sidebar-convo-monitor-popover"]');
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

ctx.resumeConversationWithPrompt = function resumeConversationWithPrompt(cid, projectId, customPrompt) {
  if (!cid) return;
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
    const card = document.querySelector('.surface-composer-card');
    const ed = card ? card.querySelector('[data-lexical-editor="true"]') : null;
    if ((matchedRoute && ed) || attempts >= 18) {
      clearInterval(pollTimer);
      if (!card || !ed) return;
      if (card.querySelector('[data-testid="input-cancel-button"]')) {
        ed.focus();
        return;
      }
      if (readPlainComposerText(ed).length > 0) {
        ed.focus();
        return;
      }
      if (restoreQueueItemIntoComposer(ed, { text: resumeText })) {
        setTimeout(() => {
          const sendBtn = card.querySelector('.agy-send-button:not(:disabled)');
          if (sendBtn) {
            sendBtn.click();
          } else {
            ed.focus();
          }
        }, 180);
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

  const sig = `${ctx.state.language}|${interruptedCardCollapsed ? '1' : '0'}|${items
    .map((x) => `${x.cid}:${x.title}:${x.reason || ''}`)
    .join(',')}`;
  if (existingCard && existingCard.getAttribute('data-agyplus-sig') === sig) {
    return;
  }

  const card = existingCard || document.createElement('div');
  card.setAttribute('data-agyplus-ext', 'interrupted-tasks-card');
  card.setAttribute('data-agyplus-ignore', '1');
  card.setAttribute('translate', 'no');
  card.setAttribute('data-agyplus-sig', sig);
  card.className = 'bg-background text-foreground border border-border shadow-2xl select-none';
  card.style.cssText = `position:fixed;right:18px;bottom:18px;width:${
    interruptedCardCollapsed ? '236px' : '348px'
  };z-index:2147483644;background-color:var(--background, #18181b);color:var(--foreground, #f4f4f5);border:1px solid rgba(251,188,4,0.34);border-radius:12px;box-shadow:0 20px 48px -10px rgba(0,0,0,0.62);overflow:hidden;user-select:none;-webkit-app-region:no-drag;pointer-events:auto;display:flex;flex-direction:column;`;
  card.textContent = '';

  const header = document.createElement('div');
  header.style.cssText =
    'padding:8px 11px;display:flex;align-items:center;justify-content:space-between;gap:8px;background:rgba(251,188,4,0.08);border-bottom:' +
    (interruptedCardCollapsed ? 'none' : '1px solid var(--border, rgba(148,163,184,0.2))') +
    ';';

  const hLeft = document.createElement('button');
  hLeft.type = 'button';
  hLeft.style.cssText =
    'display:inline-flex;align-items:center;gap:6px;min-width:0;border:none;background:transparent;padding:0;cursor:pointer;color:var(--foreground, #f4f4f5);text-align:left;';
  const dot = document.createElement('span');
  dot.style.cssText =
    'width:7px;height:7px;border-radius:9999px;background:#fbbc04;box-shadow:0 0 7px rgba(251,188,4,0.8);flex-shrink:0;';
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
  toggleBtn.title = interruptedCardCollapsed
    ? effT('展开列表', 'Expand')
    : effT('收起卡片', 'Minimize');
  toggleBtn.style.cssText =
    'width:22px;height:22px;border-radius:6px;border:none;background:transparent;color:var(--muted-foreground, #a1a1aa);font-size:13px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;';
  toggleBtn.textContent = interruptedCardCollapsed ? '▴' : '▾';
  toggleBtn.addEventListener('click', () => {
    interruptedCardCollapsed = !interruptedCardCollapsed;
    card.removeAttribute('data-agyplus-sig');
    ctx.syncInterruptedTasksCard();
  });

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.title = effT('忽略全部提醒', 'Dismiss all');
  clearBtn.style.cssText =
    'height:22px;padding:0 6px;border-radius:6px;border:none;background:transparent;color:var(--muted-foreground, #a1a1aa);font-size:11px;cursor:pointer;';
  clearBtn.textContent = effT('忽略', 'Clear');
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
      'max-height:212px;overflow-y:auto;padding:6px 8px;display:flex;flex-direction:column;gap:5px;';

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
      openBtn.title = effT('定位打开该会话', 'Open this conversation');
      openBtn.style.cssText =
        'height:24px;padding:0 7px;border-radius:6px;border:1px solid var(--border, rgba(148,163,184,0.24));background:var(--secondary, rgba(148,163,184,0.12));color:var(--foreground, #f4f4f5);font-size:11px;cursor:pointer;';
      openBtn.textContent = effT('查看', 'Open');
      openBtn.addEventListener('click', () => {
        navigateToMonitorConversation(it.cid, it.projectId);
      });

      const resumeBtn = document.createElement('button');
      resumeBtn.type = 'button';
      resumeBtn.title = effT('填入续跑指令并自动继续', 'Insert resume prompt and continue');
      resumeBtn.style.cssText =
        'height:24px;padding:0 8px;border-radius:6px;border:1px solid rgba(49,134,255,0.45);background:rgba(49,134,255,0.18);color:#60a5fa;font-size:11px;font-weight:600;cursor:pointer;';
      resumeBtn.textContent = effT('一键续跑', 'Resume');
      resumeBtn.addEventListener('click', () => {
        ctx.resumeConversationWithPrompt(it.cid, it.projectId);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.title = effT('忽略此条提醒', 'Dismiss this item');
      delBtn.style.cssText =
        'width:20px;height:24px;border:none;background:transparent;color:var(--muted-foreground, #a1a1aa);font-size:13px;cursor:pointer;padding:0;';
      delBtn.textContent = '×';
      delBtn.addEventListener('click', () => {
        ctx.dismissInterruptedTask(it.cid);
      });

      acts.appendChild(openBtn);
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
const CODE_CHECK_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5"><polyline points="20 6 9 17 4 12"/></svg>`;
const CODE_COLLAPSE_UP_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5"><polyline points="18 15 12 9 6 15"/></svg>`;
const CODE_EXPAND_DOWN_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5"><polyline points="6 9 12 15 18 9"/></svg>`;

ctx.syncCodeBlockActionBars = function syncCodeBlockActionBars() {
  if (ctx.state.nativePreviewMode || ctx.state.codeBlockActionsEnabled === false) {
    document
      .querySelectorAll(
        '[data-agyplus-ext="code-line-badge"], [data-agyplus-ext="code-download-btn"], [data-agyplus-ext="code-collapse-btn"]'
      )
      .forEach((el) => el.remove());
    document.querySelectorAll('[data-agyplus-code-collapsed="1"]').forEach((box) => {
      box.removeAttribute('data-agyplus-code-collapsed');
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

    const rawCode = bodyChildren.map((el) => el.innerText || el.textContent || '').join('\n');
    const lineCount = rawCode ? rawCode.replace(/\r?\n$/, '').split(/\r?\n/).length : 0;
    const isCollapsed = box.getAttribute('data-agyplus-code-collapsed') === '1';

    let badge = langSlot.querySelector('[data-agyplus-ext="code-line-badge"]');
    if (!badge) {
      badge = document.createElement('span');
      badge.setAttribute('data-agyplus-ext', 'code-line-badge');
      badge.setAttribute('data-agyplus-ignore', '1');
      badge.setAttribute('translate', 'no');
      badge.style.cssText =
        'font-size:11px;opacity:0.68;font-family:var(--font-mono,monospace);margin-left:5px;user-select:none;';
      langSlot.appendChild(badge);
    }
    const nextBadgeText = isCollapsed
      ? `· ${lineCount} ${effT('行 [已折叠]', 'lines [folded]')}`
      : `· ${lineCount} ${effT('行', 'lines')}`;
    if (badge.textContent !== nextBadgeText) {
      badge.textContent = nextBadgeText;
    }

    let dlBtn = btnGroup.querySelector('[data-agyplus-ext="code-download-btn"]');
    if (!dlBtn) {
      dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.setAttribute('data-agyplus-ext', 'code-download-btn');
      dlBtn.setAttribute('data-agyplus-ignore', '1');
      dlBtn.className =
        'appearance-none bg-transparent border-0 p-0 cursor-pointer text-secondary-foreground hover:text-foreground transition-colors inline-flex items-center justify-center';
      dlBtn.title = effT('保存代码为文件', 'Save code as file');
      dlBtn.innerHTML = CODE_DOWNLOAD_SVG;
      dlBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const codeNow = Array.from(box.children)
          .slice(1)
          .map((el) => el.innerText || el.textContent || '')
          .join('\n');
        const langKey = String(langSlot.getAttribute('data-agyplus-orig-lang') || 'text')
          .trim()
          .toLowerCase();
        const ext = CODE_EXT_MAP[langKey] || 'txt';
        const safePrefix = (langKey.replace(/[^a-z0-9_-]/g, '') || 'snippet').slice(0, 16);
        const filename = ext === 'Dockerfile' ? 'Dockerfile' : `${safePrefix}-${lineCount}L.${ext}`;
        const blob = new Blob([codeNow], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        dlBtn.innerHTML = CODE_CHECK_SVG;
        setTimeout(() => {
          if (dlBtn.isConnected) dlBtn.innerHTML = CODE_DOWNLOAD_SVG;
        }, 1400);
      });
      btnGroup.insertBefore(dlBtn, btnGroup.firstElementChild);
    }

    let foldBtn = btnGroup.querySelector('[data-agyplus-ext="code-collapse-btn"]');
    if (!foldBtn) {
      foldBtn = document.createElement('button');
      foldBtn.type = 'button';
      foldBtn.setAttribute('data-agyplus-ext', 'code-collapse-btn');
      foldBtn.setAttribute('data-agyplus-ignore', '1');
      foldBtn.className =
        'appearance-none bg-transparent border-0 p-0 cursor-pointer text-secondary-foreground hover:text-foreground transition-colors inline-flex items-center justify-center';
      foldBtn.title = effT('折叠/展开代码块', 'Collapse or expand code block');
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
        ctx.syncCodeBlockActionBars();
      });
      btnGroup.appendChild(foldBtn);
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
  ctx.syncCodeBlockActionBars();
  syncRunningTasksPersistence();

  const timer = setInterval(() => {
    ctx.syncDraftQueueUi();
    ctx.syncConvoQuickTools();
    ctx.syncSidebarStatusMonitorBar();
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
};
