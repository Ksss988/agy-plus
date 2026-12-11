ctx.isInsideExt = function isInsideExt(node) {
  if (!node) return false;
  const el = node.nodeType === 1 ? node : node.parentElement;
  if (!el || typeof el.closest !== 'function') return false;
  return Boolean(el.closest('[data-agyplus-ext]'));
};

// Antigravity v2.36.0+ Floating Composer Pill helpers (collapsed pill shares .surface-composer-card without Lexical/footer)
ctx.isFloatingComposerCard = function isFloatingComposerCard(cardEl) {
  if (!cardEl || typeof cardEl.closest !== 'function') return false;
  return Boolean(cardEl.closest('[data-testid="aux-pane-floating-composer"]'));
};

ctx.isCollapsedFloatingComposerCard = function isCollapsedFloatingComposerCard(cardEl) {
  if (!cardEl || typeof cardEl.closest !== 'function') return false;
  return Boolean(cardEl.closest('[data-testid="aux-pane-floating-composer"][data-mode="collapsed"]'));
};

ctx.isEditableComposerCard = function isEditableComposerCard(cardEl) {
  if (!cardEl || cardEl.nodeType !== 1) return false;
  if (ctx.isCollapsedFloatingComposerCard(cardEl)) return false;
  if (
    typeof cardEl.closest === 'function' &&
    cardEl.closest('[data-testid="aux-pane-floating-composer-presence"][data-visible="false"]')
  ) {
    return false;
  }
  return Boolean(
    typeof cardEl.querySelector === 'function' && cardEl.querySelector('[data-lexical-editor="true"]')
  );
};

function isComposerCardVisible(cardEl) {
  if (!cardEl || cardEl.isConnected === false) return false;
  if (typeof cardEl.getBoundingClientRect === 'function') {
    const r = cardEl.getBoundingClientRect();
    if (r && r.width > 0 && r.height > 0) return true;
    // Allow synthetic/unit-test DOM nodes whose stubbed rect is 0x0 unless explicitly hidden
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      try {
        const cs = window.getComputedStyle(cardEl);
        if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
      } catch {}
    }
    if (r && r.width === 0 && r.height === 0 && typeof cardEl.offsetParent !== 'undefined') {
      return cardEl.offsetParent !== null;
    }
  }
  return true;
}

ctx.getActiveComposerCard = function getActiveComposerCard(preferredCard) {
  if (preferredCard && ctx.isEditableComposerCard(preferredCard) && preferredCard.isConnected !== false) {
    return preferredCard;
  }
  const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
  if (activeEl && typeof activeEl.closest === 'function') {
    const activeCard = activeEl.closest('.surface-composer-card');
    if (activeCard && ctx.isEditableComposerCard(activeCard)) {
      return activeCard;
    }
  }
  if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') {
    return null;
  }
  // Prefer visible expanded floating composer over backgrounded main pane composer when side panel is maximized
  const expandedFloating = document.querySelector(
    '[data-testid="aux-pane-floating-composer-presence"][data-visible="true"] [data-testid="aux-pane-floating-composer"][data-mode="expanded"] .surface-composer-card, [data-testid="aux-pane-floating-composer"][data-mode="expanded"] .surface-composer-card'
  );
  if (expandedFloating && ctx.isEditableComposerCard(expandedFloating) && isComposerCardVisible(expandedFloating)) {
    return expandedFloating;
  }
  const cards = Array.from(document.querySelectorAll('.surface-composer-card')).filter((c) =>
    ctx.isEditableComposerCard(c)
  );
  if (cards.length === 0) return null;
  const visible = cards.find((c) => isComposerCardVisible(c));
  return visible || cards[0];
};

function safeCall(label, fn) {
  try {
    return fn();
  } catch (err) {
    try {
      console.warn('[AGY+]', label, err);
    } catch {}
    return undefined;
  }
}

