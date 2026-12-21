/* HELM native 金銀島 read-only page (stage50). Reads Supabase investment tables with the shared session.
   Exposes window.__helmInvestOpen(). No writes. Quotes are not connected (upstream daily-close source is down), so cost data only. */
(function () {
  if (window.__helmInvest) return; window.__helmInvest = 1;
  var SB = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  function esc(v){ return String(v==null?'':v).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function fmt(n, d){ if (n==null || n==='' || isNaN(Number(n))) return '—'; return Number(n).toLocaleString('zh-TW', {maximumFractionDigits: d==null?2:d}); }
  function getSession(){ try { return JSON.parse(localStorage.getItem('zhuge_ai_os_session_v1')||'null'); } catch(e){ return null; } }
  async function accessToken(){
    var s = getSession();
    if (s && s.access_token && s.expires_at && Date.now() < s.expires_at - 60000) return s.access_token;
    if (s && s.refresh_token) {
      try {
        var r = await fetch(SB + '/auth/v1/token?grant_type=refresh_token', {method:'POST', headers:{'Content-Type':'application/json', apikey:ANON}, body:JSON.stringify({refresh_token:s.refresh_token})});
        if (r.ok) { var j = await r.json(); s.access_token=j.access_token; s.refresh_token=j.refresh_token||s.refresh_token; s.expires_at=Date.now()+(j.expires_in||3600)*1000; try{localStorage.setItem('zhuge_ai_os_session_v1', JSON.stringify(s));}catch(e){} return s.access_token; }
      } catch(e){}
    }
    return (s && s.access_token) || '';
  }
  async function q(path){
    var tok = await accessToken();
    var r = await fetch(SB + '/rest/v1/' + path, {headers:{apikey:ANON, Authorization:'Bearer '+(tok||ANON)}});
    if (r.status === 401 || r.status === 403) throw new Error('登入授權已過期，請開啟一次舊站或重新登入後再試。');
    if (!r.ok) throw new Error('讀取失敗（HTTP ' + r.status + '）');
    return r.json();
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

  async function load(root){
    var status = root.querySelector('[data-hi-status]');
    status.textContent = '讀取中…';
    try {
      var pos = await q('investment_current_positions_view?select=symbol,name,market,asset_type,quantity,avg_cost,invested_cost,realized_pnl,currency,position_status&order=market,symbol');
      var recv = await q('investment_receivables?select=amount,currency,counterparty,reason,occurred_on,status,task_ref,note&order=occurred_on.desc');
      var tx = await q('transactions?select=trade_date,trade_type,symbol,name,quantity,price,net_amount,currency&order=trade_date.desc,created_at.desc&limit=20');
      render(root, pos, recv, tx);
      status.textContent = '已更新 · ' + new Date().toLocaleTimeString('zh-TW', {hour:'2-digit', minute:'2-digit'});
    } catch (e) { status.textContent = e.message || '讀取失敗'; }
  }

  function render(root, pos, recv, tx){
    var cur = pos.filter(function(p){ return p.position_status === 'current' && Number(p.quantity) > 0; });
    var sum = {};
    cur.forEach(function(p){ var c = p.currency || '?'; sum[c] = (sum[c]||0) + Number(p.invested_cost||0); });
    var realized = {};
    pos.forEach(function(p){ var c = p.currency || '?'; realized[c] = (realized[c]||0) + Number(p.realized_pnl||0); });
    var COLLECTED = {'received':1,'collected':1,'已收':1};
    function statusLabel(v){ var k=String(v||'').toLowerCase(); if(COLLECTED[k]||COLLECTED[v]) return '已收'; if(k==='pending'||v==='待收') return '待收'; return v||'—'; }
    var pend = recv.filter(function(r){ return !COLLECTED[String(r.status||'').toLowerCase()] && !COLLECTED[r.status]; });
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
    var recvRows = recv.map(function(r){
      return tds([
        '<b>'+esc(r.counterparty||'—')+'</b><br><small class="hi-dim">'+esc(r.reason||'')+'</small>',
        fmt(r.amount,0)+' '+esc(r.currency||'TWD'),
        esc(r.occurred_on||'—'),
        esc(statusLabel(r.status)),
        r.task_ref ? '<small class="hi-dim">'+esc(r.task_ref)+'</small>' : '—'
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
      '<div class="hi-note">唯讀 · 行情來源目前離線，以下為成本與帳面資料，不含即時市值。</div>'+
      '<div class="hi-cards">'+
        card('在手持股', cur.length + ' 檔', '')+
        card('全部投入成本', money(sum), '依幣別分開，不換匯')+
        card('已實現損益', money(realized), '自持股基準起')+
        card('待收應收款', pend.length + ' 筆', money(pendSum))+
      '</div>'+
      '<h3>持股（在手）</h3>'+ table(['名稱','股數','平均成本','投入成本','已實現損益'], holdRows)+
      '<h3>應收款</h3>'+ table(['對象／事由','金額','日期','狀態','關聯任務'], recvRows)+
      '<h3>最近交易（20 筆）</h3>'+ table(['日期','類型','名稱','股數','價格','淨額'], txRows);
  }

  function ensureStyle(){
    if (document.getElementById('helm-invest-style')) return;
    var st = document.createElement('style');
    st.id = 'helm-invest-style';
    st.textContent = ''
      + '#helm-invest-overlay{position:fixed;inset:0;z-index:90000;background:#04121a;color:#cfeef7;display:flex;flex-direction:column;font-family:inherit}'
      + '#helm-invest-overlay .hi-head{display:flex;align-items:center;gap:12px;padding:12px 18px;border-bottom:1px solid rgba(63,217,255,.35)}'
      + '#helm-invest-overlay .hi-head h2{margin:0;font-size:18px;color:#3fd9ff;flex:1}'
      + '#helm-invest-overlay .hi-status{font-size:12px;opacity:.75}'
      + '#helm-invest-overlay .hi-close{background:none;border:1px solid rgba(63,217,255,.5);color:#bfefff;border-radius:6px;padding:6px 14px;cursor:pointer;font-size:14px}'
      + '#helm-invest-overlay .hi-close:hover{background:rgba(63,217,255,.12)}'
      + '#helm-invest-overlay [data-hi-main]{flex:1;overflow:auto;padding:14px 18px 40px}'
      + '#helm-invest-overlay .hi-note{font-size:12px;opacity:.65;margin-bottom:10px}'
      + '#helm-invest-overlay .hi-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-bottom:16px}'
      + '#helm-invest-overlay .hi-card{background:#0b2230;border:1px solid rgba(63,217,255,.3);border-radius:10px;padding:12px 14px;display:flex;flex-direction:column;gap:4px}'
      + '#helm-invest-overlay .hi-card small{font-size:12px;opacity:.7}'
      + '#helm-invest-overlay .hi-card b{font-size:18px;color:#3fd9ff}'
      + '#helm-invest-overlay .hi-card span{font-size:11px;opacity:.6}'
      + '#helm-invest-overlay h3{color:#3fd9ff;font-size:15px;margin:18px 0 8px}'
      + '#helm-invest-overlay .hi-table-wrap{overflow:auto;border:1px solid rgba(63,217,255,.25);border-radius:8px}'
      + '#helm-invest-overlay .hi-table{border-collapse:collapse;width:100%;font-size:13px}'
      + '#helm-invest-overlay .hi-table th{position:sticky;top:0;background:#0b2230;color:#3fd9ff;text-align:left;padding:8px 10px;border-bottom:1px solid rgba(63,217,255,.35);white-space:nowrap}'
      + '#helm-invest-overlay .hi-table td{padding:7px 10px;border-bottom:1px solid rgba(63,217,255,.12);vertical-align:top}'
      + '#helm-invest-overlay .hi-table tr:hover td{background:rgba(63,217,255,.06)}'
      + '#helm-invest-overlay .hi-dim{opacity:.6}'
      + '#helm-invest-overlay .hi-empty{text-align:center;opacity:.6;padding:18px}';
    (document.head||document.documentElement).appendChild(st);
  }

  window.__helmInvestOpen = function () {
    ensureStyle();
    var old = document.getElementById('helm-invest-overlay');
    if (old) old.remove();
    var root = document.createElement('div');
    root.id = 'helm-invest-overlay';
    root.innerHTML = '<div class="hi-head"><h2>金銀島 · 投資與應收</h2><span class="hi-status" data-hi-status></span><button type="button" class="hi-close" data-hi-close>✕ 關閉</button></div><div data-hi-main></div>';
    document.body.appendChild(root);
    root.querySelector('[data-hi-close]').addEventListener('click', function(){ root.remove(); });
    root.addEventListener('keydown', function(e){ if (e.key === 'Escape') root.remove(); });
    load(root);
  };
})();
