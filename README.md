# AGY+ (`agy-plus`) 🚀

> **All-in-One Non-Invasive Desktop Enhancer & Companion for Google Antigravity IDE / Desktop / `agy` CLI.**  
> **Google Antigravity（反重力）桌面端零侵入增强助手：本机 CDP 热注入、原生设置扩展、免 TUN 代理启动、无人值守自动审批、会话轨迹接龙与 Skills 管理。**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey.svg)](#)

---

## ✨ Features / 核心特性

- **⚡ Zero-Invasion CDP Hot Injection（零侵入 CDP 动态热注入）**
  - Attaches to running Antigravity 2.0 instances via loopback Chrome DevTools Protocol (`127.0.0.1:9229`) without modifying `app.asar` or `workbench.html`. Survives official auto-updates and preserves macOS code signatures.
  - 支持毫秒级无重启热重载（HMR）：修改注入层代码保存后 120ms 内自动在运行中的客户端内热替换生效。
- **🎨 Native UI & Typography Scaling（像素级原生外观与字号微调）**
  - Seamlessly mounts a native `.agy-card` `Font Size` control row (`12px – 24px` presets & `±1px` stepper) directly inside `Settings -> Appearance`.
- **🌐 No-TUN Proxy Launcher（免 TUN 代理直连启动）**
  - Passes `--proxy-server` and `--remote-debugging-port` flags cleanly upon client launch.
- **🛣️ Roadmap（演进规划）**
  - [ ] **Prompt Draft Queue（提示词暂存队列）**：AI 执行长任务时在输入框旁暂存下一轮图文指令，回合结束后自动按序发送。
  - [ ] **Smart Auto-Accept & Auto-Retry（免打扰分级审批 + 异常中断自愈）**：白名单命令自动放行、高危命令拦截告警、网络波动自动重试。
  - [ ] **Brain Session Reader & Turn Rewind（`transcript.jsonl` 会话阅读器与跨号接龙）**：可视化查看每一步思考与工具耗时，支持任意轮次分支回退与跨账号无缝续接。
  - [ ] **Skills / Rules / MCP Visual Hub（可视化配置工作台）**：一键管理全局与工作区 `SKILL.md`、Rules 及 MCP 服务。

---

## 🚀 Quick Start / 快速上手

```bash
# Start background bridge and launch/attach Antigravity 2.0
npm start

# Force hot-reload UI payload into running client (<100ms, no restart)
npm run reload

# Check bridge & CDP connection status
npm run status
```

On Windows, you can also double-click `start-agy-plus.bat`.

---

## 🏗️ Project Architecture / 目录结构

```text
agy-plus/
├── bin/
│   └── agy-plus.js              # Unified CLI entry (start / daemon / reload / status)
├── src/
│   ├── core/
│   │   ├── cdp-client.js        # Zero-dependency RFC6455 WebSocket CDP client & page discovery
│   │   ├── config-store.js      # Local settings persistence & schema migration
│   │   └── process-launcher.js  # Cross-platform binary locator & proxy/CDP flag builder
│   ├── bridge/
│   │   └── bridge-server.js     # Loopback HTTP RPC bridge + HMR file watcher
│   └── injector/
│       └── runtime-payload.js   # Renderer DOM enhancer injected into Antigravity 2.0
└── config/
    └── settings.json            # User runtime preferences (git-ignored)
```

---

## 📄 License

Released under the [MIT License](LICENSE).  
*Disclaimer: This project is an independent community tool and is not affiliated with or endorsed by Google LLC.*
