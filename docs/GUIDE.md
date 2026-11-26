# AGY+ 使用指南与命令参考

[返回主页](../README.md) · [English Guide](./GUIDE.en.md)

> **版本兼容基线**：当前指南对应 `AGY+ v0.2.2`，支持 Google Antigravity 客户端 `v2.30.0` 及以上（已实测验证至 `v2.35.2`）。

---

## 一、常用界面快捷键

所有功能均可直接在左侧边栏底部的 **`AGY+`** 面板中点击操作，同时也提供以下快捷入口：

| 功能说明 | Windows / Linux | macOS |
| :--- | :--- | :--- |
| 打开 / 关闭 `AGY+` 控制中心 | `Alt + P` | `⌥ + P` |
| 一键切换「原生界面对比」（瞬间还原英文原版） | `Alt + N` | `⌥ + N` |
| 一键润色输入框当前提示词草稿 | `Alt + O` | `⌥ + O` |
| 展开快捷工程指令模板库 | `Alt + S` | `⌥ + S` |
| 展开最近发送的提示词历史记录 | `Alt + H` | `⌥ + H` |
| 将当前输入加入待发队列（Agent 运行期间） | `Alt + Q` | `⌥ + Q` |
| 界面字号放大 / 缩小 / 重置 | `Ctrl + =` / `-` / `0` | `⌘ + =` / `-` / `0` |

---

## 二、桌面启动器与命令行工具 (`agy-plus`)

