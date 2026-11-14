#!/usr/bin/env node
// Build `dist/chrome-extension/` AND `dist/agy-plus-extension.zip` (zero-dependency ZIP store)
// so any desktop browser on LAN or remote can download the extension directly.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { buildRuntimePayload, readModuleBundle } = require('../src/injector/runtime-payload');
const { CONFIG_DIR, IS_INSTALLED_IN_NODE_MODULES } = require('../src/core/config-store');

const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const EXT_DIR = path.join(DIST_DIR, 'chrome-extension');
const ZIP_FILE = path.join(DIST_DIR, 'agy-plus-extension.zip');
const pkg = require(path.join(ROOT, 'package.json'));

function resolveExtensionOutputPaths(explicitOutDir = '') {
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
  return {
    distDir,
    extDir: path.join(distDir, 'chrome-extension'),
    zipFile: path.join(distDir, 'agy-plus-extension.zip')
  };
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function createZipBuffer(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, data } of files) {
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const size = data.length;

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(size, 18);
    local.writeUInt32LE(size, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(size, 20);
    central.writeUInt32LE(size, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    localParts.push(local, data);
    centralParts.push(central);
    offset += local.length + size;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

function buildExtension({ outDir = '' } = {}) {
  const { extDir, zipFile } = resolveExtensionOutputPaths(outDir);
  const revision = crypto.createHash('sha1').update(readModuleBundle()).digest('hex').slice(0, 10);
  const body = buildRuntimePayload({ hostMode: 'web', revision: `ext-${revision}` });

  const contentScript = [
    '(function agyPlusExtensionEntry() {',
    '  if (window.__AGYPLUS_WEB_LOADED__) return;',
    '  window.__AGYPLUS_WEB_LOADED__ = true;',
    body,
    '})();',
    ''
  ].join('\n');

  const iconSizes = [16, 32, 48, 128];
  const iconsDirSrc = path.join(ROOT, 'assets', 'icons');
  const manifestIcons = {};
  const iconZipEntries = [];
  const extIconsDir = path.join(extDir, 'icons');
  fs.mkdirSync(extIconsDir, { recursive: true });

  for (const sz of iconSizes) {
    const fileName = `icon-${sz}.png`;
    const srcFile = path.join(iconsDirSrc, fileName);
    if (fs.existsSync(srcFile)) {
      const iconBuf = fs.readFileSync(srcFile);
      manifestIcons[String(sz)] = `icons/${fileName}`;
      fs.writeFileSync(path.join(extIconsDir, fileName), iconBuf);
      iconZipEntries.push({ name: `agy-plus-extension/icons/${fileName}`, data: iconBuf });
    }
  }

  const manifest = {
    manifest_version: 3,
    name: 'AGY+ Web 增强扩展',
    version: pkg.version,
    description: '为 Antigravity 网页端与远程会话提供中文汉化、排版调节、配额监控与提示词优化。',
    ...(Object.keys(manifestIcons).length ? { icons: manifestIcons } : {}),
    content_scripts: [
      {
        matches: ['https://antigravity.static.usercontent.goog/web/*'],
        all_frames: true,
        run_at: 'document_idle',
        world: 'MAIN',
        js: ['agy-plus.js']
      }
    ]
  };

  const manifestStr = JSON.stringify(manifest, null, 2);
  fs.mkdirSync(extDir, { recursive: true });
  fs.writeFileSync(path.join(extDir, 'manifest.json'), manifestStr, 'utf8');
  fs.writeFileSync(path.join(extDir, 'agy-plus.js'), contentScript, 'utf8');

  const zipBuf = createZipBuffer([
    { name: 'agy-plus-extension/manifest.json', data: Buffer.from(manifestStr, 'utf8') },
    { name: 'agy-plus-extension/agy-plus.js', data: Buffer.from(contentScript, 'utf8') },
    ...iconZipEntries
  ]);
  fs.writeFileSync(zipFile, zipBuf);

  return { dir: extDir, zipFile, zipBuf, revision };
}

module.exports = { buildExtension, resolveExtensionOutputPaths, EXT_DIR, ZIP_FILE };

if (require.main === module) {
  const r = buildExtension();
  console.log(`[extension] ${path.relative(ROOT, r.dir)} & ${path.relative(ROOT, r.zipFile)} (rev ${r.revision})`);
}
