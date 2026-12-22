/* HELM stage88: retained touch targets, suggestion cards, and board navigation. */
(function () {
  if (window.__helmHig88) return; window.__helmHig88 = 1;
  var s = document.createElement('style'); s.id = 'helm-hig88-css';
  s.textContent =
    '@media (pointer:coarse){' +
    '.hw-suggestion-help summary{min-height:44px;display:flex;align-items:center;}' +
    '.hw-aside .hw-model-manager{min-height:44px;}' +
    '.hw-mobile-suggestions .hw-suggestion.hw-kb-card>button:not(.hw-kb-iconbtn):not(.hw-kb-drag){min-height:44px;}' +
    '}' +
    '.hw-mobile-suggestions .hw-suggestion.hw-kb-card{display:flex;flex-direction:column;}' +
    '.hw-mobile-suggestions .hw-suggestion.hw-kb-card>button:not(.hw-kb-iconbtn):not(.hw-kb-drag){margin-top:auto;}' +
    '@media (max-width:760px){' +
    '.hw-mobile-suggestions:has(.hw-kb-card){grid-template-columns:repeat(2,minmax(0,1fr)) !important;gap:8px !important;}' +
    '.hw-mobile-suggestions .hw-suggestion.hw-kb-card{padding:30px 8px 8px !important;}' +
    '.hw-mobile-suggestions .hw-suggestion.hw-kb-card b{font-size:14px !important;line-height:1.4 !important;}' +
    '.hw-mobile-suggestions .hw-suggestion.hw-kb-card small{font-size:12px !important;}' +
    '.view-tabs{-webkit-mask-image:linear-gradient(to right,#000 88%,transparent);mask-image:linear-gradient(to right,#000 88%,transparent);}' +
    '.view-tabs>*{flex:0 0 auto;}' +
    '}' +
    '.view-tab:focus-visible,.toolbar-tools button:focus-visible{outline:2px solid #0a84ff;outline-offset:2px;}' +
    '@media (pointer:coarse){' +
    '.toolbar-tools button{position:relative;}' +
    '.toolbar-tools button::after{content:"";position:absolute;inset:-5px -2px;}' +
    '}';
  (document.head || document.documentElement).appendChild(s);
})();

/* 2026-12-22 實機影片修正:目前畫面只有一個選中、導航推開不覆蓋、WORKLOG 中文。
   點左欄功能=功能頁,點專案/全部任務=看板頁;選中樣式只亮目前那一個,
   舵台輿圖百分比欄也靠這個標記只在看板頁出現。 */
(function () {
  if (window.__helmCurrentView) return; window.__helmCurrentView = 1;
  var css = document.createElement('style'); css.id = 'helm-current-view-css';
  css.textContent =
    /* 功能頁時專案列不亮;看板頁時功能列不亮(舊 aria-current 殘留不算數) */
    'html[data-helm-current-view="feature"] aside.tf-nav .helm-project-link[aria-current="page"]{background:transparent !important;color:inherit !important;box-shadow:none !important;font-weight:400 !important;}' +
    'html[data-helm-current-view="board"] aside.tf-nav .helm-fn[aria-current="page"],html[data-helm-current-view="board"] aside.tf-nav a.helm-erpnext-entry[aria-current="page"]{background:transparent !important;color:inherit !important;box-shadow:none !important;font-weight:400 !important;}' +
    /* 手機導航打開推開內容,不覆蓋:內容右移導航寬,固定式功能頁同步右移 */
    '@media (max-width:760px){' +
    'body{transition:padding-left .2s ease;}' +
    'html:has(.tf-sb-root:not(.tf-nav-closed)) body{padding-left:min(188px,calc(100vw - 64px));overflow-x:hidden;}' +
    'html:has(.tf-sb-root:not(.tf-nav-closed)) .tf-sb-root{width:100vw;}' +
    'html:has(.tf-sb-root:not(.tf-nav-closed)) [id$="-overlay"]{left:min(188px,calc(100vw - 64px)) !important;}' +
    '}';
  (document.head || document.documentElement).appendChild(css);

  function setView(v) { document.documentElement.dataset.helmCurrentView = v; }
  document.addEventListener('click', function (e) {
    var nav = e.target.closest && e.target.closest('aside.tf-nav');
    if (!nav) return;
    if (e.target.closest('.helm-project-link')) { setView('board'); return; }
    var btn = e.target.closest('button, a');
    if (!btn || btn.closest('.helm-projects summary') || btn.classList.contains('helm-project-grip')) return;
    var label = (btn.textContent || '').trim();
    if (label.indexOf('全部任務') >= 0) { setView('board'); return; }
    if (btn.classList.contains('helm-fn') || btn.classList.contains('helm-erpnext-entry') ||
        btn.classList.contains('helm-nav-settings') || /同舟名錄|千帆名錄|海門望潮|天眼鑑庫|司庫總賬|空橋|小水手|航行日誌|航行設定|靠港與船員|艦長大小事/.test(label)) {
      setView('feature');
    }
  }, true);

  /* WORKLOG 英文外洩改中文(航行日誌頁首) */
  function fixWorklog() {
    var els = document.querySelectorAll('.hw-heading p, .helm-eyebrow');
    for (var i = 0; i < els.length; i++) {
      if ((els[i].textContent || '').trim() === 'HELM · WORKLOG') els[i].textContent = 'HELM · 航行日誌';
    }
  }
  var timer = null;
  new MutationObserver(function () {
    if (timer) return;
    timer = setTimeout(function () { timer = null; fixWorklog(); }, 200);
  }).observe(document.documentElement, { childList: true, subtree: true });
  fixWorklog();
})();
