/* HELM 應收連結 (stage53b). Task-card amounts overlay for the TQ board (taskflow.issue).
   Reads via rpc helm_issue_amounts_v1, writes via rpc helm_issue_set_amount_v1 (sidecar table public.issue_amounts).
   Exposes window.__helmReceivablesOpen(). */
(function () {
  if (window.__helmReceivables) return; window.__helmReceivables = 1;
  var SB = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  function esc(v){ return String(v==null?'':v).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function fmt(n){ if (n==null || n==='' || isNaN(Number(n))) return '—'; return Number(n).toLocaleString('zh-TW', {maximumFractionDigits:2}); }
  async function accessToken() {
    /* The main app owns, refreshes and stores the login. This file keeps no private session and never refreshes. */
    try { if (typeof window.__helmAccessToken === 'function') { var t = await window.__helmAccessToken(); if (t) return t; } } catch (e) {}
    return '';
  }
  async function rpc(name, payload){
    var tok = await accessToken();
    var r = await fetch(SB + '/rest/v1/rpc/' + name, {method:'POST', headers:{apikey:ANON, Authorization:'Bearer '+(tok||ANON), 'Content-Type':'application/json'}, body:JSON.stringify(payload||{})});
    if (!r.ok) {
      var t = await r.text();
      if (t.indexOf('access denied') >= 0 || r.status === 401 || r.status === 403) throw new Error('登入授權已過期或權限不足，請重新登入後再試。');
      if (t.indexOf('22023') >= 0) throw new Error('金額和類型要一起填，或一起清空；類型限 應收/應付/代墊。');
      throw new Error('操作失敗（HTTP ' + r.status + '）');
    }
    return r.json();
  }

  var KINDS = ['應收','應付','代墊'];
  var STATUS_LABEL = {backlog:'Backlog', todo:'To do', in_progress:'In progress', in_review:'In review', blocked:'Blocked', done:'完成', cancelled:'已取消'};
  var overlay = null, bodyEl = null, msgEl = null;
  var tasks = [], onlyWithAmount = true, filterText = '';

  function setMsg(t, isErr){ if (msgEl){ msgEl.textContent = t || ''; msgEl.style.color = isErr ? '#ff8a3d' : '#5f8a96'; } }

  async function loadTasks(){
    setMsg('讀取中…');
    tasks = await rpc('helm_issue_amounts_v1', {});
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
    var label = 'TQ-' + (x.number == null ? '?' : x.number) + ' · ' + (x.title || '(無標題)');
    var kindOpts = '<option value="">—</option>' + KINDS.map(function(k){ return '<option value="' + k + '"' + (x.amount_kind === k ? ' selected' : '') + '>' + k + '</option>'; }).join('');
    var amt = x.amount == null ? '' : String(x.amount);
    var sub = [STATUS_LABEL[x.status] || x.status || '', x.project_title || ''].filter(Boolean).join(' · ');
    return '<tr data-id="' + esc(x.id) + '" style="border-top:1px solid rgba(24,224,255,.1);">' +
      '<td style="padding:8px 10px;color:#cfeff5;font-size:13px;max-width:280px;word-break:break-all;">' + esc(label) +
        '<div style="color:#5f8a96;font-size:11px;">' + esc(sub) + '</div></td>' +
      '<td style="padding:8px 6px;"><input data-f="amount" type="number" step="any" value="' + esc(amt) + '" placeholder="金額" style="width:110px;background:#04121b;border:1px solid rgba(24,224,255,.3);border-radius:6px;color:#cfeff5;padding:6px 8px;font-size:13px;"></td>' +
      '<td style="padding:8px 6px;"><select data-f="kind" style="background:#04121b;border:1px solid rgba(24,224,255,.3);border-radius:6px;color:#cfeff5;padding:6px 8px;font-size:13px;">' + kindOpts + '</select></td>' +
      '<td style="padding:8px 6px;"><button type="button" data-f="save" style="background:#ff8a3d;border:none;color:#08131a;border-radius:6px;font-size:12px;font-weight:600;padding:6px 12px;cursor:pointer;">儲存</button></td>' +
    '</tr>';
  }

  function visibleTasks(){
    var ft = filterText.trim().toLowerCase();
    return tasks.filter(function(x){
      if (onlyWithAmount && x.amount == null) return false;
      if (ft) {
        var hay = ('tq-' + (x.number||'') + ' ' + (x.title||'') + ' ' + (x.project_title||'')).toLowerCase();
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
        '<input data-f="filter" type="text" placeholder="搜尋 TQ 代號、標題或專案" value="' + esc(filterText) + '" style="flex:1 1 180px;background:#04121b;border:1px solid rgba(24,224,255,.3);border-radius:8px;color:#cfeff5;padding:7px 10px;font-size:13px;">' +
        '<label style="color:#9fd8e3;font-size:12px;display:flex;align-items:center;gap:5px;cursor:pointer;"><input data-f="only" type="checkbox"' + (onlyWithAmount ? ' checked' : '') + '> 只看有金額</label>' +
        '<button type="button" data-f="reload" style="background:none;border:1px solid rgba(24,224,255,.35);color:#9fd8e3;border-radius:8px;font-size:12px;padding:6px 12px;cursor:pointer;">重新整理</button>' +
      '</div>' +
      '<div style="max-height:46vh;overflow:auto;border:1px solid rgba(24,224,255,.15);border-radius:10px;">' +
      '<table style="width:100%;border-collapse:collapse;"><thead><tr style="color:#5f8a96;font-size:12px;text-align:left;">' +
        '<th style="padding:8px 10px;">任務卡</th><th style="padding:8px 6px;">金額</th><th style="padding:8px 6px;">類型</th><th style="padding:8px 6px;"></th>' +
      '</tr></thead><tbody>' +
        (rows.length ? rows.map(rowHtml).join('') : '<tr><td colspan="4" style="padding:16px;color:#9fd8e3;font-size:13px;line-height:1.7;">' + (onlyWithAmount && !filterText.trim() ? '目前還沒有任何任務卡填過金額。要新增，請先取消勾選右上方「只看有金額」，在卡片後面輸入金額、選類型，再按「儲存」。' : '沒有符合的任務卡') + '</td></tr>') +
      '</tbody></table></div>' +
      '<div style="color:#5f8a96;font-size:12px;margin-top:10px;">金額連結在任務卡上（資料存在獨立的應收表，不影響卡片本身）。類型可選 應收 / 應付 / 代墊；清空金額會同時清除類型。</div>';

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
        if (amtRaw !== '' && isNaN(amt)) { setMsg('金額要是數字。', true); return; }
        if ((amt == null) !== (kind === '')) { setMsg('金額和類型要一起填，或一起清空。', true); return; }
        btn.disabled = true; setMsg('儲存中…');
        try {
          await rpc('helm_issue_set_amount_v1', {p_issue_id: id, p_amount: amt, p_amount_kind: kind === '' ? null : kind});
          var it = tasks.find(function(x){ return x.id === id; });
          if (it) { it.amount = amt; it.amount_kind = kind === '' ? null : kind; }
          setMsg('已儲存。'); render();
        } catch (err) {
          setMsg(err.message, true); btn.disabled = false;
        }
      });
    });
  }

  /* stage93: dock the overlay next to the top bar and left navigation on desktop (>=901px). Mobile keeps full-screen. */
  function dockOverlay(root){
    var apply = function(){
      var top = 0, left = 0;
      if (window.innerWidth >= 901) {
        var tb = document.querySelector('.helm-topbar');
        var nav = document.querySelector('aside.tf-nav');
        var nr = nav ? nav.getBoundingClientRect() : null;
        var navOn = !!(nav && nr && nr.width > 0 && nr.left >= 0 && nr.right > 0 && getComputedStyle(nav).display !== 'none');
        if (navOn) left = Math.round(nr.right);
        top = tb ? Math.round(tb.getBoundingClientRect().bottom) : 48;
      }
      root.style.top = top + 'px'; root.style.left = left + 'px'; root.style.right = '0'; root.style.bottom = '0';
    };
    apply();
    window.addEventListener('resize', apply);
    var ro = null, navEl = document.querySelector('aside.tf-nav');
    if (window.ResizeObserver && navEl) { ro = new ResizeObserver(apply); ro.observe(navEl); }
    return function(){ window.removeEventListener('resize', apply); if (ro) ro.disconnect(); };
  }

  var undockRecv = null;
  function closeOnNav(e){
    if (window.innerWidth >= 901 && e.target.closest && e.target.closest('aside.tf-nav')) closeRecv();
  }
  function closeRecv(){
    document.removeEventListener('click', closeOnNav, true);
    if (undockRecv) { undockRecv(); undockRecv = null; }
    overlay.style.display = 'none';
  }

  window.__helmReceivablesOpen = function () {
    if (!undockRecv) document.addEventListener('click', closeOnNav, true);
    if (overlay) {
      overlay.style.display = 'flex';
      if (!undockRecv) undockRecv = dockOverlay(overlay);
      loadTasks().catch(function(err){ setMsg(err.message, true); });
      return;
    }
    overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(2,8,12,.72);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;';
    var panel = document.createElement('div');
    panel.style.cssText = 'background:#07141c;border:1px solid rgba(24,224,255,.4);border-radius:14px;max-width:780px;width:100%;max-height:84vh;overflow:auto;padding:20px 22px;box-shadow:0 0 40px rgba(24,224,255,.15);font-family:inherit;';
    var head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;';
    head.innerHTML = '<span style="color:#18e0ff;font-size:16px;font-weight:600;letter-spacing:.08em;">＄　應收連結</span>' +
      '<button type="button" aria-label="關閉" style="background:none;border:none;color:#9fd8e3;font-size:18px;cursor:pointer;">✕</button>';
    head.querySelector('button').addEventListener('click', closeRecv);
    msgEl = document.createElement('div');
    msgEl.style.cssText = 'font-size:12px;min-height:16px;margin-bottom:8px;color:#5f8a96;';
    bodyEl = document.createElement('div');
    panel.appendChild(head); panel.appendChild(msgEl); panel.appendChild(bodyEl);
    overlay.appendChild(panel);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) closeRecv(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && overlay) closeRecv(); });
    document.body.appendChild(overlay);
    undockRecv = dockOverlay(overlay);
    loadTasks().catch(function(err){ setMsg(err.message, true); });
  };
})();
