/* HELM stage77 - Codex 工作流面板（任務詳情內嵌）
   對齊原版三項功能：Codex 嵌入面板、「在對話中開啟」對話綁定、Git 分支綁定顯示。
   資料來源：任務 properties.codex（PR 完成時由 webhook 自動回寫）＋ GitHub 公開搜尋（點擊時才查）。
   純前端、唯讀、不寫 DB、不含金鑰。 */
(function () {
  if (window.__helmCodexPanel77) return; window.__helmCodexPanel77 = 1;
  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  var PANEL_ID = 'helm-codex-panel';
  var REPO = 'QQweasdzxc/HELM';
  var ISSUE_CACHE = { tq: null, at: 0, data: null };
  var cur = { tq: null, loading: false };

  var css = ''
    + '#helm-codex-panel{margin:10px 0 2px;border:1px solid color-mix(in srgb,var(--helm-board-line) 28%,transparent);border-radius:10px;padding:10px 12px;font-size:13px;line-height:1.9;}'
    + '#helm-codex-panel .hx77-head{display:flex;align-items:center;gap:8px;font-weight:600;margin-bottom:4px;}'
    + '#helm-codex-panel .hx77-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;}'
    + '#helm-codex-panel .hx77-chip{display:inline-flex;align-items:center;gap:5px;border:1px solid color-mix(in srgb,var(--helm-board-line) 35%,transparent);border-radius:7px;padding:1px 8px;background:color-mix(in srgb,var(--helm-board-line) 8%,transparent);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}'
    + '#helm-codex-panel a.hx77-chip{text-decoration:none;color:inherit;}'
    + '#helm-codex-panel a.hx77-chip:hover{background:color-mix(in srgb,var(--helm-board-line) 20%,transparent);}'
    + '#helm-codex-panel .hx77-dim{opacity:.65;}'
    + '#helm-codex-panel .hx77-open{margin-left:auto;border:1px solid color-mix(in srgb,var(--helm-board-line) 45%,transparent);border-radius:7px;background:transparent;color:inherit;padding:3px 10px;font-size:12.5px;cursor:pointer;}'
    + '#helm-codex-panel .hx77-open:hover{background:color-mix(in srgb,var(--helm-board-line) 15%,transparent);}';
  var styleEl = document.createElement('style');
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  function sess() {
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return null;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!p.sub || !p.exp || p.exp * 1e3 <= Date.now()) return null;
      return { t: s.access_token };
    } catch (e) { return null; }
  }
  function rpc(fn, body) {
    var s = sess(); if (!s || !window.fetch) return Promise.reject({ error: 'no_session' });
    return fetch(SUPA + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: { apikey: ANON, Authorization: 'Bearer ' + s.t, 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {})
    }).then(function (r) {
      return r.text().then(function (txt) {
        var j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) {}
        if (!r.ok) throw (j && j.message) ? { error: 'http', message: j.message } : { error: 'http', status: r.status };
        return j;
      });
    });
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function getTq() {
    var b = document.querySelector('button.detail-copy-action[title]');
    if (!b) return null;
    var m = /TQ-\d+/.exec(b.getAttribute('title') || '');
    return m ? m[0] : null;
  }
  function toast(msg) {
    var old = document.getElementById('helm-codex-toast');
    if (old) old.remove();
    var d = document.createElement('div');
    d.id = 'helm-codex-toast';
    d.textContent = msg;
    d.setAttribute('style', 'position:fixed;left:50%;bottom:32px;transform:translateX(-50%);' +
      'background:#222;color:#fff;padding:10px 16px;border-radius:8px;font-size:14px;' +
      'z-index:99999;box-shadow:0 2px 10px rgba(0,0,0,.35);');
    document.body.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 3000);
  }
  function prStateText(s) {
    s = String(s || '').toLowerCase();
    if (s === 'open') return '開啟中';
    if (s === 'merged') return '已合併';
    if (s === 'closed') return '已關閉';
    return s || '未知';
  }
  function fmtTime(iso) {
    var d = new Date(iso); if (isNaN(d)) return '';
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function fetchIssue(tq) {
    var n = parseInt(String(tq).replace(/\D/g, ''), 10);
    if (!n) return Promise.resolve(null);
    if (ISSUE_CACHE.tq === tq && Date.now() - ISSUE_CACHE.at < 60000) return Promise.resolve(ISSUE_CACHE.data);
    return rpc('ownboard_owner_issue_read_20261126_v1', { p_issue_id: null }).then(function (j) {
      var list = (j && j.issues) || [];
      var hit = null;
      for (var i = 0; i < list.length; i++) { if (list[i].number === n) { hit = list[i]; break; } }
      ISSUE_CACHE = { tq: tq, at: Date.now(), data: hit };
      return hit;
    }).catch(function () { return null; });
  }
  function renderBody(panel, issue) {
    var cx = issue && issue.properties && issue.properties.codex;
    var html = '<div class="hx77-head">⚙ Codex 工作流</div>';
    if (!issue) {
      html += '<div class="hx77-row hx77-dim">讀取不到這張卡的資料（可能未登入或已刪除）。</div>';
    } else if (!cx || (!cx.branch && !cx.pr_url)) {
      html += '<div class="hx77-row hx77-dim">尚未有 Codex 紀錄。按「⇢ 交給 Codex」開始；完成 PR 後分支與 PR 狀態會自動顯示在這裡。</div>';
    } else {
      html += '<div class="hx77-row">';
      if (cx.branch) html += '<span class="hx77-chip" title="Git 分支">⎇ ' + esc(cx.branch) + '</span>';
      if (cx.pr_url) {
        html += '<a class="hx77-chip" href="' + esc(cx.pr_url) + '" target="_blank" rel="noopener" title="開啟 PR">'
          + '↗ PR' + (cx.pr_number ? ' #' + esc(cx.pr_number) : '') + '・' + esc(prStateText(cx.pr_state)) + '</a>';
      }
      if (cx.updated_at) html += '<span class="hx77-dim">更新 ' + esc(fmtTime(cx.updated_at)) + '</span>';
      html += '</div>';
    }
    html += '<div class="hx77-row" style="margin-top:6px;"><button type="button" class="hx77-open">在對話中開啟</button>'
      + '<span class="hx77-dim" style="font-size:12px;">對話＝這張卡對應的 GitHub issue / PR</span></div>';
    panel.innerHTML = html;
    var btn = panel.querySelector('.hx77-open');
    if (btn) btn.addEventListener('click', function () { openConversation(getTq()); });
  }
  function openConversation(tq) {
    if (!tq) { toast('找不到這張卡的編號'); return; }
    var ck = 'helm_codex_conv_' + tq;
    try {
      var c = JSON.parse(sessionStorage.getItem(ck) || 'null');
      if (c && c.url && Date.now() - c.at < 300000) { window.open(c.url, '_blank'); return; }
    } catch (e) {}
    toast('正在尋找這張卡的 Codex 對話…');
    fetch('https://api.github.com/search/issues?q=repo:' + REPO + '+%22helm-task-id%3A' + encodeURIComponent(tq) + '%22&sort=created&order=desc&per_page=1')
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var it = j && j.items && j.items[0];
        if (it && it.html_url) {
          try { sessionStorage.setItem(ck, JSON.stringify({ url: it.html_url, at: Date.now() })); } catch (e) {}
          window.open(it.html_url, '_blank');
        } else {
          toast('還沒有這張卡的 Codex 對話；先按「⇢ 交給 Codex」開始');
        }
      })
      .catch(function () { toast('查詢失敗（網路或 GitHub 限制），請稍後再試'); });
  }
  function inject() {
    var host = document.querySelector('.detail-primary-actions');
    if (!host || !host.parentNode) { cur.tq = null; return; }
    var tq = getTq();
    var panel = document.getElementById(PANEL_ID);
    if (!tq) { if (panel) panel.remove(); cur.tq = null; return; }
    if (!panel) {
      panel = document.createElement('div');
      panel.id = PANEL_ID;
      host.parentNode.insertBefore(panel, host.nextSibling);
    }
    if (cur.tq === tq && cur.done) return;
    cur = { tq: tq, loading: true, done: false };
    panel.innerHTML = '<div class="hx77-head">⚙ Codex 工作流</div><div class="hx77-row hx77-dim">讀取中…</div>';
    fetchIssue(tq).then(function (issue) {
      if (cur.tq !== tq) return;
      cur.loading = false; cur.done = true;
      renderBody(panel, issue);
    });
  }
  var timer = null;
  var mo = new MutationObserver(function () {
    if (timer) return;
    timer = setTimeout(function () { timer = null; inject(); }, 250);
  });
  mo.observe(document.body, { childList: true, subtree: true });
  inject();
})();
