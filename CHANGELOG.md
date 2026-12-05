# Changelog

All notable changes to `agy-plus` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.4] - 2026-12-05

### Added
- **Antigravity `v2.38.0` Baseline Compatibility & Incremental Localization**:
  - Updated `agyPlus.testedHostVersion` to `2.38.0` across `package.json`, documentation, issue templates, and runtime fallback constants, verifying all `11/11` runtime hooks and `20/20` model pricing mappings against live Antigravity `v2.38.0`.
  - Added incremental `v2.38.0` UI localization entries and dynamic templates covering new Settings, Quota / Banked Resets, App Permissions, Voice Call feedback, API Keys, Privacy, and Seasonal Touches strings.
  - Added `LEGACY_GRADUATED_FLAGS` and `cleanupGraduatedFlags()` in `03-labs.js` (with tracking in `audit-host.js`) to automatically purge the graduated `enable-context-usage-indicator` flag from `jetski.developer.customFlagOverrides` while preserving the existing `LAB_FEATURES` lifecycle contract.

### Fixed
- **Post-Update Dead-CDP / Tray-Resident Host Takeover & Daemon Event-Loop Responsiveness (`v34`)**:
  - Upgraded the bridge daemon protocol to `v34` with a 10-second dead-CDP grace period (`POST_UPDATE_DEAD_CDP_GRACE_MS`) and `includeAllHosts: true` takeover, resolving cases where Antigravity restarts after an update (or stays tray-resident) carrying `--remote-debugging-port` while the CDP port is unresponsive.
  - Converted host process inspection, updater checks, and relaunch flows in `process-launcher.js` to non-blocking asynchronous operations and replaced overlapping interval polling in `bridge-server.js` with serialized `setTimeout` scheduling, eliminating event-loop freezes during post-update watch cycles.
  - Updated `bin/agy-plus.js` (`start` and `doctor`) to distinguish dead-CDP host instances from flagless instances, applying a 1.5-second grace retry before treating CDP as dead and cleanly relaunching with `includeAllHosts: true`.

## [0.2.3] - 2026-11-30

### Added
- **Post-Update Automatic Seamless Relaunch & Takeover (`autoRelaunchAfterUpdate`)**:
  - Added `autoRelaunchAfterUpdate` (default `true`) across `config-store.js`, `01-state.js`, `bridge-server.js`, and `05-panel.js` (**System & Maintenance -> Startup & Network Proxy**), automatically re-attaching `AGY+` after Antigravity self-updates and restarts without `--remote-debugging-port`.
  - Added cross-platform installer/updater process detection (`isHostUpdaterRunning`) and pending update directory inspection (`inspectHostPendingUpdate`) in `process-launcher.js`, paired with a 180-second fast disconnect watcher, shortcut self-healing, single-shot per-binary-stamp lock, 10-minute cooldown circuit breaker, and re-entrancy guards in `bridge-server.js`.
- **Antigravity `v2.36.0` Compatibility & Incremental Localization**:
  - Added `143` new `v2.36.0` localization entries and `12` dynamic templates across `03b-i18n-dict.js` and `04-i18n.js` covering the new maximized-panel Floating Composer, expanded Auto permissions, Voice call transcript & dictation, Settings search, Swarm thread replies, MCP offline OAuth, Cloud permissions, and Git Worktree flows.
  - Updated `agyPlus.testedHostVersion` to `2.36.0` and verified all `105` host `enable-*` flags, `11/11` runtime hooks, and `27/27` model pricing entries.

### Fixed
- **Maximized-Panel Floating Composer (`2.36.0`) Compatibility**:
  - Added `isFloatingComposerCard`, `isCollapsedFloatingComposerCard`, `isEditableComposerCard`, and `getActiveComposerCard` in `02-observer.js`, skipping injection into the collapsed `42px` pill across `06-prompt-optimizer.js`, `07-quota-monitor.js`, `08-efficiency-suite.js`, and `09-telemetry-and-autopilot.js` while adapting expanded footer badges to narrow widths without overflow.
  - Tagged `AGY+` popovers and optimizer toasts with `data-popover-popup="true"` (and `role="dialog"` / `Escape` isolation on the quota popover) so interacting with them never collapses the expanded Floating Composer.
