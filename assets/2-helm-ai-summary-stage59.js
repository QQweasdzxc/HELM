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
    el.style.color = isErr ? '#c0392b' : '#5d5d5f';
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
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(27,27,27,.35);display:flex;align-items:center;justify-content:center;padding:16px;';
    var hour = new Date().getHours();
    var greeting = '晚安，艦長';
    if (hour >= 5 && hour < 11) greeting = '早安，艦長';
    if (hour >= 11 && hour < 17) greeting = '午安，艦長';
    var tabStyle = 'min-height:44px;padding:0 12px;background:#fff;border:0;border-bottom:2px solid transparent;font:inherit;cursor:pointer;';
    overlay.innerHTML =
      '<div style="width:min(640px,96vw);max-height:88vh;overflow:auto;background:#fff;border:1px solid #e1e1e1;border-radius:16px;padding:20px 22px;color:#1b1b1b;font-family:inherit;box-shadow:0 8px 32px rgba(0,0,0,.14);">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
          '<div style="font-size:18px;color:#1b1b1b;">大副</div>' +
          '<button data-ai-close style="background:none;border:1px solid #e1e1e1;color:#5d5d5f;border-radius:8px;padding:4px 12px;cursor:pointer;">✕ 關閉</button>' +
        '</div>' +
        '<div role="tablist" aria-label="大副" style="display:flex;gap:4px;border-bottom:1px solid #e1e1e1;margin-bottom:12px;">' +
          '<button type="button" id="helm-ai-tab-summary" role="tab" aria-selected="true" aria-controls="helm-ai-pane-summary" style="' + tabStyle + 'color:#168b9d;border-bottom-color:#168b9d;">摘要</button>' +
          '<button type="button" id="helm-ai-tab-chat" role="tab" aria-selected="false" aria-controls="helm-ai-pane-chat" tabindex="-1" style="' + tabStyle + 'color:#5d5d5f;">對話</button>' +
        '</div>' +
        '<div data-ai-pane="summary" id="helm-ai-pane-summary" role="tabpanel" aria-labelledby="helm-ai-tab-summary">' +
          '<div id="helm-ai-greeting" data-ai-greeting style="font-size:13px;color:#5d5d5f;margin-bottom:10px;">' + greeting + '</div>' +
          '<div data-ai-keyrow style="margin-bottom:10px;">' +
            '<input data-ai-key type="password" placeholder="貼上 Gemini API key(只存在這台裝置)" style="width:70%;background:#fff;border:1px solid #e1e1e1;color:#1b1b1b;border-radius:8px;padding:6px 10px;" /> ' +
            '<button data-ai-savekey style="background:rgba(22,139,157,.1);border:none;color:#168b9d;border-radius:8px;padding:6px 12px;cursor:pointer;">儲存 key</button>' +
          '</div>' +
          '<div data-ai-status style="font-size:13px;color:#5d5d5f;min-height:20px;margin-bottom:8px;"></div>' +
          '<div data-ai-result style="display:none;white-space:pre-wrap;line-height:1.75;background:#f6f9fa;border:1px solid #e1e1e1;color:#1b1b1b;border-radius:10px;padding:14px 16px;"></div>' +
          '<div style="margin-top:12px;text-align:right;">' +
            '<button data-ai-go style="background:#ff9a3c;border:none;color:#1b1b1b;font-weight:bold;border-radius:8px;padding:8px 18px;cursor:pointer;">產生摘要</button>' +
          '</div>' +
        '</div>' +
        '<div data-ai-pane="chat" id="helm-ai-pane-chat" role="tabpanel" aria-labelledby="helm-ai-tab-chat" tabindex="0" hidden style="text-align:center;color:#5d5d5f;padding:24px 0;">即將開放</div>' +
      '</div>';
    document.body.appendChild(overlay);
    var tabs = overlay.querySelectorAll('[role="tab"]');
    var panes = overlay.querySelectorAll('[data-ai-pane]');
    function selectTab(index){
      tabs.forEach(function(tab, i){
        var selected = i === index;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        tab.style.color = selected ? '#168b9d' : '#5d5d5f';
        tab.style.borderBottomColor = selected ? '#168b9d' : 'transparent';
        panes[i].hidden = !selected;
      });
    }
    tabs.forEach(function(tab, i){
      tab.onclick = function(){ selectTab(i); };
      tab.onkeydown = function(e){
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        var next = 1 - i;
        selectTab(next);
        tabs[next].focus();
      };
    });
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
    b.setAttribute('aria-label', '大副');
    b.title = '大副';
    var anchor =
      '<circle cx="12" cy="5" r="2.3"/>' +
      '<line x1="12" y1="7.3" x2="12" y2="21"/>' +
      '<line x1="8" y1="10.5" x2="16" y2="10.5"/>' +
      '<path d="M4 14c0 4.5 3.5 7 8 7s8-2.5 8-7"/>' +
      '<path d="M2.5 15.5L4 13.5l2 2M21.5 15.5L20 13.5l-2 2"/>';
    b.innerHTML =
      '<svg width="36" height="36" viewBox="0 0 240 240" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<g stroke="#3fdcf7" stroke-width="7">' +
          '<path d="M120 26 a94 94 0 0 1 78 40"/>' +
          '<path d="M214 96 a94 94 0 0 1 -18 84"/>' +
          '<path d="M186 196 a94 94 0 0 1 -96 12"/>' +
          '<path d="M62 196 a94 94 0 0 1 -34 -70"/>' +
          '<path d="M30 96 a94 94 0 0 1 52 -64"/>' +
        '</g>' +
        '<path d="M120 52 a68 68 0 1 1 -48 20" stroke="#ff9a3c" stroke-width="3.2" opacity=".9"/>' +
        '<g transform="translate(120 122) scale(4.4) translate(-12 -12)">' +
          '<g stroke="#ff9a3c" stroke-width="3.41" opacity=".95">' + anchor + '</g>' +
          '<g stroke="#ffd76a" stroke-width="2.5" opacity=".95">' + anchor + '</g>' +
          '<g stroke="#3fdcf7" stroke-width="1.59">' + anchor + '</g>' +
          '<g stroke="#071019" stroke-width="0.59">' + anchor + '</g>' +
        '</g>' +
      '</svg>';
    b.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:9000;background:#fff;color:#168b9d;border:1px solid #e1e1e1;box-shadow:0 2px 8px rgba(0,0,0,.14);box-sizing:border-box;width:44px;height:44px;border-radius:50%;padding:0;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;';
    b.onclick = open;
    document.body.appendChild(b);
  }
  function bootFab(){ injectButton(); if (!document.getElementById('helm-ai-summary-btn')) setTimeout(bootFab, 2000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootFab); else bootFab();
})();
