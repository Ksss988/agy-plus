<div align="center">
  <img src="./assets/agy-plus-logo.svg" width="80" height="80" alt="AGY+ Logo" />
  <h1>AGY+</h1>
  <p><strong>面向 Google Antigravity 桌面端、CLI 与网页端的零侵入效率增强伴侣</strong></p>
  <p><em>不改官方安装文件 · 不破坏系统签名 · 客户端自动更新后无缝跟随</em></p>

  <p>
    <a href="https://github.com/Ksss988/agy-plus/releases/latest"><img src="https://img.shields.io/badge/version-0.3.0-38bdf8?style=flat-square" alt="Version 0.3.0" /></a>
    <img src="https://img.shields.io/badge/Antigravity-v2.39.0-6366f1?style=flat-square" alt="Antigravity v2.39.0 (min v2.30.0)" />
    <img src="https://img.shields.io/badge/zero_dependencies-Node_%E2%89%A5_18-34d399?style=flat-square" alt="Node >= 18" />
    <img src="https://img.shields.io/badge/platform-Windows_%7C_macOS_%7C_Linux-64748b?style=flat-square" alt="Platform" />
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-818cf8?style=flat-square" alt="License" /></a>
  </p>

  <p>
    <a href="#核心能力">核心能力</a> ·
    <a href="#快速开始">快速开始</a> ·
    <a href="./docs/GUIDE.md">使用指南</a> ·
    <a href="./SECURITY.md">安全说明</a> ·
    <a href="#️-免责声明">免责声明</a> ·
    <a href="./README.en.md">English</a>
  </p>
</div>

<p align="center">
  <img src="./assets/readme-showcase.svg" width="100%" alt="AGY+ 工作台增强预览" />
  <br />
  <sub>零文件修改挂载于原生工作台 · 随时一键切回英文原版界面对比</sub>
</p>

---

## 为什么选择 AGY+？

传统的汉化补丁或魔改包通常直接解包替换客户端内部文件——不仅容易触发 macOS / Windows 系统安全拦截，而且每次官方客户端自动升级都会导致补丁失效重装。

**AGY+** 以独立的本机伴随服务方式运行：
- **原版零损伤**：完全不触碰客户端安装目录，官方后台更新后自动恢复连接，无需重复打补丁。
- **即开即用**：无需手动配置复杂的命令行启动参数，客户端运行中也可随时挂载生效或一键还原。
- **轻量纯净**：完全基于系统标准运行库构建，零第三方扩展包依赖，所有配置与账号数据仅加密保存在你的本机电脑中。

---

## 核心能力

<table>
  <tr>
    <td width="50%" valign="top">
      <h4>🌏 原生级中英双语秒切</h4>
      <p>内置 4,400+ 条精校译文，完整覆盖主界面、悬浮提示卡片与系统右键菜单；支持毫秒级中英双向切换与一键原版对比，完整保留所有图标与快捷键标识。</p>
    </td>
    <td width="50%" valign="top">
      <h4>🎨 自由排版与代码块增强</h4>
      <p>支持对话与代码字号独立调节（默认不覆盖原生样式）、自定义阅读宽度、多套代码高亮配色、长代码顶栏吸顶与一键保存/折叠，以及录屏防窥自动模糊。</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h4>📊 实时额度、账本与 ROI</h4>
      <p>直观展示 <code>Gemini</code> 与 <code>Claude / GPT</code> 的 5 小时及周度配额与重置倒计时；记录 52 周用量热力图、API 等效成本与 ROI 倍率，支持多模态附件解析与缓存清理。</p>
    </td>
    <td width="50%" valign="top">
      <h4>🔑 多账号免退号秒切</h4>
      <p>无需退出窗口或重复签署引导协议，即可添加并秒切多个账号（支持桌面端与 CLI 同步切换）；提供全账号余量总览与「优先消耗临期额度」推荐，切号后内置浏览器保持网页登录不掉线。</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h4>✨ 提示词润色、历史与指令库</h4>
      <p>输入框内置一键润色（免配置开箱即用，支持 OpenAI / Responses / Anthropic / Gemini 自定义 API），润色后可随时还原且不破坏 <code>@文件</code> 与 <code>/指令</code> 引用；附带提示词历史回顾与常用指令模板库。</p>
    </td>
    <td width="50%" valign="top">
      <h4>🗂️ 高效会话导航与终端直达</h4>
      <p>侧边栏顶部汇总「运行中 / 后台 / 未读」会话并支持待确认金点置顶提权，顶部栏一键在项目目录拉起 <code>&gt;_</code> CLI 终端；支持轮次大纲跳转与 Markdown 导出。</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h4>🛡️ 长任务排队与分级自愈</h4>
      <p>Agent 执行期间可排队连发后续指令；支持低风险操作自动放行（内置高危命令拦截保护）、8 类异常分级自动重试或一键恢复提示，以及防休眠与可选完成提示音。</p>
    </td>
    <td width="50%" valign="top">
      <h4>📱 跨端接力与无感随行</h4>
      <p>支持登录系统后静默随行与客户端孤儿进程清理；提供浏览器扩展、油猴脚本及按需开启的同 Wi-Fi 手机扫码直连，随时查看并接力桌面任务。</p>
    </td>
  </tr>
