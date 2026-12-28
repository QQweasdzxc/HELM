/* HELM 千帆名錄整盒(2026-12-21):小卡片(同同舟大小)點開展開詳細+編輯/刪除。
   艦長:Google Sheet 唯一帳本雙向編輯(bridge 寫回讀回);成員:自己帳號名錄(RPC)。後端皆查功能開關,bridge 另查艦長。
   載入(2026-12-28):先舊後新——有上次名冊先顯示並標更新中,背景讀到新版再換;
   首次無舊資料顯示骨架不空白;讀取 15 秒逾時白話提示。舊資料只留記憶體不落地。 */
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
  var state = {q:'', searchOpen:false}; /* 2026-12-22 使用者:只留放大鏡展開第一搜尋框,其他篩選不出現(搜尋本來就搜全部欄位) */
  var expanded = {};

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
        VENDOR_DELETE_READBACK_FAILED: '已送出刪除，但讀回核對不一致，請重新整理確認，不要重複刪除。',
        CAPTAIN_REQUIRED: '艦長名冊只有艦長能看，請重新整理。',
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
        : '<input type="text" style="min-height:44px" data-hvf="'+f.key+'" value="'+esc(v)+'">';
      return '<label class="hv-fl">'+esc(f.label)+(f.req?'＊':'')+ctl+'</label>';
    }).join('');
    wrap.innerHTML = '<div class="hv-form"><h3>'+(mode==='edit'?('編輯廠商'+(row&&row.vendorId?'（'+esc(row.vendorId)+'）':'')):'新增廠商')+'</h3><div class="hv-grid">'+inputs+'</div><div class="hv-fbar"><span class="hv-fstatus" data-hvf-status></span><button type="button" data-hvf-save>儲存</button><button type="button" data-hvf-cancel>取消</button></div><div class="hv-fnote">'+(memberVendor() ? '儲存後只會記在你帳號的廠商名錄。' : '儲存後會寫回艦長使用的 Google Sheet 名冊。')+'</div></div>';
    if (root && root.isConnected) { root.appendChild(wrap); root.scrollTop = 0; } else document.body.appendChild(wrap);
    /* Escape 一致(與海門同一套):表單開著只關表單,不離開千帆。表單掛在千帆頁內,焦點可能在表單外(背景刷新後落到 body),所以在 document 層接,關閉時移除。 */
    function closeForm(){
      document.removeEventListener('keydown', formEscape, true);
      wrap.remove();
    }
    function formEscape(e){
      if (e.key === 'Escape' && !e.isComposing) {
        e.preventDefault(); e.stopPropagation(); closeForm();
        if (root && root.isConnected) root.focus({ preventScroll: true });
      }
    }
    document.addEventListener('keydown', formEscape, true);
    wrap.querySelector('[data-hvf-cancel]').addEventListener('click', closeForm);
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
        closeForm();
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
    var r;
    try {
      r = await fetch(SB + '/functions/v1/helm-vendor-bridge', {method:'POST', headers:{'Content-Type':'application/json', apikey:ANON, Authorization:'Bearer '+(tok||ANON)}, body:JSON.stringify({action:'read'}), signal: (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? AbortSignal.timeout(15000) : undefined});
    } catch (e) {
      throw new Error(e && e.name === 'TimeoutError' ? '讀取逾時（15 秒），請檢查網路後重新開啟千帆名錄。' : '連不上千帆名錄服務，請檢查網路後再試。');
    }
    if (r.status === 401 || r.status === 403) throw new Error('登入授權已過期，請開啟一次舊站或重新登入後再試。');
    if (!r.ok) throw new Error('讀取失敗（HTTP ' + r.status + '）');
    var j = await r.json();
    var list = Array.isArray(j.rows) ? j.rows : [];
    if (typeof j.vendorCount === 'number' && j.vendorCount !== list.length) throw new Error('筆數驗證失敗');
    return list;
  }

  function filtered(){
    var q = state.q.trim().toLowerCase();
    return rows.filter(function(row){
      if (q) {
        var hay = COLS.map(function(c){ return row[c.key]; }).join(' ').toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  var AVATAR_COLORS = ['#ff5f8f','#f5a623','#34c759','#0a84ff','#bf5af2','#ff9f0a','#64d2ff','#30d158'];
  function avatarColor(name){ var h=0; for (var i=0;i<name.length;i++) h=(h*31+name.charCodeAt(i))>>>0; return AVATAR_COLORS[h%AVATAR_COLORS.length]; }
  function cardHtml(r){
    var name = String(r.vendorName||'').trim() || '（未命名廠商）';
    var sub = [r.businessCategory, r.company].map(function(v){return String(v||'').trim();}).filter(Boolean).join(' · ');
    var line2 = [r.contactName, r.mobile||r.phone].map(function(v){return String(v||'').trim();}).filter(Boolean).join('  ');
    var tel = String(r.mobile||r.phone||'').replace(/[^0-9+]/g,'');
    var open = !!expanded[r.rowNumber];
    var detail = '';
    if (open) {
      var items = COLS.map(function(c){
        var v = String(r[c.key]==null?'':r[c.key]).trim();
        if (!v) return '';
        return '<div class="hv-ditem"><span>'+esc(c.label)+'</span><b>'+esc(v)+'</b></div>';
      }).join('');
      detail = '<div class="hv-detail">'+items+
        '<div class="hv-dbar"><button type="button" class="hv-edit" data-hv-edit="'+esc(r.rowNumber)+'">編輯</button>'+
        '<button type="button" class="hv-del" data-hv-del="'+esc(r.rowNumber)+'">刪除</button></div></div>';
    }
    return '<div class="hv-card'+(open?' hv-open':'')+'" data-hv-card="'+esc(r.rowNumber)+'">'+
      '<button type="button" class="hv-card-main" data-hv-toggle="'+esc(r.rowNumber)+'" aria-expanded="'+open+'">'+
      '<span class="hv-avatar" style="background:'+avatarColor(name)+'">'+esc(name.charAt(0))+'</span>'+
      '<span class="hv-card-text"><span class="hv-name">'+esc(name)+(sub?' <small>'+esc(sub)+'</small>':'')+'</span>'+
      '<span class="hv-line2">'+esc(line2||'點開看詳細')+'</span></span>'+
      '<span class="hv-chev">'+(open?'▾':'›')+'</span></button>'+
      (tel?'<a class="hv-call" href="tel:'+esc(tel)+'" aria-label="撥號">☎</a>':'')+
      detail+'</div>';
  }
  function listHtml(list){
    if (!list.length) return '<div class="hv-empty">沒有符合的廠商。換個關鍵字，或按「＋ 新增廠商」。</div>';
    return list.map(cardHtml).join('');
  }
  var SEARCH_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>';
  function render(root){
    var list = filtered();
    var wasSearchFocused = !!(document.activeElement && root.contains(document.activeElement) && document.activeElement.hasAttribute('data-hv-q'));
    root.querySelector('[data-hv-main]').innerHTML =
      '<div class="hv-toolbar'+(state.searchOpen?' hv-search-open':'')+'">'+
        '<span class="hv-count" data-hv-count>'+list.length+' 筆資料</span>'+
        (state.searchOpen
          ? '<input type="search" data-hv-q placeholder="搜尋廠商、產品、聯絡人、電話、Email…" value="'+esc(state.q)+'" aria-label="搜尋廠商">'
          : '')+
        '<button type="button" class="hv-icon-btn'+(state.searchOpen?' on':'')+'" data-hv-search-toggle aria-expanded="'+state.searchOpen+'" aria-label="'+(state.searchOpen?'收起搜尋':'搜尋廠商')+'" title="'+(state.searchOpen?'收起搜尋':'搜尋')+'">'+SEARCH_ICON+'</button>'+
        '<button type="button" class="hv-add" data-hv-add>＋ 新增廠商</button>'+
      '</div>'+
      '<div class="hv-list-wrap"><div class="hv-list">'+listHtml(list)+'</div></div>';
    bind(root, wasSearchFocused);
  }

  function bind(root, restoreSearchFocus){
    var toggle = root.querySelector('[data-hv-search-toggle]');
    toggle.addEventListener('click', function(){
      state.searchOpen = !state.searchOpen;
      if (!state.searchOpen) state.q = ''; /* 收起就清關鍵字,不留看不見的篩選 */
      render(root);
      if (state.searchOpen) {
        var input = root.querySelector('[data-hv-q]');
        if (input) input.focus();
      } else {
        var t = root.querySelector('[data-hv-search-toggle]');
        if (t) t.focus({preventScroll:true});
      }
    });
    var q = root.querySelector('[data-hv-q]');
    if (q) {
      q.addEventListener('input', function(){ state.q = q.value; refreshTable(root); });
      q.addEventListener('keydown', function(e){
        if (e.key === 'Escape' && !e.isComposing) {
          e.preventDefault(); e.stopPropagation();
          state.searchOpen = false; state.q = '';
          render(root);
          var t = root.querySelector('[data-hv-search-toggle]');
          if (t) t.focus({preventScroll:true});
        }
      });
      if (restoreSearchFocus) { q.focus({preventScroll:true}); var v=q.value; q.setSelectionRange(v.length, v.length); }
    }
    root.querySelector('[data-hv-add]').addEventListener('click', function(){ openForm(root, 'create', null); });
  }

  function refreshTable(root){
    var list = filtered();
    root.querySelector('.hv-list').innerHTML = listHtml(list);
    root.querySelector('[data-hv-count]').textContent = list.length + ' 筆資料';
  }

  async function deleteVendor(root, row, btn){
    var name = String(row.vendorName||'').trim() || '這筆廠商';
    if (!window.confirm('確定刪除「'+name+'」？\n'+(memberVendor() ? '會從你帳號的廠商名錄移除。' : '會從 Google Sheet 名冊整列刪除，無法復原。'))) return;
    var status = root.querySelector('[data-hv-status]');
    btn.disabled = true;
    status.textContent = '刪除中…';
    try {
      var vid = row.vendorId;
      if (!vid) {
        var ens = await bridgePost({action:'ensure_vendor_id', rowNumber: row.rowNumber});
        vid = ens.vendorId;
      }
      await bridgePost(Object.assign({action:'delete', vendorId: vid}, memberVendor() ? {rowNumber: row.rowNumber} : {}));
      delete expanded[row.rowNumber];
      status.textContent = '已刪除「'+name+'」';
      load(root, true);
    } catch (e) {
      status.textContent = e.message || '刪除失敗';
      btn.disabled = false;
    }
  }
  async function load(root, force){
    var status = root.querySelector('[data-hv-status]');
    var generation=(root.__vendorReadGeneration||0)+1;root.__vendorReadGeneration=generation;
    var current=()=>root.isConnected&&root.__vendorReadGeneration===generation;
    if (rows.length) {
      /* 先舊後新:上次名冊立刻顯示,背景更新完再換,不空白等 Google Sheet */
      render(root);
      status.textContent = '更新中…（先顯示上次名冊）';
    } else {
      status.textContent = '讀取中…';
      root.querySelector('[data-hv-main]').innerHTML =
        '<div class="hv-skel" aria-busy="true" aria-label="千帆名錄讀取中"><div></div><div></div><div></div><div></div></div>';
    }
    try {
      var next = await window.HelmRefresh.run('vendors',force?'manual':'open',()=>loadRows(status),{current});
      if(!current()||!next)return;
      rows = next;
      status.textContent = '已更新 · ' + new Date().toLocaleTimeString('zh-TW', {hour:'2-digit', minute:'2-digit'});
      render(root);
    } catch (e) {
      if(current())status.textContent = rows.length
        ? '更新失敗，先顯示上次名冊：' + (e.message || '讀取失敗')
        : (e.message || '讀取失敗');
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
      + '.hv-skel{display:grid;gap:10px;padding:4px 0}.hv-skel div{height:64px;border-radius:14px;background:var(--helm-surface-2,rgba(127,163,178,.16));opacity:.7}'
      + 'aside.tf-nav button[data-helm-vendor-current]{transition:none !important;background:rgba(0,102,204,.133) !important;color:rgb(15,104,119) !important;font-weight:650 !important}'
      + 'html[data-helm-theme=hig-dark] aside.tf-nav button[data-helm-vendor-current]{background:rgba(10,132,255,.2) !important;color:rgb(10,132,255) !important}'
      + 'html[data-helm-theme=christmas] aside.tf-nav button[data-helm-vendor-current]{background:rgba(227,179,65,.18) !important;color:rgb(227,179,65) !important}'
      + '#helm-vendor-overlay{background:var(--helm-bg);color:var(--helm-text);display:flex;flex-direction:column;font-family:inherit;max-width:100%;overflow-x:hidden;box-sizing:border-box}'
      + 'body > #helm-vendor-overlay{position:fixed;inset:0;z-index:90000}'
      + '.app-shell[data-helm-vendor-open] > main.workspace{display:none}'
      + '.app-shell > #helm-vendor-overlay{position:relative;flex:1;min-width:0;min-height:0;max-width:100%;overflow-y:auto;overflow-x:hidden}'
      + '#helm-vendor-overlay .hv-head{display:flex;flex-wrap:wrap;flex-shrink:0;align-items:center;column-gap:12px;padding:12px 16px;border-bottom:1px solid rgba(63,217,255,.35)}'
      + '#helm-vendor-overlay .hv-head h2{margin:0;font-size:18px;color:var(--helm-accent);flex:1}'
      + '#helm-vendor-overlay .hv-status{min-width:0;overflow-wrap:anywhere;font-size:12px;opacity:.75}'
      + '#helm-vendor-overlay [data-hv-main]{flex:1;display:flex;flex-direction:column;min-height:0;min-width:0;max-width:100%;overflow-x:hidden;box-sizing:border-box;padding:12px 16px}'
      + '#helm-vendor-overlay .hv-toolbar{display:flex;align-items:center;gap:8px;margin-bottom:12px;min-width:0;max-width:100%}'
      + '#helm-vendor-overlay .hv-count{font-size:13px;opacity:.75;white-space:nowrap;margin-right:auto}'
      + '#helm-vendor-overlay .hv-search-open .hv-count{display:none}'
      + '#helm-vendor-overlay .hv-toolbar input[type=search]{flex:1 1 auto;min-width:0;box-sizing:border-box;background:var(--helm-surface);border:1px solid var(--helm-border);color:var(--helm-text);border-radius:999px;padding:8px 14px;font-size:14px;min-height:44px;outline:none}'
      + '#helm-vendor-overlay .hv-toolbar input[type=search]:focus{border-color:var(--helm-accent)}'
      + '#helm-vendor-overlay .hv-icon-btn{flex:0 0 44px;width:44px;height:44px;display:grid;place-items:center;border-radius:50%;background:var(--helm-surface);border:1px solid var(--helm-border);color:var(--helm-text);cursor:pointer;padding:0}'
      + '#helm-vendor-overlay .hv-icon-btn.on{color:var(--helm-accent);border-color:var(--helm-accent)}'
      + '#helm-vendor-overlay .hv-icon-btn:active,#helm-vendor-overlay .hv-add:active{transform:scale(.96)}'
      + '#helm-vendor-overlay .hv-add{flex:0 0 auto;background:var(--helm-surface);border:1px solid var(--helm-border);color:var(--helm-text);border-radius:999px;padding:7px 13px;cursor:pointer;font-size:13px;min-height:44px;display:inline-flex;align-items:center;box-sizing:border-box}'
      + '#helm-vendor-overlay .hv-list-wrap{flex:1;min-height:0;min-width:0;max-width:100%;overflow-y:auto;overflow-x:hidden}'
      + '#helm-vendor-overlay .hv-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(340px,100%),1fr));gap:12px;align-items:start;padding-bottom:0}'
      + '#helm-vendor-overlay .hv-card{position:relative;min-width:0;max-width:100%;overflow:hidden;border:1px solid var(--helm-border);border-radius:16px;background:var(--helm-surface);color:var(--helm-text)}'
      + '#helm-vendor-overlay .hv-card-main{display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;padding:12px 16px;background:none;border:0;color:inherit;font:inherit;text-align:left;cursor:pointer;min-height:68px}'
      + '#helm-vendor-overlay .hv-avatar{flex:0 0 44px;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:#fff;font-size:18px;font-weight:700}'
      + '#helm-vendor-overlay .hv-card-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}'
      + '#helm-vendor-overlay .hv-name{font-size:16px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '#helm-vendor-overlay .hv-name small{font-size:13px;font-weight:400;opacity:.65}'
      + '#helm-vendor-overlay .hv-line2{font-size:13px;opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '#helm-vendor-overlay .hv-chev{flex:0 0 auto;opacity:.5;font-size:18px;padding-right:52px}'
      + '#helm-vendor-overlay .hv-call{position:absolute;right:12px;top:12px;width:44px;height:44px;display:grid;place-items:center;border-radius:50%;background:rgba(48,209,88,.16);color:var(--helm-call);text-decoration:none;font-size:18px}'
      + '#helm-vendor-overlay .hv-detail{border-top:1px solid var(--helm-border);padding:12px 16px 16px;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(150px,100%),1fr));gap:8px 12px}'
      + '#helm-vendor-overlay .hv-ditem{display:flex;flex-direction:column;gap:1px;min-width:0}'
      + '#helm-vendor-overlay .hv-ditem span{font-size:12px;opacity:.6}'
      + '#helm-vendor-overlay .hv-ditem b{font-size:13px;font-weight:500;overflow-wrap:anywhere}'
      + '#helm-vendor-overlay .hv-dbar{grid-column:1/-1;display:flex;gap:12px;margin-top:4px}'
      + '#helm-vendor-overlay .hv-edit,#helm-vendor-overlay .hv-del{background:var(--helm-surface-muted);border:1px solid rgba(63,217,255,.5);color:var(--helm-text);border-radius:10px;padding:8px 18px;cursor:pointer;font-size:13px;min-height:44px}'
      + '#helm-vendor-overlay .hv-del{border-color:rgba(255,69,58,.6);color:var(--helm-fever)}'
      + '#helm-vendor-overlay .hv-empty{grid-column:1/-1;padding:28px 12px;text-align:center;opacity:.65;font-size:14px}'
      + '#hv-form-wrap{position:fixed;inset:0;z-index:90010;'+'#helm-vendor-overlay > #hv-form-wrap{position:absolute;z-index:20}'+'#hv-form-wrap{background:rgba(2,10,14,.7);display:flex;align-items:flex-start;justify-content:center;padding:4vh 12px;overflow:auto}'
      + '#hv-form-wrap .hv-form{background:var(--helm-bg);border:1px solid rgba(63,217,255,.45);border-radius:10px;padding:16px 20px;width:min(860px,96vw);box-shadow:0 12px 40px rgba(0,0,0,.6)}'
      + '#hv-form-wrap h3{margin:0 0 12px;color:var(--helm-accent);font-size:16px}'
      + '#hv-form-wrap .hv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}'
      + '#hv-form-wrap .hv-fl{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--helm-text-2)}'
      + '#hv-form-wrap .hv-fl input,#hv-form-wrap .hv-fl select{background:var(--helm-surface);border:1px solid rgba(63,217,255,.35);color:var(--helm-text);border-radius:8px;padding:8px 12px;font-size:14px;min-height:44px;box-sizing:border-box}'
      + '#hv-form-wrap input,#hv-form-wrap select{min-height:44px !important;height:auto !important;box-sizing:border-box}'
      + '#hv-form-wrap .hv-fbar{display:flex;gap:12px;align-items:center;margin-top:16px}'
      + '#hv-form-wrap .hv-fbar button{background:var(--helm-surface);border:1px solid rgba(63,217,255,.5);color:var(--helm-text);border-radius:8px;padding:8px 16px;cursor:pointer;font-size:14px;min-height:44px}'
      + '#hv-form-wrap .hv-fbar [data-hvf-save]{background:rgba(63,217,255,.18)}'
      + '#hv-form-wrap .hv-fstatus{font-size:12px;color:var(--helm-warning);flex:1}'
      + '#hv-form-wrap .hv-fnote{margin-top:12px;font-size:12px;opacity:.6}'
      + '@media (max-width:760px){'
      + '#helm-vendor-overlay .hv-list{grid-template-columns:minmax(0,1fr)}'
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

  /* 融合第3批:監看登記 HelmCore 註冊表(同key先卸載、rAF合併),core缺席退回原生。 */
  function observeBox(key, targets, cb, opts) {
    if (window.HelmCore) return window.HelmCore.observe(key, targets, cb, opts);
    var mo = new MutationObserver(cb);
    (Array.isArray(targets) ? targets : [targets]).forEach(function (t) { if (t) mo.observe(t, opts || { childList: true, subtree: true }); });
    return function () { mo.disconnect(); };
  }
  var openAttr = 'data-helm-vendor-open';
  var currentAttr = 'data-helm-vendor-current';
  function isVendorButton(button){
    return button.textContent.indexOf('千帆名錄') >= 0;
  }

  var vendorNavStyle = null;
  function markVendorCurrent(button){
    if (false) {
      var selected = Array.prototype.find.call(document.querySelectorAll('aside.tf-nav button[aria-current="page"], aside.tf-nav button.active'), function(b){ return b !== button && b.textContent.indexOf('千帆名錄') < 0; });
      if (selected) { var cs = getComputedStyle(selected); if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)') vendorNavStyle = {background:cs.backgroundColor, color:cs.color, weight:cs.fontWeight}; }
    }
    if (!vendorNavStyle) {
      var theme = document.documentElement.getAttribute('data-helm-theme');
      vendorNavStyle = theme === 'hig-dark' ? {background:'rgba(10, 132, 255, 0.2)', color:'rgb(10, 132, 255)', weight:'650'}
        : theme === 'christmas' ? {background:'rgba(227, 179, 65, 0.18)', color:'rgb(227, 179, 65)', weight:'650'}
        : {background:'rgba(0, 102, 204, 0.133)', color:'rgb(15, 104, 119)', weight:'650'};
    }
    if (!button.hasAttribute(currentAttr)) button.setAttribute(currentAttr, ''); if (button.getAttribute('aria-current') !== 'page') button.setAttribute('aria-current', 'page');
    if (button.style.getPropertyValue('background-color') !== vendorNavStyle.background) button.style.setProperty('background-color', vendorNavStyle.background, 'important');
    if (button.style.getPropertyValue('color') !== vendorNavStyle.color) button.style.setProperty('color', vendorNavStyle.color, 'important');
    if (button.style.getPropertyValue('font-weight') !== vendorNavStyle.weight) button.style.setProperty('font-weight', vendorNavStyle.weight, 'important');
  }
  function unmarkVendorCurrent(button){
    if (!button) return;
    button.removeAttribute(currentAttr); button.removeAttribute('aria-current');
    button.style.removeProperty('background-color'); button.style.removeProperty('color'); button.style.removeProperty('font-weight');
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
      else if (e.target.matches('.hv-list-wrap')) {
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
          var table = root.querySelector('.hv-list-wrap');
          if (table) table.scrollTo(tableScrollLeft, tableScrollTop);
          if (document.activeElement === document.body) root.focus({ preventScroll: true });
        }
      }
      var button = Array.prototype.find.call(document.querySelectorAll('aside.tf-nav button'), isVendorButton);
      if (vendorButton && vendorButton !== button) unmarkVendorCurrent(vendorButton);
      vendorButton = button;
      if (vendorButton) markVendorCurrent(vendorButton);
    }
    mount(workspace);

    var stopObserve = observeBox('vendors-mount', document.body, function(){
      if (frame !== null) return;
      frame = requestAnimationFrame(function(){
        frame = null;
        var main = document.querySelector(workspaceSelector);
        if (main || root.isConnected) mount(main);
        else closeAll();
      });
    }, { childList: true, subtree: true, attributes: true, attributeFilter: [openAttr, currentAttr] });
    return function(){
      stopObserve();
      root.removeEventListener('scroll', rememberScroll, true);
      if (frame !== null) cancelAnimationFrame(frame);
      if (undock) undock();
      if (shell) shell.removeAttribute(openAttr);
      document.querySelectorAll('.app-shell[' + openAttr + ']').forEach(function(currentShell){
        currentShell.removeAttribute(openAttr);
      });
      unmarkVendorCurrent(vendorButton);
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
    if (investRoot) { var escEv = new KeyboardEvent('keydown', { key: 'Escape' }); escEv.__helmForceClose = true; investRoot.dispatchEvent(escEv); }

    var root = vendorRoot = document.createElement('div');
    root.id = 'helm-vendor-overlay';
    root.tabIndex = -1;
    root.innerHTML = '<div class="hv-head"><h2>千帆名錄</h2><span class="hv-status" data-hv-status></span></div><div data-hv-main></div>';

    function closeOnNav(e){
      var item = e.target.closest && e.target.closest('aside.tf-nav :is(button, a)');
      if (item && !isVendorButton(item)) closeAll();
    }
    function closeOnEscape(e){
      if (e.key !== 'Escape' || e.isComposing || !root.isConnected) return;
      var t = e.target;
      if (t && t.closest && t.closest('[data-hv-q]')) return; /* 搜尋框 Esc 只關搜尋,由輸入框自己接 */
      if (t && t.closest && t.closest('[role="dialog"]') && !root.contains(t)) return;
      var form = document.getElementById('hv-form-wrap');
      if (form) { form.remove(); root.focus({ preventScroll: true }); return; } /* 表單開著只關表單(與海門同一套) */
      closeAll();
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
      document.removeEventListener('keydown', closeOnEscape, true);
      if (window.__helmInvestOpen === openInvestFromVendor) window.__helmInvestOpen = openInvest;
      unmount();
      root.remove();
      closeVendor = null;
      vendorRoot = null;
    };
    var unmount = mountVendor(root, closeAll);
    if (typeof openInvest === 'function') window.__helmInvestOpen = openInvestFromVendor;
    document.addEventListener('click', closeOnNav, true);
    /* 文件層監聽(與海門同一套):重繪後焦點可能掉回 body,只掛 root 會漏接 Escape。千帆關閉即移除。 */
    document.addEventListener('keydown', closeOnEscape, true);
    root.focus({ preventScroll: true });
    root.addEventListener('click', function(e){
      if (!e.target || !e.target.closest) return;
      var toggle = e.target.closest('[data-hv-toggle]');
      if (toggle) {
        var trn = toggle.getAttribute('data-hv-toggle');
        if (expanded[trn]) delete expanded[trn]; else expanded[trn] = 1;
        refreshTable(root);
        return;
      }
      var b = e.target.closest('[data-hv-edit]');
      if (b) {
        var rn = Number(b.getAttribute('data-hv-edit'));
        var row = null;
        rows.forEach(function(x){ if (Number(x.rowNumber) === rn) row = x; });
        if (row) openForm(root, 'edit', row);
        return;
      }
      var del = e.target.closest('[data-hv-del]');
      if (del) {
        var drn = Number(del.getAttribute('data-hv-del'));
        var drow = null;
        rows.forEach(function(x){ if (Number(x.rowNumber) === drn) drow = x; });
        if (drow) deleteVendor(root, drow, del);
      }
    });
    load(root);
    vendorRefreshTimer = window.HelmRefresh.every(window.HelmRefresh.cadenceMs, function(){ void quietLoad(root, 'background'); });
    vendorOffReturn = window.HelmRefresh.onReturn(function(reason){ void quietLoad(root, reason); });
  };
})();
