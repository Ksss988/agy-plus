const fs = require('fs');
const path = require('path');

const MODULES_DIR = path.join(__dirname, 'modules');

function listModuleFiles() {
  if (!fs.existsSync(MODULES_DIR)) return [];
  return fs
    .readdirSync(MODULES_DIR)
    .filter((name) => name.endsWith('.js'))
    .sort()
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

module.exports = {
  MODULES_DIR,
  listModuleFiles,
  readModuleBundle,
  buildRuntimePayload
};
