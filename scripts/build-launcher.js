#!/usr/bin/env node
// Compile native zero-console Windows GUI launcher (`AGYPlus.exe`) using built-in
// .NET Framework `csc.exe` (no external SDKs or npm packages required).

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PKG_PATH = path.join(ROOT, 'package.json');
const DEFAULT_ICON_PATH = path.join(ROOT, 'assets', 'agy-plus.ico');
const DEFAULT_OUT_PATH = path.join(ROOT, 'AGYPlus.exe');

function toFourPartVersion(rawVersion) {
  const clean = String(rawVersion || '0.1.0').trim().split('-')[0];
  const nums = clean
    .split('.')
    .map((part) => {
      const n = parseInt(part, 10);
      return Number.isFinite(n) && n >= 0 && n <= 65534 ? n : 0;
    })
    .slice(0, 4);
  while (nums.length < 4) nums.push(0);
  return nums.join('.');
}

function escapeCSharpString(str) {
  return String(str || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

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

function buildAppManifestXml(assemblyVersion) {
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<assembly manifestVersion="1.0" xmlns="urn:schemas-microsoft-com:asm.v1">',
    `  <assemblyIdentity version="${assemblyVersion}" name="AGYPlus.Launcher" type="win32" />`,
    '  <trustInfo xmlns="urn:schemas-microsoft-com:asm.v2">',
    '    <security>',
    '      <requestedPrivileges xmlns="urn:schemas-microsoft-com:asm.v3">',
    '        <requestedExecutionLevel level="asInvoker" uiAccess="false" />',
    '      </requestedPrivileges>',
    '    </security>',
    '  </trustInfo>',
    '  <compatibility xmlns="urn:schemas-microsoft-com:compatibility.v1">',
    '    <application>',
    '      <supportedOS Id="{8e0f7a12-bfb3-4fe8-b9a5-48fd50a15a9a}" />',
    '    </application>',
    '  </compatibility>',
    '  <application xmlns="urn:schemas-microsoft-com:asm.v3">',
    '    <windowsSettings>',
    '      <dpiAware xmlns="http://schemas.microsoft.com/SMI/2005/WindowsSettings">true/pm</dpiAware>',
    '      <dpiAwareness xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">PerMonitorV2, PerMonitor</dpiAwareness>',
    '    </windowsSettings>',
    '  </application>',
    '</assembly>',
    ''
  ].join('\r\n');
}

function buildLauncherCSharpSource(meta) {
  const infoVersion = escapeCSharpString(meta.version || '0.1.0');
  const asmVersion = escapeCSharpString(meta.assemblyVersion || '0.1.0.0');

  return `using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;

[assembly: AssemblyTitle("AGY+")]
[assembly: AssemblyDescription("AGY+ Zero-Console Companion Launcher")]
[assembly: AssemblyProduct("AGY+")]
[assembly: AssemblyCopyright("MIT License")]
[assembly: AssemblyVersion("${asmVersion}")]
[assembly: AssemblyFileVersion("${asmVersion}")]
[assembly: AssemblyInformationalVersion("${infoVersion}")]

namespace AGYPlusLauncher
{
    internal static class Program
    {
        private const int STD_OUTPUT_HANDLE = -11;
        private const int STD_ERROR_HANDLE = -12;
        private const int SW_RESTORE = 9;
        private const string NODE_DOWNLOAD_URL = "https://nodejs.org/";

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool SetProcessDpiAwarenessContext(IntPtr dpiContext);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool SetProcessDPIAware();

        [DllImport("user32.dll")]
        private static extern bool SetForegroundWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool IsIconic(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

        [DllImport("kernel32.dll")]
        private static extern IntPtr GetStdHandle(int nStdHandle);

        [DllImport("kernel32.dll")]
        private static extern uint GetFileType(IntPtr hFile);

        private static void BringAntigravityWindowToForeground()
        {
            try
            {
                Process[] procs = Process.GetProcessesByName("Antigravity");
                if (procs == null || procs.Length == 0) return;
                bool activated = false;
                for (int i = 0; i < procs.Length; i++)
                {
                    try
                    {
                        if (!activated)
                        {
                            IntPtr hWnd = procs[i].MainWindowHandle;
                            if (hWnd != IntPtr.Zero)
                            {
                                if (IsIconic(hWnd))
                                {
                                    ShowWindow(hWnd, SW_RESTORE);
                                }
                                SetForegroundWindow(hWnd);
                                activated = true;
                            }
                        }
                    }
                    catch { }
                    finally
                    {
                        try { procs[i].Dispose(); } catch { }
                    }
                }
            }
            catch { }
        }

        private static void EnableHighDpi()
        {
            try
            {
                // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = -4
                if (SetProcessDpiAwarenessContext(new IntPtr(-4))) return;
            }
            catch { }
            try { SetProcessDPIAware(); } catch { }
        }

        private static bool HasRedirectedHandle(int stdHandleId)
        {
            try
            {
                IntPtr h = GetStdHandle(stdHandleId);
                if (h == IntPtr.Zero || h == new IntPtr(-1)) return false;
                return GetFileType(h) != 0;
            }
            catch
            {
                return false;
            }
        }

        [STAThread]
        private static int Main(string[] args)
        {
            EnableHighDpi();
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            bool suppressDialogs = string.Equals(
                Environment.GetEnvironmentVariable("AGYPLUS_NO_DIALOG"),
                "1",
                StringComparison.OrdinalIgnoreCase
            );

            string rawBaseDir = AppDomain.CurrentDomain.BaseDirectory ?? Environment.CurrentDirectory;
            string appDir = rawBaseDir.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
            if (appDir.EndsWith(":", StringComparison.Ordinal))
            {
                appDir += Path.DirectorySeparatorChar;
            }

            string cliScript = Path.Combine(appDir, "bin", "agy-plus.js");
            if (!File.Exists(cliScript))
            {
                string missingMsg = "未找到核心入口文件 bin\\\\agy-plus.js。\\r\\n"
                    + "Entry script bin\\\\agy-plus.js was not found in:\\r\\n"
                    + appDir + "\\r\\n\\r\\n"
                    + "请保持 AGYPlus.exe 位于完整解压后的 agy-plus 目录内运行。";
                if (HasRedirectedHandle(STD_ERROR_HANDLE))
                {
                    try { Console.Error.WriteLine(missingMsg); } catch { }
                }
                if (!suppressDialogs)
                {
                    MessageBox.Show(missingMsg, "AGY+", MessageBoxButtons.OK, MessageBoxIcon.Error);
                }
                return 2;
            }
`;
}

function buildCSharpRunSection() {
  return `
            List<string> forwardedArgs = new List<string>();
            bool showSummaryDialog = false;

            if (args != null && args.Length > 0)
            {
                for (int i = 0; i < args.Length; i++)
                {
                    string raw = args[i] ?? string.Empty;
                    string trimmed = raw.Trim();
                    if (string.Equals(trimmed, "--no-dialog", StringComparison.OrdinalIgnoreCase))
                    {
                        suppressDialogs = true;
                        continue;
                    }
                    if (string.Equals(trimmed, "--status", StringComparison.OrdinalIgnoreCase) ||
                        string.Equals(trimmed, "status", StringComparison.OrdinalIgnoreCase))
                    {
                        showSummaryDialog = true;
                        forwardedArgs.Add("status");
                        continue;
                    }
                    if (string.Equals(trimmed, "--doctor", StringComparison.OrdinalIgnoreCase) ||
                        string.Equals(trimmed, "doctor", StringComparison.OrdinalIgnoreCase))
                    {
                        showSummaryDialog = true;
                        forwardedArgs.Add("doctor");
                        continue;
                    }
                    forwardedArgs.Add(raw);
                }
            }

            if (forwardedArgs.Count == 0)
            {
                forwardedArgs.Add("start");
            }
            bool isStartCommand = forwardedArgs.Count > 0 &&
                string.Equals(forwardedArgs[0], "start", StringComparison.OrdinalIgnoreCase);

            string nodeExe = ResolveNodeExecutable(appDir);
            if (string.IsNullOrEmpty(nodeExe))
            {
                string prompt = "未检测到符合要求的 Node.js 运行环境（需 Node.js >= 18.0.0）。\\r\\n"
                    + "Node.js (>= 18.0.0) was not found on this machine.\\r\\n\\r\\n"
                    + "是否立即打开官方网站 https://nodejs.org/ 下载安装 Node.js LTS？\\r\\n"
                    + "Open https://nodejs.org/ to install Node.js LTS now?";
                if (HasRedirectedHandle(STD_ERROR_HANDLE))
                {
                    try { Console.Error.WriteLine("[AGY+] Node.js (>= 18.0.0) not found. Install from " + NODE_DOWNLOAD_URL); } catch { }
                }
                if (!suppressDialogs)
                {
                    DialogResult choice = MessageBox.Show(
                        prompt,
                        "AGY+ — Node.js Required",
                        MessageBoxButtons.YesNo,
                        MessageBoxIcon.Warning
                    );
                    if (choice == DialogResult.Yes)
                    {
                        try
                        {
                            ProcessStartInfo openPsi = new ProcessStartInfo(NODE_DOWNLOAD_URL);
                            openPsi.UseShellExecute = true;
                            Process.Start(openPsi);
                        }
                        catch { }
                    }
                }
                return 1;
            }

            string outText;
            string errText;
            int exitCode = RunCliOnce(nodeExe, appDir, cliScript, forwardedArgs, out outText, out errText);

            bool userDeclinedPicker = false;
            if (!suppressDialogs && exitCode == 2 && isStartCommand)
            {
                string relaunchPrompt = "检测到 Antigravity 已在运行，但未开启本地调试端口（常见于客户端刚刚更新，或直接点击原版图标启动）。\\r\\n"
                    + "Antigravity is already running without a debug port (common after a client update or launching from the original icon).\\r\\n\\r\\n"
                    + "是否立即平滑重启 Antigravity 以启用 AGY+，并自动修复桌面/开始菜单快捷方式以防止后续更新失效？\\r\\n"
                    + "Gracefully restart Antigravity now to enable AGY+ and protect shortcuts against future updates?";
                DialogResult relaunchChoice = MessageBox.Show(
                    relaunchPrompt,
                    "AGY+ — Restart Antigravity",
                    MessageBoxButtons.YesNo,
                    MessageBoxIcon.Question
                );
                if (relaunchChoice == DialogResult.Yes)
                {
                    List<string> relaunchArgs = new List<string>();
                    bool hasRelaunch = false;
                    bool hasPatchShortcut = false;
                    bool hasAutoHeal = false;
                    for (int i = 0; i < forwardedArgs.Count; i++)
                    {
                        string argItem = forwardedArgs[i];
                        relaunchArgs.Add(argItem);
                        if (string.Equals(argItem, "--relaunch", StringComparison.OrdinalIgnoreCase)) hasRelaunch = true;
                        if (string.Equals(argItem, "--patch-shortcut", StringComparison.OrdinalIgnoreCase)) hasPatchShortcut = true;
                        if (string.Equals(argItem, "--enable-auto-heal", StringComparison.OrdinalIgnoreCase)) hasAutoHeal = true;
                    }
                    if (!hasRelaunch) relaunchArgs.Add("--relaunch");
                    if (!hasPatchShortcut) relaunchArgs.Add("--patch-shortcut");
                    if (!hasAutoHeal) relaunchArgs.Add("--enable-auto-heal");
                    exitCode = RunCliOnce(nodeExe, appDir, cliScript, relaunchArgs, out outText, out errText);
                }
                else
                {
                    userDeclinedPicker = true;
                }
            }

            if (!suppressDialogs && exitCode == 3 && isStartCommand)
            {
                string pickPrompt = "未在默认安装目录检测到 Antigravity 客户端（Antigravity.exe）。\\r\\n"
                    + "Antigravity.exe was not found in standard install locations.\\r\\n\\r\\n"
                    + "是否手动选择 Antigravity.exe 路径？（选择后将自动保存并启动）\\r\\n"
                    + "Browse for Antigravity.exe now?";
                DialogResult pickChoice = MessageBox.Show(
                    pickPrompt,
                    "AGY+ — Antigravity.exe Not Found",
                    MessageBoxButtons.YesNo,
                    MessageBoxIcon.Warning
                );
                if (pickChoice == DialogResult.Yes)
                {
                    string selectedExe = null;
                    using (OpenFileDialog ofd = new OpenFileDialog())
                    {
                        ofd.Title = "选择 Antigravity.exe / Select Antigravity.exe";
                        ofd.Filter = "Antigravity.exe|Antigravity.exe|Executable Files (*.exe)|*.exe|All Files (*.*)|*.*";
                        ofd.CheckFileExists = true;
                        ofd.CheckPathExists = true;
                        ofd.RestoreDirectory = true;
                        if (ofd.ShowDialog() == DialogResult.OK)
                        {
                            selectedExe = ofd.FileName;
                        }
                    }

                    if (!string.IsNullOrEmpty(selectedExe))
                    {
                        List<string> retryArgs = new List<string>();
                        for (int i = 0; i < forwardedArgs.Count; i++)
                        {
                            string argItem = forwardedArgs[i];
                            if (argItem != null && argItem.StartsWith("--exe=", StringComparison.OrdinalIgnoreCase))
                            {
                                continue;
                            }
                            retryArgs.Add(argItem);
                        }
                        retryArgs.Add("--exe=" + selectedExe);
                        exitCode = RunCliOnce(nodeExe, appDir, cliScript, retryArgs, out outText, out errText);
                    }
                    else
                    {
                        userDeclinedPicker = true;
                    }
                }
                else
                {
                    userDeclinedPicker = true;
                }
            }

            if (outText.Length > 0 && HasRedirectedHandle(STD_OUTPUT_HANDLE))
            {
                try { Console.Out.Write(outText); Console.Out.Flush(); } catch { }
            }
            if (errText.Length > 0 && HasRedirectedHandle(STD_ERROR_HANDLE))
            {
                try { Console.Error.Write(errText); Console.Error.Flush(); } catch { }
            }

            if (!suppressDialogs && !userDeclinedPicker && (exitCode != 0 || showSummaryDialog))
            {
                string combined = FormatDialogSummary(outText, errText, exitCode);
                string title = exitCode != 0 ? "AGY+ — Startup Error" : "AGY+ — Diagnostics";
                MessageBoxIcon icon = exitCode != 0 ? MessageBoxIcon.Error : MessageBoxIcon.Information;
                MessageBox.Show(combined, title, MessageBoxButtons.OK, icon);
            }

            if ((args == null || args.Length == 0) && !suppressDialogs && exitCode == 0)
            {
                BringAntigravityWindowToForeground();
            }

            return exitCode;
        }

        private static int RunCliOnce(
            string nodeExe,
            string appDir,
            string cliScript,
            List<string> forwardedArgs,
            out string outText,
            out string errText
        )
        {
            StringBuilder argBuilder = new StringBuilder();
            argBuilder.Append(QuoteWindowsArg(cliScript));
            for (int i = 0; i < forwardedArgs.Count; i++)
            {
                argBuilder.Append(' ');
                argBuilder.Append(QuoteWindowsArg(forwardedArgs[i]));
            }

            StringBuilder stdoutBuf = new StringBuilder();
            StringBuilder stderrBuf = new StringBuilder();
            int exitCode = 1;

            try
            {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = nodeExe;
                psi.Arguments = argBuilder.ToString();
                psi.WorkingDirectory = appDir;
                psi.CreateNoWindow = true;
                psi.UseShellExecute = false;
                psi.RedirectStandardOutput = true;
                psi.RedirectStandardError = true;
                psi.StandardOutputEncoding = Encoding.UTF8;
                psi.StandardErrorEncoding = Encoding.UTF8;

                string nodeDir = Path.GetDirectoryName(nodeExe);
                if (!string.IsNullOrEmpty(nodeDir))
                {
                    string existingPath = psi.EnvironmentVariables["PATH"] ?? string.Empty;
                    psi.EnvironmentVariables["PATH"] = nodeDir + ";" + existingPath;
                }

                using (Process proc = new Process())
                {
                    proc.StartInfo = psi;
                    proc.OutputDataReceived += delegate(object s, DataReceivedEventArgs e)
                    {
                        if (e.Data != null)
                        {
                            lock (stdoutBuf) { stdoutBuf.AppendLine(e.Data); }
                        }
                    };
                    proc.ErrorDataReceived += delegate(object s, DataReceivedEventArgs e)
                    {
                        if (e.Data != null)
                        {
                            lock (stderrBuf) { stderrBuf.AppendLine(e.Data); }
                        }
                    };
                    proc.Start();
                    proc.BeginOutputReadLine();
                    proc.BeginErrorReadLine();
                    proc.WaitForExit();
                    exitCode = proc.ExitCode;
                }
            }
            catch (Exception ex)
            {
                stderrBuf.AppendLine(ex.Message);
                exitCode = 1;
            }

            outText = stdoutBuf.ToString();
            errText = stderrBuf.ToString();
            return exitCode;
        }
`;
}

function buildCSharpNodeDiscoverySection() {
  return `
        private static string FormatDialogSummary(string outText, string errText, int exitCode)
        {
            StringBuilder sb = new StringBuilder();
            string cleanErr = (errText ?? string.Empty).Trim();
            string cleanOut = (outText ?? string.Empty).Trim();

            if (cleanErr.Length > 0)
            {
                sb.AppendLine(cleanErr);
            }
            if (cleanOut.Length > 0)
            {
                if (sb.Length > 0) sb.AppendLine();
                sb.AppendLine(cleanOut);
            }
            if (sb.Length == 0)
            {
                sb.AppendLine(exitCode == 0 ? "OK" : ("Process exited with code " + exitCode + "."));
            }

            string result = sb.ToString().Trim();
            if (result.Length > 1800)
            {
                result = result.Substring(0, 1800) + "\\r\\n... (truncated)";
            }
            return result;
        }

        private static string QuoteWindowsArg(string arg)
        {
            if (arg == null) return "\\"\\"";
            if (arg.Length > 0 && arg.IndexOfAny(new char[] { ' ', '\\t', '\\n', '\\v', '\\"' }) == -1)
            {
                return arg;
            }

            StringBuilder sb = new StringBuilder();
            sb.Append('\\"');
            int backslashes = 0;
            for (int i = 0; i < arg.Length; i++)
            {
                char ch = arg[i];
                if (ch == '\\\\')
                {
                    backslashes++;
                }
                else if (ch == '\\"')
                {
                    sb.Append('\\\\', backslashes * 2 + 1);
                    sb.Append('\\"');
                    backslashes = 0;
                }
                else
                {
                    if (backslashes > 0)
                    {
                        sb.Append('\\\\', backslashes);
                        backslashes = 0;
                    }
                    sb.Append(ch);
                }
            }
            if (backslashes > 0)
            {
                sb.Append('\\\\', backslashes * 2);
            }
            sb.Append('\\"');
            return sb.ToString();
        }

        private static string TryFile(string candidate)
        {
            try
            {
                if (!string.IsNullOrEmpty(candidate) && File.Exists(candidate))
                {
                    return Path.GetFullPath(candidate);
                }
            }
            catch { }
            return null;
        }

        private static bool IsSupportedNodeBinary(string nodeExePath)
        {
            if (string.IsNullOrEmpty(nodeExePath) || !File.Exists(nodeExePath)) return false;
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = nodeExePath;
                psi.Arguments = "--version";
                psi.CreateNoWindow = true;
                psi.UseShellExecute = false;
                psi.RedirectStandardOutput = true;
                psi.RedirectStandardError = true;
                psi.StandardOutputEncoding = Encoding.UTF8;
                using (Process proc = Process.Start(psi))
                {
                    if (proc == null) return false;
                    string output = proc.StandardOutput.ReadToEnd();
                    if (!proc.WaitForExit(3000))
                    {
                        try { proc.Kill(); } catch { }
                        return false;
                    }
                    if (proc.ExitCode != 0 || string.IsNullOrEmpty(output)) return false;
                    string trimmed = output.Trim();
                    if (trimmed.StartsWith("v", StringComparison.OrdinalIgnoreCase))
                    {
                        trimmed = trimmed.Substring(1);
                    }
                    int dotIdx = trimmed.IndexOf('.');
                    string majorPart = dotIdx > 0 ? trimmed.Substring(0, dotIdx) : trimmed;
                    int major;
                    if (int.TryParse(majorPart, out major))
                    {
                        return major >= 18;
                    }
                }
            }
            catch { }
            return false;
        }

        private static string TrySupportedNode(string candidate)
        {
            string fullPath = TryFile(candidate);
            if (fullPath != null && IsSupportedNodeBinary(fullPath))
            {
                return fullPath;
            }
            return null;
        }

        private static string ResolveNodeExecutable(string appDir)
        {
            string hit = TrySupportedNode(Path.Combine(appDir, "runtime", "node.exe"));
            if (hit != null) return hit;

            hit = TrySupportedNode(Path.Combine(appDir, "node.exe"));
            if (hit != null) return hit;

            string pathEnv = Environment.GetEnvironmentVariable("PATH") ?? string.Empty;
            string[] pathParts = pathEnv.Split(new char[] { ';' }, StringSplitOptions.RemoveEmptyEntries);
            for (int i = 0; i < pathParts.Length; i++)
            {
                string dir = pathParts[i].Trim().Trim('\\"');
                if (dir.Length == 0) continue;
                try
                {
                    hit = TrySupportedNode(Path.Combine(dir, "node.exe"));
                    if (hit != null) return hit;
                }
                catch { }
            }

            string progW6432 = Environment.GetEnvironmentVariable("ProgramW6432");
            string progFiles = Environment.GetEnvironmentVariable("ProgramFiles");
            string progFilesX86 = Environment.GetEnvironmentVariable("ProgramFiles(x86)");
            string localAppData = Environment.GetEnvironmentVariable("LOCALAPPDATA");
            string appData = Environment.GetEnvironmentVariable("APPDATA");
            string userProfile = Environment.GetEnvironmentVariable("USERPROFILE");
            string nvmSymlink = Environment.GetEnvironmentVariable("NVM_SYMLINK");
            string nvmHome = Environment.GetEnvironmentVariable("NVM_HOME");

            string[] directCandidates = new string[]
            {
                !string.IsNullOrEmpty(progW6432) ? Path.Combine(progW6432, "nodejs", "node.exe") : null,
                !string.IsNullOrEmpty(progFiles) ? Path.Combine(progFiles, "nodejs", "node.exe") : null,
                !string.IsNullOrEmpty(localAppData) ? Path.Combine(localAppData, "Programs", "nodejs", "node.exe") : null,
                !string.IsNullOrEmpty(nvmSymlink) ? Path.Combine(nvmSymlink, "node.exe") : null,
                !string.IsNullOrEmpty(userProfile) ? Path.Combine(userProfile, ".volta", "bin", "node.exe") : null,
                !string.IsNullOrEmpty(userProfile) ? Path.Combine(userProfile, "scoop", "apps", "nodejs", "current", "node.exe") : null,
                !string.IsNullOrEmpty(userProfile) ? Path.Combine(userProfile, "scoop", "apps", "nodejs-lts", "current", "node.exe") : null,
                !string.IsNullOrEmpty(progFilesX86) ? Path.Combine(progFilesX86, "nodejs", "node.exe") : null
            };

            for (int i = 0; i < directCandidates.Length; i++)
            {
                hit = TrySupportedNode(directCandidates[i]);
                if (hit != null) return hit;
            }
`;
}

function buildCSharpNvmFnmSection() {
  return `
            hit = ProbeVersionedDir(nvmHome, false);
            if (hit != null) return hit;

            if (!string.IsNullOrEmpty(appData))
            {
                hit = ProbeVersionedDir(Path.Combine(appData, "nvm"), false);
                if (hit != null) return hit;
            }

            if (!string.IsNullOrEmpty(localAppData))
            {
                hit = ProbeMostRecentSubdir(Path.Combine(localAppData, "fnm_multishells"), "node.exe");
                if (hit != null) return hit;

                hit = ProbeVersionedDir(Path.Combine(localAppData, "fnm", "node-versions"), true);
                if (hit != null) return hit;
            }

            if (!string.IsNullOrEmpty(appData))
            {
                hit = ProbeVersionedDir(Path.Combine(appData, "fnm", "node-versions"), true);
                if (hit != null) return hit;
            }

            return null;
        }

        private static string ProbeVersionedDir(string rootDir, bool fnmLayout)
        {
            try
            {
                if (string.IsNullOrEmpty(rootDir) || !Directory.Exists(rootDir)) return null;
                if (!fnmLayout)
                {
                    string cur = TrySupportedNode(Path.Combine(rootDir, "current", "node.exe"));
                    if (cur != null) return cur;
                    string direct = TrySupportedNode(Path.Combine(rootDir, "nodejs", "node.exe"));
                    if (direct != null) return direct;
                }

                string[] subdirs = Directory.GetDirectories(rootDir);
                Array.Sort(subdirs, StringComparer.OrdinalIgnoreCase);
                for (int i = subdirs.Length - 1; i >= 0; i--)
                {
                    string candidate = fnmLayout
                        ? Path.Combine(subdirs[i], "installation", "node.exe")
                        : Path.Combine(subdirs[i], "node.exe");
                    string found = TrySupportedNode(candidate);
                    if (found != null) return found;
                }
            }
            catch { }
            return null;
        }

        private static string ProbeMostRecentSubdir(string rootDir, string exeName)
        {
            try
            {
                if (string.IsNullOrEmpty(rootDir) || !Directory.Exists(rootDir)) return null;
                string[] subdirs = Directory.GetDirectories(rootDir);
                string bestPath = null;
                DateTime bestWrite = DateTime.MinValue;
                for (int i = 0; i < subdirs.Length; i++)
                {
                    string candidate = Path.Combine(subdirs[i], exeName);
                    if (IsSupportedNodeBinary(candidate))
                    {
                        DateTime wt = Directory.GetLastWriteTimeUtc(subdirs[i]);
                        if (bestPath == null || wt >= bestWrite)
                        {
                            bestWrite = wt;
                            bestPath = Path.GetFullPath(candidate);
                        }
                    }
                }
                return bestPath;
            }
            catch { }
            return null;
        }
    }
}
`;
}

function assembleLauncherCSharp(meta) {
  return (
    buildLauncherCSharpSource(meta) +
    buildCSharpRunSection() +
    buildCSharpNodeDiscoverySection() +
    buildCSharpNvmFnmSection()
  );
}

function buildLauncher(options = {}) {
  const pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
  const version = String(options.version || pkg.version || '0.1.0').trim();
  const assemblyVersion = toFourPartVersion(version);
  const outputPath = path.resolve(options.outputPath || DEFAULT_OUT_PATH);
  const iconPath = path.resolve(options.iconPath || DEFAULT_ICON_PATH);
  const allowSkip = Boolean(options.allowSkip);

  if (process.platform !== 'win32') {
    if (fs.existsSync(outputPath)) {
      console.log(
        `[build-launcher] Non-Windows host (${process.platform}); preserving existing ${path.basename(outputPath)}.`
      );
      return { ok: true, skipped: true, existing: true, outputPath };
    }
    if (allowSkip) {
      console.log(
        `[build-launcher] Non-Windows host (${process.platform}); skipping native compilation (--allow-skip).`
      );
      return { ok: true, skipped: true, existing: false, outputPath };
    }
    throw new Error(
      `Cannot compile AGYPlus.exe on ${process.platform} (requires Windows .NET Framework csc.exe or prebuilt AGYPlus.exe).`
    );
  }

  const cscPath = findCscCompiler();
  if (!cscPath) {
    throw new Error(
      'Windows .NET Framework csc.exe not found under %WINDIR%\\Microsoft.NET\\Framework(64)\\v4.0.30319.'
    );
  }
  if (!fs.existsSync(iconPath)) {
    throw new Error(`Launcher icon not found: ${iconPath}`);
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agyplus-launcher-'));
  try {
    const csPath = path.join(tmpDir, 'AGYPlusLauncher.cs');
    const manifestPath = path.join(tmpDir, 'AGYPlusLauncher.manifest');
    const tempOutExe = path.join(tmpDir, 'AGYPlus.exe');

    fs.writeFileSync(csPath, `\ufeff${assembleLauncherCSharp({ version, assemblyVersion })}`, 'utf8');
    fs.writeFileSync(manifestPath, buildAppManifestXml(assemblyVersion), 'utf8');

    const cscArgs = [
      '/nologo',
      '/utf8output',
      '/target:winexe',
      '/optimize+',
      `/win32icon:${iconPath}`,
      `/win32manifest:${manifestPath}`,
      `/out:${tempOutExe}`,
      '/r:System.dll',
      '/r:System.Windows.Forms.dll',
      csPath
    ];

    execFileSync(cscPath, cscArgs, {
      cwd: tmpDir,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 30000,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    if (!fs.existsSync(tempOutExe)) {
      throw new Error('csc.exe finished without producing AGYPlus.exe');
    }

    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    try {
      fs.copyFileSync(tempOutExe, outputPath);
    } catch (copyErr) {
      if (fs.existsSync(outputPath)) {
        const oldBackup = `${outputPath}.old`;
        try {
          if (fs.existsSync(oldBackup)) fs.unlinkSync(oldBackup);
        } catch {}
        fs.renameSync(outputPath, oldBackup);
        fs.copyFileSync(tempOutExe, outputPath);
      } else {
        throw copyErr;
      }
    }

    const sizeKb = (fs.statSync(outputPath).size / 1024).toFixed(1);
    console.log(
      `[build-launcher] Compiled ${path.basename(outputPath)} (${sizeKb} KB, winexe, v${assemblyVersion}) via ${cscPath}`
    );
    return { ok: true, skipped: false, outputPath, cscPath, assemblyVersion };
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
  const outputPath = outArg ? outArg.slice('--out='.length).trim() : DEFAULT_OUT_PATH;
  buildLauncher({ allowSkip, outputPath });
}

module.exports = {
  buildLauncher,
  findCscCompiler,
  toFourPartVersion,
  assembleLauncherCSharp
};
