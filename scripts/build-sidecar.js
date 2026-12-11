#!/usr/bin/env node
'use strict';

// Build `dist/agy-plus-sidecar/`: standalone preview package for the official
// Antigravity native plugin / sidecar companion bundle (zero third-party deps).
const fs = require('fs');
const path = require('path');
const { installNativeSidecar } = require('../src/core/native-sidecar');

const ROOT = path.resolve(__dirname, '..');
const DEFAULT_OUT_DIR = path.join(ROOT, 'dist', 'agy-plus-sidecar');

function resolveSidecarOutputDir(explicitOutDir = '') {
  const custom = String(explicitOutDir || '').trim();
  if (custom) return path.resolve(custom);
  return DEFAULT_OUT_DIR;
}

function buildSidecarPreview(options = {}) {
  const outDir = resolveSidecarOutputDir(options.outDir);
  fs.mkdirSync(outDir, { recursive: true });
  const result = installNativeSidecar({
    ...options,
    targetDir: outDir,
    nodeExecPath: options.nodeExecPath || 'node'
  });
  return {
    ok: Boolean(result.ok),
    outDir,
    version: result.version,
    files: result.filesWritten.map((f) => path.relative(outDir, f).replace(/\\/g, '/')),
    filesWritten: result.filesWritten,
    status: result.status
  };
}

function parseCliArgs(argv) {
  const opts = {};
  for (let i = 2; i < argv.length; i += 1) {
    const arg = String(argv[i] || '');
    if (arg === '--out' && argv[i + 1]) {
      opts.outDir = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--out=')) {
      opts.outDir = arg.slice('--out='.length);
    } else if (arg === '--bridge-port' && argv[i + 1]) {
      opts.bridgePort = Number(argv[i + 1]);
      i += 1;
    }
  }
  return opts;
}

module.exports = {
  DEFAULT_OUT_DIR,
  resolveSidecarOutputDir,
  buildSidecarPreview
};

if (require.main === module) {
  const res = buildSidecarPreview(parseCliArgs(process.argv));
  console.log(
    `[sidecar] Built preview bundle at ${path.relative(ROOT, res.outDir)} (v${res.version}, ${res.files.length} files)`
  );
}
