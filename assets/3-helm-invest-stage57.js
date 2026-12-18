/* HELM native 海門望潮 (stage54). stage93: 總覽三色塊 dashboard（紫投資/黃應收款/綠訂閱）為預設著陸；蓋版在桌面版停靠頂欄與左側導航旁，不再蓋住整個畫面（手機版維持全螢幕）。
   Original stage54 note: 投資總覽 read-only + 訂閱與現額 + 關注 (watchlist, per-user RLS).
   Exposes window.__helmInvestOpen(). stage57 adds free delayed quotes (edge function) on 投資總覽 + 關注. */
(function () {
  if (window.__helmInvest) return; window.__helmInvest = 1;
  var SB = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  function esc(v){ return String(v==null?'':v).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function fmt(n, d){ if (n==null || n==='' || isNaN(Number(n))) return '—'; return Number(n).toLocaleString('zh-TW', {maximumFractionDigits: d==null?2:d}); }
  async function accessToken() {
    /* The main app owns, refreshes and stores the login. This file keeps no private session and never refreshes. */
    try { if (typeof window.__helmAccessToken === 'function') { var t = await window.__helmAccessToken(); if (t) return t; } } catch (e) {}
    return '';
  }
  async function q(path){
    var tok = await accessToken();
    var r = await fetch(SB + '/rest/v1/' + path, {headers:{apikey:ANON, Authorization:'Bearer '+(tok||ANON)}});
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
  async function rpc(name, payload){
    var tok = await accessToken();
    var r = await fetch(SB + '/rest/v1/rpc/' + name, {method:'POST', headers:{apikey:ANON, Authorization:'Bearer '+(tok||ANON), 'Content-Type':'application/json'}, body:JSON.stringify(payload||{})});
    if (!r.ok) { var t = await r.text(); throw new Error('操作失敗（HTTP ' + r.status + '）' + t.slice(0,120)); }
    return r.json();
  }
  window.__helmInvestRpc = rpc;

  // Mounted cards share the latest read, whether it came from the board or the 應收 tab.
  var boardAmounts = new Map();
  var boardAmountRequest;
  var boardAmountStatus = 'loading';
  var boardAmountListeners = new Set();

  function publishBoardAmountStatus(status){
    boardAmountStatus = status;
    boardAmountListeners.forEach(function(listener){ listener(); });
  }

  function readBoardAmounts(syncTable){
    var request = boardAmountRequest = rpc('helm_issue_amounts_v1', {}).then(function(rows){
      if (!Array.isArray(rows)) throw new Error('讀取失敗');
      return rows;
    });
    publishBoardAmountStatus('loading');
    request.then(function(rows){
      if (request !== boardAmountRequest) return;
      boardAmounts = new Map(rows.map(function(row){
        return [String(row.id), Object.assign({}, row)];
      }));
      publishBoardAmountStatus('ready');
      if (syncTable) syncTaskAmountTable(rows);
    }, function(){
      if (request !== boardAmountRequest) return;
      boardAmountRequest = null;
      publishBoardAmountStatus('error');
    });
    return request;
  }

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
      boardAmounts.clear();
      publishBoardAmountStatus('loading');
    },
    refresh: function(){
      boardAmountRequest = null;
      if (boardAmountListeners.size || investRoot?.querySelector('[data-hi-tcamt]')) readBoardAmounts(true);
      else publishBoardAmountStatus('loading');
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
  function table(heads, rows){
    return '<div class="hi-table-wrap"><table class="hi-table"><thead><tr>'+heads.map(function(h){return '<th>'+esc(h)+'</th>';}).join('')+'</tr></thead><tbody>'+
      (rows.length ? rows.join('') : '<tr><td colspan="'+heads.length+'" class="hi-empty">目前沒有資料</td></tr>') +
      '</tbody></table></div>';
  }
  function tds(vals){ return '<tr>'+vals.map(function(v){ return '<td>'+v+'</td>'; }).join('')+'</tr>'; }
  function moneyByCurrency(map){ var ks = Object.keys(map); if (!ks.length) return '—'; return ks.map(function(k){ return fmt(map[k],0)+' '+k; }).join(' · '); }
  var COLL = {received:1, collected:1, '已收':1};

  /* ---- 延遲行情 (stage57): free quotes via stock-quotes edge function; TW official delayed / US ~15 min ---- */
  function quoteParam(symbol, market){
    var s = String(symbol||'').trim().toUpperCase();
    var m = String(market||'').toUpperCase();
    if (!s) return null;
    if (/^\d/.test(s)) return (m.indexOf('OTC') >= 0 || m.indexOf('上櫃') >= 0 ? 'OTC:' : 'TW:') + s;
    return 'US:' + s;
  }
  async function fetchQuotes(params){
    if (!params.length) return {};
    var r = await fetch(SB + '/functions/v1/stock-quotes?symbols=' + encodeURIComponent(params.join(',')), {headers:{apikey:ANON}});
    var j = await r.json();
    var map = {};
    ((j && j.rows) || []).forEach(function(row){ if (row && row.symbol && !row.error) map[row.market + ':' + String(row.symbol).toUpperCase()] = row; });
    return map;
  }
  function quoteStamp(q){
    if (q.dailyDate) {
      var d = String(q.dailyDate);
      if (d.length === 7) d = (Number(d.slice(0,3)) + 1911) + '-' + d.slice(3,5) + '-' + d.slice(5,7);
      return '昨收 ' + d + ' · 延遲';
    }
    if (q.quoteTime) { var t = new Date(q.quoteTime); if (!isNaN(t)) return t.toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit'}) + ' · 延遲'; }
    return '延遲';
  }
  function quoteCell(q){
    var up = q.changePct != null && q.changePct > 0, dn = q.changePct != null && q.changePct < 0;
    var color = up ? 'var(--danger,#f34e52)' : dn ? 'var(--success,#43bc58)' : 'var(--text-primary,#1b1b1b)';
    var pct = q.changePct == null ? '' : ' <small style="color:' + color + '">' + (q.changePct > 0 ? '+' : '') + q.changePct + '%</small>';
    return '<b>' + fmt(q.price, 2) + ' ' + esc(q.currency || '') + '</b>' + pct;
  }
  async function loadQuotesBox(root, cur){
    var box = root.querySelector('[data-hi-quotes]');
    if (!box) return;
    var params = [], seen = {};
    (cur||[]).forEach(function(p){
      var prm = quoteParam(p.symbol, p.market);
      if (prm && !seen[prm]) { seen[prm] = 1; params.push(prm); }
    });
    if (!params.length) { box.innerHTML = ''; return; }
    box.innerHTML = '<h3>延遲行情 <small class="hi-dim">非即時 · 載入中…</small></h3>';
    try {
      var map = await fetchQuotes(params);
      var rows = [];
      (cur||[]).forEach(function(p){
        var sym = String(p.symbol||'').trim().toUpperCase();
        var q = map['TW:' + sym] || map['US:' + sym];
        if (!q || q.price == null) return;
        var mv = q.price * Number(p.quantity||0);
        var pl = mv - Number(p.invested_cost||0);
        rows.push(tds([
          '<b>'+esc(p.name||p.symbol)+'</b><br><small class="hi-dim">'+esc(p.symbol)+'</small>',
          quoteCell(q),
          fmt(mv,0)+' '+esc(q.currency||p.currency||''),
          '<span style="color:'+(pl>0?'var(--danger,#f34e52)':pl<0?'var(--success,#43bc58)':'var(--text-primary,#1b1b1b)')+'">'+fmt(pl,0)+'</span>',
          '<small class="hi-dim">'+esc(quoteStamp(q))+'</small>'
        ]));
      });
      box.innerHTML = rows.length
        ? '<h3>延遲行情 <small class="hi-dim">非即時，僅供參考</small></h3>' + table(['名稱','現價（延遲）','約當市值','未實現損益','資料時間'], rows)
        : '<h3>延遲行情 <small class="hi-dim">暫時查不到報價</small></h3>';
    } catch (e) {
      box.innerHTML = '<h3>延遲行情 <small class="hi-dim">暫時查不到報價</small></h3>';
    }
  }
  async function loadWatchQuotes(root){
    var main = root.querySelector('[data-hi-main]');
    var box = main ? main.querySelector('[data-wl-quotes]') : null;
    if (!box) return;
    var params = [], seen = {};
    (wlState.items||[]).forEach(function(it){
      var prm = quoteParam(it.symbol, '');
      if (prm && !seen[prm]) { seen[prm] = 1; params.push(prm); }
    });
    if (!params.length) { box.innerHTML = ''; return; }
    box.innerHTML = '<p class="hi-status">延遲行情載入中…</p>';
    try {
      var map = await fetchQuotes(params);
      var rows = [];
      (wlState.items||[]).forEach(function(it){
        var sym = String(it.symbol||'').trim().toUpperCase();
        var q = map['TW:' + sym] || map['US:' + sym];
        if (!q || q.price == null) return;
        rows.push(tds([
          '<b>'+esc(it.symbol)+'</b>',
          esc(q.name||''),
          quoteCell(q),
          '<small class="hi-dim">'+esc(quoteStamp(q))+'</small>'
        ]));
      });
      box.innerHTML = rows.length
        ? '<h3>延遲行情 <small class="hi-dim">非即時，僅供參考</small></h3>' + table(['代號','名稱','現價（延遲）','資料時間'], rows)
        : '<p class="hi-status">暫時查不到報價。</p>';
    } catch (e) {
      box.innerHTML = '<p class="hi-status">暫時查不到報價。</p>';
    }
  }

  async function load(root){
    var status = root.querySelector('[data-hi-status]');
    if (!hiQuiet) status.textContent = '讀取中…';
    try {
      var pos = await q('investment_current_positions_view?select=symbol,name,market,asset_type,quantity,avg_cost,invested_cost,realized_pnl,currency,position_status&order=market,symbol');
      var recv = await q('investment_receivables?select=amount,currency,status');
      var tx = await q('transactions?select=trade_date,trade_type,symbol,name,quantity,price,net_amount,currency&order=trade_date.desc,created_at.desc&limit=20');
      if (!isActiveTab(root, 'overview')) return;
      render(root, pos, recv, tx);
      status.textContent = '已更新 · ' + new Date().toLocaleTimeString('zh-TW', {hour:'2-digit', minute:'2-digit'});
    } catch (e) { if (isActiveTab(root, 'overview')) status.textContent = e.message || '讀取失敗'; }
  }

  function render(root, pos, recv, tx){
    if (hiDefer('invest', function(){ render(root, pos, recv, tx); })) return;
    var cur = pos.filter(function(p){ return p.position_status === 'current' && Number(p.quantity) > 0; });
    var sum = {};
    cur.forEach(function(p){ var c = p.currency || '?'; sum[c] = (sum[c]||0) + Number(p.invested_cost||0); });
    var realized = {};
    pos.forEach(function(p){ var c = p.currency || '?'; realized[c] = (realized[c]||0) + Number(p.realized_pnl||0); });
    var pend = recv.filter(function(r){ return !COLL[String(r.status||'').toLowerCase()] && !COLL[r.status]; });
    var pendSum = {};
    pend.forEach(function(r){ var c = r.currency || 'TWD'; pendSum[c] = (pendSum[c]||0) + Number(r.amount||0); });
    function money(map){ var ks = Object.keys(map); if (!ks.length) return '—'; return ks.map(function(k){ return fmt(map[k],0)+' '+k; }).join(' · '); }

    var holdRows = cur.map(function(p){
      return tds([
        '<b>'+esc(p.name||p.symbol)+'</b><br><small class="hi-dim">'+esc(p.symbol)+' · '+esc(p.market||'')+'</small>',
        fmt(p.quantity,0),
        fmt(p.avg_cost),
        fmt(p.invested_cost,0)+' '+esc(p.currency||''),
        fmt(p.realized_pnl,0)
      ]);
    });
    var txRows = tx.map(function(t){
      return tds([
        esc(t.trade_date||'—'),
        esc(t.trade_type||'—'),
        '<b>'+esc(t.name||t.symbol)+'</b> <small class="hi-dim">'+esc(t.symbol||'')+'</small>',
        fmt(t.quantity,0),
        fmt(t.price),
        fmt(t.net_amount,0)+' '+esc(t.currency||'')
      ]);
    });

    root.querySelector('[data-hi-main]').innerHTML =
      '<div class="hi-note">唯讀 · 行情為免費延遲報價（台股官方延遲／美股約延遲 15 分鐘），市值僅供參考。</div>'+
      '<div class="hi-cards">'+
        card('在手持股', cur.length + ' 檔', '')+
        card('全部投入成本', money(sum), '依幣別分開，不換匯')+
        card('已實現損益', money(realized), '自持股基準起')+
        card('待收應收款', pend.length + ' 筆', money(pendSum))+
      '</div>'+
      '<div data-hi-quotes></div>'+
      '<h3>持股（在手）</h3>'+ table(['名稱','股數','平均成本','投入成本','已實現損益'], holdRows)+
      '<h3>最近交易（20 筆）</h3>'+ table(['日期','類型','名稱','股數','價格','淨額'], txRows);
    loadQuotesBox(root, cur);
  }

  async function loadReceivables(root){
    var status = root.querySelector('[data-hi-status]');
    if (hiQuiet && root.querySelector('#hi-recv') && root.querySelector('[data-hi-tcamt]')) {
      status.textContent = '已更新 · ' + new Date().toLocaleTimeString('zh-TW', {hour:'2-digit', minute:'2-digit'});
      await tcLoad(root);
      return;
    }
    root.querySelector('[data-hi-main]').innerHTML =
      '<h3 id="hi-recv" style="margin:4px 0 6px;font-size:17px;font-weight:600;letter-spacing:.01em;">應收／應付</h3>'+
      '<div class="hi-note" style="color:var(--text-tertiary,#747477);opacity:1;">檢視頁：款項一律在任務卡片的款項區編輯。</div>'+
      '<div data-hi-tcamt><p class="hi-status">讀取中…</p></div>';
    status.textContent = '已更新 · ' + new Date().toLocaleTimeString('zh-TW', {hour:'2-digit', minute:'2-digit'});
    tcLoad(root);
  }

  /* ---- 任務卡金額 (stage93: merged from helm-receivables-stage53b; same RPCs, same sidecar table) ---- */
  var TC = {tasks:[], only:true, unrecv:false, filter:'', busy:false};
  function tcReceived(x){ var r = Number(x.received_amount); return Number.isFinite(r) && r > 0 ? r : 0; }
  function tcRemaining(x){ var a = Number(x.amount); if (!Number.isFinite(a)) return 0; return Math.max(a - tcReceived(x), 0); }
  function tcRecvDate(x){ return x.received_at ? String(x.received_at).slice(0, 10) : ''; }
  var TC_KINDS = ['應收','應付'];
  var TC_STATUS = {backlog:'Backlog', todo:'To do', in_progress:'In progress', in_review:'In review', blocked:'Blocked', done:'完成', cancelled:'已取消'};
  async function tcLoad(root){
    var box = root.querySelector('[data-hi-tcamt]');
    if (!box) return;
    try {
      TC.tasks = await readBoardAmounts();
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
  function tcStatusBadge(x){
    if (displayKind(x.amount_kind) !== '應收' || !(Number(x.amount) > 0)) return '';
    if (tcRemaining(x) > 0) return ' <span class="tc-badge tc-badge-recv">未收</span>';
    return ' <span class="tc-badge tc-badge-done">已收' + (tcRecvDate(x) ? ' ' + esc(tcRecvDate(x)) : '') + '</span>';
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
      ? '<td style="padding:12px 10px 12px 6px;text-align:right;color:var(--text-tertiary,#747477);font-size:14px;">—</td>'
      : '<td class="tc-num" style="padding:12px 10px 12px 6px;text-align:right;font-size:14px;color:' + (closed ? 'var(--text-tertiary,#747477)' : 'var(--text-primary,#1b1b1b)') + ';">' + esc(fmt(x.amount)) + '</td>';
    var kindCell = closed
      ? '<td style="padding:12px 6px;white-space:nowrap;"><span class="tc-badge tc-badge-done">已收' + (tcRecvDate(x) ? ' ' + esc(tcRecvDate(x)) : '') + '</span></td>'
      : '<td style="padding:12px 6px;white-space:nowrap;color:var(--text-primary,#1b1b1b);font-size:13px;">' + esc(kind || '—') + '</td>';
    return '<tr data-id="' + esc(x.id) + '" style="border-top:1px solid rgba(24,224,255,.08);">' +
      '<td style="padding:12px 10px;color:var(--text-primary,#1b1b1b);font-size:14px;line-height:1.4;max-width:280px;word-break:break-all;">' + esc(label) + tcStatusBadge(x) +
        '<div style="color:var(--text-tertiary,#747477);font-size:12px;margin-top:2px;">' + esc(sub) + '</div></td>' +
      amtCell + kindCell +
    '</tr>';
  }
  function tcStat(label, value, color){
    return '<div style="flex:1 1 120px;background:var(--surface-muted,#f3f3f4);border:1px solid rgba(24,224,255,.25);border-radius:10px;padding:10px 14px;">' +
      '<div style="color:var(--text-tertiary,#747477);font-size:12px;">' + esc(label) + '</div>' +
      '<div class="tc-num" style="color:' + color + ';font-size:18px;font-weight:600;">' + esc(value) + '</div></div>';
  }
  function tcPaint(root){
    if (hiDefer('invest', function(){ tcPaint(root); })) return;
    var box = root.querySelector('[data-hi-tcamt]');
    if (!box) return;
    var t = {未收:0, 已收:0, 應付:0};
    TC.tasks.forEach(function(x){
      var kind = displayKind(x.amount_kind);
      if (x.amount == null || !TC_KINDS.includes(kind)) return;
      if (kind === '應收') { t.未收 += tcRemaining(x); t.已收 += tcReceived(x); }
      else t.應付 += Number(x.amount);
    });
    var ft = TC.filter.trim().toLowerCase();
    var rows = TC.tasks.filter(function(x){
      if (TC.only && x.amount == null) return false;
      if (TC.unrecv && displayKind(x.amount_kind) === '應收' && tcRemaining(x) <= 0) return false;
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
        tcStat('應付合計', fmt(t.應付), 'var(--warning)') +
      '</div>' +
      '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:12px;">' +
        '<input data-f="filter" type="text" placeholder="搜尋 TQ 代號、標題或專案" value="' + esc(TC.filter) + '" style="flex:1 1 180px;background:var(--bg,#000000);border:1px solid rgba(24,224,255,.3);border-radius:8px;color:var(--text-primary,#1b1b1b);padding:10px 12px;font-size:14px;">' +
        '<label style="color:var(--text-secondary,#5d5d5f);font-size:12px;display:flex;align-items:center;gap:5px;cursor:pointer;"><input data-f="only" type="checkbox"' + (TC.only ? ' checked' : '') + '> 只看有金額</label>' +
        '<label style="color:var(--text-secondary,#5d5d5f);font-size:12px;display:flex;align-items:center;gap:5px;cursor:pointer;"><input data-f="unrecv" type="checkbox"' + (TC.unrecv ? ' checked' : '') + '> 只看未收</label>' +
        '<button type="button" data-f="reload" style="background:none;border:1px solid rgba(24,224,255,.35);color:var(--text-secondary,#5d5d5f);border-radius:8px;font-size:12px;padding:6px 12px;cursor:pointer;">重新整理</button>' +
      '</div>' +
      '<div data-f="msg"' + (TC.msg ? '' : ' hidden') + ' style="color:var(--priority-urgent,#ff7236);font-size:12px;margin-bottom:8px;">' + esc(TC.msg) + '</div>' +
      '<div style="max-height:46vh;overflow:auto;border:1px solid rgba(24,224,255,.15);border-radius:10px;">' +
      '<table style="width:100%;border-collapse:collapse;"><thead><tr style="color:var(--text-tertiary,#747477);font-size:12px;text-align:left;">' +
        '<th style="padding:8px 10px;">任務卡</th><th style="padding:8px 10px 8px 6px;text-align:right;">金額</th><th style="padding:8px 6px;">類型</th>' +
      '</tr></thead><tbody>' +
        (rows.length ? rows.map(tcRow).join('') : '<tr><td colspan="3" style="padding:16px;color:var(--text-secondary,#5d5d5f);font-size:13px;line-height:1.7;">' + (TC.only && !TC.filter.trim() ? '目前還沒有任何任務卡填過金額。' : '沒有符合的任務卡') + '</td></tr>') +
      '</tbody></table></div>';
    box.querySelector('[data-f=filter]').addEventListener('input', function(e){ TC.filter = e.target.value; tcPaint(root); var f = box.querySelector('[data-f=filter]'); f.focus(); f.setSelectionRange(f.value.length, f.value.length); });
    box.querySelector('[data-f=only]').addEventListener('change', function(e){ TC.only = e.target.checked; tcPaint(root); });
    box.querySelector('[data-f=unrecv]').addEventListener('change', function(e){ TC.unrecv = e.target.checked; tcPaint(root); });
    box.querySelector('[data-f=reload]').addEventListener('click', function(){ void window.HelmRefresh.run('invest','manual',()=>tcLoad(root),{current:()=>root.isConnected}); });
    var msg = box.querySelector('[data-f=msg]');
    function showMessage(text){
      TC.msg = text;
      msg.textContent = text;
      msg.hidden = !text;
    }
  }


  /* ---- 訂閱與現額 (third zone) ---- */
  var SZ = {subs:[], cards:[], balances:{}, events:[], ledgerFor:null, editing:null, formOpen:false, cardFormOpen:false, busy:false};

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
      if (ev.paid_amount != null) extra.push('\u5be6\u4ed8 '+fmt(ev.paid_amount,0)+' '+esc(ev.paid_currency||'TWD'));
      if (ev.reference) extra.push(esc(ev.reference));
      if (ev.note) extra.push(esc(ev.note));
      return '<tr><td>'+esc(ev.occurred_on)+'</td><td>'+(ev.kind==='topup'?'\u5132\u503c':'\u6263\u6b3e')+'</td><td>'+sign+fmt(Math.abs(ev.amount),0)+'</td><td><small class="hi-dim">'+extra.join(' \u00b7 ')+'</small></td></tr>';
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
      var pay = s.pay_method==='gift_card' ? ('禮物卡'+(cardName(s.gift_card_id)?' · '+esc(cardName(s.gift_card_id)):'')) : '現金';
      return '<tr>'+
        '<td><b>'+esc(s.name)+'</b>'+(s.category?'<br><small class="hi-dim">'+esc(s.category)+'</small>':'')+'</td>'+
        '<td>'+fmt(s.amount,0)+' '+esc(s.currency)+'<br><small class="hi-dim">'+(s.cycle==='yearly'?'年繳':'月繳')+'</small></td>'+
        '<td>'+esc(s.next_renewal_on)+'</td>'+
        '<td>'+badge(d)+'</td>'+
        '<td>'+esc(s.owner||'我')+'</td>'+
        '<td><small class="hi-dim">'+pay+'</small></td>'+
        '<td class="sz-acts"><button type="button" data-sz-deduct="'+s.id+'">記一次扣款</button><button type="button" data-sz-edit="'+s.id+'">編輯</button></td>'+
      '</tr>';
    });

    var cardsHtml = SZ.cards.filter(function(c){return c.active;}).map(function(c){
      var info = topupInfo(c);
      var cover = info.linkedCount===0 ? '尚未連結訂閱' :
        (info.firstShort ? '可用到 '+(info.coveredUntil?info.coveredUntil.slice(0,7):'（不足一期）')+' · <b class="sz-warn">建議 '+info.firstShort.date+' 前儲值 '+fmt(info.firstShort.short,0)+' '+esc(c.currency)+'</b>'
                         : '未來 24 個月內現額足夠');
      return '<div class="sz-card"><div class="sz-card-head"><b>'+esc(c.name)+'</b><span>'+esc(c.currency)+'</span></div>'+
        ((c.card_type||c.region||c.purchase_account)?'<div class="sz-card-sub">'+[c.card_type,c.region,c.purchase_account].filter(Boolean).map(esc).join(' · ')+'</div>':'')+
        '<div class="sz-card-bal">現額 <b>'+fmt(info.balance,0)+'</b></div>'+
        '<div class="sz-card-sub">每月固定扣款 '+fmt(info.burn,0)+' · 連結訂閱 '+info.linkedCount+' 個</div>'+
        '<div class="sz-card-sub">'+cover+'</div>'+
        '<div class="sz-card-acts"><input type="number" min="1" step="1" placeholder="儲值點數" data-sz-topup-amt="'+c.id+'">'+
        '<input type="number" min="0" step="1" placeholder="實付台幣（可留空）" data-sz-topup-paid="'+c.id+'">'+
        '<input type="text" placeholder="來源／單號（可留空）" data-sz-topup-src="'+c.id+'"><button type="button" data-sz-topup="'+c.id+'">儲值</button></div>'+
        '<div class="sz-card-acts"><button type="button" data-sz-ledger="'+c.id+'">'+(SZ.ledgerFor===c.id?'收合明細':'明細')+'</button></div>'+
        (SZ.ledgerFor===c.id?ledgerHtml(c.id):'')+
      '</div>';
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
        '<div class="hi-card sz-t-orange"><small>即將到期（30 天內）</small><b>'+soon+'</b></div>'+
        '<div class="hi-card sz-t-green"><small>安全</small><b>'+safe+'</b></div>'+
      '</div>'+
      '<div class="sz-toolbar"><button type="button" data-sz-add>＋ 新增訂閱</button><button type="button" data-sz-card-add>＋ 新增禮物卡</button></div>'+
      formHtml + cardFormHtml +
      '<h3>訂閱</h3>'+ table(['名稱','金額','續訂日','狀態','持有者','付款','操作'], rows) +
      '<h3>禮物卡現額</h3>'+ (cardsHtml.length ? '<div class="sz-cards">'+cardsHtml.join('')+'</div>' : '<p class="hi-dim">還沒有禮物卡。點「＋ 新增禮物卡」建立，再把用卡扣款的訂閱連過來。</p>');
  }

  function bindSubs(root){
    function on(sel, fn){ Array.prototype.forEach.call(root.querySelectorAll(sel), function(el){ el.addEventListener('click', function(ev){ fn(el, ev); }); }); }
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
      + '#helm-invest-overlay{background:var(--bg,#000000);color:var(--text-primary,#1b1b1b);display:flex;flex-direction:column;font-family:inherit}'
      + 'body > #helm-invest-overlay{position:fixed;inset:0;z-index:90000}'
      + '.app-shell[data-helm-invest-open] > main.workspace{display:none}'
      + '.app-shell > #helm-invest-overlay{position:relative;flex:1;min-width:0;min-height:0;overflow:auto}'
      + ':root:not([data-helm-theme="tron"],[data-helm-skin="native"]) .app-shell > #helm-invest-overlay{background:var(--bg,#fcfcfd);color:var(--text-primary,#1b1b1b)}'
      + '#helm-invest-overlay .hi-head{display:flex;flex-wrap:wrap;flex-shrink:0;align-items:center;gap:4px 12px;padding:12px 18px;border-bottom:1px solid rgba(63,217,255,.35)}'
      + '#helm-invest-overlay .hi-head h2{margin:0;font-size:18px;color:var(--accent,#317cff);flex:1}'
      + '#helm-invest-overlay .hi-status{font-size:12px;opacity:.75}'
      + '#helm-invest-overlay [data-hi-main]{flex:1;min-height:0;overflow:auto;padding:14px 18px 40px}'
      + '#helm-invest-overlay .hi-note{font-size:12px;opacity:.65;margin-bottom:10px}'+ '#helm-invest-overlay [data-hi-tcamt] thead th{position:sticky;top:0;background:var(--bg,var(--bg,#000000));font-weight:600;z-index:1}'+ '#helm-invest-overlay [data-hi-tcamt] tbody tr{transition:background .12s ease}'+ '#helm-invest-overlay [data-hi-tcamt] tbody tr:hover{background:rgba(63,217,255,.05)}'+ '#helm-invest-overlay [data-hi-tcamt] .tc-num{font-variant-numeric:tabular-nums}'+ '#helm-invest-overlay [data-hi-tcamt] .tc-badge{margin-left:6px}'+ '#helm-invest-overlay [data-hi-tcamt] input[type=text]:focus-visible,#helm-invest-overlay [data-hi-tcamt] button:focus-visible,#helm-invest-overlay [data-hi-tcamt] input[type=checkbox]:focus-visible{outline:2px solid var(--accent,#317cff);outline-offset:2px}'+ '@media (max-width:600px){#helm-invest-overlay [data-hi-tcamt] input[data-f=filter]{font-size:16px}#helm-invest-overlay [data-hi-tcamt] label{display:flex;align-items:center;min-height:44px}#helm-invest-overlay [data-hi-tcamt] button[data-f=reload]{min-height:44px}}'
      + '#helm-invest-overlay .hi-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-bottom:16px}'
      + '#helm-invest-overlay .hi-card{background:var(--surface,#1c1c1e);border:1px solid rgba(63,217,255,.3);border-radius:10px;padding:12px 14px;display:flex;flex-direction:column;gap:4px}'
      + '#helm-invest-overlay .hi-card small{font-size:12px;opacity:.7}'
      + '#helm-invest-overlay .hi-card b{font-size:18px;color:var(--accent,#317cff)}'
      + '#helm-invest-overlay .hi-card span{font-size:11px;opacity:.6}'
      + '#helm-invest-overlay h3{color:var(--accent,#317cff);font-size:15px;margin:18px 0 8px}'
      + '#helm-invest-overlay .hi-table-wrap{overflow:auto;border:1px solid rgba(63,217,255,.25);border-radius:8px}'
      + '#helm-invest-overlay .hi-table{border-collapse:collapse;width:100%;font-size:13px}'
      + '#helm-invest-overlay .hi-table th{position:sticky;top:0;background:var(--surface,#1c1c1e);color:var(--accent,#317cff);text-align:left;padding:8px 10px;border-bottom:1px solid rgba(63,217,255,.35);white-space:nowrap}'
      + '#helm-invest-overlay .hi-table td{padding:7px 10px;border-bottom:1px solid rgba(63,217,255,.12);vertical-align:top}'
      + '#helm-invest-overlay .hi-table tr:hover td{background:rgba(63,217,255,.06)}'
      + '#helm-invest-overlay .hi-dim{opacity:.6}'
      + '#helm-invest-overlay .hi-empty{text-align:center;opacity:.6;padding:18px}'
      + '#helm-invest-overlay .hi-tabs{display:flex;flex-shrink:0;gap:8px;padding:0 18px 10px}'
      + '#helm-invest-overlay .hi-tabs button{background:none;border:1px solid rgba(63,217,255,.4);color:var(--text-primary,#1b1b1b);border-radius:6px;padding:6px 14px;cursor:pointer;font-size:13px}'
      + '#helm-invest-overlay .hi-tabs button.on{background:rgba(63,217,255,.15);border-color:var(--accent,#317cff);color:var(--accent,#317cff)}'
      + '#helm-invest-overlay .sz-t-red b{color:#ff5f56}'+ '#helm-invest-overlay .sz-t-orange b{color:var(--warning,#f0bf00)}'+ '#helm-invest-overlay .sz-t-green b{color:#3ddc84}'
      + '#helm-invest-overlay .sz-badge{display:inline-block;border-radius:10px;padding:2px 10px;font-size:12px;white-space:nowrap}'
      + '#helm-invest-overlay .sz-red{background:rgba(255,95,86,.18);color:#ff8f88}'
      + '#helm-invest-overlay .sz-orange{background:rgba(245,166,35,.15);color:#f5bd62}'
      + '#helm-invest-overlay .sz-green{background:rgba(61,220,132,.15);color:#5fe3a1}'
      + '#helm-invest-overlay .sz-toolbar{display:flex;gap:8px;margin-bottom:10px}'
      + '#helm-invest-overlay .sz-toolbar button,#helm-invest-overlay .sz-acts button,#helm-invest-overlay .sz-form-acts button,#helm-invest-overlay .sz-card-acts button{background:var(--surface,#1c1c1e);border:1px solid rgba(63,217,255,.5);color:var(--text-primary,#1b1b1b);border-radius:6px;padding:6px 12px;cursor:pointer;font-size:12px}'
      + '#helm-invest-overlay .sz-acts button{margin-right:6px}'
      + '#helm-invest-overlay .sz-form{background:var(--surface,#1c1c1e);border:1px solid rgba(63,217,255,.35);border-radius:10px;padding:14px;margin-bottom:14px}'
      + '#helm-invest-overlay .sz-form h4{margin:0 0 10px;color:var(--accent,#317cff);font-size:14px}'
      + '#helm-invest-overlay .sz-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px}'
      + '#helm-invest-overlay .sz-grid label{display:flex;flex-direction:column;gap:4px;font-size:12px;opacity:.9}'
      + '#helm-invest-overlay .sz-grid input,#helm-invest-overlay .sz-grid select{background:var(--bg,#000000);border:1px solid rgba(63,217,255,.35);color:var(--text-primary,#1b1b1b);border-radius:6px;padding:7px 9px;font-size:13px}'
      + '#helm-invest-overlay .sz-form-acts{display:flex;gap:8px;margin-top:12px}'
      + '#helm-invest-overlay .sz-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}'
      + '#helm-invest-overlay .sz-card{background:var(--surface,#1c1c1e);border:1px solid rgba(63,217,255,.3);border-radius:10px;padding:12px 14px}'
      + '#helm-invest-overlay .sz-card-head{display:flex;justify-content:space-between;font-size:14px}'
      + '#helm-invest-overlay .sz-card-bal{margin:6px 0;font-size:13px}#helm-invest-overlay .sz-card-bal b{color:var(--accent,#317cff);font-size:17px}'
      + '#helm-invest-overlay .sz-card-sub{font-size:12px;opacity:.75;margin:2px 0}'
      + '#helm-invest-overlay .sz-warn{color:var(--warning,#f0bf00)}'
      + '#helm-invest-overlay .sz-card-acts{display:flex;gap:6px;margin-top:8px}'
      + '#helm-invest-overlay .sz-ledger{margin-top:8px}'
      + '#helm-invest-overlay .sz-card-acts input{width:110px;background:var(--bg,#000000);border:1px solid rgba(63,217,255,.35);color:var(--text-primary,#1b1b1b);border-radius:6px;padding:6px 8px;font-size:13px}'
      + '#helm-invest-overlay .hi-dash{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px;margin-top:6px}'
      + '#helm-invest-overlay .hi-block{display:block;text-align:left;border-radius:14px;padding:18px;cursor:pointer;border:1px solid;min-height:44px;font-family:inherit;width:100%}'
      + '#helm-invest-overlay .hi-block small{display:block;font-size:12px;opacity:.8;margin-bottom:6px;letter-spacing:.08em}'
      + '#helm-invest-overlay .hi-block b{display:block;font-size:20px;margin-bottom:4px}'
      + '#helm-invest-overlay .hi-block span{display:block;font-size:13px;opacity:.85;line-height:1.6}'
      + '#helm-invest-overlay .hi-block :is(small,b,span){-webkit-user-select:text;user-select:text;cursor:text}'
      + '#helm-invest-overlay button.hi-block-action{display:block;text-align:left;background:none;border:0;padding:0;color:inherit;font:inherit;min-height:inherit;cursor:pointer}'
      + '#helm-invest-overlay .hi-block em{display:block;font-style:normal;font-size:12px;margin-top:10px;opacity:.9}'
      + '#helm-invest-overlay .hi-b-invest{background:rgba(139,92,246,.14);border-color:#8b5cf6;color:#4c348f}'
      + '#helm-invest-overlay .hi-b-invest b{color:#6d28d9}'
      + '#helm-invest-overlay .hi-b-recv{background:rgba(245,166,35,.14);border-color:#d48806;color:#6e4a08}'
      + '#helm-invest-overlay .hi-b-recv b{color:#b45309}'
      + '#helm-invest-overlay .hi-b-subs{background:rgba(61,220,132,.14);border-color:#16a34a;color:#14532d}'
      + '#helm-invest-overlay .hi-b-subs b{color:#15803d}'
      + '#helm-invest-overlay .hi-sub{font-size:13px;color:#3f7d8c;margin:12px 0 6px;font-weight:600}'
      + '#helm-invest-overlay [data-hi-tcamt]{background:var(--bg,#000000);border-radius:12px;padding:14px;color:var(--text-primary,#1b1b1b)}'
      + '@media (max-width:760px){#helm-invest-overlay > .hi-tabs{flex-wrap:wrap}#helm-invest-overlay [data-hi-tab]{min-height:44px;white-space:nowrap}#helm-invest-overlay [data-hi-tcamt] input,#helm-invest-overlay [data-hi-tcamt] select,#helm-invest-overlay [data-hi-tcamt] button{min-height:44px}}';
    (document.head||document.documentElement).appendChild(st);
  }


  /* ---- 關注 (watchlist, stage54) ---- */
  var wlState = {lists: [], active: null, items: []};
  function sessionUserId(){ try { var g = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null'); return JSON.parse(atob(g.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub || ''; } catch (e) { return ''; } }
  async function loadWatch(root){
    if (!isActiveTab(root, 'watch')) return;
    var main = root.querySelector('[data-hi-main]');
    if (!hiQuiet) main.innerHTML = '<p class="hi-status">讀取中…</p>';
    try {
      wlState.lists = await q('investment_watchlists?select=id,name,sort&order=sort.asc,created_at.asc');
      if (!wlState.active || !wlState.lists.some(function(l){ return l.id === wlState.active; })) wlState.active = wlState.lists.length ? wlState.lists[0].id : null;
      wlState.items = wlState.active ? await q('investment_watchlist_items?select=id,symbol,note,sort&watchlist_id=eq.' + wlState.active + '&order=sort.asc,created_at.asc') : [];
      if (isActiveTab(root, 'watch')) renderWatch(root);
    } catch (err) { if (!hiQuiet && isActiveTab(root, 'watch')) main.innerHTML = '<p class="hi-status">' + esc(err.message) + '</p>'; }
  }
  function renderWatch(root){
    if (hiDefer('invest', function(){ renderWatch(root); })) return;
    var main = root.querySelector('[data-hi-main]');
    var lists = wlState.lists, active = wlState.active;
    var inp = 'background:var(--bg,#000000);border:1px solid rgba(63,217,255,.3);border-radius:6px;color:var(--text-primary,#1b1b1b);padding:7px 10px;font-size:13px;';
    var btn = 'background:var(--priority-urgent,#ff7236);border:none;color:var(--surface-raised,#fff);border-radius:6px;font-size:12px;font-weight:600;padding:7px 14px;cursor:pointer;';
    var btnGhost = 'background:none;border:1px solid rgba(63,217,255,.35);color:var(--text-primary,#1b1b1b);border-radius:6px;font-size:12px;padding:7px 12px;cursor:pointer;';
    var pills = lists.map(function(l){ return '<button type="button" data-wl-list="' + l.id + '" class="' + (l.id === active ? 'on' : '') + '">' + esc(l.name) + '</button>'; }).join('');
    var html = '<div class="hi-tabs" style="padding:0 0 12px">' + pills + '<button type="button" data-wl-new-list>＋ 新增分頁</button></div>';
    if (active) {
      var rows = wlState.items.map(function(it){
        return '<tr><td><b>' + esc(it.symbol) + '</b></td><td>' + esc(it.note || '') + '</td>' +
          '<td><button type="button" data-wl-del-item="' + it.id + '" style="' + btnGhost + '">刪除</button></td></tr>';
      });
      html += table(['代號','備註','操作'], rows)
        + '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;align-items:center">'
        + '<input data-wl-symbol placeholder="代號（如 2330 或 AAPL）" style="' + inp + 'width:170px">'
        + '<input data-wl-note placeholder="備註（可空）" style="' + inp + 'flex:1 1 200px">'
        + '<button type="button" data-wl-add style="' + btn + '">加入</button>'
        + '<button type="button" data-wl-rename style="' + btnGhost + '">重新命名分頁</button>'
        + '<button type="button" data-wl-del-list style="' + btnGhost + '">刪除此分頁</button></div>';
    } else {
      html += '<p class="hi-status">還沒有關注分頁。按「＋ 新增分頁」建立第一個（例如 台股、美股、科技股）。</p>';
    }
    html += '<p class="hi-status" style="margin-top:12px">行情為免費延遲報價（台股官方延遲／美股約延遲 15 分鐘），僅供參考。</p>' + '<div data-wl-quotes></div>';
    main.innerHTML = html;
    loadWatchQuotes(root);

    Array.prototype.forEach.call(main.querySelectorAll('[data-wl-list]'), function(b){
      b.addEventListener('click', function(){ wlState.active = b.getAttribute('data-wl-list'); loadWatch(root); });
    });
    main.querySelector('[data-wl-new-list]').addEventListener('click', async function(){
      var name = (window.prompt('分頁名稱（例如 台股、美股、科技股）') || '').trim();
      if (!name) return;
      try {
        await rest('investment_watchlists', 'POST', {user_id: sessionUserId(), name: name, sort: wlState.lists.length});
        wlState.active = null;
        loadWatch(root);
      } catch (err) { window.alert(err.message); }
    });
    if (!active) return;
    main.querySelector('[data-wl-add]').addEventListener('click', async function(){
      var sym = main.querySelector('[data-wl-symbol]').value.trim();
      var note = main.querySelector('[data-wl-note]').value.trim();
      if (!sym) { main.querySelector('[data-wl-symbol]').focus(); return; }
      try {
        await rest('investment_watchlist_items', 'POST', {user_id: sessionUserId(), watchlist_id: active, symbol: sym, note: note, sort: wlState.items.length});
        loadWatch(root);
      } catch (err) { window.alert(err.message); }
    });
    Array.prototype.forEach.call(main.querySelectorAll('[data-wl-del-item]'), function(b){
      b.addEventListener('click', async function(){
        if (!window.confirm('刪除這筆關注？')) return;
        try { await rest('investment_watchlist_items?id=eq.' + b.getAttribute('data-wl-del-item'), 'DELETE'); loadWatch(root); }
        catch (err) { window.alert(err.message); }
      });
    });
    main.querySelector('[data-wl-rename]').addEventListener('click', async function(){
      var cur = wlState.lists.find(function(l){ return l.id === active; });
      var name = (window.prompt('新的分頁名稱', cur ? cur.name : '') || '').trim();
      if (!name) return;
      try { await rest('investment_watchlists?id=eq.' + active, 'PATCH', {name: name}); loadWatch(root); }
      catch (err) { window.alert(err.message); }
    });
    main.querySelector('[data-wl-del-list]').addEventListener('click', async function(){
      var cur = wlState.lists.find(function(l){ return l.id === active; });
      if (!window.confirm('刪除分頁「' + (cur ? cur.name : '') + '」？裡面的代號會一起刪除。')) return;
      try { await rest('investment_watchlists?id=eq.' + active, 'DELETE'); wlState.active = null; loadWatch(root); }
      catch (err) { window.alert(err.message); }
    });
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
    if (!workspace) {
      document.body.appendChild(root);
      return dockInvest(root);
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
      var currentShell = main.parentElement;
      if (shell && shell !== currentShell) shell.removeAttribute(openAttr);
      shell = currentShell;
      var needsMount = main.nextElementSibling !== root;
      if (needsMount) {
        if (root.isConnected) rememberScroll();
        main.after(root);
      }
      if (!shell.hasAttribute(openAttr)) shell.setAttribute(openAttr, '');
      if (needsMount) content.scrollTo(scrollLeft, scrollTop);
    }
    mount(workspace);

    var observer = new MutationObserver(function(){
      if (frame !== null) return;
      frame = requestAnimationFrame(function(){
        frame = null;
        var main = document.querySelector(workspaceSelector);
        if (main) mount(main);
        else if (!root.isConnected) closeAll();
      });
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: [openAttr] });
    return function(){
      observer.disconnect();
      content.removeEventListener('scroll', rememberScroll);
      if (frame !== null) cancelAnimationFrame(frame);
      shell.removeAttribute(openAttr);
      document.querySelectorAll('.app-shell[' + openAttr + ']').forEach(function(currentShell){
        currentShell.removeAttribute(openAttr);
      });
    };
  }

  function isActiveTab(root, tb){
    return root.querySelector('[data-hi-tab].on').getAttribute('data-hi-tab') === tb;
  }

  function activate(root, tb){
    Array.prototype.forEach.call(root.querySelectorAll('[data-hi-tab]'), function(b){ b.classList.toggle('on', b.getAttribute('data-hi-tab') === tb); });
    root.querySelector('[data-hi-status]').textContent = '讀取中…';
    root.querySelector('[data-hi-main]').innerHTML = '<p class="hi-status">讀取中…</p>';
    var loader={subs:loadSubs,watch:loadWatch,dash:loadDash,recv:loadReceivables}[tb]||load;
    void window.HelmRefresh.run('invest','tab',()=>loader(root),{current:()=>root.isConnected&&isActiveTab(root,tb)});
  }

  /* stage93: 總覽 dashboard with the three colour blocks (purple 投資 / amber 應收款 / green 訂閱服務). */
  async function loadDash(root){
    var status = root.querySelector('[data-hi-status]');
    var main = root.querySelector('[data-hi-main]');
    if (!hiQuiet) {
      status.textContent = '讀取中…';
      main.innerHTML = '<p class="hi-status">讀取中…</p>';
    }
    var pos = [], subs = [], err = '', subsError = '';
    try { pos = await q('investment_current_positions_view?select=symbol,name,market,quantity,invested_cost,realized_pnl,currency,position_status'); } catch (e) { err = e.message; }
    try { subs = await q('investment_subscriptions?select=id,active,next_renewal_on'); } catch (e) { subsError = '訂閱服務：' + e.message; }
    var cur = pos.filter(function(p){ return p.position_status === 'current' && Number(p.quantity) > 0; });
    var sum = {}; cur.forEach(function(p){ var c = p.currency || '?'; sum[c] = (sum[c]||0) + Number(p.invested_cost||0); });
    var realized = {}; pos.forEach(function(p){ var c = p.currency || '?'; realized[c] = (realized[c]||0) + Number(p.realized_pnl||0); });
    var tcRecvCount = 0, tcRecv = 0, tcError = '';
    try { var tcList = await rpc('helm_issue_amounts_v1', {}); tcList.forEach(function(x){ var amount = Number(x.amount); if (x.amount != null && amount > 0 && displayKind(x.amount_kind) === '應收' && tcRemaining(x) > 0) { tcRecvCount++; tcRecv += tcRemaining(x); } }); } catch (e) { tcError = '任務卡應收合計：' + e.message; }
    var act = subs.filter(function(x){ return x.active; });
    var expired = act.filter(function(x){ return daysUntil(x.next_renewal_on) < 0; }).length;
    var soon = act.filter(function(x){ var d = daysUntil(x.next_renewal_on); return d >= 0 && d <= 30; }).length;
    var subsSummary = subsError ? '<b>暫時無法取得</b>' :
      '<b>' + act.length + ' 個訂閱中</b><span>' + (expired ? expired + ' 個已過期 · ' : '') + soon + ' 個 30 天內到期</span>';
    if (!isActiveTab(root, 'dash')) return;
    if (hiDefer('invest', function(){ loadDash(root); })) return;
    main.innerHTML =
      '<div class="hi-note">海門望潮總覽 · 點色塊進入對應區塊</div>' +
      '<div class="hi-dash">' +
        '<div class="hi-block hi-b-invest" data-hi-go="invest"><small>投資</small><b>' + cur.length + ' 檔在手</b><span>投入成本 ' + esc(moneyByCurrency(sum)) + '<br>已實現損益 ' + esc(moneyByCurrency(realized)) + '</span><em><button class="hi-block-action" type="button">查看持股 ›</button></em></div>' +
        '<div class="hi-block hi-b-recv" data-hi-go="recv"><small>應收款</small><b>' + (tcError ? '暫時無法取得' : tcRecvCount + ' 筆待收') + '</b><span>應收合計 ' + (tcError ? '暫時無法取得' : esc(fmt(tcRecv,0))) + '</span><em><button class="hi-block-action" type="button">查看待收 ›</button></em></div>' +
        '<div class="hi-block hi-b-subs" data-hi-go="subs"><small>訂閱服務</small>' + subsSummary + '<em><button class="hi-block-action" type="button">查看訂閱 ›</button></em></div>' +
      '</div>';
    status.textContent = [err, subsError, tcError].filter(Boolean).join(' · ') || ('已更新 · ' + new Date().toLocaleTimeString('zh-TW', {hour:'2-digit', minute:'2-digit'}));
    [['invest','overview'], ['recv','recv'], ['subs','subs']].forEach(function(pair){
      var tile = main.querySelector('[data-hi-go=' + pair[0] + ']');
      tile.addEventListener('click', function(event){
        // Dragging across summary text can dispatch a click on the tile.
        var selection = document.getSelection();
        if (event.detail && !event.target.closest('.hi-block-action') && selection && !selection.isCollapsed && selection.rangeCount &&
            selection.getRangeAt(0).intersectsNode(tile)) return;
        activate(root, pair[1]);
      });
    });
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
    var loader = {subs:loadSubs,watch:loadWatch,dash:loadDash,recv:loadReceivables}[tb] || load;
    void window.HelmRefresh.run('invest', reason, async function(){
      hiQuiet = true;
      try { await loader(root); } finally { hiQuiet = false; }
    }, {current:function(){ return root.isConnected && isActiveTab(root, tb); }, join:true, maxAgeMs: reason==='background' ? undefined : window.HelmRefresh.cadenceMs});
  }
  window.__helmInvestOpen = function (tab) {
    ensureStyle();
    closeDrawer();
    if (closeInvest && investRoot.isConnected && tab !== 'recv') return;
    if (closeInvest) closeInvest();
    var investButton = Array.prototype.find.call(document.querySelectorAll('aside.tf-nav button'), function(button){
      return button.textContent.trim() === '◈　海門望潮';
    });
    if (investButton) investButton.setAttribute('data-helm-invest-current', '');
    var root = investRoot = document.createElement('div');
    root.id = 'helm-invest-overlay';
    root.tabIndex = -1;
    root.innerHTML = '<div class="hi-head"><h2>海門望潮 · 投資與應收</h2><span class="hi-status" data-hi-status></span></div><div class="hi-tabs"><button type="button" data-hi-tab="dash" class="on">總覽</button><button type="button" data-hi-tab="overview">投資總覽</button><button type="button" data-hi-tab="recv">應收</button><button type="button" data-hi-tab="subs">訂閱與現額</button><button type="button" data-hi-tab="watch">關注</button></div><div data-hi-main></div>';
    var closeOnNav = function(e){
      var button = e.target.closest && e.target.closest('aside.tf-nav button');
      if (button && button !== investButton) closeAll();
    };
    var closeAll = closeInvest = function(){
      if (investRefreshTimer && investRefreshTimer.clear) investRefreshTimer.clear();
      investOffReturn();
      document.removeEventListener('click', closeOnNav, true);
      unmount();
      if (investButton) investButton.removeAttribute('data-helm-invest-current');
      root.remove();
      closeInvest = null;
      investRoot = null;
    };
    var unmount = mountInvest(root, closeAll);
    document.addEventListener('click', closeOnNav, true);
    root.addEventListener('keydown', function(e){ if (e.key === 'Escape') closeAll(); });
    root.focus({ preventScroll: true });
    Array.prototype.forEach.call(root.querySelectorAll('[data-hi-tab]'), function(btn){
      btn.addEventListener('click', function(){
        activate(root, btn.getAttribute('data-hi-tab'));
      });
    });
    activate(root, tab === 'recv' ? 'recv' : location.hash === '#subs' ? 'subs' : 'dash');
    investRefreshTimer = window.HelmRefresh.every(window.HelmRefresh.cadenceMs, function(){ quietReload(root, 'background'); });
    investOffReturn = window.HelmRefresh.onReturn(function(reason){ quietReload(root, reason); });
  };
})();
