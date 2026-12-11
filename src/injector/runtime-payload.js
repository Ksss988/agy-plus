const fs = require('fs');
const path = require('path');

const MODULES_DIR = path.join(__dirname, 'modules');

function listModuleFiles() {
  if (!fs.existsSync(MODULES_DIR)) return [];
  return fs
    .readdirSync(MODULES_DIR)
    .filter((name) => name.endsWith('.js'))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .map((name) => path.join(MODULES_DIR, name));
}

function readModuleBundle() {
  const files = listModuleFiles();
  return files
    .map((file) => {
      const code = fs.readFileSync(file, 'utf8');
      return `// [${path.basename(file)}]\n${code}`;
    })
    .join('\n\n');
}

function buildRuntimePayload(bootstrap = {}) {
  const bootstrapJson = JSON.stringify(bootstrap);
  const body = readModuleBundle();
  return [
    `window.__AGYPLUS_BOOTSTRAP__ = ${bootstrapJson};`,
    '(function mountAgyPlusRuntime() {',
    '  const bootCfg = window.__AGYPLUS_BOOTSTRAP__ || {};',
    '  const isWebMode =',
    '    bootCfg.hostMode === "web" ||',
    '    Boolean(window.__AGYPLUS_GATEWAY_ACTIVE__) ||',
    '    /(^|\\.)usercontent\\.goog$/i.test(location.hostname);',
    '  const en = window.electronNative;',
    '  const isDesktopWorkbench =',
    '    Boolean(',
    '      en &&',
    '        typeof en === "object" &&',
    '        (Object.isFrozen(en) ||',
    '          typeof en.getZoomLevel === "function" ||',
    '          typeof en.openExternal === "function")',
    '    ) ||',
    '    location.protocol === "vscode-file:" ||',
    '    location.protocol === "app:";',
    '  if (!isWebMode && !isDesktopWorkbench) return;',
    '  const ctx = {};',
    '  window.__AGYPLUS_CTX__ = ctx;',
    body,
    '  if (typeof ctx.boot === "function") {',
    '    try {',
    '      ctx.boot();',
    '    } catch (err) {',
    '      try { console.error("[AGY+] boot error:", err); } catch {}',
    '    }',
    '  }',
    '})();'
  ].join('\n');
}

function readNamedModules(fileNames) {
  return fileNames
    .map((name) => {
      const file = path.join(MODULES_DIR, name);
      if (!fs.existsSync(file)) return '';
      const code = fs.readFileSync(file, 'utf8');
      return `// [${name}]\n${code}`;
    })
    .filter(Boolean)
    .join('\n\n');
}

function buildSidecarI18nPayload(bootstrap = {}) {
  const lang = bootstrap && bootstrap.language === 'en-US' ? 'en-US' : 'zh-CN';
  const revision = String((bootstrap && bootstrap.revision) || '');
  const body = readNamedModules(['03b-i18n-dict.js', '04-i18n.js']);
  return [
    '(function mountAgyPlusSidecarI18n() {',
    `  const targetLang = ${JSON.stringify(lang)};`,
    `  const revision = ${JSON.stringify(revision)};`,
    '  try {',
    '    if (window.__AGYPLUS_SIDECAR_OBSERVER__) {',
    '      window.__AGYPLUS_SIDECAR_OBSERVER__.disconnect();',
    '      delete window.__AGYPLUS_SIDECAR_OBSERVER__;',
    '    }',
    '  } catch {}',
    '  const ctx = {',
    '    state: { language: targetLang, nativePreviewMode: false },',
    '    isSidecarI18n: true,',
    '    isInsideExt: () => false,',
    '    persistState: (patch) => {',
    '      if (patch && typeof patch === "object") Object.assign(ctx.state, patch);',
    '    }',
    '  };',
    '  window.__AGYPLUS_SIDECAR_I18N__ = true;',
    body,
    '  const applyNow = () => {',
    '    try {',
    '      if (typeof ctx.applyLanguage === "function") ctx.applyLanguage(ctx.state.language);',
    '    } catch {}',
    '  };',
    '  const startObserver = () => {',
    '    if (window.__AGYPLUS_SIDECAR_OBSERVER__) return;',
    '    if (!document.body || typeof MutationObserver !== "function") return;',
    '    applyNow();',
    '    const obs = new MutationObserver((mutations) => {',
    '      try {',
    '        if (typeof ctx.handleDomMutations === "function") ctx.handleDomMutations(mutations);',
    '      } catch {}',
    '    });',
    '    obs.observe(document.body, {',
    '      childList: true,',
    '      subtree: true,',
    '      characterData: true,',
    '      attributes: true,',
    '      attributeFilter: ["title", "placeholder", "aria-label"]',
    '    });',
    '    window.__AGYPLUS_SIDECAR_OBSERVER__ = obs;',
    '  };',
    '  if (document.body) {',
    '    startObserver();',
    '  } else {',
    '    document.addEventListener("DOMContentLoaded", startObserver, { once: true });',
    '    window.addEventListener("load", startObserver, { once: true });',
    '  }',
    '  window.__AGYPLUS_SIDECAR_I18N__ = true;',
    '  window.__AGYPLUS_REVISION__ = revision;',
    '  window.__AGYPLUS_LANG__ = targetLang;',
    '})();'
  ].join('\n');
}

module.exports = {
  MODULES_DIR,
  listModuleFiles,
  readModuleBundle,
  buildRuntimePayload,
  buildSidecarI18nPayload
};