- **Standalone Conversations Stuck Pinned & Unread Pill Count Not Clearing (`2.36.0`)**:
  - Removed unsafe bare `window.Qcb` / `window.Pcb` global fallbacks (which collided with a constant `() => true` symbol in `v2.36.0`), upgraded `resolveHostHooks()` signature verification, and added a unified `ctx.isConversationUnread()` evaluator with native-equivalent JS fallback and clock-skew-safe local read floors in `01-state.js` and `08-efficiency-suite.js`.
  - Fixed `markConversationsAsRead()` dispatching a malformed raw string to `conversation/markViewedLocally` (`localLastViewedTimes["undefined"]`), added 3-arg positional fallback for `updateConversationAnnotations`, and supported `collapsedSectionHeaderIds` when collapsing the unread section.
- **In-Place Self-Update Bridge Respawn Reliability**:
  - Hardened portable self-update daemon respawn on Windows (`Invoke-CimMethod` + extended `EADDRINUSE` retry window) and surfaced clean reload timeout feedback in `05-panel.js`.

## [0.2.2] - 2026-11-26

### Fixed
- **Cross-Device LAN Gateway Black Screen & Reload Loop on Antigravity `2.34+` / `2.35.2`**:
  - Bridged the live desktop workbench session CSRF token via local CDP into `window.__APP_CONFIG__.csrfToken` for authenticated HTML responses served by `scripts/serve-userscript.js`, fixing the blank dark screen caused by `Error: Missing LS CSRF token cookie` when Antigravity redacts `csrfToken` in `GET /` HTML (preserving strict `401` isolation for unauthenticated requests and automatically invalidating the cached token on upstream `401` or workbench port changes).
  - Tagged gateway-generated `401` responses with `X-AGYPlus-Gateway-Auth: required` and updated the client polyfill to verify non-gateway `401` responses via `/__agyplus__/auth-check`, preventing upstream API `401`s from triggering an infinite `/?revoked=1` redirect loop.
  - Broadened `accept-encoding: identity` handling for non-static HTML routes and added `zlib` decompression fallback before HTML injection.

## [0.2.1] - 2026-11-26

### Added
- **Antigravity `2.35.0` – `2.35.2` Compatibility, Model Matrix & Upgrade Baseline**:
  - Added `145+` localization entries and dynamic templates covering Antigravity `2.35.x` settings, server-delivered model deprecation/recommendation tooltips (`Leaving on <Date>`, `Use <Model> for better quality with lower quota usage`, `Models within this group:`), and `2.35.2` running-turn model-selector notices (`Applies to /btw and messages sent after this turn` / `Applies to messages sent after this turn` and `Select model, current:` suffix translation).
  - Added dedicated token pricing tiers and placeholder mappings in `usage-ledger.js` for `Gemini 4` (`Neon`, `Carbon`, `Argon`, `Hydrogen`, including `MODEL_PLACEHOLDER_M525`–`M528`) and `Claude 5.5` (`Opus 5.5`, `Sonnet 5.5`), and updated the Built-in Prompt Optimizer to prefer active `Gemini 4 Hydrogen (Low)` while excluding `Leaving Soon` and `Orchestrator` entries.
  - Added Labs lifecycle management (`status: 'active' | 'graduated'`), automatic cleanup of 7 graduated dead `localStorage` flags, a bottom collapsible graduated-features list in `Labs`, and a read-only **Host Compatibility Baseline** status row in `System & Maintenance` and copied diagnostics.
  - Declared `agyPlus` compatibility metadata (`minHostVersion: 2.30.0`, `testedHostVersion: 2.35.2`) in `package.json` as a single source of truth synced across docs, templates, and fallback constants.
