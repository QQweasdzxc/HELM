/* HELM 共用骨架（融合第 1 批建立、第 3 批監看支援多 target，2026-12-25）
   功能清單單一來源＋監看/掛載註冊表。行為不變：本檔不改權限、同步、資料邏輯，
   只提供唯一清單與註冊規矩；各箱融合時改登記到這裡並刪自己的監看/定時重跑。
   規矩：每箱只登記「畫面出現時掛載、離開時卸載」；監看回呼以 rAF 合併，
   背景刷新間隔只有一個（HelmRefresh / helm_sync_interval_min，預設 3 分鐘），
   不清輸入、不搶焦點、不跳捲動（忙碌判斷沿用 HelmRefresh.busy）。 */
(function (root) {
  'use strict';
  if (root.HelmCore) return;

  /* 9 個箱子（照左欄序、名稱照畫面）＋小水手（9 箱外家人功能區）。
     switchId 對應艦長大小事功能開關 feature_id；null＝管理入口本身。 */
  var FEATURES = [
    { key: 'projects',  name: '專案',       icon: '◇', switchId: 'projects',  match: ['全部任務', '專案'] },
    { key: 'directory', name: '同舟名錄',   icon: '⚓', switchId: 'directory', match: ['同舟名錄'] },
    { key: 'worklog',   name: '航行日誌',   icon: '▦', switchId: 'worklog',   match: ['航行日誌', '工時與日曆', '航行設定'] },
    { key: 'vendors',   name: '千帆名錄',   icon: '⛵', switchId: 'vendors',   match: ['千帆名錄'] },
    { key: 'sea',       name: '海門望潮',   icon: '◈', switchId: 'investment', match: ['海門望潮'] },
    { key: 'skyeye',    name: '天眼鑑庫',   icon: '▣', switchId: 'skyeye',    match: ['天眼鑑庫'] },
    { key: 'sikuo',     name: '司庫總賬',   icon: '＄', switchId: null,        match: ['司庫總賬'] },
    { key: 'shortcuts', name: '空橋',       icon: '⧉', switchId: 'shortcuts', match: ['空橋', '捷徑'] },
    { key: 'harbor',    name: '靠港與船員', icon: '⚙', switchId: null,        match: ['艦長大小事', '靠港與船員'] },
    { key: 'sailor',    name: '小水手',     icon: '⛵', switchId: 'sailor',    match: ['小水手'], extra: true },
    { key: 'skyeyes',   name: '光明之眼',   icon: '△', switchId: 'skyeyes',   match: ['光明之眼', '上帝之眼'], extra: true }
  ];
  var byKey = {};
  FEATURES.forEach(function (f) { byKey[f.key] = f; Object.freeze(f.match); Object.freeze(f); });

  /* 監看註冊表：同 key 重複登記先卸載舊的；回呼 rAF 合併，避免每次 DOM 變動整套重跑。 */
  var observers = new Map();
  function observe(key, target, callback, options) {
    unobserve(key);
    var queued = false, records = [], frame = null, disposed = false;
    var mo = new MutationObserver(function (rs) {
      records.push.apply(records, rs);
      if (queued) return;
      queued = true;
      frame = root.requestAnimationFrame(function () {
        frame = null;
        queued = false;
        var batch = records; records = [];
        /* 已卸載就不再回呼:離開頁面後排隊中的回呼若照跑,會把已關閉的頁面重掛回來。 */
        if (disposed) return;
        try { callback(batch); } catch (e) { /* 單箱錯誤不拖垮其他箱 */ }
      });
    });
    (Array.isArray(target) ? target : [target]).forEach(function (t) {
      if (t) mo.observe(t, options || { childList: true, subtree: true });
    });
    observers.set(key, { mo: mo, dispose: function () {
      disposed = true;
      if (frame !== null) root.cancelAnimationFrame(frame);
      frame = null; queued = false; records = [];
    } });
    return function () { unobserve(key); };
  }
  function unobserve(key) {
    var entry = observers.get(key);
    if (entry) { entry.dispose(); entry.mo.disconnect(); observers.delete(key); }
  }

  /* 掛載註冊表：每箱登記 mount/unmount，離開頁面呼叫 unmount 清監看與定時。 */
  var mounts = new Map();
  function register(key, hooks) {
    if (mounts.has(key)) unregister(key);
    mounts.set(key, hooks || {});
    if (hooks && hooks.mount) hooks.mount();
    return function () { unregister(key); };
  }
  function unregister(key) {
    var hooks = mounts.get(key);
    if (!hooks) return;
    mounts.delete(key);
    unobserve(key);
    if (hooks.unmount) { try { hooks.unmount(); } catch (e) {} }
  }

  /* 刷新門面：間隔與忙碌判斷只有 HelmRefresh 一份；未載入時讀同一設定鍵。 */
  function intervalMin() {
    if (root.HelmRefresh) return root.HelmRefresh.intervalMin();
    try {
      var v = parseFloat(root.localStorage.getItem('helm_sync_interval_min'));
      if (v >= 1 && v <= 60) return v;
    } catch (e) {}
    return 3;
  }
  function busy() { return root.HelmRefresh ? root.HelmRefresh.busy() : false; }

  root.HelmCore = Object.freeze({
    features: Object.freeze(FEATURES.slice()),
    boxes: Object.freeze(FEATURES.filter(function (f) { return !f.extra; })),
    feature: function (key) { return byKey[key] || null; },
    observe: observe,
    unobserve: unobserve,
    register: register,
    unregister: unregister,
    registered: function () { return Array.from(mounts.keys()); },
    observing: function () { return Array.from(observers.keys()); },
    intervalMin: intervalMin,
    busy: busy
  });
})(window);
