const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

function resolveAntigravityDataDirs() {
  const home = os.homedir();
  const agyRoot = path.join(home, '.gemini', 'antigravity');
  let appDataRoot = '';
  if (process.platform === 'win32') {
    const roaming = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    appDataRoot = path.join(roaming, 'Antigravity');
  } else if (process.platform === 'darwin') {
    appDataRoot = path.join(home, 'Library', 'Application Support', 'Antigravity');
  } else {
    const xdg = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
    appDataRoot = path.join(xdg, 'Antigravity');
  }
  return {
    agyRoot,
    brainDir: path.join(agyRoot, 'brain'),
    conversationsDir: path.join(agyRoot, 'conversations'),
    summariesDb: path.join(agyRoot, 'conversation_summaries.db'),
    globalScratchDir: path.join(agyRoot, 'scratch'),
    crashesDir: path.join(agyRoot, 'crashes'),
    logDir: path.join(agyRoot, 'log'),
    appDataRoot,
    renderCacheDirs: ['Cache', 'Code Cache', 'GPUCache', 'GrShaderCache'].map((name) => ({
      name,
      dir: path.join(appDataRoot, name)
    }))
  };
}

const PROTECTED_UPDATER_DIRS = new Set([
  'update',
  'updates',
  'pending',
  'squirreltemp',
  'shipit',
  'antigravity-updater'
]);

const PROTECTED_INSTALLER_FILE_RE = /\.(exe|msi|dmg|pkg|appimage|deb|rpm|nupkg)$/i;
const SQLITE_SIDECAR_RE = /^(.+\.db)-(wal|shm)$/i;