- **Client Update Self-Heal & Non-TUN Network Proxy Controls**:
  - Added cross-platform system proxy & PAC detection (Windows Registry and macOS `scutil`), concurrent local proxy TCP reachability probing, loopback-safe `NO_PROXY` merging with `ALL_PROXY` pass-through, and full-host relaunch with orphan cleanup (`relaunchHostWithCdp`).
  - Added automatic post-update Windows shortcut self-healing (`autoHealShortcuts`), interactive relaunch + shortcut protection prompts in `AGYPlus.exe` and `start-agy-plus.command`, an optional shortcut-protection task in the Windows Setup installer (`agy-plus.iss`), and a **Startup & Network Proxy** control section in `System & Maintenance` linked directly from network/timeout error banners.
- **Native Model Retry Circuit Breaker (`Autopilot`)**:
  - Added opt-in **Native Retry Guard** (`nativeRetryGuardEnabled`, `nativeRetryMaxAttempts`, `nativeRetryMaxWaitSec`, `nativeRetryGuardAction: 'stop' | 'cooldown-retry'`) that monitors host `executionStatus` (`modelRequest`) and loading banners to interrupt runaway exponential retry waits, paired with localized countdown banners and an inline recovery bar.

### Fixed
- **Cold-Start / Reload Host Hook Resilience & Swarm Sidecar `iframe` Injection**:
  - Added bounded lazy retry (`ensureLateHostHooksReady`) so native context-menu localization (`RYa`), sidebar project pagination (`FQb`/`eEc`), and project-pin menu hooks (`IDc`/`Qx`/`p4`) automatically attach after cold starts or client updates once `/main.js` finishes loading.
  - Hardened Swarm sidecar `iframe` probing, observer readiness checks, and `Runtime.evaluate` exception handling in `bridge-server.js` and `runtime-payload.js` so OOPIF reloads remain reliably localized.
- **Native `Ctrl/Cmd+Enter` Send Shortcut Coexistence (`2.34+`)**:
  - Made `02-observer.js` automatically yield when the host's native `sendMessageShortcut` preference is set to `modEnter`, eliminating double-interception send deadlocks while preserving independent toggles on both sides.

## [0.2.0] - 2026-11-23

### Added
- **Antigravity `2.33.0` / `2.34.0` Compatibility & Shortcut Patcher**:
  - Added `detectRunningHostWithoutCdp` and `relaunchHostWithCdp` (`agy-plus start --relaunch`) to detect Antigravity instances running without `--remote-debugging-port` and cleanly relaunch them without getting swallowed by Electron's single-instance lock, along with distinct `agy-plus doctor` diagnostics.
  - Added zero-dependency Windows `.lnk` shortcut patcher (`src/core/shortcut-patcher.js` / `agy-plus patch-shortcut [--revert|--dry-run|--port=<port>|--list]`) to safely add or restore `--remote-debugging-port` on Desktop, Start Menu, and Taskbar shortcuts.
- **Standalone Swarm Panel (`sidecar://swarm/`) Localization & New Model Translations**:
  - Added `isSwarmSidecarUrl` target discovery (`sidecar://swarm/`, `plugin://swarm/`, `/swarm_board`) and a lightweight isolated i18n payload builder (`buildSidecarI18nPayload`) that localizes Swarm sidecar views (Overview, Board, Members, Graph/Hive, Playback/GIF export, Raw, Narrator) without interfering with the main workbench.
  - Added 117+ Swarm UI entries, sidecar-scoped dynamic regex templates, and complete localization for new model tooltips, `Thinking effort` (`Minimal` / `Extra High` / `XHigh`), and `Orchestrator Settings`.
