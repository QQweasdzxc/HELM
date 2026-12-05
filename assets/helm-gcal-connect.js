/* HELM Google 日曆連結 callback（2026-12）：接收 Supabase Google 授權回來的憑證（URL fragment），
   立刻從網址清除，然後呼叫 worklog-google-sync 的 connect 建立連結。結果不包含任何憑證。 */
(function () {
  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  var FN = SUPA + '/functions/v1/worklog-google-sync';
  var HOME = 'https://qqweasdzxc.github.io/HELM/';
  var out = document.getElementById('result');
  function show(t, bad) { out.textContent = t; out.className = bad ? 'bad' : ''; }
  var hp = new URLSearchParams(location.hash.replace(/^#/, ''));
  var sp = new URLSearchParams(location.search);
  var err = hp.get('error_description') || hp.get('error') || sp.get('error_description') || sp.get('error');
  var at = hp.get('access_token'), rt = hp.get('refresh_token'), pt = hp.get('provider_token'), prt = hp.get('provider_refresh_token');
  history.replaceState(null, '', location.pathname);
  if (err) { show('登入未完成：' + err + '。請回到 HELM 的航行設定重新連結。', true); return; }
  if (!at || !rt || !pt || !prt) { show('沒有取得完整授權。請回到 HELM 的航行設定重新連結，並在 Google 畫面同意日曆權限。', true); return; }
  var sub = '';
  try { sub = JSON.parse(atob(at.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub || ''; } catch (e) { }
  if (!sub) { show('登入資料不完整，請回到 HELM 重試。', true); return; }
  show('正在建立連結…');
  fetch(FN, {
    method: 'POST',
    headers: { apikey: ANON, Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'connect', session: { access_token: at, refresh_token: rt, user: { id: sub } }, googleAccessToken: pt, googleRefreshToken: prt }),
    credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer'
  }).then(function (r) {
    return r.json().catch(function () { return null; }).then(function (j) {
      if (r.ok && j && j.status === 'connected') {
        show('連結完成' + (j.calendarName ? '：' + j.calendarName : '') + '。航行日誌的工時與 Google 日曆現在會自動雙向同步。');
        var a = document.createElement('a'); a.href = HOME; a.textContent = '回到 HELM';
        out.appendChild(document.createTextNode(' ')); out.appendChild(a);
      } else {
        show('連結未完成（' + ((j && j.code) || ('HTTP ' + r.status)) + '）。請回到 HELM 的航行設定重試。', true);
      }
    });
  }).catch(function () { show('網路連線失敗，請回到 HELM 重試。', true); });
})();
