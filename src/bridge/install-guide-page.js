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

function renderInstallGuideHtml({ scriptUrl = '', downloadScriptUrl = '', zipUrl = '' } = {}) {
  const safeScriptUrl = escHtml(scriptUrl);
  const dlScriptUrl = escHtml(downloadScriptUrl || appendQueryParam(scriptUrl, 'download', '1'));
  const stayUrl = escHtml(`stay://x-callback-url/install?scriptURL=${encodeURIComponent(scriptUrl)}`);
  const safeZipUrl = zipUrl ? escHtml(zipUrl) : '';

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>AGY+ 油猴脚本安装向导</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100dvh;padding:24px 16px 40px;background:#09090b;color:#f4f4f5;font:14px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;display:flex;justify-content:center}
.wrap{width:100%;max-width:560px;display:flex;flex-direction:column;gap:14px}
.warn{display:none;padding:11px 14px;border-radius:12px;border:1px solid rgba(251,188,4,.45);background:rgba(251,188,4,.12);color:#fde047;font-size:13px;font-weight:500}
.card{padding:18px;border-radius:16px;border:1px solid #27272a;background:#131316;display:flex;flex-direction:column;gap:12px}
.brand{display:flex;align-items:center;gap:8px;font-size:18px;font-weight:700}
.grad{background:linear-gradient(90deg,#38bdf8,#818cf8 55%,#f472b6);-webkit-background-clip:text;-webkit-text-fill-color:transparent}
.note{margin:0;font-size:12.5px;color:#a1a1aa;background:rgba(148,163,184,.07);border:1px solid #27272a;padding:9px 12px;border-radius:10px}
.step-hd{display:flex;align-items:center;gap:8px;font-size:14.5px;font-weight:600;margin:0}
.num{width:22px;height:22px;border-radius:999px;background:rgba(49,134,255,.18);color:#60a5fa;font-size:12px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
.tabs{display:flex;gap:6px;background:#1c1c21;padding:4px;border-radius:10px;border:1px solid #27272a}
.tab{flex:1;height:30px;border:none;border-radius:7px;background:transparent;color:#a1a1aa;font-size:12.5px;font-weight:500;cursor:pointer}
.tab.active{background:#2c2c34;color:#fff;font-weight:600}
.pane{display:none;margin:0;padding-left:18px;font-size:13px;color:#d4d4d8}
.pane.active{display:block}
.pane li{margin:5px 0}
a.inline{color:#60a5fa;text-decoration:none;font-weight:500}
a.inline:hover{text-decoration:underline}
code{padding:1px 5px;border-radius:5px;background:#222228;color:#e4e4e7;font-size:12px}
.cta{display:flex;align-items:center;justify-content:center;height:42px;padding:0 16px;border-radius:10px;background:#3186ff;color:#fff;font-weight:600;font-size:14px;text-decoration:none;text-align:center;cursor:pointer;border:none}
.cta:hover{background:#2563eb}
.cta-stay{background:rgba(56,189,248,.14);border:1px solid rgba(56,189,248,.4);color:#38bdf8;height:38px;font-size:13px}
.sub-btns{display:flex;flex-wrap:wrap;gap:8px}
.btn{flex:1;min-width:150px;height:34px;padding:0 12px;border-radius:8px;border:1px solid #2e2e34;background:#1c1c21;color:#e4e4e7;font-size:12.5px;font-weight:500;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center}
.btn:hover{background:#27272e}
.status-ok{display:none;padding:10px 12px;border-radius:10px;border:1px solid rgba(52,211,153,.4);background:rgba(52,211,153,.1);color:#6ee7b7;font-size:13px}
.diag{display:none;padding:12px 14px;border-radius:11px;border:1px solid rgba(251,188,4,.45);background:rgba(251,188,4,.1);color:#fef08a;font-size:12.5px;line-height:1.65;flex-direction:column;gap:8px}
.diag strong{color:#fff}
</style>
</head>
<body>
<div class="wrap">
  <div id="wx-tip" class="warn">检测到微信/应用内置扫码器：请点击右上角 <strong>···</strong> 选择<strong>「在默认浏览器中打开」</strong>（如 Safari / Edge / Chrome）后再进行安装。</div>

  <div class="card">
    <div class="brand"><span class="grad">AGY+</span><span>网页版增强脚本安装向导</span></div>
    <p class="note">提示：油猴脚本需要浏览器先装有「脚本管理器扩展」才能识别弹窗安装。若直接用未装扩展的普通浏览器打开 <code>.user.js</code> 链接，只会看到纯代码文本。</p>
  </div>

  <div class="card">
    <h2 class="step-hd"><span class="num">1</span><span>先安装油猴脚本管理器（已装可跳至第 2 步）</span></h2>
    <div class="tabs" role="tablist">
      <button type="button" class="tab active" data-tab="pc">电脑浏览器</button>
      <button type="button" class="tab" data-tab="ios">iPhone / iPad</button>
      <button type="button" class="tab" data-tab="android">Android 手机</button>
    </div>
    <ol class="pane active" data-pane="pc">
      <li>安装 <a class="inline" href="https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo" target="_blank" rel="noopener">Tampermonkey (Chrome 商店)</a> 或 <a class="inline" href="https://microsoftedge.microsoft.com/addons/detail/tampermonkey/iikmkjmpaadaobahmlepeloendndfphd" target="_blank" rel="noopener">Edge 扩展商店版</a>。</li>
      <li>打开浏览器地址栏访问 <code>chrome://extensions</code>（Edge 访问 <code>edge://extensions</code>），开启右上角<strong>「开发者模式」</strong>（或在 Tampermonkey 详情页开启「允许运行用户脚本」）。</li>
    </ol>
    <ol class="pane" data-pane="ios">
      <li>在 App Store 免费下载开源扩展 <a class="inline" href="https://apps.apple.com/app/stay-for-safari/id1591620171" target="_blank" rel="noopener">Stay 2</a> 或 <a class="inline" href="https://apps.apple.com/app/userscripts/id1463298887" target="_blank" rel="noopener">Userscripts</a>。</li>
      <li>打开系统<strong>「设置 → App → Safari 浏览器 → 扩展」</strong>，开启该扩展并允许访问 <code>antigravity.google.com</code>。</li>
    </ol>
    <ol class="pane" data-pane="android">
      <li>请使用支持扩展的 <strong>Microsoft Edge 手机版</strong>、<strong>Firefox</strong> 或 <strong>狐猴浏览器 (Lemur)</strong>。</li>
      <li>在浏览器的「扩展 / 附加组件」菜单中搜索安装 <strong>Tampermonkey</strong>。</li>
    </ol>
  </div>

  <div class="card">
    <h2 class="step-hd"><span class="num">2</span><span>触发安装 AGY+ 增强脚本</span></h2>
    <a id="install-btn" class="cta" href="${safeScriptUrl}" target="_blank" rel="noopener">已装好油猴扩展 → 点击弹出安装脚本</a>
    <div id="ok-box" class="status-ok">✓ 已唤起油猴安装窗口，请在弹出的扩展页点击<strong>「安装」</strong>。</div>
    <div id="diag-box" class="diag">
      <div><strong>未检测到启用中的油猴扩展（已自动关闭 .js 源码页）：</strong><br>当前浏览器尚未安装油猴扩展，或已在扩展管理页中<strong>被关闭禁用</strong>。</div>
      <div>1. 请点击下方复制扩展管理地址粘贴到浏览器地址栏回车，确保 <strong>Tampermonkey（篡改猴）开关已开启</strong>，并打开<strong>「开发者模式」</strong>后再点上方按钮；<br>2. 或点击下方<strong>「下载 .user.js 文件」</strong>，打开油猴「管理面板」直接拖入文件（或在「实用工具 → 从 URL 安装」粘贴链接）。</div>
      <div class="sub-btns">
        <button type="button" id="copy-ext-url-btn" class="btn">复制 chrome://extensions</button>
      </div>
    </div>
    <a id="stay-btn" class="cta cta-stay" href="${stayUrl}">iPhone / iPad Stay 一键唤起导入</a>
    <div class="sub-btns">
      <button type="button" id="copy-btn" class="btn" data-url="${safeScriptUrl}">复制 .user.js 链接</button>
      <a class="btn" href="${dlScriptUrl}" download="agy-plus.user.js">下载 .user.js 文件</a>
      ${safeZipUrl ? `<a class="btn" href="${safeZipUrl}" download="agy-plus-extension.zip">下载电脑扩展 .zip</a>` : ''}
    </div>
  </div>

  <div class="card">
    <h2 class="step-hd"><span class="num">3</span><span>打开远程网页版验证生效</span></h2>
    <p style="margin:0;font-size:13px;color:#d4d4d8">安装完成后，访问 <a class="inline" href="https://antigravity.google.com" target="_blank" rel="noopener">antigravity.google.com</a> 并刷新页面，左下角出现彩色 <strong>AGY+</strong> 按钮即代表中文汉化、排版与配额增强已激活。</p>
  </div>
</div>
<script>
(function(){
  var ua = navigator.userAgent || '';
  if (/MicroMessenger|QQ\\/|AlipayClient|Weibo/i.test(ua)) {
    document.getElementById('wx-tip').style.display = 'block';
  }
  var defTab = /iPhone|iPad|iPod/i.test(ua) ? 'ios' : (/Android/i.test(ua) ? 'android' : 'pc');
  function switchTab(id) {
    document.querySelectorAll('.tab').forEach(function(b){ b.classList.toggle('active', b.dataset.tab === id); });
    document.querySelectorAll('.pane').forEach(function(p){ p.classList.toggle('active', p.dataset.pane === id); });
  }
  switchTab(defTab);
  document.querySelectorAll('.tab').forEach(function(b){
    b.addEventListener('click', function(){ switchTab(b.dataset.tab); });
  });
  function copyText(txt, cb) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(cb).catch(function(){});
    } else {
      var ta = document.createElement('textarea');
      ta.value = txt; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); cb(); } catch(e){}
      ta.remove();
    }
  }
  var extManageUrl = /Edg\//i.test(ua) ? 'edge://extensions' : 'chrome://extensions';
  var copyExtBtn = document.getElementById('copy-ext-url-btn');
  if (copyExtBtn) {
    copyExtBtn.textContent = '复制 ' + extManageUrl + ' 去开启扩展';
    copyExtBtn.addEventListener('click', function(){
      copyText(extManageUrl, function(){
        copyExtBtn.textContent = '已复制 ' + extManageUrl + ' ✓';
        setTimeout(function(){ copyExtBtn.textContent = '复制 ' + extManageUrl + ' 去开启扩展'; }, 2000);
      });
    });
  }
  var installBtn = document.getElementById('install-btn');
  var okBox = document.getElementById('ok-box');
  var diagBox = document.getElementById('diag-box');
  if (installBtn && defTab === 'pc' && /Chrome|Edg\//i.test(ua)) {
    installBtn.addEventListener('click', function(ev){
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
          if (okBox) okBox.style.display = 'block';
          return;
        }
        try {
          var href = String(w.location && w.location.href || '');
          if (href && href !== 'about:blank' && href.indexOf('.user.js') !== -1) {
            if (w.document && w.document.readyState === 'complete') completeTicks++;
            if (completeTicks >= 5 || totalTicks >= 12) {
              clearInterval(timer);
              try { w.close(); } catch(e){}
              if (diagBox) diagBox.style.display = 'flex';
            }
          } else if (totalTicks >= 20) {
            clearInterval(timer);
          }
        } catch (err) {
          clearInterval(timer);
          if (okBox) okBox.style.display = 'block';
        }
      }, 110);
    });
  }
  var copyBtn = document.getElementById('copy-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', function(){
      var u = copyBtn.getAttribute('data-url') || '';
      copyText(u, function(){
        copyBtn.textContent = '已复制链接 ✓';
        setTimeout(function(){ copyBtn.textContent = '复制 .user.js 链接'; }, 1800);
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
