const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { IS_INSTALLED_IN_NODE_MODULES } = require('./config-store');

const WIN_REG_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const WIN_REG_VALUE = 'AGYPlus';
const MAC_PLIST_LABEL = 'com.agyplus.companion';
const LINUX_DESKTOP_NAME = 'agy-plus.desktop';

function getBridgeEntryPath() {
  return path.resolve(__dirname, '..', 'bridge', 'bridge-server.js');
}

function getMacPlistPath() {
  return path.join(os.homedir(), 'Library', 'LaunchAgents', `${MAC_PLIST_LABEL}.plist`);
}

function getLinuxDesktopPath() {
  const xdg = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(xdg, 'autostart', LINUX_DESKTOP_NAME);
}

function buildWindowsRunCommand() {
  if (!IS_INSTALLED_IN_NODE_MODULES) {
    const exePath = path.resolve(__dirname, '..', '..', 'AGYPlus.exe');
    if (fs.existsSync(exePath)) {
      return `"${exePath}" spawn-daemon --no-dialog`;
    }
  }
  const sysRoot = process.env.SystemRoot || 'C:\\Windows';
  const conhost = path.join(sysRoot, 'System32', 'conhost.exe');
  const nodeExe = process.execPath;
  const bridgeScript = getBridgeEntryPath();
  if (fs.existsSync(conhost)) {
    return `"${conhost}" --headless "${nodeExe}" "${bridgeScript}"`;
  }
  return `"${nodeExe}" "${bridgeScript}"`;
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getAutoStartStatus() {
  try {
    if (process.platform === 'win32') {
      const out = execFileSync('reg.exe', ['query', WIN_REG_KEY, '/v', WIN_REG_VALUE], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
        windowsHide: true
      });
      const match = out.match(/AGYPlus\s+REG_SZ\s+([^\r\n]+)/i);
      return {
        supported: true,
        enabled: Boolean(match && match[1]),
        platform: 'win32',
        target: `${WIN_REG_KEY}\\${WIN_REG_VALUE}`,
        command: match && match[1] ? match[1].trim() : ''
      };
    }

    if (process.platform === 'darwin') {
      const plistPath = getMacPlistPath();
      const exists = fs.existsSync(plistPath);
      return {
        supported: true,
        enabled: exists,
        platform: 'darwin',
        target: plistPath
      };
    }

    const desktopPath = getLinuxDesktopPath();
    const exists = fs.existsSync(desktopPath);
    return {
      supported: true,
      enabled: exists,
      platform: process.platform,
      target: desktopPath
    };
  } catch {
    return {
      supported: true,
      enabled: false,
      platform: process.platform,
      target:
        process.platform === 'win32'
          ? `${WIN_REG_KEY}\\${WIN_REG_VALUE}`
          : process.platform === 'darwin'
          ? getMacPlistPath()
          : getLinuxDesktopPath()
    };
  }
}

function enableAutoStart() {
  if (process.platform === 'win32') {
    const cmd = buildWindowsRunCommand();
    execFileSync(
      'reg.exe',
      ['add', WIN_REG_KEY, '/v', WIN_REG_VALUE, '/t', 'REG_SZ', '/d', cmd, '/f'],
      { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }
    );
    return getAutoStartStatus();
  }

  if (process.platform === 'darwin') {
    const plistPath = getMacPlistPath();
    fs.mkdirSync(path.dirname(plistPath), { recursive: true });
    const bridgeScript = getBridgeEntryPath();
    const plist = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
      '<plist version="1.0">',
      '<dict>',
      '  <key>Label</key>',
      `  <string>${MAC_PLIST_LABEL}</string>`,
      '  <key>ProgramArguments</key>',
      '  <array>',
      `    <string>${escapeXml(process.execPath)}</string>`,
      `    <string>${escapeXml(bridgeScript)}</string>`,
      '  </array>',
      '  <key>RunAtLoad</key>',
      '  <true/>',
      '  <key>KeepAlive</key>',
      '  <false/>',
      '  <key>StandardOutPath</key>',
      '  <string>/dev/null</string>',
      '  <key>StandardErrorPath</key>',
      '  <string>/dev/null</string>',
      '</dict>',
      '</plist>',
      ''
    ].join('\n');
    fs.writeFileSync(plistPath, plist, 'utf8');
    try {
      execFileSync('launchctl', ['unload', plistPath], { stdio: 'ignore' });
    } catch {}
    try {
      execFileSync('launchctl', ['load', plistPath], { stdio: 'ignore' });
    } catch {}
    return getAutoStartStatus();
  }

  const desktopPath = getLinuxDesktopPath();
  fs.mkdirSync(path.dirname(desktopPath), { recursive: true });
  const bridgeScript = getBridgeEntryPath();
  const desktop = [
    '[Desktop Entry]',
    'Type=Application',
    'Version=1.0',
    'Name=AGY+ Companion',
    'Comment=Background loopback companion for Antigravity',
    `Exec="${process.execPath}" "${bridgeScript}"`,
    'Terminal=false',
    'Hidden=false',
    'NoDisplay=true',
    'X-GNOME-Autostart-enabled=true',
    ''
  ].join('\n');
  fs.writeFileSync(desktopPath, desktop, 'utf8');
  return getAutoStartStatus();
}

function disableAutoStart() {
  if (process.platform === 'win32') {
    try {
      execFileSync('reg.exe', ['delete', WIN_REG_KEY, '/v', WIN_REG_VALUE, '/f'], {
        stdio: 'ignore',
        windowsHide: true
      });
    } catch {}
    return getAutoStartStatus();
  }

  if (process.platform === 'darwin') {
    const plistPath = getMacPlistPath();
    if (fs.existsSync(plistPath)) {
      try {
        execFileSync('launchctl', ['unload', plistPath], { stdio: 'ignore' });
      } catch {}
      try {
        fs.unlinkSync(plistPath);
      } catch {}
    }
    return getAutoStartStatus();
  }

  const desktopPath = getLinuxDesktopPath();
  if (fs.existsSync(desktopPath)) {
    try {
      fs.unlinkSync(desktopPath);
    } catch {}
  }
  return getAutoStartStatus();
}

function setAutoStart(enabled) {
  return enabled ? enableAutoStart() : disableAutoStart();
}

module.exports = {
  getAutoStartStatus,
  enableAutoStart,
  disableAutoStart,
  setAutoStart
};
