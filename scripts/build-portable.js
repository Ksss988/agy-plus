#!/usr/bin/env node
// Build standalone GitHub Release artifacts in `dist/`:
//   1. `dist/AGYPlus-Setup-v<version>.exe` (double-click Windows GUI setup & uninstaller, on win32)
//   2. `dist/agy-plus-v<version>-portable.zip` (zero-dependency portable package + native AGYPlus.exe + web companions)
//   3. `dist/agy-plus-extension-v<version>.zip` (Chrome / Edge MV3 extension archive)
//   4. `dist/agy-plus.user.js` (Tampermonkey / Violentmonkey / Userscripts bundle)
//   5. `dist/SHA256SUMS.txt` (SHA-256 checksums for release verification)

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const pkg = require(path.join(ROOT, 'package.json'));

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function createZipBuffer(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const posixName = entry.name.replace(/\\/g, '/');
    const nameBuf = Buffer.from(posixName, 'utf8');
    const rawData = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, 'utf8');
    const crc = crc32(rawData);
    const uncompressedSize = rawData.length;

    const deflated = uncompressedSize > 64 ? zlib.deflateRawSync(rawData, { level: 9 }) : rawData;
    const useDeflate = deflated.length < uncompressedSize;
    const body = useDeflate ? deflated : rawData;
    const method = useDeflate ? 8 : 0;
    const compressedSize = body.length;
    const unixMode = entry.executable ? 0o100755 : 0o100644;
    const externalAttr = (unixMode << 16) >>> 0;

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressedSize, 18);
    local.writeUInt32LE(uncompressedSize, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE((3 << 8) | 20, 4); // Creator: Unix (3), version 2.0
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressedSize, 20);
    central.writeUInt32LE(uncompressedSize, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(externalAttr, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    localParts.push(local, body);
    centralParts.push(central);
    offset += local.length + compressedSize;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

function collectDirFiles(absDir, relPrefix, out = []) {
  if (!fs.existsSync(absDir)) return out;
  const entries = fs.readdirSync(absDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const item of entries) {
    const fullPath = path.join(absDir, item.name);
    const relPath = `${relPrefix}/${item.name}`;
    if (item.isDirectory()) {
      collectDirFiles(fullPath, relPath, out);
    } else if (item.isFile()) {
      out.push({
        relPath,
        data: fs.readFileSync(fullPath),
        executable:
          item.name.endsWith('.command') ||
          relPath === 'bin/agy-plus.js' ||
          (relPath.startsWith('src/hooks/') && item.name.endsWith('.js'))
      });
    }
  }
  return out;
}

function normalizeTextLineEndings(relPath, buf) {
  if (/\.(png|jpg|jpeg|gif|webp|ico|zip|exe|dll)$/i.test(relPath)) return buf;
  const text = buf.toString('utf8');
  if (relPath.endsWith('.bat') || relPath.endsWith('.cmd')) {
    return Buffer.from(text.replace(/\r?\n/g, '\r\n'), 'utf8');
  }
  return Buffer.from(text.replace(/\r\n/g, '\n'), 'utf8');
}

function sha256Hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function buildReleaseArtifacts() {
  fs.mkdirSync(DIST_DIR, { recursive: true });

  // 0. Ensure native Windows launcher (`AGYPlus.exe`) is built when running on win32
  const rootLauncherPath = path.join(ROOT, 'AGYPlus.exe');
  if (process.platform === 'win32') {
    const { buildLauncher, findCscCompiler } = require('./build-launcher');
    if (findCscCompiler()) {
      buildLauncher({ outputPath: rootLauncherPath });
    }
  }

  // 1. Build Userscript & Chrome/Edge MV3 Extension first
  require('./build-userscript').buildUserscript({ outDir: DIST_DIR });
  require('./build-extension').buildExtension({ outDir: DIST_DIR });

  const version = pkg.version;
  const userscriptPath = path.join(DIST_DIR, 'agy-plus.user.js');
  const rawExtZipPath = path.join(DIST_DIR, 'agy-plus-extension.zip');
  const versionedExtZipName = `agy-plus-extension-v${version}.zip`;
  const versionedExtZipPath = path.join(DIST_DIR, versionedExtZipName);
  fs.copyFileSync(rawExtZipPath, versionedExtZipPath);

  const distLauncherPath = path.join(DIST_DIR, 'AGYPlus.exe');
  try {
    if (fs.existsSync(distLauncherPath)) fs.unlinkSync(distLauncherPath);
  } catch {}

  // 2. Assemble Portable ZIP (`agy-plus/` root directory inside archive)
  const portableRootPrefix = 'agy-plus';
  const rawFiles = [];

  collectDirFiles(path.join(ROOT, 'bin'), 'bin', rawFiles);
  collectDirFiles(path.join(ROOT, 'src'), 'src', rawFiles);
  collectDirFiles(path.join(ROOT, 'assets'), 'assets', rawFiles);
  collectDirFiles(path.join(ROOT, 'docs'), 'docs', rawFiles);

  const explicitFiles = [
    'package.json',
    'LICENSE',
    'README.md',
    'README.en.md',
    'CHANGELOG.md',
    'CONTRIBUTING.md',
    'SECURITY.md',
    'AGYPlus.exe',
    'start-agy-plus.command',
    'scripts/build-launcher.js',
    'scripts/build-sidecar.js',
    'scripts/build-extension.js',
    'scripts/build-userscript.js',
    'scripts/serve-userscript.js'
  ];

  for (const rel of explicitFiles) {
    const abs = path.join(ROOT, rel);
    if (fs.existsSync(abs)) {
      rawFiles.push({
        relPath: rel,
        data: fs.readFileSync(abs),
        executable: rel.endsWith('.command') || rel.endsWith('.exe') || rel === 'bin/agy-plus.js'
      });
    }
  }

  // Embed pre-built web companions inside portable archive for zero-build convenience
  rawFiles.push({
    relPath: 'web-companion/agy-plus-extension.zip',
    data: fs.readFileSync(rawExtZipPath),
    executable: false
  });
  rawFiles.push({
    relPath: 'web-companion/agy-plus.user.js',
    data: fs.readFileSync(userscriptPath),
    executable: false
  });

  // Safety guard: ensure no hidden internal files, user config, or build artifacts enter portable zip
  const zipEntries = rawFiles.map((item) => {
    const topSeg = item.relPath.split('/')[0];
    if (
      topSeg.startsWith('.') ||
      topSeg === 'config' ||
      topSeg === 'dist' ||
      item.relPath.endsWith('.log')
    ) {
      throw new Error(`Invalid archive entry in portable archive: ${item.relPath}`);
    }
    return {
      name: `${portableRootPrefix}/${item.relPath}`,
      data: normalizeTextLineEndings(item.relPath, item.data),
      executable: item.executable
    };
  });

  const portableZipName = `agy-plus-v${version}-portable.zip`;
  const portableZipPath = path.join(DIST_DIR, portableZipName);
  const portableBuf = createZipBuffer(zipEntries);
  fs.writeFileSync(portableZipPath, portableBuf);

  // 3. Compile double-click Windows Setup Installer (`AGYPlus-Setup-v<version>.exe`) on win32
  const setupExeName = `AGYPlus-Setup-v${version}.exe`;
  const setupExePath = path.join(DIST_DIR, setupExeName);
  let hasSetupBinary = false;
  if (process.platform === 'win32') {
    const { buildInstaller } = require('./build-installer');
    const instRes = buildInstaller({
      portableZipPath,
      outputPath: setupExePath,
      version,
      allowSkip: true
    });
    hasSetupBinary = Boolean(instRes && !instRes.skipped && fs.existsSync(setupExePath));
  } else if (fs.existsSync(setupExePath)) {
    hasSetupBinary = true;
  }

  // 4. Generate SHA256SUMS.txt
  const releaseFiles = [
    ...(hasSetupBinary ? [setupExeName] : []),
    portableZipName,
    versionedExtZipName,
    'agy-plus.user.js'
  ];
  const sumLines = releaseFiles.map((fileName) => {
    const fileBuf = fs.readFileSync(path.join(DIST_DIR, fileName));
    return `${sha256Hex(fileBuf)}  ${fileName}`;
  });
  const sumsPath = path.join(DIST_DIR, 'SHA256SUMS.txt');
  fs.writeFileSync(sumsPath, `${sumLines.join('\n')}\n`, 'utf8');

  console.log(`[build-portable] Built release artifacts in ${DIST_DIR}:`);
  if (hasSetupBinary) {
    console.log(`  - ${setupExeName} (${(fs.statSync(setupExePath).size / (1024 * 1024)).toFixed(2)} MB)`);
  }
  console.log(`  - ${portableZipName} (${(portableBuf.length / 1024).toFixed(1)} KB, ${zipEntries.length} files)`);
  console.log(`  - ${versionedExtZipName} (${(fs.statSync(versionedExtZipPath).size / 1024).toFixed(1)} KB)`);
  console.log(`  - agy-plus.user.js (${(fs.statSync(userscriptPath).size / 1024).toFixed(1)} KB)`);
  console.log(`  - SHA256SUMS.txt`);
}

if (require.main === module) {
  buildReleaseArtifacts();
}

module.exports = { buildReleaseArtifacts };