function normalizePathKey(p) {
  const resolved = path.resolve(String(p || ''));
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function isSqliteSidecarFile(filePath) {
  const base = path.basename(String(filePath || ''));
  return SQLITE_SIDECAR_RE.test(base);
}

function getSqliteParentDbPath(filePath) {
  const raw = String(filePath || '');
  const base = path.basename(raw);
  const m = base.match(SQLITE_SIDECAR_RE);
  if (!m) return '';
  return path.join(path.dirname(raw), m[1]);
}

function getSqliteSidecarKind(filePath) {
  const base = path.basename(String(filePath || ''));
  const m = base.match(SQLITE_SIDECAR_RE);
  return m ? m[2].toLowerCase() : '';
}

function hasActiveParentDb(sidecarPath) {
  const parentDb = getSqliteParentDbPath(sidecarPath);
  if (!parentDb) return false;
  try {
    fs.lstatSync(parentDb);
    return true;
  } catch {
    return false;
  }
}

function getSqliteSafeDeletePriority(fileName) {
  const lower = String(fileName || '').toLowerCase();
  if (lower.endsWith('.pb')) return 0;
  if (lower.endsWith('.db')) return 2;
  if (lower.endsWith('.db-wal')) return 3;
  if (lower.endsWith('.db-shm')) return 4;
  return 1;
}

function isProtectedUpdaterEntry(entryName) {
  const raw = String(entryName || '').trim();
  if (!raw) return true;
  const lower = raw.toLowerCase();
  if (PROTECTED_UPDATER_DIRS.has(lower)) return true;
  if (PROTECTED_INSTALLER_FILE_RE.test(lower)) return true;
  return false;
}

function hasProtectedUpdaterSegment(targetPath, rootPath) {
  const rel = path.relative(path.resolve(rootPath), path.resolve(targetPath));
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return true;
  const parts = rel.split(/[\\/]+/).filter(Boolean);
  return parts.some((seg) => isProtectedUpdaterEntry(seg));
}

function isRealPathInsideRoot(targetPath, rootPath) {
  try {
    const realRoot = fs.realpathSync(path.resolve(rootPath));
    const realTarget = fs.realpathSync(path.resolve(targetPath));
    if (process.platform === 'win32') {
      const rLower = realRoot.toLowerCase().replace(/[\\/]+$/, '');
      const tLower = realTarget.toLowerCase();
      return tLower.startsWith(`${rLower}${path.sep}`);
    }
    const rClean = realRoot.replace(/\/+$/, '');
    return realTarget.startsWith(`${rClean}${path.sep}`);
  } catch {
    return false;
  }
}

function measureDirRecursive(dirPath, maxDepth = 6, depth = 0) {
  let bytes = 0;
  let files = 0;
  let latestMtimeMs = 0;
  if (depth > maxDepth || !dirPath) return { bytes, files, latestMtimeMs };
  if (depth > 0 && isProtectedUpdaterEntry(path.basename(dirPath))) {
    return { bytes, files, latestMtimeMs };
  }
  try {
    const dirStat = fs.lstatSync(dirPath);
    if (dirStat.isSymbolicLink() || !dirStat.isDirectory()) {
      return { bytes, files, latestMtimeMs };
    }
  } catch {
    return { bytes, files, latestMtimeMs };
  }

  let names;
  try {
    names = fs.readdirSync(dirPath);
  } catch {
    return { bytes, files, latestMtimeMs };
  }
  for (const name of names) {
    if (isProtectedUpdaterEntry(name)) continue;
    const full = path.join(dirPath, name);
    try {
      const st = fs.lstatSync(full);
      if (st.isSymbolicLink()) continue;
      if (st.isDirectory()) {
        const sub = measureDirRecursive(full, maxDepth, depth + 1);
        bytes += sub.bytes;
        files += sub.files;
        if (sub.latestMtimeMs > latestMtimeMs) latestMtimeMs = sub.latestMtimeMs;
      } else if (st.isFile()) {
        bytes += st.size || 0;
        files += 1;
        if (st.mtimeMs > latestMtimeMs) latestMtimeMs = st.mtimeMs;
      }
    } catch {}
  }
  return { bytes, files, latestMtimeMs };
}

function safeStatFile(filePath) {
  if (!filePath || isProtectedUpdaterEntry(path.basename(filePath))) {
    return { bytes: 0, mtimeMs: 0 };
  }
  try {
    const st = fs.lstatSync(filePath);
    if (!st.isSymbolicLink() && st.isFile()) {
      return { bytes: st.size || 0, mtimeMs: st.mtimeMs || 0 };
    }
  } catch {}
  return { bytes: 0, mtimeMs: 0 };
}

const taskStatCache = new Map();

function inspectBrainTaskDir(taskDir, taskId) {
  let latestMtimeMs = 0;
  let rootMtimeMs = 0;
  try {
    const rootSt = fs.lstatSync(taskDir);
    if (rootSt.isSymbolicLink() || !rootSt.isDirectory()) return null;
    rootMtimeMs = Math.round(rootSt.mtimeMs || 0);
    latestMtimeMs = rootMtimeMs;
  } catch {
    return null;
  }

  const sysGenDir = path.join(taskDir, '.system_generated');
  const fullLogStat = safeStatFile(path.join(sysGenDir, 'logs', 'transcript_full.jsonl'));
  const compactLogStat = safeStatFile(path.join(sysGenDir, 'logs', 'transcript.jsonl'));
  let stepsDirMtime = 0;
  try {
    const stepsSt = fs.lstatSync(path.join(sysGenDir, 'steps'));
    if (!stepsSt.isSymbolicLink()) stepsDirMtime = Math.round(stepsSt.mtimeMs || 0);
  } catch {}
  let scratchDirMtime = 0;
  try {
    const scratchSt = fs.lstatSync(path.join(taskDir, 'scratch'));
    if (!scratchSt.isSymbolicLink()) scratchDirMtime = Math.round(scratchSt.mtimeMs || 0);
  } catch {}

  const sig = `${rootMtimeMs}:${Math.round(compactLogStat.mtimeMs)}:${Math.round(
    fullLogStat.mtimeMs
  )}:${stepsDirMtime}:${scratchDirMtime}`;
  const cached = taskStatCache.get(taskId);
  if (cached && cached.sig === sig) {
    return { ...cached.data };
  }

  const stepsStat = measureDirRecursive(path.join(sysGenDir, 'steps'), 4);

  if (compactLogStat.mtimeMs > latestMtimeMs) latestMtimeMs = compactLogStat.mtimeMs;
  if (fullLogStat.mtimeMs > latestMtimeMs) latestMtimeMs = fullLogStat.mtimeMs;

  let sandboxBytes = 0;
  let sandboxFiles = 0;
  for (const subName of ['scratch', 'browser_sandbox', 'browser_evidence', '.tempmediaStorage']) {
    const subStat = measureDirRecursive(path.join(taskDir, subName), 5);
    sandboxBytes += subStat.bytes;
    sandboxFiles += subStat.files;
    if (subStat.latestMtimeMs > latestMtimeMs) latestMtimeMs = subStat.latestMtimeMs;
  }

  let artifactBytes = 0;
  let artifactFiles = 0;
  const artifactNames = [];
  let mediaBytes = 0;
  let mediaFiles = 0;

  try {
    const rootNames = fs.readdirSync(taskDir);
    for (const name of rootNames) {
      if (isProtectedUpdaterEntry(name)) continue;
      const fp = path.join(taskDir, name);
      let lst;
      try {
        lst = fs.lstatSync(fp);
      } catch {
        continue;
      }
      if (lst.isSymbolicLink() || !lst.isFile()) continue;
      const bytes = lst.size || 0;
      const mtimeMs = lst.mtimeMs || 0;
      if (mtimeMs > latestMtimeMs) latestMtimeMs = mtimeMs;
      if (/\.(md|json)$/i.test(name) && !name.endsWith('.metadata.json')) {
        artifactBytes += bytes;
        artifactFiles += 1;
        if (name.endsWith('.md') && artifactNames.length < 4) {
          artifactNames.push(name.replace(/\.md$/i, ''));
        }
      } else if (/\.(png|jpg|jpeg|webp|gif|mp4|webm)$/i.test(name)) {
        mediaBytes += bytes;
        mediaFiles += 1;
      } else {
        artifactBytes += bytes;
        artifactFiles += 1;
      }
    }
  } catch {}

  const uploadedStat = measureDirRecursive(path.join(taskDir, '.user_uploaded'), 3);
  mediaBytes += uploadedStat.bytes;
  mediaFiles += uploadedStat.files;

  const stepsBytes = stepsStat.bytes;
  const stepsFiles = stepsStat.files;
  const fullLogsBytes = fullLogStat.bytes;
  const fullLogsFiles = fullLogStat.bytes > 0 ? 1 : 0;
  const compactLogsBytes = compactLogStat.bytes;
  const compactLogsFiles = compactLogStat.bytes > 0 ? 1 : 0;

  const totalBytes =
    stepsBytes +
    fullLogsBytes +
    compactLogsBytes +
    sandboxBytes +
    artifactBytes +
    mediaBytes;
  const fileCount =
    stepsFiles +
    fullLogsFiles +
    compactLogsFiles +
    sandboxFiles +
    artifactFiles +
    mediaFiles;

  const item = {
    id: taskId,
    totalBytes,
    fileCount,
    mtimeMs: Math.round(latestMtimeMs),
    stepsBytes,
    stepsFiles,
    fullLogsBytes,
    fullLogsFiles,
    compactLogsBytes,
    sandboxBytes,
    sandboxFiles,
    artifactBytes,
    artifactFiles,
    artifactNames,
    mediaBytes,
    mediaFiles
  };
  taskStatCache.set(taskId, { sig, data: item });
  return { ...item };
}

function scanAntigravityCache(options = {}) {
  const keepRecentCount = Math.max(1, Math.min(50, Number(options.keepRecentCount) || 5));
  const activeIdSet = new Set(
    Array.isArray(options.activeIds)
      ? options.activeIds.map((id) => String(id || '').trim()).filter(Boolean)
      : []
  );
  const includeLogs = options.includeLogs !== false;
  const dirs = resolveAntigravityDataDirs();

  const tasks = [];
  if (fs.existsSync(dirs.brainDir)) {
    try {
      const names = fs.readdirSync(dirs.brainDir);
      for (const name of names) {
        if (isProtectedUpdaterEntry(name)) continue;
        const item = inspectBrainTaskDir(path.join(dirs.brainDir, name), name);
        if (item) tasks.push(item);
      }
    } catch {}
  }

  tasks.sort((a, b) => b.mtimeMs - a.mtimeMs);
  tasks.forEach((t, idx) => {
    const isActive = activeIdSet.has(t.id);
    const isRecent = idx < keepRecentCount;
    t.isActive = isActive;
    t.isRecent = isRecent;
    t.isProtected = isActive || isRecent;
    t.reclaimableBytes = t.isProtected
      ? 0
      : t.stepsBytes + t.sandboxBytes + (includeLogs ? t.fullLogsBytes : 0);
    t.reclaimableFiles = t.isProtected
      ? 0
      : t.stepsFiles + t.sandboxFiles + (includeLogs ? t.fullLogsFiles : 0);
  });

  let totalStepBytes = 0;
  let reclaimableStepBytes = 0;
  let totalSandboxBytes = 0;
  let reclaimableSandboxBytes = 0;
  let totalFullLogBytes = 0;
  let reclaimableFullLogBytes = 0;
  let totalBrainBytes = 0;
  let totalReclaimableBrainBytes = 0;
  let totalReclaimableBrainFiles = 0;

  for (const t of tasks) {
    totalBrainBytes += t.totalBytes;
    totalStepBytes += t.stepsBytes;
    totalSandboxBytes += t.sandboxBytes;
    totalFullLogBytes += t.fullLogsBytes;
    if (!t.isProtected) {
      reclaimableStepBytes += t.stepsBytes;
      reclaimableSandboxBytes += t.sandboxBytes;
      reclaimableFullLogBytes += includeLogs ? t.fullLogsBytes : 0;
      totalReclaimableBrainBytes += t.reclaimableBytes;
      totalReclaimableBrainFiles += t.reclaimableFiles;
    }
  }

  const crashesStat = measureDirRecursive(dirs.crashesDir, 2);
  const logsStat = measureDirRecursive(dirs.logDir, 2);
  let renderCacheBytes = 0;
  let renderCacheFiles = 0;
  for (const rc of dirs.renderCacheDirs) {
    const st = measureDirRecursive(rc.dir, 3);
    renderCacheBytes += st.bytes;
    renderCacheFiles += st.files;
  }

  const conversationsStat = measureDirRecursive(dirs.conversationsDir, 2);
  const summariesDbStat = safeStatFile(dirs.summariesDb);
  const protectedCoreBytes =
    conversationsStat.bytes +
    summariesDbStat.bytes +
    (totalBrainBytes - totalReclaimableBrainBytes);

  const totalReclaimableBytes =
    totalReclaimableBrainBytes + crashesStat.bytes + renderCacheBytes;
  const totalReclaimableFiles =
    totalReclaimableBrainFiles + crashesStat.files + renderCacheFiles;

  const topTasks = [...tasks]
    .filter((t) => t.totalBytes >= 64 * 1024)
    .sort((a, b) => b.totalBytes - a.totalBytes)
    .slice(0, 25)
    .map((t) => ({
      id: t.id,
      totalBytes: t.totalBytes,
      reclaimableBytes: t.reclaimableBytes,
      reclaimableFiles: t.reclaimableFiles,
      fileCount: t.fileCount,
      mtimeMs: t.mtimeMs,
      stepsBytes: t.stepsBytes,
      sandboxBytes: t.sandboxBytes,
      fullLogsBytes: t.fullLogsBytes,
      artifactNames: t.artifactNames,
      isActive: t.isActive,
      isRecent: t.isRecent,
      isProtected: t.isProtected
    }));

  return {
    scannedAt: Date.now(),
    keepRecentCount,
    taskCount: tasks.length,
    protectedTaskCount: tasks.filter((t) => t.isProtected).length,
    totalScannedBytes: totalReclaimableBytes + protectedCoreBytes,
    totalReclaimableBytes,
    totalReclaimableFiles,
    protectedCoreBytes,
    categories: {
      stepOutputs: {
        totalBytes: totalStepBytes,
        reclaimableBytes: reclaimableStepBytes
      },
      tempSandbox: {
        totalBytes: totalSandboxBytes,
        reclaimableBytes: reclaimableSandboxBytes
      },
      verboseLogs: {
        totalBytes: totalFullLogBytes + crashesStat.bytes + logsStat.bytes,
        reclaimableBytes: reclaimableFullLogBytes + crashesStat.bytes
      },
      appRenderCache: {
        totalBytes: renderCacheBytes,
        reclaimableBytes: renderCacheBytes,
        fileCount: renderCacheFiles
      },
      conversationsDb: {
        totalBytes: conversationsStat.bytes + summariesDbStat.bytes,
        fileCount: conversationsStat.files + (summariesDbStat.bytes > 0 ? 1 : 0)
      }
    },
    topTasks
  };
}

function removeDirectoryContentsSafe(dirPath, allowedRoot) {
  let freedBytes = 0;
  let deletedFiles = 0;
  let skippedLocked = 0;
  if (!dirPath || !allowedRoot) return { freedBytes, deletedFiles, skippedLocked };
  const resolvedTarget = path.resolve(dirPath);
  const resolvedRoot = path.resolve(allowedRoot);
  if (!resolvedTarget.startsWith(resolvedRoot + path.sep)) {
    return { freedBytes, deletedFiles, skippedLocked };
  }
  if (hasProtectedUpdaterSegment(resolvedTarget, resolvedRoot)) {
    return { freedBytes, deletedFiles, skippedLocked };
  }
  try {
    const dirSt = fs.lstatSync(resolvedTarget);
    if (dirSt.isSymbolicLink() || !dirSt.isDirectory()) {
      return { freedBytes, deletedFiles, skippedLocked };
    }
  } catch {
    return { freedBytes, deletedFiles, skippedLocked };
  }
  if (!isRealPathInsideRoot(resolvedTarget, resolvedRoot)) {
    return { freedBytes, deletedFiles, skippedLocked };
  }

  let names = [];
  try {
    names = fs.readdirSync(resolvedTarget);
  } catch {
    return { freedBytes, deletedFiles, skippedLocked };
  }

  // Enforce SQLite-safe deletion order within any directory: .pb -> regular -> .db -> .db-wal -> .db-shm
  names.sort((a, b) => {
    const pa = getSqliteSafeDeletePriority(a);
    const pb = getSqliteSafeDeletePriority(b);
    if (pa !== pb) return pa - pb;
    return a.localeCompare(b);
  });

  const lockedDbPaths = new Set();

  for (const name of names) {
    if (isProtectedUpdaterEntry(name)) continue;
    const full = path.join(resolvedTarget, name);
    try {
      const lst = fs.lstatSync(full);
      if (lst.isSymbolicLink()) continue;
      if (lst.isDirectory()) {
        const sub = removeDirectoryContentsSafe(full, resolvedRoot);
        freedBytes += sub.freedBytes;
        deletedFiles += sub.deletedFiles;
        skippedLocked += sub.skippedLocked;
        try {
          fs.rmdirSync(full);
        } catch {}
      } else if (lst.isFile()) {
        if (!isRealPathInsideRoot(full, resolvedRoot)) continue;
        // Guard SQLite WAL/SHM sidecars: NEVER delete -wal/-shm if parent .db is locked or still exists
        const sidecarKind = getSqliteSidecarKind(full);
        if (sidecarKind) {
          const parentDb = getSqliteParentDbPath(full);
          const parentKey = normalizePathKey(parentDb);
          if (lockedDbPaths.has(parentKey) || hasActiveParentDb(full)) {
            skippedLocked += 1;
            continue;
          }
          if (sidecarKind === 'shm') {
            const walPath = `${parentDb}-wal`;
            try {
              fs.lstatSync(walPath);
              skippedLocked += 1;
              continue;
            } catch {}
          }
        }
        const sz = lst.size || 0;
        try {
          fs.unlinkSync(full);
          freedBytes += sz;
          deletedFiles += 1;
        } catch (unlinkErr) {
          if (name.toLowerCase().endsWith('.db')) {
            lockedDbPaths.add(normalizePathKey(full));
          }
          if (!unlinkErr || unlinkErr.code !== 'ENOENT') {
            skippedLocked += 1;
          }
        }
      }
    } catch {
      if (name.toLowerCase().endsWith('.db')) {
        lockedDbPaths.add(normalizePathKey(full));
      }
      skippedLocked += 1;
    }
  }
  return { freedBytes, deletedFiles, skippedLocked };
}

function removeSingleFileSafe(filePath, allowedRoot) {
  if (!filePath || !allowedRoot) return { freedBytes: 0, deletedFiles: 0, skippedLocked: 0 };
  const resolvedTarget = path.resolve(filePath);
  const resolvedRoot = path.resolve(allowedRoot);
  if (!resolvedTarget.startsWith(resolvedRoot + path.sep)) {
    return { freedBytes: 0, deletedFiles: 0, skippedLocked: 0 };
  }
  if (
    hasProtectedUpdaterSegment(resolvedTarget, resolvedRoot) ||
    isProtectedUpdaterEntry(path.basename(resolvedTarget))
  ) {
    return { freedBytes: 0, deletedFiles: 0, skippedLocked: 0 };
  }
  // Never allow standalone deletion of -wal / -shm while parent .db still exists on disk
  const sidecarKind = getSqliteSidecarKind(resolvedTarget);
  if (sidecarKind) {
    if (hasActiveParentDb(resolvedTarget)) {
      return {
        freedBytes: 0,
        deletedFiles: 0,
        skippedLocked: 1,
        skippedProtectedSidecar: true
      };
    }
    if (sidecarKind === 'shm') {
      const walPath = `${getSqliteParentDbPath(resolvedTarget)}-wal`;
      try {
        fs.lstatSync(walPath);
        return {
          freedBytes: 0,
          deletedFiles: 0,
          skippedLocked: 1,
          skippedProtectedSidecar: true
        };
      } catch {}
    }
  }
  try {
    const st = fs.lstatSync(resolvedTarget);
    if (st.isSymbolicLink() || !st.isFile()) {
      return { freedBytes: 0, deletedFiles: 0, skippedLocked: 0 };
    }
    if (!isRealPathInsideRoot(resolvedTarget, resolvedRoot)) {
      return { freedBytes: 0, deletedFiles: 0, skippedLocked: 0 };
    }
    const sz = st.size || 0;
    fs.unlinkSync(resolvedTarget);
    return { freedBytes: sz, deletedFiles: 1, skippedLocked: 0 };
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      return { freedBytes: 0, deletedFiles: 0, skippedLocked: 0 };
    }
    return { freedBytes: 0, deletedFiles: 0, skippedLocked: 1 };
  }
}

