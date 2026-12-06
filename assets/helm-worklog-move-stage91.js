/* HELM stage91: 航行日誌主畫面精簡（本人 12/6 08:45 指示，只藏/搬元素，不動邏輯與資料）。
   1. 主畫面隱藏「月統計＋下載」列與「Google 日曆同步・查看」列（display:none，元件與狀態都還在）。
   2. 航行設定頁新增「ECP 匯入檔」卡：顯示所選月份統計，按鈕只是替那顆隱藏的原下載鈕點一下，
      產生檔案的程式、月份判斷、錯誤訊息全部沿用原本的，不另寫一套。
   3. Google 日曆同步狀態已在航行設定的「Google 日曆連結」卡，不重複放。 */
(function () {
  if (window.__helmMove91) return; window.__helmMove91 = 1;
  var st = document.createElement('style');
  st.textContent =
    '.hw-page .hw-month-tools,.hw-page .hw-monthline,.hw-page .hw-sync,.hw-page .hw-sync + p{display:none !important;}' +
    '#hig91-ecp .hs-msg{min-height:0;}';
  (document.head || document.documentElement).appendChild(st);

  function origBtn() {
    var bs = document.querySelectorAll('.hw-page .hw-monthline button');
    for (var i = 0; i < bs.length; i++) if ((bs[i].textContent || '').indexOf('下載 ECP') >= 0) return bs[i];
    return null;
  }
  function statText() {
    var m = document.querySelector('.hw-page .hw-monthline > span');
    return m ? m.textContent.trim() : '';
  }
  function setLine(card) {
    var s = statText();
    card.querySelector('.hig91-stat').textContent = s ? ('目前所選月份：' + s) : '請先回到「航行日誌」頁，再回來下載。';
  }
  function buildCard() {
    var card = document.createElement('section');
    card.className = 'hs-card'; card.id = 'hig91-ecp';
    var h2 = document.createElement('h2'); h2.textContent = 'ECP 匯入檔';
    var d = document.createElement('p'); d.className = 'hs-desc';
    d.textContent = '下載航行日誌的 ECP 匯入檔（原格式）。月份跟著航行日誌上選的日期走，一個月用一次即可。';
    var stat = document.createElement('p'); stat.className = 'hs-desc hig91-stat';
    var row = document.createElement('div'); row.className = 'hs-add';
    var b = document.createElement('button'); b.type = 'button'; b.className = 'hs-btn hs-go hw-primary'; b.textContent = '下載 ECP 匯入檔';
    var msg = document.createElement('p'); msg.className = 'hs-msg hig91-msg';
    row.appendChild(b); row.appendChild(msg);
    card.appendChild(h2); card.appendChild(d); card.appendChild(stat); card.appendChild(row);
    b.addEventListener('click', function () {
      var o = origBtn();
      setLine(card);
      if (!o) { msg.className = 'hs-msg hs-err hig91-msg'; msg.textContent = '請先回到「航行日誌」頁，再回來下載。'; return; }
      if (o.disabled) { msg.className = 'hs-msg hs-err hig91-msg'; msg.textContent = '資料讀取中或處理中，請稍後再按。'; return; }
      msg.className = 'hs-msg hig91-msg'; msg.textContent = '產生中…'; b.disabled = true;
      o.click();
      var t0 = Date.now(), seenBusy = false;
      (function poll() {
        var oo = origBtn();
        if (oo && oo.disabled) seenBusy = true;
        if ((seenBusy && oo && !oo.disabled) || Date.now() - t0 > 20000 || !oo) {
          b.disabled = false;
          var er = document.querySelector('.hw-page .hw-error'), nt = document.querySelector('.hw-page .hw-notice');
          if (er && er.textContent.trim()) { msg.className = 'hs-msg hs-err hig91-msg'; msg.textContent = er.textContent.trim(); }
          else { msg.className = 'hs-msg hig91-msg'; msg.textContent = (nt && nt.textContent.trim()) || '已送出下載。'; }
          return;
        }
        setTimeout(poll, 300);
      })();
    });
    return card;
  }
  var queued = false;
  function run() {
    queued = false;
    var r = document.getElementById('helm-settings');
    if (!r) return;
    var ex = r.querySelector('#hig91-ecp');
    if (ex) { if (!ex.querySelector('.hig91-msg').textContent) setLine(ex); return; }
    var hs = r.querySelectorAll('h2'), ecp = null;
    for (var i = 0; i < hs.length; i++) if (hs[i].textContent.trim() === 'ECP 設定') { ecp = hs[i].closest('section'); break; }
    if (!ecp || !ecp.parentElement) return;
    var c = buildCard(); setLine(c);
    ecp.parentElement.insertBefore(c, ecp.nextSibling);
  }
  function q() { if (!queued) { queued = true; requestAnimationFrame(run); } }
  new MutationObserver(q).observe(document.documentElement, { childList: true, subtree: true });
  q();
})();
