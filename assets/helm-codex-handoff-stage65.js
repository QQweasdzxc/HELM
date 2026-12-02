/* HELM stage65 - 「交給 Codex」任務卡按鈕
   在任務詳情對話框的動作列加入按鈕：複製任務包（含 helm-task-id 標記）並開啟 Codex 雲端新任務頁。
   純前端、不寫 DB、不含金鑰。 */
(function () {
  'use strict';
  var BTN_ID = 'helm-codex-handoff-btn';
  var CODEX_URL = 'https://chatgpt.com/codex';

  function findActionsHost() {
    return document.querySelector('.detail-primary-actions');
  }

  function getTq() {
    var b = document.querySelector('button.detail-copy-action[title]');
    if (!b) return null;
    var m = /TQ-\d+/.exec(b.getAttribute('title') || '');
    return m ? m[0] : null;
  }

  function getTitle() {
    var t = document.querySelector('.issue-title-input');
    return t ? String(t.value || '').trim() : '';
  }

  function getDesc() {
    var d = document.querySelector('.issue-description-read');
    var txt = d ? d.innerText : '';
    if (!txt) {
      var pm = document.querySelector('.issue-editor .ProseMirror');
      txt = pm ? pm.innerText : '';
    }
    return String(txt || '').replace(/\n{3,}/g, '\n\n').trim();
  }

  function buildPackage() {
    var tq = getTq() || 'TQ-?';
    var lines = [];
    lines.push('【HELM 任務 ' + tq + '】');
    lines.push('');
    lines.push('標題：' + getTitle());
    lines.push('');
    var desc = getDesc();
    if (desc) {
      lines.push('內容：');
      lines.push(desc);
      lines.push('');
    }
    lines.push('———');
    lines.push('請在 GitHub repo QQweasdzxc/HELM 上完成這個任務，完成後開 PR，不要直接推上 main。');
    lines.push('PR 說明裡請原樣保留下面這行標記（HELM 回寫狀態用）：');
    lines.push('<!-- helm-task-id:' + tq + ' -->');
    return lines.join('\n');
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
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 2600);
  }

  function onHandoffClick() {
    var pkg = buildPackage();
    window.open(CODEX_URL, '_blank');
    var settled = false;
    function ok() {
      if (settled) return; settled = true;
      toast('已複製任務包，到 Codex 貼上後按確認即可');
    }
    function fail() {
      if (settled) return; settled = true;
      window.prompt('自動複製失敗，請手動複製以下任務包內容：', pkg);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(pkg).then(ok, fail);
      setTimeout(function () { if (!settled && document.hasFocus()) fail(); }, 2000);
    } else {
      fail();
    }
  }

  function inject() {
    var host = findActionsHost();
    if (!host || host.querySelector('#' + BTN_ID)) return;
    var b = document.createElement('button');
    b.id = BTN_ID;
    b.type = 'button';
    b.className = 'detail-copy-action helm-codex-handoff';
    b.title = '複製任務包並開啟 Codex 雲端新任務';
    b.textContent = '⇢ 交給 Codex';
    b.addEventListener('click', onHandoffClick);
    host.appendChild(b);
  }

  var mo = new MutationObserver(function () { inject(); });
  mo.observe(document.body, { childList: true, subtree: true });
  inject();
})();
