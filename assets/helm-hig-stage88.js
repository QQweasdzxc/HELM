/* HELM stage88 (Apple HIG 掃描, 只改顯示): 航行設定在觸控裝置的點擊區放大到 44px、清除鈕點擊區放大、開關點擊區放大、
   日誌同步列與說明列點擊區、建議卡「+」鈕底部對齊、航行設定新增列不截斷、儲存鈕與下方標題留白、尊重「減少動態效果」。不動資料、邏輯、規則。 */
(function () {
  if (window.__helmHig88) return; window.__helmHig88 = 1;
  var s = document.createElement('style'); s.id = 'helm-hig88-css';
  s.textContent =
    '@media (pointer:coarse){' +
    '#helm-settings .hs-btn,#helm-settings .hs-pk-btn,#helm-settings .hs-fld input[type=text],#helm-settings input[type=text],#helm-settings select{min-height:44px !important;height:44px !important;}' +
    '#helm-settings .hs-btn.hs-del{min-height:44px !important;height:44px !important;}' +
    '#helm-settings .hs-pk-it{min-height:44px !important;}' +
    '#helm-settings .hs-clr{position:absolute;}' +
    '#helm-settings .hs-clr::before{content:"";position:absolute;inset:-13px;}' +
    '#helm-settings .hs-sw{min-height:44px;}' +
    '#helm-settings .hs-sw input::before{content:"";position:absolute;inset:-6px -4px;}' +
    '.hw-page .hw-sync{min-height:44px;}' +
    '.hw-suggestion-help summary{min-height:44px;display:flex;align-items:center;}' +
    '.hw-aside .hw-model-manager{min-height:44px;}' +
    '.hw-mobile-suggestions .hw-suggestion.hw-kb-card>button:not(.hw-kb-iconbtn):not(.hw-kb-drag){min-height:44px;}' +
    '}' +
    '#helm-settings .hs-add input[type=text]{flex:1 1 180px;min-width:150px;}' +
    '#helm-settings .hs-add+.hs-desc{margin-top:16px;}' +
    '.hw-mobile-suggestions .hw-suggestion.hw-kb-card{display:flex;flex-direction:column;}' +
    '.hw-mobile-suggestions .hw-suggestion.hw-kb-card>button:not(.hw-kb-iconbtn):not(.hw-kb-drag){margin-top:auto;}' +
    '@media (prefers-reduced-motion:reduce){' +
    '#helm-settings *,.hs-al,.hs-al-ov{animation-duration:.01ms !important;transition-duration:.01ms !important;}' +
    '}';
  (document.head || document.documentElement).appendChild(s);
})();
