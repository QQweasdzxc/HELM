/* 清掉本機佇列中被伺服器退回（rejected）的學習事件：已記過或不符條件，不再重送，也不再顯示「有 N 筆未列入統計」。
   只動本機 localStorage，不碰伺服器與工時資料。 */
(function () {
  var P = 'helm.worklog.metrics.v1:';
  function isMetric(k) { return typeof k === 'string' && k.indexOf(P) === 0 && k.indexOf(':event:') > 0; }
  function purge() {
    try {
      var del = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!isMetric(k)) continue;
        try { var o = JSON.parse(localStorage.getItem(k)); if (o && o.rejected) del.push(k); } catch (e) {}
      }
      del.forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) {}
  }
  var orig = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (this === window.localStorage && isMetric(k)) {
      try { var o = JSON.parse(v); if (o && o.rejected) return this.removeItem(k); } catch (e) {}
    }
    return orig.apply(this, arguments);
  };
  purge();
})();
