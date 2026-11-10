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

// Pleasant WebAudio C5-E5-G5 harmonic chime (zero external audio assets required)
ctx.playCompletionChime = function playCompletionChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ac = new AudioCtx();
    const notes = [
      { freq: 523.25, start: 0, dur: 0.24 },
      { freq: 659.25, start: 0.09, dur: 0.28 },
      { freq: 783.99, start: 0.18, dur: 0.42 }
    ];
    const now = ac.currentTime;
    for (const n of notes) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.085, now + n.start + 0.025);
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

  if (bar && bar.getAttribute('data-sig') === sig) return;

  if (!bar) {
    bar = document.createElement('div');
    bar.setAttribute('data-agyplus-ext', DRAFT_QUEUE_BAR_ATTR);
    bar.setAttribute('translate', 'no');
    bar.style.cssText =
      'margin:4px 6px 2px;padding:6px 8px;border-radius:10px;border:1px solid var(--border, rgba(255,255,255,0.1));background:rgba(66,133,244,0.06);display:flex;flex-direction:column;gap:5px;font-size:12px;';
    cardEl.insertBefore(bar, cardEl.firstElementChild);
  }
  bar.setAttribute('data-sig', sig);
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
    txtSpan.textContent = `${idx + 1}. ${item.text.replace(/\s+/g, ' ')}`;
    txtSpan.title = item.text;

    const actions = document.createElement('div');
    actions.style.cssText = 'display:inline-flex;align-items:center;gap:3px;shrink:0;';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.title = effT('取回输入框编辑', 'Move back to input');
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
    qBtn.style.fontSize = '11px';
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
    `暂存当前指令到待发队列，待当前回合完成后自动发送 (${IS_MAC_PLATFORM ? '⌥Q' : 'Alt+Q'})`,
    `Save draft to pending queue and auto-send when current turn finishes (${IS_MAC_PLATFORM ? '⌥Q' : 'Alt+Q'})`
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
  card.className = 'bg-background text-foreground rounded-xl border border-border shadow-2xl select-none';
  card.style.cssText =
    'position:fixed;width:280px;max-height:340px;padding:8px;display:flex;flex-direction:column;gap:4px;font-size:12px;z-index:5121;overflow-y:auto;box-shadow:0 20px 48px -10px rgba(0,0,0,0.58);';

  const rect = anchorEl ? anchorEl.getBoundingClientRect() : { top: 44, right: window.innerWidth - 24 };
  card.style.top = `${Math.max(12, rect.bottom + 6)}px`;
  card.style.right = `${Math.max(12, window.innerWidth - rect.right)}px`;

  const header = document.createElement('div');
  header.style.cssText =
    'padding:2px 6px 4px;font-size:11.5px;font-weight:600;color:var(--muted-foreground);border-bottom:1px solid var(--border);';
  header.textContent = `${effT('会话轮次目录', 'Conversation Outline')} (${items.length})`;
  card.appendChild(header);

  if (items.length === 0) {
    const empty = document.createElement('div');
    empty.style.cssText = 'padding:12px 6px;color:var(--muted-foreground);text-align:center;';
    empty.textContent = effT('当前暂无可跳转的轮次', 'No turns available');
    card.appendChild(empty);
  } else {
    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left hover:bg-secondary transition-colors cursor-pointer border-none bg-transparent outline-none';
      btn.innerHTML = `<span style="font-family:ui-monospace,monospace;font-size:10.5px;color:#60a5fa;font-weight:600;shrink:0;">#${item.turnNum}</span><span class="truncate flex-1 text-foreground" style="font-size:11.5px;"></span>`;
      const span = btn.lastElementChild;
      if (span) span.textContent = item.text.slice(0, 90);
      btn.title = item.text;
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        ctx.closeConvoOutlinePopover();
        if (typeof item.navigate === 'function') item.navigate();
      });
      card.appendChild(btn);
    }
  }

  overlay.appendChild(card);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) ctx.closeConvoOutlinePopover();
  });
  document.body.appendChild(overlay);
};

ctx.syncConvoQuickTools = function syncConvoQuickTools() {
  const view = document.querySelector('[data-testid="conversation-view"]');
  if (!view || ctx.state.convoQuickToolsEnabled === false || getCurrentConvoKey() === '__home__') {
    document.querySelectorAll(`[data-agyplus-ext="${CONVO_TOOLS_ATTR}"]`).forEach((el) => el.remove());
    return;
  }

  let bar = view.querySelector(`[data-agyplus-ext="${CONVO_TOOLS_ATTR}"]`);
  const langSig = ctx.state.language || 'zh-CN';
  if (bar && bar.getAttribute('data-lang') === langSig) return;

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

  bar.setAttribute('data-lang', langSig);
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

ctx.startEfficiencyLoop = function startEfficiencyLoop() {
  if (window.__AGYPLUS_EFFICIENCY_TIMER__) {
    clearInterval(window.__AGYPLUS_EFFICIENCY_TIMER__);
  }
  ctx.syncDraftQueueUi();
  ctx.syncConvoQuickTools();

  const timer = setInterval(() => {
    ctx.syncDraftQueueUi();
    ctx.syncConvoQuickTools();

    const isRunningNow = Boolean(
      document.querySelector('[data-testid="input-cancel-button"], [data-testid="status-loading-spinner"]')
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
              '[data-testid="input-cancel-button"], [data-testid="status-loading-spinner"]'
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
