/* HELM stage89: 航行日誌「Google 日曆同步・查看」展開句改成跟實際同步狀態走。
   本人 12/6 06:38 明確授權，僅限此句的顯示。讀取方式與航行設定的 Google 日曆連結卡相同（action: status，只讀）。
   讀取失敗時保留原句，不顯示假的已同步。 */
(function () {
  if (window.__helmGcal89) return; window.__helmGcal89 = 1;
  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  var FN = SUPA + '/functions/v1/worklog-google-sync';
  var cache = null, at = 0, inflight = null;
  function token() {
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return null;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!p.exp || p.exp * 1e3 <= Date.now() + 15e3) return null;
      return s.access_token;
    } catch (e) { return null; }
  }
  function when(x) {
    try { return new Date(x).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return x; }
  }
  function load() {
    if (cache && Date.now() - at < 60000) return Promise.resolve(cache);
    if (inflight) return inflight;
    var t = token();
    if (!t) return Promise.resolve(null);
    inflight = fetch(FN, { method: 'POST', headers: { apikey: ANON, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'status' }), credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' })
      .then(function (r) { if (!r.ok) throw new Error('x'); return r.json(); })
      .then(function (j) { cache = j || {}; at = Date.now(); inflight = null; return cache; })
      .catch(function () { inflight = null; return null; });
    return inflight;
  }
  function textFor(j) {
    if (!j) return null;
    if (j.status === 'connected') {
      var s = 'Google 日曆已連結' + (j.calendarName ? '：' + j.calendarName : '') + (j.lastSyncedAt ? '，最近同步 ' + when(j.lastSyncedAt) : '') + '。';
      if (j.error) s += '最近一次同步有問題：' + j.error;
      return s;
    }
    return 'Google 日曆尚未連結，請到「設定」的 Google 日曆連結卡連結。';
  }
  var busy = false;
  function apply() {
    if (busy) return;
    var p = document.querySelector('.hw-page .hw-sync + p');
    if (!p || p.getAttribute('data-hig89') === '1') return;
    if (p.textContent.indexOf('同步診斷中') < 0) return;
    busy = true;
    load().then(function (j) {
      busy = false;
      var s = textFor(j);
      var q = document.querySelector('.hw-page .hw-sync + p');
      if (s && q && q.textContent.indexOf('同步診斷中') >= 0) { q.textContent = s; q.setAttribute('data-hig89', '1'); }
    });
  }
  new MutationObserver(function () { apply(); }).observe(document.documentElement, { childList: true, subtree: true });
  apply();
})();