- **7-Tab `AGY+` Control Center Redesign & Full-Site UI Upgrade**:
  - Consolidated the `AGY+` Control Center (`768px`) into 7 clean tabs (`General & Appearance`, `Accounts & Quota`, `Chat & Efficiency`, `Autopilot`, `Web & Mobile`, `Labs`, `System & Maintenance`) with custom lightweight tooltips, consistent linear SVG iconography (zero UI emojis), `colorMode`-synced branding, and scroll-preserving in-place updates.
  - Upgraded all non-panel UI overlays, popovers, and the standalone cross-device Install Guide page (`install-guide-page.js`) with theme-adaptive light/dark semantic CSS variables, dual-button native sidebar entry row, shared `composer-right-slot` decoupling, inline Quick Prompt Snippet CRUD + undo bar, and unified layered `Escape` dismissal.

### Fixed
- **Quota RPC Compatibility (`2.34.0`) & `#3501 / SUBSCRIPTION_REQUIRED` Misclassification**:
  - Decoupled `07-quota-monitor.js` Connect-RPC requests from mandatory `csrfToken` presence and promoted React fiber `agentService` as the primary quota channel.
  - Fixed `account-vault.js` classifying `#3501 / SUBSCRIPTION_REQUIRED` (and generic `google.rpc.Help` documentation links) as `tos_disabled`, added automatic self-healing for legacy misclassified records, preserved `VALIDATION_REQUIRED` handling, and allowed explicit single-account manual quota refreshes to re-probe remote status.
- **Editor Isolation, Sidecar Polling Resilience & Layout Fixes**:
  - Removed `!important` font/wrap overrides from `.monaco-editor` and `.xterm*` so typography settings apply strictly to conversation Markdown code blocks.
  - Fixed sidecar i18n initialization order (`__AGYPLUS_SIDECAR_I18N__` set before first `applyLanguage`), added a 15-second guard timeout for `syncInFlight` polling in `bridge-server.js`, and enforced single-row horizontal flexbox layout on the sidebar `AGY+` + Account entry row.

## [0.1.1] - 2026-11-15

### Added
- **Antigravity `2.32.1` Compatibility & UI Alignment**:
  - Added localization entries for `Swarm`, `Orchestrator (Carbon)`, `Orchestrator (Argon)`, and `Auto`, along with safe active-cascade and mark-read resolvers independent of volatile minified globals.
  - Updated the Built-in Prompt Optimizer to filter out disabled or placeholder model entries.
  - Preserved side-by-side coexistence and added concise `info` tooltips explaining scope boundaries between native and `AGY+` toggles (`Conversation Width`, `Queued Messages`, `Context and Quota Indicator`, and `Terminal Command Auto Execution`).
- **Zero-Proxy Persistent CDP Bridge RPC (`v32`) & OAuth Onboarding**:
  - Introduced persistent CDP RPC (`__agyplusBridgeRpc`) with automatic loopback `X-AGYPlus-Token` stamping and offline vault retry UI so desktop bridge calls bypass local HTTP proxies cleanly.
  - Added PKCE `S256` OAuth 2.0 loopback login support, manual callback/code fallback, and automatic `v1internal:onboardUser` provisioning for newly signed-in accounts.
- **Fast Multi-Account Hot-Switching & Quota Polling**:
  - Added a cached native Windows credential helper (`agyplus-wincred.exe`), an HTTP `CONNECT` Keep-Alive proxy tunnel pool, and 1-RTT concurrent Cloud Code quota polling.

### Fixed
- **Black-Screen & Rendering Stability Under All Experimental Flags**:
  - Stopped overwriting live minified Redux selector globals during quota monitoring to prevent React root crashes.
  - Replaced text-scanning watchdog checks with structural DOM state probing (`evaluateWatchdogPageState`), exponential backoff, and a `__AGYPLUS_BOOT_OK__` readiness gate, while adding RFC 6455 fragmented WebSocket frame reassembly and `Ping`/`Pong` keepalive in `cdp-client`.
  - Wrapped `wcvBrowser` with a `Proxy` preserving `isThreeLayerStack`, added periodic orphaned browser-hole reconciliation, scoped `data-browser-occluder` strictly to overlays/modals, and enabled automatic recovery for crashed guest `webview` processes.
