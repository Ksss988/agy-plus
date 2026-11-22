function escHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));
}

function appendQueryParam(rawUrl, key, val) {
  const s = String(rawUrl || '');
  const sep = s.includes('?') ? '&' : '?';
  return `${s}${sep}${encodeURIComponent(key)}=${encodeURIComponent(val)}`;
}

const FAVICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="30 30 196 196" fill="none">' +
  '<defs>' +
  '<linearGradient id="vg" x1="128" y1="44" x2="128" y2="212" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#00B95C"/><stop offset="48%" stop-color="#3186FF"/><stop offset="100%" stop-color="#2563EB"/></linearGradient>' +
  '<linearGradient id="hg" x1="44" y1="128" x2="212" y2="128" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#3186FF"/><stop offset="52%" stop-color="#FBBC04"/><stop offset="100%" stop-color="#FC413D"/></linearGradient>' +
  '<clipPath id="vo"><rect x="82" y="52" width="46" height="76"/><rect x="128" y="128" width="46" height="76"/></clipPath>' +
  '</defs>' +
  '<rect x="105" y="46" width="46" height="164" rx="23" fill="none" stroke="url(#vg)" stroke-width="26"/>' +
  '<rect x="46" y="105" width="164" height="46" rx="23" fill="none" stroke="url(#hg)" stroke-width="26"/>' +
  '<g clip-path="url(#vo)"><rect x="105" y="46" width="46" height="164" rx="23" fill="none" stroke="url(#vg)" stroke-width="26"/></g>' +
  '</svg>';

const FAVICON_DATA_URI = `data:image/svg+xml,${encodeURIComponent(FAVICON_SVG)}`;

const BRAND_LOGO_SVG =
  '<svg width="22" height="22" viewBox="30 30 196 196" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="brand-logo">' +
  '<defs>' +
  '<linearGradient id="agy-guide-vg" x1="128" y1="44" x2="128" y2="212" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#00B95C"/><stop offset="48%" stop-color="#3186FF"/><stop offset="100%" stop-color="#2563EB"/></linearGradient>' +
  '<linearGradient id="agy-guide-hg" x1="44" y1="128" x2="212" y2="128" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#3186FF"/><stop offset="52%" stop-color="#FBBC04"/><stop offset="100%" stop-color="#FC413D"/></linearGradient>' +
  '<clipPath id="agy-guide-vo"><rect x="82" y="52" width="46" height="76"/><rect x="128" y="128" width="46" height="76"/></clipPath>' +
  '</defs>' +
  '<rect x="105" y="46" width="46" height="164" rx="23" fill="none" stroke="url(#agy-guide-vg)" stroke-width="26"/>' +
  '<rect x="46" y="105" width="164" height="46" rx="23" fill="none" stroke="url(#agy-guide-hg)" stroke-width="26"/>' +
  '<g clip-path="url(#agy-guide-vo)"><rect x="105" y="46" width="46" height="164" rx="23" fill="none" stroke="url(#agy-guide-vg)" stroke-width="26"/></g>' +
  '</svg>';

const ICONS = {
  more: '<svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/></svg>',
  arrowRight: '<svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>',
  checkCircle: '<svg class="ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
  alertTriangle: '<svg class="ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  copy: '<svg class="ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  download: '<svg class="ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  pkg: '<svg class="ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="16.5" y1="9.4" x2="7.5" y2="4.21"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
  chevron: '<svg class="ico chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>',
  chevronSep: '<svg class="ico sep" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>',
  globe: '<svg class="ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>'
};

