/* HELM 共同大腦（2026-12-28 地基＋派工層）：9 箱外 extra 內建頁面，左欄保留。
   派工統一：原生看板 taskflow.issue 是唯一任務卡，派工資訊掛同一張卡；交成果先待拍板。
   派工看板照專案看板樣五欄（待接/進行/卡住/待拍板/已完成），拖卡即移動同一張原生卡：
   待拍板拖到已完成＝同意、拖回進行＝退回；按鈕保留給要寫備註時用。
   一份大腦：目標／決策／任務／進度／待拍板只存 HELM 資料庫（helm_brain_* RPC），
   本頁不另存一份；背景不自動重繪打斷輸入，只在開啟／手動重新整理／儲存後讀回。
   功能開關 brain 預設關，艦長在艦長大小事逐人開啟；關閉入口隱藏且後端 RPC 擋。 */
(function () {
  if (window.__helmBrain) return;
  var root = null, styleEl = null, mountObserver = null, mountFrame = null;
  var zone = 'common', entries = [], agents = [], dispatch = [], loading = false, notice = '', newKey = '', editing = null;
  var ZONES = [
    ['common', '共同'], ['work', '工作'], ['life', '生活'],
    ['creative', '創意'], ['code', '編程'], ['family', '家人']
  ];
  var KINDS = { goal: '目標', decision: '決策', progress: '進度', idea: '想法', note: '筆記', pending: '待拍板' }; // 任務只有原生卡一張，不在大腦另建
  var STATUS = { todo: '未開始', doing: '進行中', blocked: '卡住', pending_decision: '待拍板', done: '完成', archived: '封存' };
  var COLUMNS = [['todo', '待接'], ['doing', '進行'], ['blocked', '卡住'], ['pending_decision', '待拍板'], ['done', '已完成']];
  var ACTORS = { captain: '艦長', zhuge: '諸葛亮', gpt: 'GPT', codex: 'Codex', gemini: 'Gemini' };
  function bridge() { return window.__helmAccessBridge || null; }
  function enabled() { var b = bridge(); return !b || b.featureEnabled('brain') !== false; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function observeBox(key, targets, cb, opts) {
    if (window.HelmCore) return window.HelmCore.observe(key, targets, cb, opts);
    var mo = new MutationObserver(cb);
    (Array.isArray(targets) ? targets : [targets]).forEach(function (t) { if (t) mo.observe(t, opts || { childList: true, subtree: true }); });
    return function () { mo.disconnect(); };
  }
  function ensureStyle() {
    if (styleEl && styleEl.isConnected) return;
    styleEl = document.createElement('style');
    styleEl.id = 'helm-brain-css';
    styleEl.textContent =
      '#helm-brain-page{background:var(--helm-bg);color:var(--helm-text);overflow:auto;font-family:var(--helm-font);box-sizing:border-box;padding:16px 16px calc(16px + env(safe-area-inset-bottom))}'
      + '[data-helm-brain-open] > main.workspace{display:none}'
      + '#helm-brain-page{position:relative;flex:1;min-width:0;min-height:0;max-width:100%}'
      + '.hb-wrap{max-width:1280px;margin:0 auto;display:flex;flex-direction:column;gap:16px}'
      + '.hb-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.hb-head h2{margin:0;font-size:26px;flex:1}'
      + '.hb-sub{font-size:13px;color:var(--helm-text-3)}'
      + '.hb-zones{display:flex;gap:8px;flex-wrap:wrap}.hb-zones button,.hb-btn{min-height:44px;border:1px solid var(--helm-border);background:var(--helm-surface);color:inherit;border-radius:12px;padding:8px 14px;cursor:pointer;font:inherit}'
      + '.hb-zones button[aria-pressed="true"]{background:var(--helm-accent);color:var(--helm-on-accent);border-color:transparent}'
      + '.hb-card{background:var(--helm-surface);border:1px solid var(--helm-border);border-radius:16px;padding:16px;box-shadow:var(--helm-card-shadow)}'
      + '.hb-card h3{margin:0 0 8px;font-size:17px}.hb-meta{display:flex;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--helm-text-3)}'
      + '.hb-pill{border:1px solid var(--helm-border);border-radius:999px;padding:2px 8px}.hb-pending{border-color:var(--helm-warning);color:var(--helm-warning)}'
      + '.hb-body{white-space:pre-wrap;margin-top:8px;line-height:1.55}.hb-empty{text-align:center;color:var(--helm-text-3);padding:24px 16px}'
      + '.hb-form{display:grid;grid-template-columns:1fr 1fr;gap:12px}.hb-form label{display:flex;flex-direction:column;gap:4px;font-size:13px}'
      + '.hb-form .wide{grid-column:1/-1}.hb-form input,.hb-form select,.hb-form textarea{min-height:44px;border:1px solid var(--helm-border);border-radius:12px;background:var(--helm-surface);color:inherit;padding:8px 12px;font:inherit;box-sizing:border-box;width:100%}'
      + '.hb-form textarea{min-height:88px}.hb-primary{background:var(--helm-accent)!important;color:var(--helm-on-accent)!important;border-color:transparent!important}'
      + '.hb-notice{border:1px solid var(--helm-border);border-radius:12px;padding:12px;background:var(--helm-surface-muted)}'
      + '.hb-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.hb-actions input{flex:1;min-width:160px;min-height:44px;border:1px solid var(--helm-border);border-radius:12px;background:var(--helm-surface);color:inherit;padding:8px 12px;font:inherit;box-sizing:border-box}'
      + '.hb-key{word-break:break-all;font-family:ui-monospace,monospace;background:var(--helm-surface-muted);border-radius:12px;padding:12px}'
      + '.hb-board{display:grid;grid-template-columns:repeat(5,minmax(210px,1fr));gap:12px;overflow-x:auto;padding-bottom:4px;scroll-snap-type:x proximity}'
      + '.hb-col{background:var(--helm-surface-muted);border:1px solid var(--helm-border);border-radius:14px;padding:10px;min-height:160px;scroll-snap-align:start}'
      + '.hb-col>h4{margin:2px 2px 10px;font-size:14px;display:flex;justify-content:space-between}.hb-col>h4 span{color:var(--helm-text-3)}'
      + '.hb-col.hb-drop{outline:2px solid var(--helm-accent);outline-offset:-2px}'
      + '.hb-task{background:var(--helm-surface);border:1px solid var(--helm-border);border-radius:12px;padding:10px;margin-bottom:10px;box-shadow:var(--helm-card-shadow)}'
      + '.hb-task h5{margin:0;font-size:15px;line-height:1.4}.hb-task .hb-body{font-size:13px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}'
      + '.hb-drag{float:right;min-width:44px;min-height:44px;margin:-8px -8px 0 4px;border:0;background:transparent;color:var(--helm-text-3);cursor:grab;touch-action:none;font-size:18px;border-radius:10px}'
      + '.hb-drag:active{cursor:grabbing}.hb-ghost{position:fixed;z-index:9999;pointer-events:none;opacity:.92;transform:rotate(2deg)}'
      + '.hb-col-empty{text-align:center;color:var(--helm-text-3);font-size:13px;padding:18px 4px}'
      + '.hb-agents{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}'
      + '.hb-agent{background:var(--helm-surface);border:1px solid var(--helm-border);border-radius:14px;padding:12px;box-shadow:var(--helm-card-shadow);min-width:0}'
      + '.hb-agent h4{margin:0 0 6px;font-size:15px;display:flex;align-items:center;gap:8px}'
      + '.hb-dot{width:10px;height:10px;border-radius:50%;flex:none;background:var(--helm-text-3)}'
      + '.hb-dot-doing{background:var(--helm-success)}.hb-dot-pending{background:var(--helm-warning)}.hb-dot-blocked{background:var(--helm-danger)}'
      + '.hb-agent .hb-now{font-size:13px;line-height:1.45;overflow-wrap:anywhere}'
      + '.hb-agent a{color:var(--helm-accent);display:inline-flex;align-items:center;min-height:44px;font-size:13px}'
      + '@media (max-width:760px){.hb-agents{grid-template-columns:repeat(2,minmax(0,1fr))}}'
      + '@media (max-width:760px){.hb-form{grid-template-columns:1fr}.hb-board{grid-template-columns:repeat(5,78vw)}}';
    document.head.appendChild(styleEl);
  }
  function mountPage() {
    if (!root) return false;
    var main = document.querySelector('main.workspace');
    var shell = main ? main.parentElement : (document.querySelector('.app-shell,.tf-sb-root') || (document.querySelector('aside.tf-nav')||{}).parentElement || document.body);
    if (!shell) return false;
    if (main) { if (root.parentElement !== shell || root.previousElementSibling !== main) main.after(root); }
    else if (root.parentElement !== shell) shell.appendChild(root);
    shell.setAttribute('data-helm-brain-open', '');
    return true;
  }
  function watchMount() {
    if (mountObserver) return;
    mountObserver = observeBox('brain-mount', document.documentElement, function () {
      if (!root || mountFrame !== null) return;
      mountFrame = requestAnimationFrame(function () {
        mountFrame = null;
        if (!root) return;
        var main = document.querySelector('main.workspace');
        if (!root.isConnected || root.parentElement === document.body || (main && root.previousElementSibling !== main)) mountPage();
      });
    }, { childList: true, subtree: true });
  }
  function close() {
    if (mountObserver) { mountObserver(); mountObserver = null; }
    document.querySelectorAll('[data-helm-brain-open]').forEach(function (s) { s.removeAttribute('data-helm-brain-open'); });
    if (root) { root.remove(); root = null; }
    document.removeEventListener('click', closeOnNav, true);
  }
  function closeOnNav(e) {
    var item = e.target.closest && e.target.closest('aside.tf-nav :is(button, a)');
    if (item && item.id !== 'helm-brain-nav') close();
  }
  function taskCard(e) {
    return '<article class="hb-task" data-hb-task="' + esc(e.id) + '">'
      + '<button type="button" class="hb-drag" data-hb-drag="' + esc(e.id) + '" aria-label="拖曳移動：' + esc(e.title) + '" title="拖到其他欄移動">⠿</button>'
      + '<h5>' + esc(e.title) + '</h5><div class="hb-meta" style="margin-top:6px">'
      + (e.number ? '<span class="hb-pill">TQ-' + esc(e.number) + '</span>' : '')
      + '<span class="hb-pill">負責：' + esc(ACTORS[e.assignee] || e.assignee || '未指派') + '</span>'
      + '<span class="hb-pill">' + esc((ZONES.find(function (z) { return z[0] === e.zone; }) || [])[1] || e.zone) + '區</span></div>'
      + (e.progress ? '<div class="hb-body">進度：' + esc(e.progress) + '</div>' : '')
      + (e.result ? '<div class="hb-body">成果：' + esc(e.result) + '</div>' : '')
      + (e.decision ? '<div class="hb-body">' + esc(e.decision) + '</div>' : '')
      + ((e.body || e.progress || e.result || e.decision)
        ? '<details style="margin-top:8px"><summary style="cursor:pointer;min-height:44px;display:flex;align-items:center">看全文</summary>'
          + (e.body ? '<div class="hb-body" style="display:block;overflow:visible">說明：' + esc(e.body) + '</div>' : '')
          + (e.progress ? '<div class="hb-body" style="display:block;overflow:visible">進度：' + esc(e.progress) + '</div>' : '')
          + (e.result ? '<div class="hb-body" style="display:block;overflow:visible">成果：' + esc(e.result) + '</div>' : '')
          + (e.decision ? '<div class="hb-body" style="display:block;overflow:visible">' + esc(e.decision) + '</div>' : '')
          + '</details>' : '')
      + (e.status === 'pending_decision'
        ? '<div class="hb-actions"><input data-hb-note="' + esc(e.id) + '" maxlength="2000" placeholder="拍板備註（可留空）">'
          + '<button type="button" class="hb-btn hb-primary" data-hb-accept="' + esc(e.id) + '" data-hb-rev="' + esc(e.revision) + '">同意完成</button>'
          + '<button type="button" class="hb-btn" data-hb-reject="' + esc(e.id) + '" data-hb-rev="' + esc(e.revision) + '">退回重做</button></div>'
        : '')
      + '</article>';
  }
  function boardHtml() {
    return '<section class="hb-card"><h3>派工看板</h3>'
      + '<div class="hb-sub" style="margin-bottom:12px">拖卡右上角 ⠿ 到其他欄就移動；待拍板拖到「已完成」＝同意、拖回「進行」＝退回。跟原生看板是同一張卡。</div>'
      + '<div class="hb-board">' + COLUMNS.map(function (c) {
          var cards = dispatch.filter(function (e) { return e.status === c[0]; });
          return '<div class="hb-col" data-hb-col="' + c[0] + '"><h4>' + c[1] + '<span>' + cards.length + '</span></h4>'
            + (cards.length ? cards.map(taskCard).join('') : '<div class="hb-col-empty">空</div>') + '</div>';
        }).join('') + '</div></section>';
  }
  // Agent 狀態列：只從既有派工卡衍生，不自創狀態。優先序 待拍板＞卡住＞進行＞待接＞閒置。
  function agentStripHtml() {
    var order = ['zhuge', 'gpt', 'codex', 'gemini'];
    var rank = { pending_decision: 0, blocked: 1, doing: 2, todo: 3 };
    var label = { pending_decision: ['待拍板', 'hb-dot-pending'], blocked: ['卡住', 'hb-dot-blocked'], doing: ['工作中', 'hb-dot-doing'], todo: ['待接', ''] };
    return '<section aria-label="AI 狀態"><div class="hb-agents">' + order.map(function (key) {
      var mine = dispatch.filter(function (e) { return e.assignee === key && rank[e.status] != null; })
        .sort(function (a, b) { return rank[a.status] - rank[b.status]; });
      var cur = mine[0];
      var evidence = '';
      if (cur) {
        var m = String(cur.result || '').match(/https?:\/\/[^\s"'<>）)]+/) || String(cur.progress || '').match(/https?:\/\/[^\s"'<>）)]+/);
        if (m) evidence = m[0];
      }
      var counts = ['doing', 'pending_decision', 'blocked', 'todo'].map(function (s) {
        var n = mine.filter(function (e) { return e.status === s; }).length;
        return n ? label[s][0] + ' ' + n : '';
      }).filter(Boolean).join(' · ');
      return '<div class="hb-agent" data-hb-agent-status="' + key + '"><h4><span class="hb-dot ' + (cur ? label[cur.status][1] : '') + '"></span>' + esc(ACTORS[key]) + '</h4>'
        + (cur
          ? '<div class="hb-meta"><span' + (cur.status === 'pending_decision' ? ' class="hb-pending"' : '') + '>' + esc(counts) + '</span></div>'
            + '<div class="hb-now" style="margin-top:6px">' + (cur.number ? 'TQ-' + esc(cur.number) + ' ' : '') + esc(cur.title) + '</div>'
            + (evidence ? '<a href="' + esc(evidence) + '" target="_blank" rel="noopener noreferrer">看證據 ↗</a>' : '')
          : '<div class="hb-sub">閒置 · 尚無派工</div>')
        + '</div>';
    }).join('') + '</div></section>';
  }
  function render() {
    if (!root) return;
    var pending = dispatch.filter(function (e) { return e.status === 'pending_decision'; }).length;
    var doing = dispatch.filter(function (e) { return e.status === 'doing'; }).length;
    var blocked = dispatch.filter(function (e) { return e.status === 'blocked'; }).length;
    var todo = dispatch.filter(function (e) { return e.status === 'todo'; }).length;
    var done = dispatch.filter(function (e) { return e.status === 'done'; }).length;
    root.innerHTML = '<div class="hb-wrap">'
      + '<div class="hb-head"><div><div class="hb-sub">人生總部 · 一份大腦</div><h2>共同大腦</h2></div>'
      + '<button type="button" class="hb-btn" data-hb-refresh>重新整理</button></div>'
      + '<div class="hb-sub">派工：待接 ' + todo + ' 件 · 進行中 ' + doing + ' 件 · 卡住 ' + blocked + ' 件 · 待你拍板 ' + pending + ' 件 · 已完成 ' + done + ' 件</div>'
      + agentStripHtml()
      + '<div class="hb-zones" role="group" aria-label="大腦分區">' + ZONES.map(function (z) {
          return '<button type="button" data-hb-zone="' + z[0] + '" aria-pressed="' + (zone === z[0]) + '">' + z[1] + '</button>';
        }).join('') + '</div>'
      + (notice ? '<div class="hb-notice" role="status">' + esc(notice) + '</div>' : '')
      + boardHtml()
      + '<section class="hb-card"><h3>開卡派工</h3><div class="hb-form">'
      + '<label>任務標題<input data-hb-dtitle maxlength="120" placeholder="例如：整理本週生活清單"></label>'
      + '<label>或派到現有卡 TQ 編號<input data-hb-dnumber inputmode="numeric" placeholder="例如：269（填了就不新建卡）"></label>'
      + '<label>派給<select data-hb-dassignee><option value="gpt">GPT（生活）</option><option value="codex">Codex（編程）</option><option value="gemini">Gemini（編程）</option><option value="zhuge">諸葛亮（總管）</option></select></label>'
      + '<label>分區<select data-hb-dzone><option value="common">共同</option><option value="work">工作</option><option value="life">生活</option><option value="creative">創意</option><option value="code">編程</option></select></label>'
      + '<label class="wide">任務說明<textarea data-hb-dbody maxlength="8000" placeholder="要做什麼、完成標準、證據放哪；不要放帳密金鑰。家人區不派給 AI"></textarea></label>'
      + '<div class="hb-sub wide">卡只有一張：新建會進原生看板（舵台輿圖專案），填 TQ 編號則派到現有卡。原生看板拖卡、這裡看進度，是同一張。</div>'
      + '<button type="button" class="hb-btn hb-primary wide" data-hb-dispatch>開卡派工</button></div></section>'
      + (loading ? '<div class="hb-card hb-empty">讀取中…</div>'
        : entries.length ? entries.map(function (e) {
            return '<article class="hb-card"><h3>' + esc(e.title) + '</h3><div class="hb-meta">'
              + '<span class="hb-pill">' + esc(KINDS[e.kind] || e.kind) + '</span>'
              + '<span class="hb-pill' + (e.status === 'pending_decision' ? ' hb-pending' : '') + '">' + esc(STATUS[e.status] || e.status) + '</span>'
              + (e.assignee ? '<span class="hb-pill">負責：' + esc(ACTORS[e.assignee] || e.assignee) + '</span>' : '')
              + '<span>更新：' + esc(ACTORS[e.updated_by] || e.updated_by || '') + '</span></div>'
              + (e.body ? '<div class="hb-body">' + esc(e.body) + '</div>' : '')
              + '<div class="hb-actions"><button type="button" class="hb-btn" data-hb-edit="' + esc(e.id) + '">修正這筆</button>'
              + '<button type="button" class="hb-btn" data-hb-forget="' + esc(e.id) + '">忘掉這筆</button></div></article>';
          }).join('')
        : '<div class="hb-card hb-empty">這一區還沒有內容。用下面表單記第一筆，之後各 AI 開工前先讀這裡。</div>')
      + '<section class="hb-card"><h3>記一筆</h3><div class="hb-form">'
      + '<label>標題<input data-hb-title maxlength="120" placeholder="例如：共同大腦地基" value="' + esc(editing ? editing.title : '') + '"></label>'
      + '<label>類型<select data-hb-kind>' + Object.keys(KINDS).map(function (k) { return '<option value="' + k + '"' + (editing && editing.kind === k ? ' selected' : '') + '>' + KINDS[k] + '</option>'; }).join('') + '</select></label>'
      + '<label>狀態<select data-hb-status>' + Object.keys(STATUS).map(function (k) { return '<option value="' + k + '"' + (editing && editing.status === k ? ' selected' : '') + '>' + STATUS[k] + '</option>'; }).join('') + '</select></label>'
      + '<label>負責<select data-hb-assignee><option value="">未指派</option>' + Object.keys(ACTORS).map(function (k) { return '<option value="' + k + '">' + ACTORS[k] + '</option>'; }).join('') + '</select></label>'
      + '<label class="wide">內容<textarea data-hb-body maxlength="8000" placeholder="目標、決策、進度或卡在哪；不要放帳密金鑰">' + esc(editing ? editing.body || '' : '') + '</textarea></label>'
      + "<button type=\"button\" class=\"hb-btn hb-primary wide\" data-hb-save>" + (editing ? '儲存修正' : '儲存到共同大腦') + "</button>" + (editing ? '<button type="button" class="hb-btn wide" data-hb-cancel-edit>取消修正</button>' : '') + "</div></section>"
      + '<section class="hb-card"><h3>AI 鑰匙</h3><div class="hb-sub">每個 AI 一把專屬鑰匙，只能進自己的區；家人區不給任何 AI。鑰匙只顯示一次，請放進該 AI 的安全設定，不要貼聊天。</div>'
      + '<div class="hb-zones" style="margin-top:12px">'
      + '<button type="button" data-hb-agent="gpt">產生 GPT 鑰匙</button>'
      + '<button type="button" data-hb-agent="codex">產生 Codex 鑰匙</button>'
      + '<button type="button" data-hb-agent="gemini">產生 Gemini 鑰匙</button></div>'
      + (newKey ? '<div class="hb-key" data-hb-newkey>' + esc(newKey) + '</div>' : '')
      + (agents.length ? '<div class="hb-meta" style="margin-top:12px">' + agents.map(function (a) {
          return '<span class="hb-pill">' + esc(ACTORS[a.agent] || a.agent) + '：' + (a.enabled ? '啟用' : '停用') + '（' + esc((a.zones || []).join('、')) + '）</span>';
        }).join('') + '</div>' : '<div class="hb-sub" style="margin-top:12px">尚未產生任何 AI 鑰匙。</div>')
      + '<details style="margin-top:12px"><summary style="cursor:pointer;min-height:44px;display:flex;align-items:center">怎麼把 AI 接上？（一步一步）</summary>'
      + '<div class="hb-body">1. 上面按「產生某 AI 鑰匙」，複製只顯示一次的鑰匙。\n2. 到該 AI 的安全設定／自訂指令，把鑰匙放進它自己的設定（不要貼聊天、不要截圖）。\n3. 同時貼上下面這段連接說明，讓它開工前先讀大腦、做完回寫待拍板。\n4. 回這裡開卡派工；對方接卡後，狀態列與派工看板就會動。</div>'
      + '<div class="hb-key" data-hb-connect>你是 HELM 共同大腦的一員。開工前先 POST https://lenpbbhwxyyfwgvjcozf.supabase.co/functions/v1/helm-brain-gateway，標頭 x-helm-agent-key 放你的專屬鑰匙，內容 {"action":"inbox","payload":{}} 看派給你的卡，{"action":"read","payload":{"zone":"common"}} 讀共同理念與進度。接卡用 claim、回報進度用 report、交成果用 deliver（成果先待艦長拍板，不能自己標完成）、卡住用 ask。只能進鑰匙允許的分區；家人區與帳密金鑰永遠不碰。</div>'
      + '<div class="hb-actions"><button type="button" class="hb-btn" data-hb-copy-connect>複製連接說明</button></div></details>'
      + '</section></div>';
    root.querySelector('[data-hb-refresh]').addEventListener('click', load);
    root.querySelectorAll('[data-hb-zone]').forEach(function (b) {
      b.addEventListener('click', function () { zone = b.getAttribute('data-hb-zone'); load(); });
    });
    root.querySelector('[data-hb-save]').addEventListener('click', save);
    root.querySelector('[data-hb-dispatch]').addEventListener('click', dispatchCard);
    root.querySelectorAll('[data-hb-accept]').forEach(function (b) {
      b.addEventListener('click', function () { decide(b.getAttribute('data-hb-accept'), 'accept', b.getAttribute('data-hb-rev')); });
    });
    root.querySelectorAll('[data-hb-reject]').forEach(function (b) {
      b.addEventListener('click', function () { decide(b.getAttribute('data-hb-reject'), 'reject', b.getAttribute('data-hb-rev')); });
    });
    root.querySelectorAll('[data-hb-drag]').forEach(function (h) {
      h.addEventListener('pointerdown', function (ev) { startDrag(ev, h.getAttribute('data-hb-drag')); });
    });
    root.querySelectorAll('[data-hb-edit]').forEach(function (b) {
      b.addEventListener('click', function () { editing = entries.find(function (e) { return String(e.id) === b.getAttribute('data-hb-edit'); }) || null; render(); var t = root.querySelector('[data-hb-title]'); if (t) { t.scrollIntoView({ block: 'center' }); t.focus(); } });
    });
    root.querySelectorAll('[data-hb-forget]').forEach(function (b) {
      b.addEventListener('click', function () { forgetEntry(b.getAttribute('data-hb-forget')); });
    });
    var cancelEdit = root.querySelector('[data-hb-cancel-edit]');
    if (cancelEdit) cancelEdit.addEventListener('click', function () { editing = null; render(); });
    var copyBtn = root.querySelector('[data-hb-copy-connect]');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var text = root.querySelector('[data-hb-connect]').textContent;
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { notice = '連接說明已複製 ✓ 鑰匙請另外放進該 AI 的安全設定。'; render(); });
    });
    root.querySelectorAll('[data-hb-agent]').forEach(function (b) {
      b.addEventListener('click', function () { makeAgent(b.getAttribute('data-hb-agent')); });
    });
  }
  async function load() {
    var b = bridge(); if (!b || loading) return;
    loading = true; render();
    try {
      var data = await b.rpc('helm_brain_list_v1', { p_zone: zone });
      entries = (data && data.entries) || [];
      dispatch = (data && data.dispatch) || [];
      agents = (data && data.agents) || [];
      notice = '';
    } catch (e) {
      entries = []; agents = []; dispatch = [];
      notice = '讀不到共同大腦：' + (e && e.message ? e.message : '請稍後再試') + '。沒有更動任何資料。';
    }
    loading = false; render();
  }
  async function save() {
    var b = bridge(); if (!b || !root) return;
    var title = root.querySelector('[data-hb-title]').value.trim();
    if (!title) { notice = '先寫標題再儲存。'; render(); return; }
    var payload = {
      zone: zone, title: title,
      kind: root.querySelector('[data-hb-kind]').value,
      status: root.querySelector('[data-hb-status]').value,
      assignee: root.querySelector('[data-hb-assignee]').value || null,
      body: root.querySelector('[data-hb-body]').value.trim()
    };
    if (editing) { payload.id = editing.id; payload.revision = editing.revision; }
    try {
      await b.rpc('helm_brain_upsert_v1', { p_entry: payload });
      notice = editing ? '修正已儲存，重新讀回確認中。' : '已儲存，重新讀回確認中。'; editing = null;
      await load();
      notice = '已儲存到共同大腦 ✓';
      render();
    } catch (e) {
      notice = '儲存未完成：' + (e && e.message ? e.message : '請稍後再試') + '。輸入還在畫面上，沒有重複送出。';
      render();
    }
  }
  async function forgetEntry(id) {
    var b = bridge(); if (!b) return;
    var e = entries.find(function (x) { return String(x.id) === String(id); });
    if (!e) return;
    if (!window.confirm('忘掉「' + e.title + '」？各 AI 之後讀不到這筆。')) return;
    try {
      await b.rpc('helm_brain_upsert_v1', { p_entry: { id: e.id, revision: e.revision, zone: e.zone, kind: e.kind, title: e.title, body: e.body || '', status: 'archived', assignee: e.assignee || null } });
      if (editing && String(editing.id) === String(id)) editing = null;
      await load(); notice = '已忘掉這筆 ✓'; render();
    } catch (err) { notice = '忘掉未完成：' + (err && err.message ? err.message : '請稍後再試') + '。這筆還在。'; render(); }
  }
  async function dispatchCard() {
    var b = bridge(); if (!b || !root) return;
    var title = root.querySelector('[data-hb-dtitle]').value.trim();
    var number = root.querySelector('[data-hb-dnumber]').value.trim();
    if (!title && !number) { notice = '先寫任務標題，或填現有卡 TQ 編號再派工。'; render(); return; }
    if (number && !/^\d+$/.test(number)) { notice = 'TQ 編號只能填數字。'; render(); return; }
    var payload = {
      title: title,
      issue_number: number || null,
      assignee: root.querySelector('[data-hb-dassignee]').value,
      zone: root.querySelector('[data-hb-dzone]').value,
      body: root.querySelector('[data-hb-dbody]').value.trim()
    };
    try {
      await b.rpc('helm_brain_dispatch_v1', { p_entry: payload });
      notice = '已開卡派給 ' + (ACTORS[payload.assignee] || payload.assignee) + '，重新讀回確認中。';
      await load();
      notice = '已開卡派工 ✓ 對方接卡後會在派工看板回報。';
      render();
    } catch (e) {
      notice = '派工未完成：' + (e && e.message ? e.message : '請稍後再試') + '。輸入還在畫面上，沒有重複送出。';
      render();
    }
  }
  async function moveCard(id, status) {
    var b = bridge(); if (!b) return;
    var card = dispatch.find(function (e) { return String(e.id) === String(id); });
    if (!card || card.status === status) return;
    var from = card.status;
    card.status = status; render(); // 先移動畫面，失敗再讀回還原
    try {
      await b.rpc('helm_brain_move_v1', { p_id: id, p_status: status, p_note: '', p_revision: card.revision != null ? Number(card.revision) : null });
      await load();
      notice = from === 'pending_decision' && status === 'done' ? '已同意完成 ✓'
        : from === 'pending_decision' && status === 'doing' ? '已退回重做，對方會看到。'
        : '已移到「' + (COLUMNS.find(function (c) { return c[0] === status; }) || [])[1] + '」✓';
      render();
    } catch (e) {
      var msg = '移動未完成：' + (e && e.message ? e.message : '請稍後再試') + '。已重新讀回原狀態，拍板沒有存進去。';
      await load(); notice = msg; render();
    }
  }
  function startDrag(ev, id) {
    if (ev.button != null && ev.button !== 0) return;
    var cardEl = root.querySelector('[data-hb-task="' + id + '"]');
    if (!cardEl) return;
    ev.preventDefault();
    var startX = ev.clientX, startY = ev.clientY, ghost = null, target = null;
    function onMove(e2) {
      if (!ghost) {
        if (Math.hypot(e2.clientX - startX, e2.clientY - startY) < 6) return;
        ghost = cardEl.cloneNode(true);
        ghost.className += ' hb-ghost';
        ghost.style.width = cardEl.offsetWidth + 'px';
        document.body.appendChild(ghost);
        cardEl.style.opacity = '.35';
      }
      ghost.style.left = (e2.clientX - 24) + 'px';
      ghost.style.top = (e2.clientY - 24) + 'px';
      var under = document.elementFromPoint(e2.clientX, e2.clientY);
      var col = under && under.closest ? under.closest('[data-hb-col]') : null;
      if (target && target !== col) target.classList.remove('hb-drop');
      target = col;
      if (target) target.classList.add('hb-drop');
    }
    function onUp() {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onUp);
      if (ghost) ghost.remove();
      cardEl.style.opacity = '';
      if (target) { target.classList.remove('hb-drop'); moveCard(id, target.getAttribute('data-hb-col')); }
    }
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onUp);
  }
  async function decide(id, decision, revision) {
    var b = bridge(); if (!b || !root) return;
    var noteEl = root.querySelector('[data-hb-note="' + id + '"]');
    try {
      await b.rpc('helm_brain_decide_v1', {
        p_id: id, p_decision: decision,
        p_note: noteEl ? noteEl.value.trim() : '',
        p_revision: revision ? Number(revision) : null
      });
      await load();
      notice = decision === 'accept' ? '已同意完成 ✓' : '已退回重做，對方會看到你的備註。';
      render();
    } catch (e) {
      notice = '拍板未完成：' + (e && e.message ? e.message : '請稍後再試') + '。';
      render();
    }
  }
  async function sha256Hex(text) {
    var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
  }
  async function makeAgent(agent) {
    var b = bridge(); if (!b) return;
    var scopes = { gpt: ['common', 'work', 'life', 'creative'], codex: ['common', 'work', 'code'], gemini: ['common', 'work', 'code'] };
    var bytes = new Uint8Array(32); crypto.getRandomValues(bytes);
    var key = 'helm_brain_' + agent + '_' + Array.from(bytes).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
    try {
      await b.rpc('helm_brain_agent_admin_v1', { p_action: 'create', p_agent: { agent: agent, zones: scopes[agent], key_hash: await sha256Hex(key) } });
      newKey = key;
      notice = ACTORS[agent] + ' 鑰匙已產生，只顯示這一次；舊鑰匙已自動停用。';
      await load();
      newKey = key; render();
    } catch (e) {
      newKey = '';
      notice = '鑰匙產生未完成：' + (e && e.message ? e.message : '請稍後再試');
      render();
    }
  }
  function open() {
    if (!enabled()) return;
    ensureStyle();
    var backdrop = document.querySelector('button.helm-backdrop');
    if (backdrop && backdrop.getBoundingClientRect().width > 0) backdrop.click();
    if (root && root.isConnected) return;
    root = document.createElement('div');
    root.id = 'helm-brain-page';
    if (!mountPage()) { root.remove(); root = null; return; }
    watchMount();
    var toggle = document.querySelector('button.tf-nav-toggle');
    if (window.innerWidth > 980 && toggle && toggle.getAttribute('aria-expanded') === 'false') toggle.click();
    document.addEventListener('click', closeOnNav, true);
    render(); load();
  }
  function ensureNav() {
    var aside = document.querySelector('aside.tf-nav');
    if (!aside) return;
    var btn = document.getElementById('helm-brain-nav');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'helm-brain-nav';
      btn.className = 'helm-fn';
      btn.type = 'button';
      btn.setAttribute('data-helm-feature', 'brain');
      btn.textContent = '共同大腦';
      btn.dataset.helmNavKey = 'brain';
      btn.addEventListener('click', function (e) {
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
  observeBox('brain-nav', document.documentElement, function () {
    if (navFrame !== null) return;
    navFrame = requestAnimationFrame(function () { navFrame = null; ensureNav(); });
  }, { childList: true, subtree: true });
  window.addEventListener('helm-explicit-feature-gate', ensureNav);
  window.__helmBrain = { ensureNav: ensureNav, close: close, open: open };
})();
