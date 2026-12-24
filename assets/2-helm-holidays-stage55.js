/* HELM 台灣行事曆 (stage55). Feeds 人事行政總處 holiday data into the worklog month grid
   via window.__helmHolidayClass / __helmHolidayNote hooks (patched into the bundle).
   Source: edge function tw-holidays (data.gov.tw dataset 14718, 政府資料開放授權條款第1版). */
(function () {
  if (window.__helmHolidays) return; window.__helmHolidays = 1;
  var FN = 'https://lenpbbhwxyyfwgvjcozf.supabase.co/functions/v1/tw-holidays';
  var byDate = {};           // 'YYYY-MM-DD' -> {is_off, note, weekday}
  var yearState = {};        // 2026 -> 'loading' | 'ready' | 'error'
  var OFFICIAL = 'https://www.dgpa.gov.tw/typh/daily/nds.html';

  function cacheKey(y){ return 'helm.holidays.v1:' + y; }
  function loadCache(y){
    try {
      var v = JSON.parse(localStorage.getItem(cacheKey(y)) || 'null');
      if (v && v.days && Date.now() - v.fetched < 86400000) {
        v.days.forEach(function(d){ byDate[d.date] = d; });
        yearState[y] = 'ready';
        return true;
      }
    } catch (e) {}
    return false;
  }
  function nudge(){
    try { window.dispatchEvent(new Event('resize')); } catch (e) {}
  }
  function ensureYear(y){
    y = Number(y);
    if (!y || yearState[y]) return;
    if (loadCache(y)) { nudge(); return; }
    yearState[y] = 'loading';
    fetch(FN + '?year=' + y).then(function(r){
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function(j){
      (j.days || []).forEach(function(d){ byDate[d.date] = d; });
      yearState[y] = 'ready';
      try { localStorage.setItem(cacheKey(y), JSON.stringify({fetched: Date.now(), days: j.days || []})); } catch (e) {}
      nudge();
    }).catch(function(){
      yearState[y] = 'error';
      setTimeout(function(){ if (yearState[y] === 'error') yearState[y] = null; }, 60000);
    });
  }
  function lookup(dateStr){
    var d = byDate[dateStr];
    if (!d) {
      var y = dateStr && dateStr.slice(0, 4);
      if (y) { ensureYear(y); }
      return null;
    }
    return d;
  }

  window.__helmHolidayClass = function (dateStr) {
    var d = lookup(dateStr);
    if (!d) return '';
    if (d.is_off && d.note) return ' hw-holiday';
    if (!d.is_off && (d.weekday === '六' || d.weekday === '日')) return ' hw-makeup';
    return '';
  };
  window.__helmHolidayNote = function (dateStr) {
    var d = lookup(dateStr);
    if (d && d.note) return ' ' + d.note;
    return '';
  };

  // 給月曆圖例與官方連結用的資訊
  window.__helmHolidayLegend = { official: OFFICIAL, source: '人事行政總處 政府行政機關辦公日曆表' };

  // 樣式
  var st = document.createElement('style');
  st.textContent =
    '.hw-monthgrid button.hw-holiday b{color:var(--helm-log-holiday-strong)}' +
    '.hw-monthgrid button.hw-holiday{color:var(--helm-log-holiday);font-size:9px;white-space:normal;line-height:1.1}' +
    '.hw-monthgrid button.hw-makeup b{color:var(--helm-log-makeup-strong)}' +
    '.hw-monthgrid button.hw-makeup{color:var(--helm-log-makeup);font-size:9px;white-space:normal;line-height:1.1}';
  (document.head || document.documentElement).appendChild(st);

  // 預抓今年（台灣時間）
  try {
    var twY = new Date(new Date().toLocaleString('en-US', {timeZone: 'Asia/Taipei'})).getFullYear();
    ensureYear(twY);
  } catch (e) {}
})();