function cleanConversationFilesSafe(conversationsDir, conversationId, options = {}) {
  const dirs = resolveAntigravityDataDirs();
  const targetDir = path.resolve(conversationsDir || dirs.conversationsDir);
  const allowedRoot = path.resolve(options.allowedRoot || targetDir);
  const cleanId = String(conversationId || '').trim();
  const activeIdSet = new Set(
    Array.isArray(options.activeIds)
      ? options.activeIds.map((id) => String(id || '').trim()).filter(Boolean)
      : []
  );

  const emptyResult = {
    ok: false,
    conversationId: cleanId,
    skippedActive: false,
    dbLocked: false,
    freedBytes: 0,
    deletedFiles: 0,
    skippedLocked: 0,
    deletedSteps: [],
    skippedSteps: []
  };

  if (!cleanId || /[\\/]|\.\.|\0/.test(cleanId) || isProtectedUpdaterEntry(cleanId)) {
    return emptyResult;
  }
  if (activeIdSet.has(cleanId)) {
    return { ...emptyResult, skippedActive: true };
  }

  let freedBytes = 0;
  let deletedFiles = 0;
  let skippedLocked = 0;
  let dbLocked = false;
  const deletedSteps = [];
  const skippedSteps = [];

  const pbPath = path.join(targetDir, `${cleanId}.pb`);
  const dbPath = path.join(targetDir, `${cleanId}.db`);
  const walPath = path.join(targetDir, `${cleanId}.db-wal`);
  const shmPath = path.join(targetDir, `${cleanId}.db-shm`);

  const fileExistsNonSymlink = (fp) => {
    try {
      const st = fs.lstatSync(fp);
      return !st.isSymbolicLink() && st.isFile();
    } catch {
      return false;
    }
  };

  // Strict sequence: 1) .pb -> 2) .db -> 3) .db-wal -> 4) .db-shm
  // Step 1: .pb
  if (fileExistsNonSymlink(pbPath)) {
    const res = removeSingleFileSafe(pbPath, allowedRoot);
    freedBytes += res.freedBytes;
    deletedFiles += res.deletedFiles;
    skippedLocked += res.skippedLocked;
    if (res.deletedFiles > 0) deletedSteps.push('.pb');
    else if (res.skippedLocked > 0) skippedSteps.push('.pb');
  }

  // Step 2: .db
  if (fileExistsNonSymlink(dbPath)) {
    const res = removeSingleFileSafe(dbPath, allowedRoot);
    freedBytes += res.freedBytes;
    deletedFiles += res.deletedFiles;
    skippedLocked += res.skippedLocked;
    if (res.deletedFiles > 0) {
      deletedSteps.push('.db');
    } else {
      dbLocked = true;
      skippedSteps.push('.db');
    }
  }

  // Re-verify .db is completely gone before touching -wal or -shm
  const dbStillPresent = dbLocked || fileExistsNonSymlink(dbPath);
  if (dbStillPresent) {
    dbLocked = true;
    if (fileExistsNonSymlink(walPath)) {
      skippedLocked += 1;
      skippedSteps.push('.db-wal');
    }
    if (fileExistsNonSymlink(shmPath)) {
      skippedLocked += 1;
      skippedSteps.push('.db-shm');
    }
    return {
      ok: false,
      conversationId: cleanId,
      skippedActive: false,
      dbLocked: true,
      freedBytes,
      deletedFiles,
      skippedLocked,
      deletedSteps,
      skippedSteps
    };
  }

  // Step 3: .db-wal (safe only because parent .db is gone)
  if (fileExistsNonSymlink(walPath)) {
    const res = removeSingleFileSafe(walPath, allowedRoot);
    freedBytes += res.freedBytes;
    deletedFiles += res.deletedFiles;
    skippedLocked += res.skippedLocked;
    if (res.deletedFiles > 0) deletedSteps.push('.db-wal');
    else if (res.skippedLocked > 0) skippedSteps.push('.db-wal');
  }

  // Step 4: .db-shm (safe only because both .db and .db-wal are gone)
  if (fileExistsNonSymlink(shmPath)) {
    if (fileExistsNonSymlink(walPath)) {
      skippedLocked += 1;
      skippedSteps.push('.db-shm');
    } else {
      const res = removeSingleFileSafe(shmPath, allowedRoot);
      freedBytes += res.freedBytes;
      deletedFiles += res.deletedFiles;
      skippedLocked += res.skippedLocked;
      if (res.deletedFiles > 0) deletedSteps.push('.db-shm');
      else if (res.skippedLocked > 0) skippedSteps.push('.db-shm');
    }
  }

  return {
    ok: skippedSteps.length === 0,
    conversationId: cleanId,
    skippedActive: false,
    dbLocked: false,
    freedBytes,
    deletedFiles,
    skippedLocked,
    deletedSteps,
    skippedSteps
  };
}

