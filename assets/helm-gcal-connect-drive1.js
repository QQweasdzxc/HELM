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
  var intent = null;
  try { intent = JSON.parse(sessionStorage.getItem('helm-google-calendar-intent-v2') || 'null'); sessionStorage.removeItem('helm-google-calendar-intent-v2'); } catch (_) {}
  if (err) { show('Google 授權未完成。請回到 HELM 的航行設定重新連結。', true); return; }
  var isDrive = intent && intent.kind === 'drive';
  if (!at || (!isDrive && !rt) || !pt || !prt) { show('沒有取得完整授權。請回到 HELM 的航行設定重新連結。', true); return; }
  var sub = '';
  try { sub = JSON.parse(atob(at.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub || ''; } catch (e) { }
  if (!sub) { show('登入資料不完整，請回到 HELM 重試。', true); return; }
  if (!intent || !Number.isFinite(intent.at) || Date.now() - intent.at > 15 * 60 * 1000 || !['member','captain'].includes(intent.mode)) { show('這次連結已逾時，請回到 HELM 航行設定重新開始。', true); return; }
  if (sub !== intent.owner) { show('這不是目前登入 HELM 的 Google 帳號。請回到航行設定，改用同一個帳號授權。', true); return; }
  if (isDrive) {
    if(intent.mode!=='member'){show('此帳號不能使用這個成員連結流程。',true);return;}
    show('正在確認你的 Google 雲端硬碟授權…');
    fetch(SUPA+'/functions/v1/helm-member-drive?operation=drive-connect',{method:'POST',headers:{apikey:ANON,Authorization:'Bearer '+at,'Content-Type':'application/json'},body:JSON.stringify({expectedOwner:intent.owner,googleAccessToken:pt,googleRefreshToken:prt}),credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'}).then(function(r){return r.json().then(function(j){
      if(!r.ok||j.status!=='connected')throw new Error(j.code||'DRIVE_CONNECTION_UNAVAILABLE');
      show('已連結 Google 雲端硬碟。回到航行設定，即可選擇文件加入知識庫。');var a=document.createElement('a');a.href=HOME;a.textContent='回到 HELM';out.appendChild(document.createTextNode(' '));out.appendChild(a);
    });}).catch(function(){show('無法確認雲端硬碟連結。請回航行設定檢查。',true);});
    return;
  }
  function connect(calendarId) {
    show(calendarId ? '正在連結你選的日曆…' : (intent.mode === 'member' ? '正在讀取你擁有的日曆…' : '正在建立連結…'));
    fetch(FN, {
      method: 'POST',
      headers: { apikey: ANON, Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'connect', connectionMode: intent.mode, expectedOwner: intent.owner, calendarId: calendarId || '', session: { access_token: at, refresh_token: rt, user: { id: sub } }, googleAccessToken: pt, googleRefreshToken: prt }),
      credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer'
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        if (r.ok && j && j.status === 'connected') {
          show('連結完成' + (j.calendarName ? '：' + j.calendarName : '') + '。已開啟雙向同步，首次同步結果可回航行設定查看。');
          var a = document.createElement('a'); a.href = HOME; a.textContent = '回到 HELM';
          out.appendChild(document.createTextNode(' ')); out.appendChild(a);
        } else if (r.ok && j && j.status === 'choose_calendar') {
          var list = Array.isArray(j.calendars) ? j.calendars : [];
          if (!list.length) { show('你還沒有自己擁有的副日曆。請先在 Google 日曆新增一本日曆（例如「HELM 航行日誌」），再回航行設定重新連結。主日曆和別人分享給你的日曆不能選。', true); return; }
          show('請選一本你擁有的日曆，HELM 只會同步你選的這一本：');
          list.forEach(function (c) {
            var b = document.createElement('button');
            b.type = 'button'; b.textContent = c.name || c.id;
            b.style.cssText = 'display:block;width:100%;margin:10px 0;padding:12px;font-size:17px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;cursor:pointer;text-align:left';
            b.addEventListener('click', function () { connect(c.id); });
            out.appendChild(b);
          });
        } else {
          var messages = {
            OWNER_MISMATCH: '請使用目前登入 HELM 的同一個 Google 帳號。',
            MEMBER_SCOPE_REQUIRED: '未取得日曆權限；HELM 沒有讀取或變更任何日曆。請重新連結並同意權限。',
            CALENDAR_FORBIDDEN: '只能選你本人擁有的日曆，主日曆和別人分享的日曆不能選。請回航行設定重新連結。',
            MEMBER_PILOT_REQUIRED: '此帳號尚未開放 Google 日曆連結。',
            CONNECTION_BUSY: '同步正在處理，請稍後從航行設定重新連結。'
          };
          show('連結未完成。' + (j && messages[j.code] || '請回到航行設定確認，已有資料會保留。'), true);
        }
      });
    }).catch(function () { show('網路連線失敗，請回到 HELM 重試。', true); });
  }
  connect('');
})();
