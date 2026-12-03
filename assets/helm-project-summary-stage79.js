/* HELM 專案總結靜態站後備 (stage79). 靜態站沒有桌面版的 /api/local summary 後端,
   儀表板「專案總結」本來只會顯示「Codex 暫時無法生成」。此檔提供
   window.__helmProjectSummaryFallback(projectId): 優先用使用者自己存在
   localStorage 的 Gemini 免費層 key 產生繁中總結;沒有 key 或 AI 失敗時,
   回退為本機統計句(與「全部任務」總結同款)。零新增費用:key 是本人自己的。
   bundle 儀表板 catch 區塊會呼叫此函式。 */
(function () {
  if (window.__helmProjectSummaryFallback) return;
  var SB = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  var MODEL = 'gemini-3.1-flash-lite';
  var KEY_LS = 'helm.gemini_key';
  var STATUS_ZH = { todo: '待規劃', backlog: '待執行', in_progress: '進行中', blocked: '遇到阻礙', in_review: '待驗收', done: '已完成', canceled: '已取消', cancelled: '已取消' };
  function getSession() {
    try { var g = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null'); if (g && g.access_token) return { s: g, key: 'zhuge_ai_os_google_auth_session_v1' }; } catch (e) {}
    try { var o = JSON.parse(localStorage.getItem('zhuge_ai_os_session_v1') || 'null'); if (o && o.access_token) return { s: o, key: 'zhuge_ai_os_session_v1' }; } catch (e) {}
    return null;
  }
  function tokenExpMs(s) {
    if (s.expires_at) { var v = Number(s.expires_at); return v < 1e12 ? v * 1000 : v; }
    try { var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return p.exp * 1000; } catch (e) { return 0; }
  }
  async function accessToken() {
    var rec = getSession();
    if (!rec) return '';
    var s = rec.s, exp = tokenExpMs(s);
    if (s.access_token && exp - 60000 > Date.now()) return s.access_token;
    if (s.refresh_token) {
      try {
        var r = await fetch(SB + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON }, body: JSON.stringify({ refresh_token: s.refresh_token }) });
        if (r.ok) { var j = await r.json(); s.access_token = j.access_token; s.refresh_token = j.refresh_token || s.refresh_token; s.expires_at = Date.now() + (j.expires_in || 3600) * 1000; try { localStorage.setItem(rec.key, JSON.stringify(s)); } catch (e) {} return s.access_token; }
      } catch (e) {}
    }
    return '';
  }
  async function fetchProjectTasks(projectId, tok) {
    // board_tasks 沒有 project_id 欄;改用唯讀 RPC(回全工作空間 issues,含 project_id)再本機過濾。
    var r = await fetch(SB + '/rest/v1/rpc/ownboard_owner_issue_read_20261126_v1', { method: 'POST', headers: { apikey: ANON, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: '{"p_issue_id":null}' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    var j = await r.json();
    return (j.issues || []).filter(function (t) { return t.project_id === projectId; });
  }
  function zhStatus(k) { return STATUS_ZH[k] || k || '未知'; }
  function localSentence(tasks) {
    var total = tasks.length;
    var done = tasks.filter(function (t) { return t.status === 'done'; }).length;
    var cancelled = tasks.filter(function (t) { return t.status === 'canceled' || t.status === 'cancelled'; }).length;
    var open = total - done - cancelled;
    var blocked = tasks.filter(function (t) { return t.status === 'blocked'; }).length;
    var review = tasks.filter(function (t) { return t.status === 'in_review'; }).length;
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var overdue = tasks.filter(function (t) { return t.due_date && t.status !== 'done' && t.status !== 'canceled' && t.status !== 'cancelled' && new Date(t.due_date + 'T00:00:00') < today; }).length;
    var s = '專案共有 ' + total + ' 個任務，' + done + ' 個已完成、' + open + ' 個尚未結束';
    var extra = [];
    if (blocked) extra.push(blocked + ' 個遇到阻礙');
    if (overdue) extra.push(overdue + ' 個已逾期');
    if (review) extra.push(review + ' 個待驗收');
    if (extra.length) s += '；目前 ' + extra.join('、');
    return s + '。';
  }
  function buildPrompt(tasks) {
    var byStatus = {};
    tasks.forEach(function (t) { var k = zhStatus(t.status); byStatus[k] = (byStatus[k] || 0) + 1; });
    var today = new Date().toISOString().slice(0, 10);
    var list = tasks.slice(0, 120).map(function (t) {
      return '- [' + zhStatus(t.status) + '][' + (t.priority || '-') + ']' + (t.due_date ? (' 截止' + t.due_date) : '') + ' ' + String(t.title || '').slice(0, 60);
    }).join('\n');
    return '你是 TRQN HELM 任務看板的助理。今天是 ' + today + '。以下是某個專案的任務(已封存除外)。\n' +
      '狀態統計: ' + JSON.stringify(byStatus) + '\n任務清單(最近更新在前):\n' + list + '\n\n' +
      '請用繁體中文寫一段 150 字以內的「專案總結」,口吻輕鬆簡潔:先說整體進展,再點出風險(卡住、快到期或高優先的 2~3 件事),最後給一句下一步重點建議。不要使用 markdown 標題,可以分段。';
  }
  function sleep(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }
  async function callGemini(key, prompt) {
    // 與 stage59 同款重試:429/5xx/網路錯等 2s、5s 再試,共 3 次。
    var waits = [0, 2000, 5000], r = null, netErr = false;
    for (var i = 0; i < waits.length; i++) {
      if (waits[i]) await sleep(waits[i]);
      netErr = false;
      try {
        r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent?key=' + encodeURIComponent(key), {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        });
      } catch (e) { netErr = true; r = null; }
      if (!netErr && r.ok) break;
      if (!netErr && r.status !== 429 && r.status < 500) break;
    }
    if (netErr || !r.ok) throw new Error(netErr ? 'network' : 'HTTP ' + r.status);
    var j = await r.json();
    var txt = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts && j.candidates[0].content.parts[0] && j.candidates[0].content.parts[0].text;
    if (!txt) throw new Error('empty');
    return txt;
  }
  window.__helmProjectSummaryFallback = async function (projectId) {
    var tok = await accessToken();
    if (!tok) throw new Error('no-session');
    var tasks = await fetchProjectTasks(projectId, tok);
    var base = localSentence(tasks);
    var key = localStorage.getItem(KEY_LS);
    if (!key) return base;
    try {
      var ai = await callGemini(key, buildPrompt(tasks));
      return ai.trim() || base;
    } catch (e) {
      return base;
    }
  };
})();
