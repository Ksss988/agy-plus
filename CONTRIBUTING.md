# 贡献指南 (Contributing to AGY+)

感谢你对 `AGY+` (`agy-plus`) 的关注与贡献！为保证项目的零侵入稳定性与零供应链依赖特性，请在提交代码前阅读以下开发规范。

---

## 核心工程约束 (Core Principles)

1. **100% 零第三方运行时依赖**：严禁在 `package.json` 中引入任何第三方 `dependencies`；所有功能均使用 Node.js `>= 18.0.0` 原生标准库与浏览器原生 Web API 实现。
2. **零宿主文件篡改**：所有增强逻辑均通过 `src/injector/modules/*.js` 动态注入并挂载 `data-agyplus-ext` 标识，必须保证在开启「原生界面对比（`Alt+N`）」或执行 `agy-plus off` 时能够 100% 干净卸载还原。
3. **配置字段双端对齐与保守默认值**：凡在 `src/injector/modules/01-state.js` (`hydrateState`) 中新增的持久化状态键，必须同步在 `src/core/config-store.js` (`DEFAULT_CONFIG` 与 `normalizeConfig`) 中声明默认值与归一化规则；实验性 Labs 与提醒音默认保持关闭，默认字号不注入覆盖样式（`npm test` 会自动校验对齐）。
4. **安全、隐私与洁净发布底线**：所有发往本机桥接服务的请求须通过 `ctx.bridgeFetch` 携带鉴权头；动态拼装 HTML 必须经过 `escapeHtml` 转义；任何凭据或密钥字段严禁写入前端 `localStorage` 或经由局域网网关暴露，发布产物严禁包含任何无关第三方标识或个人隐私信息。

---

## 本地开发与秒级热重载工作流 (Development Workflow)

```bash
# 1. 克隆仓库并进入工程目录（无需安装第三方依赖）
git clone https://github.com/Ksss988/agy-plus.git
cd agy-plus

# 2. 启动本机伴随桥接服务并挂载至运行中的 Antigravity 客户端
npm start

# 3. 修改 src/injector/modules/*.js 后，HMR 会在 120ms 内自动热更新至客户端窗口；
#    若修改了桥接服务或需要手动强制全量重刷：
npm run reload

# 4. 构建跨端扩展、油猴脚本与免安装便携包产物（输出至 dist/）
npm run build:release
```

---

## 提交前必跑门禁 (Pre-PR Verification)

提交 Pull Request 前，请确保本地完整通过自动化校验：

```bash
# 运行语法拼装、配置字段对齐、安全原语、加密保险库与 npm pack 洁净度校验
npm test

# 自检运行环境与客户端连接状态
npm run doctor
```

确认无报错且实机界面（含中英双语切换与 `Alt+N` 原生对比还原）表现正常后，即可发起 Pull Request。
