/* HELM 外觀總開關(stage85)。
   native(預設)= 把 HELM 疊上去的外觀層全部關掉,只吃原版 taskboard 底層樣式(index css)。
   關掉的:主題 stage60 css、手機 focus css、uiux80/81/82 樣式、stage83/84 尺寸樣式;並隱藏聖誕裝飾、外觀鈕、手機欄位切換列。
   只是停用樣式,程式與功能(JS)照常、不動資料。
   一行切回現在的外觀:網址加 ?skin=helm(會記住);再切回原版:?skin=native。
   或把下面 DEFAULT 改成 'helm' 後 commit。 */
(function () {
  var DEFAULT = 'native';
  var mode = DEFAULT;
  try {
    var q = /[?&]skin=(helm|native)/.exec(location.search);
    if (q) localStorage.setItem('helm.skin', q[1]);
    var v = localStorage.getItem('helm.skin');
    if (v === 'helm' || v === 'native') mode = v;
  } catch (e) {}
  window.__helmSkin = mode;
  if (mode !== 'native') return;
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
  st.textContent = '[class*=helm-xmas],.helm-theme-fab,.helm-theme-panel,.helm-mobtabs82,.helm-colbar{display:none !important}';
  document.documentElement.appendChild(st);
})();
