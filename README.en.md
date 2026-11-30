<div align="center">
  <img src="./assets/agy-plus-logo.svg" width="80" height="80" alt="AGY+ Logo" />
  <h1>AGY+</h1>
  <p><strong>Zero-Invasion Productivity Companion for Google Antigravity Desktop, CLI &amp; Web</strong></p>
  <p><em>Leaves official app files untouched · Preserves OS signatures · Survives auto-updates seamlessly</em></p>

  <p>
    <a href="https://github.com/Ksss988/agy-plus/releases/latest"><img src="https://img.shields.io/badge/version-0.2.3-38bdf8?style=flat-square" alt="Version 0.2.3" /></a>
    <img src="https://img.shields.io/badge/Antigravity-v2.36.0-6366f1?style=flat-square" alt="Antigravity v2.36.0 (min v2.30.0)" />
    <img src="https://img.shields.io/badge/zero_dependencies-Node_%E2%89%A5_18-34d399?style=flat-square" alt="Node >= 18" />
    <img src="https://img.shields.io/badge/platform-Windows_%7C_macOS_%7C_Linux-64748b?style=flat-square" alt="Platform" />
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-818cf8?style=flat-square" alt="License" /></a>
  </p>

  <p>
    <a href="#key-highlights">Highlights</a> ·
    <a href="#quick-start">Quick Start</a> ·
    <a href="./docs/GUIDE.en.md">User Guide</a> ·
    <a href="./SECURITY.md">Security</a> ·
    <a href="#️-disclaimer">Disclaimer</a> ·
    <a href="./README.md">简体中文</a>
  </p>
</div>

<p align="center">
  <img src="./assets/readme-showcase.svg" width="100%" alt="AGY+ Workbench Preview" />
  <br />
  <sub>Non-invasive workbench enhancement · Instant one-key toggle back to stock UI anytime</sub>
</p>

---

## Why AGY+?

Conventional client mods unpack and overwrite internal application bundles—breaking macOS / Windows code signatures and getting wiped out every time the official client updates.

**AGY+** runs alongside the client as a lightweight local companion:
- **100% Intact Installation**: Never modifies application files and automatically reconnects after client updates.
- **Instant Live Attach**: Works immediately with already-running windows without manual launch flags, and restores stock UI in one click.
- **Pure & Local-First**: Built with zero third-party npm dependencies; all preferences and credentials stay encrypted locally on your machine.

---

## Key Highlights

<table>
  <tr>
    <td width="50%" valign="top">
      <h4>🌏 Instant Bilingual UI Switch</h4>
      <p>4,400+ carefully localized UI strings covering the main workspace, hover cards, and native right-click menus—switch effortlessly between English and Simplified Chinese while keeping every icon and shortcut badge intact.</p>
    </td>
    <td width="50%" valign="top">
      <h4>🎨 Custom Typography &amp; Code Actions</h4>
      <p>Adjust chat and code font sizes independently (without altering stock CSS at default sizes), customize reading width, pick syntax themes, keep headers sticky, save or fold code blocks, and blur sensitive info while screen-sharing.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h4>📊 Live Quota, Ledger &amp; ROI</h4>
      <p>Track 5-hour and weekly quota balances for <code>Gemini</code> and <code>Claude / GPT</code> beside the composer; view a 52-week usage heatmap, API-equivalent ROI, multimodal attachment token inspector, and cache manager.</p>
    </td>
    <td width="50%" valign="top">
      <h4>🔑 Seamless Multi-Account Switching</h4>
      <p>Add and hot-switch multiple accounts across Desktop and CLI without closing windows or re-signing onboarding prompts. Includes cross-account balance overview, smart expiring-quota recommendations, and shared built-in browser login state.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h4>✨ Prompt Polisher, History &amp; Snippets</h4>
      <p>Refine rough drafts directly inside the composer with one click (works out of the box or with custom OpenAI, Responses, Anthropic, or Gemini API endpoints), restore anytime without breaking <code>@file</code> or <code>/command</code> pills, and reuse prompt history or saved snippets.</p>
    </td>
    <td width="50%" valign="top">
      <h4>🗂️ Smart Session Navigation &amp; CLI</h4>
      <p>Jump straight to <em>Running</em>, <em>Background</em>, or <em>Unread</em> chats with golden-dot promotion for pending steps, launch an <code>&gt;_</code> workspace CLI terminal from the top bar, jump across turn outlines, or export chats to Markdown.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h4>🛡️ Prompt Queue &amp; Self-Healing</h4>
      <p>Queue follow-up instructions while an agent is busy; enable safe tool auto-approval backed by destructive-command guardrails, 8-class error diagnostics with adaptive retry, and opt-in completion chimes.</p>
    </td>
    <td width="50%" valign="top">
      <h4>📱 Mobile Handoff &amp; Silent Companion</h4>
      <p>Optionally start silently on OS login and clean up orphan headless processes; connect from Chrome/Edge extensions, userscripts, or an opt-in local Wi-Fi QR gateway to monitor and continue tasks from your phone.</p>
    </td>
  </tr>
