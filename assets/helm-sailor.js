/* HELM 小水手(2026-12-21):安安/卡卡成長體重身高、體溫、退燒藥,家人一起記。
   登入人員簡單:Google 登入 + 登艦核准 + 功能開關 sailor(預設關,艦長開啟家人)。
   後端 helm_sailor_v1 查 helm_feature_allowed_v1('sailor'),同一套沒有例外。 */
(function () {
  if (window.__helmSailor) return; window.__helmSailor = 1;
  var KIDS = [
    { id: 'anan', name: '安安', sub: '國二 · 8 年級', color: '#5e5ce6' },
    { id: 'kaka', name: '卡卡', sub: '國小 · 三年級', color: '#ff6482' }
  ];
  var records = [], root = null, styleEl = null;

  function esc(v){ return String(v==null?'':v).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function bridge(){ return window.__helmAccessBridge || null; }
  function enabled(){ var b = bridge(); return !b || b.featureEnabled('sailor') !== false; }
  function rpc(action, record){
    var b = bridge();
    if (!b) return Promise.reject(new Error('尚未登入，請重新整理頁面。'));
    return b.rpc('helm_sailor_v1', { p_action: action, p_record: record || {} });
  }
  function fmtTime(iso){
    var d = new Date(iso);
    return d.toLocaleString('zh-TW', { month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit', hour12:false });
  }
  function latest(child, key){
    for (var i = 0; i < records.length; i++) {
      if (records[i].child === child && records[i][key] != null) return records[i];
    }
    return null;
  }
  function chart(child, key, unit, color, feverLine){
    var pts = records.filter(function(r){ return r.child === child && r[key] != null; })
      .slice(0, 40).reverse();
    if (!pts.length) return '<div class="hs-empty hs-chart-empty">尚無資料，記一筆後曲線會出現在這裡</div>';
    var W = 340, H = 168, padL = 36, padR = 14, top = 18, bottom = 42;
    var vals = pts.map(function(r){ return Number(r[key]); });
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    if (feverLine) { min = Math.min(min, 36); max = Math.max(max, 39); }
    if (max - min < 1) { max += 0.5; min -= 0.5; }
    var span = max - min; max += span * 0.15; min -= span * 0.15;
    function X(i){ return pts.length === 1 ? (padL+W-padR)/2 : padL + (W - padL - padR) * i / (pts.length - 1); }
    function Y(v){ return top + (H - top - bottom) * (1 - (v - min) / (max - min)); }
    function dlabel(iso){ var d=new Date(iso); return (d.getFullYear()%100)+'/'+(d.getMonth()+1)+'/'+d.getDate(); }
    var grid = '';
    for (var g = 0; g <= 4; g++) {
      var gv = min + (max - min) * g / 4, gy = Y(gv);
      grid += '<line x1="'+padL+'" x2="'+(W-padR)+'" y1="'+gy.toFixed(1)+'" y2="'+gy.toFixed(1)+'" stroke="currentColor" opacity=".14"/>'
        + '<text x="'+(padL-4)+'" y="'+(gy+3).toFixed(1)+'" text-anchor="end" font-size="9" fill="currentColor" opacity=".55">'+gv.toFixed(1)+'</text>';
    }
    var line = pts.map(function(r,i){ return X(i).toFixed(1)+','+Y(Number(r[key])).toFixed(1); }).join(' ');
    /* 標籤降密度(原則12):只標首/最新/最高/最低,其餘點按看title;日期稀疏 */
    var iMax = vals.indexOf(Math.max.apply(null, vals)), iMin = vals.indexOf(Math.min.apply(null, vals));
    var dateStep = Math.max(1, Math.ceil(pts.length / 6));
    var dots = pts.map(function(r,i){
      var med = feverLine && r.antipyretic;
      var showVal = i === 0 || i === pts.length - 1 || i === iMax || i === iMin || med;
      var showDate = i === 0 || i === pts.length - 1 || i % dateStep === 0;
      var vy = Y(Number(r[key])) - 8;
      return '<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(Number(r[key])).toFixed(1)+'" r="'+(med?5:3.5)+'" fill="'+(med?'#ff9f0a':color)+'"><title>'+esc(fmtTime(r.recorded_at))+' '+esc(r[key])+unit+(med?' · 已吃退燒藥':'')+'</title></circle>'
        + (showVal ? '<text x="'+X(i).toFixed(1)+'" y="'+vy.toFixed(1)+'" text-anchor="middle" font-size="10" font-weight="700" fill="'+color+'">'+esc(r[key])+'</text>' : '')
        + (med ? '<text x="'+X(i).toFixed(1)+'" y="'+(Y(Number(r[key]))-20).toFixed(1)+'" text-anchor="middle" font-size="10" fill="#ff9f0a" font-weight="700">藥</text>' : '')
        + (showDate ? '<text x="'+X(i).toFixed(1)+'" y="'+(H-22)+'" text-anchor="end" font-size="8.5" fill="currentColor" opacity=".6" transform="rotate(-38 '+X(i).toFixed(1)+' '+(H-22)+')">'+dlabel(r.recorded_at)+'</text>' : '');
    }).join('');
    var fever = feverLine ? '<line x1="'+padL+'" x2="'+(W-padR)+'" y1="'+Y(38).toFixed(1)+'" y2="'+Y(38).toFixed(1)+'" stroke="#ff453a" stroke-dasharray="4 4" opacity=".7"/><text x="'+(W-padR)+'" y="'+(Y(38)-4).toFixed(1)+'" text-anchor="end" font-size="10" fill="#ff453a">38°</text>' : '';
    return '<svg class="hs-chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(unit)+'曲線圖">'
      + grid + fever
      + (pts.length > 1 ? '<polyline points="'+line+'" fill="none" stroke="'+color+'" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>' : '')
      + dots + '</svg>';
  }
  function metricRow(kid, key, label, unit, color, feverLine){
    var pts = records.filter(function(r){ return r.child === kid.id && r[key] != null; });
    var cur = pts[0], prev = pts[1];
    var delta = '';
    if (cur && prev) {
      var d = Number(cur[key]) - Number(prev[key]);
      delta = (d > 0 ? '+' : '') + d.toFixed(1) + unit;
    }
    var fever = feverLine && cur && Number(cur[key]) >= 38;
    return '<div class="hs-metric">'
      + '<div class="hs-metric-head"><span>'+label+'</span>'
      + '<b class="'+(fever?'hs-fever-b':'')+'">'+(cur?esc(cur[key])+(unit==='kg'||unit==='cm'?' ':'')+unit:'—')+'</b>'
      + (delta?'<em>'+esc(delta)+'</em>':'')
      + '<small>'+(cur?esc(fmtTime(cur.recorded_at))+(feverLine&&cur.antipyretic?' · 已吃退燒藥':''):'尚無紀錄')+'</small></div>'
      + chart(kid.id, key, unit, color, feverLine)
      + '</div>';
  }
  function kidCard(kid){
    return '<section class="hs-card" data-hs-kid="'+kid.id+'">'
      + '<div class="hs-kid-head"><span class="hs-avatar" style="background:'+kid.color+'">'+esc(kid.name.charAt(0))+'</span>'
      + '<div><h3>'+esc(kid.name)+'</h3><div class="hs-sub">'+esc(kid.sub)+'</div></div></div>'
      + '<div class="hs-actions">'
      + '<button type="button" data-hs-add="'+kid.id+'" data-hs-kind="growth">＋ 記體重身高</button>'
      + '<button type="button" data-hs-add="'+kid.id+'" data-hs-kind="temp">記體溫</button>'
      + '<button type="button" data-hs-add="'+kid.id+'" data-hs-kind="med">記退燒藥</button>'
      + '</div>'
      + metricRow(kid,'height_cm','身高','cm','#0a84ff',false)
      + metricRow(kid,'weight_kg','體重','kg',kid.color,false)
      + metricRow(kid,'muscle_kg','骨骼肌重','kg','#30d158',false)
      + metricRow(kid,'body_fat_pct','體脂肪率','%','#bf5af2',false)
      + metricRow(kid,'temp_c','體溫','°C','#ff9f0a',true)
      + '</section>';
  }
  function recordRow(r){
    var kid = KIDS.filter(function(k){ return k.id === r.child; })[0];
    var bits = [];
    if (r.weight_kg != null) bits.push('體重 '+esc(r.weight_kg)+' kg');
    if (r.height_cm != null) bits.push('身高 '+esc(r.height_cm)+' cm');
    if (r.muscle_kg != null) bits.push('骨骼肌 '+esc(r.muscle_kg)+' kg');
    if (r.body_fat_pct != null) bits.push('體脂 '+esc(r.body_fat_pct)+'%');
    if (r.temp_c != null) bits.push('體溫 '+esc(r.temp_c)+'°C');
    if (r.antipyretic) bits.push('退燒藥'+(r.med_name?' '+esc(r.med_name):'')+(r.med_dose?' '+esc(r.med_dose):''));
    if (r.note) bits.push(esc(r.note));
    return '<div class="hs-row"><span class="hs-dot" style="background:'+(kid?kid.color:'#888')+'"></span>'
      + '<div class="hs-row-main"><b>'+esc(kid?kid.name:r.child)+'</b> '+bits.join(' · ')
      + '<div class="hs-sub">'+esc(fmtTime(r.recorded_at))+' · '+esc(r.recorder||'家人')+' 記的</div></div>'
      + (r.can_edit ? '<button type="button" data-hs-edit="'+esc(r.id)+'">編輯</button><button type="button" class="hs-del" data-hs-del="'+esc(r.id)+'">刪除</button>' : '')
      + '</div>';
  }
  function render(){
    if (!root) return;
    root.querySelector('[data-hs-main]').innerHTML =
      '<div class="hs-cards">' + KIDS.map(kidCard).join('') + '</div>'
      + '<h3 class="hs-list-title">最近紀錄</h3>'
      + (records.length ? records.slice(0, 50).map(recordRow).join('') : '<div class="hs-empty">還沒有紀錄。點上方「記體重身高」或「記體溫」，記下安安、卡卡的第一筆。</div>');
  }
  function setStatus(msg, err){
    if (!root) return;
    var el = root.querySelector('[data-hs-status]');
    el.textContent = msg || '';
    el.style.color = err ? '#ff453a' : '';
  }
  async function load(){
    setStatus('讀取中…');
    try {
      var j = await rpc('read');
      records = (j && j.records) || [];
      render();
      setStatus('已更新 · ' + new Date().toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit'}) + ' · 共 ' + records.length + ' 筆');
    } catch (e) {
      render();
      setStatus('讀不到小水手紀錄。功能可能還沒開啟，請找艦長在「艦長大小事」開啟小水手。', true);
    }
  }
  function localInputValue(iso){
    var d = iso ? new Date(iso) : new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0,16);
  }
  function openForm(child, kind, rec){
    closeForm();
    var wrap = document.createElement('div');
    wrap.id = 'hs-form-wrap';
    var kid = KIDS.filter(function(k){ return k.id === (rec ? rec.child : child); })[0];
    wrap.innerHTML = '<div class="hs-form" role="dialog" aria-label="記一筆">'
      + '<h3>'+(rec?'編輯紀錄':'記一筆')+' · '+esc(kid.name)+'</h3>'
      + '<label>時間<input type="datetime-local" data-hsf="recorded_at" value="'+localInputValue(rec&&rec.recorded_at)+'"></label>'
      + '<div class="hs-form-grid">'
      + '<label>體重 kg<input type="number" step="0.1" min="0" inputmode="decimal" data-hsf="weight_kg" value="'+esc(rec&&rec.weight_kg!=null?rec.weight_kg:'')+'" placeholder="例如 42.5"></label>'
      + '<label>身高 cm<input type="number" step="0.1" min="0" inputmode="decimal" data-hsf="height_cm" value="'+esc(rec&&rec.height_cm!=null?rec.height_cm:'')+'" placeholder="選填"></label>'
      + '<label>骨骼肌重 kg<input type="number" step="0.1" min="0" inputmode="decimal" data-hsf="muscle_kg" value="'+esc(rec&&rec.muscle_kg!=null?rec.muscle_kg:'')+'" placeholder="選填"></label>'
      + '<label>體脂肪率 %<input type="number" step="0.1" min="0" max="100" inputmode="decimal" data-hsf="body_fat_pct" value="'+esc(rec&&rec.body_fat_pct!=null?rec.body_fat_pct:'')+'" placeholder="選填"></label>'
      + '<label class="hs-wide">體溫 °C<input type="number" step="0.1" min="30" max="45" inputmode="decimal" data-hsf="temp_c" value="'+esc(rec&&rec.temp_c!=null?rec.temp_c:'')+'" placeholder="例如 38.2"></label>'
      + '</div>'
      + '<label class="hs-check"><input type="checkbox" data-hsf="antipyretic" '+((rec&&rec.antipyretic)||kind==='med'?'checked':'')+'> 已吃退燒藥</label>'
      + '<div class="hs-form-grid" data-hsf-med>'
      + '<label>藥名（選填）<input type="text" data-hsf="med_name" value="'+esc(rec&&rec.med_name||'')+'" placeholder="例如 安佳熱"></label>'
      + '<label>劑量（選填）<input type="text" data-hsf="med_dose" value="'+esc(rec&&rec.med_dose||'')+'" placeholder="例如 10ml"></label>'
      + '</div>'
      + '<label>備註（選填）<input type="text" data-hsf="note" value="'+esc(rec&&rec.note||'')+'" placeholder="例如 咳嗽、食慾不好"></label>'
      + '<div class="hs-fstatus" data-hsf-status></div>'
      + '<div class="hs-fbar"><button type="button" data-hsf-cancel>取消</button><button type="button" class="hs-save" data-hsf-save>儲存</button></div>'
      + '</div>';
    var sailorRoot = document.getElementById('helm-sailor-overlay');
    if (sailorRoot && sailorRoot.isConnected) { sailorRoot.appendChild(wrap); sailorRoot.scrollTop = 0; } else document.body.appendChild(wrap);
    var medBox = wrap.querySelector('[data-hsf-med]');
    var check = wrap.querySelector('[data-hsf="antipyretic"]');
    function syncMed(){ medBox.style.opacity = check.checked ? '1' : '.55'; }
    check.addEventListener('change', syncMed); syncMed();
    wrap.querySelector('[data-hsf-cancel]').addEventListener('click', closeForm);
    wrap.addEventListener('click', function(e){ if (e.target === wrap) closeForm(); });
    var focusKey = kind === 'temp' ? 'temp_c' : kind === 'growth' ? 'weight_kg' : null;
    if (focusKey) wrap.querySelector('[data-hsf="'+focusKey+'"]').focus();
    wrap.querySelector('[data-hsf-save]').addEventListener('click', async function(){
      var st = wrap.querySelector('[data-hsf-status]');
      function val(k){ return wrap.querySelector('[data-hsf="'+k+'"]').value.trim(); }
      var payload = {
        child: kid.id,
        recorded_at: new Date(val('recorded_at')).toISOString(),
        weight_kg: val('weight_kg'), height_cm: val('height_cm'), muscle_kg: val('muscle_kg'), body_fat_pct: val('body_fat_pct'), temp_c: val('temp_c'),
        antipyretic: check.checked,
        med_name: check.checked ? val('med_name') : '', med_dose: check.checked ? val('med_dose') : '', note: val('note')
      };
      if (!payload.weight_kg && !payload.height_cm && !payload.muscle_kg && !payload.body_fat_pct && !payload.temp_c && !payload.antipyretic) {
        st.textContent = '至少填一項：體重、身高、骨骼肌、體脂、體溫，或勾退燒藥。'; return;
      }
      this.disabled = true; st.textContent = '儲存中…';
      try {
        if (rec) { payload.id = rec.id; await rpc('update', payload); }
        else await rpc('create', payload);
        closeForm();
        await load();
        setStatus('已儲存 ✓');
      } catch (e) {
        this.disabled = false;
        st.textContent = '儲存失敗，請再試一次，不要重複按。';
      }
    });
  }
  function closeForm(){ var w = document.getElementById('hs-form-wrap'); if (w) w.remove(); }
  function ensureStyle(){
    if (styleEl && styleEl.isConnected) return;
    styleEl = document.createElement('style');
    styleEl.id = 'helm-sailor-css';
    styleEl.textContent =
      '#helm-sailor-overlay{background:var(--helm-bg);color:var(--helm-text);overflow-y:auto;overflow-x:hidden;font-family:inherit;box-sizing:border-box}'
      + '.app-shell[data-helm-sailor-open] > main.workspace{display:none}'
      + '.app-shell > #helm-sailor-overlay{position:relative;flex:1;min-width:0;min-height:0;max-width:100%}'
      + '#helm-sailor-overlay *{box-sizing:border-box;max-width:100%}'
      + '.hs-head{display:flex;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid var(--helm-border);position:sticky;top:0;background:var(--helm-bg);z-index:2}'
      + '.hs-head h2{margin:0;font-size:22px;flex:1;white-space:nowrap}'
      + '.hs-head button,.hs-actions button,.hs-row button{min-height:44px;border:1px solid var(--helm-border);background:var(--helm-surface);color:inherit;border-radius:12px;padding:8px 14px;cursor:pointer;font:inherit}'
      + '[data-hs-status]{font-size:12px;opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '@media(max-width:520px){[data-hs-status]{display:none}}'
      + '[data-hs-main]{padding:16px 18px 40px;max-width:1100px;margin:0 auto}'
      + '.hs-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(340px,100%),1fr));gap:16px}'
      + '.hs-card{background:var(--helm-surface);border:1px solid var(--helm-border);border-radius:18px;padding:16px;min-width:0;overflow:hidden}'
      + '.hs-kid-head{display:flex;align-items:center;gap:12px}.hs-kid-head h3{margin:0;font-size:20px}'
      + '.hs-avatar{width:48px;height:48px;border-radius:50%;display:grid;place-items:center;color:#fff;font-size:20px;font-weight:700;flex:0 0 48px}'
      + '.hs-sub{font-size:12px;opacity:.6}'
      + '.hs-big{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:14px 0}'
      + '.hs-big>div{background:var(--helm-surface-muted);border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:2px;min-width:0}'
      + '.hs-big span{font-size:12px;opacity:.65}.hs-big b{font-size:19px;white-space:nowrap}.hs-big small{font-size:11px;opacity:.55}'
      + '.hs-big .hs-fever b{color:var(--helm-fever)}'
      + '.hs-actions{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 4px}.hs-actions button{flex:1 1 auto}'
      + '.hs-metric{border-top:1px solid var(--helm-border);padding:10px 0 2px}'
      + '.hs-metric-head{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}'
      + '.hs-metric-head span{font-size:14px;font-weight:700;opacity:.75}'
      + '.hs-metric-head b{font-size:24px}'
      + '.hs-metric-head em{font-style:normal;font-size:13px;font-weight:700;color:var(--helm-info);background:var(--helm-surface-muted);border-radius:999px;padding:2px 8px}'
      + '.hs-metric-head small{font-size:11px;opacity:.55;margin-left:auto}'
      + '.hs-fever-b{color:var(--helm-fever)}'
      + '.hs-card h4{margin:16px 0 4px;font-size:14px}'
      + '.hs-chart{width:100%;height:auto;display:block}'
      + '.hs-empty{padding:18px;text-align:center;opacity:.65;font-size:14px;line-height:1.6}'
      + '.hs-chart-empty{padding:10px;font-size:13px;border:1px dashed var(--helm-border);border-radius:12px;margin:4px 0 8px}'
      + '.hs-list-title{margin:22px 0 8px}'
      + '.hs-row{display:flex;align-items:center;gap:10px;background:var(--helm-surface);border:1px solid var(--helm-border);border-radius:14px;padding:10px 14px;margin-bottom:8px;min-width:0}'
      + '.hs-dot{width:12px;height:12px;border-radius:50%;flex:0 0 12px}'
      + '.hs-row-main{flex:1;min-width:0;overflow-wrap:anywhere}'
      + '.hs-row .hs-del{color:var(--helm-fever)}'
      + '#hs-form-wrap{position:fixed;inset:0;z-index:90001;'+'#helm-sailor-overlay > #hs-form-wrap{position:absolute;z-index:20}'+'#hs-form-wrap{background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center;padding:0}'
      + '.hs-form{background:var(--helm-surface);color:var(--helm-text);width:min(520px,100%);max-height:92vh;overflow-y:auto;border-radius:20px 20px 0 0;padding:20px;font-family:inherit;box-sizing:border-box}'
      + '@media(min-width:640px){#hs-form-wrap{align-items:center;padding:16px}.hs-form{border-radius:20px}}'
      + '.hs-form h3{margin:0 0 14px;font-size:19px}'
      + '.hs-form label{display:flex;flex-direction:column;gap:6px;font-size:14px;margin-bottom:12px;min-width:0}'
      + '.hs-form input{min-height:48px;border:1px solid var(--helm-border);border-radius:12px;padding:10px 12px;font:inherit;font-size:16px;background:var(--helm-surface-muted);color:inherit;width:100%;max-width:100%;min-width:0;box-sizing:border-box;text-align:left}'
      + '.hs-form input[type=datetime-local]{-webkit-appearance:none;appearance:none}'
      + '.hs-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}'
      + '.hs-form-grid .hs-wide{grid-column:1/-1}'
      + '.hs-check{flex-direction:row!important;align-items:center;font-size:16px!important;min-height:44px}'
      + '.hs-check input{width:26px;height:26px;min-height:26px;flex:0 0 26px;accent-color:var(--helm-info);background:var(--helm-surface);color-scheme:light dark}'
      + '.hs-fstatus{min-height:20px;color:var(--helm-fever);font-size:14px}'
      + '.hs-fbar{display:flex;gap:12px}.hs-fbar button{flex:1;min-height:48px;border-radius:14px;border:1px solid var(--helm-border);background:var(--helm-surface-muted);color:inherit;font:inherit;cursor:pointer}'
      + '.hs-fbar .hs-save{background:var(--helm-info);color:var(--helm-on-accent);border-color:var(--helm-info);font-weight:700}';
    document.head.appendChild(styleEl);
  }
  function close(){
    closeForm();
    if (mountObserver) { mountObserver(); mountObserver = null; }
    document.querySelectorAll('.app-shell[data-helm-sailor-open]').forEach(function(s){ s.removeAttribute('data-helm-sailor-open'); });
    if (root) { root.remove(); root = null; }
    document.removeEventListener('click', closeOnNav, true);
  }
  function closeOnNav(e){
    var item = e.target.closest && e.target.closest('aside.tf-nav :is(button, a)');
    if (item && item.id !== 'helm-sailor-nav') close();
  }
  /* 內建頁面掛載:一律進 .app-shell 內容區、左欄與頂欄保留。
     主內容區還沒掛載或 shell 重掛時先掛 shell 並等它出現再搬正,
     絕不退回 body 全屏覆蓋(2026-12-24 小水手沒導航欄根因,同空橋 2026-12-22)。 */
  /* 融合第3批:監看登記 HelmCore 註冊表(同key先卸載、rAF合併),core缺席退回原生。 */
  function observeBox(key, targets, cb, opts) {
    if (window.HelmCore) return window.HelmCore.observe(key, targets, cb, opts);
    var mo = new MutationObserver(cb);
    (Array.isArray(targets) ? targets : [targets]).forEach(function (t) { if (t) mo.observe(t, opts || { childList: true, subtree: true }); });
    return function () { mo.disconnect(); };
  }
  var mountObserver = null, mountFrame = null;
  function mountOverlay(){
    if (!root) return false;
    var main = document.querySelector('.app-shell > main.workspace');
    var shell = main ? main.parentElement : document.querySelector('.app-shell');
    if (!shell) return false;
    if (main) { if (root.parentElement !== shell || root.previousElementSibling !== main) main.after(root); }
    else if (root.parentElement !== shell) shell.appendChild(root);
    shell.setAttribute('data-helm-sailor-open','');
    return true;
  }
  function watchMount(){
    if (mountObserver) return;
    mountObserver = observeBox('sailor-mount', document.documentElement, function(){
      if (!root || mountFrame !== null) return;
      mountFrame = requestAnimationFrame(function(){
        mountFrame = null;
        if (!root) return;
        var main = document.querySelector('.app-shell > main.workspace');
        if (!root.isConnected || root.parentElement === document.body ||
            (main && root.previousElementSibling !== main)) mountOverlay();
      });
    }, { childList: true, subtree: true });
  }
  function open(){
    if (!enabled()) return;
    ensureStyle();
    var backdrop = document.querySelector('button.helm-backdrop');
    if (backdrop && backdrop.getBoundingClientRect().width > 0) backdrop.click();
    if (root && root.isConnected) return;
    root = document.createElement('div');
    root.id = 'helm-sailor-overlay';
    root.innerHTML = '<div class="hs-head"><h2>小水手</h2><span data-hs-status></span>'
      + '<button type="button" data-hs-refresh>↻ 重新整理</button></div>'
      + '<div data-hs-main></div>';
    if (!mountOverlay()) { root.remove(); root = null; return; }
    watchMount();
    /* 桌機左欄被自動收合時,開小水手先展開,導航欄看得到(手機抽屜不動) */
    var toggle = document.querySelector('button.tf-nav-toggle');
    if (window.innerWidth > 980 && toggle && toggle.getAttribute('aria-expanded') === 'false') toggle.click();
    document.addEventListener('click', closeOnNav, true);
    root.addEventListener('click', async function(e){
      var add = e.target.closest && e.target.closest('[data-hs-add]');
      if (add) { openForm(add.getAttribute('data-hs-add'), add.getAttribute('data-hs-kind'), null); return; }
      if (e.target.closest && e.target.closest('[data-hs-close]')) { close(); return; }
      if (e.target.closest && e.target.closest('[data-hs-refresh]')) { load(); return; }
      var edit = e.target.closest && e.target.closest('[data-hs-edit]');
      if (edit) {
        var rec = records.filter(function(r){ return r.id === edit.getAttribute('data-hs-edit'); })[0];
        if (rec) openForm(rec.child, null, rec);
        return;
      }
      var del = e.target.closest && e.target.closest('[data-hs-del]');
      if (del) {
        if (!window.confirm('刪除這筆紀錄？')) return;
        del.disabled = true;
        try { await rpc('delete', { id: del.getAttribute('data-hs-del') }); await load(); setStatus('已刪除 ✓'); }
        catch (err) { del.disabled = false; setStatus('刪除失敗，請再試一次。', true); }
      }
    });
    render();
    load();
  }
  function ensureNav(){
    var aside = document.querySelector('aside.tf-nav');
    if (!aside) return;
    var btn = document.getElementById('helm-sailor-nav');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'helm-sailor-nav';
      btn.className = 'helm-fn';
      btn.type = 'button';
      btn.setAttribute('data-helm-feature', 'sailor');
      btn.textContent = '小水手'; btn.dataset.helmNavKey = 'sailor';
      btn.addEventListener('click', function(e){
        if (!enabled()) return;
        e.preventDefault(); e.stopPropagation();
        open();
      });
      var foot = aside.querySelector('.helm-nav-footer');
      aside.insertBefore(btn, foot || null);
    }
    btn.style.display = enabled() ? '' : 'none';
    if (!enabled() && root) close();
  }
  var navFrame = null;
  observeBox('sailor-nav', document.documentElement, function(){
    if (navFrame !== null) return;
    navFrame = requestAnimationFrame(function(){ navFrame = null; ensureNav(); });
  }, { childList: true, subtree: true });
  window.addEventListener('helm-explicit-feature-gate', ensureNav);
  window.__helmSailorOpen = open;
  window.__helmSailor = { ensureNav: ensureNav, close: close, open: open };
})();
