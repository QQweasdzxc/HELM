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
    '.view-tab{font-size:12px !important;}' +
    '.view-tab:focus-visible,.toolbar-tools button:focus-visible{outline:2px solid #0a84ff;outline-offset:2px;}' +
    '@media (pointer:coarse){' +
    '.toolbar-tools button{position:relative;}' +
    '.toolbar-tools button::after{content:"";position:absolute;inset:-5px -2px;}' +
    '}';
  (document.head || document.documentElement).appendChild(s);
})();
