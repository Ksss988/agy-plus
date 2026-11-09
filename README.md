# AGY+ (`agy-plus`)

Lightweight CDP companion for Google Antigravity 2.0 desktop client. Runs over loopback DevTools protocol (`127.0.0.1:9229`) without modifying `app.asar`.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Features

- **1:1 Native `AGY+` Settings Modal (`Alt+P`)**
  - Mounts a dedicated `AGY+` button next to the sidebar Settings entry (`[data-testid="settings-button"]`) and renders a standalone settings dialog matching the native Antigravity 2.0 modal (`settings-modal-backdrop`, `agy-dialog`, `bg-sidebar`, `agy-card`, and segmented toggle groups).
- **Typography, Zoom & Reading Layout**
  - Interface zoom (`75% – 150%`), independent UI/chat font size (`12px – 24px`), conversation line height (`Compact / Default / Relaxed`), code/terminal font size (`11px – 22px`), and monospace font family selector (`JetBrains Mono`, `Fira Code`, `Cascadia Code`, `Consolas`).
  - Custom conversation max-width (`680px – 1600px`), compact message spacing, code block word wrap, long code block height cap (`360px`), sleek 5px scrollbars, and rich-text paste cleanup.
- **Full Calibrated Chinese Localization (`简体中文` / `English`)**
  - 4,290+ calibrated UI dictionary entries plus dynamic pattern matching, keyboard shortcut preservation, native context menu localization, and `WeakMap`-backed instant bilingual switching without modifying `app.asar`.
- **Native Labs Unlocker**
  - One-click toggles for built-in gated Antigravity 2.0 capabilities (`jetski.developer.customFlagOverrides` & provider preferences).
- **Loopback HMR & Proxy Launcher**
  - Watches `src/injector/modules/*.js` and hot-reloads changes into the running client within 120ms.

## Quick Start

```bash
# Start background bridge (127.0.0.1:47835) and attach/launch Antigravity
npm start

# Hot-reload injector modules into the running client
npm run reload

# Check bridge and CDP status
npm run status

# Run syntax and bundle verification
npm test
```

On Windows, you can also run `start-agy-plus.bat`.

## Project Structure

```text
agy-plus/
├── bin/
│   └── agy-plus.js              # CLI entry (start / daemon / reload / status)
├── scripts/
│   └── check.js                 # Syntax and bundle verification
├── src/
│   ├── core/
│   │   ├── cdp-client.js        # Zero-dependency WebSocket CDP client
│   │   ├── config-store.js      # Local settings persistence
│   │   └── process-launcher.js  # Binary discovery & launch flag builder
│   ├── bridge/
│   │   └── bridge-server.js     # Local HTTP bridge + HMR watcher
│   └── injector/
│       ├── runtime-payload.js   # Modular payload assembler
│       └── modules/
│           ├── 01-state.js      # State hydration & typography/layout CSS
│           ├── 02-observer.js   # MutationObserver, paste fix & Alt+P shortcut
│           ├── 03-labs.js       # Native hidden flags & preference sync
│           ├── 03b-i18n-dict.js # Calibrated 4,290+ zh-CN dictionary
│           ├── 04-i18n.js       # Pattern engine & reversible WeakMap switcher
│           └── 05-panel.js      # 1:1 native-style AGY+ settings modal
└── config/
    └── settings.json            # Local user preferences (git-ignored)
```

## License

[MIT](LICENSE)
