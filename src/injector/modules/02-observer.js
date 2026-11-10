ctx.isInsideExt = function isInsideExt(node) {
  if (!node) return false;
  const el = node.nodeType === 1 ? node : node.parentElement;
  if (!el || typeof el.closest !== 'function') return false;
  return Boolean(el.closest('[data-agyplus-ext]'));
};

ctx.boot = function boot() {
  ctx.applyTypographyStyles();

  if (typeof ctx.applySidebarConvoLimit === 'function') {
    ctx.applySidebarConvoLimit();
  }

  if (typeof ctx.applyLabs === 'function') {
    ctx.applyLabs(ctx.state.labs);
  }

  if (typeof ctx.applyLanguage === 'function') {
    ctx.applyLanguage(ctx.state.language);
  }

  if (typeof ctx.ensureEntryButton === 'function') {
    ctx.ensureEntryButton();
  }

  if (typeof ctx.ensurePromptOptimizerButtons === 'function') {
    ctx.ensurePromptOptimizerButtons();
  }

  if (typeof ctx.startQuotaMonitorLoop === 'function') {
    ctx.startQuotaMonitorLoop();
  }

  if (typeof ctx.startEfficiencyLoop === 'function') {
    ctx.startEfficiencyLoop();
  }

  if (typeof ctx.startTelemetryAndAutopilotLoop === 'function') {
    ctx.startTelemetryAndAutopilotLoop();
  }

  if (ctx.wasModalOpen && typeof ctx.openModal === 'function') {
    ctx.openModal();
  }

  const domObserver = new MutationObserver((mutations) => {
    if (mutations.length > 0 && mutations.every((m) => ctx.isInsideExt(m.target))) {
      return;
    }

    if (!document.getElementById(ctx.STYLE_NODE_ID) || !document.getElementById(ctx.SVG_DEFS_ID)) {
      ctx.applyTypographyStyles();
    } else if (typeof ctx.syncOfficialColorfulLogo === 'function') {
      ctx.syncOfficialColorfulLogo();
    }

    if (typeof ctx.ensureEntryButton === 'function') {
      ctx.ensureEntryButton();
    }

    if (typeof ctx.ensurePromptOptimizerButtons === 'function') {
      ctx.ensurePromptOptimizerButtons();
    }

    if (typeof ctx.syncAllComposerQuotaPills === 'function') {
      ctx.syncAllComposerQuotaPills();
    }

    if (typeof ctx.syncComposerTelemetryPill === 'function') {
      ctx.syncComposerTelemetryPill();
    }

    if (typeof ctx.syncPromptSnippetsButtons === 'function') {
      ctx.syncPromptSnippetsButtons();
    }

    if (typeof ctx.handleDomMutations === 'function') {
      ctx.handleDomMutations(mutations);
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
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyP') {
      e.preventDefault();
      e.stopPropagation();
      if (typeof ctx.toggleModal === 'function') {
        ctx.toggleModal();
      }
      return;
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyQ') {
      if (ctx.state.draftQueueEnabled !== false && typeof ctx.enqueueCurrentComposerDraft === 'function') {
        if (ctx.enqueueCurrentComposerDraft()) {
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
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyS') {
      if (ctx.state.promptSnippetsEnabled !== false && typeof ctx.openSnippetsPopover === 'function') {
        const btn = document.querySelector('[data-agyplus-ext="prompt-snippets-btn"]');
        const card = btn ? btn.closest('.surface-composer-card') : document.querySelector('.surface-composer-card');
        if (card) {
          e.preventDefault();
          e.stopPropagation();
          ctx.openSnippetsPopover(btn, card);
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
      if (typeof ctx.closeQuotaPopover === 'function') ctx.closeQuotaPopover();
      if (typeof ctx.closeConvoOutlinePopover === 'function') ctx.closeConvoOutlinePopover();
      if (typeof ctx.closeTelemetryPopover === 'function') ctx.closeTelemetryPopover();
      if (typeof ctx.closeSnippetsPopover === 'function') ctx.closeSnippetsPopover();
      if (typeof ctx.closeModal === 'function') ctx.closeModal();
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

  window.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('paste', onPaste, true);
  window.__AGYPLUS_OBSERVER__ = domObserver;
  window.__AGYPLUS_KEYDOWN__ = onKeyDown;
  window.__AGYPLUS_PASTE__ = onPaste;
};