function cleanSingleBrainTask(brainDir, taskId, includeLogs = true) {
  if (!taskId || /[\\/]|\.\./.test(taskId) || isProtectedUpdaterEntry(taskId)) {
    return { freedBytes: 0, deletedFiles: 0, skippedLocked: 0 };
  }
  const taskDir = path.join(brainDir, taskId);
  try {
    const taskSt = fs.lstatSync(taskDir);
    if (taskSt.isSymbolicLink() || !taskSt.isDirectory() || !isRealPathInsideRoot(taskDir, brainDir)) {
      return { freedBytes: 0, deletedFiles: 0, skippedLocked: 0 };
    }
  } catch {
    return { freedBytes: 0, deletedFiles: 0, skippedLocked: 0 };
  }
  let freedBytes = 0;
  let deletedFiles = 0;
  let skippedLocked = 0;

  const subTargets = [
    path.join(taskDir, '.system_generated', 'steps'),
    path.join(taskDir, 'scratch'),
    path.join(taskDir, 'browser_sandbox'),
    path.join(taskDir, 'browser_evidence'),
    path.join(taskDir, '.tempmediaStorage')
  ];
  for (const sub of subTargets) {
    const res = removeDirectoryContentsSafe(sub, brainDir);
    freedBytes += res.freedBytes;
    deletedFiles += res.deletedFiles;
    skippedLocked += res.skippedLocked;
    try {
      const subSt = fs.lstatSync(sub);
      if (!subSt.isSymbolicLink() && subSt.isDirectory()) {
        fs.rmdirSync(sub);
      }
    } catch {}
  }

  if (includeLogs) {
    const fullLog = path.join(taskDir, '.system_generated', 'logs', 'transcript_full.jsonl');
    const res = removeSingleFileSafe(fullLog, brainDir);
    freedBytes += res.freedBytes;
    deletedFiles += res.deletedFiles;
    skippedLocked += res.skippedLocked;
  }

  taskStatCache.delete(taskId);
  return { freedBytes, deletedFiles, skippedLocked };
}

