// Host detection & web (browser / mobile) compatibility shim.
// Desktop Electron: no-op. Web build (`antigravity.static.usercontent.goog` iframe) enforces
// Trusted Types (`require-trusted-types-for 'script'`), which blocks every raw `innerHTML`
// assignment in later modules. In web mode only, register a minimal-sanitizing `default`
// policy (HTML only, never scripts / script URLs) when the host has not defined one.
ctx.hostMode =
  (window.__AGYPLUS_BOOTSTRAP__ || {}).hostMode === 'web' ||
  /(^|\.)usercontent\.goog$/i.test(location.hostname)
    ? 'web'
    : 'electron';

if (document.documentElement) {
  document.documentElement.setAttribute('data-agyplus-host', ctx.hostMode);
}

ctx.isWebHost = function isWebHost() {
  return ctx.hostMode === 'web';
};

function agyplusTrustedTypesEnforced() {
  if (!window.trustedTypes) return false;
  try {
    document.createElement('template').innerHTML = '<i></i>';
    return false;
  } catch {
    return true;
  }
}

function agyplusSanitizeHtml(input) {
  return String(input)
    .replace(/<\s*(script|iframe|object|embed)\b[\s\S]*?(<\s*\/\s*\1\s*>|$)/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src|xlink:href)\s*=\s*(["']?)\s*javascript:/gi, '$1=$2#');
}

if (ctx.hostMode === 'web' && !window.__AGYPLUS_TT_DEFAULT__ && agyplusTrustedTypesEnforced()) {
  try {
    if (!window.trustedTypes.defaultPolicy) {
      window.__AGYPLUS_TT_DEFAULT__ = window.trustedTypes.createPolicy('default', {
        createHTML: agyplusSanitizeHtml
      });
    }
  } catch (err) {
    console.warn('[AGY+] Trusted Types default policy unavailable:', err && err.message);
  }
}
