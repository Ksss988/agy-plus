ctx.isInsideExt = function isInsideExt(node) {
  if (!node) return false;
  const el = node.nodeType === 1 ? node : node.parentElement;
  if (!el || typeof el.closest !== 'function') return false;
  return Boolean(el.closest('[data-agyplus-ext]'));
};

ctx.boot = function boot() {
  ctx.applyTypographyStyles();

  if (typeof ctx.applyLabs === 'function') {
    ctx.applyLabs(ctx.state.labs);
  }

  if (typeof ctx.applyLanguage === 'function') {
    ctx.applyLanguage(ctx.state.language);
  }

  if (typeof ctx.ensureEntryButton === 'function') {
    ctx.ensureEntryButton();
  }

  if (ctx.wasModalOpen && typeof ctx.openModal === 'function') {
    ctx.openModal();
  }

  const domObserver = new MutationObserver((mutations) => {
    if (!document.getElementById(ctx.STYLE_NODE_ID)) {
      ctx.applyTypographyStyles();
    }

    if (typeof ctx.ensureEntryButton === 'function') {
      ctx.ensureEntryButton();
    }

    if (typeof ctx.handleDomMutations === 'function') {
      ctx.handleDomMutations(mutations);
    }
  });

  domObserver.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['placeholder', 'title', 'aria-label']
  });

  const onKeyDown = (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyP') {
      e.preventDefault();
      e.stopPropagation();
      if (typeof ctx.toggleModal === 'function') {
        ctx.toggleModal();
      }
      return;
    }
    if (e.key === 'Escape' && typeof ctx.closeModal === 'function') {
      ctx.closeModal();
    }
  };

  window.addEventListener('keydown', onKeyDown, true);
  window.__AGYPLUS_OBSERVER__ = domObserver;
  window.__AGYPLUS_KEYDOWN__ = onKeyDown;
};
