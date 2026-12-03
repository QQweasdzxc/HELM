/* HELM stage72: 多裝置即時同步 方案 A(使用者 12/02 21:54 核准「直接做」)。
   分頁回到前景/視窗聚焦,以及分頁可見時每 45 秒,代點 App 自帶的「↻ 重新讀取」按鈕
   (與使用者手動完全相同的路徑,不碰內部函式)。正在打字、開著對話框/選單、拖曳中略過;
   分頁隱藏時暫停。最長延遲約 45 秒。回滾=index.html 移除本 script 行。 */
(function () {
  if (window.__helmSync72) return; window.__helmSync72 = 1;
  var INTERVAL = 45000, MINGAP = 12000, last = 0;
  function btn() {
    var bs = document.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) {
      if ((bs[i].textContent || '').replace(/\s+/g, '') === '↻重新讀取') return bs[i];
    }
    return null;
  }
  function busy() {
    var a = document.activeElement;
    if (a && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT' || a.isContentEditable)) return true;
    if (document.querySelector('[role="dialog"], dialog[open], .project-dialog, .helm-col-menu')) return true;
    if (document.querySelector('.helm-nav-dragging, .helm-col-drag-src, .is-dragging')) return true;
    return false;
  }
  function tick() {
    var now = Date.now();
    if (document.visibilityState !== 'visible') return 'hidden';
    if (now - last < MINGAP) return 'gap';
    if (busy()) return 'busy';
    var b = btn(); if (!b) return 'nobtn';
    last = now; b.click(); return 'clicked';
  }
  setInterval(tick, INTERVAL);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') tick(); });
  window.addEventListener('focus', tick);
  window.__helmSync72Tick = tick; /* 驗證用 */
})();
