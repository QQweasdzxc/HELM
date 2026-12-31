/* 海門望潮(2026-12-22 重做;2026-12-25 融合第4批改吃 helm-core token、監看登記註冊表,畫面行為不動):總覽/投資/應收/訂閱與現額/發票五分頁,全內建不跳外站。
   投資:內嵌原股票網站 stock-dashboard.qq1025.workers.dev 完整功能,不另開新頁。
   發票:POST /functions/v1/helm-invoice-bridge {action:'read'},前端依 winning 號碼自動對獎。
   載具 CSV 匯入(2026-12-31):瀏覽器本機解析(UTF-8/Big5),原始檔不上傳雲端;解析後的發票只存這台裝置(localStorage,依帳號分開),與 Gmail 資料依發票號碼去重合併並標來源。
   後端串接保留(海門 helm_issue_amounts_v1/investment_*;任務卡 helm_task_amounts_v1,gate 分開),舊8支封存assets/archive/sea/。 */
(function () {
  if (window.__helmInvest) return; window.__helmInvest = 1;
  var SB = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  var seaNavStyle = null;
  function markSeaCurrent(button){
    if (!seaNavStyle || seaNavStyle.background === 'rgba(0, 0, 0, 0)') {
      var selected = Array.prototype.find.call(document.querySelectorAll('aside.tf-nav button[aria-current="page"], aside.tf-nav button.active'), function(b){ return b !== button && b.textContent.indexOf('海門望潮') < 0; });
      if (selected) { var cs = getComputedStyle(selected); if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)') seaNavStyle = {background:cs.backgroundColor, image:cs.backgroundImage, color:cs.color, shadow:cs.boxShadow, weight:cs.fontWeight}; }
    }
    if (!seaNavStyle) {
      var theme = document.documentElement.getAttribute('data-helm-theme');
      seaNavStyle = theme === 'hig-dark' ? {background:'rgba(10, 132, 255, 0.2)', image:'none', color:'rgb(10, 132, 255)', shadow:'none', weight:'650'}
        : theme === 'christmas' ? {background:'rgba(227, 179, 65, 0.18)', image:'none', color:'rgb(227, 179, 65)', shadow:'none', weight:'650'}
        : {background:'rgba(0, 102, 204, 0.133)', image:'none', color:'rgb(15, 104, 119)', shadow:'none', weight:'650'};
    }
    if (!button.hasAttribute('data-helm-invest-current')) button.setAttribute('data-helm-invest-current', ''); if (button.getAttribute('aria-current') !== 'page') button.setAttribute('aria-current', 'page');
    if (button.style.getPropertyValue('background-color') !== seaNavStyle.background) button.style.setProperty('background-color', seaNavStyle.background, 'important');
    if (button.style.getPropertyValue('background-image') !== seaNavStyle.image) button.style.setProperty('background-image', seaNavStyle.image, 'important');
    if (button.style.getPropertyValue('color') !== seaNavStyle.color) button.style.setProperty('color', seaNavStyle.color, 'important');
    if (button.style.getPropertyValue('box-shadow') !== seaNavStyle.shadow) button.style.setProperty('box-shadow', seaNavStyle.shadow, 'important');
    if (button.style.getPropertyValue('font-weight') !== seaNavStyle.weight) button.style.setProperty('font-weight', seaNavStyle.weight, 'important');
  }
  function esc(v){ return String(v==null?'':v).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function fmt(n, d){ if (n==null || n==='' || isNaN(Number(n))) return '—'; return Number(n).toLocaleString('zh-TW', {maximumFractionDigits: d==null?2:d}); }
  function fmtAmt(n){ if (n==null || n==='' || isNaN(Number(n))) return '—'; var v=Number(n); var dec = Math.abs(v % 1) > 0.0000001; return v.toLocaleString('zh-TW', {minimumFractionDigits: dec?2:0, maximumFractionDigits: dec?2:0}); }
  async function accessToken() {
    /* The main app owns, refreshes and stores the login. This file keeps no private session and never refreshes. */
    try { if (typeof window.__helmAccessToken === 'function') { var t = await window.__helmAccessToken(); if (t) return t; } } catch (e) {}
    return '';
  }
  function readSignal(ms){ return (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? AbortSignal.timeout(ms) : undefined; }
  async function q(path){
    var tok = await accessToken();
    var r;
    try { r = await fetch(SB + '/rest/v1/' + path, {headers:{apikey:ANON, Authorization:'Bearer '+(tok||ANON)}, signal: readSignal(12000)}); }
    catch (e) { throw new Error(e && e.name === 'TimeoutError' ? '讀取逾時（12 秒），請稍後再試。' : '連不上服務，請檢查網路後再試。'); }
    if (r.status === 401 || r.status === 403) throw new Error('登入授權已過期，請開啟一次舊站或重新登入後再試。');
    if (!r.ok) throw new Error('讀取失敗（HTTP ' + r.status + '）');
    return r.json();
  }

  async function rest(path, method, payload){
    var tok = await accessToken();
    var opt = {method:method, headers:{apikey:ANON, Authorization:'Bearer '+(tok||ANON), 'Content-Type':'application/json', Prefer:'return=representation'}};
    if (payload !== undefined) opt.body = JSON.stringify(payload);
    var r = await fetch(SB + '/rest/v1/' + path, opt);
    if (r.status === 401 || r.status === 403) throw new Error('登入授權已過期，請開啟一次舊站或重新登入後再試。');
    if (!r.ok) { var t = await r.text(); throw new Error('寫入失敗（HTTP ' + r.status + '）' + t.slice(0,120)); }
    var txt = await r.text();
    return txt ? JSON.parse(txt) : null;
  }
  async function rpc(name, payload, timeoutMs){
    var tok = await accessToken();
    var opt = {method:'POST', headers:{apikey:ANON, Authorization:'Bearer '+(tok||ANON), 'Content-Type':'application/json'}, body:JSON.stringify(payload||{})};
    if (timeoutMs) opt.signal = readSignal(timeoutMs);
    var r;
    try { r = await fetch(SB + '/rest/v1/rpc/' + name, opt); }
    catch (e) { if (timeoutMs) throw new Error(e && e.name === 'TimeoutError' ? '讀取逾時（12 秒），請稍後再試。' : '連不上服務，請檢查網路後再試。'); throw e; }
    if (!r.ok) { var t = await r.text(); throw new Error('操作失敗（HTTP ' + r.status + '）' + t.slice(0,120)); }
    return r.json();
  }
  window.__helmInvestRpc = rpc;

  // Mounted cards share the latest read, whether it came from the board or the 應收 tab.
  var boardAmounts = new Map();
  var boardAmountRequest;
  var seaAmountRequest;
  var boardAmountStatus = 'loading';
  var boardAmountListeners = new Set();

  function publishBoardAmountStatus(status){
    boardAmountStatus = status;
    boardAmountListeners.forEach(function(listener){ listener(); });
  }

  /* 任務卡金額與海門應收 gate 分開:看板走 helm_task_amounts_v1(board+projects),
     海門走 helm_issue_amounts_v1(investment)。關海門不擋任務卡,關專案不擋海門。
     兩邊資料同源,成功讀取都更新共用快取;請求與失敗狀態分開,不互相污染。 */
  function readAmounts(source, syncTable){
    var isSea = source === 'sea';
    var request = rpc(isSea ? 'helm_issue_amounts_v1' : 'helm_task_amounts_v1', {}).then(function(rows){
      if (!Array.isArray(rows)) throw new Error('讀取失敗');
      return rows;
    });
    if (isSea) seaAmountRequest = request; else boardAmountRequest = request;
    if (!isSea) publishBoardAmountStatus('loading');
    request.then(function(rows){
      if (isSea ? request !== seaAmountRequest : request !== boardAmountRequest) return;
      boardAmounts = new Map(rows.map(function(row){
        return [String(row.id), Object.assign({}, row)];
      }));
      if (!isSea) publishBoardAmountStatus('ready');
      if (syncTable) syncTaskAmountTable(rows);
    }, function(){
      if (isSea) { if (request === seaAmountRequest) seaAmountRequest = null; return; }
      if (request !== boardAmountRequest) return;
      boardAmountRequest = null;
      publishBoardAmountStatus('error');
    });
    return request;
  }
  function readBoardAmounts(syncTable){ return readAmounts('task', syncTable); }
  function readSeaAmounts(){ return readAmounts('sea', false); }

  function loadBoardAmounts(){
    if (!boardAmountRequest) readBoardAmounts();
  }

  function displayKind(kind){
    return kind === '代墊' ? '應收' : kind;
  }

  window.__helmBoardAmounts = {
    displayKind: displayKind,
    get: function(id){ return boardAmounts.get(String(id)); },
    status: function(){ return boardAmountStatus; },
    clear: function(){
      boardAmountRequest = null;
      seaAmountRequest = null;
      boardAmounts.clear();
      publishBoardAmountStatus('loading');
    },
    refresh: function(){
      // Resolves rows, or null on read failure; never rejects, so existing
      // fire-and-forget callers keep working.
      if (boardAmountListeners.size) { boardAmountRequest = null; return readBoardAmounts(true).catch(function(){ return null; }); }
      if (investRoot?.querySelector('[data-hi-tcamt]')) { seaAmountRequest = null; return readAmounts('sea', true).catch(function(){ return null; }); }
      boardAmountRequest = null;
      publishBoardAmountStatus('loading');
      return Promise.resolve([]);
    },
    subscribe: function(listener){
      boardAmountListeners.add(listener);
      loadBoardAmounts();
      return function(){ boardAmountListeners.delete(listener); };
    }
  };

  function todayTW(){ return new Date().toLocaleDateString('en-CA', {timeZone:'Asia/Taipei'}); }
  function daysUntil(dateStr){ var t = todayTW(); return Math.round((new Date(dateStr+'T00:00:00') - new Date(t+'T00:00:00')) / 86400000); }
  function addMonths(dateStr, n){
    var p = dateStr.split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1 + n, Number(p[2]));
    if (d.getDate() < Number(p[2])) d.setDate(0);
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  }

  function card(label, value, note){
    return '<div class="hi-card"><small>'+esc(label)+'</small><b>'+esc(value)+'</b>'+(note?'<span>'+esc(note)+'</span>':'')+'</div>';
  }
  function table(heads, rows, cls){
    return '<div class="hi-table-wrap'+(cls?' '+cls+'-wrap':'')+'"><table class="hi-table'+(cls?' '+cls:'')+'"><thead><tr>'+heads.map(function(h){return '<th>'+esc(h)+'</th>';}).join('')+'</tr></thead><tbody>'+
      (rows.length ? rows.join('') : '<tr><td colspan="'+heads.length+'" class="hi-empty">目前沒有資料</td></tr>') +
      '</tbody></table></div>';
  }
  function moneyByCurrency(map){ var ks = Object.keys(map); if (!ks.length) return '—'; return ks.map(function(k){ return fmt(map[k],0)+' '+k; }).join(' · '); }

  async function loadReceivables(root){
    var status = root.querySelector('[data-hi-status]');
    if (hiQuiet && root.querySelector('#hi-recv') && root.querySelector('[data-hi-tcamt]')) {
      status.textContent = '已更新 · ' + new Date().toLocaleTimeString('zh-TW', {hour:'2-digit', minute:'2-digit'});
      await tcLoad(root);
      return;
    }
    root.querySelector('[data-hi-main]').innerHTML =
      '<h3 id="hi-recv" style="margin:4px 0 6px;font-size:17px;font-weight:600;letter-spacing:.01em;">應收</h3>'+
      '<div class="hi-note" style="color:var(--helm-text-3);opacity:1;">員工代墊、公司還錢。代墊綁任務卡填金額才進應收；公司 email 通知發放後，對好金額在這裡勾已收。發票彙總在「發票」分頁。</div>'+
      '<div data-hi-tcamt><p class="hi-status">讀取中…</p></div>';
    status.textContent = '已更新 · ' + new Date().toLocaleTimeString('zh-TW', {hour:'2-digit', minute:'2-digit'});
    tcLoad(root);
  }

  /* ---- 任務卡金額 (stage93: merged from helm-receivables-stage53b; same RPCs, same sidecar table) ---- */
  var TC = {tasks:[], only:true, unrecv:false, mode:'all', filter:'', busy:false};
  function tcReceived(x){ var r = Number(x.received_amount); return Number.isFinite(r) && r > 0 ? r : 0; }
  function tcRemaining(x){ var a = Number(x.amount); if (!Number.isFinite(a)) return 0; return Math.max(a - tcReceived(x), 0); }
  function tcRecvDate(x){ return x.received_at ? String(x.received_at).slice(0, 10) : ''; }
  var TC_KINDS = ['應收']; /* 員工思維:只有應收(代墊),沒有要付的;既有該類資料不刪,只是不進海門 */
  var TC_STATUS = {backlog:'Backlog', todo:'To do', in_progress:'In progress', in_review:'In review', blocked:'Blocked', done:'完成', cancelled:'已取消'};
  async function tcLoad(root){
    var box = root.querySelector('[data-hi-tcamt]');
    if (!box) return;
    try {
      TC.tasks = await readSeaAmounts();
      TC.msg = '';
    } catch (e) {
      TC.tasks = [];
      TC.msg = e.message || '讀取失敗';
    }
    tcPaint(root);
  }
  function syncTaskAmountTable(rows){
    var root = investRoot;
    var box = root?.querySelector('[data-hi-tcamt]');
    if (!box || !Array.isArray(rows) || !box.querySelector('table')) return;
    var keys = ['id', 'number', 'title', 'status', 'project_title', 'amount', 'amount_kind', 'received_amount', 'received_at'];
    if (rows.length === TC.tasks.length && rows.every(function(row, index){
      var old = TC.tasks[index];
      return keys.every(function(key){ return old[key] === row[key]; });
    })) return;

    // The table is read-only. The search and filters already live in TC.
    var scroll = box.querySelector('table').parentElement.scrollTop;
    var filter = box.querySelector('[data-f=filter]');
    var caret = document.activeElement === filter && filter
      ? [filter.selectionStart, filter.selectionEnd] : null;
    TC.tasks = rows;
    tcPaint(root);
    box.querySelector('table').parentElement.scrollTop = scroll;
    if (caret) {
      var nextFilter = box.querySelector('[data-f=filter]');
      nextFilter.focus({preventScroll:true});
      nextFilter.setSelectionRange(caret[0], caret[1]);
    }
  }
  function tcStatusLabel(v){
    if (TC_STATUS[v]) return TC_STATUS[v];
    if (!v || /^[a-z0-9_]{16,}$/i.test(String(v))) return '';
    return v;
  }
  function tcRow(x){
    var label = 'TQ-' + (x.number == null ? '?' : x.number) + ' · ' + (x.title || '(無標題)');
    var kind = displayKind(x.amount_kind);
    var closed = kind === '應收' && Number(x.amount) > 0 && tcRemaining(x) <= 0;
    var sub = [tcStatusLabel(x.status), x.project_title || ''].filter(Boolean).join(' · ');
    var amtCell = x.amount == null
      ? '<td style="padding:10px 6px;text-align:right;color:var(--helm-text-3);font-size:13px;white-space:nowrap;">—</td>'
      : '<td class="tc-num" style="padding:10px 6px;text-align:right;font-size:13px;white-space:nowrap;color:' + (closed ? 'var(--helm-text-3)' : 'var(--helm-text)') + ';">' + esc(fmt(x.amount)) + '</td>';
    var kindCell = closed
      ? '<td style="padding:10px 4px;"><span class="tc-badge tc-badge-done">已收' + (tcRecvDate(x) ? '<br>' + esc(tcRecvDate(x).slice(5)) : '') + '</span></td>'
      : '<td style="padding:10px 4px;white-space:nowrap;color:var(--helm-text);font-size:12px;">' + '未收' + '</td>';
    var overdue = kind==='應收' && tcRemaining(x)>0 && x.created_at && (Date.now()-new Date(x.created_at).getTime())>30*86400000;
    var acts = overdue ? '<span style="color:var(--helm-sea-overdue);font-weight:700;">逾30天未收</span> ' : '';
    if (x.entry_id && kind === '應收' && tcRemaining(x) > 0) acts += '<button type="button" data-f="receipt" data-entry="' + esc(x.entry_id) + '" style="min-height:44px;padding:8px 12px;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer;border:0;background:var(--helm-success);color:var(--helm-on-accent);">勾已收</button> ';
    if (x.amount != null) acts += '<button type="button" data-f="add-entry" data-issue="' + esc(x.id) + '" style="min-height:44px;padding:8px 12px;border-radius:10px;font-size:14px;cursor:pointer;background:none;border:2px solid var(--helm-accent);color:var(--helm-text);">＋再加一筆代墊</button>';
    return '<tr data-id="' + esc(x.id) + '" style="border-top:1px solid rgba(24,224,255,.08);">' +
      '<td style="padding:10px 8px;color:var(--helm-text);font-size:13px;line-height:1.4;overflow-wrap:anywhere;">' + esc(label) +
        '<div style="color:var(--helm-text-3);font-size:12px;margin-top:2px;">' + esc(sub) + '</div>' +
        (acts ? '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;">' + acts + '</div>' : '') + '</td>' +
      amtCell + kindCell +
    '</tr>';
  }
  function tcStat(label, value, color){
    return '<div style="flex:1 1 100px;background:var(--helm-surface-muted);border:1px solid rgba(24,224,255,.25);border-radius:10px;padding:8px 10px;">' +
      '<div style="color:var(--helm-text-3);font-size:12px;">' + esc(label) + '</div>' +
      '<div class="tc-num" style="color:' + color + ';font-size:16px;font-weight:600;">' + esc(value) + '</div></div>';
  }
  function tcPaint(root){
    if (hiDefer('invest', function(){ tcPaint(root); })) return;
    var box = root.querySelector('[data-hi-tcamt]');
    if (!box) return;
    var t = {未收:0, 已收:0};
    TC.tasks.forEach(function(x){
      var kind = displayKind(x.amount_kind);
      if (x.amount == null || !TC_KINDS.includes(kind)) return;
      t.未收 += tcRemaining(x); t.已收 += tcReceived(x);
    });
    var ft = TC.filter.trim().toLowerCase();
    var rows = TC.tasks.filter(function(x){
      if (TC.only && x.amount == null) return false;
      var kind2 = displayKind(x.amount_kind);
      if (kind2 !== '應收') return false;
      if (TC.mode === 'unrecv' && !(kind2 === '應收' && tcRemaining(x) > 0)) return false;
      if (TC.mode === 'recv' && !(kind2 === '應收' && Number(x.amount) > 0 && tcRemaining(x) <= 0)) return false;
      if (ft) {
        var hay = ('tq-' + (x.number||'') + ' ' + (x.title||'') + ' ' + (x.project_title||'')).toLowerCase();
        if (hay.indexOf(ft) < 0) return false;
      }
      return true;
    });
    box.innerHTML =
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px;">' +
        tcStat('未收合計', fmt(t.未收), 'var(--accent)') +
        tcStat('已收合計', fmt(t.已收), 'var(--success)') +
      '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">' +
        [['all','全部'],['unrecv','只看未收'],['recv','已收完']].map(function(m){ return '<button type="button" data-f="mode" data-mode="'+m[0]+'" style="min-height:44px;padding:8px 14px;border-radius:10px;font-size:15px;font-weight:600;cursor:pointer;border:2px solid var(--helm-accent);'+(TC.mode===m[0]?'background:var(--helm-accent);color:var(--helm-on-accent);':'background:none;color:var(--helm-text);')+'">'+m[1]+'</button>'; }).join('') +
        '<button type="button" data-f="reload" style="min-height:44px;padding:8px 14px;border-radius:10px;font-size:15px;cursor:pointer;background:none;border:1px solid rgba(24,224,255,.35);color:var(--helm-text-2);">重新整理</button>' +
      '</div>' +
      '<input data-f="filter" type="text" placeholder="搜尋 TQ 代號、標題或專案" value="' + esc(TC.filter) + '" style="width:100%;box-sizing:border-box;margin-bottom:12px;background:var(--helm-bg);border:1px solid rgba(24,224,255,.3);border-radius:12px;color:var(--helm-text);padding:10px 12px;font-size:16px;">' +
      '<div data-f="msg"' + (TC.msg ? '' : ' hidden') + ' style="color:var(--helm-urgent);font-size:12px;margin-bottom:8px;">' + esc(TC.msg) + '</div>' +
      '<div style="max-height:52vh;overflow-y:auto;overflow-x:hidden;border:1px solid rgba(24,224,255,.15);border-radius:10px;">' +
      '<table class="tc-table" style="width:100%;table-layout:fixed;border-collapse:collapse;"><colgroup><col style="width:auto"><col style="width:76px"><col style="width:64px"></colgroup><thead><tr style="color:var(--helm-text-3);font-size:12px;text-align:left;">' +
        '<th style="padding:8px;">任務卡</th><th style="padding:8px 6px;text-align:right;">金額</th><th style="padding:8px 4px;">狀態</th>' +
      '</tr></thead><tbody>' +
        (rows.length ? rows.map(tcRow).join('') : '<tr><td colspan="3" style="padding:16px;color:var(--helm-text-2);font-size:13px;line-height:1.7;">' + (TC.only && !TC.filter.trim() ? '目前還沒有任何任務卡填過金額。' : '沒有符合的任務卡') + '</td></tr>') +
      '</tbody></table></div>';
    box.querySelector('[data-f=filter]').addEventListener('input', function(e){ TC.filter = e.target.value; tcPaint(root); var f = box.querySelector('[data-f=filter]'); f.focus(); f.setSelectionRange(f.value.length, f.value.length); });
    Array.prototype.forEach.call(box.querySelectorAll('[data-f=mode]'), function(b){ b.addEventListener('click', function(){ TC.mode = b.getAttribute('data-mode'); tcPaint(root); }); });
    box.querySelector('[data-f=reload]').addEventListener('click', function(){ void window.HelmRefresh.run('invest','manual',()=>tcLoad(root),{current:()=>root.isConnected}); });
    Array.prototype.forEach.call(box.querySelectorAll('[data-f=receipt]'), function(b){ b.addEventListener('click', async function(){ if (!confirm('公司 email 已通知發放、金額對好了嗎？勾已收後會記今天日期。')) return; b.disabled=true; try { await rpc('helm_issue_entry_set_receipt_v1',{p_entry_id:b.getAttribute('data-entry')}); await tcLoad(root); } catch(e){ b.disabled=false; showMessage(e.message); } }); });
    Array.prototype.forEach.call(box.querySelectorAll('[data-f=add-entry]'), function(b){ b.addEventListener('click', async function(){ var v=prompt('再加一筆代墊金額（元）'); if (!v) return; var amt=Number(v); if (!amt||amt<=0){ showMessage('金額要大於 0'); return; } b.disabled=true; try { await rpc('helm_issue_amount_add_entry_v1',{p_issue_id:b.getAttribute('data-issue'),p_amount:amt,p_amount_kind:'代墊'}); await tcLoad(root); } catch(e){ b.disabled=false; showMessage(e.message); } }); });
    var msg = box.querySelector('[data-f=msg]');
    function showMessage(text){
      TC.msg = text;
      msg.textContent = text;
      msg.hidden = !text;
    }
  }


  /* ---- 訂閱與現額 (third zone) ---- */
  var SZ = {subs:[], cards:[], balances:{}, events:[], ledgerFor:null, editing:null, formOpen:false, cardFormOpen:false, busy:false, openId:null, cardOpenId:null, payOpenId:null};

  function badge(days){
    if (days < 0) return '<span class="sz-badge sz-red">已過期 '+(-days)+' 天</span>';
    if (days <= 7) return '<span class="sz-badge sz-red">還剩 '+days+' 天</span>';
    if (days <= 30) return '<span class="sz-badge sz-orange">還剩 '+days+' 天</span>';
    return '<span class="sz-badge sz-green">還剩 '+days+' 天</span>';
  }
  function cardName(id){ var c = SZ.cards.find(function(x){return x.id===id;}); return c ? c.name : ''; }

  function topupInfo(card){
    var linked = SZ.subs.filter(function(s){ return s.pay_method==='gift_card' && s.gift_card_id===card.id && s.active; });
    var B = Number(SZ.balances[card.id]||0);
    var burn = linked.filter(function(s){return s.cycle==='monthly';}).reduce(function(a,s){return a+Number(s.amount||0);},0);
    var events = [];
    linked.forEach(function(s){
      var step = s.cycle==='yearly' ? 12 : 1;
      for (var i=0;i<24;i+=step) events.push({date: addMonths(s.next_renewal_on, i), amount: Number(s.amount||0)});
    });
    events.sort(function(a,b){ return a.date < b.date ? -1 : 1; });
    var cum = 0, firstShort = null, coveredUntil = null;
    for (var j=0;j<events.length;j++){
      cum += events[j].amount;
      if (cum <= B) coveredUntil = events[j].date;
      else { firstShort = {date: events[j].date, short: cum - B}; break; }
    }
    return {balance:B, burn:burn, linkedCount:linked.length, coveredUntil:coveredUntil, firstShort:firstShort};
  }

  function ledgerHtml(cardId){
    var rows = SZ.events.filter(function(ev){return ev.gift_card_id===cardId;}).slice(0,10).map(function(ev){
      var sign = ev.kind==='topup' ? '+' : '\u2212';
      var extra = [];
      if (ev.paid_amount != null) extra.push('\u5be6\u4ed8 '+fmtAmt(ev.paid_amount)+' '+esc(ev.paid_currency||'TWD'));
      if (ev.reference) extra.push(esc(ev.reference));
      if (ev.note) extra.push(esc(ev.note));
      return '<tr><td>'+esc(ev.occurred_on)+'</td><td>'+(ev.kind==='topup'?'\u5132\u503c':'\u6263\u6b3e')+'</td><td>'+sign+fmtAmt(Math.abs(ev.amount))+'</td><td><small class="hi-dim">'+extra.join(' \u00b7 ')+'</small></td></tr>';
    });
    if (!rows.length) return '<p class="hi-dim">\u5c1a\u7121\u7d00\u9304</p>';
    return '<table class="hi-table sz-ledger"><thead><tr><th>\u65e5\u671f</th><th>\u884c\u70ba</th><th>\u9ede\u6578</th><th>\u5099\u8a3b</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>';
  }

  function renderSubs(root){
    var today = todayTW();
    var act = SZ.subs.filter(function(s){return s.active;});
    var expired = act.filter(function(s){return daysUntil(s.next_renewal_on)<0;}).length;
    var soon = act.filter(function(s){var d=daysUntil(s.next_renewal_on);return d>=0&&d<=30;}).length;
    var safe = act.filter(function(s){return daysUntil(s.next_renewal_on)>30;}).length;

    var rows = act.map(function(s){
      var d = daysUntil(s.next_renewal_on);
      var open = SZ.openId === s.id;
      var pay = s.pay_method==='gift_card' ? ('禮物卡'+(cardName(s.gift_card_id)?' · '+esc(cardName(s.gift_card_id)):'')) : '現金';
      var detail = '';
      if (open) {
        var payEditor = SZ.payOpenId === s.id
          ? '<div class="sz-payedit"><select data-sz-pay-method aria-label="付款方式"><option value="cash"'+(s.pay_method!=='gift_card'?' selected':'')+'>現金</option><option value="gift_card"'+(s.pay_method==='gift_card'?' selected':'')+'>禮物卡</option></select>'+
            '<select data-sz-pay-card aria-label="禮物卡"><option value="">（選擇卡片）</option>'+SZ.cards.filter(function(c){return c.active;}).map(function(c){ return '<option value="'+c.id+'"'+(s.gift_card_id===c.id?' selected':'')+'>'+esc(c.name)+'</option>'; }).join('')+'</select>'+
            '<button type="button" data-sz-pay-save="'+s.id+'">儲存付款方式</button></div>'
          : '';
        detail = '<div class="sz-row-detail">'+
          '<div class="sz-row-sub">'+esc(s.next_renewal_on)+' 續訂 · '+(s.cycle==='yearly'?'年繳':'月繳')+' · '+pay+' · 持有者 '+esc(s.owner||'我')+(s.category?' · '+esc(s.category):'')+(s.note?' · '+esc(s.note):'')+'</div>'+
          '<div class="sz-row-acts"><button type="button" data-sz-deduct="'+s.id+'">記扣款</button><button type="button" data-sz-edit="'+s.id+'">編輯</button><button type="button" data-sz-pay="'+s.id+'" aria-expanded="'+(SZ.payOpenId===s.id)+'">付款方式</button></div>'+
          payEditor+'</div>';
      }
      return '<div class="sz-row'+(open?' open':'')+'">'+
        '<button type="button" class="sz-row-head" data-sz-toggle="'+s.id+'" aria-expanded="'+open+'">'+
          '<span class="sz-row-name">'+esc(s.name)+'</span>'+
          '<span class="sz-row-amt">'+fmtAmt(s.amount)+' '+esc(s.currency)+'</span>'+
          '<span class="sz-row-date" title="續訂日 '+esc(s.next_renewal_on)+'">'+esc(String(s.next_renewal_on||'').slice(5))+'</span>'+
          badge(d)+
          '<span class="sz-row-chev" aria-hidden="true">'+(open?'▾':'›')+'</span>'+
        '</button>'+detail+'</div>';
    });

    var cardsHtml = SZ.cards.filter(function(c){return c.active;}).map(function(c){
      var info = topupInfo(c);
      var open = SZ.cardOpenId === c.id;
      var cover = info.linkedCount===0 ? '尚未連結訂閱' :
        (info.firstShort ? '可用到 '+(info.coveredUntil?info.coveredUntil.slice(0,7):'（不足一期）')+' · <b class="sz-warn">建議 '+info.firstShort.date+' 前儲值 '+fmtAmt(info.firstShort.short)+' '+esc(c.currency)+'</b>'
                         : '未來 24 個月內現額足夠');
      var detail = open ? '<div class="sz-row-detail">'+
        ((c.card_type||c.region||c.purchase_account)?'<div class="sz-row-sub">'+[c.card_type,c.region,c.purchase_account].filter(Boolean).map(esc).join(' · ')+'</div>':'')+
        '<div class="sz-row-sub">每月固定扣款 '+fmtAmt(info.burn)+' · 連結訂閱 '+info.linkedCount+' 個</div>'+
        '<div class="sz-row-sub">'+cover+'</div>'+
        '<div class="sz-card-acts"><input type="number" min="1" step="1" placeholder="儲值點數" data-sz-topup-amt="'+c.id+'">'+
        '<input type="number" min="0" step="1" placeholder="實付台幣（可留空）" data-sz-topup-paid="'+c.id+'">'+
        '<input type="text" placeholder="來源／單號（可留空）" data-sz-topup-src="'+c.id+'"><button type="button" data-sz-topup="'+c.id+'">儲值</button></div>'+
        '<div class="sz-card-acts"><button type="button" data-sz-ledger="'+c.id+'">'+(SZ.ledgerFor===c.id?'收合明細':'明細')+'</button></div>'+
        (SZ.ledgerFor===c.id?ledgerHtml(c.id):'')+'</div>' : '';
      return '<div class="sz-row sz-gcard'+(open?' open':'')+'">'+
        '<button type="button" class="sz-row-head" data-sz-card-toggle="'+c.id+'" aria-expanded="'+open+'">'+
          '<span class="sz-row-name">'+esc(c.name)+'</span>'+
          '<span class="sz-row-amt">現額 '+fmtAmt(info.balance)+' '+esc(c.currency)+'</span>'+
          '<span class="sz-row-chev" aria-hidden="true">'+(open?'▾':'›')+'</span>'+
        '</button>'+detail+'</div>';
    });

    var cardOpts = SZ.cards.filter(function(c){return c.active;}).map(function(c){ return '<option value="'+c.id+'">'+esc(c.name)+'</option>'; }).join('');
    var e = SZ.editing || {};
    var formHtml = SZ.formOpen ? '<div class="sz-form"><h4>'+(SZ.editing?'編輯訂閱':'新增訂閱')+'</h4>'+
      '<div class="sz-grid">'+
      '<label>名稱<input data-szf="name" value="'+esc(e.name||'')+'"></label>'+
      '<label>分類<input data-szf="category" value="'+esc(e.category||'')+'"></label>'+
      '<label>金額<input type="number" min="0" step="1" data-szf="amount" value="'+(e.amount!=null?e.amount:'')+'"></label>'+
      '<label>幣別<input data-szf="currency" value="'+esc(e.currency||'TWD')+'"></label>'+
      '<label>週期<select data-szf="cycle"><option value="monthly"'+(e.cycle!=='yearly'?' selected':'')+'>月繳</option><option value="yearly"'+(e.cycle==='yearly'?' selected':'')+'>年繳</option></select></label>'+
      '<label>下次續訂日<input type="date" data-szf="next_renewal_on" value="'+esc(e.next_renewal_on||today)+'"></label>'+
      '<label>付款方式<select data-szf="pay_method"><option value="cash"'+(e.pay_method!=='gift_card'?' selected':'')+'>現金</option><option value="gift_card"'+(e.pay_method==='gift_card'?' selected':'')+'>禮物卡</option></select></label>'+
      '<label>禮物卡<select data-szf="gift_card_id"><option value="">（選擇卡片）</option>'+cardOpts+'</select></label>'+
      '<label>持有者<input data-szf="owner" value="'+esc(e.owner||'我')+'"></label>'+
      '<label>備註<input data-szf="note" value="'+esc(e.note||'')+'"></label>'+
      '</div><div class="sz-form-acts"><button type="button" data-sz-save>'+(SZ.editing?'儲存':'新增')+'</button>'+(SZ.editing?'<button type="button" data-sz-deact>停用</button>':'')+'<button type="button" data-sz-cancel>取消</button></div></div>' : '';

    var cardFormHtml = SZ.cardFormOpen ? '<div class="sz-form"><h4>新增禮物卡</h4><div class="sz-grid">'+
      '<label>卡片名稱<input data-szc="name"></label><label>幣別<input data-szc="currency" value="TWD"></label>'+
      '<label>類型<input data-szc="card_type" placeholder="例：Apple Gift Card"></label><label>地區<input data-szc="region" placeholder="例：土耳其"></label><label>購買帳號<input data-szc="purchase_account"></label>'+
      '</div><div class="sz-form-acts"><button type="button" data-sz-card-save>新增</button><button type="button" data-sz-card-cancel>取消</button></div></div>' : '';

    return '<div class="hi-note">訂閱提醒與禮物卡現額 · 資料只存在你自己的帳號下</div>'+
      '<div class="hi-cards sz-tiles">'+
        '<div class="hi-card sz-t-red"><small>已過期</small><b>'+expired+'</b></div>'+
        '<div class="hi-card sz-t-orange"><small>30 天內到期</small><b>'+soon+'</b></div>'+
        '<div class="hi-card sz-t-green"><small>安全</small><b>'+safe+'</b></div>'+
      '</div>'+
      '<div class="sz-toolbar"><button type="button" data-sz-add>＋ 新增訂閱</button><button type="button" data-sz-card-add>＋ 新增禮物卡</button></div>'+
      formHtml + cardFormHtml +
      '<h3>訂閱</h3>'+ (rows.length ? '<div class="sz-list">'+rows.join('')+'</div>' : '<p class="hi-dim">目前沒有訂閱。點「＋ 新增訂閱」建立。</p>') +
      '<h3>禮物卡現額</h3>'+ (cardsHtml.length ? '<div class="sz-list">'+cardsHtml.join('')+'</div>' : '<p class="hi-dim">還沒有禮物卡。點「＋ 新增禮物卡」建立，再把用卡扣款的訂閱連過來。</p>');
  }

  function bindSubs(root){
    function on(sel, fn){ Array.prototype.forEach.call(root.querySelectorAll(sel), function(el){ el.addEventListener('click', function(ev){ fn(el, ev); }); }); }
    on('[data-sz-toggle]', function(el){ var id=el.getAttribute('data-sz-toggle'); SZ.openId = (SZ.openId===id)?null:id; if (SZ.openId!==id) SZ.payOpenId=null; paint(root); });
    on('[data-sz-card-toggle]', function(el){ var id=el.getAttribute('data-sz-card-toggle'); SZ.cardOpenId = (SZ.cardOpenId===id)?null:id; paint(root); });
    on('[data-sz-pay]', function(el){ var id=el.getAttribute('data-sz-pay'); SZ.payOpenId = (SZ.payOpenId===id)?null:id; paint(root); });
    on('[data-sz-pay-save]', function(el){
      var id = el.getAttribute('data-sz-pay-save');
      var method = root.querySelector('[data-sz-pay-method]').value;
      var cardId = root.querySelector('[data-sz-pay-card]').value;
      if (method==='gift_card' && !cardId) { alert('請先選擇禮物卡'); return; }
      el.disabled = true;
      rest('investment_subscriptions?id=eq.'+id, 'PATCH', {pay_method:method, gift_card_id:method==='gift_card'?cardId:null, updated_at:new Date().toISOString()})
        .then(function(){ SZ.payOpenId=null; return loadSubs(root); })
        .catch(function(err){ el.disabled=false; alert('付款方式沒有存好：'+err.message); });
    });
    on('[data-sz-add]', function(){ SZ.editing=null; SZ.formOpen=true; paint(root); });
    on('[data-sz-cancel]', function(){ SZ.formOpen=false; SZ.editing=null; paint(root); });
    on('[data-sz-card-add]', function(){ SZ.cardFormOpen=true; paint(root); });
    on('[data-sz-card-cancel]', function(){ SZ.cardFormOpen=false; paint(root); });
    on('[data-sz-edit]', function(el){
      var s = SZ.subs.find(function(x){return x.id===el.getAttribute('data-sz-edit');});
      if (s) { SZ.editing=s; SZ.formOpen=true; paint(root); }
    });
    on('[data-sz-save]', function(){
      var f = {}; Array.prototype.forEach.call(root.querySelectorAll('[data-szf]'), function(i){ f[i.getAttribute('data-szf')] = i.value; });
      if (!f.name || !f.amount || !f.next_renewal_on) { alert('名稱、金額、續訂日必填'); return; }
      var payload = {name:f.name, category:f.category||'', amount:Number(f.amount), currency:(f.currency||'TWD').toUpperCase(), cycle:f.cycle, next_renewal_on:f.next_renewal_on, pay_method:f.pay_method, gift_card_id:f.pay_method==='gift_card'?(f.gift_card_id||null):null, owner:f.owner||'我', note:f.note||''};
      (SZ.editing
        ? rest('investment_subscriptions?id=eq.'+SZ.editing.id, 'PATCH', payload)
        : rest('investment_subscriptions', 'POST', payload)
      ).then(function(){ SZ.formOpen=false; SZ.editing=null; return loadSubs(root); })
       .catch(function(err){ alert(err.message); });
    });
    on('[data-sz-deact]', function(){
      if (!SZ.editing || !confirm('停用「'+SZ.editing.name+'」？（不會刪除，只是不再顯示）')) return;
      rest('investment_subscriptions?id=eq.'+SZ.editing.id, 'PATCH', {active:false, updated_at:new Date().toISOString()})
        .then(function(){ SZ.formOpen=false; SZ.editing=null; return loadSubs(root); })
        .catch(function(err){ alert(err.message); });
    });
    on('[data-sz-card-save]', function(){
      var f = {}; Array.prototype.forEach.call(root.querySelectorAll('[data-szc]'), function(i){ f[i.getAttribute('data-szc')] = i.value; });
      if (!f.name) { alert('卡片名稱必填'); return; }
      rest('investment_gift_cards', 'POST', {name:f.name, currency:(f.currency||'TWD').toUpperCase(), card_type:f.card_type||'', region:f.region||'', purchase_account:f.purchase_account||''})
        .then(function(){ SZ.cardFormOpen=false; return loadSubs(root); })
        .catch(function(err){ alert(err.message); });
    });
    on('[data-sz-topup]', function(el){
      var id = el.getAttribute('data-sz-topup');
      var amt = Number(root.querySelector('[data-sz-topup-amt="'+id+'"]').value);
      if (!amt || amt <= 0) { alert('請輸入儲值點數'); return; }
      var paidRaw = root.querySelector('[data-sz-topup-paid="'+id+'"]').value;
      var srcRaw = root.querySelector('[data-sz-topup-src="'+id+'"]').value.trim();
      var payload = {gift_card_id:id, kind:'topup', amount:amt, occurred_on:todayTW()};
      if (paidRaw) { payload.paid_amount = Number(paidRaw); payload.paid_currency = 'TWD'; }
      if (srcRaw) payload.reference = srcRaw;
      rest('investment_gift_card_events', 'POST', payload)
        .then(function(){ return loadSubs(root); })
        .catch(function(err){ alert(err.message); });
    });
    on('[data-sz-ledger]', function(el){
      var id = el.getAttribute('data-sz-ledger');
      SZ.ledgerFor = (SZ.ledgerFor===id) ? null : id;
      paint(root);
    });
    on('[data-sz-deduct]', function(el){
      var s = SZ.subs.find(function(x){return x.id===el.getAttribute('data-sz-deduct');});
      if (!s) return;
      if (!confirm('記一次扣款：'+s.name+' '+s.amount+' '+s.currency+'？續訂日會自動推到下一期'+(s.pay_method==='gift_card'?'，並從禮物卡現額扣除':'')+'。')) return;
      el.disabled = true;
      rpc('subscription_record_deduction', {p_subscription_id:s.id, p_occurred_on:todayTW(), p_idempotency_key:(crypto.randomUUID?crypto.randomUUID():String(Date.now())+'-'+Math.random())})
        .then(function(){ return loadSubs(root); })
        .catch(function(err){ el.disabled=false; alert(err.message); });
    });
  }

  async function loadSubs(root){
    if (!isActiveTab(root, 'subs')) return;
    var status = root.querySelector('[data-hi-status]');
    if (!hiQuiet) status.textContent = '讀取中…';
    try {
      SZ.subs = await q('investment_subscriptions?select=*&order=next_renewal_on');
      SZ.cards = await q('investment_gift_cards?select=*&order=created_at');
      var bals = await q('investment_gift_card_balances?select=gift_card_id,balance');
      SZ.balances = {}; (bals||[]).forEach(function(b){ SZ.balances[b.gift_card_id] = b.balance; });
      SZ.events = await q('investment_gift_card_events?select=gift_card_id,kind,amount,occurred_on,paid_amount,paid_currency,reference,note&order=occurred_on.desc,created_at.desc&limit=300');
      if (!isActiveTab(root, 'subs')) return;
      paint(root);
      status.textContent = '已更新 · ' + new Date().toLocaleTimeString('zh-TW', {hour:'2-digit', minute:'2-digit'});
    } catch (e) { if (isActiveTab(root, 'subs')) status.textContent = e.message || '讀取失敗'; }
  }

  function paint(root){
    if (hiDefer('invest', function(){ paint(root); })) return;
    root.querySelector('[data-hi-main]').innerHTML = renderSubs(root);
    bindSubs(root);
  }

  function ensureStyle(){
    if (document.getElementById('helm-invest-style')) return;
    var st = document.createElement('style');
    st.id = 'helm-invest-style';
    st.textContent = ''
      + '#helm-invest-overlay{background:var(--helm-bg);color:var(--helm-text);display:flex;flex-direction:column;font-family:inherit}'
      + 'aside.tf-nav button[data-helm-invest-current]{transition:none !important;background:rgba(0,102,204,.133) !important;color:rgb(15,104,119) !important;font-weight:650 !important}html[data-helm-theme=hig-dark] aside.tf-nav button[data-helm-invest-current]{background:rgba(10,132,255,.2) !important;color:rgb(10,132,255) !important}html[data-helm-theme=christmas] aside.tf-nav button[data-helm-invest-current]{background:rgba(227,179,65,.18) !important;color:rgb(227,179,65) !important}'
      + 'body > #helm-invest-overlay{position:fixed;inset:0;z-index:90000}'
      + '.app-shell[data-helm-invest-open] > main.workspace{display:none}'
      + '.app-shell > #helm-invest-overlay{position:relative;flex:1;min-width:0;min-height:0;overflow:auto}'
      + ':root:not([data-helm-theme="tron"],[data-helm-skin="native"]) .app-shell > #helm-invest-overlay{background:var(--helm-bg);color:var(--helm-text)}'
      + '#helm-invest-overlay .hi-head{display:flex;flex-wrap:wrap;flex-shrink:0;align-items:center;gap:4px 12px;padding:12px 18px;border-bottom:1px solid rgba(63,217,255,.35)}'
      + '#helm-invest-overlay .hi-head h2{margin:0;font-size:18px;color:var(--helm-accent);flex:1}'
      + '#helm-invest-overlay .hi-status{font-size:12px;opacity:.75}'
      + '#helm-invest-overlay [data-hi-main]{flex:1;min-height:0;overflow:auto;padding:14px 18px 40px}'
      + '#helm-invest-overlay .hi-note{font-size:12px;opacity:.65;margin-bottom:10px}'+ '#helm-invest-overlay [data-hi-tcamt] thead th{position:sticky;top:0;background:var(--helm-bg);font-weight:600;z-index:1}'+ '#helm-invest-overlay [data-hi-tcamt] tbody tr{transition:background .12s ease}'+ '#helm-invest-overlay [data-hi-tcamt] tbody tr:hover{background:rgba(63,217,255,.05)}'+ '#helm-invest-overlay [data-hi-tcamt] .tc-num{font-variant-numeric:tabular-nums}'+ '#helm-invest-overlay [data-hi-tcamt] .tc-badge{margin-left:0;white-space:normal;text-align:center;line-height:1.35}'+ '#helm-invest-overlay [data-hi-tcamt] input[type=text]:focus-visible,#helm-invest-overlay [data-hi-tcamt] button:focus-visible,#helm-invest-overlay [data-hi-tcamt] input[type=checkbox]:focus-visible{outline:2px solid var(--helm-accent);outline-offset:2px}'+ '@media (max-width:600px){#helm-invest-overlay [data-hi-tcamt] input[data-f=filter]{font-size:16px}#helm-invest-overlay [data-hi-tcamt] label{display:flex;align-items:center;min-height:44px}#helm-invest-overlay [data-hi-tcamt] button[data-f=reload]{min-height:44px}}'
      + '#helm-invest-overlay .hi-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin-bottom:12px}'
      + '#helm-invest-overlay .hi-card{background:var(--helm-surface);border:1px solid rgba(63,217,255,.3);border-radius:10px;padding:12px 14px;display:flex;flex-direction:column;gap:4px}'
      + '#helm-invest-overlay .hi-card small{font-size:12px;opacity:.7}'
      + '#helm-invest-overlay .hi-card b{font-size:18px;color:var(--helm-accent)}'
      + '#helm-invest-overlay .hi-card span{font-size:11px;opacity:.6}'
      + '#helm-invest-overlay h3{color:var(--helm-accent);font-size:15px;margin:18px 0 8px}'
      + '#helm-invest-overlay .hi-table-wrap{overflow-x:hidden;overflow-y:auto;border:1px solid rgba(63,217,255,.25);border-radius:8px}'
      + '#helm-invest-overlay .hi-table{border-collapse:collapse;width:100%;table-layout:fixed;font-size:13px}'
      + '#helm-invest-overlay .hi-table th{position:sticky;top:0;background:var(--helm-surface);color:var(--helm-accent);text-align:left;padding:7px 8px;border-bottom:1px solid rgba(63,217,255,.35);overflow-wrap:anywhere}'
      + '#helm-invest-overlay .hi-table td{padding:7px 8px;border-bottom:1px solid rgba(63,217,255,.12);vertical-align:top;overflow-wrap:anywhere}'
      + '#helm-invest-overlay .hi-table tr:hover td{background:rgba(63,217,255,.06)}'
      + '#helm-invest-overlay .hi-dim{opacity:.6}'
      + '#helm-invest-overlay .hi-empty{text-align:center;opacity:.6;padding:18px}'
      /* Apple 分段控制:灰軌+滑動白塊(spring),不再五顆死板方按鈕 */
      + '#helm-invest-overlay .hi-tabs{position:relative;display:flex;flex-shrink:0;gap:0;margin:0 18px 12px;padding:3px;border-radius:13px;background:rgba(120,120,128,.16);box-shadow:inset 0 0 0 .5px rgba(120,120,128,.18)}'
      + '#helm-invest-overlay .hi-seg-thumb{position:absolute;top:3px;bottom:3px;left:0;width:0;border-radius:10px;background:var(--helm-seg-thumb);box-shadow:0 2px 8px rgba(0,0,0,.16),0 0 0 .5px rgba(120,120,128,.22);transition:transform .42s cubic-bezier(.3,1.45,.36,1),width .42s cubic-bezier(.3,1.45,.36,1);pointer-events:none}'
      + '#helm-invest-overlay .hi-tabs button{position:relative;z-index:1;flex:1 1 0;background:none;border:0;color:var(--helm-text-2);border-radius:10px;padding:6px 4px;cursor:pointer;font-size:13px;font-weight:600;font-family:inherit;transition:color .25s,transform .15s;-webkit-tap-highlight-color:transparent}'
      + '#helm-invest-overlay .hi-tabs button[data-hi-tab="subs"]{flex:1.45 1 0}'
      + '#helm-invest-overlay .hi-tabs button:active{transform:scale(.94)}'
      + '#helm-invest-overlay .hi-tabs button .hi-seg-ico{display:inline-block;margin-right:4px;font-size:12px;transition:transform .35s cubic-bezier(.3,1.6,.36,1)}'
      + '#helm-invest-overlay .hi-tabs button.on{color:var(--helm-text)}'
      + '#helm-invest-overlay .hi-tabs button.on .hi-seg-ico{transform:scale(1.25) rotate(-6deg);color:var(--helm-accent)}'
      + '@media (prefers-reduced-motion:reduce){#helm-invest-overlay .hi-seg-thumb,#helm-invest-overlay .hi-tabs button .hi-seg-ico{transition:none}}'
      + '#helm-invest-overlay .sz-t-red b{color:var(--helm-sea-red)}'+ '#helm-invest-overlay .sz-t-orange b{color:var(--helm-warning)}'+ '#helm-invest-overlay .sz-t-green b{color:var(--helm-sea-green)}'
      + '#helm-invest-overlay .sz-badge{display:inline-block;border-radius:10px;padding:2px 10px;font-size:12px;white-space:nowrap}'
      + '#helm-invest-overlay .sz-red{background:rgba(255,95,86,.18);color:var(--helm-sea-red-soft)}'
      + '#helm-invest-overlay .sz-orange{background:rgba(245,166,35,.15);color:var(--helm-sea-amber)}'
      + '#helm-invest-overlay .sz-green{background:rgba(61,220,132,.15);color:var(--helm-sea-green-soft)}'
      + '#helm-invest-overlay .sz-toolbar{display:flex;gap:8px;margin-bottom:12px}'
      + '#helm-invest-overlay .sz-toolbar button,#helm-invest-overlay .sz-acts button,#helm-invest-overlay .sz-form-acts button,#helm-invest-overlay .sz-card-acts button{background:var(--helm-surface);border:1px solid rgba(63,217,255,.5);color:var(--helm-text);border-radius:6px;padding:6px 12px;cursor:pointer;font-size:12px}'
      + '#helm-invest-overlay .sz-acts button{margin-right:6px}'
      + '#helm-invest-overlay .sz-form{background:var(--helm-surface);border:1px solid rgba(63,217,255,.35);border-radius:10px;padding:14px;margin-bottom:14px}'
      + '#helm-invest-overlay .sz-form h4{margin:0 0 10px;color:var(--helm-accent);font-size:14px}'
      + '#helm-invest-overlay .sz-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(160px,100%),1fr));gap:8px}'
      + '#helm-invest-overlay .sz-grid label{display:flex;flex-direction:column;gap:4px;font-size:12px;opacity:.9;min-width:0}'
      + '#helm-invest-overlay .sz-grid input,#helm-invest-overlay .sz-grid select{background:var(--helm-bg);border:1px solid rgba(63,217,255,.35);color:var(--helm-text);border-radius:6px;padding:7px 9px;font-size:13px;width:100%;max-width:100%;min-width:0;box-sizing:border-box}'
      + '#helm-invest-overlay .sz-form-acts{display:flex;gap:8px;margin-top:12px}'
      + '#helm-invest-overlay .sz-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}'
      + '#helm-invest-overlay .sz-card{background:var(--helm-surface);border:1px solid rgba(63,217,255,.3);border-radius:10px;padding:12px 14px}'
      + '#helm-invest-overlay .sz-card-head{display:flex;justify-content:space-between;font-size:14px}'
      + '#helm-invest-overlay .sz-card-bal{margin:6px 0;font-size:13px}#helm-invest-overlay .sz-card-bal b{color:var(--helm-accent);font-size:17px}'
      + '#helm-invest-overlay .sz-card-sub{font-size:12px;opacity:.75;margin:2px 0}'
      + '#helm-invest-overlay .sz-warn{color:var(--helm-warning)}'
      + '#helm-invest-overlay .sz-card-acts{display:flex;gap:6px;margin-top:8px}'
      + '#helm-invest-overlay .sz-ledger{margin-top:8px}'
      + '#helm-invest-overlay .sz-card-acts input{width:110px;background:var(--helm-bg);border:1px solid rgba(63,217,255,.35);color:var(--helm-text);border-radius:6px;padding:6px 8px;font-size:13px}'
      + '#helm-invest-overlay .hi-dash{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px;margin-top:6px}'
      + '#helm-invest-overlay .hi-dash-compact{grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}'
      + '#helm-invest-overlay .hi-dash-compact .hi-block{padding:10px 12px;border-radius:12px}'
      + '#helm-invest-overlay .hi-dash-compact .hi-block b{font-size:20px;line-height:1.25;margin-bottom:2px}.hi-dash-compact .hi-block small{margin-bottom:2px}'
      + '#helm-invest-overlay .hi-dash-compact .hi-block span{font-size:12px;line-height:1.45}'
      + '#helm-invest-overlay .hi-dash-compact .hi-block em{margin-top:2px;min-height:44px;display:flex;align-items:center}.hi-dash-compact .hi-block em a{display:inline-flex;align-items:center;min-height:44px}'
      + '#helm-invest-overlay .hi-block{display:block;text-align:left;border-radius:14px;padding:18px;cursor:pointer;border:1px solid;min-height:44px;font-family:inherit;width:100%}'
      + '#helm-invest-overlay .hi-block small{display:block;font-size:12px;opacity:.8;margin-bottom:6px;letter-spacing:.08em}'
      + '#helm-invest-overlay .hi-block b{display:block;font-size:20px;margin-bottom:4px}'
      + '#helm-invest-overlay .hi-block span{display:block;font-size:13px;opacity:.85;line-height:1.6}'
      + '#helm-invest-overlay .hi-block :is(small,b,span){-webkit-user-select:text;user-select:text;cursor:text}'
      + '#helm-invest-overlay button.hi-block-action{display:block;text-align:left;background:none;border:0;padding:0;color:inherit;font:inherit;min-height:inherit;cursor:pointer}'
      + '#helm-invest-overlay .hi-block em{display:block;font-style:normal;font-size:12px;margin-top:10px;opacity:.9}'
      + '#helm-invest-overlay .hi-b-invest{background:rgba(139,92,246,.14);border-color:var(--helm-sea-invest)}'
      + '#helm-invest-overlay [data-hi-tcamt]{background:var(--helm-bg);border-radius:12px;padding:14px;color:var(--helm-text)}'
      + '@media (max-width:760px){#helm-invest-overlay .sz-subs-table-wrap{overflow:visible;border:0;border-radius:0}'+ '#helm-invest-overlay .sz-subs-table,#helm-invest-overlay .sz-subs-table tbody{display:block}'+ '#helm-invest-overlay .sz-subs-table thead{display:none}'+ '#helm-invest-overlay .sz-subs-table tr{display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;border:1px solid rgba(63,217,255,.25);border-radius:10px;padding:12px;margin-bottom:10px;background:var(--helm-surface)}'+ '#helm-invest-overlay .sz-subs-table td{display:block;padding:0;border:0;min-width:0;overflow-wrap:anywhere}'+ '#helm-invest-overlay .sz-subs-table td:nth-child(1){grid-column:1/-1;font-size:15px}'+ '#helm-invest-overlay .sz-subs-table td:nth-child(2)::before{content:"金額"}'+ '#helm-invest-overlay .sz-subs-table td:nth-child(3)::before{content:"續訂日"}'+ '#helm-invest-overlay .sz-subs-table td:nth-child(4)::before{content:"狀態"}'+ '#helm-invest-overlay .sz-subs-table td:nth-child(5)::before{content:"持有者"}'+ '#helm-invest-overlay .sz-subs-table td:nth-child(6)::before{content:"付款"}'+ '#helm-invest-overlay .sz-subs-table td:nth-child(n+2):nth-child(-n+6)::before{display:inline-block;font-size:11px;opacity:.6;margin-right:6px}'+ '#helm-invest-overlay .sz-subs-table td.sz-acts{grid-column:1/-1;display:flex;gap:8px;margin-top:4px}'+ '#helm-invest-overlay .sz-subs-table td.sz-acts button{flex:1;min-height:44px;margin:0;font-size:13px}}'
      + '#helm-invest-overlay .hi-tabs button{min-height:44px;white-space:nowrap}'
      + '#helm-invest-overlay button:focus-visible,#helm-invest-overlay input:focus-visible,#helm-invest-overlay select:focus-visible,#helm-invest-overlay summary:focus-visible{outline:2px solid var(--helm-accent);outline-offset:2px}'
      + '#helm-invest-overlay .hi-dash{align-items:stretch;grid-auto-rows:1fr}'
      + '#helm-invest-overlay .hi-block{color:var(--helm-text)}'
      + '#helm-invest-overlay .hi-b-invest{color:var(--helm-text)}#helm-invest-overlay .hi-b-invest b{color:var(--helm-sea-invest)}'
      + '#helm-invest-overlay .hi-b-recv,#helm-invest-overlay .hi-b-invoice{color:var(--helm-text)}#helm-invest-overlay .hi-b-recv b,#helm-invest-overlay .hi-b-invoice b{color:var(--helm-sea-recv)}'
      + '#helm-invest-overlay .hi-b-subs{color:var(--helm-text)}#helm-invest-overlay .hi-b-subs b{color:var(--helm-sea-subs)}'
      + '#helm-invest-overlay .hi-dash-compact .hi-block-sm{padding:8px 12px}#helm-invest-overlay .hi-dash-compact .hi-block-sm b{font-size:16px;display:inline;margin:0 8px 0 0}#helm-invest-overlay .hi-dash-compact .hi-block-sm small{display:inline;margin:0 8px 0 0}#helm-invest-overlay .hi-dash-compact .hi-block-sm span{display:inline;font-size:12px}#helm-invest-overlay .hi-dash-compact .hi-block-sm em{min-height:44px;margin-top:0}'
      + '#helm-invest-overlay .sz-toolbar button{min-height:44px;padding:8px 14px;font-size:14px}'
      + '#helm-invest-overlay .sz-list{display:flex;flex-direction:column;gap:8px}'
      + '#helm-invest-overlay .sz-row{background:var(--helm-surface);border:1px solid var(--helm-border);border-radius:12px;overflow:hidden}'
      + '#helm-invest-overlay .sz-row-head{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;padding:8px 12px;background:none;border:0;color:var(--helm-text);font:inherit;font-size:14px;text-align:left;cursor:pointer;box-sizing:border-box}'
      + '#helm-invest-overlay .sz-row-name{flex:1 1 auto;min-width:0;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '#helm-invest-overlay .sz-row-amt{flex:0 0 auto;font-variant-numeric:tabular-nums;white-space:nowrap}'
      + '#helm-invest-overlay .sz-row-date{flex:0 0 auto;color:var(--helm-text-3);font-size:12px;font-variant-numeric:tabular-nums}'
      + '#helm-invest-overlay .sz-row .sz-badge{flex:0 0 auto}'
      + '#helm-invest-overlay .sz-row-chev{flex:0 0 auto;color:var(--helm-text-3)}'
      + '#helm-invest-overlay .sz-row-detail{padding:0 12px 12px;border-top:1px solid var(--helm-border)}'
      + '#helm-invest-overlay .sz-row-sub{font-size:12px;color:var(--helm-text-2);padding-top:8px;line-height:1.5;overflow-wrap:anywhere}'
      + '#helm-invest-overlay .sz-row-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}'
      + '#helm-invest-overlay .sz-row-acts button,#helm-invest-overlay .sz-payedit button{min-height:44px;padding:8px 14px;border-radius:10px;border:1px solid var(--helm-border);background:var(--helm-surface-muted);color:var(--helm-text);font-size:14px;cursor:pointer}'
      + '#helm-invest-overlay .sz-payedit{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}'
      + '#helm-invest-overlay .sz-payedit select{min-height:44px;flex:1 1 120px;min-width:0;background:var(--helm-bg);border:1px solid var(--helm-border);color:var(--helm-text);border-radius:10px;padding:8px;font-size:16px}'
      + '#helm-invest-overlay .sz-card-acts button{min-height:44px}'
      + '#helm-invest-overlay .iv-summary{display:flex;flex-wrap:wrap;gap:6px 18px;background:var(--helm-surface);border:1px solid var(--helm-border);border-radius:12px;padding:10px 14px;margin-bottom:10px;font-size:13px}'
      + '#helm-invest-overlay .iv-summary b{font-size:16px;font-variant-numeric:tabular-nums}'
      + '#helm-invest-overlay .iv-list{display:flex;flex-direction:column;gap:8px}'
      + '#helm-invest-overlay .iv-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;align-items:center;min-height:44px;background:var(--helm-surface);border:1px solid var(--helm-border);border-radius:12px;padding:8px 12px;box-sizing:border-box}'
      + '#helm-invest-overlay .iv-name{font-weight:600;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '#helm-invest-overlay .iv-sub{font-size:12px;color:var(--helm-text-3);font-variant-numeric:tabular-nums;line-height:1.45}'
      + '#helm-invest-overlay .iv-price{text-align:right;font-weight:600;font-size:14px;font-variant-numeric:tabular-nums;white-space:nowrap}'
      + '#helm-invest-overlay .iv-mv{text-align:right;font-size:12px;color:var(--helm-text-2);font-variant-numeric:tabular-nums;white-space:nowrap}'
      + '#helm-invest-overlay .iv-up{color:var(--helm-danger)}#helm-invest-overlay .iv-dn{color:var(--helm-success)}'
      + '#helm-invest-overlay .inv-nav{display:flex;align-items:center;gap:8px;margin-bottom:8px}'
      + '#helm-invest-overlay .inv-nav button{min-width:44px;min-height:44px;border-radius:10px;border:1px solid var(--helm-border);background:var(--helm-surface);color:var(--helm-text);font-size:16px;cursor:pointer}'
      + '#helm-invest-overlay .inv-period{flex:1;text-align:center;font-size:17px;font-weight:700}'
      + '#helm-invest-overlay .inv-meta{display:flex;flex-wrap:wrap;gap:4px 16px;align-items:center;font-size:13px;color:var(--helm-text-2);margin-bottom:10px}'
      + '#helm-invest-overlay .inv-meta b{color:var(--helm-text);font-variant-numeric:tabular-nums}'
      + '#helm-invest-overlay .inv-countdown{font-weight:600;color:var(--helm-sea-recv)}'
      + '#helm-invest-overlay .inv-list{display:flex;flex-direction:column;gap:8px}'
      + '#helm-invest-overlay .inv-row{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:2px 10px;align-items:center;min-height:44px;background:var(--helm-surface);border:1px solid var(--helm-border);border-radius:12px;padding:8px 12px;box-sizing:border-box}'
      + '#helm-invest-overlay .inv-row.win{border-color:var(--helm-sea-recv);background:rgba(245,166,35,.16)}'
      + '#helm-invest-overlay .inv-day{text-align:center;line-height:1.15}#helm-invest-overlay .inv-day b{display:block;font-size:17px}#helm-invest-overlay .inv-day span{font-size:11px;color:var(--helm-text-3)}'
      + '#helm-invest-overlay .inv-merchant{font-weight:600;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '#helm-invest-overlay .inv-cat{font-size:12px;color:var(--helm-text-3);font-weight:400;margin-left:6px}'
      + '#helm-invest-overlay .inv-amt{text-align:right;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}'
      + '#helm-invest-overlay .inv-num{grid-column:2;font-size:12px;color:var(--helm-text-3);font-variant-numeric:tabular-nums;letter-spacing:.04em}'
      + '#helm-invest-overlay .inv-state{grid-column:3;text-align:right;font-size:12px;white-space:nowrap}'
      + '#helm-invest-overlay .inv-state.win{color:#b45309;font-weight:700}'
      + '#helm-invest-overlay .inv-winnums{margin-bottom:10px;font-size:13px}#helm-invest-overlay .inv-winnums summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:600}'
      + '#helm-invest-overlay .inv-winnums div{padding:2px 0;color:var(--helm-text-2);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}'
      + '#helm-invest-overlay .hi-retry{min-height:44px;padding:8px 16px;border-radius:10px;border:1px solid var(--helm-border);background:var(--helm-surface);color:var(--helm-text);font-size:14px;cursor:pointer;margin-top:8px}'
      + '#helm-invest-overlay .inv-import{background:var(--helm-surface);border:1px solid var(--helm-border);border-radius:12px;padding:10px 12px;margin-bottom:10px;box-sizing:border-box;max-width:100%}'
      + '#helm-invest-overlay .inv-import-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}'
      + '#helm-invest-overlay .inv-import-btn{min-height:44px;padding:8px 16px;border-radius:10px;border:1px solid var(--helm-border);background:var(--helm-surface-muted);color:var(--helm-text);font-size:14px;font-weight:600;cursor:pointer;font-family:inherit}'
      + '#helm-invest-overlay .inv-import-btn:disabled{opacity:.55;cursor:default}'
      + '#helm-invest-overlay .inv-import-note{flex:1 1 180px;min-width:0;font-size:12px;color:var(--helm-text-3);line-height:1.5;overflow-wrap:anywhere}'
      + '#helm-invest-overlay .inv-import-clear{min-height:44px;padding:8px 10px;border:0;background:none;color:var(--helm-text-3);font-size:13px;cursor:pointer;font-family:inherit}'
      + '#helm-invest-overlay .inv-help{font-size:13px;color:var(--helm-text-2);margin-top:2px}'
      + '#helm-invest-overlay .inv-help summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:600;color:var(--helm-text)}'
      + '#helm-invest-overlay .inv-help ol{margin:2px 0 8px;padding-left:22px;line-height:1.7;overflow-wrap:anywhere}'
      + '#helm-invest-overlay .inv-csv-msg{font-size:13px;line-height:1.6;margin-top:6px;overflow-wrap:anywhere}'
      + '#helm-invest-overlay .inv-csv-msg.err{color:var(--helm-danger)}'
      + '#helm-invest-overlay .inv-src{display:inline-block;margin-left:8px;padding:0 7px;border-radius:999px;background:var(--helm-surface-muted);color:var(--helm-text-2);font-size:11px;line-height:1.7;letter-spacing:0;white-space:nowrap}'
      /* 總覽四卡:Apple 小精簡——白卡+彩色 icon 磚+大數字,無彩色底無廢話。四卡等高等寬:
         grid-auto-rows:1fr 讓手機 2x2 兩列同高、桌機一排同高,投資卡多一行也不比較高 */
      + '#helm-invest-overlay .hi-dash-compact{grid-template-columns:repeat(auto-fit,minmax(170px,1fr));grid-auto-rows:1fr;align-items:stretch;gap:12px;margin-top:2px}'
      + '#helm-invest-overlay .hi-dash-compact .hi-block{position:relative;height:100%;box-sizing:border-box;min-width:0;background:var(--helm-surface);border:0;border-radius:18px;padding:14px;box-shadow:0 1px 3px rgba(0,0,0,.07),0 0 0 .5px rgba(120,120,128,.16);transition:transform .18s cubic-bezier(.3,1.4,.36,1)}'
      + '#helm-invest-overlay .hi-dash-compact .hi-block:active{transform:scale(.97)}'
      + '#helm-invest-overlay .hi-block .hi-ico{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:10px;color:var(--helm-on-accent);font-size:17px;font-weight:700;margin-bottom:10px}'
      + '#helm-invest-overlay .hi-b-recv .hi-ico{background:linear-gradient(145deg,#ffb340,#f59e0b)}'
      + '#helm-invest-overlay .hi-b-invest .hi-ico{background:linear-gradient(145deg,#a78bfa,#7c3aed)}'
      + '#helm-invest-overlay .hi-b-invoice .hi-ico{background:linear-gradient(145deg,#fbbf24,var(--helm-sea-recv))}'
      + '#helm-invest-overlay .hi-b-subs .hi-ico{background:linear-gradient(145deg,#4ade80,var(--helm-sea-subs))}'
      + '#helm-invest-overlay .hi-block .hi-chev{position:absolute;top:14px;right:12px;color:var(--helm-text-3);font-size:15px;font-weight:600}'
      + '#helm-invest-overlay .hi-dash-compact .hi-block small{font-size:12px;color:var(--helm-text-2);letter-spacing:0;margin:0 0 2px;opacity:1}'
      + '#helm-invest-overlay .hi-dash-compact .hi-block b{font-size:23px;font-weight:700;letter-spacing:-.01em;line-height:1.2;margin:0 0 3px;color:var(--helm-text);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '#helm-invest-overlay .hi-dash-compact .hi-block span{font-size:12px;color:var(--helm-text-2);line-height:1.45;opacity:1}'
      + '#helm-invest-overlay .hi-dash-compact .hi-block span.hi-pl-up{color:#d92d20;font-weight:700}#helm-invest-overlay .hi-dash-compact .hi-block span.hi-pl-dn{color:#12805c;font-weight:700}'
      + '#helm-invest-overlay .hi-dash-compact .hi-block span.hi-warn{color:var(--helm-sea-recv);font-weight:700}'
      + '@media (max-width:760px){#helm-invest-overlay > .hi-tabs{margin:0 12px 10px}#helm-invest-overlay [data-hi-tab]{min-height:44px;white-space:nowrap;padding:6px 2px;font-size:12.5px}#helm-invest-overlay .hi-tabs button .hi-seg-ico{margin-right:2px;font-size:11px}#helm-invest-overlay [data-hi-main]{padding:10px 12px 32px}#helm-invest-overlay .hi-head{padding:10px 12px}#helm-invest-overlay .hi-dash-compact{grid-template-columns:repeat(2,minmax(0,1fr))}#helm-invest-overlay .hi-cards{grid-template-columns:repeat(3,1fr);gap:8px}#helm-invest-overlay .hi-card{padding:8px 10px}#helm-invest-overlay .hi-card b{font-size:16px}#helm-invest-overlay .sz-cards{grid-template-columns:1fr}#helm-invest-overlay .sz-card-acts{flex-wrap:wrap}#helm-invest-overlay .sz-card-acts input{flex:1 1 100px;width:auto;min-width:0;min-height:44px;font-size:16px}#helm-invest-overlay .sz-grid{grid-template-columns:repeat(2,minmax(0,1fr))}#helm-invest-overlay .sz-grid input,#helm-invest-overlay .sz-grid select{min-height:44px;font-size:16px}#helm-invest-overlay [data-hi-tcamt]{padding:10px}#helm-invest-overlay [data-hi-tcamt] input,#helm-invest-overlay [data-hi-tcamt] select,#helm-invest-overlay [data-hi-tcamt] button{min-height:44px}}@media (max-width:360px){#helm-invest-overlay .sz-grid{grid-template-columns:minmax(0,1fr)}}';
    (document.head||document.documentElement).appendChild(st);
  }


  function dockInvest(root){
    var topbar = document.querySelector('.helm-topbar');
    var nav = document.querySelector('aside.tf-nav');
    var apply = function(){
      var top = topbar ? Math.round(topbar.getBoundingClientRect().bottom) : 48;
      var left = 0;
      if (nav && getComputedStyle(nav).position !== 'fixed') {
        left = Math.round(nav.getBoundingClientRect().right);
      }
      root.style.top = top + 'px';
      root.style.left = left + 'px';
    };
    apply();
    window.addEventListener('resize', apply);
    var ro = window.ResizeObserver ? new ResizeObserver(apply) : null;
    if (ro && nav) ro.observe(nav);
    if (ro && topbar) ro.observe(topbar);
    return function(){ window.removeEventListener('resize', apply); if (ro) ro.disconnect(); };
  }

  function mountInvest(root, closeAll){
    var workspaceSelector = '.app-shell > main.workspace';
    var workspace = document.querySelector(workspaceSelector);
    var undock = null;
    if (!workspace) {
      document.body.appendChild(root);
      undock = dockInvest(root);
    }

  /* 融合第4批:監看登記 HelmCore 註冊表(同key先卸載、rAF合併),core缺席退回原生。 */
  function observeBox(key, targets, cb, opts) {
    if (window.HelmCore) return window.HelmCore.observe(key, targets, cb, opts);
    var mo = new MutationObserver(cb);
    (Array.isArray(targets) ? targets : [targets]).forEach(function (t) { if (t) mo.observe(t, opts || { childList: true, subtree: true }); });
    return function () { mo.disconnect(); };
  }
    var openAttr = 'data-helm-invest-open';
    var content = root.querySelector('[data-hi-main]');
    var scrollTop = 0;
    var scrollLeft = 0;
    function rememberScroll(){
      scrollTop = content.scrollTop;
      scrollLeft = content.scrollLeft;
    }
    content.addEventListener('scroll', rememberScroll);

    var shell;
    var frame = null;
    function mount(main){
      if (!main) return;
      if (undock) { undock(); undock = null; root.style.removeProperty('top'); root.style.removeProperty('left'); }
      var currentShell = main.parentElement;
      if (shell && shell !== currentShell) shell.removeAttribute(openAttr);
      shell = currentShell;
      var needsMount = main.nextElementSibling !== root;
      if (needsMount) {
        if (root.isConnected) rememberScroll();
        main.after(root);
      }
      if (!shell.hasAttribute(openAttr)) shell.setAttribute(openAttr, '');
      Array.prototype.forEach.call(document.querySelectorAll('aside.tf-nav button'), function(b){
        if (b.textContent.indexOf('海門望潮') >= 0) { markSeaCurrent(b); }
      });
      if (needsMount) content.scrollTo(scrollLeft, scrollTop);
    }
    mount(workspace);

    var stopObserve = observeBox('sea-mount', document.body, function(){
      Array.prototype.forEach.call(document.querySelectorAll('aside.tf-nav button'), function(b){ if (b.textContent.indexOf('海門望潮') >= 0) markSeaCurrent(b); });
      if (frame !== null) return;
      frame = requestAnimationFrame(function(){
        frame = null;
        var main = document.querySelector(workspaceSelector);
        if (main) mount(main);
        else if (!root.isConnected) {
          /* main 與 overlay 同時被外部移除可能是重掛中：寬限 600ms，main 回來就重掛，真的沒回來才關。 */
          setTimeout(function(){
            var m2 = document.querySelector(workspaceSelector);
            if (m2) mount(m2);
            else if (!root.isConnected && closeInvest === closeAll) closeAll();
          }, 600);
        }
      });
    }, { childList: true, subtree: true, attributes: true, attributeFilter: [openAttr] });
    return function(){
      stopObserve();
      content.removeEventListener('scroll', rememberScroll);
      if (frame !== null) cancelAnimationFrame(frame);
      if (undock) undock();
      if (shell) shell.removeAttribute(openAttr);
      document.querySelectorAll('.app-shell[' + openAttr + ']').forEach(function(currentShell){
        currentShell.removeAttribute(openAttr);
      });
    };
  }

  function isActiveTab(root, tb){
    return root.querySelector('[data-hi-tab].on').getAttribute('data-hi-tab') === tb;
  }

  function positionSeg(root){
    var on = root.querySelector('[data-hi-tab].on');
    var thumb = root.querySelector('.hi-seg-thumb');
    if (!on || !thumb) return;
    thumb.style.width = on.offsetWidth + 'px';
    thumb.style.transform = 'translateX(' + on.offsetLeft + 'px)';
  }
  function activate(root, tb){
    Array.prototype.forEach.call(root.querySelectorAll('[data-hi-tab]'), function(b){
      var isOn = b.getAttribute('data-hi-tab') === tb;
      b.classList.toggle('on', isOn);
      b.setAttribute('aria-selected', isOn ? 'true' : 'false');
    });
    requestAnimationFrame(function(){ positionSeg(root); });
    root.querySelector('[data-hi-status]').textContent = '讀取中…';
    root.querySelector('[data-hi-main]').innerHTML = '<p class="hi-status">讀取中…</p>';
    var loader={subs:loadSubs,dash:loadDash,invest:loadInvest,recv:loadReceivables,invoice:loadInvoice}[tb]||loadDash;
    void window.HelmRefresh.run('invest','tab',()=>loader(root),{current:()=>root.isConnected&&isActiveTab(root,tb)});
  }


  /* ---- 投資分頁:持股小列 + 延遲行情(stock-quotes),台股紅漲綠跌 ---- */
  function quoteParam(symbol, market){
    var s = String(symbol||'').trim().toUpperCase();
    var m = String(market||'').toUpperCase();
    if (!s) return null;
    if (/^\d/.test(s)) return (m.indexOf('OTC') >= 0 || m.indexOf('TPEX') >= 0 || m.indexOf('上櫃') >= 0 ? 'OTC:' : 'TW:') + s;
    return 'US:' + s;
  }
  async function fetchQuotes(params){
    if (!params.length) return {};
    var r = await fetch(SB + '/functions/v1/stock-quotes?symbols=' + encodeURIComponent(params.join(',')), {headers:{apikey:ANON}, signal: readSignal(12000)});
    if (!r.ok) throw new Error('行情讀取失敗（HTTP ' + r.status + '）');
    var j = await r.json();
    var map = {};
    ((j && j.rows) || []).forEach(function(row){ if (row && row.symbol && !row.error) map[row.market + ':' + String(row.symbol).toUpperCase()] = row; });
    return map;
  }
  function quoteFor(map, p){
    var prm = quoteParam(p.symbol, p.market);
    var sym = String(p.symbol||'').trim().toUpperCase();
    return (prm && map[prm]) || map['TW:' + sym] || map['OTC:' + sym] || map['US:' + sym] || null;
  }
  function pctText(v){
    if (v == null || isNaN(Number(v))) return '';
    var n = Number(v);
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function plClass(v){ return v > 0 ? 'iv-up' : v < 0 ? 'iv-dn' : ''; }
  function signedFmt(v){ var n = Number(v); return (n > 0 ? '+' : '') + fmt(n, 0); }

  var IV = {pos:[], quotes:{}, err:'', quoteErr:''};
  var STOCK_ORIGIN = 'https://stock-dashboard.qq1025.workers.dev';
  var STOCK_URL = STOCK_ORIGIN + '/';
  /* SSO 傳送端:把 HELM 已登入的 token 交給內嵌股票網站,免二次登入。
     只用 postMessage 送到精確 origin(targetOrigin=STOCK_ORIGIN),絕不用 '*',
     不寫 URL/localStorage/log。雙送兩種訊息相容股票站兩個版本:
     helm-auth+id_token(舊接收端 signInWithIdToken)與
     helm-stock-sso+access_token(現行接收端 getUser 驗證後掛 Authorization)。
     id_token 優先用登入 session 裡存的 Google id_token;沒有時用 HELM 的
     Supabase access token(accessToken 會自動續期)。 */
  var stockFrame = null;
  var stockSsoListening = false;
  function storedIdToken(){
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      return (s && typeof s.id_token === 'string' && s.id_token) || '';
    } catch (e) { return ''; }
  }
  async function sendStockSso(frame){
    if (!frame || frame !== stockFrame || !frame.isConnected || !frame.contentWindow) return;
    var tok = await accessToken();
    if (!tok) return;
    var idTok = storedIdToken() || tok;
    /* 取 token 期間 iframe 可能已被換掉/移除,送出前再驗一次 */
    if (frame !== stockFrame || !frame.isConnected || !frame.contentWindow) return;
    frame.contentWindow.postMessage({type:'helm-auth', id_token:idTok}, STOCK_ORIGIN);
    frame.contentWindow.postMessage({type:'helm-stock-sso', access_token:tok}, STOCK_ORIGIN);
  }
  /* iframe load 時股票站的 message 監聽可能還沒掛好(要先抓 config),
     補送幾次確保收到;接收端已登入會自己忽略重複訊息。 */
  function sendStockSsoSoon(frame){
    void sendStockSso(frame);
    [600, 1800, 4000].forEach(function(ms){
      setTimeout(function(){ void sendStockSso(frame); }, ms);
    });
  }
  function ensureStockSsoListener(){
    if (stockSsoListening) return;
    stockSsoListening = true;
    window.addEventListener('message', function(event){
      if (event.origin !== STOCK_ORIGIN) return;
      if (!stockFrame || !stockFrame.contentWindow || event.source !== stockFrame.contentWindow) return;
      if (!event.data || (event.data.type !== 'helm-stock-sso-request' &&
          event.data.type !== 'helm-auth-request')) return;
      void sendStockSso(stockFrame);
    });
  }
  function loadInvest(root){
    if (!isActiveTab(root, 'invest')) return;
    var status = root.querySelector('[data-hi-status]');
    var main = root.querySelector('[data-hi-main]');
    status.textContent = '股票網站';
    ensureStockSsoListener();
    var existing = main.querySelector('iframe[data-stock-embed]');
    if (existing) { stockFrame = existing; sendStockSsoSoon(existing); return; }
    main.innerHTML = '<iframe data-stock-embed title="股票監測" src="' + STOCK_URL + '" ' +
      'style="width:100%;height:calc(100dvh - 190px);min-height:520px;border:0;border-radius:14px;background:#fff" ' +
      'allow="clipboard-write" referrerpolicy="no-referrer"></iframe>';
    var frame = stockFrame = main.querySelector('iframe[data-stock-embed]');
    frame.addEventListener('load', function(){ sendStockSsoSoon(frame); });
  }
  function paintInvest(root){
    if (hiDefer('invest', function(){ paintInvest(root); })) return;
    var main = root.querySelector('[data-hi-main]');
    if (IV.err) {
      main.innerHTML = '<div class="hi-note">投資</div><p class="hi-status">' + esc(IV.err) + '</p><button type="button" class="hi-retry" data-iv-retry>重新讀取</button>';
      main.querySelector('[data-iv-retry]').addEventListener('click', function(){ loadInvest(root); });
      return;
    }
    if (!IV.pos.length) {
      main.innerHTML = '<div class="hi-note">投資</div><p class="hi-status">目前沒有在手持股。</p>';
      return;
    }
    var costMap = {}, mvMap = {}, plMap = {}, quoted = 0;
    var rows = IV.pos.map(function(x){
      var cur = x.currency || 'TWD';
      var cost = Number(x.invested_cost || 0);
      costMap[cur] = (costMap[cur] || 0) + cost;
      var qt = quoteFor(IV.quotes, x);
      var priceHtml, mvHtml;
      if (qt && qt.price != null) {
        quoted++;
        var mv = Number(qt.price) * Number(x.quantity || 0);
        var pl = mv - cost;
        mvMap[cur] = (mvMap[cur] || 0) + mv;
        plMap[cur] = (plMap[cur] || 0) + pl;
        priceHtml = fmt(qt.price, 2) + (qt.changePct != null ? ' <span class="' + plClass(Number(qt.changePct)) + '">' + pctText(qt.changePct) + '</span>' : '');
        mvHtml = '市值 ' + fmt(mv, 0) + ' · <span class="' + plClass(pl) + '">未實現 ' + signedFmt(pl) + '</span>';
      } else {
        priceHtml = '<span class="hi-dim">行情暫無</span>';
        mvHtml = '成本 ' + fmt(cost, 0) + ' ' + esc(cur);
      }
      return '<div class="iv-row"><div class="iv-name">' + esc(x.name || x.symbol) + '</div>' +
        '<div class="iv-price">' + priceHtml + '</div>' +
        '<div class="iv-sub">' + esc(x.symbol || '') + ' · ' + fmt(x.quantity, 0) + ' 股 · 均價 ' + fmt(x.avg_cost) + ' · 成本 ' + fmt(cost, 0) + '</div>' +
        '<div class="iv-mv">' + mvHtml + '</div></div>';
    });
    main.innerHTML =
      '<div class="hi-note">延遲行情，僅供參考（台股官方延遲／美股約延遲 15 分鐘）· 紅漲綠跌' + (IV.quoteErr ? ' · ' + esc(IV.quoteErr) : '') + '</div>' +
      '<div class="iv-summary"><span>在手 <b>' + IV.pos.length + ' 檔</b></span>' +
      '<span>成本 <b>' + esc(moneyByCurrency(costMap)) + '</b></span>' +
      (quoted ? '<span>市值 <b>' + esc(moneyByCurrency(mvMap)) + '</b></span><span>未實現 <b class="' + plClass(Object.keys(plMap).reduce(function(a,k){return a+plMap[k];},0)) + '">' + esc(moneyByCurrency(plMap)) + '</b></span>' : '') +
      '</div><div class="iv-list">' + rows.join('') + '</div>';
  }

  /* ---- 發票分頁:像發票 app,期別切換 + 前端自動對獎 ---- */
  var INV = {data:null, err:'', period:null, csv:[], csvLoadP:null, csvUid:'', csvMsg:'', csvErr:false, csvBusy:false};
  var PRIZE_AMOUNTS = {'特別獎':10000000,'特獎':2000000,'頭獎':200000,'二獎':40000,'三獎':10000,'四獎':4000,'五獎':1000,'六獎':200,'增開六獎':200};
  function invDigits(v){ return String(v == null ? '' : v).replace(/\D/g, ''); }
  function periodOf(year, month){ /* 回 {roc, start(奇數月)} */
    var roc = year > 1911 ? year - 1911 : year;
    var start = month % 2 === 1 ? month : month - 1;
    if (start < 1) { start = 11; roc -= 1; }
    return {roc:roc, start:start};
  }
  function parsePeriod(v, dateStr){
    var nums = String(v == null ? '' : v).match(/\d+/g);
    if (nums && nums.length >= 2) {
      var y = Number(nums[0]), m = Number(nums[1]);
      if (nums[0].length === 6 && nums.length === 1) { /* 不會走到 */ }
      if (m >= 1 && m <= 12 && y >= 100) return periodOf(y, m);
    }
    if (nums && nums.length === 1 && nums[0].length >= 5) {
      var t = nums[0];
      return periodOf(Number(t.slice(0, t.length - 2)), Number(t.slice(-2)));
    }
    var d = String(dateStr || '').match(/(\d{4})-(\d{2})/);
    if (d) return periodOf(Number(d[1]), Number(d[2]));
    return null;
  }
  function periodKey(p){ return p.roc + '-' + String(p.start).padStart(2, '0'); }
  function periodLabel(p){ return p.roc + '年' + p.start + '-' + (p.start + 1) + '月'; }
  function shiftPeriod(p, n){ /* n 以「期」為單位,每期 2 個月 */
    var total = p.roc * 12 + (p.start - 1) + n * 2;
    return {roc: Math.floor(total / 12), start: (total % 12) + 1};
  }
  function drawDate(p){ /* 開獎:下一奇數月 25 日 */
    var y = p.roc + 1911, m = p.start + 2;
    if (m > 12) { m -= 12; y += 1; }
    return y + '-' + String(m).padStart(2, '0') + '-25';
  }
  function winList(v){ /* 實際欄位 firstPrizes/extraSixth 為陣列,容忍字串 */
    if (Array.isArray(v)) return v;
    if (v == null || v === '') return [];
    return String(v).split(/[,、\s]+/).filter(Boolean);
  }
  function matchPrize(number, win){
    if (!win) return null;
    var num = invDigits(number).slice(-8);
    if (num.length < 8) return null;
    var special = invDigits(win.specialPrize).slice(-8);
    var grand = invDigits(win.grandPrize).slice(-8);
    if (special.length === 8 && num === special) return '特別獎';
    if (grand.length === 8 && num === grand) return '特獎';
    var firsts = winList(win.firstPrizes).map(function(f){ return invDigits(f).slice(-8); }).filter(function(f){ return f.length === 8; });
    if (firsts.indexOf(num) >= 0) return '頭獎';
    var names = ['二獎','三獎','四獎','五獎','六獎'];
    for (var len = 7; len >= 3; len--) {
      var suffix = num.slice(-len);
      for (var i = 0; i < firsts.length; i++) {
        if (firsts[i].slice(-len) === suffix) return names[7 - len];
      }
    }
    var extras = winList(win.extraSixth).map(function(f){ return invDigits(f).slice(-3); }).filter(function(f){ return f.length === 3; });
    if (extras.indexOf(num.slice(-3)) >= 0) return '增開六獎';
    return null;
  }

  /* ---- 載具發票 CSV 匯入:本機解析、不上傳原始檔;解析結果存這台裝置(依帳號分開) ---- */
  function invNumberKey(v){ return String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function csvStoreKey(uid){ return 'helm.sea.invoice-csv.v1:' + uid; }
  async function invUid(){
    var tok = await accessToken();
    try {
      var part = String(tok || '').split('.')[1];
      if (!part) return '';
      var json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
      var payload = JSON.parse(decodeURIComponent(json.split('').map(function(c){ return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2); }).join('')));
      return String(payload.sub || '');
    } catch (e) { return ''; }
  }
  function ensureCsvLoaded(){
    if (!INV.csvLoadP) INV.csvLoadP = loadCsvStore();
    return INV.csvLoadP;
  }
  async function loadCsvStore(){
    try {
      INV.csvUid = await invUid();
      if (!INV.csvUid) return INV.csv;
      var raw = localStorage.getItem(csvStoreKey(INV.csvUid));
      var rows = raw ? JSON.parse(raw) : [];
      if (Array.isArray(rows)) {
        INV.csv = rows.filter(function(r){ return r && /^[A-Z]{2}\d{8}$/.test(invNumberKey(r.number)); })
          .map(function(r){ return {number:invNumberKey(r.number), date:String(r.date || ''), merchant:String(r.merchant || ''), amount:(r.amount == null || isNaN(Number(r.amount))) ? null : Number(r.amount), source:'載具匯入'}; });
      }
    } catch (e) { /* 讀不到就當沒有匯入過,不擋 Gmail 發票 */ }
    return INV.csv;
  }
  function saveCsvStore(){
    if (!INV.csvUid) return false;
    try { localStorage.setItem(csvStoreKey(INV.csvUid), JSON.stringify(INV.csv)); return true; }
    catch (e) { return false; }
  }
  /* Gmail 資料 + 載具匯入合併:同號碼只留一張(Gmail 優先),每張標來源 */
  function mergedInvoices(gmailInvoices){
    var seen = {}, out = [];
    (gmailInvoices || (INV.data && INV.data.invoices) || []).forEach(function(inv){
      var k = invNumberKey(inv.number);
      if (k) { if (seen[k]) return; seen[k] = 1; }
      out.push(Object.assign({}, inv, {source: inv.source || 'Gmail'}));
    });
    INV.csv.forEach(function(inv){
      var k = invNumberKey(inv.number);
      if (!k || seen[k]) return;
      seen[k] = 1;
      out.push(Object.assign({}, inv, {source:'載具匯入'}));
    });
    return out;
  }
  function decodeCsvText(buf){
    try { return new TextDecoder('utf-8', {fatal:true}).decode(buf); }
    catch (e) {
      try { return new TextDecoder('big5').decode(buf); }
      catch (e2) { throw new Error('這個檔案讀不出來，請確認是財政部平台或發票存摺匯出的 CSV 檔。'); }
    }
  }
  function parseCsvRows(text){
    var clean = String(text || '').replace(/^\uFEFF/, '');
    var firstLine = clean.split(/\r\n|\r|\n/)[0] || '';
    var delim = ',';
    ['\t', ';'].forEach(function(d){ if (firstLine.split(d).length > firstLine.split(delim).length) delim = d; });
    var rows = [], row = [], cell = '', quoted = false;
    for (var i = 0; i < clean.length; i++) {
      var c = clean[i];
      if (quoted) {
        if (c === '"') {
          if (clean[i + 1] === '"') { cell += '"'; i++; }
          else quoted = false;
        } else cell += c;
      } else if (c === '"' && cell === '') quoted = true;
      else if (c === delim) { row.push(cell); cell = ''; }
      else if (c === '\r' || c === '\n') {
        if (c === '\r' && clean[i + 1] === '\n') i++;
        row.push(cell); cell = ''; rows.push(row); row = [];
      } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  function csvHeaderKey(v){ return String(v == null ? '' : v).replace(/[\s\u3000()（）:：]/g, '').toLowerCase(); }
  var CSV_COLS = {
    number:['發票號碼','發票號','號碼','invoicenumber','invoiceno','invoice'],
    date:['發票日期','開立日期','開立時間','消費日期','消費時間','交易日期','日期','invoicedate','date'],
    amount:['發票總金額','總金額','發票金額','消費金額','實付金額','金額','總計','合計','應付金額','amount','total'],
    merchant:['賣方營業人名稱','賣方名稱','賣方','商家名稱','商家','店家名稱','店家','店名','營業人名稱','商店名稱','merchant','seller','store']
  };
  function findCsvColumns(rows){
    for (var r = 0; r < Math.min(rows.length, 10); r++) {
      var heads = rows[r].map(csvHeaderKey), col = {};
      Object.keys(CSV_COLS).forEach(function(k){
        col[k] = -1;
        for (var i = 0; i < heads.length && col[k] < 0; i++) {
          if (CSV_COLS[k].indexOf(heads[i]) >= 0) col[k] = i;
        }
        if (col[k] < 0) { /* 容忍「金額元」「發票號碼字軌」這類後綴,但統編/載具不是賣方名稱 */
          for (var j = 0; j < heads.length && col[k] < 0; j++) {
            if (/統編|統一編號|載具/.test(heads[j])) continue;
            if (CSV_COLS[k].some(function(name){ return name.length >= 2 && heads[j].indexOf(name) === 0; })) col[k] = j;
          }
        }
      });
      if (col.number >= 0 && (col.date >= 0 || col.amount >= 0)) return {headerRow:r, col:col};
    }
    /* 沒有表頭:用內容猜欄位(號碼長相、日期長相、純數字金額) */
    var counts = {};
    rows.slice(0, 50).forEach(function(row){
      row.forEach(function(cell, i){
        if (/^[A-Za-z]{2}-?\d{8}$/.test(String(cell).trim())) counts[i] = (counts[i] || 0) + 1;
      });
    });
    var numCol = -1, best = 0;
    Object.keys(counts).forEach(function(i){ if (counts[i] > best) { best = counts[i]; numCol = Number(i); } });
    if (numCol < 0) return null;
    var col2 = {number:numCol, date:-1, amount:-1, merchant:-1};
    rows.slice(0, 50).forEach(function(row){
      row.forEach(function(cell, i){
        if (i === numCol) return;
        var v = String(cell).trim();
        if (col2.date < 0 && parseCsvDate(v)) col2.date = i;
        else if (col2.amount < 0 && v !== '' && !isNaN(Number(v.replace(/,/g, ''))) && /\d/.test(v)) col2.amount = i;
      });
    });
    return {headerRow:-1, col:col2};
  }
  function parseCsvDate(v){
    var t = String(v == null ? '' : v).trim();
    var m = t.match(/(\d{3,4})[\/\-.年](\d{1,2})[\/\-.月](\d{1,2})/);
    var y, mo, d;
    if (m) { y = Number(m[1]); mo = Number(m[2]); d = Number(m[3]); }
    else if (/^\d{8}$/.test(t)) { y = Number(t.slice(0, 4)); mo = Number(t.slice(4, 6)); d = Number(t.slice(6, 8)); }
    else if (/^\d{7}$/.test(t)) { y = Number(t.slice(0, 3)); mo = Number(t.slice(3, 5)); d = Number(t.slice(5, 7)); }
    else return '';
    if (y < 1911) y += 1911; /* 民國年 */
    var dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return '';
    return y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }
  function parseCsvAmount(v){
    var t = String(v == null ? '' : v).replace(/,/g, '').replace(/^(NT\$|\$|新台幣)/i, '').trim();
    if (!t) return null;
    var n = Number(t);
    return isFinite(n) ? n : null;
  }
  /* 回 {added:[...], dup:n, skipped:n};壞列跳過不整批失敗 */
  function parseInvoiceCsv(text){
    var rows = parseCsvRows(text);
    var found = findCsvColumns(rows);
    if (!found) throw new Error('找不到「發票號碼」欄位。請確認這是財政部電子發票平台或發票存摺匯出的 CSV，再試一次。');
    var col = found.col, out = [], skipped = 0;
    for (var r = found.headerRow + 1; r < rows.length; r++) {
      var cells = rows[r];
      if (!cells.some(function(c){ return String(c).trim() !== ''; })) continue;
      var number = invNumberKey(cells[col.number]);
      var date = col.date >= 0 ? parseCsvDate(cells[col.date]) : '';
      if (!/^[A-Z]{2}\d{8}$/.test(number) || !date) { skipped++; continue; }
      out.push({
        number:number, date:date,
        merchant: col.merchant >= 0 ? String(cells[col.merchant] || '').trim() : '',
        amount: col.amount >= 0 ? parseCsvAmount(cells[col.amount]) : null,
        source:'載具匯入'
      });
    }
    if (!out.length && !skipped) throw new Error('這個 CSV 裡沒有發票資料，請確認匯出時有選到發票，再試一次。');
    return {rows:out, skipped:skipped};
  }
  async function importInvoiceCsv(root, file){
    if (!file || INV.csvBusy) return;
    INV.csvBusy = true; INV.csvMsg = ''; INV.csvErr = false;
    paintInvoice(root);
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('檔案太大了（超過 10MB）。請分期別匯出小一點的 CSV 再試。');
      var text = decodeCsvText(await file.arrayBuffer());
      var parsed = parseInvoiceCsv(text);
      await ensureCsvLoaded();
      var seen = {};
      mergedInvoices().forEach(function(inv){ var k = invNumberKey(inv.number); if (k) seen[k] = 1; });
      var added = [], dup = 0;
      parsed.rows.forEach(function(inv){
        if (seen[inv.number]) { dup++; return; }
        seen[inv.number] = 1;
        added.push(inv);
      });
      INV.csv = INV.csv.concat(added);
      var saved = saveCsvStore();
      INV.csvMsg = '匯入完成：新增 ' + added.length + ' 張、重複 ' + dup + ' 張（已自動略過）、跳過 ' + parsed.skipped + ' 列（格式不對）。'
        + (added.length && !saved ? '這台裝置存不下，重新整理後匯入的發票會消失，請換一台裝置或清出空間再匯一次。' : '');
      if (added.length) {
        var latest = null;
        added.forEach(function(inv){
          var pp = parsePeriod('', inv.date);
          if (pp && (!latest || periodKey(pp) > periodKey(latest))) latest = pp;
        });
        if (latest) INV.period = latest;
      }
    } catch (e) {
      INV.csvErr = true;
      INV.csvMsg = e.message || '匯入失敗，請確認檔案後再試一次。';
    }
    INV.csvBusy = false;
    if (isActiveTab(root, 'invoice')) paintInvoice(root);
  }
  function invImportHtml(){
    return '<div class="inv-import">' +
      '<div class="inv-import-row">' +
      '<button type="button" class="inv-import-btn" data-inv-csv-btn' + (INV.csvBusy ? ' disabled' : '') + '>' + (INV.csvBusy ? '匯入中…' : '匯入載具發票') + '</button>' +
      '<span class="inv-import-note">財政部平台或發票存摺匯出的 CSV 直接選檔匯入。檔案只在這台裝置解析、不上傳，匯入的發票與 Gmail 的自動去重合併。</span>' +
      (INV.csv.length ? '<button type="button" class="inv-import-clear" data-inv-csv-clear>清除已匯入（' + INV.csv.length + ' 張）</button>' : '') +
      '</div>' +
      '<input type="file" accept=".csv,text/csv" data-inv-csv-file hidden aria-label="選擇載具發票 CSV 檔">' +
      '<details class="inv-help"><summary>怎麼匯出 CSV？</summary><ol>' +
      '<li>財政部電子發票整合服務平台：用手機條碼載具登入，到發票查詢選好期別，下載／匯出 CSV。</li>' +
      '<li>發票存摺 App：到發票列表或設定裡選匯出，存成 CSV 檔。</li>' +
      '<li>回到這裡按「匯入載具發票」，選剛剛那個 CSV 就好。重複匯同一份也沒關係，同號碼會自動略過。</li>' +
      '</ol></details>' +
      (INV.csvMsg ? '<div class="inv-csv-msg' + (INV.csvErr ? ' err' : '') + '" role="status" aria-live="polite">' + esc(INV.csvMsg) + '</div>' : '') +
      '</div>';
  }
  function bindInvImport(root){
    var main = root.querySelector('[data-hi-main]');
    var btn = main.querySelector('[data-inv-csv-btn]');
    var input = main.querySelector('[data-inv-csv-file]');
    if (btn && input) {
      btn.addEventListener('click', function(){ input.click(); });
      input.addEventListener('change', function(){
        var file = input.files && input.files[0];
        input.value = '';
        importInvoiceCsv(root, file);
      });
    }
    var clear = main.querySelector('[data-inv-csv-clear]');
    if (clear) clear.addEventListener('click', function(){
      if (!window.confirm('清除這台裝置上已匯入的 ' + INV.csv.length + ' 張載具發票？Gmail 的發票不受影響。')) return;
      INV.csv = [];
      saveCsvStore();
      INV.csvMsg = '已清除匯入的載具發票。';
      INV.csvErr = false;
      paintInvoice(root);
    });
  }
  async function fetchInvoices(){
    var tok = await accessToken();
    var r;
    try {
      r = await fetch(SB + '/functions/v1/helm-invoice-bridge', {
        method:'POST',
        headers:{apikey:ANON, Authorization:'Bearer ' + (tok || ANON), 'Content-Type':'application/json'},
        body: JSON.stringify({action:'read'}),
        signal: readSignal(12000)
      });
    } catch (e) { throw new Error('連不上發票服務，請檢查網路後再試。'); }
    if (r.status === 401 || r.status === 403) throw new Error('登入授權已過期，請重新登入後再試。');
    if (r.status === 404) throw new Error('發票服務尚未開通，請稍後再試。');
    if (!r.ok) throw new Error('發票讀取失敗，請稍後再試（HTTP ' + r.status + '）。');
    var j = await r.json().catch(function(){ return null; });
    if (!j || !Array.isArray(j.invoices)) throw new Error('發票資料格式不對，請稍後再試。');
    return {invoices:j.invoices, winning:Array.isArray(j.winning) ? j.winning : []};
  }
  async function loadInvoice(root){
    if (!isActiveTab(root, 'invoice')) return;
    var status = root.querySelector('[data-hi-status]');
    if (!hiQuiet && !INV.data) {
      status.textContent = '讀取中…';
      root.querySelector('[data-hi-main]').innerHTML = '<p class="hi-status">發票讀取中…</p>';
    }
    try {
      var fetched = await Promise.all([fetchInvoices(), ensureCsvLoaded()]);
      INV.data = fetched[0];
      INV.err = '';
      if (!INV.period) {
        var latest = null;
        mergedInvoices().forEach(function(inv){
          var p = parsePeriod(inv.period, inv.date);
          if (p && (!latest || periodKey(p) > periodKey(latest))) latest = p;
        });
        var t = todayTW().split('-');
        INV.period = latest || periodOf(Number(t[0]), Number(t[1]));
      }
    } catch (e) {
      await ensureCsvLoaded();
      INV.err = e.message || '發票讀取失敗，請稍後再試。';
      if (!INV.period) { var t2 = todayTW().split('-'); INV.period = periodOf(Number(t2[0]), Number(t2[1])); }
    }
    if (!isActiveTab(root, 'invoice')) return;
    paintInvoice(root);
    status.textContent = INV.err ? INV.err : ('已更新 · ' + new Date().toLocaleTimeString('zh-TW', {hour:'2-digit', minute:'2-digit'}));
  }
  function paintInvoice(root){
    if (hiDefer('invest', function(){ paintInvoice(root); })) return;
    var main = root.querySelector('[data-hi-main]');
    var p = INV.period;
    var nav = '<div class="inv-nav"><button type="button" data-inv-prev aria-label="上一期">◀</button>' +
      '<div class="inv-period">' + esc(periodLabel(p)) + '</div>' +
      '<button type="button" data-inv-next aria-label="下一期">▶</button></div>';
    function bindNav(){
      main.querySelector('[data-inv-prev]').addEventListener('click', function(){ INV.period = shiftPeriod(INV.period, -1); paintInvoice(root); });
      main.querySelector('[data-inv-next]').addEventListener('click', function(){ INV.period = shiftPeriod(INV.period, 1); paintInvoice(root); });
    }
    if (INV.err && !INV.data && !INV.csv.length) {
      main.innerHTML = nav + invImportHtml() + '<p class="hi-status">' + esc(INV.err) + '</p><button type="button" class="hi-retry" data-inv-retry>重新讀取</button>';
      bindNav();
      bindInvImport(root);
      main.querySelector('[data-inv-retry]').addEventListener('click', function(){ INV.err=''; loadInvoice(root); });
      return;
    }
    var key = periodKey(p);
    var win = null;
    ((INV.data && INV.data.winning) || []).forEach(function(w){
      var wp = parsePeriod(w.period, '');
      if (wp && periodKey(wp) === key) win = w;
    });
    /* 中獎置頂(不用往下滑找),其餘新到舊 */
    function isWinInv(inv){ return !!(matchPrize(inv.number, win) || inv.win); }
    var list = mergedInvoices().filter(function(inv){
      var ip = parsePeriod(inv.period, inv.date);
      return ip && periodKey(ip) === key;
    }).sort(function(a, b){
      var aw = isWinInv(a) ? 0 : 1, bw = isWinInv(b) ? 0 : 1;
      if (aw !== bw) return aw - bw;
      return String(a.date || '') < String(b.date || '') ? 1 : -1;
    });
    var total = 0, winCount = 0;
    var rows = list.map(function(inv){
      var amt = (inv.amount == null || inv.amount === '' || isNaN(Number(inv.amount))) ? null : Number(inv.amount);
      if (amt != null) total += amt;
      var prize = matchPrize(inv.number, win);
      var state, stateCls = '';
      if (prize) {
        winCount++;
        var prizeAmt = inv.prizeAmount != null && !isNaN(Number(inv.prizeAmount)) ? Number(inv.prizeAmount) : PRIZE_AMOUNTS[prize];
        state = '中獎 · ' + (inv.prize || prize) + (prizeAmt ? ' ' + fmt(prizeAmt, 0) + ' 元' : '') + (inv.claimed ? ' · 已領獎' : '');
        stateCls = ' win';
      } else if (win) {
        state = '未中獎';
      } else if (inv.win) {
        winCount++;
        state = '中獎' + (inv.prize ? ' · ' + inv.prize : '') + (inv.prizeAmount ? ' ' + fmt(inv.prizeAmount, 0) + ' 元' : '') + (inv.claimed ? ' · 已領獎' : '');
        stateCls = ' win';
      } else {
        state = '尚未開獎';
      }
      var dparts = String(inv.date || '').split('-');
      var day = dparts.length === 3 ? String(Number(dparts[2])) : '—';
      var mon = dparts.length === 3 ? Number(dparts[1]) + '月' : '';
      return '<div class="inv-row' + stateCls + '">' +
        '<div class="inv-day"><b>' + esc(day) + '</b><span>' + esc(mon) + '</span></div>' +
        '<div class="inv-merchant">' + esc(inv.merchant || '（未知商家）') + (inv.category ? '<span class="inv-cat">' + esc(inv.category) + '</span>' : '') + '</div>' +
        '<div class="inv-amt">' + (amt == null ? '—' : fmt(amt, 0)) + '</div>' +
        '<div class="inv-num">' + esc(inv.number || '') + '<span class="inv-src">' + esc(inv.source || 'Gmail') + '</span></div>' +
        '<div class="inv-state' + stateCls + '">' + esc(state) + '</div></div>';
    });
    var dd = drawDate(p);
    var dleft = daysUntil(dd);
    var countdown = win ? '已開獎'
      : dleft > 0 ? '還有 ' + dleft + ' 天開獎（' + Number(dd.slice(5,7)) + '月25日）'
      : dleft === 0 ? '今天開獎（25日）'
      : '開獎日已到，中獎號碼尚未公布';
    var winNums = '';
    if (win) {
      var firsts = winList(win.firstPrizes).map(function(f){ return invDigits(f).slice(-8); }).filter(Boolean);
      var extras = winList(win.extraSixth).map(function(f){ return invDigits(f).slice(-3); }).filter(Boolean);
      winNums = '<details class="inv-winnums"><summary>本期中獎號碼</summary>' +
        (win.specialPrize ? '<div>特別獎 ' + esc(invDigits(win.specialPrize).slice(-8)) + '</div>' : '') +
        (win.grandPrize ? '<div>特獎 ' + esc(invDigits(win.grandPrize).slice(-8)) + '</div>' : '') +
        (firsts.length ? '<div>頭獎 ' + esc(firsts.join('、')) + '</div>' : '') +
        (extras.length ? '<div>增開六獎 ' + esc(extras.join('、')) + '</div>' : '') +
        '</details>';
    }
    main.innerHTML = nav + invImportHtml() +
      (INV.err && !INV.data ? '<p class="hi-status">Gmail 發票暫時讀不到（' + esc(INV.err) + '），先顯示已匯入的載具發票。</p>' : '') +
      '<div class="inv-meta"><span class="inv-countdown">' + esc(countdown) + '</span>' +
      '<span>共 <b>' + list.length + ' 張</b></span><span>總金額 <b>' + fmt(total, 0) + ' 元</b></span>' +
      (winCount ? '<span>中獎 <b>' + winCount + ' 張</b></span>' : '') + '</div>' +
      winNums +
      (rows.length ? '<div class="inv-list">' + rows.join('') + '</div>'
                   : '<p class="hi-status">這一期還沒有發票。</p>');
    bindNav();
    bindInvImport(root);
  }

  /* 總覽:小卡一眼看完。投資/發票點進內建分頁,不跳外站。
     載入(2026-12-28):五個來源平行抓、四張卡各自骨架先出、哪張先回來哪張先更新,
     發票/行情慢不擋應收與訂閱;讀取逾時 12 秒白話提示。 */
  async function loadDash(root){
    var status = root.querySelector('[data-hi-status]');
    var main = root.querySelector('[data-hi-main]');
    if (hiDefer('invest', function(){ loadDash(root); })) return;
    function tileHtml(key, icon, label, value, sub, go, cls){
      return '<div class="hi-block ' + cls + '" data-hi-tile="' + key + '" data-hi-go="' + go + '" role="button" tabindex="0" aria-label="' + label + '"><span class="hi-ico" aria-hidden="true">' + icon + '</span><span class="hi-chev" aria-hidden="true">›</span><small>' + label + '</small><b>' + value + '</b><span>' + sub + '</span></div>';
    }
    function paintTile(key, icon, label, value, sub, go, cls){
      if (!isActiveTab(root, 'dash')) return;
      var el = main.querySelector('[data-hi-tile="' + key + '"]');
      if (!el) return;
      var tmp = document.createElement('div');
      tmp.innerHTML = tileHtml(key, icon, label, value, sub, go, cls);
      el.replaceWith(tmp.firstChild);
    }
    if (!hiQuiet || !main.querySelector('[data-hi-tile]')) {
      status.textContent = '讀取中…';
      main.innerHTML = '<div class="hi-dash hi-dash-compact" aria-busy="true">' +
        tileHtml('recv', '↩', '還沒收到的錢', '…', '讀取中', 'recv', 'hi-b-recv') +
        tileHtml('invest', '↗', '投資市值', '…', '讀取中', 'invest', 'hi-b-invest') +
        tileHtml('invoice', '▤', '發票', '…', '讀取中', 'invoice', 'hi-b-invoice') +
        tileHtml('subs', '↻', '訂閱服務', '…', '讀取中', 'subs', 'hi-b-subs') +
      '</div>';
      if (!main.__hiTileBound) {
        main.__hiTileBound = true;
        main.addEventListener('click', function(event){
          var tile = event.target.closest && event.target.closest('[data-hi-go]');
          if (!tile || !main.contains(tile)) return;
          var selection = document.getSelection();
          if (event.detail && selection && !selection.isCollapsed && selection.rangeCount && selection.getRangeAt(0).intersectsNode(tile)) return;
          activate(root, tile.getAttribute('data-hi-go'));
        });
        main.addEventListener('keydown', function(event){
          var tile = event.target.closest && event.target.closest('[data-hi-go]');
          if (!tile || !main.contains(tile)) return;
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); activate(root, tile.getAttribute('data-hi-go')); }
        });
      }
    }
    var errors = [];
    var recvP = rpc('helm_issue_amounts_v1', {}, 12000).then(function(tcList){
      var unrecvCount = 0, unrecv = 0, overdueCount = 0;
      tcList.forEach(function(x){ var kind = displayKind(x.amount_kind); if (x.amount == null) return; if (kind === '應收' && tcRemaining(x) > 0){ unrecvCount++; unrecv += tcRemaining(x); if (x.created_at && (Date.now() - new Date(x.created_at).getTime()) > 30 * 86400000) overdueCount++; } });
      paintTile('recv', '↩', '還沒收到的錢', fmt(unrecv, 0), unrecvCount + ' 筆待收' + (overdueCount ? ' · <span class="hi-warn">' + overdueCount + ' 筆逾30天</span>' : ''), 'recv', 'hi-b-recv');
    }).catch(function(e){
      errors.push('任務卡金額：' + e.message);
      paintTile('recv', '↩', '還沒收到的錢', '暫時無法取得', '', 'recv', 'hi-b-recv');
    });
    var subsP = q('investment_subscriptions?select=id,active,next_renewal_on').then(function(subs){
      var act = subs.filter(function(x){ return x.active; });
      var expired = act.filter(function(x){ return daysUntil(x.next_renewal_on) < 0; }).length;
      var soon = act.filter(function(x){ var d = daysUntil(x.next_renewal_on); return d >= 0 && d <= 30; }).length;
      paintTile('subs', '↻', '訂閱服務', act.length + ' 個', (expired ? '<span class="hi-warn">⚠ ' + expired + ' 個已過期</span>' : '') + (expired && soon ? '<br>' : '') + (soon ? '<span class="hi-warn">⚠ ' + soon + ' 個 30 天內到期</span>' : (expired ? '' : '30 天內無到期')), 'subs', 'hi-b-subs');
    }).catch(function(e){
      errors.push('訂閱服務：' + e.message);
      paintTile('subs', '↻', '訂閱服務', '暫時無法取得', '', 'subs', 'hi-b-subs');
    });
    var investP = q('investment_current_positions_view?select=symbol,market,quantity,invested_cost,realized_pnl,currency,position_status').then(async function(pos){
      var curPos = pos.filter(function(p){ return p.position_status === 'current' && Number(p.quantity) > 0; });
      paintTile('invest', '↗', '投資市值', curPos.length + ' 檔在手', '行情讀取中…', 'invest', 'hi-b-invest');
      var qparams = [], qseen = {};
      curPos.forEach(function(x){ var prm = quoteParam(x.symbol, x.market); if (prm && !qseen[prm]) { qseen[prm] = 1; qparams.push(prm); } });
      var quotes = {};
      try { quotes = await fetchQuotes(qparams); } catch (e) { quotes = {}; }
      var mvSum = 0, costSum = 0, quotedN = 0;
      curPos.forEach(function(x){
        if ((x.currency || 'TWD') !== 'TWD') return;
        var qt = quoteFor(quotes, x);
        if (qt && qt.price != null) { quotedN++; mvSum += Number(qt.price) * Number(x.quantity || 0); costSum += Number(x.invested_cost || 0); }
      });
      if (quotedN) {
        var plTwd = mvSum - costSum;
        var plPct = costSum ? (plTwd / costSum * 100) : null;
        paintTile('invest', '↗', '投資市值', fmt(mvSum, 0),
          '未實現 <span class="' + (plTwd > 0 ? 'hi-pl-up' : plTwd < 0 ? 'hi-pl-dn' : '') + '">' + signedFmt(plTwd) + (plPct != null ? ' (' + (plPct > 0 ? '+' : '') + plPct.toFixed(1) + '%)' : '') + '</span><br>' + curPos.length + ' 檔 · 延遲行情',
          'invest', 'hi-b-invest');
      } else {
        paintTile('invest', '↗', '投資市值', curPos.length + ' 檔在手', curPos.length + ' 檔 · 行情暫缺', 'invest', 'hi-b-invest');
      }
    }).catch(function(e){
      paintTile('invest', '↗', '投資市值', '暫時無法取得', '', 'invest', 'hi-b-invest');
    });
    var invP = Promise.all([fetchInvoices(), ensureCsvLoaded()]).then(function(fetched){
      var invData = fetched[0];
      var tNow = todayTW().split('-');
      var curP = periodOf(Number(tNow[0]), Number(tNow[1]));
      var curKey = periodKey(curP);
      var winCur = null;
      (invData.winning || []).forEach(function(w){ var wp = parsePeriod(w.period, ''); if (wp && periodKey(wp) === curKey) winCur = w; });
      var curInvs = mergedInvoices(invData.invoices).filter(function(inv){ var ip = parsePeriod(inv.period, inv.date); return ip && periodKey(ip) === curKey; });
      var winN = curInvs.filter(function(inv){ return !!(matchPrize(inv.number, winCur) || inv.win); }).length;
      paintTile('invoice', '▤', '發票', curInvs.length + ' 張',
        periodLabel(curP) + (winCur ? (winN ? ' · <span class="hi-warn">中獎 ' + winN + ' 張</span>' : ' · 未中獎') : ' · 尚未開獎'),
        'invoice', 'hi-b-invoice');
    }).catch(function(e){
      paintTile('invoice', '▤', '發票', '對獎彙總', '點進看本期發票與中獎', 'invoice', 'hi-b-invoice');
    });
    await Promise.allSettled([recvP, subsP, investP, invP]);
    if (!isActiveTab(root, 'dash')) return;
    var dash = main.querySelector('.hi-dash');
    if (dash) dash.removeAttribute('aria-busy');
    status.textContent = errors.join(' · ') || ('已更新 · ' + new Date().toLocaleTimeString('zh-TW', {hour:'2-digit', minute:'2-digit'}));
  }

  function closeDrawer(){
    var backdrop = document.querySelector('button.helm-backdrop');
    if (backdrop && backdrop.getBoundingClientRect().width > 0) backdrop.click();
  }

  var closeInvest = null;
  var investRoot = null;
  var hiQuiet = false;
  /* 背景刷新套用守衛：正在輸入/開彈窗選單時延後重繪，閒置才套用（資料已更新在 state）。 */
  function hiDefer(key, fn){
    if (!hiQuiet || !window.HelmRefresh || !window.HelmRefresh.busy()) return false;
    window.HelmRefresh.whenIdle(key, function(){ hiQuiet = true; try { fn(); } finally { hiQuiet = false; } });
    return true;
  }
  var investRefreshTimer = 0;
  var investOffReturn = function(){};

  function quietReload(root, reason){
    var on = root.isConnected ? root.querySelector('[data-hi-tab].on') : null;
    var tb = on && on.getAttribute('data-hi-tab');
    if (!tb) return;
    var loader = {subs:loadSubs,dash:loadDash,invest:loadInvest,recv:loadReceivables,invoice:loadInvoice}[tb] || loadDash;
    void window.HelmRefresh.run('invest', reason, async function(){
      hiQuiet = true;
      try { await loader(root); } finally { hiQuiet = false; }
    }, {current:function(){ return root.isConnected && isActiveTab(root, tb); }, join:true, maxAgeMs: reason==='background' ? undefined : window.HelmRefresh.cadenceMs});
  }
  window.__helmInvestOpen = function (tab) {
    ensureStyle();
    closeDrawer();
    if (closeInvest && investRoot.isConnected && !tab) return;
    if (closeInvest) closeInvest();
    var investButton = Array.prototype.find.call(document.querySelectorAll('aside.tf-nav button'), function(button){
      return button.textContent.indexOf('海門望潮') >= 0;
    });
    Array.prototype.forEach.call(document.querySelectorAll('aside.tf-nav button'), function(button){
      if (button.textContent.indexOf('海門望潮') >= 0) { markSeaCurrent(button); }
    });
    var root = investRoot = document.createElement('div');
    root.id = 'helm-invest-overlay';
    root.tabIndex = -1;
    root.innerHTML = '<div class="hi-head"><h2>海門望潮</h2><span class="hi-status" data-hi-status></span></div><div class="hi-tabs" role="tablist"><span class="hi-seg-thumb" aria-hidden="true"></span><button type="button" role="tab" data-hi-tab="dash" class="on"><span class="hi-seg-ico" aria-hidden="true">◎</span>總覽</button><button type="button" role="tab" data-hi-tab="invest"><span class="hi-seg-ico" aria-hidden="true">↗</span>投資</button><button type="button" role="tab" data-hi-tab="recv"><span class="hi-seg-ico" aria-hidden="true">↩</span>應收</button><button type="button" role="tab" data-hi-tab="subs"><span class="hi-seg-ico" aria-hidden="true">↻</span>訂閱與現額</button><button type="button" role="tab" data-hi-tab="invoice"><span class="hi-seg-ico" aria-hidden="true">▤</span>發票</button></div><div data-hi-main></div>';
    var closeOnNav = function(e){
      var button = e.target.closest && e.target.closest('aside.tf-nav button');
      if (button && button !== investButton) closeAll();
    };
    var closeAll = closeInvest = function(){
      if (investRefreshTimer && investRefreshTimer.clear) investRefreshTimer.clear();
      investOffReturn();
      document.removeEventListener('click', closeOnNav, true);
      document.removeEventListener('keydown', onSeaEscape, true);
      window.removeEventListener('resize', onSegResize);
      unmount();
      document.querySelectorAll('[data-helm-invest-open]').forEach(function(s){ s.removeAttribute('data-helm-invest-open'); });
      Array.prototype.forEach.call(document.querySelectorAll('[data-helm-invest-current]'), function(b){ b.removeAttribute('data-helm-invest-current'); b.removeAttribute('aria-current'); b.style.removeProperty('background-color'); b.style.removeProperty('background-image'); b.style.removeProperty('color'); b.style.removeProperty('box-shadow'); b.style.removeProperty('font-weight'); });
      root.remove();
      closeInvest = null;
      investRoot = null;
    };
    var unmount = mountInvest(root, closeAll);
    document.addEventListener('click', closeOnNav, true);
    var onSegResize = function(){ positionSeg(root); };
    window.addEventListener('resize', onSegResize);
    /* 文件層監聽:重繪後焦點可能掉回 body,只掛 root 會漏接 Escape。海門關閉即移除。 */
    var onSeaEscape = function(e){
      if (e.key !== 'Escape' || e.isComposing || !root.isConnected) return;
      var t = e.target;
      if (t && t.closest && t.closest('[role="dialog"]') && !root.contains(t)) return;
      /* Escape 一致(與千帆同一套):表單開著只關表單,沒表單才離開海門。
         千帆開啟時派送的強制關閉事件(__helmForceClose)不受表單影響。 */
      if (!e.__helmForceClose && (SZ.formOpen || SZ.cardFormOpen) && root.querySelector('.sz-form')) {
        SZ.formOpen = false; SZ.cardFormOpen = false; SZ.editing = null; paint(root); root.focus({ preventScroll: true }); return;
      }
      if (!e.__helmForceClose && isActiveTab(root, 'subs') && (SZ.openId || SZ.cardOpenId || SZ.payOpenId)) {
        SZ.openId = null; SZ.cardOpenId = null; SZ.payOpenId = null; SZ.ledgerFor = null; paint(root); root.focus({ preventScroll: true }); return;
      }
      closeAll();
    };
    document.addEventListener('keydown', onSeaEscape, true);
    root.focus({ preventScroll: true });
    Array.prototype.forEach.call(root.querySelectorAll('[data-hi-tab]'), function(btn){
      btn.addEventListener('click', function(){
        activate(root, btn.getAttribute('data-hi-tab'));
      });
    });
    activate(root, ['dash','invest','recv','subs','invoice'].indexOf(tab) >= 0 ? tab : location.hash === '#subs' ? 'subs' : location.hash === '#invoice' ? 'invoice' : location.hash === '#invest' ? 'invest' : 'dash');
    investRefreshTimer = window.HelmRefresh.every(window.HelmRefresh.cadenceMs, function(){ quietReload(root, 'background'); });
    investOffReturn = window.HelmRefresh.onReturn(function(reason){ quietReload(root, reason); });
  };
})();
