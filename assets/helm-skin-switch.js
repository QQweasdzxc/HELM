/* HELM「原生小杜」外觀(stage85)。
   外觀選單(外觀鈕)新增一個「原生小杜」,選了就只吃原版 taskboard 底層樣式(index css),不疊 HELM 外觀層。
   目前預設就是原生小杜;選擇存在每台裝置的 localStorage「helm.theme.v2」(沒存過=原生小杜),在外觀選單可切回 TRON 等。
   原生小杜時被停用的:主題 stage60 css、手機 focus css、uiux80/81/82 樣式、stage83/84 尺寸樣式;
   隱藏手機欄位切換列。只是停用樣式,程式與功能(JS)照常、不動資料。 */
(function () {
  var theme = 'native';
  try { var v = localStorage.getItem('helm.theme.v2'); if (v) theme = v; } catch (e) {}
  window.__helmSkin = theme;
  if (theme !== 'native') return;
  document.documentElement.setAttribute('data-helm-skin', 'native');
  var IDS = { 'helm-uiux80-css': 1, 'helm-uiux81-css': 1, 'helm-uiux82-css': 1, 'helm-board-size83': 1, 'helm-board-size84': 1 };
  var HREFS = ['helm-themes-stage60.css', 'helm-mobile-focus2006.css'];
  function off(n) {
    if (!n || n.nodeType !== 1) return;
    var t = n.tagName;
    if (t === 'LINK' && /stylesheet/i.test(n.rel || '')) {
      var h = n.getAttribute('href') || '';
      for (var i = 0; i < HREFS.length; i++) if (h.indexOf(HREFS[i]) >= 0) { n.media = 'not all'; n.disabled = true; }
    } else if (t === 'STYLE' && IDS[n.id]) { n.media = 'not all'; }
  }
  function scan(root) { var l = root.querySelectorAll ? root.querySelectorAll('style,link[rel=stylesheet]') : []; for (var i = 0; i < l.length; i++) off(l[i]); }
  scan(document);
  new MutationObserver(function (ms) {
    for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) { var n = ms[i].addedNodes[j]; off(n); if (n.nodeType === 1) scan(n); }
  }).observe(document.documentElement, { childList: true, subtree: true });
  var st = document.createElement('style'); st.id = 'helm-native-skin';
  st.textContent = '.helm-mobtabs82,.helm-colbar{display:none !important}'
    + '.helm-theme-fab{background:#fff;color:#374151;border:1px solid #d1d5db;border-radius:8px;font:inherit;font-size:13px;cursor:pointer}'
    + '.helm-theme-panel{position:fixed;width:300px;max-width:calc(100vw - 24px);max-height:70vh;overflow:auto;background:#fff;color:#111827;border:1px solid #d1d5db;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.18);padding:8px}'
    + '.helm-theme-panel h2{margin:4px 8px 8px;font-size:13px;font-weight:600;color:#4b5563}'
    + '.helm-theme-option{display:block;width:100%;text-align:left;background:transparent;color:#111827;border:0;border-radius:8px;padding:8px 10px;cursor:pointer;font:inherit}'
    + '.helm-theme-option:hover{background:#f3f4f6}'
    + '.helm-theme-option b{display:block;font-size:13px;font-weight:600}'
    + '.helm-theme-option span{display:block;font-size:12px;color:#6b7280;margin-top:2px;line-height:1.45}'
    + '.helm-theme-option[aria-pressed=true]{background:#eef2ff;box-shadow:inset 0 0 0 1px #6366f1}'
    + '';
  document.documentElement.appendChild(st);
})();