ctx.boot = function boot() {
  if (!ctx.state.nativePreviewMode && typeof ctx.ensureSharedBrowserPartitionHook === 'function') {
    safeCall('ensureSharedBrowserPartitionHook', () => ctx.ensureSharedBrowserPartitionHook());
  }

  if (ctx.state.nativePreviewMode && typeof ctx.setNativePreviewMode === 'function') {
    safeCall('setNativePreviewMode', () => ctx.setNativePreviewMode(true));
  } else {
    safeCall('applyTypographyStyles', () => ctx.applyTypographyStyles());

    if (typeof ctx.applySidebarConvoLimit === 'function') {
      safeCall('applySidebarConvoLimit', () => ctx.applySidebarConvoLimit());
    }

    if (typeof ctx.applyLabs === 'function') {
      safeCall('applyLabs', () => ctx.applyLabs(ctx.state.labs));
    }

    if (typeof ctx.applyLanguage === 'function') {
      safeCall('applyLanguage', () => ctx.applyLanguage(ctx.state.language));
    }

    if (!window.__AGYPLUS_BROWSER_PARTITION_HOOKED__ && typeof ctx.ensureSharedBrowserPartitionHook === 'function') {
      safeCall('ensureSharedBrowserPartitionHook', () => ctx.ensureSharedBrowserPartitionHook());
    }

    if (
      typeof ctx.areLateHostHooksReady === 'function' &&
      !ctx.areLateHostHooksReady() &&
      typeof ctx.ensureLateHostHooksReady === 'function'
    ) {
      safeCall('ensureLateHostHooksReady', () => ctx.ensureLateHostHooksReady());
    }

    if (typeof ctx.ensureEntryButton === 'function') {
      safeCall('ensureEntryButton', () => ctx.ensureEntryButton());
    }

    if (typeof ctx.ensurePromptOptimizerButtons === 'function') {
      safeCall('ensurePromptOptimizerButtons', () => ctx.ensurePromptOptimizerButtons());
    }
  }

  if (typeof ctx.reconcileWcvBrowserHoles === 'function') {
    safeCall('reconcileWcvBrowserHoles', () => ctx.reconcileWcvBrowserHoles());
  }

  if (typeof ctx.startQuotaMonitorLoop === 'function') {
    safeCall('startQuotaMonitorLoop', () => ctx.startQuotaMonitorLoop());
  }

  if (typeof ctx.startEfficiencyLoop === 'function') {
    safeCall('startEfficiencyLoop', () => ctx.startEfficiencyLoop());
  }

  if (typeof ctx.startTelemetryAndAutopilotLoop === 'function') {
    safeCall('startTelemetryAndAutopilotLoop', () => ctx.startTelemetryAndAutopilotLoop());
  }

  if (!ctx.state.nativePreviewMode && ctx.wasModalOpen && typeof ctx.openModal === 'function') {
    safeCall('openModal', () => ctx.openModal());
  }

  const domObserver = new MutationObserver((mutations) => {
    if (mutations.length > 0 && mutations.every((m) => ctx.isInsideExt(m.target))) {
      return;
    }

    if (ctx.state.nativePreviewMode) {
      if (typeof ctx.ensureEntryButton === 'function') {
        safeCall('ensureEntryButton', () => ctx.ensureEntryButton());
      }
      return;
    }

    if (!document.getElementById(ctx.STYLE_NODE_ID) || !document.getElementById(ctx.SVG_DEFS_ID)) {
      safeCall('applyTypographyStyles', () => ctx.applyTypographyStyles());
    } else if (typeof ctx.syncOfficialColorfulLogo === 'function') {
      safeCall('syncOfficialColorfulLogo', () => ctx.syncOfficialColorfulLogo());
    }

    if (!window.__AGYPLUS_BROWSER_PARTITION_HOOKED__ && typeof ctx.ensureSharedBrowserPartitionHook === 'function') {
      safeCall('ensureSharedBrowserPartitionHook', () => ctx.ensureSharedBrowserPartitionHook());
    }

    if (
      typeof ctx.areLateHostHooksReady === 'function' &&
      !ctx.areLateHostHooksReady() &&
      typeof ctx.ensureLateHostHooksReady === 'function'
    ) {
      safeCall('ensureLateHostHooksReady', () => ctx.ensureLateHostHooksReady());
    }

    if (typeof ctx.ensureEntryButton === 'function') {
      safeCall('ensureEntryButton', () => ctx.ensureEntryButton());
    }

    if (typeof ctx.ensurePromptOptimizerButtons === 'function') {
      safeCall('ensurePromptOptimizerButtons', () => ctx.ensurePromptOptimizerButtons());
    }

    if (typeof ctx.syncAllComposerQuotaPills === 'function') {
      safeCall('syncAllComposerQuotaPills', () => ctx.syncAllComposerQuotaPills());
    }

    if (typeof ctx.syncComposerTelemetryPill === 'function') {
      safeCall('syncComposerTelemetryPill', () => ctx.syncComposerTelemetryPill());
    }

    if (typeof ctx.syncPromptSnippetsButtons === 'function') {
      safeCall('syncPromptSnippetsButtons', () => ctx.syncPromptSnippetsButtons());
    }

    if (typeof ctx.syncProjectPinRowIndicators === 'function') {
      safeCall('syncProjectPinRowIndicators', () => ctx.syncProjectPinRowIndicators());
    }

    if (typeof ctx.syncSidebarHiddenProjectsControl === 'function') {
      safeCall('syncSidebarHiddenProjectsControl', () => ctx.syncSidebarHiddenProjectsControl());
    }

    if (typeof ctx.handleDomMutations === 'function') {
      safeCall('handleDomMutations', () => ctx.handleDomMutations(mutations));
    }

    if (typeof ctx.reconcileWcvBrowserHoles === 'function') {
      safeCall('reconcileWcvBrowserHoles', () => ctx.reconcileWcvBrowserHoles());
    }
  });

  const obsOpts = {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['placeholder', 'title', 'aria-label']
  };
  domObserver.observe(document.documentElement, obsOpts);

  const onKeyDown = (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyN') {
      e.preventDefault();
      e.stopPropagation();
      if (typeof ctx.setNativePreviewMode === 'function') {
        ctx.setNativePreviewMode(!ctx.state.nativePreviewMode);
      }
      return;
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyP') {
      e.preventDefault();
      e.stopPropagation();
      if (ctx.state.nativePreviewMode && typeof ctx.setNativePreviewMode === 'function') {
        ctx.setNativePreviewMode(false);
      }
      if (typeof ctx.toggleModal === 'function') {
        ctx.toggleModal();
      }
      return;
    }
    if (ctx.state.nativePreviewMode) return;
    if (
      e.key === 'Enter' &&
      !e.isComposing &&
      !e.__agyplusSynthetic &&
      ctx.state.sendKeyMode === 'ctrl-enter'
    ) {
      const hostSendShortcut =
        typeof ctx.getHostPref === 'function' ? ctx.getHostPref('sendMessageShortcut', 'enter') : 'enter';
      if (hostSendShortcut === 'modEnter') {
        return;
      }
      const tEl = e.target && e.target.nodeType === 1 ? e.target : e.target?.parentElement;
      const lexEl = tEl && tEl.closest ? tEl.closest('[data-lexical-editor="true"]') : null;
      const composerCard = lexEl && lexEl.closest ? lexEl.closest('.surface-composer-card') : null;
      if (lexEl && composerCard && !ctx.isCollapsedFloatingComposerCard(composerCard)) {
        const hasOpenPopup = Boolean(
          document.querySelector(
            '[role="listbox"], [data-testid*="typeahead"], [data-testid*="autocomplete"], [data-testid*="slash-menu"]'
          )
        );
        if (!hasOpenPopup) {
          if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
            e.preventDefault();
            e.stopPropagation();
            const shiftEnter = new KeyboardEvent('keydown', {
              key: 'Enter',
              code: 'Enter',
              keyCode: 13,
              which: 13,
              shiftKey: true,
              bubbles: true,
              cancelable: true
            });
            shiftEnter.__agyplusSynthetic = true;
            lexEl.dispatchEvent(shiftEnter);
            return;
          }
          if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
            e.preventDefault();
            e.stopPropagation();
            const bareEnter = new KeyboardEvent('keydown', {
              key: 'Enter',
              code: 'Enter',
              keyCode: 13,
              which: 13,
              shiftKey: false,
              ctrlKey: false,
              metaKey: false,
              bubbles: true,
              cancelable: true
            });
            bareEnter.__agyplusSynthetic = true;
            lexEl.dispatchEvent(bareEnter);
            return;
          }
        }
      }
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyQ') {
      if (ctx.state.draftQueueEnabled !== false && typeof ctx.enqueueCurrentComposerDraft === 'function') {
        const activeCard = ctx.getActiveComposerCard();
        if (ctx.enqueueCurrentComposerDraft(activeCard || undefined)) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
      }
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyO') {
      if (ctx.state.promptOptimizerEnabled !== false && typeof ctx.triggerActivePromptOptimizer === 'function') {
        e.preventDefault();
        e.stopPropagation();
        ctx.triggerActivePromptOptimizer();
        return;
      }
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && (e.code === 'KeyS' || e.code === 'KeyH')) {
      if (ctx.state.promptSnippetsEnabled !== false && typeof ctx.openSnippetsPopover === 'function') {
        const card = ctx.getActiveComposerCard();
        const btn =
          (card && card.querySelector('[data-agyplus-ext="prompt-snippets-btn"]')) ||
          document.querySelector('[data-agyplus-ext="prompt-snippets-btn"]');
        const resolvedCard = card || (btn ? btn.closest('.surface-composer-card') : null);
        if (resolvedCard && !ctx.isCollapsedFloatingComposerCard(resolvedCard)) {
          e.preventDefault();
          e.stopPropagation();
          ctx.openSnippetsPopover(btn, resolvedCard, e.code === 'KeyH' ? 'history' : 'snippets');
          return;
        }
        return;
      }
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && window.electronNative) {
      if (e.key === '=' || e.key === '+' || e.code === 'Equal' || e.code === 'NumpadAdd') {
        if (typeof window.electronNative.zoomIn === 'function') {
          e.preventDefault();
          e.stopPropagation();
          window.electronNative.zoomIn();
          return;
        }
      }
      if (!e.shiftKey && (e.key === '-' || e.code === 'Minus' || e.code === 'NumpadSubtract')) {
        if (typeof window.electronNative.zoomOut === 'function') {
          e.preventDefault();
          e.stopPropagation();
          window.electronNative.zoomOut();
          return;
        }
      }
      if (!e.shiftKey && (e.key === '0' || e.code === 'Digit0' || e.code === 'Numpad0')) {
        if (typeof window.electronNative.resetZoom === 'function') {
          e.preventDefault();
          e.stopPropagation();
          window.electronNative.resetZoom();
          return;
        }
      }
    }
    if (e.key === 'Escape') {
      // Layer 1: Topmost confirmation/guard modal
      if (document.querySelector('[data-agyplus-ext="switch-guard-modal"]')) {
        if (typeof ctx.closeSwitchGuardModal === 'function') {
          safeCall('closeSwitchGuardModal', () => ctx.closeSwitchGuardModal());
        } else {
          document.querySelectorAll('[data-agyplus-ext="switch-guard-modal"]').forEach((el) => el.remove());
        }
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      // Layer 2: Floating popovers (prefer dedicated close* functions to clean up listeners)
      const popoverClosers = [
        ['[data-agyplus-ext="account-popover"]', 'closeAccountPopover'],
        ['[data-agyplus-ext="quota-popover"]', 'closeQuotaPopover'],
        ['[data-agyplus-ext="telemetry-popover"]', 'closeTelemetryPopover'],
        ['[data-agyplus-ext="snippets-popover"]', 'closeSnippetsPopover'],
        ['[data-agyplus-ext="convo-outline-popover"]', 'closeConvoOutlinePopover'],
        ['[data-agyplus-ext="sidebar-convo-monitor-popover"]', 'closeSidebarMonitorPopover'],
        ['[data-agyplus-ext="hidden-projects-popover"]', 'closeHiddenProjectsPopover']
      ];
      let closedAnyPopover = false;
      for (const [sel, fnName] of popoverClosers) {
        if (document.querySelector(sel)) {
          closedAnyPopover = true;
          if (typeof ctx[fnName] === 'function') {
            safeCall(fnName, () => ctx[fnName]());
          } else {
            document.querySelectorAll(sel).forEach((el) => el.remove());
          }
        }
      }
      if (closedAnyPopover) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      // Layer 3: Main AGY+ settings modal
      if (
        document.querySelector('[data-agyplus-ext="settings-modal"]') &&
        typeof ctx.closeModal === 'function'
      ) {
        safeCall('closeModal', () => ctx.closeModal());
        e.preventDefault();
        e.stopPropagation();
      }
    }
  };

  const onPaste = (e) => {
    if (!ctx.state.pastePlainTextFix) return;
    const target = e.target;
    if (!target || ctx.isInsideExt(target)) return;
    const el = target.nodeType === 1 ? target : target.parentElement;
    if (!el || typeof el.closest !== 'function') return;
    const inComposer = el.closest('[data-lexical-editor], [contenteditable="true"], textarea');
    if (!inComposer || el.closest('.monaco-editor, .xterm, .terminal')) return;

    const cd = e.clipboardData;
    if (!cd || (cd.files && cd.files.length > 0)) return;
    const types = Array.from(cd.types || []);
    if (types.includes('Files')) return;
    if (types.includes('text/html') && types.includes('text/plain')) {
      const plain = cd.getData('text/plain');
      if (plain) {
        e.preventDefault();
        e.stopPropagation();
        document.execCommand('insertText', false, plain);
      }
    }
  };

  const onInlinePinClick = (e) => {
    if (ctx.state && ctx.state.nativePreviewMode) return;
    const tEl = e.target && e.target.nodeType === 1 ? e.target : null;
    if (!tEl || typeof tEl.closest !== 'function') return;
    const pinBtn = tEl.closest('[data-testid="conversation-pin-button"]');
    if (!pinBtn) return;
    const row = pinBtn.closest('[data-testid="conversation-row-sidebar"][data-cascade-id]');
    if (!row) return;
    const cid = row.getAttribute('data-cascade-id');
    if (cid && typeof ctx.isConvoProjectPinned === 'function' && ctx.isConvoProjectPinned(cid)) {
      const next = (ctx.state.projectPinnedCascadeIds || []).filter((id) => id !== cid);
      ctx.persistState({ projectPinnedCascadeIds: next }, true);
      setTimeout(() => {
        if (typeof ctx.applySidebarConvoLimit === 'function') ctx.applySidebarConvoLimit();
      }, 20);
    }
  };

  const onWheelScrollLock = (e) => {
    if (ctx.state.nativePreviewMode || ctx.state.smartScrollLock === false) return;
    const tEl = e.target && e.target.nodeType === 1 ? e.target : null;
    if (!tEl || typeof tEl.closest !== 'function') return;
    if (!tEl.closest('[data-testid="conversation-view"], main')) return;
    let cur = tEl;
    while (cur && cur !== document.body) {
      if (cur.scrollHeight > cur.clientHeight + 24) {
        const distFromBottom = cur.scrollHeight - cur.scrollTop - cur.clientHeight;
        if (e.deltaY < 0) {
          cur.__agyplusLockedScrollTop = Math.max(0, cur.scrollTop + e.deltaY);
          cur.__agyplusScrollLockUntil = Date.now() + 15000;
        } else if (e.deltaY > 0) {
          if (distFromBottom < 90) {
            cur.__agyplusScrollLockUntil = 0;
          } else {
            cur.__agyplusLockedScrollTop = Math.min(
              cur.scrollHeight - cur.clientHeight,
              cur.scrollTop + e.deltaY
            );
          }
        }
        break;
      }
      cur = cur.parentElement;
    }
  };

  const onScrollGuard = (e) => {
    if (ctx.state.nativePreviewMode || ctx.state.smartScrollLock === false) return;
    const scroller = e.target;
    if (!scroller || scroller.nodeType !== 1) return;
    const lockUntil = scroller.__agyplusScrollLockUntil || 0;
    if (lockUntil <= Date.now()) return;
    const lockedTop = scroller.__agyplusLockedScrollTop;
    if (typeof lockedTop !== 'number') return;
    const distFromBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    if (distFromBottom < 24 && scroller.scrollTop - lockedTop > 140) {
      scroller.scrollTop = lockedTop;
    }
  };

  window.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('paste', onPaste, true);
  document.addEventListener('click', onInlinePinClick, true);
  window.addEventListener('wheel', onWheelScrollLock, { capture: true, passive: true });
  document.addEventListener('scroll', onScrollGuard, true);

  if (
    typeof ctx.areLateHostHooksReady === 'function' &&
    !ctx.areLateHostHooksReady() &&
    typeof ctx.ensureLateHostHooksReady === 'function'
  ) {
    const onLateHooksLoad = () => {
      if (ctx.state && ctx.state.nativePreviewMode) return;
      safeCall('ensureLateHostHooksReady', () => ctx.ensureLateHostHooksReady(true));
    };
    window.__AGYPLUS_HOOK_LOAD_HANDLER__ = onLateHooksLoad;
    document.addEventListener('DOMContentLoaded', onLateHooksLoad, { once: true });
    window.addEventListener('load', onLateHooksLoad, { once: true });
    window.__AGYPLUS_HOOK_RETRY_TIMERS__ = [800, 2200, 4500].map((delayMs) =>
      setTimeout(() => {
        if (ctx.state && ctx.state.nativePreviewMode) return;
        if (typeof ctx.areLateHostHooksReady === 'function' && ctx.areLateHostHooksReady()) return;
        safeCall('ensureLateHostHooksReady', () => ctx.ensureLateHostHooksReady(true));
      }, delayMs)
    );
  }
  if (window.__AGYPLUS_WCV_HOLE_TIMER__) {
    clearInterval(window.__AGYPLUS_WCV_HOLE_TIMER__);
  }
  window.__AGYPLUS_WCV_HOLE_TIMER__ = setInterval(() => {
    if (typeof ctx.reconcileWcvBrowserHoles === 'function') {
      safeCall('reconcileWcvBrowserHoles', () => ctx.reconcileWcvBrowserHoles());
    }
  }, 2000);

  window.__AGYPLUS_OBSERVER__ = domObserver;
  window.__AGYPLUS_KEYDOWN__ = onKeyDown;
  window.__AGYPLUS_PASTE__ = onPaste;
  window.__AGYPLUS_INLINE_PIN_CLICK__ = onInlinePinClick;
  window.__AGYPLUS_WHEEL_LOCK__ = onWheelScrollLock;
  window.__AGYPLUS_SCROLL_LOCK__ = onScrollGuard;
  window.__AGYPLUS_BOOT_OK__ = true;
};
