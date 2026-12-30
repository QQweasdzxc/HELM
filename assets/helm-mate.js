/* HELM 大副整盒(2026-12-21):AI 摘要保留、拿掉對話空殼。
   接功能開關 mate(歸靠港與船員管理,預設開):關閉後浮鈕不出現、開啟被擋,
   後端 helm_mate_tasks_v1() 查 helm_feature_allowed_v1('mate'),同一套沒有例外。
   三主題用站內變數;key 只存本機裝置。Exposes window.__helmAiSummaryOpen()。
   2026-12-30 第3批(mate v4):摘要內容抽成 buildSummary(),供 ECP 小視窗雙頁籤
   「摘要」頁掛載(window.__helmMateMountSummary);大副自己不另出浮鈕,
   右下統一只有一顆 ⚓ 膠囊(voyage)。無 key/無任務顯示空狀態,不自創假資料。 */
(function () {
  if (window.__helmAiSummary) return; window.__helmAiSummary = 1;
  var SB = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  var MODEL = 'gemini-3.1-flash-lite';
  var KEY_LS = 'helm.gemini_key';
  async function accessToken() {
    try { if (typeof window.__helmAccessToken === 'function') { var t = await window.__helmAccessToken(); if (t) return t; } } catch (e) {}
    return '';
  }
  function hasLogin(){
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return false;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return !!(p && p.exp && p.exp * 1e3 > Date.now() + 15e3);
    } catch (e) { return false; }
  }
  /* 開關狀態:bridge 有資料就用;還沒載入(null)先顯示,後端仍會擋,不假裝。 */
  function mateEnabled(){
    try {
      if (window.__helmAccessBridge && typeof window.__helmAccessBridge.featureEnabled === 'function') {
        return window.__helmAccessBridge.featureEnabled('mate') !== false;
      }
    } catch (e) {}
    return true;
  }
  async function fetchTasks(){
    var tok = await accessToken();
    if (!tok) throw new Error('登入狀態已過期，請重新整理頁面登入後再試。');
    var r = await fetch(SB + '/rest/v1/rpc/helm_mate_tasks_v1', {
      method: 'POST',
      headers: { apikey: ANON, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
      body: '{}'
    });
    if (r.status === 401 || r.status === 403) throw new Error('大副功能目前關閉，請找艦長在「艦長大小事」開啟。');
    if (!r.ok) throw new Error('讀取任務失敗 (HTTP ' + r.status + ')');
    var j = await r.json();
    return Array.isArray(j) ? j : [];
  }
  function buildPrompt(tasks){
    var byStatus = {};
    tasks.forEach(function (t) { byStatus[t.status || 'unknown'] = (byStatus[t.status || 'unknown'] || 0) + 1; });
    var today = new Date().toISOString().slice(0, 10);
    var list = tasks.slice(0, 120).map(function (t) {
      return '- [' + (t.status || '?') + '][' + (t.priority || '-') + ']' + (t.due_date ? (' 截止' + t.due_date) : '') + ' ' + String(t.title || '').slice(0, 60);
    }).join('\n');
    return '你是 TRQN HELM 任務看板的助理。今天是 ' + today + '。以下是使用者的看板任務(已封存除外)。\n' +
      '狀態統計: ' + JSON.stringify(byStatus) + '\n任務清單(最近更新在前):\n' + list + '\n\n' +
      '請用繁體中文寫一段 150 字以內的「專案摘要」,口吻輕鬆簡潔:先說整體狀態分布,再點出最值得注意的 2~3 件事(高優先、快到期或卡住的),最後給一句今天可以做的小建議。不要使用 markdown 標題,可以分段。';
  }
  function sleep(ms){ return new Promise(function (res) { setTimeout(res, ms); }); }
  async function callGemini(key, prompt){
    var waits = [0, 2000, 5000], r = null, j = null, netErr = false;
    for (var i = 0; i < waits.length; i++) {
      if (waits[i]) await sleep(waits[i]);
      netErr = false;
      try {
        r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        });
        j = await r.json().catch(function () { return null; });
      } catch (e) { netErr = true; r = null; j = null; }
      if (!netErr && r.ok) break;
      if (!netErr && r.status !== 429 && r.status < 500) break;
    }
    if (netErr) throw new Error('網路連線不穩，請檢查網路後再試一次。');
    if (!r.ok) {
      var msg = 'AI 服務暫時出了點問題(代碼 ' + r.status + ')，請稍後再試。';
      if (r.status === 400 || r.status === 403) msg = 'API key 無效或沒有權限，請確認 key 是否正確。';
      else if (r.status === 429) msg = '免費額度暫時用完，請稍後再試。';
      else if (r.status >= 500) msg = 'AI 目前使用人數較多(已自動重試 2 次仍未成功)，請過幾分鐘再按「產生摘要」。';
      throw new Error(msg);
    }
    var txt = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts && j.candidates[0].content.parts[0] && j.candidates[0].content.parts[0].text;
    if (!txt) throw new Error('AI 沒有回傳內容，請再試一次。');
    return txt;
  }
  var overlay = null;
  function close(){ if (overlay) { overlay.remove(); overlay = null; } }
  function setStatus(root, msg, isErr){
    var el = root.querySelector('[data-ai-status]');
    el.textContent = msg;
    el.style.color = isErr ? '#c0392b' : 'var(--text-secondary,#5d5d5f)';
  }
  async function generate(root){
    var key = localStorage.getItem(KEY_LS) || '';
    if (!key) { setStatus(root, '請先貼上 Gemini API key(只需設定一次)。', true); return; }
    setStatus(root, '讀取看板任務…');
    try {
      var tasks = await fetchTasks();
      if (!tasks.length) {
        var empty0 = root.querySelector('[data-ai-empty]');
        if (empty0) { empty0.textContent = '目前沒有專案任務可摘要。看板有任務後，再按「產生摘要」。'; empty0.style.display = 'block'; }
        setStatus(root, '目前沒有專案任務。');
        return;
      }
      setStatus(root, 'AI 撰寫摘要中…(約 5~10 秒)');
      var txt = await callGemini(key, buildPrompt(tasks));
      var res = root.querySelector('[data-ai-result]');
      res.textContent = txt;
      res.style.display = 'block';
      var empty1 = root.querySelector('[data-ai-empty]');
      if (empty1) empty1.style.display = 'none';
      setStatus(root, '完成 · ' + new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }) + ' 更新(共讀取 ' + tasks.length + ' 筆任務)');
    } catch (e) {
      setStatus(root, e.message || String(e), true);
    }
  }
  /* 摘要本體(問候+key+狀態+空狀態+結果+產生鈕):overlay 與 ECP 小視窗摘要頁共用同一份,
     資料來源不變(helm_mate_tasks_v1 RPC 驗 mate 開關 + 本機 Gemini key)。 */
  function buildSummary(){
    var root = document.createElement('div');
    root.setAttribute('data-helm-mate-summary', '1');
    root.style.cssText = 'box-sizing:border-box;min-width:0;overflow-x:hidden;color:inherit;font-family:inherit;';
    var hour = new Date().getHours();
    var greeting = '晚安，艦長';
    if (hour >= 5 && hour < 11) greeting = '早安，艦長';
    if (hour >= 11 && hour < 17) greeting = '午安，艦長';
    root.innerHTML =
      '<div data-ai-greeting style="font-size:13px;color:var(--text-secondary,#5d5d5f);margin-bottom:10px;">' + greeting + '</div>' +
      '<div data-ai-keyrow style="margin-bottom:10px;display:flex;gap:8px;flex-wrap:wrap;">' +
        '<input data-ai-key type="password" placeholder="貼上 Gemini API key(只存在這台裝置)" style="flex:1 1 180px;min-width:0;min-height:44px;background:var(--bg,#fff);border:1px solid var(--border,rgba(0,0,0,.2));color:inherit;border-radius:8px;padding:8px 12px;box-sizing:border-box;" />' +
        '<button data-ai-savekey style="min-height:44px;background:var(--surface-raised,#fff);border:1px solid var(--border,rgba(0,0,0,.15));color:var(--accent,#317cff);border-radius:8px;padding:8px 14px;cursor:pointer;">儲存 key</button>' +
      '</div>' +
      '<div data-ai-status style="font-size:13px;color:var(--text-secondary,#5d5d5f);min-height:20px;margin-bottom:8px;overflow-wrap:anywhere;"></div>' +
      '<div data-ai-empty style="font-size:14px;line-height:1.6;color:var(--text-secondary,#5d5d5f);border:1px dashed var(--border,rgba(0,0,0,.2));border-radius:10px;padding:14px 16px;overflow-wrap:anywhere;">尚無摘要。貼上 Gemini API key 後按「產生摘要」，大副會讀你的專案任務，整理狀態分布、最值得注意的事與今日小建議。</div>' +
      '<div data-ai-result style="display:none;white-space:pre-wrap;line-height:1.75;background:var(--surface-raised,#fff);border:1px solid var(--border,rgba(0,0,0,.1));color:inherit;border-radius:10px;padding:14px 16px;overflow-wrap:anywhere;"></div>' +
      '<div style="margin-top:12px;text-align:right;">' +
        '<button data-ai-go style="min-height:44px;background:var(--accent,#317cff);border:none;color:#fff;font-weight:bold;border-radius:8px;padding:10px 20px;cursor:pointer;">產生摘要</button>' +
      '</div>';
    var keyInput = root.querySelector('[data-ai-key]');
    var saved = '';
    try { saved = localStorage.getItem(KEY_LS) || ''; } catch (e) {}
    if (saved) { keyInput.value = saved; root.querySelector('[data-ai-keyrow]').style.display = 'none'; }
    root.querySelector('[data-ai-savekey]').onclick = function () {
      var v = keyInput.value.trim();
      if (!v) { setStatus(root, '請先貼上 key。', true); return; }
      try { localStorage.setItem(KEY_LS, v); } catch (e) {}
      root.querySelector('[data-ai-keyrow]').style.display = 'none';
      setStatus(root, 'key 已儲存在這台裝置。');
    };
    root.querySelector('[data-ai-go]').onclick = function () { generate(root); };
    if (saved) generate(root);
    return root;
  }
  /* ECP 小視窗「摘要」頁掛載點:mate 開關關閉不掛載(後端 RPC 同樣擋)。 */
  function mountSummary(container){
    if (!container || !mateEnabled()) return false;
    container.innerHTML = '';
    container.appendChild(buildSummary());
    return true;
  }
  function open(){
    if (!mateEnabled()) return;
    if (overlay) { overlay.remove(); overlay = null; }
    overlay = document.createElement('div');
    overlay.id = 'helm-mate-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(2,8,12,.55);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;overflow-x:hidden;';
    var card = document.createElement('div');
    card.style.cssText = 'width:min(640px,96vw);max-height:88vh;overflow:auto;overflow-x:hidden;background:var(--surface-muted,#f3f3f4);border:1px solid var(--border,rgba(0,0,0,.12));border-radius:16px;padding:20px 22px;color:var(--text-primary,#1b1b1b);font-family:inherit;box-shadow:0 8px 32px rgba(0,0,0,.18);box-sizing:border-box;';
    card.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
        '<div style="font-size:18px;font-weight:600;">大副</div>' +
        '<button data-ai-close style="min-height:44px;background:var(--surface-raised,#fff);border:1px solid var(--border,rgba(0,0,0,.15));color:inherit;border-radius:8px;padding:6px 14px;cursor:pointer;">✕ 關閉</button>' +
      '</div>';
    card.appendChild(buildSummary());
    overlay.appendChild(card);
    document.body.appendChild(overlay);
    overlay.querySelector('[data-ai-close]').onclick = close;
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
  }
  window.__helmAiSummaryOpen = open;
  window.__helmMateMountSummary = mountSummary;
  window.__helmMateEnabled = mateEnabled;
  /* 大副浮鈕避讓(p1-project):右下有儲存等操作鈕被浮鈕壓住時,浮鈕自動上移,
     沒重疊就回右下角。詳情底部另有留白(helm-native-metrics.css),雙保險。 */
  function avoidOverlap(b){
    if (!b) return;
    var size = 44, margin = 18;
    var defTop = window.innerHeight - margin - size;
    var defLeft = window.innerWidth - margin - size;
    var lift = 0;
    var els = document.querySelectorAll('.issue-detail button,dialog[open] button');
    els.forEach(function (el) {
      if (el === b || el.closest('#helm-mate-overlay')) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var overlapX = r.right > defLeft && r.left < defLeft + size;
      var overlapY = r.bottom > defTop && r.top < defTop + size;
      if (overlapX && overlapY) lift = Math.max(lift, window.innerHeight - r.top + 10 - margin);
    });
    lift = Math.min(lift, Math.round(window.innerHeight * 0.45));
    b.style.bottom = 'max(' + (margin + lift) + 'px,env(safe-area-inset-bottom))';
  }
  var avoidTimer = null;
  function scheduleAvoid(){
    if (avoidTimer) return;
    avoidTimer = setTimeout(function () {
      avoidTimer = null;
      avoidOverlap(document.getElementById('helm-ai-summary-btn'));
    }, 120);
  }
  document.addEventListener('scroll', scheduleAvoid, true);
  window.addEventListener('resize', scheduleAvoid);
  var SHOW_FAB = false; /* 2026-12-23 使用者定案:右下角大副 Icon 先隱藏,有用途再改 true 出現 */
  function injectButton(){
    var existing = document.getElementById('helm-ai-summary-btn');
    if (!SHOW_FAB) { if (existing) existing.remove(); return; }
    if (!hasLogin() || !mateEnabled()) {
      if (existing) existing.remove();
      if (overlay && !mateEnabled()) close();
      return;
    }
    if (existing) { avoidOverlap(existing); return; }
    if (!document.body) return;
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
    /* 安全邊距:避開右下內容與手機底部操作區 */
    b.style.cssText = 'position:fixed;right:max(18px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));z-index:9000;background:var(--surface-raised,#fff);color:var(--accent,#168b9d);border:1px solid var(--border,rgba(0,0,0,.12));box-shadow:0 2px 8px rgba(0,0,0,.16);box-sizing:border-box;width:44px;height:44px;border-radius:50%;padding:0;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;';
    b.onclick = open;
    document.body.appendChild(b);
    avoidOverlap(b);
  }
  function bootFab(){ injectButton(); setTimeout(bootFab, 2000); }
  window.addEventListener('helm-feature-switch-changed', injectButton);
  window.addEventListener('helm-explicit-feature-gate', injectButton);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootFab); else bootFab();
})();
