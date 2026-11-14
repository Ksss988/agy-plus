# 安全策略与架构边界说明 (Security Policy)

## 支持版本 (Supported Versions)

| 版本 (Version) | 安全维护状态 (Supported) |
| :--- | :--- |
| `0.1.x` | ✅ 持续维护 (Active) |

---

## 安全架构设计原则 (Security Model)

`AGY+` (`agy-plus`) 作为本地桌面伴随增强工具，在设计上严格遵循最小暴露面与零供应链依赖原则：

1. **零第三方依赖 (`Zero Dependencies`)**
   - 全部核心逻辑、WebSocket CDP 客户端、静态加密保险库与打包工具均完全基于 Node.js `>= 18` 原生标准库（`http`、`https`、`crypto`、`net`、`tls`、`zlib`）实现，无任何第三方 npm 运行时依赖，从根源消除供应链投毒风险。
2. **零文件侵入 (`Zero Host Tampering`)**
   - 绝不解包、篡改或重打包宿主的 `app.asar` 或二进制文件，保留 macOS Gatekeeper 与 Windows Authenticode 官方代码签名完整性。
3. **本机回环鉴权桥接 (`127.0.0.1:47835`)**
   - 本地桥接守护进程严格绑定回环地址 `127.0.0.1`，不向外部网卡暴露。
   - 移除通配符 CORS（`Access-Control-Allow-Origin: *`），强制校验本地回环 / 工作台 `Origin`，防止外部网页跨站请求伪造（CSRF / DNS Rebinding）。
   - 每次守护进程启动生成单实例高熵随机令牌（`X-AGYPlus-Token`），采用 `crypto.timingSafeEqual` 常量时间比对校验所有读写与控制请求；外部链接打开严格限制 `http:` / `https:` 协议白名单且绕过命令解释器（`cmd.exe`）。
4. **本地多账号静态加密与物理隔离 (`AES-256-GCM`)**
   - 多账号保险库中的 OAuth 令牌采用 `AES-256-GCM` 认证加密存储（密钥文件权限限定为 `0600`），所有桥接响应均在序列化前剥离明文令牌与自定义 API Key。
   - `/api/accounts/*`、`/api/autostart` 与 `/api/shutdown` 等敏感本机接口在代码层物理禁止经由局域网网关代理转发。
5. **跨端局域网网关默认关闭 (`Opt-in Authenticated LAN Gateway`)**
   - 局域网直连网关（`47836` 及流式分片端口）默认处于**完全关闭**状态（`lanGatewayEnabled: false`）。
   - 仅当用户在面板或通过 `--lan` 显式开启时才会监听，且全端口（含 HTTP 流式分片与 WebSocket `upgrade`）强制要求高熵访问令牌换签 `HttpOnly; SameSite=Lax` 会话 Cookie。
6. **无人值守高危命令护栏 (`Autopilot Guardrails`)**
   - 开启安全自动放行时，内置规则引擎会在渲染层主动拦截包含递归删除（`rm -rf` / `Remove-Item -Recurse -Force`）、强制历史覆盖（`git reset --hard` / `git push --force`）、删库删表（`DROP TABLE` / `TRUNCATE`）或远程管道执行（`curl | sh`）的审批卡片，强制交还人工确认。
7. **按需外部网络通信说明 (`On-Demand Outbound Network Disclosure`)**
   - 本软件不设任何维护者后端、分析遥测或埋点服务器。外部 HTTPS 请求仅在以下明确触发场景直连对应官方/用户配置端点：
     - **版本更新检查与升级**：按需请求 `registry.npmjs.org` / `registry.npmmirror.com` 及 `github.com` / `api.github.com` / `objects.githubusercontent.com` / `release-assets.githubusercontent.com`（便携包强制校验 `SHA256SUMS.txt`）。
     - **多账号登录与配额查询**：直连 Google 官方 `accounts.google.com`、`oauth2.googleapis.com`、`www.googleapis.com` 与 `cloudcode-pa.googleapis.com`（本机 OAuth 回调强制锁定 `127.0.0.1`）。
     - **自定义提示词润色（可选，默认使用宿主自带通道）**：仅当用户显式填写并启用自定义 API 渠道时，向用户指定的模型网关发起单次润色请求。

---

## 报告安全漏洞 (Reporting a Vulnerability)

如果你在 `AGY+` 中发现了潜在的安全隐患（如鉴权绕过、跨站脚本、凭据泄露或命令注入）：

1. **请勿在公开 Issue 中直接披露可利用的攻击载荷（PoC）**。
2. 请优先通过 GitHub 仓库的 [**Security -> Report a vulnerability**](https://github.com/Ksss988/agy-plus/security/advisories/new)（Private Vulnerability Reporting）通道私密提交报告，附上复现步骤、影响范围与环境信息（可粘贴脱敏后的 `npx agy-plus doctor` 输出）。
3. 维护者将在确认问题后尽快完成修复补丁并发布安全更新说明。