</table>

---

## Quick Start

> **Requirements**: Google Antigravity client (min `v2.30.0`, verified through `v2.36.0`) and [Node.js](https://nodejs.org/) (`>= 18.0.0`, **Node 22 LTS** recommended; not required for the Windows Setup installer).

### Option 1: One-Line Launch via npm (Recommended for Developers)

```bash
# Launch immediately without global installation
npx agy-plus@latest start

# Or install globally, enable silent login auto-start, and update anytime
npm install -g agy-plus
agy-plus start
agy-plus autostart on
agy-plus update
```

### Option 2: Windows Setup Installer or Portable Archive

Download the latest release from [**GitHub Releases**](https://github.com/Ksss988/agy-plus/releases/latest) (each release publishes 4 public assets plus `SHA256SUMS.txt`):
- **Windows Setup Installer (Recommended, Zero Prerequisites)**: Download and double-click **`AGYPlus-Setup-v0.2.3.exe`** (Inno Setup 6)—bundles the official `Node.js` 22 LTS runtime (no pre-installed Node.js required), installs per-user without admin prompts, adds Desktop / Start Menu shortcuts, supports silent login auto-start, preserves `config/` on upgrades, and registers standard Windows Apps &amp; Features uninstall.
  - **Windows SmartScreen Note**: Because this is an unsigned personal open-source build, Windows SmartScreen may warn on first run—click **More info -> Run anyway** (you can verify integrity against `SHA256SUMS.txt`).
- **Portable Archive**: Download **`agy-plus-v0.2.3-portable.zip`** (requires `Node.js >= 18`, Node 22 LTS recommended) and extract to a persistent folder. On Windows, double-click the bundled **`AGYPlus.exe`** launcher (automatically scans Windows Registry and non-C drives `D:\`, `E:\`, `F:\` for Antigravity, or prompts with an interactive `Antigravity.exe` picker if not found); on macOS, run `xattr -cr ./agy-plus` if Gatekeeper blocks first run and double-click **`start-agy-plus.command`**.
- **Web Companion Assets**: Releases also include **`agy-plus-extension-v0.2.3.zip`** (Chrome/Edge extension) and **`agy-plus.user.js`** (userscript), alongside **`SHA256SUMS.txt`**. (`AGYPlus.exe` is bundled inside the installer and portable archive rather than distributed standalone.)
- **In-Place Updates &amp; Backup Diagnostics**: Open **`AGY+ -> System & Maintenance -> Version & Software Update`** (or run `agy-plus update`) for dual-channel npm &amp; GitHub Releases (`SHA256SUMS.txt` verified) updates while preserving `config/`. The same tab includes **Backup &amp; Diagnostics** tools (export/restore config, reset defaults, copy redacted diagnostics), backed by corrupt settings auto-backup (`settings.corrupt-*.json`) and redacted rolling `bridge.log`.

### Web & Mobile Access

Open `AGY+ -> Web & Mobile` inside the desktop client to scan a local Wi-Fi QR code on your phone, or grab the browser extension / userscript for `antigravity.google.com`.

---

## Documentation

- 📖 **[User Guide & Reference](./docs/GUIDE.en.md)**: Keyboard shortcuts, CLI commands, and Web/Mobile setup details
- 🔒 **[Security Policy](./SECURITY.md)**: Local isolation model, encrypted storage, and vulnerability reporting
- 📝 **[Changelog](./CHANGELOG.md)** & **[Contributing Guide](./CONTRIBUTING.md)**

---

## ⚠️ Disclaimer

1. **Unofficial Community Project**: `AGY+` (`agy-plus`) is an independent, community-driven open-source companion tool and is **not affiliated with, endorsed by, sponsored by, or associated with Google LLC**. `Google` and `Antigravity` are trademarks of their respective owners.
2. **Local Privacy & Transparent Outbound Connections**: Encrypted credentials (`AES-256-GCM`) and chat histories stay strictly on your machine with zero third-party telemetry; external HTTPS requests occur only on-demand to official endpoints (npm/GitHub Releases for updates, Google OAuth/Quota APIs, or your configured custom optimizer endpoint—see [SECURITY.md](./SECURITY.md)). Please ensure your usage complies with applicable platform terms of service; you use this software at your own discretion and risk.

## License

Released under the [MIT License](./LICENSE).
