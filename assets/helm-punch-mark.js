/* HELM ECP 上班打卡小符號(2026-12-22):平日 08:28 唯讀查 ECP 出勤打卡,
   有上班卡的日子在航行日誌日曆日期格右上角顯示小 ⚓,滑過看打卡時間。
   資料只讀本人 helm_ecp_punch_days_v1;沒打卡不顯示、不打斷前台。 */
(function () {
  if (window.__helmPunchMark) return; window.__helmPunchMark = 1;
  var marks = {}; // 'YYYY-MM-DD' -> 'HH:MM'
  var loaded = false;

  function bridge() { return window.__helmAccessBridge || null; }
  function load() {
    var b = bridge(); if (!b) return;
    b.rpc('helm_ecp_punch_days_v1', {}).then(function (rows) {
      marks = {};
      (rows || []).forEach(function (r) {
        if (r && r.work_date && r.morning_at) marks[String(r.work_date).slice(0, 10)] = r.morning_at;
      });
      loaded = true; paint();
    }).catch(function () { /* 未登入/未開通就安靜不顯示 */ });
  }
  function paint() {
    if (!loaded) return;
    var cells = document.querySelectorAll('button[data-date]');
    for (var i = 0; i < cells.length; i++) {
      var cell = cells[i];
      var date = (cell.getAttribute('data-date') || '').slice(0, 10);
      var at = marks[date];
      var badge = cell.querySelector(':scope > .helm-punch-mark');
      if (at && !badge) {
        if (getComputedStyle(cell).position === 'static') cell.style.position = 'relative';
        badge = document.createElement('span');
        badge.className = 'helm-punch-mark';
        badge.textContent = '⚓︎';
        badge.title = '上班卡 ' + at;
        badge.setAttribute('aria-label', '已打上班卡 ' + at);
        badge.style.cssText = 'position:absolute;top:2px;right:2px;font-size:12px;line-height:1;pointer-events:none;opacity:1;color:var(--helm-log-punch);z-index:2;text-shadow:0 0 2px rgba(255,255,255,.8);';
        cell.appendChild(badge);
      } else if (at && badge) {
        badge.title = '上班卡 ' + at; badge.textContent = '⚓︎';
      } else if (!at && badge) {
        badge.remove();
      }
    }
  }
  /* 融合第5批:監看登記 HelmCore 註冊表(同key先卸載、rAF合併),core缺席退回原生。 */
  function observeBox(key, targets, cb, opts) {
    if (window.HelmCore) return window.HelmCore.observe(key, targets, cb, opts);
    var mo = new MutationObserver(cb);
    (Array.isArray(targets) ? targets : [targets]).forEach(function (t) { if (t) mo.observe(t, opts || { childList: true, subtree: true }); });
    return function () { mo.disconnect(); };
  }
  observeBox('log-punch', document.documentElement, function () { paint(); }, { childList: true, subtree: true });
  load();
  /* 橋接/登入可能晚於本檔就緒:沒載到就每 3 秒重試,載到後每 5 分鐘刷新,
     不要等 5 分鐘才出現小錨(2026-12-22 實機看不到) */
  setInterval(function () { if (!loaded) load(); }, 3000);
  setInterval(load, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
})();
