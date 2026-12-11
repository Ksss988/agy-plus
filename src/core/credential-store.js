const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { discoverInspectablePages, executeCdpBatch } = require('./cdp-client');

const KEYRING_TARGET = 'gemini:antigravity';
const KEYRING_SERVICE = 'gemini';
const KEYRING_ACCOUNT = 'antigravity';
const GO_KEYRING_PREFIX = 'go-keyring-base64:';

const WIN_CRED_MAX_BLOB_BYTES = 2560; // CRED_MAX_CREDENTIAL_BLOB_SIZE (5 * 512) in wincred.h

const WIN_CRED_CSHARP_SCRIPT = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.Text;
using System.Runtime.InteropServices;

public static class AgyPlusWinCred {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public struct CREDENTIAL {
    public uint Flags;
    public uint Type;
    public string TargetName;
    public string Comment;
    public System.Runtime.InteropServices.ComTypes.FILETIME LastWritten;
    public uint CredentialBlobSize;
    public IntPtr CredentialBlob;
    public uint Persist;
    public uint AttributeCount;
    public IntPtr Attributes;
    public string TargetAlias;
    public string UserName;
  }

  [DllImport("Advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
  public static extern bool CredReadW(string target, uint type, uint reservedFlag, out IntPtr credPtr);

  [DllImport("Advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
  public static extern bool CredWriteW([In] ref CREDENTIAL userCredential, [In] uint flags);

  [DllImport("Advapi32.dll", SetLastError = true)]
  public static extern void CredFree([In] IntPtr credPtr);

  public static string ReadUtf8(string target) {
    IntPtr ptr;
    if (!CredReadW(target, 1, 0, out ptr)) {
      return "";
    }
    try {
      CREDENTIAL cred = (CREDENTIAL)Marshal.PtrToStructure(ptr, typeof(CREDENTIAL));
      if (cred.CredentialBlob == IntPtr.Zero || cred.CredentialBlobSize == 0) return "";
      byte[] raw = new byte[cred.CredentialBlobSize];
      Marshal.Copy(cred.CredentialBlob, raw, 0, (int)cred.CredentialBlobSize);
      return Convert.ToBase64String(raw);
    } finally {
      CredFree(ptr);
    }
  }

  public static void WriteUtf8(string target, string userName, string base64Payload) {
    byte[] raw = Convert.FromBase64String(base64Payload);
    IntPtr blobPtr = Marshal.AllocHGlobal(raw.Length);
    try {
      Marshal.Copy(raw, 0, blobPtr, raw.Length);
      CREDENTIAL cred = new CREDENTIAL();
      cred.Flags = 0;
      cred.Type = 1;
      cred.TargetName = target;
      cred.UserName = userName;
      cred.CredentialBlobSize = (uint)raw.Length;
      cred.CredentialBlob = blobPtr;
      cred.Persist = 2;
      if (!CredWriteW(ref cred, 0)) {
        int err = Marshal.GetLastWin32Error();
        throw new InvalidOperationException("CredWriteW failed with Win32 error " + err + " (size=" + raw.Length + "B)");
      }
    } finally {
      Marshal.FreeHGlobal(blobPtr);
    }
  }
}
"@

$mode = $env:AGYPLUS_CRED_MODE
if ($mode -eq 'read') {
  Write-Output ([AgyPlusWinCred]::ReadUtf8('${KEYRING_TARGET}'))
} elseif ($mode -eq 'write') {
  [AgyPlusWinCred]::WriteUtf8('${KEYRING_TARGET}', '${KEYRING_ACCOUNT}', $env:AGYPLUS_CRED_B64)
  Write-Output 'OK'
}
`;

const WIN_CRED_ENCODED_COMMAND = Buffer.from(WIN_CRED_CSHARP_SCRIPT, 'utf16le').toString('base64');

const WIN_CRED_EXE_SOURCE = `using System;
using System.Text;
using System.Runtime.InteropServices;

internal static class AgyPlusWinCredProgram {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  private struct CREDENTIAL {
    public uint Flags;
    public uint Type;
    public string TargetName;
    public string Comment;
    public System.Runtime.InteropServices.ComTypes.FILETIME LastWritten;
    public uint CredentialBlobSize;
    public IntPtr CredentialBlob;
    public uint Persist;
    public uint AttributeCount;
    public IntPtr Attributes;
    public string TargetAlias;
    public string UserName;
  }

  [DllImport("Advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
  private static extern bool CredReadW(string target, uint type, uint reservedFlag, out IntPtr credPtr);

  [DllImport("Advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
  private static extern bool CredWriteW([In] ref CREDENTIAL userCredential, [In] uint flags);

  [DllImport("Advapi32.dll", SetLastError = true)]
  private static extern void CredFree([In] IntPtr credPtr);

  private static string ReadUtf8(string target) {
    IntPtr ptr;
    if (!CredReadW(target, 1, 0, out ptr)) return "";
    try {
      CREDENTIAL cred = (CREDENTIAL)Marshal.PtrToStructure(ptr, typeof(CREDENTIAL));
      if (cred.CredentialBlob == IntPtr.Zero || cred.CredentialBlobSize == 0) return "";
      byte[] raw = new byte[cred.CredentialBlobSize];
      Marshal.Copy(cred.CredentialBlob, raw, 0, (int)cred.CredentialBlobSize);
      return Convert.ToBase64String(raw);
    } finally {
      CredFree(ptr);
    }
  }

  private static void WriteUtf8(string target, string userName, string base64Payload) {
    byte[] raw = Convert.FromBase64String(base64Payload ?? "");
    IntPtr blobPtr = raw.Length > 0 ? Marshal.AllocHGlobal(raw.Length) : IntPtr.Zero;
    try {
      if (raw.Length > 0) Marshal.Copy(raw, 0, blobPtr, raw.Length);
      CREDENTIAL cred = new CREDENTIAL();
      cred.Flags = 0;
      cred.Type = 1;
      cred.TargetName = target;
      cred.UserName = userName;
      cred.CredentialBlobSize = (uint)raw.Length;
      cred.CredentialBlob = blobPtr;
      cred.Persist = 2;
      if (!CredWriteW(ref cred, 0)) {
        int err = Marshal.GetLastWin32Error();
        throw new InvalidOperationException("CredWriteW failed with Win32 error " + err + " (size=" + raw.Length + "B)");
      }
    } finally {
      if (blobPtr != IntPtr.Zero) Marshal.FreeHGlobal(blobPtr);
    }
  }

  private static int Main() {
    try { Console.OutputEncoding = Encoding.UTF8; } catch {}
    string mode = Environment.GetEnvironmentVariable("AGYPLUS_CRED_MODE");
    try {
      if (string.Equals(mode, "read", StringComparison.Ordinal)) {
        Console.WriteLine(ReadUtf8("${KEYRING_TARGET}"));
        return 0;
      }
      if (string.Equals(mode, "write", StringComparison.Ordinal)) {
        string b64 = Environment.GetEnvironmentVariable("AGYPLUS_CRED_B64") ?? "";
        WriteUtf8("${KEYRING_TARGET}", "${KEYRING_ACCOUNT}", b64);
        Console.WriteLine("OK");
        return 0;
      }
      Console.Error.WriteLine("Invalid AGYPLUS_CRED_MODE");
      return 2;
    } catch (Exception ex) {
      Console.Error.WriteLine(ex.Message);
      return 1;
    }
  }
}
`;

const WIN_CRED_EXE_HASH = crypto
  .createHash('sha256')
  .update(WIN_CRED_EXE_SOURCE, 'utf8')
  .digest('hex')
  .slice(0, 10);
let cachedWinCredExePath = '';
let winCredCompileFailed = false;


function findCscCompiler() {
  if (process.platform !== 'win32') return '';
  const winDir = process.env.WINDIR || process.env.SystemRoot || 'C:\\Windows';
  const candidates = [
    path.join(winDir, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'),
    path.join(winDir, 'Microsoft.NET', 'Framework', 'v4.0.30319', 'csc.exe')
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return '';
}

function ensureWinCredHelperExe() {
  if (process.platform !== 'win32') return '';
  if (cachedWinCredExePath) {
    try {
      if (fs.statSync(cachedWinCredExePath).size > 0) return cachedWinCredExePath;
    } catch {}
    cachedWinCredExePath = '';
  }

  const cacheDir = path.join(os.tmpdir(), 'agyplus-wincred-cache');
  const targetExe = path.join(cacheDir, `agyplus-wincred-${WIN_CRED_EXE_HASH}.exe`);
  try {
    if (fs.existsSync(targetExe) && fs.statSync(targetExe).size > 0) {
      cachedWinCredExePath = targetExe;
      return targetExe;
    }
  } catch {}

  if (winCredCompileFailed) return '';
  const cscPath = findCscCompiler();
  if (!cscPath) {
    winCredCompileFailed = true;
    return '';
  }

  const tmpCs = path.join(cacheDir, `agyplus-wincred-${WIN_CRED_EXE_HASH}.tmp.${process.pid}.cs`);
  const tmpExe = path.join(cacheDir, `agyplus-wincred-${WIN_CRED_EXE_HASH}.tmp.${process.pid}.exe`);
  try {
    fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(tmpCs, `\ufeff${WIN_CRED_EXE_SOURCE}`, 'utf8');
    execFileSync(
      cscPath,
      ['/nologo', '/utf8output', '/target:exe', '/optimize+', `/out:${tmpExe}`, tmpCs],
      {
        cwd: cacheDir,
        encoding: 'utf8',
        windowsHide: true,
        timeout: 15000,
        stdio: ['ignore', 'pipe', 'pipe']
      }
    );
    if (!fs.existsSync(tmpExe) || fs.statSync(tmpExe).size === 0) {
      winCredCompileFailed = true;
      return '';
    }
    try {
      fs.renameSync(tmpExe, targetExe);
    } catch (renameErr) {
      if (!fs.existsSync(targetExe) || fs.statSync(targetExe).size === 0) {
        throw renameErr;
      }
    }
    cachedWinCredExePath = targetExe;
    return targetExe;
  } catch {
    winCredCompileFailed = true;
    return '';
  } finally {
    try { if (fs.existsSync(tmpCs)) fs.unlinkSync(tmpCs); } catch {}
    try { if (fs.existsSync(tmpExe)) fs.unlinkSync(tmpExe); } catch {}
  }
}

function runWinCredHelperViaPowershell(envVars, { ignoreErrors = false } = {}) {
  try {
    return execFileSync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', WIN_CRED_ENCODED_COMMAND],
      {
        env: { ...process.env, ...envVars },
        encoding: 'utf8',
        windowsHide: true,
        timeout: 8000,
        stdio: ['ignore', 'pipe', ignoreErrors ? 'ignore' : 'pipe']
      }
    ).trim();
  } catch (err) {
    if (ignoreErrors) return '';
    const stderrText = String(err.stderr || err.message || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => /CredWriteW|CredReadW|InvalidOperationException|Win32 error/i.test(l));
    throw new Error(stderrText || 'Windows Credential Manager operation failed');
  }
}

function runWinCredHelper(envVars, { ignoreErrors = false } = {}) {
  let exePath = '';
  try {
    exePath = ensureWinCredHelperExe();
  } catch {
    exePath = '';
  }

  if (exePath) {
    try {
      return execFileSync(exePath, [], {
        env: { ...process.env, ...envVars },
        encoding: 'utf8',
        windowsHide: true,
        timeout: 4000,
        stdio: ['ignore', 'pipe', 'pipe']
      }).trim();
    } catch (err) {
      const credErrLine = String(err.stderr || err.message || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => /CredWriteW|CredReadW|InvalidOperationException|Win32 error/i.test(l));
      if (credErrLine) {
        if (ignoreErrors) return '';
        throw new Error(credErrLine);
      }
      cachedWinCredExePath = '';
    }
  }

  return runWinCredHelperViaPowershell(envVars, { ignoreErrors });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolveUserHomeDir() {
  if (process.platform === 'win32') {
    return String(process.env.USERPROFILE || '').trim() || os.homedir();
  }
  return String(process.env.HOME || '').trim() || os.homedir();
}

function resolveDesktopUserDataDir() {
  const home = resolveUserHomeDir();
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    return path.join(appData, 'Antigravity');
  }
  if (process.platform === 'darwin') {
    return path.join(home, 'Library', 'Application Support', 'Antigravity');
  }
  const xdg = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
  return path.join(xdg, 'Antigravity');
}

function resolveGeminiPaths() {
  const geminiRoot = path.join(resolveUserHomeDir(), '.gemini');
  const antigravityDir = path.join(geminiRoot, 'antigravity');
  return {
    geminiRoot,
    antigravityDir,
    desktopFallbackTokenFile: path.join(antigravityDir, 'antigravity-oauth-token'),
    standaloneTokenFile: path.join(geminiRoot, 'jetski-standalone-oauth-token'),
    cliTokenFile: path.join(geminiRoot, 'antigravity-cli', 'antigravity-oauth-token'),
    legacyOauthCredsFile: path.join(geminiRoot, 'oauth_creds.json'),
    legacyAccountsFile: path.join(geminiRoot, 'google_accounts.json'),
    appStorageFile: path.join(resolveDesktopUserDataDir(), 'app_storage.json')
  };
}

function formatMicrosecondIso(epochMs) {
  const ts = Number(epochMs) > 0 ? Number(epochMs) : Date.now() + 3600 * 1000;
  const iso = new Date(ts).toISOString();
  return iso.replace(/\.(\d{3})Z$/, '.$1000Z');
}

function hashTokenFingerprint(refreshToken) {
  const raw = String(refreshToken || '').trim();
  if (!raw) return '';
  return crypto.createHash('sha256').update(`agyplus-fp:${raw}`).digest('hex').slice(0, 20);
}

function generateWriterId() {
  return crypto.randomBytes(32).toString('base64url');
}

function buildHostTokenEnvelope(input = {}) {
  const accessToken = String(input.accessToken || '').trim();
  const refreshToken = String(input.refreshToken || '').trim();
  const expiryMs = Number(input.expiryMs) > 0 ? Number(input.expiryMs) : Date.now() + 3500 * 1000;
  const expiresIn = Math.max(
    1,
    Math.round(Number(input.expiresIn) || Math.max(60, (expiryMs - Date.now()) / 1000))
  );
  const resolvedEmail =
    String(input.email || '').trim() || decodeJwtEmailUnsafe(input.idToken);

  // Match native language_server keyring schema (~616 bytes): omit bulky id_token JWT so
  // Windows Credential Manager NEVER hits CRED_MAX_CREDENTIAL_BLOB_SIZE (2560B, Win32 error 1783).
  const envelope = {
    token: {
      access_token: accessToken,
      token_type: 'Bearer',
      refresh_token: refreshToken,
      expiry: formatMicrosecondIso(expiryMs),
      expires_in: expiresIn
    },
    auth_method: String(input.authMethod || 'consumer').trim() || 'consumer'
  };

  if (input.projectId) {
    envelope.token.project_id = String(input.projectId).trim();
  }
  if (resolvedEmail) {
    envelope.id_token_email = resolvedEmail;
  }
  // Always stamp a fresh writer_id on credential writes unless preserveWriterId is explicitly requested,
  // so stale writer_id values never suppress external change detection or block token refresh writes.
  const explicitWriterId =
    input.preserveWriterId === true ? String(input.writerId || '').trim() : '';
  const staleWriterId = String(
    input.previousWriterId ||
      input.writer_id ||
      (input.preserveWriterId === true ? '' : input.writerId || '')
  ).trim();
  let nextWriterId = explicitWriterId || generateWriterId();
  if (!explicitWriterId && staleWriterId && nextWriterId === staleWriterId) {
    nextWriterId = generateWriterId();
  }
  envelope.writer_id = nextWriterId;
  return envelope;
}

function decodeJwtEmailUnsafe(jwtStr) {
  const parts = String(jwtStr || '').split('.');
  if (parts.length < 2) return '';
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return typeof payload?.email === 'string' ? payload.email.trim() : '';
  } catch {
    return '';
  }
}

function parseHostTokenEnvelope(rawInput) {
  if (!rawInput) return null;
  let text = String(rawInput).trim();
  if (!text) return null;

  if (text.startsWith(GO_KEYRING_PREFIX)) {
    try {
      text = Buffer.from(text.slice(GO_KEYRING_PREFIX.length).trim(), 'base64').toString('utf8').trim();
    } catch {
      return null;
    }
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;

  const tok = parsed.token && typeof parsed.token === 'object' ? parsed.token : parsed;
  const refreshToken = String(tok.refresh_token || tok.refreshToken || '').trim();
  if (!refreshToken) return null;

  const accessToken = String(tok.access_token || tok.accessToken || '').trim();
  const idToken = String(tok.id_token || parsed.id_token || tok.idToken || '').trim();
  const projectId = String(tok.project_id || parsed.project_id || tok.projectId || '').trim();
  const authMethod = String(parsed.auth_method || 'consumer').trim() || 'consumer';

  let expiryMs = 0;
  if (tok.expiry) {
    const t = Date.parse(String(tok.expiry));
    if (!Number.isNaN(t)) expiryMs = t;
  } else if (tok.expiry_date) {
    const n = Number(tok.expiry_date);
    if (n > 0) expiryMs = n;
  }

  const email =
    String(parsed.id_token_email || parsed.email || tok.email || '').trim() ||
    decodeJwtEmailUnsafe(idToken);
  const writerId = String(parsed.writer_id || parsed.writerId || '').trim();

  return {
    accessToken,
    refreshToken,
    expiryMs,
    idToken,
    projectId,
    authMethod,
    email,
    writerId,
    fingerprint: hashTokenFingerprint(refreshToken)
  };
}

function writeAtomicPrivateFile(filePath, contentStr) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, contentStr, { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

const SYS_CRED_CACHE_TTL_MS = 1500;
let sysCredCache = { ts: 0, value: undefined };

function cacheDesktopSystemCredential(parsed) {
  sysCredCache = {
    ts: Date.now(),
    value: parsed ? { ...parsed } : null
  };
  return parsed ? { ...parsed } : null;
}

function isDirectoryPresent(dirPath) {
  try {
    return Boolean(dirPath && fs.existsSync(dirPath) && fs.statSync(dirPath).isDirectory());
  } catch {
    return false;
  }
}

function syncDesktopFallbackTokenFile(paths, contentStr) {
  if (!paths || !paths.desktopFallbackTokenFile) return false;
  const fallbackDir = path.dirname(paths.desktopFallbackTokenFile);
  if (!isDirectoryPresent(fallbackDir)) return false;
  writeAtomicPrivateFile(paths.desktopFallbackTokenFile, contentStr);
  return true;
}

function readDesktopFallbackFiles(paths) {
  const candidates = [];
  if (
    isDirectoryPresent(path.dirname(paths.desktopFallbackTokenFile)) &&
    fs.existsSync(paths.desktopFallbackTokenFile)
  ) {
    candidates.push(paths.desktopFallbackTokenFile);
  }
  if (fs.existsSync(paths.standaloneTokenFile)) {
    candidates.push(paths.standaloneTokenFile);
  }
  if (candidates.length > 1) {
    candidates.sort((a, b) => {
      let ma = 0;
      let mb = 0;
      try {
        ma = fs.statSync(a).mtimeMs || 0;
      } catch {}
      try {
        mb = fs.statSync(b).mtimeMs || 0;
      } catch {}
      return mb - ma;
    });
  }
  for (const filePath of candidates) {
    try {
      const parsed = parseHostTokenEnvelope(fs.readFileSync(filePath, 'utf8'));
      if (parsed) return parsed;
    } catch {}
  }
  return null;
}

function readDesktopSystemCredential({ force = false } = {}) {
  if (
    !force &&
    sysCredCache.value !== undefined &&
    Date.now() - sysCredCache.ts < SYS_CRED_CACHE_TTL_MS
  ) {
    return sysCredCache.value ? { ...sysCredCache.value } : null;
  }

  const paths = resolveGeminiPaths();
  if (process.platform === 'win32') {
    const outB64 = runWinCredHelper({ AGYPLUS_CRED_MODE: 'read' }, { ignoreErrors: true });
    if (outB64) {
      try {
        const jsonStr = Buffer.from(outB64, 'base64').toString('utf8');
        const parsed = parseHostTokenEnvelope(jsonStr);
        if (parsed) return cacheDesktopSystemCredential(parsed);
      } catch {}
    }
  } else if (process.platform === 'darwin') {
    try {
      const secret = execFileSync(
        '/usr/bin/security',
        ['find-generic-password', '-s', KEYRING_SERVICE, '-a', KEYRING_ACCOUNT, '-w'],
        { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] }
      ).trim();
      const parsed = parseHostTokenEnvelope(secret);
      if (parsed) return cacheDesktopSystemCredential(parsed);
    } catch {}
  } else {
    try {
      const secret = execFileSync(
        'secret-tool',
        ['lookup', 'service', KEYRING_SERVICE, 'username', KEYRING_ACCOUNT],
        { encoding: 'utf8', timeout: 4000, stdio: ['ignore', 'pipe', 'ignore'] }
      ).trim();
      const parsed = parseHostTokenEnvelope(secret);
      if (parsed) return cacheDesktopSystemCredential(parsed);
    } catch {}
  }

  const fallbackParsed = readDesktopFallbackFiles(paths);
  if (fallbackParsed) {
    return cacheDesktopSystemCredential(fallbackParsed);
  }
  return cacheDesktopSystemCredential(null);
}

function writeDesktopSystemCredential(tokenInput) {
  try {
    const prevWriterId = String(
      tokenInput?.previousWriterId ||
        tokenInput?.writerId ||
        tokenInput?.writer_id ||
        sysCredCache.value?.writerId ||
        ''
    ).trim();
    const envelope = buildHostTokenEnvelope({
      ...(tokenInput || {}),
      writerId: '',
      writer_id: '',
      previousWriterId: prevWriterId,
      preserveWriterId: false
    });
    const fullJsonStr = JSON.stringify(envelope);
    let jsonStr = fullJsonStr;
    const paths = resolveGeminiPaths();

    if (process.platform === 'win32') {
      if (Buffer.byteLength(jsonStr, 'utf8') > WIN_CRED_MAX_BLOB_BYTES - 32) {
        const slim = {
          token: {
            access_token: envelope.token.access_token,
            token_type: 'Bearer',
            refresh_token: envelope.token.refresh_token,
            expiry: envelope.token.expiry,
            expires_in: envelope.token.expires_in
          },
          auth_method: envelope.auth_method,
          id_token_email: envelope.id_token_email || '',
          writer_id: envelope.writer_id
        };
        jsonStr = JSON.stringify(slim);
        if (Buffer.byteLength(jsonStr, 'utf8') > WIN_CRED_MAX_BLOB_BYTES - 16) {
          slim.token.access_token = '';
          slim.token.expires_in = 1;
          slim.token.expiry = formatMicrosecondIso(Date.now() - 60000);
          jsonStr = JSON.stringify(slim);
        }
      }
      const b64 = Buffer.from(jsonStr, 'utf8').toString('base64');
      runWinCredHelper({ AGYPLUS_CRED_MODE: 'write', AGYPLUS_CRED_B64: b64 });
      if (fs.existsSync(paths.standaloneTokenFile)) {
        writeAtomicPrivateFile(paths.standaloneTokenFile, fullJsonStr);
      }
      syncDesktopFallbackTokenFile(paths, fullJsonStr);
    } else if (process.platform === 'darwin') {
      const encoded = `${GO_KEYRING_PREFIX}${Buffer.from(jsonStr, 'utf8').toString('base64')}`;
      try {
        execFileSync(
          '/usr/bin/security',
          ['delete-generic-password', '-s', KEYRING_SERVICE, '-a', KEYRING_ACCOUNT],
          { stdio: 'ignore', timeout: 4000 }
        );
      } catch {}
      execFileSync(
        '/usr/bin/security',
        ['add-generic-password', '-U', '-A', '-s', KEYRING_SERVICE, '-a', KEYRING_ACCOUNT, '-w', encoded],
        { stdio: ['ignore', 'pipe', 'pipe'], timeout: 5000 }
      );
      if (fs.existsSync(paths.standaloneTokenFile)) {
        writeAtomicPrivateFile(paths.standaloneTokenFile, fullJsonStr);
      }
      syncDesktopFallbackTokenFile(paths, fullJsonStr);
    } else {
      // Linux: write standalone file, Hub 2.x desktop fallback file (if dir exists), and Secret Service collections
      writeAtomicPrivateFile(paths.standaloneTokenFile, fullJsonStr);
      syncDesktopFallbackTokenFile(paths, fullJsonStr);
      try {
        execFileSync(
          'secret-tool',
          ['store', '--label=gemini', 'service', KEYRING_SERVICE, 'username', KEYRING_ACCOUNT],
          { input: jsonStr, encoding: 'utf8', timeout: 4000, stdio: ['pipe', 'ignore', 'ignore'] }
        );
        execFileSync(
          'secret-tool',
          [
            'store',
            '--collection=/org/freedesktop/secrets/collection/login',
            "--label=Password for 'antigravity' on 'gemini'",
            'service',
            KEYRING_SERVICE,
            'username',
            KEYRING_ACCOUNT
          ],
          { input: jsonStr, encoding: 'utf8', timeout: 4000, stdio: ['pipe', 'ignore', 'ignore'] }
        );
      } catch {}
    }

    const parsed = parseHostTokenEnvelope(fullJsonStr);
    if (parsed) {
      cacheDesktopSystemCredential(parsed);
    } else {
      sysCredCache = { ts: 0, value: undefined };
    }
  } catch (err) {
    sysCredCache = { ts: 0, value: undefined };
    throw err;
  }
}

function readCliCredential({ sysCredSnapshot } = {}) {
  const paths = resolveGeminiPaths();
  if (fs.existsSync(paths.cliTokenFile)) {
    try {
      const parsed = parseHostTokenEnvelope(fs.readFileSync(paths.cliTokenFile, 'utf8'));
      if (parsed) return { ...parsed, dedicatedCliFile: true };
    } catch {}
  }
  if (fs.existsSync(paths.legacyOauthCredsFile)) {
    try {
      const parsed = parseHostTokenEnvelope(fs.readFileSync(paths.legacyOauthCredsFile, 'utf8'));
      if (parsed) return { ...parsed, dedicatedCliFile: true };
    } catch {}
  }
  if (sysCredSnapshot !== undefined) {
    return sysCredSnapshot ? { ...sysCredSnapshot, dedicatedCliFile: false } : null;
  }
  const sys = readDesktopSystemCredential();
  return sys ? { ...sys, dedicatedCliFile: false } : null;
}

function writeCliCredential(tokenInput, { forceCreateFile = false } = {}) {
  const paths = resolveGeminiPaths();
  let existingCliWriterId = '';
  if (fs.existsSync(paths.cliTokenFile)) {
    try {
      existingCliWriterId = parseHostTokenEnvelope(fs.readFileSync(paths.cliTokenFile, 'utf8'))?.writerId || '';
    } catch {}
  }
  const envelope = buildHostTokenEnvelope({
    ...(tokenInput || {}),
    writerId: '',
    writer_id: '',
    previousWriterId: String(
      tokenInput?.previousWriterId || tokenInput?.writerId || tokenInput?.writer_id || existingCliWriterId
    ).trim(),
    preserveWriterId: false
  });
  const jsonStr = JSON.stringify(envelope, null, 2);

  // CLI credential writes are strictly scoped to CLI-only files and must NEVER touch
  // desktop standaloneTokenFile (jetski-standalone-oauth-token) or desktopFallbackTokenFile.
  const cliTarget = path.resolve(paths.cliTokenFile);
  const desktopProtected = new Set([
    path.resolve(paths.standaloneTokenFile),
    path.resolve(paths.desktopFallbackTokenFile)
  ]);
  if (!desktopProtected.has(cliTarget) && (forceCreateFile || fs.existsSync(paths.cliTokenFile))) {
    writeAtomicPrivateFile(paths.cliTokenFile, jsonStr);
  }
  if (fs.existsSync(paths.legacyOauthCredsFile)) {
    try {
      const existing = JSON.parse(fs.readFileSync(paths.legacyOauthCredsFile, 'utf8'));
      const updated = {
        ...existing,
        access_token: envelope.token.access_token,
        refresh_token: envelope.token.refresh_token,
        token_type: 'Bearer',
        expiry_date: Number(tokenInput.expiryMs) || Date.now() + 3500 * 1000
      };
      if (tokenInput.idToken) updated.id_token = String(tokenInput.idToken);
      writeAtomicPrivateFile(paths.legacyOauthCredsFile, JSON.stringify(updated, null, 2));
    } catch {}
  }
  if (tokenInput.email && fs.existsSync(paths.legacyAccountsFile)) {
    try {
      const acc = JSON.parse(fs.readFileSync(paths.legacyAccountsFile, 'utf8'));
      const prevActive = acc && typeof acc.active === 'string' ? acc.active.trim() : '';
      const oldList = Array.isArray(acc?.old) ? acc.old.filter((e) => e && e !== tokenInput.email) : [];
      if (prevActive && prevActive !== tokenInput.email && !oldList.includes(prevActive)) {
        oldList.unshift(prevActive);
      }
      writeAtomicPrivateFile(
        paths.legacyAccountsFile,
        JSON.stringify({ active: tokenInput.email, old: oldList.slice(0, 20) }, null, 2)
      );
    } catch {}
  }
}

function snapshotDesktopConsent() {
  const { appStorageFile } = resolveGeminiPaths();
  if (!fs.existsSync(appStorageFile)) return null;
  try {
    const data = JSON.parse(fs.readFileSync(appStorageFile, 'utf8'));
    const username = String(
      data['agy.onboarding.lastLoginUsername'] || data['jetski.onboarding.lastLoginUsername'] || ''
    ).trim();
    if (!username) return null;
    const isGcpTos = String(
      data['agy.onboarding.lastLoginIsGcpTos'] ?? data['jetski.onboarding.lastLoginIsGcpTos'] ?? 'false'
    );
    return {
      email: username,
      isGcpTos: isGcpTos === 'true' ? 'true' : 'false'
    };
  } catch {
    return null;
  }
}

function applyDesktopConsentForAccount(email, savedConsent) {
  const { appStorageFile } = resolveGeminiPaths();
  if (!email || !fs.existsSync(appStorageFile)) return;
  try {
    const data = JSON.parse(fs.readFileSync(appStorageFile, 'utf8'));
    const tosStr = savedConsent?.isGcpTos === 'true' ? 'true' : 'false';
    const hasAgyPrefix =
      'agy.onboarding.lastLoginUsername' in data || 'agy.onboarding.lastLoginIsGcpTos' in data;
    const hasJetskiPrefix =
      'jetski.onboarding.lastLoginUsername' in data || 'jetski.onboarding.lastLoginIsGcpTos' in data;

    if (hasAgyPrefix || !hasJetskiPrefix) {
      data['agy.onboarding.lastLoginUsername'] = email;
      data['agy.onboarding.lastLoginIsGcpTos'] = tosStr;
    }
    if (hasJetskiPrefix) {
      data['jetski.onboarding.lastLoginUsername'] = email;
      data['jetski.onboarding.lastLoginIsGcpTos'] = tosStr;
    }
    const tmp = `${appStorageFile}.tmp.${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, appStorageFile);
  } catch {}
}

function isLanguageServerRunning() {
  try {
    if (process.platform === 'win32') {
      const out = execFileSync(
        'tasklist.exe',
        ['/FI', 'IMAGENAME eq language_server.exe', '/NH'],
        { encoding: 'utf8', windowsHide: true, timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'] }
      );
      return /language_server\.exe/i.test(out);
    }
    const out = execFileSync('pgrep', ['-f', 'language_server'], {
      encoding: 'utf8',
      timeout: 3000,
      stdio: ['ignore', 'pipe', 'ignore']
    });
    return Boolean(out.trim());
  } catch {
    return false;
  }
}

let cliProcCache = { ts: 0, list: [] };
const cliPidDetailCache = new Map();
const CLI_PROC_CACHE_TTL_MS = 5000;
const TRANSIENT_CLI_ARGS_RE = /\s(--version|-v|--help|-h|version|status|doctor|completion)(\s|$)/i;
const HUB_CLI_ARGS_RE = /(?:^|\s)--hub(?:=|\s|$)/i;
const AGY_CLI_BIN_NAMES = new Set(['agy', 'agy-cli', 'antigravity-cli']);
const GENERIC_SHELL_NAMES = new Set([
  'powershell',
  'pwsh',
  'cmd',
  'conhost',
  'bash',
  'zsh',
  'sh',
  'fish',
  'login',
  'explorer',
  'svchost',
  'init',
  'launchd',
  'systemd'
]);

function parsePsElapsedMs(rawEtime) {
  const s = String(rawEtime || '').trim();
  if (!s) return 0;
  let days = 0;
  let clock = s;
  const dashIdx = s.indexOf('-');
  if (dashIdx > 0) {
    days = Number(s.slice(0, dashIdx)) || 0;
    clock = s.slice(dashIdx + 1);
  }
  const parts = clock.split(':').map((n) => Number(n) || 0);
  let hours = 0;
  let mins = 0;
  let secs = 0;
  if (parts.length === 3) {
    [hours, mins, secs] = parts;
  } else if (parts.length === 2) {
    [mins, secs] = parts;
  } else {
    return 0;
  }
  return ((days * 24 + hours) * 3600 + mins * 60 + secs) * 1000;
}

function splitCommandTokensBasic(rawCmd) {
  const text = String(rawCmd || '').trim();
  if (!text) return [];
  const tokens = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    tokens.push(m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3]);
  }
  return tokens;
}

function normalizeExeBase(rawToken) {
  const clean = String(rawToken || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\\/g, '/');
  if (!clean) return '';
  return path.posix.basename(clean).replace(/\.exe$/i, '').toLowerCase();
}

function isAgyCliProcessCandidate(comm = '', cmdLine = '') {
  const rawComm = String(comm || '').trim();
  const rawCmd = String(cmdLine || '').trim() || rawComm;
  if (!rawCmd) return { matched: false, isHub: false, transient: false };

  const tokens = splitCommandTokensBasic(rawCmd);
  const firstTok = tokens[0] || rawComm;
  const commBase = normalizeExeBase(rawComm);
  const exeBase = normalizeExeBase(firstTok);

  if (/\bagy-plus\b/i.test(rawCmd) || /\blanguage_server\b/i.test(exeBase) || /\blanguage_server\b/i.test(commBase)) {
    return { matched: false, isHub: false, transient: false };
  }

  let matched = AGY_CLI_BIN_NAMES.has(exeBase) || AGY_CLI_BIN_NAMES.has(commBase);

  // Also support node-wrapped CLI invocations like `node /path/to/bin/agy --hub`
  if (!matched && (exeBase === 'node' || commBase === 'node')) {
    const scriptTok = tokens.slice(1).find((tok) => tok && !tok.startsWith('-')) || '';
    const scriptBase = normalizeExeBase(scriptTok).replace(/\.(?:m|c)?js$/i, '');
    if (AGY_CLI_BIN_NAMES.has(scriptBase) && !/\bagy-plus\b/i.test(scriptTok)) {
      matched = true;
    }
  }

  if (!matched) {
    return { matched: false, isHub: false, transient: false };
  }

  const isHub = HUB_CLI_ARGS_RE.test(rawCmd);
  const transient = !isHub && TRANSIENT_CLI_ARGS_RE.test(rawCmd);
  return { matched: true, isHub, transient };
}

function summarizeAgyCliCommand(rawCmd) {
  const text = String(rawCmd || '').trim();
  if (!text) return 'agy';
  let firstToken = '';
  let rest = text;
  if (rest.startsWith('"')) {
    const endQuote = rest.indexOf('"', 1);
    firstToken = endQuote > 0 ? rest.slice(1, endQuote) : rest;
    rest = endQuote > 0 ? rest.slice(endQuote + 1).trim() : '';
  } else {
    const firstSpace = rest.search(/\s/);
    firstToken = firstSpace > 0 ? rest.slice(0, firstSpace) : rest;
    rest = firstSpace > 0 ? rest.slice(firstSpace + 1).trim() : '';
  }
  if (normalizeExeBase(firstToken) === 'node' && rest) {
    let scriptTok = '';
    let afterScript = rest;
    if (rest.startsWith('"')) {
      const eq = rest.indexOf('"', 1);
      scriptTok = eq > 0 ? rest.slice(1, eq) : rest;
      afterScript = eq > 0 ? rest.slice(eq + 1).trim() : '';
    } else {
      const sp = rest.search(/\s/);
      scriptTok = sp > 0 ? rest.slice(0, sp) : rest;
      afterScript = sp > 0 ? rest.slice(sp + 1).trim() : '';
    }
    const scriptBase = normalizeExeBase(scriptTok).replace(/\.(?:m|c)?js$/i, '');
    if (AGY_CLI_BIN_NAMES.has(scriptBase)) {
      rest = afterScript;
    }
  }
  const safeArgs = rest.replace(/(--?(?:token|key|secret)\S*=)\S+/gi, '$1***').slice(0, 96);
  return safeArgs ? `agy ${safeArgs}` : 'agy';
}

function extractEncodedPwshCwd(cmdLine) {
  const m = String(cmdLine || '').match(/-EncodedCommand\s+([A-Za-z0-9+/=]{16,})/i);
  if (!m) return '';
  try {
    const decoded = Buffer.from(m[1], 'base64').toString('utf16le');
    const loc = decoded.match(/Set-Location\s+(?:-[A-Za-z]+\s+)*['"]([^'"]+)['"]/i);
    return loc && loc[1] ? loc[1].trim() : '';
  } catch {
    return '';
  }
}

function normalizeHostAppLabel(rawName) {
  const base = path.basename(String(rawName || '').trim()).replace(/\.exe$/i, '');
  if (!base || GENERIC_SHELL_NAMES.has(base.toLowerCase())) return '';
  return base;
}

function listRunningAgyCliProcesses({ force = false } = {}) {
  const now = Date.now();
  if (!force && now - cliProcCache.ts < CLI_PROC_CACHE_TTL_MS) {
    return cliProcCache.list;
  }

  let result = [];
  try {
    if (process.platform === 'win32') {
      const fastCsv = execFileSync(
        'tasklist.exe',
        ['/FO', 'CSV', '/NH'],
        { encoding: 'utf8', windowsHide: true, timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'] }
      );
      const livePids = [];
      for (const line of fastCsv.split(/\r?\n/)) {
        const m = line.match(/^"(agy(?:-cli)?|antigravity-cli)\.exe","(\d+)"/i);
        if (m) {
          const pid = Number(m[2]);
          if (Number.isInteger(pid) && pid > 0 && pid !== process.pid && pid !== process.ppid) {
            livePids.push(pid);
          }
        }
      }
      if (livePids.length === 0) {
        cliPidDetailCache.clear();
        cliProcCache = { ts: now, list: [] };
        return [];
      }

      const liveSet = new Set(livePids);
      for (const cachedPid of [...cliPidDetailCache.keys()]) {
        if (!liveSet.has(cachedPid)) cliPidDetailCache.delete(cachedPid);
      }

      const uncachedPids = livePids.filter((pid) => !cliPidDetailCache.has(pid));
      if (uncachedPids.length > 0) {
        const pidFilter = uncachedPids.map((id) => `ProcessId=${id}`).join(' OR ');
        const psQuery = [
          '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
          'function Query-Wmi($where) {',
          '  $s = New-Object System.Management.ManagementObjectSearcher("SELECT ProcessId,ParentProcessId,Name,CreationDate,CommandLine FROM Win32_Process WHERE $where")',
          '  return @($s.Get())',
          '}',
          `$agys = Query-Wmi "${pidFilter}"`,
          '$p1Ids = @($agys | ForEach-Object { [int]$_.ParentProcessId } | Where-Object { $_ -gt 0 } | Select-Object -Unique)',
          '$map = @{}',
          'if ($p1Ids.Count -gt 0) {',
          '  $p1List = Query-Wmi (($p1Ids | ForEach-Object { "ProcessId=$_" }) -join " OR ")',
          '  foreach ($x in $p1List) { $map[[int]$x.ProcessId] = $x }',
          '  $p2Ids = @($p1List | ForEach-Object { [int]$_.ParentProcessId } | Where-Object { $_ -gt 0 -and -not $map.ContainsKey($_) } | Select-Object -Unique)',
          '  if ($p2Ids.Count -gt 0) {',
          '    foreach ($y in (Query-Wmi (($p2Ids | ForEach-Object { "ProcessId=$_" }) -join " OR "))) { $map[[int]$y.ProcessId] = $y }',
          '  }',
          '}',
          '$Epoch = [DateTime]"1970-01-01T00:00:00Z"',
          '$items = @()',
          'foreach ($p in $agys) {',
          '  $ms = 0; if ($p.CreationDate) { $dt = [Management.ManagementDateTimeConverter]::ToDateTime([string]$p.CreationDate); $ms = [int64]($dt.ToUniversalTime().Subtract($Epoch).TotalMilliseconds) }',
          '  $p1 = $map[[int]$p.ParentProcessId]; $p2 = if ($p1 -and $p1.ParentProcessId) { $map[[int]$p1.ParentProcessId] } else { $null }',
          '  $items += [PSCustomObject]@{ pid = [int]$p.ProcessId; name = [string]$p.Name; startMs = $ms; cmd = [string]$p.CommandLine; p1Name = if ($p1) { [string]$p1.Name } else { "" }; p1Cmd = if ($p1) { [string]$p1.CommandLine } else { "" }; p2Name = if ($p2) { [string]$p2.Name } else { "" } }',
          '}',
          '$items | ConvertTo-Json -Compress'
        ].join('\n');
        const encoded = Buffer.from(psQuery, 'utf16le').toString('base64');
        const rawJson = execFileSync(
          'powershell.exe',
          ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
          { encoding: 'utf8', windowsHide: true, timeout: 4000, stdio: ['ignore', 'pipe', 'ignore'] }
        ).trim();
        if (rawJson) {
          const parsed = JSON.parse(rawJson);
          const rows = Array.isArray(parsed) ? parsed : [parsed];
          for (const r of rows) {
            const pid = Number(r?.pid);
            if (!Number.isInteger(pid) || pid <= 0) continue;
            const cmdStr = String(r.cmd || '');
            const procCheck = isAgyCliProcessCandidate(r.name || 'agy.exe', cmdStr);
            cliPidDetailCache.set(pid, {
              matched: procCheck.matched,
              transient: procCheck.transient,
              isHub: procCheck.isHub,
              command: summarizeAgyCliCommand(cmdStr),
              hostName:
                normalizeHostAppLabel(r.p1Name) ||
                normalizeHostAppLabel(r.p2Name) ||
                (procCheck.isHub ? 'Hub' : ''),
              cwd: extractEncodedPwshCwd(r.p1Cmd),
              startMs: Number(r.startMs) || 0
            });
          }
        }
      }

      const tsNow = Date.now();
      for (const pid of livePids) {
        const meta = cliPidDetailCache.get(pid);
        if (!meta) {
          result.push({ pid, command: 'agy', hostName: '', cwd: '', uptimeMs: 0, isHub: false, mode: 'cli' });
          continue;
        }
        if (meta.matched === false || meta.transient) continue;
        result.push({
          pid,
          command: meta.command,
          hostName: meta.hostName,
          cwd: meta.cwd,
          uptimeMs: meta.startMs > 0 ? Math.max(0, tsNow - meta.startMs) : 0,
          isHub: Boolean(meta.isHub),
          mode: meta.isHub ? 'hub' : 'cli'
        });
      }
    } else {
      const psOut = execFileSync('ps', ['-axo', 'pid=,ppid=,etime=,comm=,args='], {
        encoding: 'utf8',
        timeout: 3000,
        stdio: ['ignore', 'pipe', 'ignore']
      });
      const lines = psOut.split(/\r?\n/);
      const procByPid = new Map();
      const candidates = [];
      for (const line of lines) {
        const m = line.match(/^\s*(\d+)\s+(\d+)\s+(\S+)\s+(\S+)\s*(.*)$/);
        if (!m) continue;
        const pid = Number(m[1]);
        const ppid = Number(m[2]);
        const etime = m[3];
        const comm = m[4];
        const args = m[5] || comm;
        procByPid.set(pid, { ppid, comm });
        const procCheck = isAgyCliProcessCandidate(comm, args);
        if (procCheck.matched && !procCheck.transient) {
          candidates.push({ pid, ppid, etime, args, isHub: procCheck.isHub });
        }
      }
      for (const c of candidates) {
        if (c.pid === process.pid || c.pid === process.ppid) continue;
        const p1 = procByPid.get(c.ppid);
        const p2 = p1 ? procByPid.get(p1.ppid) : null;
        const hostName =
          normalizeHostAppLabel(p1?.comm) ||
          normalizeHostAppLabel(p2?.comm) ||
          (c.isHub ? 'Hub' : '');
        result.push({
          pid: c.pid,
          command: summarizeAgyCliCommand(c.args),
          hostName,
          cwd: '',
          uptimeMs: parsePsElapsedMs(c.etime),
          isHub: Boolean(c.isHub),
          mode: c.isHub ? 'hub' : 'cli'
        });
      }
    }
  } catch {}

  result.sort((a, b) => (b.uptimeMs || 0) - (a.uptimeMs || 0));
  cliProcCache = { ts: Date.now(), list: result };
  return result;
}

function terminateAgyCliProcesses(targetPids = null) {
  const verified = listRunningAgyCliProcesses({ force: true });
  const allowedSet =
    Array.isArray(targetPids) && targetPids.length > 0
      ? new Set(targetPids.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0))
      : null;

  const toClose = verified.filter((item) => !allowedSet || allowedSet.has(item.pid));
  const closedPids = [];

  for (const item of toClose) {
    try {
      if (process.platform === 'win32') {
        execFileSync('taskkill.exe', ['/F', '/T', '/PID', String(item.pid)], {
          windowsHide: true,
          timeout: 4000,
          stdio: 'ignore'
        });
      } else {
        process.kill(item.pid, 'SIGTERM');
      }
      closedPids.push(item.pid);
    } catch {}
  }

  cliProcCache = { ts: 0, list: [] };
  return { closedCount: closedPids.length, closedPids };
}

function terminateLanguageServerChildren() {
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill.exe', ['/F', '/IM', 'language_server.exe'], {
        windowsHide: true,
        timeout: 4000,
        stdio: 'ignore'
      });
      return true;
    }
    execFileSync('pkill', ['-f', 'language_server'], {
      timeout: 4000,
      stdio: 'ignore'
    });
    return true;
  } catch {
    return false;
  }
}

async function probeAndHydrateRendererPages(
  pages,
  targetEmail,
  { pollTimeoutMs = 11000, skipQuotaHydration = false } = {}
) {
  const expectedLower = String(targetEmail || '').trim().toLowerCase();
  const clampedPollMs = Math.max(250, Math.min(20000, Number(pollTimeoutMs) || 11000));
  const cdpTimeoutMs = Math.max(25000, clampedPollMs + 14000);
  let matched = false;
  let anyHydrated = false;
  let anyHasLs = false;
  let observedEmail = '';
  let syncedProfile = null;
  let liveQuota = null;

  const workbenchPages = pages.filter((p) => p && p.isVerifiedWorkbench !== false);
  const candidatePages = workbenchPages.length > 0 ? workbenchPages : pages;

  for (const page of candidatePages) {
    try {
      const evalExpr = `(async (expectedLower, maxWaitMs, skipQuota) => {
        try {
          const ctx = window.__AGYPLUS_CTX__;
          const svc = (ctx && typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : null) || {};
          const store = svc.store || null;
          const authService = svc.authService || null;
          const ls = authService && authService._lsClient ? authService._lsClient : null;

          const dispatchUserStatus = (usPayload) => {
            if (!store || typeof store.dispatch !== 'function' || !usPayload) return;
            try {
              if (typeof window.Xq === 'function' && window.Xq.type === 'userStatus/setUserStatus') {
                store.dispatch(window.Xq(usPayload));
              } else if (typeof window.Kq === 'function' && window.Kq.type === 'userStatus/setUserStatus') {
                store.dispatch(window.Kq(usPayload));
              } else {
                store.dispatch({ type: 'userStatus/setUserStatus', payload: usPayload });
              }
            } catch {
              try {
                store.dispatch({ type: 'userStatus/setUserStatus', payload: usPayload });
              } catch {}
            }
          };

          let userStatus = null;
          let rpcEmail = '';
          if (ls) {
            const deadline = Date.now() + Math.max(250, Number(maxWaitMs) || 11000);
            while (true) {
              if (typeof ls.hasAuthToken === 'function') {
                try { await ls.hasAuthToken({}); } catch {}
              }
              if (typeof ls.getAuthStatus === 'function') {
                try { await ls.getAuthStatus({}); } catch {}
              }
              if (typeof ls.getUserStatus === 'function') {
                try {
                  const usResp = await ls.getUserStatus({});
                  userStatus = (usResp && usResp.userStatus) || null;
                } catch {}
              }
              rpcEmail = String((userStatus && userStatus.email) || '').trim();
              if (!expectedLower || (rpcEmail && rpcEmail.toLowerCase() === expectedLower)) {
                break;
              }
              if (Date.now() >= deadline) {
                break;
              }
              await new Promise((r) => setTimeout(r, 140));
            }
          }

          const emailMatches = !expectedLower || (rpcEmail && rpcEmail.toLowerCase() === expectedLower);

          if (emailMatches && userStatus) {
            if (ctx && typeof ctx.syncHostOnboardingConsent === 'function') {
              try { ctx.syncHostOnboardingConsent(rpcEmail); } catch {}
            } else if (svc.storageService && typeof svc.storageService.store === 'function') {
              try {
                svc.storageService.store('agy.onboarding.lastLoginUsername', rpcEmail);
                svc.storageService.store('agy.onboarding.lastLoginIsGcpTos', 'false');
              } catch {}
            }
            dispatchUserStatus(userStatus);

            const syncViewPills = () => {
              if (ctx && typeof ctx.syncAccountTriggerPill === 'function') {
                try { ctx.syncAccountTriggerPill(); } catch {}
              } else if (ctx && typeof ctx.refreshEntryButton === 'function') {
                try { ctx.refreshEntryButton(); } catch {}
              }
              if (ctx && typeof ctx.notifyAccountViewsUpdated === 'function') {
                try { ctx.notifyAccountViewsUpdated(); } catch {}
              }
            };

            const runPostSwitchHydration = async () => {
              if (authService) {
                if (typeof authService.checkCurrentAuthStatus === 'function') {
                  try { await authService.checkCurrentAuthStatus(); } catch {}
                }
                if (typeof authService.refreshUserStatus === 'function') {
                  try { await authService.refreshUserStatus(); } catch {}
                }
              }
              // Re-assert Redux userStatus in case checkCurrentAuthStatus raced an earlier state transition
              dispatchUserStatus(userStatus);

              if (ctx && typeof ctx.invalidateAllQuotaCaches === 'function') {
                try { await ctx.invalidateAllQuotaCaches(true, rpcEmail); } catch {}
              } else {
                if (ctx && typeof ctx.refreshOfficialModelSelectorQuota === 'function') {
                  try { await ctx.refreshOfficialModelSelectorQuota(true); } catch {}
                }
                if (ctx && typeof ctx.fetchQuotaData === 'function') {
                  try { await ctx.fetchQuotaData(true, rpcEmail); } catch {}
                }
              }
              syncViewPills();
            };

            if (skipQuota) {
              syncViewPills();
              runPostSwitchHydration().catch(() => {});
            } else {
              await runPostSwitchHydration();
            }
          }

          const st = store && typeof store.getState === 'function' ? store.getState() : null;
          const reduxUser =
            (st && st.userStatus && (st.userStatus.email ? st.userStatus : st.userStatus.userStatus)) ||
            (() => {
              try {
                return st && typeof window.Yq === 'function' ? window.Yq(st) : null;
              } catch {
                return null;
              }
            })();
          const finalEmail = rpcEmail || String((reduxUser && reduxUser.email) || '').trim();

          let safeQuota = null;
          if (!skipQuota && emailMatches && ctx && typeof ctx.getCachedQuotaData === 'function') {
            try {
              const rawQ = ctx.getCachedQuotaData();
              if (rawQ && Array.isArray(rawQ.groups) && rawQ.groups.length > 0) {
                safeQuota = JSON.parse(JSON.stringify(rawQ));
              }
            } catch {}
          }

          const safeProfile =
            emailMatches && userStatus
              ? {
                  email: rpcEmail,
                  name: String(userStatus.name || '').trim(),
                  picture: String(userStatus.profilePictureUrl || '').trim(),
                  tierName: String((userStatus.userTier && userStatus.userTier.description) || '').trim()
                }
              : null;

          return {
            email: finalEmail,
            hydrated: Boolean(emailMatches && userStatus),
            hasLs: Boolean(ls),
            profile: safeProfile,
            liveQuota: safeQuota
          };
        } catch (err) {
          return { error: String(err) };
        }
      })(${JSON.stringify(expectedLower)}, ${clampedPollMs}, ${JSON.stringify(Boolean(skipQuotaHydration))})`;

      const res = await executeCdpBatch(
        page.webSocketDebuggerUrl,
        [{ method: 'Runtime.evaluate', params: { expression: evalExpr, awaitPromise: true, returnByValue: true } }],
        cdpTimeoutMs
      );
      const val = res[1]?.result?.result?.value || {};
      const curEmail = String(val.email || '').trim().toLowerCase();
      if (val.hasLs) anyHasLs = true;
      if (curEmail) observedEmail = curEmail;
      if (val.hydrated) anyHydrated = true;
      if (val.profile && !syncedProfile) syncedProfile = val.profile;
      if (val.liveQuota && !liveQuota) liveQuota = val.liveQuota;
      if (expectedLower && curEmail === expectedLower) {
        matched = true;
      } else if (!expectedLower && val.hydrated) {
        matched = true;
      }
    } catch {}
  }

  return { matched, anyHydrated, anyHasLs, observedEmail, syncedProfile, liveQuota };
}

async function evictInMemoryLsAuth(primaryPage) {
  if (!primaryPage || !primaryPage.webSocketDebuggerUrl) return false;
  try {
    const evalExpr = `(async () => {
      try {
        const ctx = window.__AGYPLUS_CTX__;
        const svc = (ctx && typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : null) || {};
        const ls = svc.authService && svc.authService._lsClient ? svc.authService._lsClient : null;
        if (ls && typeof ls.authLogout === 'function') {
          await ls.authLogout({});
          return { evicted: true };
        }
        return { evicted: false };
      } catch (err) {
        return { evicted: false, error: String(err) };
      }
    })()`;
    const res = await executeCdpBatch(
      primaryPage.webSocketDebuggerUrl,
      [{ method: 'Runtime.evaluate', params: { expression: evalExpr, awaitPromise: true, returnByValue: true } }],
      4000
    );
    return Boolean(res[1]?.result?.result?.value?.evicted);
  } catch {
    return false;
  }
}

async function performHotAccountSwitch(
  tokenInput,
  {
    syncCli = true,
    savedConsent = null,
    cdpPort = 9229,
    allowProcessRestart = false,
    prevSysCred = undefined,
    prevCliCred = undefined,
    skipQuotaHydration = true
  } = {}
) {
  const email = String(tokenInput.email || '').trim();
  const expectedLower = email.toLowerCase();
  if (email) {
    applyDesktopConsentForAccount(email, savedConsent);
  }

  const resolvedPrevSysCred =
    prevSysCred !== undefined ? prevSysCred : readDesktopSystemCredential();
  const resolvedPrevCliCred = syncCli
    ? prevCliCred !== undefined
      ? prevCliCred
      : readCliCredential({ sysCredSnapshot: resolvedPrevSysCred })
    : null;

  const writeAllCredentials = () => {
    writeDesktopSystemCredential({
      ...tokenInput,
      writerId: generateWriterId()
    });
    if (syncCli) {
      writeCliCredential(tokenInput, { forceCreateFile: false });
    }
  };

  const rollbackCredentialsIfUnchangedHost = (observedEmailLower) => {
    try {
      const prevEmailLower = String(resolvedPrevSysCred?.email || '').trim().toLowerCase();
      if (
        resolvedPrevSysCred &&
        resolvedPrevSysCred.refreshToken &&
        prevEmailLower &&
        prevEmailLower !== expectedLower &&
        (!observedEmailLower || observedEmailLower === prevEmailLower)
      ) {
        writeDesktopSystemCredential({
          ...resolvedPrevSysCred,
          writerId: generateWriterId()
        });
        if (syncCli && resolvedPrevCliCred && resolvedPrevCliCred.dedicatedCliFile && resolvedPrevCliCred.refreshToken) {
          writeCliCredential(resolvedPrevCliCred, { forceCreateFile: false });
        }
      }
    } catch {}
  };

  // Primary keyring write with unique 43-char base64url writer_id so language_server detects external change
  writeAllCredentials();

  const discovery = await discoverInspectablePages(cdpPort, { excludePorts: [47835, 47836] });
  if (!discovery.connected || !discovery.pages.length) {
    return {
      ok: true,
      mode: 'keyring-only',
      restartedLanguageServer: false,
      windowSynced: false,
      reloaded: false
    };
  }

  const primaryWorkbenchPage =
    discovery.pages.find((p) => p && p.isVerifiedWorkbench) ||
    discovery.pages.find((p) => {
      const url = String(p?.url || '').toLowerCase();
      return (
        url.includes('workbench/workbench') ||
        url.includes('workbench.html') ||
        url.startsWith('vscode-file://')
      );
    }) ||
    discovery.pages[0];

  // Phase 1a: Fast zero-restart, zero-logout in-place sync via external storage change detection
  let syncRes = await probeAndHydrateRendererPages(discovery.pages, email, {
    pollTimeoutMs: 900,
    skipQuotaHydration
  });

  // Phase 1b: If Phase 1a did not match within 900ms, immediately evict language_server in-memory auth cache via
  // _lsClient.authLogout({}), re-write target credential, and re-hydrate Redux userStatus in-place.
  if (!syncRes.matched) {
    await evictInMemoryLsAuth(primaryWorkbenchPage);
    writeAllCredentials();
    syncRes = await probeAndHydrateRendererPages(discovery.pages, email, {
      pollTimeoutMs: 6000,
      skipQuotaHydration
    });
  }

  // Guard against an in-flight token refresh from the outgoing account overwriting keyring mid-switch
  if (expectedLower) {
    const sysAfter = readDesktopSystemCredential({ force: true });
    const keyringLower = String(sysAfter?.email || '').trim().toLowerCase();
    if (keyringLower !== expectedLower) {
      writeAllCredentials();
      const verifySync = await probeAndHydrateRendererPages(discovery.pages, email, {
        pollTimeoutMs: 6000,
        skipQuotaHydration
      });
      if (verifySync.matched) {
        syncRes = verifySync;
      }
    }
  }

  if (syncRes.matched) {
    return {
      ok: true,
      mode: 'in-place',
      restartedLanguageServer: false,
      windowSynced: true,
      reloaded: false,
      syncedProfile: syncRes.syncedProfile || null,
      liveQuota: syncRes.liveQuota || null
    };
  }

  // Phase 2: Optional explicit process restart ONLY when explicitly authorized by caller
  if (allowProcessRestart) {
    const hadLs = isLanguageServerRunning();
    if (hadLs) {
      terminateLanguageServerChildren();
      await sleep(380);
      writeAllCredentials();

      const deadline = Date.now() + 7500;
      while (Date.now() < deadline) {
        if (isLanguageServerRunning()) {
          const freshDisc = await discoverInspectablePages(cdpPort, { excludePorts: [47835, 47836] });
          if (freshDisc.connected && freshDisc.pages.length > 0) {
            syncRes = await probeAndHydrateRendererPages(freshDisc.pages, email, {
              pollTimeoutMs: 10000,
              skipQuotaHydration
            });
            break;
          }
        }
        await sleep(300);
      }
      if (syncRes.matched) {
        return {
          ok: true,
          mode: 'restarted-ls-fallback',
          restartedLanguageServer: true,
          windowSynced: true,
          reloaded: false,
          syncedProfile: syncRes.syncedProfile || null,
          liveQuota: syncRes.liveQuota || null
        };
      }
    }
  }

  if (syncRes.anyHasLs && expectedLower) {
    rollbackCredentialsIfUnchangedHost(String(syncRes.observedEmail || '').trim().toLowerCase());
    throw new Error(
      `Hot account switch did not converge to ${email} (active: ${syncRes.observedEmail || 'unknown'})`
    );
  }

  return {
    ok: true,
    mode: 'keyring-only',
    restartedLanguageServer: false,
    windowSynced: false,
    reloaded: false
  };
}

const detectRunningAgyCliProcesses = listRunningAgyCliProcesses;

module.exports = {
  KEYRING_TARGET,
  GO_KEYRING_PREFIX,
  resolveDesktopUserDataDir,
  resolveGeminiPaths,
  formatMicrosecondIso,
  hashTokenFingerprint,
  generateWriterId,
  buildHostTokenEnvelope,
  parseHostTokenEnvelope,
  ensureWinCredHelperExe,
  readDesktopSystemCredential,
  writeDesktopSystemCredential,
  readCliCredential,
  writeCliCredential,
  snapshotDesktopConsent,
  applyDesktopConsentForAccount,
  parsePsElapsedMs,
  isAgyCliProcessCandidate,
  summarizeAgyCliCommand,
  listRunningAgyCliProcesses,
  detectRunningAgyCliProcesses,
  terminateAgyCliProcesses,
  probeAndHydrateRendererPages,
  performHotAccountSwitch
};
