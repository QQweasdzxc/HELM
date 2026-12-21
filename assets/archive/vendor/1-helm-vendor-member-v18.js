/* HELM native vendor list (stage56). Read + add/edit. Data via existing gas-vendor-bridge edge function.
   Exposes window.__helmVendorOpen(). Captain uses the existing Sheet bridge; members use their own vendor records. */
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
  async function accessToken() {
    /* The main app owns, refreshes and stores the login. This file keeps no private session and never refreshes. */
    try { if (typeof window.__helmAccessToken === 'function') { var t = await window.__helmAccessToken(); if (t) return t; } } catch (e) {}
    return '';
  }
  function memberVendor(){ return !(window.__helmAccessIsAdmin && window.__helmAccessIsAdmin()); }
  async function memberRpc(body){
    var tok = await accessToken();
    var r = await fetch(SB + '/rest/v1/rpc/helm_member_vendor_v1', {method:'POST', headers:{'Content-Type':'application/json', apikey:ANON, Authorization:'Bearer '+(tok||ANON)}, body:JSON.stringify(body)});
    if (!r.ok) throw new Error('操作失敗（HTTP ' + r.status + '）');
    var j = await r.json();
    if (!j || j.ok === false) throw new Error('廠商資料未儲存，請稍後再試。');
    return j;
  }
  async function bridgePost(body){
    if (memberVendor()) {
      var b = { p_action: body.action };
      if (body.vendorId !== undefined) b.p_vendor_id = body.vendorId;
      if (body.rowNumber !== undefined) b.p_row_number = body.rowNumber;
      if (body.vendor !== undefined) b.p_vendor = body.vendor;
      if (body.patch !== undefined) b.p_patch = body.patch;
      return memberRpc(b);
    }
    var tok = await accessToken();
    var r = await fetch(SB + '/functions/v1/helm-vendor-bridge', {method:'POST', headers:{'Content-Type':'application/json', apikey:ANON, Authorization:'Bearer '+(tok||ANON)}, body:JSON.stringify(body)});
    var j = await r.json().catch(function(){ return {}; });
    if (!r.ok || j.ok === false) {
      var zh = {
        VENDOR_WRITE_READBACK_MISMATCH: '已寫入 Google Sheet，但讀回核對不一致，請重新整理確認內容，不要重複儲存。',
        VENDOR_WRITE_READBACK_MISSING: '已送出寫入，但讀回時找不到這筆廠商，請重新整理確認。',
        VENDOR_NOT_FOUND: '在 Google Sheet 找不到這筆廠商，可能已被刪除，請重新整理。',
        GOOGLE_SHEETS_WRITE_FAILED: '寫入 Google Sheet 失敗，請稍後再試。',
        GOOGLE_SHEETS_READ_FAILED: '讀取 Google Sheet 失敗，請稍後再試。',
        GAS_VENDOR_BRIDGE_FAILED: '千帆名錄寫回失敗（伺服器錯誤），請重新整理確認是否已寫入，不要重複儲存。',
        FEATURE_DISABLED: '千帆名錄目前未開放，請到艦長大小事確認功能開關。',
        APP_ACCESS_REQUIRED: '尚未通過登艦核准，無法使用千帆名錄。',
        GOOGLE_AUTH_FAILED: 'Google 授權失敗，請稍後再試。',
        GOOGLE_REQUEST_TIMEOUT: 'Google 回應逾時，請重新整理確認是否已寫入，不要重複儲存。',
        GOOGLE_NETWORK_ERROR: '連不上 Google，請稍後再試。'
      };
      throw new Error(zh[j.code] || j.message || ('寫入失敗（HTTP ' + r.status + '）'));
    }
    return j;
  }
  var FIELDS = [
    {key:'vendorName',label:'廠商名稱',req:1},
    {key:'businessCategory',label:'業務分類',req:1,sel:['採購','總務','採購、總務']},
    {key:'company',label:'公司'},
    {key:'products',label:'產品／服務'},
    {key:'contactName',label:'聯絡人'},
    {key:'mobile',label:'手機'},
    {key:'email',label:'Email'},
    {key:'paymentTerms',label:'付款方式'},
    {key:'phone',label:'電話'},
    {key:'taxId',label:'統編'},
    {key:'project',label:'專案'},
    {key:'contracted',label:'是否簽約'},
    {key:'insured',label:'是否投保'},
    {key:'orderDate',label:'下單日期'},
    {key:'purchaseNo',label:'採購單編號'},
    {key:'integritySignedAt',label:'誠信簽署日期'},
    {key:'integrityOriginal',label:'誠信原始資料'},
    {key:'csrSelfAssessment',label:'CSR 自評'},
    {key:'csrOriginal',label:'CSR 原始資料'},
    {key:'contactMailLegacy',label:'原始通報 Email'}
  ];
  function openForm(root, mode, row){
    var old = document.getElementById('hv-form-wrap'); if (old) old.remove();
    var wrap = document.createElement('div');
    wrap.id = 'hv-form-wrap';
    var inputs = FIELDS.map(function(f){
      var v = row ? String(row[f.key]==null?'':row[f.key]) : '';
      var ctl = f.sel
        ? '<select data-hvf="'+f.key+'"><option value="">（請選擇）</option>'+f.sel.map(function(o){ return '<option value="'+esc(o)+'"'+(v===o?' selected':'')+'>'+esc(o)+'</option>'; }).join('')+'</select>'
        : '<input type="text" data-hvf="'+f.key+'" value="'+esc(v)+'">';
      return '<label class="hv-fl">'+esc(f.label)+(f.req?'＊':'')+ctl+'</label>';
    }).join('');
    wrap.innerHTML = '<div class="hv-form"><h3>'+(mode==='edit'?('編輯廠商'+(row&&row.vendorId?'（'+esc(row.vendorId)+'）':'')):'新增廠商')+'</h3><div class="hv-grid">'+inputs+'</div><div class="hv-fbar"><span class="hv-fstatus" data-hvf-status></span><button type="button" data-hvf-save>儲存</button><button type="button" data-hvf-cancel>取消</button></div><div class="hv-fnote">'+(memberVendor() ? '儲存後只會記在你帳號的廠商名錄。' : '儲存後會寫回艦長使用的 Google Sheet 名冊。')+'</div></div>';
    document.body.appendChild(wrap);
    wrap.querySelector('[data-hvf-cancel]').addEventListener('click', function(){ wrap.remove(); });
    var saveButton = wrap.querySelector('[data-hvf-save]'), cancelButton = wrap.querySelector('[data-hvf-cancel]');
    saveButton.addEventListener('click', async function(){
      var st = wrap.querySelector('[data-hvf-status]');
      var vals = {};
      Array.prototype.forEach.call(wrap.querySelectorAll('[data-hvf]'), function(el){ vals[el.getAttribute('data-hvf')] = el.value.trim(); });
      if (!vals.vendorName) { st.textContent = '請填廠商名稱'; return; }
      if (!vals.businessCategory) { st.textContent = '請選業務分類'; return; }
      saveButton.disabled = cancelButton.disabled = true;
      st.textContent = '儲存中…';
      try {
        if (mode === 'edit') {
          var vid = row.vendorId;
          if (!vid) {
            st.textContent = '補發廠商編號中…';
            var ens = await bridgePost({action:'ensure_vendor_id', rowNumber: row.rowNumber});
            vid = ens.vendorId;
          }
          var patch = {};
          FIELDS.forEach(function(f){ var nv = vals[f.key]; var ov = String(row[f.key]==null?'':row[f.key]); if (nv !== ov) patch[f.key] = nv; });
          if (!Object.keys(patch).length) { st.textContent = '沒有變更'; return; }
          await bridgePost(Object.assign({action:'update', vendorId: vid, patch: patch}, memberVendor() ? {rowNumber: row.rowNumber} : {}));
        } else {
          var vendor = {};
          FIELDS.forEach(function(f){ if (vals[f.key]) vendor[f.key] = vals[f.key]; });
          await bridgePost({action:'create', vendor: vendor});
        }
        wrap.remove();
        load(root, true);
      } catch (e) {
        st.textContent = e.message || '儲存失敗';
      } finally {
        saveButton.disabled = cancelButton.disabled = false;
      }
    });
  }
  async function loadRows(statusEl){
    if (memberVendor()) {
      var mj = await memberRpc({ p_action: 'read' });
      return Array.isArray(mj.rows) ? mj.rows : [];
    }
    var tok = await accessToken();
    var r = await fetch(SB + '/functions/v1/helm-vendor-bridge', {method:'POST', headers:{'Content-Type':'application/json', apikey:ANON, Authorization:'Bearer '+(tok||ANON)}, body:JSON.stringify({action:'read'})});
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
    var head = visCols.map(function(c){ return '<th>'+esc(c.label)+'</th>'; }).join('') + '<th>操作</th>';
    var body = list.map(function(r){
      return '<tr>' + visCols.map(function(c){ var v=String(r[c.key]==null?'':r[c.key]).trim()||'—'; return '<td data-label="'+esc(c.label)+'"><span class="hv-cell" title="'+esc(v)+'">'+esc(v)+'</span></td>'; }).join('') + '<td data-label="操作"><button type="button" class="hv-edit" data-hv-edit="'+esc(r.rowNumber)+'">編輯</button></td></tr>';
    }).join('');
    root.querySelector('[data-hv-main]').innerHTML =
      '<div class="hv-filters">'+
        '<input type="search" data-hv-q placeholder="搜尋廠商、產品、聯絡人、電話、Email…" value="'+esc(state.q)+'">'+
        '<select data-hv-company><option value="">全部公司</option>'+companyOpts+'</select>'+
        '<select data-hv-category><option value="">全部業務分類</option><option value="採購"'+(state.category==='採購'?' selected':'')+'>採購</option><option value="總務"'+(state.category==='總務'?' selected':'')+'>總務</option></select>'+
        '<input type="search" data-hv-product placeholder="產品／服務" value="'+esc(state.product)+'">'+
        '<button type="button" data-hv-refresh>↻ 重新整理</button>'+
        '<button type="button" data-hv-add>＋ 新增廠商</button>'+
        '<details class="hv-cols"><summary>顯示欄位</summary><div class="hv-cols-menu">'+colOpts+'</div></details>'+
      '</div>'+
      '<div class="hv-meta"><span data-hv-count>'+list.length+' 筆資料</span><span class="hv-note">'+(memberVendor() ? '只有你的帳號可查看及編輯這份廠商名錄' : '資料來自艦長使用的 Google Sheet 名冊 · 新增與編輯會寫回原表')+'</span></div>'+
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
    root.querySelector('[data-hv-add]').addEventListener('click', function(){ openForm(root, 'create', null); });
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
    root.querySelector('.hv-table thead tr').innerHTML = visCols.map(function(c){ return '<th>'+esc(c.label)+'</th>'; }).join('') + '<th>操作</th>';
    root.querySelector('.hv-table tbody').innerHTML = list.map(function(r){
      return '<tr>' + visCols.map(function(c){ var v=String(r[c.key]==null?'':r[c.key]).trim()||'—'; return '<td data-label="'+esc(c.label)+'"><span class="hv-cell" title="'+esc(v)+'">'+esc(v)+'</span></td>'; }).join('') + '<td data-label="操作"><button type="button" class="hv-edit" data-hv-edit="'+esc(r.rowNumber)+'">編輯</button></td></tr>';
    }).join('');
    root.querySelector('[data-hv-count]').textContent = list.length + ' 筆資料';
  }

  async function load(root, force){
    var status = root.querySelector('[data-hv-status]');
    var generation=(root.__vendorReadGeneration||0)+1;root.__vendorReadGeneration=generation;
    var current=()=>root.isConnected&&root.__vendorReadGeneration===generation;
    status.textContent = '讀取中…';
    try {
      var next = await window.HelmRefresh.run('vendors',force?'manual':'open',()=>loadRows(status),{current});
      if(!current()||!next)return;
      rows = next;
      status.textContent = '已更新 · ' + new Date().toLocaleTimeString('zh-TW', {hour:'2-digit', minute:'2-digit'});
      render(root);
    } catch (e) {
      if(current())status.textContent = e.message || '讀取失敗';
    }
  }

  async function quietLoad(root, reason){
    if (!root.isConnected) return;
    var generation=(root.__vendorReadGeneration||0)+1;root.__vendorReadGeneration=generation;
    var current=function(){return root.isConnected&&root.__vendorReadGeneration===generation;};
    var next;
    try {
      next = await window.HelmRefresh.run('vendors', reason, function(){ return loadRows(null); }, {current:current, join:true, maxAgeMs: reason==='background' ? undefined : window.HelmRefresh.cadenceMs});
    } catch (e) { return; } /* 背景更新失敗保留目前清單，下次再試 */
    if (!current() || !next) return;
    rows = next;
    /* 背景資料抓回來時若正在打字/開選單，延後套用，不清輸入、不丟焦點。 */
    window.HelmRefresh.whenIdle('vendors', function(){
      if (!current()) return;
      root.querySelector('[data-hv-status]').textContent = '已更新 · ' + new Date().toLocaleTimeString('zh-TW', {hour:'2-digit', minute:'2-digit'});
      render(root);
    });
  }

  function ensureStyle(){
    if (document.getElementById('helm-vendor-style')) return;
    var st = document.createElement('style');
    st.id = 'helm-vendor-style';
    st.textContent = ''
      + '#helm-vendor-overlay{background:var(--bg,#000000);color:var(--text-primary,#1b1b1b);display:flex;flex-direction:column;font-family:inherit}'
      + 'body > #helm-vendor-overlay{position:fixed;inset:0;z-index:90000}'
      + '.app-shell[data-helm-vendor-open] > main.workspace{display:none}'
      + '.app-shell > #helm-vendor-overlay{position:relative;flex:1;min-width:0;min-height:0;overflow:auto}'
      + '#helm-vendor-overlay .hv-head{display:flex;flex-wrap:wrap;flex-shrink:0;align-items:center;column-gap:12px;padding:12px 18px;border-bottom:1px solid rgba(63,217,255,.35)}'
      + '#helm-vendor-overlay .hv-head h2{margin:0;font-size:18px;color:var(--accent,#317cff);flex:1}'
      + '#helm-vendor-overlay .hv-status{min-width:0;overflow-wrap:anywhere;font-size:12px;opacity:.75}'
      + '#helm-vendor-overlay [data-hv-main]{flex:1;display:flex;flex-direction:column;min-height:0;padding:12px 18px}'
      + '#helm-vendor-overlay .hv-filters{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px}'
      + '#helm-vendor-overlay .hv-filters input[type=search],#helm-vendor-overlay .hv-filters select{background:var(--surface,#1c1c1e);border:1px solid rgba(63,217,255,.35);color:var(--text-primary,#1b1b1b);border-radius:6px;padding:7px 10px;font-size:13px}'
      + '#helm-vendor-overlay .hv-filters input[type=search]{min-width:220px}'
      + '#helm-vendor-overlay .hv-filters button{background:var(--surface,#1c1c1e);border:1px solid rgba(63,217,255,.5);color:var(--text-primary,#1b1b1b);border-radius:6px;padding:7px 12px;cursor:pointer;font-size:13px}'
      + '#helm-vendor-overlay .hv-cols{position:relative}'
      + '#helm-vendor-overlay .hv-cols summary{cursor:pointer;border:1px solid rgba(63,217,255,.5);border-radius:6px;padding:7px 12px;font-size:13px;list-style:none;color:var(--text-primary,#1b1b1b);background:var(--surface,#1c1c1e)}'
      + '#helm-vendor-overlay .hv-cols-menu{position:absolute;right:0;top:110%;z-index:5;background:var(--surface,#1c1c1e);border:1px solid rgba(63,217,255,.4);border-radius:8px;padding:10px;display:grid;grid-template-columns:repeat(2,minmax(140px,1fr));gap:4px 12px;box-shadow:0 8px 24px rgba(0,0,0,.5);max-height:60vh;overflow:auto}'
      + '#helm-vendor-overlay .hv-col-opt{font-size:12px;white-space:nowrap}'
      + '#helm-vendor-overlay .hv-meta{display:flex;gap:14px;align-items:baseline;margin-bottom:8px;font-size:13px}'
      + '#helm-vendor-overlay .hv-note{font-size:12px;opacity:.6}'
      + '#helm-vendor-overlay .hv-table-wrap{flex:1;min-height:0;overflow:auto;border:1px solid rgba(63,217,255,.25);border-radius:8px}'
      + '#helm-vendor-overlay .hv-table{border-collapse:collapse;width:100%;font-size:13px}'
      + '#helm-vendor-overlay .hv-table th{position:sticky;top:0;background:var(--surface,#1c1c1e);color:var(--accent,#317cff);text-align:left;padding:8px 10px;border-bottom:1px solid rgba(63,217,255,.35);white-space:nowrap}'
      + '#helm-vendor-overlay .hv-table td{padding:7px 10px;border-bottom:1px solid rgba(63,217,255,.12);max-width:260px}'
      + '#helm-vendor-overlay .hv-cell{display:inline-block;max-width:250px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom}'
      + '#helm-vendor-overlay .hv-table tr:hover td{background:rgba(63,217,255,.06)}'
      + '#helm-vendor-overlay .hv-edit{background:var(--surface,#1c1c1e);border:1px solid rgba(63,217,255,.5);color:var(--text-primary,#1b1b1b);border-radius:6px;padding:4px 10px;cursor:pointer;font-size:12px;white-space:nowrap}'
      + '#helm-vendor-overlay .hv-edit:hover{background:rgba(63,217,255,.12)}'
      + '#hv-form-wrap{position:fixed;inset:0;z-index:90010;background:rgba(2,10,14,.7);display:flex;align-items:flex-start;justify-content:center;padding:4vh 12px;overflow:auto}'
      + '#hv-form-wrap .hv-form{background:var(--bg,#000000);border:1px solid rgba(63,217,255,.45);border-radius:10px;padding:18px 20px;width:min(860px,96vw);box-shadow:0 12px 40px rgba(0,0,0,.6)}'
      + '#hv-form-wrap h3{margin:0 0 12px;color:var(--accent,#317cff);font-size:16px}'
      + '#hv-form-wrap .hv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px 14px}'
      + '#hv-form-wrap .hv-fl{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--text-secondary,#5d5d5f)}'
      + '#hv-form-wrap .hv-fl input,#hv-form-wrap .hv-fl select{background:var(--surface,#1c1c1e);border:1px solid rgba(63,217,255,.35);color:var(--text-primary,#1b1b1b);border-radius:6px;padding:7px 10px;font-size:13px}'
      + '#hv-form-wrap .hv-fbar{display:flex;gap:10px;align-items:center;margin-top:14px}'
      + '#hv-form-wrap .hv-fbar button{background:var(--surface,#1c1c1e);border:1px solid rgba(63,217,255,.5);color:var(--text-primary,#1b1b1b);border-radius:6px;padding:8px 18px;cursor:pointer;font-size:13px}'
      + '#hv-form-wrap .hv-fbar [data-hvf-save]{background:rgba(63,217,255,.18)}'
      + '#hv-form-wrap .hv-fstatus{font-size:12px;color:var(--warning,#f0bf00);flex:1}'
      + '#hv-form-wrap .hv-fnote{margin-top:10px;font-size:12px;opacity:.6}'
      + '@media (max-width:760px){'
      + '#helm-vendor-overlay .hv-filters input[type=search],#helm-vendor-overlay .hv-filters select{min-height:44px;box-sizing:border-box}'
      + '#helm-vendor-overlay .hv-filters button{min-height:44px;display:inline-flex;align-items:center;box-sizing:border-box}'
      + '#helm-vendor-overlay .hv-cols summary{min-height:44px;display:inline-flex;align-items:center;box-sizing:border-box}'
      + '#helm-vendor-overlay .hv-edit{min-height:44px;display:inline-flex;align-items:center;box-sizing:border-box}'
      + '#hv-form-wrap .hv-fl input,#hv-form-wrap .hv-fl select{min-height:44px;box-sizing:border-box}'
      + '#hv-form-wrap .hv-fbar button{min-height:44px;display:inline-flex;align-items:center;box-sizing:border-box}'
      + '}';
    (document.head||document.documentElement).appendChild(st);
  }

  function dockOverlay(root){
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

  var openAttr = 'data-helm-vendor-open';
  var currentAttr = 'data-helm-vendor-current';
  function isVendorButton(button){
    return /^[▩⛵]\s*千帆名錄$/.test(button.textContent.trim());
  }

  function mountVendor(root, closeAll){
    var workspaceSelector = '.app-shell > main.workspace';
    var workspace = document.querySelector(workspaceSelector);
    var undock;
    if (!workspace) {
      document.body.appendChild(root);
      undock = dockOverlay(root);
    }

    var shell, vendorButton, frame = null;
    var tableScrollTop = 0, tableScrollLeft = 0, pageScrollTop = 0;
    function rememberScroll(e){
      if (e.target === root) pageScrollTop = root.scrollTop;
      else if (e.target.matches('.hv-table-wrap')) {
        tableScrollTop = e.target.scrollTop;
        tableScrollLeft = e.target.scrollLeft;
      }
    }
    root.addEventListener('scroll', rememberScroll, true);

    function mount(main){
      if (main) {
        if (undock) {
          undock();
          undock = null;
          root.style.removeProperty('top');
          root.style.removeProperty('left');
        }
        var currentShell = main.parentElement;
        if (shell && shell !== currentShell) shell.removeAttribute(openAttr);
        shell = currentShell;
        var needsMount = main.nextElementSibling !== root;
        if (needsMount) main.after(root);
        if (!shell.hasAttribute(openAttr)) shell.setAttribute(openAttr, '');
        if (needsMount) {
          root.scrollTop = pageScrollTop;
          var table = root.querySelector('.hv-table-wrap');
          if (table) table.scrollTo(tableScrollLeft, tableScrollTop);
          if (document.activeElement === document.body) root.focus({ preventScroll: true });
        }
      }
      var button = Array.prototype.find.call(document.querySelectorAll('aside.tf-nav button'), isVendorButton);
      if (vendorButton && vendorButton !== button) vendorButton.removeAttribute(currentAttr);
      vendorButton = button;
      if (vendorButton && !vendorButton.hasAttribute(currentAttr)) vendorButton.setAttribute(currentAttr, '');
    }
    mount(workspace);

    var observer = new MutationObserver(function(){
      if (frame !== null) return;
      frame = requestAnimationFrame(function(){
        frame = null;
        var main = document.querySelector(workspaceSelector);
        if (main || root.isConnected) mount(main);
        else closeAll();
      });
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: [openAttr, currentAttr] });
    return function(){
      observer.disconnect();
      root.removeEventListener('scroll', rememberScroll, true);
      if (frame !== null) cancelAnimationFrame(frame);
      if (undock) undock();
      if (shell) shell.removeAttribute(openAttr);
      document.querySelectorAll('.app-shell[' + openAttr + ']').forEach(function(currentShell){
        currentShell.removeAttribute(openAttr);
      });
      if (vendorButton) vendorButton.removeAttribute(currentAttr);
    };
  }

  function closeDrawer(){
    var backdrop = document.querySelector('button.helm-backdrop');
    if (backdrop && backdrop.getBoundingClientRect().width > 0) backdrop.click();
  }

  var closeVendor = null;
  var vendorRoot = null;
  var vendorRefreshTimer = 0;
  var vendorOffReturn = function(){};
  window.__helmVendorOpen = function () {
    ensureStyle();
    closeDrawer();
    if (closeVendor && vendorRoot.isConnected) return;
    if (closeVendor) closeVendor();

    var investRoot = document.getElementById('helm-invest-overlay');
    if (investRoot) investRoot.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    var root = vendorRoot = document.createElement('div');
    root.id = 'helm-vendor-overlay';
    root.tabIndex = -1;
    root.innerHTML = '<div class="hv-head"><h2>千帆名錄</h2><span class="hv-status" data-hv-status></span></div><div data-hv-main></div>';

    function closeOnNav(e){
      var item = e.target.closest && e.target.closest('aside.tf-nav :is(button, a)');
      if (item && !isVendorButton(item)) closeAll();
    }
    function closeOnEscape(e){
      if (e.key === 'Escape' && !document.getElementById('hv-form-wrap')) closeAll();
    }
    var openInvest = window.__helmInvestOpen;
    // Also handle 海門望潮 entry points outside the sidebar.
    function openInvestFromVendor(){
      if (closeVendor === closeAll) closeAll();
      return openInvest.apply(this, arguments);
    }
    var closeAll = closeVendor = function(){
      if (vendorRefreshTimer && vendorRefreshTimer.clear) vendorRefreshTimer.clear();
      vendorOffReturn();
      document.removeEventListener('click', closeOnNav, true);
      if (window.__helmInvestOpen === openInvestFromVendor) window.__helmInvestOpen = openInvest;
      unmount();
      root.remove();
      closeVendor = null;
      vendorRoot = null;
    };
    var unmount = mountVendor(root, closeAll);
    if (typeof openInvest === 'function') window.__helmInvestOpen = openInvestFromVendor;
    document.addEventListener('click', closeOnNav, true);
    root.addEventListener('keydown', closeOnEscape);
    root.focus({ preventScroll: true });
    root.addEventListener('click', function(e){
      var b = e.target && e.target.closest ? e.target.closest('[data-hv-edit]') : null;
      if (!b) return;
      var rn = Number(b.getAttribute('data-hv-edit'));
      var row = null;
      rows.forEach(function(x){ if (Number(x.rowNumber) === rn) row = x; });
      if (row) openForm(root, 'edit', row);
    });
    load(root);
    vendorRefreshTimer = window.HelmRefresh.every(window.HelmRefresh.cadenceMs, function(){ void quietLoad(root, 'background'); });
    vendorOffReturn = window.HelmRefresh.onReturn(function(reason){ void quietLoad(root, reason); });
  };
})();