- **Proxy Bypass, Account Switching & Quota Rollover Accuracy**:
  - Fixed Chromium `--proxy-bypass-list` by removing `<-loopback>` and honoring Windows Registry `ProxyEnable` so loopback `127.0.0.1` traffic is never forwarded to local proxies.
  - Streamlined hot account switching with the `authLogout` fast path, credential snapshot rollback on failure, and atomic backend `requireCleanCli` conflict checks.
  - Improved 5-hour and weekly quota rollover accuracy, cleared false countdowns on unused `100%` buckets, and resolved active-account state mismatches after sign-out.

## [0.1.0] - 2026-11-13

### Added
- **Zero-Invasion Loopback CDP Companion & Native Launcher**:
  - Automatic `DevToolsActivePort` discovery for instant zero-flag attachment to running Google Antigravity 2.0 windows without modifying `app.asar`.
  - Standard Inno Setup 6 Windows Setup installer (`AGYPlus-Setup-v0.1.0.exe`) with bundled official `Node.js` 22 LTS runtime (zero Node pre-install needed for end users), PE x64 + version metadata (`VersionInfoVersion`), bilingual `zh-CN`/`en-US` wizard, Desktop/Start Menu shortcuts, optional silent login auto-start (preserving `autostart` state on upgrades and cleaning `AGYPlus.exe.old*`), standard `HKCU` Installed Apps uninstall, and `config/` preservation on upgrades.
  - Native zero-console Windows GUI launcher (`AGYPlus.exe`, bundled in the Setup installer and portable ZIP) with automatic `Node.js >= 18` discovery (`PATH`, `nvm`, `fnm`, `Volta`, `Scoop`), automatic Antigravity discovery across Windows Registry Uninstall/App Paths and non-C drives (`D:\`, `E:\`, `F:\`), interactive `Antigravity.exe` file picker (`--exe=<path>`) when not found, `--doctor` / `--status` native dialogs, and foreground window activation when double-clicked.
  - Cross-platform CLI (`start`, `stop`, `reload`, `off`, `on`, `autostart`, `update`, `recover`, `status`, `doctor`, `--version`, `--help`) with early `Node.js >= 18` version guard (`Node 22 LTS` recommended) and macOS `start-agy-plus.command` launcher (`Homebrew`, `nvm`, `fnm`, `Volta` discovery).
  - Silent OS login auto-start (`autostart.js`) across Windows (`HKCU\...\Run` preferring `AGYPlus.exe spawn-daemon --no-dialog` to survive Node upgrades, with `conhost.exe --headless` fallback), macOS (`LaunchAgents`), and Linux (`~/.config/autostart`).
  - Orphan headless client cleanup (`agy-plus recover` / `/api/host/recover`), isolated subprocess proxy pass-through, blank-window (`ERR_TIMED_OUT`) CDP recovery watchdog, atomic `settings.json` writes with Windows lock retries, automatic `settings.corrupt-*.json` backup (retaining newest 3) on malformed config, and global daemon crash guards with redacted rolling `bridge.log` (`256 KB` rotation to `bridge.log.1`).
- **Dual-Channel Self-Updater**:
  - Automatic update checks across npm (`registry.npmjs.org` / `registry.npmmirror.com`) and GitHub Releases (`SHA256SUMS.txt` verification), supporting in-place portable ZIP hot-updates with obsolete `.js` module pruning (`config/` preserved), npm-global CLI updates with daemon respawn, and opt-in background auto-install for portable installs.
- **Lossless Bilingual Engine (`4,400+` Entries)**:
  - Instant `< 16ms` reversible switching between `简体中文` and `English` backed by `WeakMap` text snapshots, first-run locale auto-detection, native Electron context menu localization, and one-key **Native Comparison Mode** (`Alt+N` / `⌥N`).
- **8-Module Native `AGY+` Control Center (`Alt+P` / `⌥P`)**:
  - **Appearance**: Independent UI (`12–20px`) & code (`11–19px`) font controls (emitting zero `!important` overrides at default `14px`/`13px`), custom chat width, Aurora accents, syntax themes, sticky code headers, code block save/fold/line-count action bar, and streamer privacy blur.
  - **Composer**: Pill-preserving dual-channel `✨` Prompt Optimizer (`Alt+O`) supporting Built-in or Custom API (`OpenAI`, `Responses`, `Anthropic`, `Gemini`) with in-place Restore, `⚡` Quick Prompt Snippets (`Alt+S`), prompt history popover (`Alt+H` / `⌥H`), `Enter` vs `Ctrl/⌘+Enter` send mode, and plain-text paste sanitizer.
  - **Conversations**: Top-left **Running / Background / Unread** live sidebar bar, `waitingSteps` golden-dot unread promotion, top-bar `>_` workspace CLI launcher, per-project visible limit, **Pin in Project**, Turn Outline jumper, and Markdown export.
  - **Status Monitor & Ledger**: Real-time `Gemini` & `Claude / GPT` 5-hour + weekly quota pill, `256k` context ring with `/compact`, per-turn `[ Duration | Output | tok/s ]` badge, 52-week `usage-ledger` activity heatmap & API-equivalent ROI multiplier, multimodal attachment token & blind-spot inspector, and local `cache-manager`.
  - **Autopilot**: Multi-prompt **Draft Queue** (`Alt+Q`), safe tool auto-approval with destructive-command guardrails, 8-class conversation error classifier (`canceled`, `timeout`, `context_overflow`, `tos_restricted`, `auth_error`, `quota_exhausted`, `rate_limited`, `network_error`) with adaptive retry & recovery banners, keep-awake toggle, and opt-in completion chimes.
  - **Account Manager**: Local `AES-256-GCM` encrypted multi-account vault, dual-stack loopback OAuth 2.0 sign-in, token/JSON import & export, smart account recommendation, and instant hot-switching (`Desktop + CLI` / `Desktop Only` / `CLI Only`).
  - **Web & Mobile**: Zero-dependency builders for Chrome/Edge MV3 extension (`agy-plus-extension-v0.1.0.zip`) and Tampermonkey userscript (`agy-plus.user.js`), published alongside `AGYPlus-Setup-v0.1.0.exe`, `agy-plus-v0.1.0-portable.zip`, and `SHA256SUMS.txt` on GitHub Releases, plus an opt-in LAN Web Gateway with SVG QR code.
  - **System, Backup & Labs**: Conservative opt-in defaults (`DEFAULT_LABS` all `false`, `taskCompleteNotify: false`, `autoCheckUpdate: true`, `autoInstallUpdate: false`), clean flag override removal when disabled, one-click **Recommended** Labs preset, and **Backup & Diagnostics (`配置备份与诊断`)** tools in System & Updates (Export Config, Restore Config, two-step inline Reset Defaults, and Copy Diagnostics).

### Security
- Enforced strict loopback `Origin` validation, per-daemon constant-time `X-AGYPlus-Token` auth on `127.0.0.1:47835`, and strict host allowlists (`registry.npmjs.org`, `registry.npmmirror.com` for metadata; `github.com` / `*.githubusercontent.com` for release downloads).
- Set LAN Web Gateway to **disabled by default** (`lanGatewayEnabled: false`) with mandatory `HttpOnly` cookie session auth and vault/control endpoint isolation.
- Added `http:` / `https:` URL validation without shell interpolation, secret masking in diagnostics, updater-protected cache cleanup, and automated packaging hygiene checks in `npm test`.
