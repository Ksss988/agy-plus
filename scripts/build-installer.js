#!/usr/bin/env node
// Build standard Windows Setup Installer (`dist/AGYPlus-Setup-v<version>.exe`)
// via Inno Setup 6 (`ISCC.exe`) from the clean portable archive plus bundled official `runtime/node.exe`.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { extractZipBufferToDir } = require('../src/core/updater');
const { toFourPartVersion } = require('./build-launcher');

const ROOT = path.resolve(__dirname, '..');
const PKG_PATH = path.join(ROOT, 'package.json');
const DIST_DIR = path.join(ROOT, 'dist');
const ISS_PATH = path.join(ROOT, 'scripts', 'installer', 'agy-plus.iss');

function findIsccCompiler() {
  if (process.platform !== 'win32') return '';
  const candidates = [
    process.env.ISCC_PATH,
    process.env['ProgramFiles(x86)']
      ? path.join(process.env['ProgramFiles(x86)'], 'Inno Setup 6', 'ISCC.exe')
      : '',
    process.env.ProgramFiles
      ? path.join(process.env.ProgramFiles, 'Inno Setup 6', 'ISCC.exe')
      : '',
    process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, 'Programs', 'Inno Setup 6', 'ISCC.exe')
      : ''
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return path.resolve(candidate);
  }
  try {
    const hit = execFileSync('where.exe', ['ISCC.exe'], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 3000,
      stdio: ['ignore', 'pipe', 'ignore']
    })
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find(Boolean);
    if (hit && fs.existsSync(hit)) return path.resolve(hit);
  } catch {}
  return '';
}

function validateBundledNodeBinary(nodeExePath) {
  if (!fs.existsSync(nodeExePath)) {
    throw new Error(`Node.js runtime binary not found for bundling: ${nodeExePath}`);
  }
  const stat = fs.statSync(nodeExePath);
  if (!stat.isFile() || stat.size < 64) {
    throw new Error(`Invalid bundled node.exe binary (too small): ${nodeExePath}`);
  }

  const fd = fs.openSync(nodeExePath, 'r');
  let machine = 0;
  try {
    const dosBuf = Buffer.alloc(64);
    if (fs.readSync(fd, dosBuf, 0, 64, 0) < 64 || dosBuf.readUInt16LE(0) !== 0x5a4d) {
      throw new Error(`Bundled node.exe is missing valid MZ DOS header: ${nodeExePath}`);
    }
    const peOffset = dosBuf.readUInt32LE(0x3c);
    if (peOffset + 6 > stat.size) {
      throw new Error(`Bundled node.exe has invalid PE header offset (${peOffset}): ${nodeExePath}`);
    }
    const peBuf = Buffer.alloc(6);
    if (fs.readSync(fd, peBuf, 0, 6, peOffset) < 6 || peBuf.readUInt32LE(0) !== 0x00004550) {
      throw new Error(`Bundled node.exe is missing valid PE\\0\\0 signature: ${nodeExePath}`);
    }
    machine = peBuf.readUInt16LE(4);
    if (machine !== 0x8664) {
      throw new Error(
        `Bundled runtime/node.exe must be x64 PE machine 0x8664, got 0x${machine.toString(16)} (${nodeExePath})`
      );
    }
  } finally {
    fs.closeSync(fd);
  }

  let nodeVer = '';
  try {
    nodeVer = execFileSync(nodeExePath, ['--version'], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 5000,
      stdio: ['ignore', 'pipe', 'pipe']
    }).trim();
  } catch (err) {
    throw new Error(`Failed to execute bundled node.exe --version (${nodeExePath}): ${err.message}`);
  }

  const verMatch = nodeVer.match(/^v?(\d+)\.(\d+)\.(\d+)/i);
  if (!verMatch) {
    throw new Error(`Unable to parse bundled node.exe version from "${nodeVer}" (${nodeExePath})`);
  }
  const major = Number(verMatch[1]);
  if (!Number.isFinite(major) || major < 18) {
    throw new Error(`Bundled runtime/node.exe must be Node.js >= 18.0.0, got ${nodeVer} (${nodeExePath})`);
  }

  return { nodeVer, major, machine };
}

function buildThirdPartyNotices(nodeExePath, knownNodeVer = '') {
  let nodeVer = knownNodeVer;
  if (!nodeVer) {
    try {
      nodeVer = execFileSync(nodeExePath, ['--version'], {
        encoding: 'utf8',
        windowsHide: true,
        timeout: 4000,
        stdio: ['ignore', 'pipe', 'ignore']
      }).trim();
    } catch {}
  }

  return [
    'Third-Party Runtime Notice',
    '',
    `This installer bundles an unmodified official Node.js ${nodeVer || ''} (${process.arch}) runtime binary`,
    '(runtime/node.exe) signed by OpenJS Foundation so Windows users can run AGY+ directly.',
    '',
    'Node.js is distributed under the MIT License and bundled dependency licenses.',
    'Official website & source code: https://nodejs.org/',
    ''
  ].join('\r\n');
}

