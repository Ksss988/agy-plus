const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const TARGET_DIRS = ['bin', 'src', 'scripts'];

function collectJsFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectJsFiles(fullPath, out);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      out.push(fullPath);
    }
  }
  return out;
}

function main() {
  const files = [];
  for (const rel of TARGET_DIRS) {
    collectJsFiles(path.join(ROOT, rel), files);
  }

  for (const file of files) {
    const raw = fs.readFileSync(file, 'utf8');
    const source = raw.startsWith('#!') ? raw.replace(/^#!.*\r?\n/, '\n') : raw;
    new vm.Script(source, { filename: path.relative(ROOT, file) });
  }

  const modulesDir = path.join(ROOT, 'src', 'injector', 'modules');
  if (fs.existsSync(modulesDir)) {
    const payloadMod = require('../src/injector/runtime-payload');
    if (typeof payloadMod.buildRuntimePayload === 'function') {
      const bundle = payloadMod.buildRuntimePayload({ revision: 'test' });
      new vm.Script(bundle, { filename: 'assembled-runtime-payload.js' });
    }
  }

  console.log(`[check] Verified ${files.length} source files.`);
}

main();