function cleanAntigravityCache(options = {}) {
  const mode = String(options.mode || 'smart');
  const keepRecentCount = Math.max(1, Math.min(50, Number(options.keepRecentCount) || 5));
  const activeIdSet = new Set(
    Array.isArray(options.activeIds)
      ? options.activeIds.map((id) => String(id || '').trim()).filter(Boolean)
      : []
  );
  const includeLogs = options.includeLogs !== false;
  const includeAppCache = options.includeAppCache !== false;
  const dirs = resolveAntigravityDataDirs();

  // Archive latest conversation transcripts into persistent usage ledger before cleaning disk logs
  try {
    const { syncUsageLedger } = require('./usage-ledger');
    syncUsageLedger({ antigravityDir: dirs.agyRoot });
  } catch {}

  let freedBytes = 0;
  let deletedFiles = 0;
  let skippedLocked = 0;

  let conversationCleanup = null;

  if (mode === 'task') {
    const targetId = String(options.targetTaskId || '').trim();
    if (!targetId) {
      throw new Error('Missing targetTaskId');
    }
    if (activeIdSet.has(targetId)) {
      throw new Error('Cannot clean an currently active conversation');
    }
    const res = cleanSingleBrainTask(dirs.brainDir, targetId, true);
    freedBytes += res.freedBytes;
    deletedFiles += res.deletedFiles;
    skippedLocked += res.skippedLocked;

    if (options.includeConversationFiles === true && fs.existsSync(dirs.conversationsDir)) {
      conversationCleanup = cleanConversationFilesSafe(dirs.conversationsDir, targetId, {
        activeIds: [...activeIdSet],
        allowedRoot: dirs.agyRoot
      });
      freedBytes += conversationCleanup.freedBytes;
      deletedFiles += conversationCleanup.deletedFiles;
      skippedLocked += conversationCleanup.skippedLocked;
    }
  } else {
    const preScan = scanAntigravityCache({
      keepRecentCount,
      activeIds: [...activeIdSet],
      includeLogs
    });
    if (fs.existsSync(dirs.brainDir)) {
      let names = [];
      try {
        names = fs.readdirSync(dirs.brainDir);
      } catch {}
      const taskMtimes = [];
      for (const name of names) {
        if (isProtectedUpdaterEntry(name)) continue;
        const item = inspectBrainTaskDir(path.join(dirs.brainDir, name), name);
        if (item) taskMtimes.push(item);
      }
      taskMtimes.sort((a, b) => b.mtimeMs - a.mtimeMs);
      taskMtimes.forEach((t, idx) => {
        if (activeIdSet.has(t.id) || idx < keepRecentCount) return;
        const res = cleanSingleBrainTask(dirs.brainDir, t.id, includeLogs);
        freedBytes += res.freedBytes;
        deletedFiles += res.deletedFiles;
        skippedLocked += res.skippedLocked;
      });
    }

    const crashRes = removeDirectoryContentsSafe(dirs.crashesDir, dirs.agyRoot);
    freedBytes += crashRes.freedBytes;
    deletedFiles += crashRes.deletedFiles;
    skippedLocked += crashRes.skippedLocked;

    if (includeAppCache && dirs.appDataRoot && fs.existsSync(dirs.appDataRoot)) {
      for (const rc of dirs.renderCacheDirs) {
        const res = removeDirectoryContentsSafe(rc.dir, dirs.appDataRoot);
        freedBytes += res.freedBytes;
        deletedFiles += res.deletedFiles;
        skippedLocked += res.skippedLocked;
      }
    }
  }

  const updatedScan = scanAntigravityCache({
    keepRecentCount,
    activeIds: [...activeIdSet],
    includeLogs
  });

  return {
    ok: true,
    mode,
    freedBytes,
    deletedFiles,
    skippedLocked,
    ...(conversationCleanup ? { conversationCleanup } : {}),
    scan: updatedScan
  };
}

