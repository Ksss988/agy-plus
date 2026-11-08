# AGY+ (`agy-plus`)

Lightweight CDP companion for Google Antigravity 2.0 desktop client. Runs over loopback DevTools protocol (`127.0.0.1:9229`) without modifying `app.asar`.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Features

- **Standalone `AGY+` Control Center (`Alt+P`)**
  - Mounts a dedicated `AGY+` button next to the sidebar Settings entry (`[data-testid="settings-button"]`) and keeps the official Settings screens untouched.
- **Dual Typography Scaling**
  - Independent scaling for UI / Conversation prose (`12px – 24px`) and Code / Terminal blocks (`11px – 22px`).
- **Live Bilingual Switch (`简体中文` / `English`)**
  - `WeakMap`-backed DOM translation that switches between Chinese and English in real time without unpacking `app.asar`, skipping `pre`, `code`, `.xterm`, and active editor containers.
- **Native Labs Unlocker**
  - One-click toggles for built-in gated Antigravity 2.0 capabilities (`jetski.developer.customFlagOverrides` & provider preferences):
    - Native Context Window & Model Quota Ring (`[data-testid="context-usage-indicator"]`) next to the send button
    - Historical Step Forking & Git Worktree Branching
    - Selection Quoting
    - Conversation Chapter Navigator
    - Split View & Bottom Terminal Panel
    - Keybinding Customization & Developer Flags
- **Loopback HMR & Proxy Launcher**
  - Watches `src/injector/modules/*.js` and hot-reloads changes into the running client within 120ms. Supports passing `--proxy-server` on launch.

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
│           ├── 01-state.js      # State hydration & UI/code font scaling
│           ├── 02-observer.js   # MutationObserver & Alt+P shortcut
│           ├── 03-labs.js       # Native hidden flags & preference sync
│           ├── 04-i18n.js       # Reversible WeakMap zh/en switcher
│           └── 05-panel.js      # Standalone sidebar button & AGY+ modal
└── config/
    └── settings.json            # Local user preferences (git-ignored)
```

## License

[MIT](LICENSE)
