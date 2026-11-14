#!/usr/bin/env node
// Build `dist/agy-plus.user.js`: the injector bundle wrapped as a userscript for browser /
// mobile sessions (Tampermonkey, Violentmonkey, Safari "Userscripts").
// The Antigravity web app renders inside a cross-origin iframe on
// `antigravity.static.usercontent.goog`, so the script must match that origin and run in frames.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { buildRuntimePayload, readModuleBundle } = require('../src/injector/runtime-payload');
const { CONFIG_DIR, IS_INSTALLED_IN_NODE_MODULES, normalizeGithubRepo } = require('../src/core/config-store');

const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const OUT_FILE = path.join(DIST_DIR, 'agy-plus.user.js');
const pkg = require(path.join(ROOT, 'package.json'));

function resolveUserscriptOutputPath(explicitOutDir = '') {
  let distDir = '';
  const explicit = String(explicitOutDir || '').trim();
  if (explicit) {
    distDir = path.resolve(explicit);
  } else if (!IS_INSTALLED_IN_NODE_MODULES && process.env.AGYPLUS_USER_CONFIG !== '1') {
    try {
      if (!fs.existsSync(DIST_DIR)) {
        fs.mkdirSync(DIST_DIR, { recursive: true });
      }
      fs.accessSync(DIST_DIR, fs.constants.W_OK);
      distDir = DIST_DIR;
    } catch {
      distDir = path.join(CONFIG_DIR, 'dist');
    }
  } else {
    distDir = path.join(CONFIG_DIR, 'dist');
  }
  return path.join(distDir, 'agy-plus.user.js');
}

function stamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}`;
}

function buildUserscript({ updateUrl = process.env.AGYPLUS_USERSCRIPT_URL || '', outDir = '' } = {}) {
  const repo = normalizeGithubRepo(
    process.env.AGYPLUS_GITHUB_REPO || pkg.repository?.url || pkg.repository
  );
  const resolvedUpdateUrl =
    String(updateUrl || '').trim() ||
    (repo ? `https://github.com/${repo}/releases/latest/download/agy-plus.user.js` : '');

  const revision = crypto.createHash('sha1').update(readModuleBundle()).digest('hex').slice(0, 10);
  const body = buildRuntimePayload({ hostMode: 'web', revision: `web-${revision}` });

  const icon32Path = path.join(ROOT, 'assets', 'icons', 'icon-32.png');
  const iconDataUrl = fs.existsSync(icon32Path)
    ? `data:image/png;base64,${fs.readFileSync(icon32Path).toString('base64')}`
    : '';

  const header = [
    '// ==UserScript==',
    '// @name         AGY+ Web',
    '// @namespace    agy-plus',
    `// @version      ${pkg.version}.${stamp()}`,
    '// @description  AGY+ for Antigravity web & mobile (remote control) sessions',
    ...(iconDataUrl ? [`// @icon         ${iconDataUrl}`] : []),
    '// @match        https://antigravity.static.usercontent.goog/web/*',
    '// @run-at       document-idle',
    '// @grant        none',
    '// @inject-into  page',
    ...(resolvedUpdateUrl ? [`// @updateURL    ${resolvedUpdateUrl}`, `// @downloadURL  ${resolvedUpdateUrl}`] : []),
    '// ==/UserScript==',
    ''
  ].join('\n');

  const guard = [
    '(function agyPlusWebEntry() {',
    "  if (window.__AGYPLUS_WEB_LOADED__) return;",
    '  window.__AGYPLUS_WEB_LOADED__ = true;',
    body,
    '})();',
    ''
  ].join('\n');

  const outFile = resolveUserscriptOutputPath(outDir);
  const code = header + guard;
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, code, 'utf8');
  return { file: outFile, revision, code, bytes: Buffer.byteLength(code) };
}

module.exports = { buildUserscript, resolveUserscriptOutputPath, OUT_FILE };

if (require.main === module) {
  const r = buildUserscript();
  console.log(`[userscript] ${path.relative(ROOT, r.file)} (${(r.bytes / 1024).toFixed(0)} KB, rev ${r.revision})`);
}