### 1. Windows 安装包、便携包启动器与系统诊断
- **GitHub Releases 公开产物**：每次发布仅提供 4 个公开产物及校验清单 `SHA256SUMS.txt`——`AGYPlus-Setup-v0.2.2.exe`、`agy-plus-v0.2.2-portable.zip`、`agy-plus-extension-v0.2.2.zip`、`agy-plus.user.js`（`AGYPlus.exe` 已内置在安装向导与便携包中，无需单独下载）。
- **Windows 一键安装向导 (`AGYPlus-Setup-v0.2.2.exe`)**：基于标准 Inno Setup 6 构建并内置官方 `Node.js` 22 LTS 运行时（开箱免配 Node），双击即可完成用户级免提权安装（默认 `%LOCALAPPDATA%\Programs\AGYPlus`），支持创建桌面/开始菜单快捷方式、开机静默随行、覆盖升级保留 `config/` 以及在 Windows「设置 -> 应用」中标准卸载。因未购买商业代码签名证书，首次运行如遇 Windows SmartScreen 拦截提示，点击 **「更多信息 -> 仍要运行」** 即可（建议提前对照 `SHA256SUMS.txt` 校验哈希）。
- **Windows 零黑框启动器 (`AGYPlus.exe`)**：双击静默启动伴随服务并将已运行的 Antigravity 窗口拉至前台（需本机 `Node.js >= 18`，推荐 **Node 22 LTS**；开机自启优先使用 `AGYPlus.exe` 以免疫 Node 版本管理器升级路径变更）。启动时会自动检索 Windows 注册表及 `D:\` / `E:\` / `F:\` 非 C 盘安装路径；若仍未找到，将弹窗引导手动选择 `Antigravity.exe` 并持久化路径（CLI 等效参数：`--exe=<path>`）。传入 `AGYPlus.exe --doctor` 或 `AGYPlus.exe --status` 可查看原生诊断弹窗。
- **macOS 启动器 (`start-agy-plus.command`)**：双击自动检索 Homebrew（含 `/opt/homebrew/bin`）/ nvm / fnm（含 `Library/Application Support/fnm` 与 `.local/share/fnm`）/ Volta 环境并校验 `Node.js >= 18` 后启动伴随服务；若从浏览器下载便携包后首次解压遇到 Gatekeeper 拦截，可先在解压目录上层执行 `xattr -cr ./agy-plus` 清除隔离属性。
- **双通道自动更新**：打开 `AGY+ -> 系统与维护 -> 版本与软件更新`（或执行 `agy-plus update [--check]`），支持 **npm 官方源** 与 **GitHub Releases**（`SHA256SUMS.txt` 校验）双通道检查与原地热更新（自动清理已下线旧模块并完整保留 `config/` 本地配置与账号保险库）。
- **配置备份与诊断 (`AGY+ -> 系统与维护 -> 配置备份与诊断`)**：
  - 支持 **导出配置**（导出非敏感配置与自定义指令为 `agy-plus-backup-YYYYMMDD.json`）、**导入恢复**、两步内联确认 **恢复默认**，以及 **复制诊断报告**（一键复制已脱敏的 Markdown 诊断摘要）。
  - **损坏配置自动保护**：若 `settings.json` 意外损坏，启动读取时会自动备份为 `settings.corrupt-*.json`（最多保留最近 3 份）后再安全重置为默认配置。
  - **脱敏滚动日志 (`bridge.log`)**：后台伴随服务在配置目录写入运行日志 `bridge.log`（超过 `256 KB` 自动轮转至 `bridge.log.1`，自动遮蔽用户路径、OAuth 密钥与令牌），`agy-plus doctor` 也会显示近期日志上下文。
- **原生实验功能（Recommended 推荐预设）**：出于保守兼容原则，原生实验特性默认全部关闭；可在 `AGY+ -> 实验特性` 点击 **「推荐开启 (Recommended)」** 一键启用经验证的常用工作台特性（其余实验项按需单独开关）。

### 2. 命令行参数参考

若通过 `npm install -g agy-plus` 安装（或在便携包目录运行），可在终端使用以下命令控制后台伴随服务（需 `Node.js >= 18`，推荐 **Node 22 LTS**）：

```bash
agy-plus start                         # 启动后台伴随服务并自动连接或拉起客户端（默认）
agy-plus start --relaunch              # 检测到无调试参数运行中客户端时安全重启并开启 CDP 挂载
agy-plus start --exe="D:\...\Antigravity.exe" # 指定并记住非标准路径的客户端可执行文件
agy-plus patch-shortcut [--dry-run|--revert] # 为桌面/开始菜单/任务栏 Antigravity.lnk 快捷方式追加或还原调试端口参数
agy-plus stop                          # 停止后台伴随服务并释放本地端口
agy-plus reload                        # 将最新界面配置热刷新至所有已打开的客户端窗口
agy-plus off                           # 暂停全部增强特性，恢复英文原版界面
agy-plus on                            # 恢复全部 AGY+ 增强特性
agy-plus autostart [on|off]            # 开启、关闭或查看开机后台静默自启状态
agy-plus update [--check] [--repo=o/r] # 检查 npm / GitHub Releases 新版本并一键更新
agy-plus recover                       # 安全清理窗口关闭后残留的无界面客户端孤儿进程
agy-plus status                        # 查看服务运行状态与当前脱敏配置摘要
agy-plus doctor                        # 生成环境自检诊断信息与脱敏日志摘要
agy-plus start --lan                   # 启动时同步开启局域网扫码直连服务
agy-plus --version / --help            # 查看当前版本号或完整帮助说明
```

---

## 三、网页版与手机端接入方式

打开桌面端 `AGY+ -> 跨端连接`，可根据使用场景选择以下两种方式：

### 1. 同一 Wi-Fi 下手机 / 平板免插件直连
- 默认处于关闭状态，不会监听局域网端口。
- 当需要在手机或平板上实时查看桌面任务进度、审批指令或继续对话时，可在 `跨端连接` 页面打开 **「启用直连网关服务」**，直接用手机相机扫描面板生成的免密二维码即可进入。
- 点击 **「更换访问密钥」** 可随时使之前扫码登录过的旧设备立即下线。

### 2. 浏览器访问 `antigravity.google.com` 网页增强
- **Chrome / Edge 桌面扩展**：从 [GitHub Releases](https://github.com/Ksss988/agy-plus/releases/latest) 下载 `agy-plus-extension-v0.2.2.zip`（或在面板内直接点击「下载 `.zip` 包」/「打开扩展目录」），解压后在浏览器打开 `chrome://extensions`，开启右上角「开发者模式」，点击「加载已解压的扩展程序」选择解压目录即可。
- **油猴脚本（电脑 / 手机浏览器通用）**：支持 Tampermonkey、Violentmonkey、Safari `Stay` / `Userscripts` 等脚本管理器。可在面板点击「打开安装向导」或「扫码安装」按页面引导一键导入 `agy-plus.user.js`。