function revealBrainTaskFolder(targetTaskId = '', skipOsSpawn = false) {
  const dirs = resolveAntigravityDataDirs();
  let targetDir = dirs.brainDir;
  const cleanId = String(targetTaskId || '').trim();
  if (cleanId && !/[\\/]|\.\./.test(cleanId) && !isProtectedUpdaterEntry(cleanId)) {
    const candidate = path.join(dirs.brainDir, cleanId);
    try {
      const st = fs.lstatSync(candidate);
      if (!st.isSymbolicLink() && st.isDirectory() && isRealPathInsideRoot(candidate, dirs.brainDir)) {
        targetDir = candidate;
      }
    } catch {}
  }
  if (!skipOsSpawn && fs.existsSync(targetDir)) {
    if (process.platform === 'win32') {
      spawn('explorer.exe', [targetDir], { detached: true, stdio: 'ignore' }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [targetDir], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [targetDir], { detached: true, stdio: 'ignore' }).unref();
    }
  }
  return { ok: true, dir: targetDir };
}

module.exports = {
  resolveAntigravityDataDirs,
  isProtectedUpdaterEntry,
  isSqliteSidecarFile,
  hasActiveParentDb,
  removeDirectoryContentsSafe,
  removeSingleFileSafe,
  cleanConversationFilesSafe,
  scanAntigravityCache,
  cleanAntigravityCache,
  revealBrainTaskFolder
};
