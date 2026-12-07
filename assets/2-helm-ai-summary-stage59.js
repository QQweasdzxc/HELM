/* HELM 專案 AI 摘要 (stage59). 讀取看板任務,呼叫 Gemini (免費層) 產生繁體中文摘要。
   key 只存在使用者自己瀏覽器的 localStorage,不進程式碼、不上傳。Exposes window.__helmAiSummaryOpen(). */
(function () {
  if (window.__helmAiSummary) return; window.__helmAiSummary = 1;
  var SB = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  var MODEL = 'gemini-3.1-flash-lite';
  var KEY_LS = 'helm.gemini_key';
  function esc(v){ return String(v==null?'':v).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  async function accessToken() {
    /* The main app owns, refreshes and stores the login. This file keeps no private session and never refreshes. */
    try { if (typeof window.__helmAccessToken === 'function') { var t = await window.__helmAccessToken(); if (t) return t; } } catch (e) {}
    return '';
  }
  async function fetchTasks(){
    var tok = await accessToken();
    if (!tok) throw new Error('登入狀態已過期,請重新整理頁面登入後再試。');
    var r = await fetch(SB + '/rest/v1/board_tasks?select=title,status,priority,due_date,updated_at&archived_at=is.null&order=updated_at.desc&limit=250', {headers:{apikey:ANON, Authorization:'Bearer '+tok}});
    if (!r.ok) throw new Error('讀取任務失敗 (HTTP ' + r.status + ')');
    return r.json();
  }
  function buildPrompt(tasks){
    var byStatus = {};
    tasks.forEach(function(t){ byStatus[t.status||'unknown'] = (byStatus[t.status||'unknown']||0)+1; });
    var today = new Date().toISOString().slice(0,10);
    var list = tasks.slice(0,120).map(function(t){
      return '- [' + (t.status||'?') + '][' + (t.priority||'-') + ']' + (t.due_date?(' 截止'+t.due_date):'') + ' ' + String(t.title||'').slice(0,60);
    }).join('\n');
    return '你是 TRQN HELM 任務看板的助理。今天是 ' + today + '。以下是使用者的看板任務(已封存除外)。\n' +
      '狀態統計: ' + JSON.stringify(byStatus) + '\n任務清單(最近更新在前):\n' + list + '\n\n' +
      '請用繁體中文寫一段 150 字以內的「專案摘要」,口吻輕鬆簡潔:先說整體狀態分布,再點出最值得注意的 2~3 件事(高優先、快到期或卡住的),最後給一句今天可以做的小建議。不要使用 markdown 標題,可以分段。';
  }
  function sleep(ms){ return new Promise(function(res){ setTimeout(res, ms); }); }
  async function callGemini(key, prompt){
    var waits = [0, 2000, 5000], r = null, j = null, netErr = false;
    for (var i = 0; i < waits.length; i++) {
      if (waits[i]) await sleep(waits[i]);
      netErr = false;
      try {
        r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent?key=' + encodeURIComponent(key), {
          method:'POST', headers:{'Content-Type':'application/json'},
          body: JSON.stringify({contents:[{parts:[{text:prompt}]}]})
        });
        j = await r.json().catch(function(){ return null; });
      } catch (e) { netErr = true; r = null; j = null; }
      if (!netErr && r.ok) break;
      if (!netErr && r.status !== 429 && r.status < 500) break;
    }
    if (netErr) throw new Error('網路連線不穩,請檢查網路後再試一次。');
    if (!r.ok) {
      var msg = 'AI 服務暫時出了點問題(代碼 ' + r.status + '),請稍後再試。';
      if (r.status === 400 || r.status === 403) msg = 'API key 無效或沒有權限,請確認 key 是否正確。';
      else if (r.status === 429) msg = '免費額度暫時用完,請稍後再試。';
      else if (r.status >= 500) msg = 'AI 目前使用人數較多(已自動重試 2 次仍未成功),請過幾分鐘再按「產生摘要」。';
      throw new Error(msg);
    }
    var txt = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts && j.candidates[0].content.parts[0] && j.candidates[0].content.parts[0].text;
    if (!txt) throw new Error('AI 沒有回傳內容,請再試一次。');
    return txt;
  }
  var overlay = null;
  function close(){ if (overlay) { overlay.remove(); overlay = null; } }
  function setStatus(root, msg, isErr){
    var el = root.querySelector('[data-ai-status]');
    el.textContent = msg;
    el.style.color = isErr ? '#ff8a80' : '#8adfff';
  }
  async function generate(root){
    var key = localStorage.getItem(KEY_LS) || '';
    if (!key) { setStatus(root, '請先貼上 Gemini API key(只需設定一次)。', true); return; }
    setStatus(root, '讀取看板任務…');
    try {
      var tasks = await fetchTasks();
      setStatus(root, 'AI 撰寫摘要中…(約 5~10 秒)');
      var txt = await callGemini(key, buildPrompt(tasks));
      root.querySelector('[data-ai-result]').textContent = txt;
      root.querySelector('[data-ai-result]').style.display = 'block';
      setStatus(root, '完成 · ' + new Date().toLocaleTimeString('zh-TW', {hour:'2-digit', minute:'2-digit'}) + ' 更新(共讀取 ' + tasks.length + ' 筆任務)');
    } catch (e) {
      setStatus(root, e.message || String(e), true);
    }
  }
  function open(){
    if (overlay) { overlay.remove(); overlay = null; }
    overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(2,10,14,.72);display:flex;align-items:center;justify-content:center;padding:16px;';
    overlay.innerHTML =
      '<div style="width:min(640px,96vw);max-height:88vh;overflow:auto;background:#04141c;border:1px solid #0e3a4a;border-radius:14px;padding:20px 22px;color:#d7f4ff;font-family:inherit;box-shadow:0 0 40px rgba(0,220,255,.15);">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
          '<div style="font-size:18px;color:#5ee7ff;">專案 AI 摘要</div>' +
          '<button data-ai-close style="background:none;border:1px solid #0e3a4a;color:#8adfff;border-radius:8px;padding:4px 12px;cursor:pointer;">✕ 關閉</button>' +
        '</div>' +
        '<div data-ai-keyrow style="margin-bottom:10px;">' +
          '<input data-ai-key type="password" placeholder="貼上 Gemini API key(只存在這台裝置)" style="width:70%;background:#02141b;border:1px solid #0e3a4a;color:#d7f4ff;border-radius:8px;padding:6px 10px;" /> ' +
          '<button data-ai-savekey style="background:#0a3547;border:none;color:#5ee7ff;border-radius:8px;padding:6px 12px;cursor:pointer;">儲存 key</button>' +
        '</div>' +
        '<div data-ai-status style="font-size:13px;color:#8adfff;min-height:20px;margin-bottom:8px;"></div>' +
        '<div data-ai-result style="display:none;white-space:pre-wrap;line-height:1.75;background:#02141b;border:1px solid #0e3a4a;border-radius:10px;padding:14px 16px;"></div>' +
        '<div style="margin-top:12px;text-align:right;">' +
          '<button data-ai-go style="background:#ff9d2e;border:none;color:#1a1000;font-weight:bold;border-radius:8px;padding:8px 18px;cursor:pointer;">產生摘要</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);
    var keyInput = overlay.querySelector('[data-ai-key]');
    var saved = localStorage.getItem(KEY_LS) || '';
    if (saved) { keyInput.value = saved; overlay.querySelector('[data-ai-keyrow]').style.display = 'none'; }
    overlay.querySelector('[data-ai-close]').onclick = close;
    overlay.addEventListener('click', function(e){ if (e.target === overlay) close(); });
    overlay.querySelector('[data-ai-savekey]').onclick = function(){
      var v = keyInput.value.trim();
      if (!v) { setStatus(overlay, '請先貼上 key。', true); return; }
      try { localStorage.setItem(KEY_LS, v); } catch (e) {}
      overlay.querySelector('[data-ai-keyrow]').style.display = 'none';
      setStatus(overlay, 'key 已儲存在這台裝置。');
    };
    overlay.querySelector('[data-ai-go]').onclick = function(){ generate(overlay); };
    if (saved) generate(overlay);
  }
  window.__helmAiSummaryOpen = open;
  function hasLogin(){
    /* 顯示條件：主登入(session)存在才顯示浮鈕；不動 AI 摘要任何邏輯與樣式。 */
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return false;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return !!(p && p.exp && p.exp * 1e3 > Date.now() + 15e3);
    } catch (e) { return false; }
  }
  function injectButton(){
    if (document.getElementById('helm-ai-summary-btn')) return;
    if (!document.body) return;
    if (!hasLogin()) return;
    var b = document.createElement('button');
    b.id = 'helm-ai-summary-btn';
    b.setAttribute('aria-label', 'AI 參謀，今日重點');
    b.title = 'AI 參謀・今日重點';
    var label = document.createElement('span');
    label.style.cssText = 'display:inline-flex;align-items:center;gap:4px;';
    var svgNS = 'http://www.w3.org/2000/svg';
    var icon = document.createElementNS(svgNS, 'svg');
    icon.setAttribute('width', '14');
    icon.setAttribute('height', '14');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('fill', 'none');
    icon.setAttribute('stroke', 'currentColor');
    icon.setAttribute('stroke-width', '2');
    icon.setAttribute('stroke-linecap', 'round');
    icon.setAttribute('stroke-linejoin', 'round');
    icon.setAttribute('aria-hidden', 'true');
    var circle = document.createElementNS(svgNS, 'circle');
    circle.setAttribute('cx', '12');
    circle.setAttribute('cy', '12');
    circle.setAttribute('r', '9');
    var star = document.createElementNS(svgNS, 'path');
    star.setAttribute('d', 'M12 7l1.6 3.4L17 12l-3.4 1.6L12 17l-1.6-3.4L7 12l3.4-1.6z');
    icon.append(circle, star);
    label.append(icon, document.createTextNode('AI 參謀'));
    var helper = document.createElement('span');
    helper.textContent = '今日重點';
    helper.style.cssText = 'display:block;font-size:9px;opacity:.8;line-height:1.1;white-space:nowrap;';
    b.append(label, helper);
    b.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:9000;background:#0a3547;color:#5ee7ff;border:1px solid #1a5a72;border-radius:7px;padding:2px 8px;cursor:pointer;font-size:11px;box-shadow:none;';
    b.onclick = open;
    document.body.appendChild(b);
  }
  function bootFab(){ injectButton(); if (!document.getElementById('helm-ai-summary-btn')) setTimeout(bootFab, 2000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootFab); else bootFab();
})();