function renderInstallGuideHtml({ scriptUrl = '', downloadScriptUrl = '', zipUrl = '', lang = '' } = {}) {
  const safeScriptUrl = escHtml(scriptUrl);
  const dlScriptUrl = escHtml(downloadScriptUrl || appendQueryParam(scriptUrl, 'download', '1'));
  const stayUrl = escHtml(`stay://x-callback-url/install?scriptURL=${encodeURIComponent(scriptUrl)}`);
  const safeZipUrl = zipUrl ? escHtml(zipUrl) : '';
  const initialLang = /^en/i.test(String(lang || '').trim()) ? 'en' : 'zh';
  const htmlLang = initialLang === 'en' ? 'en' : 'zh-CN';

  return `<!doctype html>
<html lang="${htmlLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="icon" type="image/svg+xml" href="${FAVICON_DATA_URI}">
<title>AGY+ 油猴脚本安装向导</title>
<style>
:root{
  --bg:#09090b;
  --card:#131316;
  --surface:#1c1c21;
  --surface-hover:#27272e;
  --tab-active:#2c2c34;
  --border:#27272a;
  --border-strong:#34343c;
  --fg:#f4f4f5;
  --fg-secondary:#d4d4d8;
  --muted:#a1a1aa;
  --code-bg:#222228;
  --accent:#3186ff;
  --accent-hover:#2563eb;
  --accent-soft:rgba(49,134,255,.16);
  --accent-text:#60a5fa;
  --ok-bg:rgba(16,185,129,.12);
  --ok-border:rgba(16,185,129,.38);
  --ok-text:#6ee7b7;
  --warn-bg:rgba(245,158,11,.12);
  --warn-border:rgba(245,158,11,.42);
  --warn-text:#fde047;
  --shadow:0 12px 32px rgba(0,0,0,.35);
}
@media (prefers-color-scheme: light){
  :root{
    --bg:#f4f6fa;
    --card:#ffffff;
    --surface:#f1f5f9;
    --surface-hover:#e2e8f0;
    --tab-active:#ffffff;
    --border:#e2e8f0;
    --border-strong:#cbd5e1;
    --fg:#0f172a;
    --fg-secondary:#334155;
    --muted:#64748b;
    --code-bg:#eef2f7;
    --accent:#2563eb;
    --accent-hover:#1d4ed8;
    --accent-soft:rgba(37,99,235,.10);
    --accent-text:#1d4ed8;
    --ok-bg:rgba(16,185,129,.10);
    --ok-border:rgba(16,185,129,.38);
    --ok-text:#047857;
    --warn-bg:rgba(245,158,11,.12);
    --warn-border:rgba(217,119,6,.36);
    --warn-text:#92400e;
    --shadow:0 8px 24px rgba(15,23,42,.06);
  }
}
*{box-sizing:border-box}
body{margin:0;min-height:100dvh;padding:24px 16px 44px;background:var(--bg);color:var(--fg);font:14px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC","Microsoft YaHei",sans-serif;display:flex;justify-content:center}
.wrap{width:100%;max-width:560px;display:flex;flex-direction:column;gap:14px}
.ico{display:inline-block;vertical-align:-2px;flex-shrink:0}
.ico.sep{vertical-align:-1.5px;opacity:.65;margin:0 1px}
.warn{display:none;align-items:flex-start;gap:9px;padding:12px 14px;border-radius:12px;border:1px solid var(--warn-border);background:var(--warn-bg);color:var(--warn-text);font-size:13px;font-weight:500}
.card{padding:18px;border-radius:16px;border:1px solid var(--border);background:var(--card);box-shadow:var(--shadow);display:flex;flex-direction:column;gap:12px}
.hero{flex-direction:row;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px}
.brand{display:flex;align-items:center;gap:9px;font-size:17px;font-weight:700;min-width:0}
.brand-logo{flex-shrink:0}
.brand-sub{font-size:15px;font-weight:600;color:var(--fg);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.grad{background:linear-gradient(90deg,#3186ff 0%,#00b95c 38%,#f59e0b 72%,#fc413d 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;flex-shrink:0}
.lang-btn{display:inline-flex;align-items:center;gap:5px;height:30px;padding:0 10px;border-radius:8px;border:1px solid var(--border);background:var(--surface);color:var(--fg-secondary);font-size:12px;font-weight:500;cursor:pointer;flex-shrink:0;transition:background .15s,color .15s}
.lang-btn:hover{background:var(--surface-hover);color:var(--fg)}
.step-hd{display:flex;align-items:center;gap:9px;font-size:14.5px;font-weight:600;margin:0;color:var(--fg)}
.num{width:22px;height:22px;border-radius:999px;background:var(--accent-soft);color:var(--accent-text);font-size:12px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
.tabs{display:flex;gap:4px;background:var(--surface);padding:4px;border-radius:11px;border:1px solid var(--border)}
.tab{flex:1;min-height:38px;padding:0 8px;border:none;border-radius:8px;background:transparent;color:var(--muted);font-size:13px;font-weight:500;cursor:pointer;transition:background .15s,color .15s,box-shadow .15s}
.tab:hover{color:var(--fg)}
.tab.active{background:var(--tab-active);color:var(--fg);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.14)}
.pane{display:none;margin:0;padding-left:20px;font-size:13px;color:var(--fg-secondary)}
.pane.active{display:block}
.pane li{margin:6px 0}
a.inline{color:var(--accent-text);text-decoration:none;font-weight:500}
a.inline:hover{text-decoration:underline}
code{padding:1.5px 6px;border-radius:6px;background:var(--code-bg);color:var(--fg);font-size:12px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.cta{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 16px;border-radius:11px;background:var(--accent);color:#fff;font-weight:600;font-size:14px;text-decoration:none;text-align:center;cursor:pointer;border:none;transition:background .15s,transform .1s}
.cta:hover{background:var(--accent-hover)}
.cta:active{transform:translateY(.5px)}
.sub-btns{display:flex;flex-wrap:wrap;gap:8px}
.btn{flex:1;min-width:144px;min-height:38px;padding:0 12px;border-radius:9px;border:1px solid var(--border-strong);background:var(--surface);color:var(--fg);font-size:12.5px;font-weight:500;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:background .15s,border-color .15s}
.btn:hover{background:var(--surface-hover)}
.status-ok{display:none;align-items:center;gap:8px;padding:11px 13px;border-radius:10px;border:1px solid var(--ok-border);background:var(--ok-bg);color:var(--ok-text);font-size:13px}
.diag{display:none;padding:13px 14px;border-radius:11px;border:1px solid var(--warn-border);background:var(--warn-bg);color:var(--warn-text);font-size:12.5px;line-height:1.65;flex-direction:column;gap:8px}
.diag-hd{display:flex;align-items:center;gap:7px;font-weight:600;color:var(--fg)}
.diag-note{margin:0;opacity:.92}
.alt-box{border:1px solid var(--border);border-radius:10px;background:var(--surface);padding:9px 12px}
.alt-box summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12.5px;font-weight:500;color:var(--fg-secondary);user-select:none}
.alt-box summary::-webkit-details-marker{display:none}
.alt-box[open] .chev{transform:rotate(180deg)}
.alt-box .chev{transition:transform .16s ease}
.alt-body{margin-top:10px;display:flex;flex-direction:column;gap:8px;font-size:12.5px;color:var(--muted)}
.step3-copy{margin:0;font-size:13px;color:var(--fg-secondary)}
.wrap[data-platform="pc"] [data-only="ios"],
.wrap[data-platform="ios"] [data-only="pc"],
.wrap[data-platform="ios"] [data-only="pc-android"],
.wrap[data-platform="android"] [data-only="pc"],
.wrap[data-platform="android"] [data-only="ios"]{display:none !important}
:is(button,a,summary):focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media (max-width:520px){
  body{padding:16px 12px 36px}
  .card{padding:15px}
  .hero{padding:14px 15px}
  .tab{min-height:40px;font-size:13px}
  .btn{min-height:40px}
}
</style>
</head>
<body>
<div id="guide-root" class="wrap" data-platform="pc">
  <div id="wx-tip" class="warn" role="alert">
    ${ICONS.alertTriangle}
    <span id="wx-tip-text">检测到内置扫码器：请点击右上角 ${ICONS.more} 选择<strong>「在默认浏览器中打开」</strong>（如 Safari / Edge / Chrome）后再安装。</span>
  </div>

  <div class="card hero">
    <div class="brand">
      ${BRAND_LOGO_SVG}
      <span class="grad">AGY+</span>
      <span id="hero-title" class="brand-sub">脚本安装向导</span>
    </div>
    <button type="button" id="lang-toggle" class="lang-btn" aria-label="Switch language">${ICONS.globe}<span id="lang-toggle-label">EN</span></button>
  </div>

  <div class="card">
    <h2 class="step-hd"><span class="num">1</span><span id="step1-title">安装脚本管理器（已装可跳至第 2 步）</span></h2>
    <div class="tabs" role="tablist" aria-label="Platform">
      <button type="button" role="tab" id="tab-pc" class="tab active" data-tab="pc" aria-selected="true" aria-controls="pane-pc" tabindex="0">电脑浏览器</button>
      <button type="button" role="tab" id="tab-ios" class="tab" data-tab="ios" aria-selected="false" aria-controls="pane-ios" tabindex="-1">iPhone / iPad</button>
      <button type="button" role="tab" id="tab-android" class="tab" data-tab="android" aria-selected="false" aria-controls="pane-android" tabindex="-1">Android</button>
    </div>
    <ol id="pane-pc" class="pane active" role="tabpanel" aria-labelledby="tab-pc" data-pane="pc">
      <li id="pc-step-1">安装 <a class="inline" href="https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo" target="_blank" rel="noopener">Tampermonkey (Chrome)</a>、<a class="inline" href="https://microsoftedge.microsoft.com/addons/detail/tampermonkey/iikmkjmpaadaobahmlepeloendndfphd" target="_blank" rel="noopener">Edge 扩展</a> 或 <a class="inline" href="https://addons.mozilla.org/firefox/addon/tampermonkey/" target="_blank" rel="noopener">Firefox 附加组件</a>。</li>
      <li id="pc-step-2">打开浏览器扩展管理页（<code>chrome://extensions</code> / <code>edge://extensions</code> / <code>about:addons</code>），确保扩展已启用并开启<strong>「开发者模式」</strong>（或允许运行用户脚本）。</li>
    </ol>
    <ol id="pane-ios" class="pane" role="tabpanel" aria-labelledby="tab-ios" data-pane="ios">
      <li id="ios-step-1">在 App Store 下载免费扩展 <a class="inline" href="https://apps.apple.com/app/stay-for-safari/id1591620171" target="_blank" rel="noopener">Stay 2</a> 或 <a class="inline" href="https://apps.apple.com/app/userscripts/id1463298887" target="_blank" rel="noopener">Userscripts</a>。</li>
      <li id="ios-step-2">打开系统<strong>「设置 ${ICONS.chevronSep} App ${ICONS.chevronSep} Safari 浏览器 ${ICONS.chevronSep} 扩展」</strong>，启用该扩展并允许访问 <code>antigravity.google.com</code>。</li>
    </ol>
    <ol id="pane-android" class="pane" role="tabpanel" aria-labelledby="tab-android" data-pane="android">
      <li id="android-step-1">使用支持扩展的 <strong>Microsoft Edge</strong>、<strong>Firefox</strong> 或 <strong>Lemur 浏览器</strong>。</li>
      <li id="android-step-2">在浏览器的「扩展 / 附加组件」菜单中搜索安装 <strong>Tampermonkey</strong>。</li>
    </ol>
  </div>

  <div class="card">
    <h2 class="step-hd"><span class="num">2</span><span id="step2-title">安装 AGY+ 增强脚本</span></h2>
    <a id="install-btn" class="cta" data-only="pc-android" href="${safeScriptUrl}" target="_blank" rel="noopener">
      <span id="install-btn-label">油猴一键安装 AGY+ 脚本</span>
      ${ICONS.arrowRight}
    </a>
    <a id="stay-btn" class="cta" data-only="ios" href="${stayUrl}">
      <span id="stay-btn-label">使用 Stay 一键唤起导入</span>
      ${ICONS.arrowRight}
    </a>
    <div id="ok-box" class="status-ok" role="status">
      ${ICONS.checkCircle}
      <span id="ok-box-text">已唤起油猴安装窗口，请在弹出的扩展页点击<strong>「安装」</strong>。</span>
    </div>
    <div id="diag-box" class="diag" role="alert">
      <div class="diag-hd">${ICONS.alertTriangle}<span id="diag-title">未检测到启用中的油猴扩展（已自动关闭源码页）</span></div>
      <p id="diag-reason" class="diag-note">浏览器需先启用脚本管理器扩展才能识别 <code>.user.js</code> 安装弹窗，否则直接打开链接只会显示纯代码文本。</p>
      <div id="diag-steps">1. 复制下方扩展管理地址粘贴到地址栏，确认 <strong>Tampermonkey</strong> 已开启并启用<strong>「开发者模式」</strong>后重试；<br>2. 或点击下方<strong>「下载 .user.js 文件」</strong>，打开油猴管理面板拖入安装（或在实用工具中粘贴链接导入）。</div>
      <div class="sub-btns">
        <button type="button" id="copy-ext-url-btn" class="btn">${ICONS.copy}<span id="copy-ext-label">复制 chrome://extensions</span></button>
      </div>
    </div>
    <div class="sub-btns">
      <button type="button" id="copy-btn" class="btn" data-url="${safeScriptUrl}">${ICONS.copy}<span id="copy-btn-label">复制 .user.js 链接</span></button>
      <a id="download-btn" class="btn" href="${dlScriptUrl}" download="agy-plus.user.js">${ICONS.download}<span id="download-btn-label">下载 .user.js 文件</span></a>
    </div>
    ${safeZipUrl ? `<details id="zip-details" class="alt-box" data-only="pc">
      <summary><span id="zip-summary-label">备选：不想装油猴？手动加载离线扩展 (.zip)</span>${ICONS.chevron}</summary>
      <div class="alt-body">
        <span id="zip-desc">下载并解压后，在浏览器扩展管理页开启开发者模式并点击「加载已解压的扩展程序」选中解压目录即可。</span>
        <div class="sub-btns"><a id="zip-btn" class="btn" href="${safeZipUrl}" download="agy-plus-extension.zip">${ICONS.pkg}<span id="zip-btn-label">下载电脑扩展 .zip</span></a></div>
      </div>
    </details>` : ''}
  </div>

  <div class="card">
    <h2 class="step-hd"><span class="num">3</span><span id="step3-title">打开远程网页版验证生效</span></h2>
    <p id="step3-copy" class="step3-copy">安装完成后，访问 <a class="inline" href="https://antigravity.google.com" target="_blank" rel="noopener">antigravity.google.com</a> 并刷新页面，左下角出现 <strong>AGY+</strong> 入口按钮即代表中文汉化、排版与配额增强已激活。</p>
  </div>
</div>
<script>
(function(){
  var ua = navigator.userAgent || '';
  var root = document.getElementById('guide-root');
  var isFirefox = /Firefox\\//i.test(ua);
  var isEdge = /Edg\\//i.test(ua);
  var extManageUrl = isFirefox ? 'about:addons' : (isEdge ? 'edge://extensions' : 'chrome://extensions');
  var defTab = /iPhone|iPad|iPod/i.test(ua) ? 'ios' : (/Android/i.test(ua) ? 'android' : 'pc');
  var currentTab = defTab;

  var ICON_MORE = '${ICONS.more.replace(/'/g, "\\'")}';
  var ICON_SEP = '${ICONS.chevronSep.replace(/'/g, "\\'")}';

  var I18N = {
    zh: {
      pageTitle: 'AGY+ 脚本安装向导',
      heroTitle: '脚本安装向导',
      langSwitch: 'EN',
      wxTip: '检测到内置扫码器：请点击右上角 ' + ICON_MORE + ' 选择<strong>「在默认浏览器中打开」</strong>（如 Safari / Edge / Chrome）后再安装。',
      step1Title: '安装脚本管理器（已装可跳至第 2 步）',
      tabPc: '电脑浏览器',
      tabIos: 'iPhone / iPad',
      tabAndroid: 'Android',
      pcStep1: '安装 <a class="inline" href="https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo" target="_blank" rel="noopener">Tampermonkey (Chrome)</a>、<a class="inline" href="https://microsoftedge.microsoft.com/addons/detail/tampermonkey/iikmkjmpaadaobahmlepeloendndfphd" target="_blank" rel="noopener">Edge 扩展</a> 或 <a class="inline" href="https://addons.mozilla.org/firefox/addon/tampermonkey/" target="_blank" rel="noopener">Firefox 附加组件</a>。',
      pcStep2: '打开浏览器扩展管理页（<code>chrome://extensions</code> / <code>edge://extensions</code> / <code>about:addons</code>），确保扩展已启用并开启<strong>「开发者模式」</strong>（或允许运行用户脚本）。',
      iosStep1: '在 App Store 下载免费扩展 <a class="inline" href="https://apps.apple.com/app/stay-for-safari/id1591620171" target="_blank" rel="noopener">Stay 2</a> 或 <a class="inline" href="https://apps.apple.com/app/userscripts/id1463298887" target="_blank" rel="noopener">Userscripts</a>。',
      iosStep2: '打开系统<strong>「设置 ' + ICON_SEP + ' App ' + ICON_SEP + ' Safari 浏览器 ' + ICON_SEP + ' 扩展」</strong>，启用该扩展并允许访问 <code>antigravity.google.com</code>。',
      androidStep1: '使用支持扩展的 <strong>Microsoft Edge</strong>、<strong>Firefox</strong> 或 <strong>Lemur 浏览器</strong>。',
      androidStep2: '在浏览器的「扩展 / 附加组件」菜单中搜索安装 <strong>Tampermonkey</strong>。',
      step2Title: '安装 AGY+ 增强脚本',
      installPc: '油猴一键安装 AGY+ 脚本',
      installAndroid: '在浏览器中打开安装 AGY+ 脚本',
      stayCta: '使用 Stay 一键唤起导入',
      okBox: '已唤起油猴安装窗口，请在弹出的扩展页点击<strong>「安装」</strong>。',
      diagTitle: '未检测到启用中的油猴扩展（已自动关闭源码页）',
      diagReason: '浏览器需先启用脚本管理器扩展才能识别 <code>.user.js</code> 安装弹窗，否则直接打开链接只会显示纯代码文本。',
      diagSteps: '1. 复制下方扩展管理地址粘贴到地址栏，确认 <strong>Tampermonkey</strong> 已开启并启用<strong>「开发者模式」</strong>后重试；<br>2. 或点击下方<strong>「下载 .user.js 文件」</strong>，打开油猴管理面板拖入安装（或在实用工具中粘贴链接导入）。',
      copyExt: '复制 ' + extManageUrl + ' 去开启扩展',
      copiedExt: '已复制 ' + extManageUrl,
      copyUrl: '复制 .user.js 链接',
      copiedUrl: '已复制链接',
      downloadScript: '下载 .user.js 文件',
      zipSummary: '备选：不想装油猴？手动加载离线扩展 (.zip)',
      zipDesc: '下载并解压后，在浏览器扩展管理页开启开发者模式并点击「加载已解压的扩展程序」选中解压目录即可。',
      zipBtn: '下载电脑扩展 .zip',
      step3Title: '打开远程网页版验证生效',
      step3Copy: '安装完成后，访问 <a class="inline" href="https://antigravity.google.com" target="_blank" rel="noopener">antigravity.google.com</a> 并刷新页面，左下角出现 <strong>AGY+</strong> 入口按钮即代表中文汉化、排版与配额增强已激活。'
    },
    en: {
      pageTitle: 'AGY+ Userscript Install Guide',
      heroTitle: 'Userscript Setup',
      langSwitch: '中文',
      wxTip: 'In-app browser detected: tap ' + ICON_MORE + ' in the top-right corner and choose <strong>Open in Default Browser</strong> (Safari / Edge / Chrome) first.',
      step1Title: 'Install a Userscript Manager (skip if installed)',
      tabPc: 'Desktop',
      tabIos: 'iPhone / iPad',
      tabAndroid: 'Android',
      pcStep1: 'Install <a class="inline" href="https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo" target="_blank" rel="noopener">Tampermonkey (Chrome)</a>, <a class="inline" href="https://microsoftedge.microsoft.com/addons/detail/tampermonkey/iikmkjmpaadaobahmlepeloendndfphd" target="_blank" rel="noopener">Edge Add-ons</a>, or <a class="inline" href="https://addons.mozilla.org/firefox/addon/tampermonkey/" target="_blank" rel="noopener">Firefox Add-ons</a>.',
      pcStep2: 'Open your extensions page (<code>chrome://extensions</code> / <code>edge://extensions</code> / <code>about:addons</code>), make sure Tampermonkey is enabled, and turn on <strong>Developer mode</strong> (or Allow User Scripts).',
      iosStep1: 'Download free Safari extension <a class="inline" href="https://apps.apple.com/app/stay-for-safari/id1591620171" target="_blank" rel="noopener">Stay 2</a> or <a class="inline" href="https://apps.apple.com/app/userscripts/id1463298887" target="_blank" rel="noopener">Userscripts</a> from the App Store.',
      iosStep2: 'Open <strong>Settings ' + ICON_SEP + ' Apps ' + ICON_SEP + ' Safari ' + ICON_SEP + ' Extensions</strong>, enable the extension, and allow access to <code>antigravity.google.com</code>.',
      androidStep1: 'Use an extension-capable browser such as <strong>Microsoft Edge</strong>, <strong>Firefox</strong>, or <strong>Lemur Browser</strong>.',
      androidStep2: 'Open the browser Extensions / Add-ons menu and install <strong>Tampermonkey</strong>.',
      step2Title: 'Install AGY+ Userscript',
      installPc: '1-Click Install via Tampermonkey',
      installAndroid: 'Open AGY+ Userscript to Install',
      stayCta: 'Import with Stay (1-Tap)',
      okBox: 'Install prompt opened. Click <strong>Install</strong> in the extension tab.',
      diagTitle: 'Active userscript manager not detected (raw script tab closed)',
      diagReason: 'A browser script manager must be enabled to intercept <code>.user.js</code> links; otherwise the browser only shows raw source code.',
      diagSteps: '1. Copy the extensions URL below, verify <strong>Tampermonkey</strong> is enabled with <strong>Developer mode</strong> on, then retry;<br>2. Or click <strong>Download .user.js</strong> below and drag it into the Tampermonkey dashboard (or use Utilities -> Install from URL).',
      copyExt: 'Copy ' + extManageUrl,
      copiedExt: 'Copied ' + extManageUrl,
      copyUrl: 'Copy .user.js URL',
      copiedUrl: 'URL Copied',
      downloadScript: 'Download .user.js',
      zipSummary: 'Alternative: Load Unpacked Desktop Extension (.zip)',
      zipDesc: 'Download and unzip, open your extensions page with Developer mode on, then click Load unpacked and select the extracted folder.',
      zipBtn: 'Download Extension .zip',
      step3Title: 'Verify on Antigravity Web',
      step3Copy: 'Visit <a class="inline" href="https://antigravity.google.com" target="_blank" rel="noopener">antigravity.google.com</a> and refresh. When the <strong>AGY+</strong> entry button appears in the bottom-left corner, AGY+ enhancements are active.'
    }
  };

  function detectLang() {
    try {
      var q = new URLSearchParams(location.search).get('lang');
      if (q) return /^zh/i.test(q) ? 'zh' : 'en';
    } catch (e) {}
    var navLang = (navigator.language || '${initialLang}').toLowerCase();
    return navLang.indexOf('zh') === 0 ? 'zh' : 'en';
  }
  var lang = detectLang();

  function setHtml(id, html) {
    var el = document.getElementById(id);
    if (el) el.innerHTML = html;
  }
  function setText(id, txt) {
    var el = document.getElementById(id);
    if (el) el.textContent = txt;
  }

  function applyLang() {
    var d = I18N[lang] || I18N.zh;
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    document.title = d.pageTitle;
    setText('hero-title', d.heroTitle);
    setText('lang-toggle-label', d.langSwitch);
    setHtml('wx-tip-text', d.wxTip);
    setText('step1-title', d.step1Title);
    setText('tab-pc', d.tabPc);
    setText('tab-ios', d.tabIos);
    setText('tab-android', d.tabAndroid);
    setHtml('pc-step-1', d.pcStep1);
    setHtml('pc-step-2', d.pcStep2);
    setHtml('ios-step-1', d.iosStep1);
    setHtml('ios-step-2', d.iosStep2);
    setHtml('android-step-1', d.androidStep1);
    setHtml('android-step-2', d.androidStep2);
    setText('step2-title', d.step2Title);
    setText('install-btn-label', currentTab === 'android' ? d.installAndroid : d.installPc);
    setText('stay-btn-label', d.stayCta);
    setHtml('ok-box-text', d.okBox);
    setText('diag-title', d.diagTitle);
    setHtml('diag-reason', d.diagReason);
    setHtml('diag-steps', d.diagSteps);
    setText('copy-ext-label', d.copyExt);
    setText('copy-btn-label', d.copyUrl);
    setText('download-btn-label', d.downloadScript);
    setText('zip-summary-label', d.zipSummary);
    setText('zip-desc', d.zipDesc);
    setText('zip-btn-label', d.zipBtn);
    setText('step3-title', d.step3Title);
    setHtml('step3-copy', d.step3Copy);
  }

  if (/MicroMessenger|QQ\\/|AlipayClient|Weibo/i.test(ua)) {
    var wxEl = document.getElementById('wx-tip');
    if (wxEl) wxEl.style.display = 'flex';
  }

  var tabEls = Array.prototype.slice.call(document.querySelectorAll('.tab'));
  function switchTab(id, moveFocus) {
    currentTab = id;
    if (root) root.setAttribute('data-platform', id);
    tabEls.forEach(function(b){
      var active = b.dataset.tab === id;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
      b.setAttribute('tabindex', active ? '0' : '-1');
      if (active && moveFocus) {
        try { b.focus(); } catch (e) {}
      }
    });
    document.querySelectorAll('.pane').forEach(function(p){
      p.classList.toggle('active', p.dataset.pane === id);
    });
    var d = I18N[lang] || I18N.zh;
    setText('install-btn-label', id === 'android' ? d.installAndroid : d.installPc);
    var okBox = document.getElementById('ok-box');
    var diagBox = document.getElementById('diag-box');
    if (okBox) okBox.style.display = 'none';
    if (diagBox) diagBox.style.display = 'none';
  }

  tabEls.forEach(function(b, idx){
    b.addEventListener('click', function(){ switchTab(b.dataset.tab, false); });
    b.addEventListener('keydown', function(ev){
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft' || ev.key === 'Home' || ev.key === 'End') {
        ev.preventDefault();
        var nextIdx = idx;
        if (ev.key === 'ArrowRight') nextIdx = (idx + 1) % tabEls.length;
        else if (ev.key === 'ArrowLeft') nextIdx = (idx - 1 + tabEls.length) % tabEls.length;
        else if (ev.key === 'Home') nextIdx = 0;
        else if (ev.key === 'End') nextIdx = tabEls.length - 1;
        switchTab(tabEls[nextIdx].dataset.tab, true);
      }
    });
  });

  var langBtn = document.getElementById('lang-toggle');
  if (langBtn) {
    langBtn.addEventListener('click', function(){
      lang = lang === 'zh' ? 'en' : 'zh';
      applyLang();
    });
  }

  applyLang();
  switchTab(defTab, false);

  function fallbackCopy(txt, cb) {
    var ta = document.createElement('textarea');
    ta.value = txt;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;pointer-events:none;';
    document.body.appendChild(ta);
    try {
      if (ta.focus) ta.focus({ preventScroll: true });
      ta.select();
      ta.setSelectionRange(0, txt.length);
      if (document.execCommand('copy') && cb) cb();
    } catch (e) {}
    ta.remove();
  }

  function copyText(txt, cb) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function(){
        if (cb) cb();
      }).catch(function(){
        fallbackCopy(txt, cb);
      });
    } else {
      fallbackCopy(txt, cb);
    }
  }

  var copyExtBtn = document.getElementById('copy-ext-url-btn');
  if (copyExtBtn) {
    copyExtBtn.addEventListener('click', function(){
      copyText(extManageUrl, function(){
        var d = I18N[lang] || I18N.zh;
        setText('copy-ext-label', d.copiedExt);
        setTimeout(function(){
          var cur = I18N[lang] || I18N.zh;
          setText('copy-ext-label', cur.copyExt);
        }, 2000);
      });
    });
  }

  var installBtn = document.getElementById('install-btn');
  var okBox = document.getElementById('ok-box');
  var diagBox = document.getElementById('diag-box');
  if (installBtn && defTab === 'pc' && /Chrome|Edg\\/|Firefox/i.test(ua)) {
    installBtn.addEventListener('click', function(ev){
      if (currentTab !== 'pc') return;
      ev.preventDefault();
      if (okBox) okBox.style.display = 'none';
      if (diagBox) diagBox.style.display = 'none';
      var target = installBtn.getAttribute('href');
      var w = window.open(target, '_blank');
      if (!w) { location.href = target; return; }
      var completeTicks = 0;
      var totalTicks = 0;
      var timer = setInterval(function(){
        totalTicks++;
        if (w.closed) {
          clearInterval(timer);
          if (okBox) okBox.style.display = 'flex';
          return;
        }
        try {
          var href = String(w.location && w.location.href || '');
          if (href && href !== 'about:blank' && href.indexOf('.user.js') !== -1) {
            if (w.document && w.document.readyState === 'complete') completeTicks++;
            if (completeTicks >= 8 || totalTicks >= 20) {
              clearInterval(timer);
              try { w.close(); } catch(e){}
              if (diagBox) diagBox.style.display = 'flex';
            }
          } else if (totalTicks >= 30) {
            clearInterval(timer);
          }
        } catch (err) {
          clearInterval(timer);
          if (okBox) okBox.style.display = 'flex';
        }
      }, 120);
    });
  }

  var copyBtn = document.getElementById('copy-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', function(){
      var u = copyBtn.getAttribute('data-url') || '';
      copyText(u, function(){
        var d = I18N[lang] || I18N.zh;
        setText('copy-btn-label', d.copiedUrl);
        setTimeout(function(){
          var cur = I18N[lang] || I18N.zh;
          setText('copy-btn-label', cur.copyUrl);
        }, 1800);
      });
    });
  }
})();
</script>
</body>
</html>`;
}

module.exports = {
  renderInstallGuideHtml
};
