/* HELM 應收連結 (stage53). Task-card amounts overlay: reads board_tasks, writes amount/amount_kind
   through public.board_update_task_amount (authenticated controlled path). Exposes window.__helmReceivablesOpen(). */
(function () {
  if (window.__helmReceivables) return; window.__helmReceivables = 1;
  var SB = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  function esc(v){ return String(v==null?'':v).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function fmt(n){ if (n==null || n==='' || isNaN(Number(n))) return '—'; return Number(n).toLocaleString('zh-TW', {maximumFractionDigits:2}); }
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
    if (r.status === 401 || r.status === 403) throw new Error('登入授權已過期，請重新登入後再試。');
    if (!r.ok) throw new Error('讀取失敗（HTTP ' + r.status + '）');
    return r.json();
  }
  async function rpc(name, payload){
    var tok = await accessToken();
    var r = await fetch(SB + '/rest/v1/rpc/' + name, {method:'POST', headers:{apikey:ANON, Authorization:'Bearer '+(tok||ANON), 'Content-Type':'application/json'}, body:JSON.stringify(payload||{})});
    if (!r.ok) {
      var t = await r.text();
      if (t.indexOf('read-only') >= 0) throw new Error('這張卡片已結案或取消，金額不能再改。');
      if (t.indexOf('42501') >= 0 || r.status === 401 || r.status === 403) throw new Error('沒有權限修改這張卡片。');
      throw new Error('儲存失敗（HTTP ' + r.status + '）');
    }
    return r.json();
  }

  var KINDS = ['應收','應付','代墊'];
  var STATUS_LABEL = {not_started:'未開始', in_progress:'進行中', done:'完成', cancelled:'已取消', merged:'已併入', in_review:'審核中', backlog:'待辦'};
  var READONLY_STATUS = {done:1, merged:1, cancelled:1};
  var overlay = null, bodyEl = null, msgEl = null;
  var tasks = [], onlyWithAmount = false, filterText = '';

  function setMsg(t, isErr){ if (msgEl){ msgEl.textContent = t || ''; msgEl.style.color = isErr ? '#ff8a3d' : '#5f8a96'; } }

  async function loadTasks(){
    setMsg('讀取中…');
    tasks = await q('board_tasks?select=id,work_code,title,status,amount,amount_kind&archived_at=is.null&order=updated_at.desc&limit=500');
    setMsg('');
    render();
  }

  function totals(){
    var t = {應收:0, 應付:0, 代墊:0};
    tasks.forEach(function(x){ if (x.amount != null && t[x.amount_kind] != null) t[x.amount_kind] += Number(x.amount); });
    return t;
  }

  function statCard(label, value, color){
    return '<div style="flex:1 1 120px;background:#0a1b26;border:1px solid rgba(24,224,255,.25);border-radius:10px;padding:10px 14px;">' +
      '<div style="color:#5f8a96;font-size:12px;">' + esc(label) + '</div>' +
      '<div style="color:' + color + ';font-size:18px;font-weight:600;">' + esc(value) + '</div></div>';
  }

  function rowHtml(x){
    var ro = READONLY_STATUS[x.status];
    var label = (x.work_code ? x.work_code + ' · ' : '') + (x.title || '(無標題)');
    var kindOpts = '<option value="">—</option>' + KINDS.map(function(k){ return '<option value="' + k + '"' + (x.amount_kind === k ? ' selected' : '') + '>' + k + '</option>'; }).join('');
    var amt = x.amount == null ? '' : String(x.amount);
    return '<tr data-id="' + esc(x.id) + '" style="border-top:1px solid rgba(24,224,255,.1);">' +
      '<td style="padding:8px 10px;color:#cfeff5;font-size:13px;max-width:260px;word-break:break-all;">' + esc(label) +
        '<div style="color:#5f8a96;font-size:11px;">' + esc(STATUS_LABEL[x.status] || x.status || '') + (ro ? '（唯讀）' : '') + '</div></td>' +
      '<td style="padding:8px 6px;"><input data-f="amount" type="number" step="any" value="' + esc(amt) + '"' + (ro ? ' disabled' : '') + ' placeholder="金額" style="width:110px;background:#04121b;border:1px solid rgba(24,224,255,.3);border-radius:6px;color:#cfeff5;padding:6px 8px;font-size:13px;"></td>' +
      '<td style="padding:8px 6px;"><select data-f="kind"' + (ro ? ' disabled' : '') + ' style="background:#04121b;border:1px solid rgba(24,224,255,.3);border-radius:6px;color:#cfeff5;padding:6px 8px;font-size:13px;">' + kindOpts + '</select></td>' +
      '<td style="padding:8px 6px;">' + (ro ? '' : '<button type="button" data-f="save" style="background:#ff8a3d;border:none;color:#08131a;border-radius:6px;font-size:12px;font-weight:600;padding:6px 12px;cursor:pointer;">儲存</button>') + '</td>' +
    '</tr>';
  }

  function visibleTasks(){
    var ft = filterText.trim().toLowerCase();
    return tasks.filter(function(x){
      if (onlyWithAmount && x.amount == null) return false;
      if (ft) {
        var hay = ((x.work_code||'') + ' ' + (x.title||'')).toLowerCase();
        if (hay.indexOf(ft) < 0) return false;
      }
      return true;
    });
  }

  function render(){
    if (!bodyEl) return;
    var t = totals();
    var rows = visibleTasks();
    bodyEl.innerHTML =
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;">' +
        statCard('應收合計', fmt(t.應收), '#18e0ff') +
        statCard('應付合計', fmt(t.應付), '#ff8a3d') +
        statCard('代墊合計', fmt(t.代墊), '#ffd166') +
      '</div>' +
      '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:10px;">' +
        '<input data-f="filter" type="text" placeholder="搜尋代號或標題" value="' + esc(filterText) + '" style="flex:1 1 180px;background:#04121b;border:1px solid rgba(24,224,255,.3);border-radius:8px;color:#cfeff5;padding:7px 10px;font-size:13px;">' +
        '<label style="color:#9fd8e3;font-size:12px;display:flex;align-items:center;gap:5px;cursor:pointer;"><input data-f="only" type="checkbox"' + (onlyWithAmount ? ' checked' : '') + '> 只看有金額</label>' +
        '<button type="button" data-f="reload" style="background:none;border:1px solid rgba(24,224,255,.35);color:#9fd8e3;border-radius:8px;font-size:12px;padding:6px 12px;cursor:pointer;">重新整理</button>' +
      '</div>' +
      '<div style="max-height:46vh;overflow:auto;border:1px solid rgba(24,224,255,.15);border-radius:10px;">' +
      '<table style="width:100%;border-collapse:collapse;"><thead><tr style="color:#5f8a96;font-size:12px;text-align:left;">' +
        '<th style="padding:8px 10px;">任務卡</th><th style="padding:8px 6px;">金額</th><th style="padding:8px 6px;">類型</th><th style="padding:8px 6px;"></th>' +
      '</tr></thead><tbody>' +
        (rows.length ? rows.map(rowHtml).join('') : '<tr><td colspan="4" style="padding:16px;color:#5f8a96;font-size:13px;">沒有符合的任務卡</td></tr>') +
      '</tbody></table></div>' +
      '<div style="color:#5f8a96;font-size:12px;margin-top:10px;">金額存在任務卡上；已結案或取消的卡片為唯讀。類型可選 應收 / 應付 / 代墊；清空金額會同時清除類型。</div>';

    bodyEl.querySelector('[data-f=filter]').addEventListener('input', function(e){ filterText = e.target.value; render(); var f = bodyEl.querySelector('[data-f=filter]'); f.focus(); f.setSelectionRange(f.value.length, f.value.length); });
    bodyEl.querySelector('[data-f=only]').addEventListener('change', function(e){ onlyWithAmount = e.target.checked; render(); });
    bodyEl.querySelector('[data-f=reload]').addEventListener('click', function(){ loadTasks().catch(function(err){ setMsg(err.message, true); }); });

    bodyEl.querySelectorAll('button[data-f=save]').forEach(function(btn){
      btn.addEventListener('click', async function(){
        var tr = btn.closest('tr');
        var id = tr.getAttribute('data-id');
        var amtRaw = tr.querySelector('input[data-f=amount]').value.trim();
        var kind = tr.querySelector('select[data-f=kind]').value;
        var amt = amtRaw === '' ? null : Number(amtRaw);
        if (amtRaw !== '' && (isNaN(amt))) { setMsg('金額要是數字。', true); return; }
        if ((amt == null) !== (kind === '')) { setMsg('金額和類型要一起填，或一起清空。', true); return; }
        btn.disabled = true; setMsg('儲存中…');
        try {
          var saved = await rpc('board_update_task_amount', {p_task_id: id, p_amount: amt, p_amount_kind: kind === '' ? null : kind});
          var row = Array.isArray(saved) ? saved[0] : saved;
          var it = tasks.find(function(x){ return x.id === id; });
          if (it && row) { it.amount = row.amount; it.amount_kind = row.amount_kind; }
          setMsg('已儲存。'); render();
        } catch (err) {
          setMsg(err.message, true); btn.disabled = false;
        }
      });
    });
  }

  window.__helmReceivablesOpen = function () {
    if (overlay) { overlay.style.display = 'flex'; loadTasks().catch(function(err){ setMsg(err.message, true); }); return; }
    overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(2,8,12,.72);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;';
    var panel = document.createElement('div');
    panel.style.cssText = 'background:#07141c;border:1px solid rgba(24,224,255,.4);border-radius:14px;max-width:760px;width:100%;max-height:84vh;overflow:auto;padding:20px 22px;box-shadow:0 0 40px rgba(24,224,255,.15);font-family:inherit;';
    var head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;';
    head.innerHTML = '<span style="color:#18e0ff;font-size:16px;font-weight:600;letter-spacing:.08em;">＄　應收連結</span>' +
      '<button type="button" aria-label="關閉" style="background:none;border:none;color:#9fd8e3;font-size:18px;cursor:pointer;">✕</button>';
    head.querySelector('button').addEventListener('click', function () { overlay.style.display = 'none'; });
    msgEl = document.createElement('div');
    msgEl.style.cssText = 'font-size:12px;min-height:16px;margin-bottom:8px;color:#5f8a96;';
    bodyEl = document.createElement('div');
    panel.appendChild(head); panel.appendChild(msgEl); panel.appendChild(bodyEl);
    overlay.appendChild(panel);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) overlay.style.display = 'none'; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && overlay) overlay.style.display = 'none'; });
    document.body.appendChild(overlay);
    loadTasks().catch(function(err){ setMsg(err.message, true); });
  };
})();
