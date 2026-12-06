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
  /* 提醒（不擋下載、不改資料）：本次匯出的月份裡，任務欄（ECP 任務名稱快照）是空的工時。 */
  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  function sess() {
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return null;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!p.sub || !p.exp || p.exp * 1e3 <= Date.now() + 15e3) return null;
      return { t: s.access_token, u: p.sub };
    } catch (e) { return null; }
  }
  function monthOf() {
    var m = /(\d{4})-(\d{2})/.exec(statText());
    return m ? [m[1], m[2]] : null;
  }
  function emptyEcp(ym) {
    var s = sess();
    if (!s || !ym) return Promise.resolve(null);
    var y = +ym[0], mo = +ym[1];
    var from = ym[0] + '-' + ym[1] + '-01';
    var ny = mo === 12 ? y + 1 : y, nm = mo === 12 ? 1 : mo + 1;
    var to = ny + '-' + (nm < 10 ? '0' : '') + nm + '-01';
    var url = SUPA + '/rest/v1/work_entries?user_uuid=eq.' + s.u + '&work_date=gte.' + from + '&work_date=lt.' + to +
      '&status=neq.deleted&deleted_at=is.null&select=work_date,title,ecp_task_name_snapshot,started_at&order=work_date.asc,started_at.asc,id.asc';
    return fetch(url, { headers: { apikey: ANON, Authorization: 'Bearer ' + s.t }, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' })
      .then(function (r) { if (!r.ok) throw new Error('x'); return r.json(); })
      .then(function (rows) {
        if (!Array.isArray(rows)) return null;
        return rows.filter(function (e) { return !String(e.ecp_task_name_snapshot || '').trim(); })
          .map(function (e) { return e.work_date.slice(5).replace('-', '/') + ' ' + (e.title || '（無名稱）'); });
      })
      .catch(function () { return null; });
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
    var warn = document.createElement('p'); warn.className = 'hs-msg hs-err hig91-warn'; warn.style.display = 'none';
    row.appendChild(b); row.appendChild(msg);
    card.appendChild(h2); card.appendChild(d); card.appendChild(stat); card.appendChild(row); card.appendChild(warn);
    b.addEventListener('click', function () {
      var o = origBtn();
      setLine(card);
      if (!o) { msg.className = 'hs-msg hs-err hig91-msg'; msg.textContent = '請先回到「航行日誌」頁，再回來下載。'; return; }
      if (o.disabled) { msg.className = 'hs-msg hs-err hig91-msg'; msg.textContent = '資料讀取中或處理中，請稍後再按。'; return; }
      msg.className = 'hs-msg hig91-msg'; msg.textContent = '產生中…'; b.disabled = true;
      warn.style.display = 'none'; warn.textContent = '';
      emptyEcp(monthOf()).then(function (list) {
        if (list && list.length) {
          warn.textContent = '提醒：這個月有 ' + list.length + ' 筆工時的「任務」欄是空的：' + list.join('、') + '。檔案照常下載，匯入 ECP 前記得補上。';
          warn.style.display = '';
        }
      });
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