</table>

---

## 快速开始

> **前置环境**：电脑已安装 Google Antigravity 客户端（最低 `v2.30.0`，已实测验证至 `v2.39.0`）及 [Node.js](https://nodejs.org/)（`>= 18.0.0`，推荐 **Node 22 LTS**；使用 Windows 安装向导可免装 Node）。

### 方式一：命令行一键启动（推荐开发者）

```bash
# 免安装直接启动伴随服务并连接客户端
npx agy-plus@latest start

# 或全局安装后开启开机后台静默随行与双通道检查更新
npm install -g agy-plus
agy-plus start
agy-plus autostart on
agy-plus update
```

### 方式二：下载安装向导或免安装便携包（Windows 推荐双击安装）

前往 [**GitHub Releases**](https://github.com/Ksss988/agy-plus/releases/latest) 页面按需下载（每次发布包含 4 个公开产物及 `SHA256SUMS.txt` 校验清单）：
- **Windows 安装向导（推荐，开箱免配 Node）**：下载并双击基于 Inno Setup 6 构建的 **`AGYPlus-Setup-v0.3.0.exe`**，已内置官方 `Node.js` 22 LTS 运行时（无需预先安装 Node.js），支持用户级免提权安装、桌面与开始菜单快捷方式、开机静默随行及 Windows 系统标准卸载，升级时自动保留本地 `config/` 配置与账号保险库。
  - **Windows SmartScreen 提示**：本项目为未购买商业代码签名证书的个人开源软件，首次运行时若触发 SmartScreen 提示，点击 **「更多信息」->「仍要运行」** 即可（建议对照 `SHA256SUMS.txt` 核验文件哈希）。
- **免安装便携包**：下载 **`agy-plus-v0.3.0-portable.zip`**（需本机 `Node.js >= 18`，推荐 22 LTS）解压至任意固定文件夹；Windows 双击包内零黑框启动器 **`AGYPlus.exe`**（支持注册表与 `D:\` / `E:\` / `F:\` 非 C 盘路径自动探测 Antigravity，未找到时将弹窗引导手动选择 `Antigravity.exe`），macOS 首次解压如遇系统提示可执行 `xattr -cr ./agy-plus` 后双击 **`start-agy-plus.command`**。
- **网页端增强产物**：Releases 页面同时提供 Chrome / Edge 扩展包 **`agy-plus-extension-v0.3.0.zip`** 与油猴脚本 **`agy-plus.user.js`**（`AGYPlus.exe` 已内置于安装向导与便携包中，无需单独下载）。
- **在线自更新与配置诊断**：打开 **`AGY+ -> 系统与维护 -> 版本与软件更新`**（或执行 `agy-plus update`），支持基于 npm 与 GitHub Releases（`SHA256SUMS.txt` 校验）原地热更新并完整保留 `config/` 数据；同页提供 **「配置备份与诊断」** 工具（配置导出/导入恢复、恢复默认与一键复制脱敏诊断报告），并支持损坏配置自动备份（`settings.corrupt-*.json`）与脱敏滚动日志（`bridge.log`）。

### 网页端与手机接力

打开客户端左下角 `AGY+ -> 跨端连接`，即可扫码在同 Wi-Fi 手机上接力桌面会话，或一键获取面向 `antigravity.google.com` 的浏览器扩展与油猴脚本。

---

## 延伸文档

- 📖 **[使用指南与命令参考](./docs/GUIDE.md)**：界面快捷键、命令行工具参数与跨端接入详细步骤
- 🔒 **[安全机制说明](./SECURITY.md)**：本机隔离设计、本地加密存储与漏洞反馈渠道
- 📝 **[版本更新日志](./CHANGELOG.md)** & **[参与贡献指南](./CONTRIBUTING.md)**

---

## ⚠️ 免责声明

1. **非官方独立项目**：`AGY+`（`agy-plus`）是由社区开发者独立维护的第三方开源效率工具，**与 Google LLC 及其关联公司不存在任何隶属、合作、赞助或官方背书关系**。`Google` 与 `Antigravity` 为其各自权利人的商标。
2. **本地与透明外联原则**：您的多账号凭据经 AES-256-GCM 加密后仅保存在本机，会话历史亦不上传任何第三方服务器；仅当您主动触发检查更新、Google OAuth 登录/配额查询或启用自定义润色 API 时按需直连对应官方服务端（零第三方遥测上报，详情见 [SECURITY.md](./SECURITY.md)）。因使用本软件产生的任何账号或数据风险由用户自行承担。

## 开源协议

本项目基于 [MIT License](./LICENSE) 发布。
