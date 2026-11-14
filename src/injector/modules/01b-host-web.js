// Web host adjustments applied right after state hydration (01-state.js).
// 1. No local bridge exists in browser / mobile sessions: disable settings POSTs to 127.0.0.1
//    (custom prompt channel already falls back to a direct renderer fetch).
// 2. Narrow touch screens: the 712px two-column AGY+ modal collapses into a near-fullscreen
//    sheet with a horizontal tab strip on top (inline drag positions are overridden).
if (ctx.hostMode === 'web' && ctx.state) {
  ctx.state.bridgePort = 0;

  const MODAL = 'html[data-agyplus-host="web"] [data-agyplus-ext="settings-modal"]';
  const css = `
@media (max-width: 640px) {
  ${MODAL} .agy-dialog {
    left: 8px !important;
    right: 8px !important;
    top: calc(env(safe-area-inset-top, 0px) + 44px) !important;
    width: calc(100vw - 16px) !important;
    height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 60px) !important;
    max-width: none !important;
    max-height: none !important;
    transform: none !important;
  }
  ${MODAL} .agy-dialog > .flex-1 { flex-direction: column !important; }
  ${MODAL} [data-agyplus-role="modal-sidebar"] {
    width: 100% !important;
    min-width: 0 !important;
    max-width: none !important;
    flex: 0 0 auto !important;
    height: auto !important;
    cursor: default !important;
  }
  ${MODAL} [data-agyplus-role="modal-sidebar"] > div {
    flex-direction: row !important;
    align-items: center !important;
    gap: 4px !important;
    padding: 18px 48px 8px 8px !important;
    overflow-x: auto !important;
    overflow-y: hidden !important;
    scrollbar-width: none;
  }
  ${MODAL} [data-agyplus-role="modal-sidebar"] > div > * { flex: 0 0 auto !important; width: auto !important; }
  ${MODAL} [data-agyplus-role="modal-sidebar"] button { white-space: nowrap !important; }
  ${MODAL} [data-agyplus-role="nav-items"] { flex-direction: row !important; gap: 2px !important; }
  ${MODAL} [data-agyplus-role="nav-items"] > * { margin-left: 0 !important; margin-right: 0 !important; }
  ${MODAL} [data-agyplus-role="body"] div[class~="py-2.5"][class~="justify-between"] {
    flex-wrap: wrap !important;
    row-gap: 8px !important;
  }
  ${MODAL} [data-agyplus-role="body"] div[class~="py-2.5"][class~="justify-between"] > div:first-child {
    flex: 1 0 auto !important;
    min-width: fit-content !important;
  }
  ${MODAL} [data-agyplus-role="body"] div[class~="py-2.5"][class~="justify-between"] > div:last-child {
    margin-left: auto !important;
    max-width: 100% !important;
  }
  ${MODAL} .agy-dialog > .flex-1 > .bg-border {
    width: 100% !important;
    height: 1px !important;
    flex: 0 0 1px !important;
  }
  ${MODAL} [data-agyplus-role="modal-right-pane"] {
    width: 100% !important;
    flex: 1 1 auto !important;
    min-height: 0 !important;
  }
  ${MODAL} [data-agyplus-role="drag-bar"] { display: none !important; }
}`;

  const style = document.createElement('style');
  style.setAttribute('data-agyplus-ext', 'web-compat-style');
  style.textContent = css;
  (document.head || document.documentElement).appendChild(style);
}
