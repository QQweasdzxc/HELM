/* HELM stage90: 航行日誌工時編輯框兩項顯示調整（本人 12/6 08:02 指示）。
   1. 畫面上所有「正式工時」顯示成「工時」（按鈕、儲存後提示、批次提示、批次重疊錯誤訊息，本人 12/6 08:12 確認全面拿掉）。
   2. 一般工時編輯框的「關聯原任務」下拉只從畫面隱藏（display:none）。欄位與狀態仍在，
      已關聯的值、任務卡片自動帶入的關聯、比對與 ECP 月報都照舊。 */
(function () {
  if (window.__helmWl90) return; window.__helmWl90 = 1;
  var st = document.createElement('style');
  st.textContent = 'label[data-hig90-hide]{display:none !important;}';
  (document.head || document.documentElement).appendChild(st);
  var MAP = [['正式工時', '工時'], ['原格式ECP月報', '原格式ECP匯入檔'], ['下載 ECP 月報', '下載 ECP 匯入檔']];
  var queued = false;
  function run() {
    queued = false;
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      var v = n.nodeValue;
      if (!v || v.indexOf('正式工時') < 0) continue;
      for (var i = 0; i < MAP.length; i++) {
        if (v.indexOf(MAP[i][0]) >= 0) { n.nodeValue = v.split(MAP[i][0]).join(MAP[i][1]); break; }
      }
    }
    var ls = document.querySelectorAll('label:not([data-hig90-hide])');
    for (var j = 0; j < ls.length; j++) {
      var f = ls[j].firstChild;
      if (f && f.nodeType === 3 && f.nodeValue === '關聯原任務' && ls[j].querySelector('select')) ls[j].setAttribute('data-hig90-hide', '1');
    }
  }
  function q() { if (!queued) { queued = true; requestAnimationFrame(run); } }
  new MutationObserver(q).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  q();
})();
