const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

function resolveAntigravityBinary(configuredPath) {
  if (configuredPath && fs.existsSync(configuredPath)) {
    return configuredPath;
  }

  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || '';
    const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
    const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';

    const winCandidates = [
      path.join(localAppData, 'Programs', 'Antigravity', 'Antigravity.exe'),
      path.join(localAppData, 'Programs', 'antigravity', 'Antigravity.exe'),
      path.join(localAppData, 'Antigravity', 'Antigravity.exe'),
      path.join(programFiles, 'Antigravity', 'Antigravity.exe'),
      path.join(programFilesX86, 'Antigravity', 'Antigravity.exe')
    ];

    for (const candidate of winCandidates) {
      if (candidate && fs.existsSync(candidate)) {
        return candidate;
      }
    }
  } else if (process.platform === 'darwin') {
    const macCandidate = '/Applications/Antigravity.app/Contents/MacOS/Antigravity';
    if (fs.existsSync(macCandidate)) {
      return macCandidate;
    }
  }

  return '';
}

function buildLaunchFlags(config) {
  const flags = [`--remote-debugging-port=${config.cdpPort}`];
  if (config.proxyUrl && String(config.proxyUrl).trim()) {
    flags.push(`--proxy-server=${String(config.proxyUrl).trim()}`);
  }
  return flags;
}

function launchAntigravityClient(binaryPath, config) {
  const flags = buildLaunchFlags(config);
  const child = spawn(binaryPath, flags, {
    detached: true,
    stdio: 'ignore'
  });
  child.unref();
  return { binaryPath, flags };
}

module.exports = {
  resolveAntigravityBinary,
  buildLaunchFlags,
  launchAntigravityClient
};
