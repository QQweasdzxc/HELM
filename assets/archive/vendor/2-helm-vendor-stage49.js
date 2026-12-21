/* HELM native vendor list (stage49). Read-only. Data via existing gas-vendor-bridge edge function.
   Exposes window.__helmVendorOpen(). No writes to the Google Sheet. */
(function () {
  if (window.__helmVendor) return; window.__helmVendor = 1;
  var SB = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  var COLS = [
    {key:'vendorName',label:'廠商名稱',on:true,fixed:true},
    {key:'company',label:'公司',on:true},
    {key:'businessCategory',label:'業務分類',on:true},
    {key:'products',label:'產品／服務',on:true},
    {key:'contactName',label:'聯絡人',on:true},
    {key:'mobile',label:'手機',on:true},
    {key:'email',label:'Email',on:true},
    {key:'paymentTerms',label:'付款方式'},
    {key:'phone',label:'電話'},
    {key:'orderDate',label:'下單日期'},
    {key:'purchaseNo',label:'採購單編號'},
    {key:'taxId',label:'統編'},
    {key:'contactMailLegacy',label:'原始通報 Email'},
    {key:'project',label:'專案'},
    {key:'contracted',label:'是否簽約'},
    {key:'insured',label:'是否投保'},
    {key:'integritySignedAt',label:'誠信簽署日期'},
    {key:'integrityOriginal',label:'誠信原始資料'},
    {key:'csrSelfAssessment',label:'CSR 自評'},
    {key:'csrOriginal',label:'CSR 原始資料'}
  ];
  var rows = [];
  var state = {q:'', company:'', category:'', product:''};

  function esc(v){ return String(v==null?'':v).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function getSession(){ try { return JSON.parse(localStorage.getItem('zhuge_ai_os_session_v1')||'null'); } catch(e){ return null; } }
  async function accessToken(){
    var s = getSession();
    if (s && s.access_token && s.expires_at && Date.now() < s.expires_at - 60000) return s.access_token;
    if (s && s.refresh_token) {
      try {
        var r = await fetch(SB + '/auth/v1/token?grant_type=refresh_token', {method:'POST', headers:{'Content-Type':'application/json', apikey:ANON}, body:JSON.stringify({refresh_token:s.refresh_token})});
        if (r.ok) {
          var j = await r.json();
          s.access_token = j.access_token; s.refresh_token = j.refresh_token || s.refresh_token;
          s.expires_at = Date.now() + (j.expires_in||3600)*1000;
          try { localStorage.setItem('zhuge_ai_os_session_v1', JSON.stringify(s)); } catch(e){}
          return s.access_token;
        }
      } catch(e){}
    }
    return (s && s.access_token) || '';
  }
  async function loadRows(statusEl){
    var tok = await accessToken();
    var r = await fetch(SB + '/functions/v1/gas-vendor-bridge', {method:'POST', headers:{'Content-Type':'application/json', apikey:ANON, Authorization:'Bearer '+(tok||ANON)}, body:JSON.stringify({action:'read'})});
    if (r.status === 401 || r.status === 403) throw new Error('登入授權已過期，請開啟一次舊站或重新登入後再試。');
    if (!r.ok) throw new Error('讀取失敗（HTTP ' + r.status + '）');
    var j = await r.json();
    var list = Array.isArray(j.rows) ? j.rows : [];
    if (typeof j.vendorCount === 'number' && j.vendorCount !== list.length) throw new Error('筆數驗證失敗');
    return list;
  }

  function filtered(){
    var q = state.q.toLowerCase();
    return rows.filter(function(row){
      if (state.company && String(row.company||'') !== state.company) return false;
      if (state.category && String(row.businessCategory||'').indexOf(state.category) < 0) return false;
      if (state.product && String(row.products||'').toLowerCase().indexOf(state.product.toLowerCase()) < 0) return false;
      if (q) {
        var hay = COLS.map(function(c){ return row[c.key]; }).join(' ').toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  function render(root){
    var list = filtered();
    var visCols = COLS.filter(function(c){ return c.on || c.fixed; });
    var companies = []; var seen = {};
    rows.forEach(function(r){ var c = String(r.company||'').trim() || '未知'; if (!seen[c]) { seen[c]=1; companies.push(c); } });
    var companyOpts = companies.map(function(c){ return '<option value="'+esc(c)+'"'+(state.company===c?' selected':'')+'>'+esc(c)+'</option>'; }).join('');
    var colOpts = COLS.map(function(c){ return '<label class="hv-col-opt"><input type="checkbox" data-hv-col="'+c.key+'"'+(c.on?' checked':'')+(c.fixed?' disabled':'')+'> '+esc(c.label)+(c.fixed?'（固定）':'')+'</label>'; }).join('');
    var head = visCols.map(function(c){ return '<th>'+esc(c.label)+'</th>'; }).join('');
    var body = list.map(function(r){
      return '<tr>' + visCols.map(function(c){ var v=String(r[c.key]==null?'':r[c.key]).trim()||'—'; return '<td><span class="hv-cell" title="'+esc(v)+'">'+esc(v)+'</span></td>'; }).join('') + '</tr>';
    }).join('');
    root.querySelector('[data-hv-main]').innerHTML =
      '<div class="hv-filters">'+
        '<input type="search" data-hv-q placeholder="搜尋廠商、產品、聯絡人、電話、Email…" value="'+esc(state.q)+'">'+
        '<select data-hv-company><option value="">全部公司</option>'+companyOpts+'</select>'+
        '<select data-hv-category><option value="">全部業務分類</option><option value="採購"'+(state.category==='採購'?' selected':'')+'>採購</option><option value="總務"'+(state.category==='總務'?' selected':'')+'>總務</option></select>'+
        '<input type="search" data-hv-product placeholder="產品／服務" value="'+esc(state.product)+'">'+
        '<button type="button" data-hv-refresh>↻ 重新整理</button>'+
        '<details class="hv-cols"><summary>顯示欄位</summary><div class="hv-cols-menu">'+colOpts+'</div></details>'+
      '</div>'+
      '<div class="hv-meta"><span data-hv-count>'+list.length+' 筆資料</span><span class="hv-note">唯讀 · 資料來自共用廠商名冊（Google Sheet）</span></div>'+
      '<div class="hv-table-wrap"><table class="hv-table"><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>';
    bind(root);
  }

  function bind(root){
    var q = root.querySelector('[data-hv-q]');
    q.addEventListener('input', function(){ state.q = q.value; refreshTable(root); });
    root.querySelector('[data-hv-company]').addEventListener('change', function(){ state.company = this.value; render(root); });
    root.querySelector('[data-hv-category]').addEventListener('change', function(){ state.category = this.value; render(root); });
    root.querySelector('[data-hv-product]').addEventListener('input', function(){ state.product = this.value; refreshTable(root); });
    root.querySelector('[data-hv-refresh]').addEventListener('click', function(){ load(root, true); });
    Array.prototype.forEach.call(root.querySelectorAll('[data-hv-col]'), function(cb){
      cb.addEventListener('change', function(){
        var col = COLS.find(function(c){ return c.key === cb.getAttribute('data-hv-col'); });
        if (col) col.on = cb.checked;
        render(root);
      });
    });
  }

  function refreshTable(root){
    var list = filtered();
    var visCols = COLS.filter(function(c){ return c.on || c.fixed; });
    root.querySelector('.hv-table thead tr').innerHTML = visCols.map(function(c){ return '<th>'+esc(c.label)+'</th>'; }).join('');
    root.querySelector('.hv-table tbody').innerHTML = list.map(function(r){
      return '<tr>' + visCols.map(function(c){ var v=String(r[c.key]==null?'':r[c.key]).trim()||'—'; return '<td><span class="hv-cell" title="'+esc(v)+'">'+esc(v)+'</span></td>'; }).join('') + '</tr>';
    }).join('');
    root.querySelector('[data-hv-count]').textContent = list.length + ' 筆資料';
  }

  async function load(root, force){
    var status = root.querySelector('[data-hv-status]');
    status.textContent = '讀取中…';
    try {
      rows = await loadRows(status);
      status.textContent = '已更新 · ' + new Date().toLocaleTimeString('zh-TW', {hour:'2-digit', minute:'2-digit'});
      render(root);
    } catch (e) {
      status.textContent = e.message || '讀取失敗';
    }
  }

  function ensureStyle(){
    if (document.getElementById('helm-vendor-style')) return;
    var st = document.createElement('style');
    st.id = 'helm-vendor-style';
    st.textContent = ''
      + '#helm-vendor-overlay{position:fixed;inset:0;z-index:90000;background:#04121a;color:#cfeef7;display:flex;flex-direction:column;font-family:inherit}'
      + '#helm-vendor-overlay .hv-head{display:flex;align-items:center;gap:12px;padding:12px 18px;border-bottom:1px solid rgba(63,217,255,.35)}'
      + '#helm-vendor-overlay .hv-head h2{margin:0;font-size:18px;color:#3fd9ff;flex:1}'
      + '#helm-vendor-overlay .hv-status{font-size:12px;opacity:.75}'
      + '#helm-vendor-overlay .hv-close{background:none;border:1px solid rgba(63,217,255,.5);color:#bfefff;border-radius:6px;padding:6px 14px;cursor:pointer;font-size:14px}'
      + '#helm-vendor-overlay .hv-close:hover{background:rgba(63,217,255,.12)}'
      + '#helm-vendor-overlay [data-hv-main]{flex:1;display:flex;flex-direction:column;min-height:0;padding:12px 18px}'
      + '#helm-vendor-overlay .hv-filters{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px}'
      + '#helm-vendor-overlay .hv-filters input[type=search],#helm-vendor-overlay .hv-filters select{background:#0b2230;border:1px solid rgba(63,217,255,.35);color:#cfeef7;border-radius:6px;padding:7px 10px;font-size:13px}'
      + '#helm-vendor-overlay .hv-filters input[type=search]{min-width:220px}'
      + '#helm-vendor-overlay .hv-filters button{background:#0b2230;border:1px solid rgba(63,217,255,.5);color:#bfefff;border-radius:6px;padding:7px 12px;cursor:pointer;font-size:13px}'
      + '#helm-vendor-overlay .hv-cols{position:relative}'
      + '#helm-vendor-overlay .hv-cols summary{cursor:pointer;border:1px solid rgba(63,217,255,.5);border-radius:6px;padding:7px 12px;font-size:13px;list-style:none;color:#bfefff;background:#0b2230}'
      + '#helm-vendor-overlay .hv-cols-menu{position:absolute;right:0;top:110%;z-index:5;background:#0b2230;border:1px solid rgba(63,217,255,.4);border-radius:8px;padding:10px;display:grid;grid-template-columns:repeat(2,minmax(140px,1fr));gap:4px 12px;box-shadow:0 8px 24px rgba(0,0,0,.5);max-height:60vh;overflow:auto}'
      + '#helm-vendor-overlay .hv-col-opt{font-size:12px;white-space:nowrap}'
      + '#helm-vendor-overlay .hv-meta{display:flex;gap:14px;align-items:baseline;margin-bottom:8px;font-size:13px}'
      + '#helm-vendor-overlay .hv-note{font-size:11px;opacity:.6}'
      + '#helm-vendor-overlay .hv-table-wrap{flex:1;overflow:auto;border:1px solid rgba(63,217,255,.25);border-radius:8px}'
      + '#helm-vendor-overlay .hv-table{border-collapse:collapse;width:100%;font-size:13px}'
      + '#helm-vendor-overlay .hv-table th{position:sticky;top:0;background:#0b2230;color:#3fd9ff;text-align:left;padding:8px 10px;border-bottom:1px solid rgba(63,217,255,.35);white-space:nowrap}'
      + '#helm-vendor-overlay .hv-table td{padding:7px 10px;border-bottom:1px solid rgba(63,217,255,.12);max-width:260px}'
      + '#helm-vendor-overlay .hv-cell{display:inline-block;max-width:250px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom}'
      + '#helm-vendor-overlay .hv-table tr:hover td{background:rgba(63,217,255,.06)}';
    (document.head||document.documentElement).appendChild(st);
  }

  window.__helmVendorOpen = function () {
    ensureStyle();
    var old = document.getElementById('helm-vendor-overlay');
    if (old) old.remove();
    var root = document.createElement('div');
    root.id = 'helm-vendor-overlay';
    root.innerHTML = '<div class="hv-head"><h2>廠商清單</h2><span class="hv-status" data-hv-status></span><button type="button" class="hv-close" data-hv-close>✕ 關閉</button></div><div data-hv-main></div>';
    document.body.appendChild(root);
    root.querySelector('[data-hv-close]').addEventListener('click', function(){ root.remove(); });
    root.addEventListener('keydown', function(e){ if (e.key === 'Escape') root.remove(); });
    load(root);
  };
})();