function buildInstaller(options = {}) {
  const pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
  const version = String(options.version || pkg.version || '0.1.0').trim();
  const portableZipPath = path.resolve(
    options.portableZipPath || path.join(DIST_DIR, `agy-plus-v${version}-portable.zip`)
  );
  const outputPath = path.resolve(
    options.outputPath || path.join(DIST_DIR, `AGYPlus-Setup-v${version}.exe`)
  );
  const allowSkip = Boolean(options.allowSkip);

  if (process.platform !== 'win32') {
    if (fs.existsSync(outputPath)) {
      console.log(
        `[build-installer] Non-Windows host (${process.platform}); preserving existing ${path.basename(outputPath)}.`
      );
      return { ok: true, skipped: true, existing: true, outputPath };
    }
    if (allowSkip) {
      console.log(
        `[build-installer] Non-Windows host (${process.platform}); skipping Inno Setup build (--allow-skip).`
      );
      return { ok: true, skipped: true, existing: false, outputPath };
    }
    throw new Error(
      `Cannot compile ${path.basename(outputPath)} on ${process.platform} (requires Windows Inno Setup 6 ISCC.exe).`
    );
  }

  const isccPath = findIsccCompiler();
  if (!isccPath) {
    if (allowSkip) {
      console.log('[build-installer] ISCC.exe (Inno Setup 6) not found; skipping installer build (--allow-skip).');
      return { ok: true, skipped: true, existing: false, outputPath };
    }
    throw new Error('Inno Setup 6 (ISCC.exe) was not found. Install JRSoftware.InnoSetup or set ISCC_PATH.');
  }
  if (!fs.existsSync(ISS_PATH)) {
    throw new Error(`Inno Setup script not found: ${ISS_PATH}`);
  }
  if (!fs.existsSync(portableZipPath)) {
    throw new Error(`Portable ZIP payload not found: ${portableZipPath} (run build:portable first)`);
  }

  const nodeExePath = path.resolve(
    options.nodeExePath || process.env.AGYPLUS_BUNDLE_NODE_EXE || process.execPath
  );
  const nodeInfo = validateBundledNodeBinary(nodeExePath);
  const appNumericVersion = toFourPartVersion(version);

  const outDir = path.dirname(outputPath);
  const outBaseName = path.basename(outputPath, path.extname(outputPath));
  fs.mkdirSync(outDir, { recursive: true });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agyplus-inno-'));
  try {
    const zipBuf = fs.readFileSync(portableZipPath);
    extractZipBufferToDir(zipBuf, tmpDir);

    const stageDir = fs.existsSync(path.join(tmpDir, 'agy-plus', 'package.json'))
      ? path.join(tmpDir, 'agy-plus')
      : tmpDir;
    const runtimeDir = path.join(stageDir, 'runtime');
    fs.mkdirSync(runtimeDir, { recursive: true });
    fs.copyFileSync(nodeExePath, path.join(runtimeDir, 'node.exe'));
    fs.writeFileSync(
      path.join(runtimeDir, 'THIRD_PARTY_NOTICES.txt'),
      buildThirdPartyNotices(nodeExePath, nodeInfo.nodeVer),
      'utf8'
    );

    execFileSync(
      isccPath,
      [
        '/Q',
        `/DAppVersion=${version}`,
        `/DAppNumericVersion=${appNumericVersion}`,
        `/DStageDir=${stageDir}`,
        `/DOutputDir=${outDir}`,
        `/DOutputBaseName=${outBaseName}`,
        `/DRepoRoot=${ROOT}`,
        ISS_PATH
      ],
      {
        cwd: ROOT,
        encoding: 'utf8',
        windowsHide: true,
        timeout: 120000,
        stdio: ['ignore', 'pipe', 'pipe']
      }
    );

    if (!fs.existsSync(outputPath)) {
      throw new Error(`ISCC.exe finished without producing ${outputPath}`);
    }
    const sizeMb = (fs.statSync(outputPath).size / (1024 * 1024)).toFixed(2);
    console.log(`[build-installer] Compiled ${path.basename(outputPath)} (${sizeMb} MB, Inno Setup 6 + bundled Node.js)`);
    return { ok: true, skipped: false, outputPath, isccPath, bundledNode: true };
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {}
  }
}

if (require.main === module) {
  const cliArgs = process.argv.slice(2);
  const allowSkip = cliArgs.includes('--allow-skip');
  const outArg = cliArgs.find((a) => a.startsWith('--out='));
  const zipArg = cliArgs.find((a) => a.startsWith('--zip='));
  const nodeArg = cliArgs.find((a) => a.startsWith('--node='));
  buildInstaller({
    allowSkip,
    ...(outArg ? { outputPath: outArg.slice('--out='.length).trim() } : {}),
    ...(zipArg ? { portableZipPath: zipArg.slice('--zip='.length).trim() } : {}),
    ...(nodeArg ? { nodeExePath: nodeArg.slice('--node='.length).trim() } : {})
  });
}

module.exports = {
  buildInstaller,
  findIsccCompiler,
  validateBundledNodeBinary
};
