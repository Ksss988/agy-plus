# AGY+ User Guide & Reference

[Back to README](../README.en.md) · [简体中文指南](./GUIDE.md)

> **Compatibility Baseline**: This guide targets `AGY+ v0.2.4` and supports Google Antigravity `v2.30.0+` (verified through `v2.38.0`).

---

## 1. Keyboard Shortcuts

Every feature is accessible from the **`AGY+`** button at the bottom of the left sidebar, with optional shortcuts for power users:

| Action | Windows / Linux | macOS |
| :--- | :--- | :--- |
| Open / Close `AGY+` Control Center | `Alt + P` | `⌥ + P` |
| Toggle **Native Stock UI Comparison** | `Alt + N` | `⌥ + N` |
| Refine current composer prompt draft | `Alt + O` | `⌥ + O` |
| Open Quick Prompt Snippets menu | `Alt + S` | `⌥ + S` |
| Open recent composer Prompt History | `Alt + H` | `⌥ + H` |
| Add prompt to Draft Queue while agent is busy | `Alt + Q` | `⌥ + Q` |
| Zoom In / Out / Reset UI font size | `Ctrl + =` / `-` / `0` | `⌘ + =` / `-` / `0` |

---

## 2. Native Launchers & CLI Commands (`agy-plus`)

### A. Windows Installer, Portable Launchers & System Diagnostics
- **GitHub Releases Public Assets**: Each release publishes 4 public assets plus `SHA256SUMS.txt`—`AGYPlus-Setup-v0.2.4.exe`, `agy-plus-v0.2.4-portable.zip`, `agy-plus-extension-v0.2.4.zip`, and `agy-plus.user.js`. (`AGYPlus.exe` is bundled inside the installer and portable archive rather than distributed standalone.)
- **Windows Setup Installer (`AGYPlus-Setup-v0.2.4.exe`)**: Standard Inno Setup 6 installer with a bundled official `Node.js` 22 LTS runtime (no Node.js pre-install needed). Double-click to install per-user without UAC elevation (default `%LOCALAPPDATA%\Programs\AGYPlus`), create Desktop / Start Menu shortcuts, configure optional silent auto-start, preserve `config/` on upgrades, and register standard uninstall under Windows Installed Apps. Because this is an unsigned personal open-source build, click **More info -> Run anyway** if Windows SmartScreen prompts on first launch (checksums are provided in `SHA256SUMS.txt`).
- **Windows Zero-Console Launcher (`AGYPlus.exe`)**: Double-click to silently start the companion service and bring an already-running Antigravity window to the foreground (requires `Node.js >= 18`, **Node 22 LTS** recommended; Windows auto-start also uses `AGYPlus.exe` so Node version manager upgrades never break startup). Automatically discovers Antigravity via Windows Registry entries and shallow scans of `D:\` / `E:\` / `F:\` drives; if not found, prompts with an interactive `Antigravity.exe` file picker and saves the path (`--exe=<path>` in CLI). Pass `AGYPlus.exe --doctor` or `AGYPlus.exe --status` for native diagnostic dialogs.
- **macOS Launcher (`start-agy-plus.command`)**: Automatically locates `Node.js >= 18` across Homebrew (`/opt/homebrew/bin`), nvm, fnm (`Library/Application Support/fnm`, `.local/share/fnm`), and Volta before launching. If macOS Gatekeeper blocks a downloaded portable archive on first run, run `xattr -cr ./agy-plus` on the extracted folder first.
- **Dual-Channel Software Updates**: Open `AGY+ -> System & Maintenance -> Version & Software Update` (or run `agy-plus update [--check]`) to check **npm** and **GitHub Releases** (`SHA256SUMS.txt` verified), apply in-place updates, prune obsolete modules, and keep your local `config/` and account vault intact.
- **Backup & Diagnostics (`AGY+ -> System & Maintenance -> Backup & Diagnostics`)**:
  - **Export Config** (`agy-plus-backup-YYYYMMDD.json` with non-secret settings and custom snippets), **Restore Config**, two-step inline **Reset Defaults**, and **Copy Diagnostics** (redacted Markdown report ready for bug reports).
  - **Corrupt Settings Auto-Backup**: If `settings.json` becomes malformed, AGY+ backs it up automatically to `settings.corrupt-*.json` (retaining the 3 newest backups) before safely resetting to defaults.
  - **Redacted Rolling `bridge.log`**: The background daemon records redacted diagnostics to `bridge.log` in the config directory (rotates to `bridge.log.1` above `256 KB`, scrubbing user home paths, OAuth secrets, and tokens); `agy-plus doctor` also surfaces recent log context.
- **Recommended Labs Preset**: Native experimental flags default to off to keep host behavior untouched. Click **Recommended** in `AGY+ -> Labs` to enable the curated safe productivity subset in one click.

### B. CLI Reference

When installed globally (`npm install -g agy-plus`) or invoked inside the portable folder (`Node.js >= 18`, **Node 22 LTS** recommended), you can manage the companion service from any terminal:

```bash
agy-plus start                         # Start companion service and attach/launch Antigravity (default)
agy-plus start --relaunch              # Relaunch an Antigravity instance running without CDP debugging enabled
agy-plus start --exe="D:\...\Antigravity.exe" # Save and launch an explicit Antigravity executable path
agy-plus patch-shortcut [--dry-run|--revert] # Safely add or revert --remote-debugging-port on Windows .lnk shortcuts
agy-plus stop                          # Stop the background companion service
agy-plus reload                        # Live-reload AGY+ modules across all open windows
agy-plus off                           # Pause AGY+ enhancements (stock UI mode)
agy-plus on                            # Resume AGY+ enhancements
agy-plus autostart [on|off]            # Enable, disable, or check silent login auto-start
agy-plus update [--check] [--repo=o/r] # Check npm / GitHub Releases and update portable or global install
agy-plus recover                       # Safely clean up headless orphan client processes when no window is open
agy-plus status                        # View service health and masked settings summary
agy-plus doctor                        # Generate redacted diagnostics and recent bridge.log context
agy-plus start --lan                   # Start with the authenticated LAN Web Gateway enabled
agy-plus --version / --help            # Display version or CLI help
```

---

## 3. Web & Mobile Companion Setup

Open `AGY+ -> Web & Mobile` on the desktop client to connect external browsers or mobile devices:

### A. Same Wi-Fi Phone / Tablet Direct Access
- Disabled by default for zero network exposure.
- Toggle **Enable Direct LAN Gateway** in `Web & Mobile` and scan the built-in QR code on your phone or tablet to monitor and continue desktop sessions without installing any mobile plugin.
- Click **Rotate Access Key** anytime to immediately sign out previously paired devices.

### B. Browser Enhancement for `antigravity.google.com`
- **Chrome / Edge Extension**: Download `agy-plus-extension-v0.2.4.zip` from [GitHub Releases](https://github.com/Ksss988/agy-plus/releases/latest) (or straight from `AGY+ -> Web & Mobile`), extract it, enable **Developer mode** at `chrome://extensions`, and click **Load unpacked**.
- **Userscript (Desktop & Mobile Browsers)**: Compatible with Tampermonkey, Violentmonkey, and Safari `Stay` / `Userscripts`. Click **Open Install Guide** in `Web & Mobile` or install `agy-plus.user.js` from Releases.
