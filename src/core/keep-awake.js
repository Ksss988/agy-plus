const { spawn } = require('child_process');

const LEASE_TTL_MS = 90 * 1000;

let activeChild = null;
let leaseExpiresAt = 0;
let leaseTimer = null;
let currentReason = '';
let activeTaskCount = 0;

function stopInhibitorProcess() {
  if (leaseTimer) {
    clearTimeout(leaseTimer);
    leaseTimer = null;
  }
  leaseExpiresAt = 0;
  currentReason = '';
  activeTaskCount = 0;
  if (activeChild) {
    const proc = activeChild;
    activeChild = null;
    try {
      proc.kill();
    } catch {}
  }
}

function startInhibitorProcess() {
  if (activeChild && !activeChild.killed && activeChild.exitCode === null) {
    return true;
  }
  activeChild = null;
  try {
    if (process.platform === 'win32') {
      const psScript = [
        '$code = @\'',
        '[DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]',
        'public static extern uint SetThreadExecutionState(uint esFlags);',
        '\'@',
        '$ste = Add-Type -MemberDefinition $code -Name "Win32SleepGuard" -Namespace Win32Functions -PassThru',
        '[void]$ste::SetThreadExecutionState(0x80000001)',
        'try { while ($true) { Start-Sleep -Seconds 30; [void]$ste::SetThreadExecutionState(0x80000001) } }',
        'finally { [void]$ste::SetThreadExecutionState(0x80000000) }'
      ].join('; ');
      const child = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', psScript],
        {
          stdio: 'ignore',
          windowsHide: true
        }
      );
      child.on('exit', () => {
        if (activeChild === child) activeChild = null;
      });
      child.on('error', () => {
        if (activeChild === child) activeChild = null;
      });
      child.unref();
      activeChild = child;
      return true;
    }
    if (process.platform === 'darwin') {
      const child = spawn('caffeinate', ['-i', '-t', '3600'], {
        stdio: 'ignore'
      });
      child.on('exit', () => {
        if (activeChild === child) activeChild = null;
      });
      child.on('error', () => {
        if (activeChild === child) activeChild = null;
      });
      child.unref();
      activeChild = child;
      return true;
    }
    const child = spawn(
      'systemd-inhibit',
      ['--what=sleep', '--who=AGY+', '--why=Active AI Agent Task', 'sleep', '3600'],
      { stdio: 'ignore' }
    );
    child.on('exit', () => {
      if (activeChild === child) activeChild = null;
    });
    child.on('error', () => {
      if (activeChild === child) activeChild = null;
    });
    child.unref();
    activeChild = child;
    return true;
  } catch {
    activeChild = null;
    return false;
  }
}

function setKeepAwakeState(options = {}) {
  const active = Boolean(options.active);
  const dryRun = Boolean(options.dryRun);
  if (!active) {
    stopInhibitorProcess();
    return getKeepAwakeStatus();
  }

  activeTaskCount = Math.max(1, Number(options.taskCount) || 1);
  currentReason = String(options.reason || 'running-tasks').slice(0, 80);
  leaseExpiresAt = Date.now() + LEASE_TTL_MS;

  if (leaseTimer) clearTimeout(leaseTimer);
  leaseTimer = setTimeout(() => {
    stopInhibitorProcess();
  }, LEASE_TTL_MS);
  if (typeof leaseTimer.unref === 'function') {
    leaseTimer.unref();
  }

  if (!dryRun) {
    startInhibitorProcess();
  }

  return getKeepAwakeStatus();
}

function getKeepAwakeStatus() {
  const now = Date.now();
  const isLeaseValid = leaseExpiresAt > now;
  if (!isLeaseValid && (activeChild || leaseExpiresAt > 0)) {
    stopInhibitorProcess();
  }
  const holding = Boolean(
    isLeaseValid && (activeChild ? activeChild.exitCode === null : true)
  );
  return {
    ok: true,
    holding,
    activeTaskCount: holding ? activeTaskCount : 0,
    reason: holding ? currentReason : '',
    leaseRemainingMs: holding ? Math.max(0, leaseExpiresAt - now) : 0,
    platform: process.platform
  };
}

module.exports = {
  LEASE_TTL_MS,
  setKeepAwakeState,
  getKeepAwakeStatus,
  stopInhibitorProcess
};
