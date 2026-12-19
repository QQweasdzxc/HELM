/* HELM 偏好設定單一入口:public.helm_ui_prefs(本人列,RLS owner only)讀寫收斂於此。
   資料跟帳號:一律以目前登入帳號的列為準,互不可見。
   用法:
     HelmPrefs.session()            -> {t, u} | null(登入狀態,已驗 exp)
     HelmPrefs.get(prefKey, opts?)  -> Promise<value|null>(無此列回 null)
     HelmPrefs.set(prefKey, value, opts?) -> Promise<讀回的 value>
        寫入後自動讀回核對(深比對),不一致視為失敗,不假裝成功。
     opts: { session: 呼叫當下綁定的登入狀態(預設 session()),
             label:   失敗提示用的中文名稱(例「導航順序」),
             notify:  失敗是否顯示常駐提示(set 預設 true、get 預設 false) }
   同帳號同 pref_key 的讀寫排隊序列化,不會交錯寫入或讀到半成品。
   失敗:派發 window 事件 'helm-prefs-error'(detail {key, op, message, status}),
         並顯示繁中常駐提示(不搶焦點、不重整;同 key 後續成功自動清除,可手動關閉)。
   成功寫入:派發 'helm-prefs-synced'(detail {key})。
   本機 localStorage 快取/離線備援仍由各呼叫端自己管,本入口只管伺服器端。 */
(function () {
  'use strict';
  if (window.HelmPrefs) return;
  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';

  function session() {
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return null;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (typeof p.sub !== 'string' || !p.sub || !p.exp || p.exp * 1e3 <= Date.now()) return null;
      return { t: s.access_token, u: p.sub };
    } catch (e) { return null; }
  }

  /* 深比對用:物件鍵排序後序列化,避免鍵序不同誤判讀回不一致 */
  function canon(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    return '{' + Object.keys(v).sort().map(function (k) {
      return JSON.stringify(k) + ':' + canon(v[k]);
    }).join(',') + '}';
  }

  function prefError(message, status) {
    var e = new Error(message);
    e.helmPrefs = true;
    if (status) e.status = status;
    return e;
  }
  function describe(err, op) {
    if (err && err.helmPrefs) return err.message;
    if (err && typeof err.status === 'number') {
      if (err.status === 401 || err.status === 403) return '登入狀態失效，請重新登入後再試';
      return '伺服器回應異常（HTTP ' + err.status + '）';
    }
    return '連線失敗（可能離線或網路不穩）';
  }

  function emit(name, detail) {
    try {
      var ev;
      if (typeof CustomEvent === 'function') ev = new CustomEvent(name, { detail: detail });
      else { ev = document.createEvent('CustomEvent'); ev.initCustomEvent(name, false, false, detail); }
      window.dispatchEvent(ev);
    } catch (e) {}
  }

  /* ---- 常駐提示:同 key+op 一條,成功自動清除,不自動消失、不搶焦點 ---- */
  var notices = {}; // key|op -> element
  function noticeBox() {
    var box = document.getElementById('helm-prefs-notice');
    if (box) return box;
    box = document.createElement('div');
    box.id = 'helm-prefs-notice';
    box.setAttribute('role', 'alert');
    box.style.cssText = 'position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));'
      + 'transform:translateX(-50%);z-index:2147483000;display:flex;flex-direction:column;gap:8px;'
      + 'width:min(92vw,480px);pointer-events:none;';
    (document.body || document.documentElement).appendChild(box);
    return box;
  }
  function showNotice(id, text) {
    try {
      if (!document.body) return;
      clearNotice(id);
      var el = document.createElement('div');
      el.style.cssText = 'pointer-events:auto;display:flex;align-items:flex-start;gap:10px;'
        + 'background:#3a2b12;color:#ffe9c4;border:1px solid rgba(255,201,102,.55);border-radius:12px;'
        + 'padding:12px 14px;font-size:14px;line-height:1.5;box-shadow:0 8px 28px rgba(0,0,0,.35);';
      var msg = document.createElement('span');
      msg.style.flex = '1';
      msg.textContent = text;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = '關閉';
      btn.setAttribute('aria-label', '關閉提示');
      btn.style.cssText = 'flex:0 0 auto;min-height:44px;padding:0 10px;border:0;border-radius:8px;'
        + 'background:rgba(255,233,196,.16);color:inherit;font-size:14px;cursor:pointer;';
      btn.addEventListener('click', function () { clearNotice(id); });
      el.appendChild(msg);
      el.appendChild(btn);
      noticeBox().appendChild(el);
      notices[id] = el;
    } catch (e) {}
  }
  function clearNotice(id) {
    var el = notices[id];
    if (el && el.parentNode) el.parentNode.removeChild(el);
    delete notices[id];
  }

  function fail(key, op, opts, err) {
    var message = describe(err, op);
    emit('helm-prefs-error', { key: key, op: op, message: message, status: (err && err.status) || null });
    var notify = opts && typeof opts.notify === 'boolean' ? opts.notify : op === 'set';
    /* 未登入不是同步失敗,不跳提示打擾登入畫面 */
    if (notify && !(err && err.noSession)) {
      var label = (opts && opts.label) || '偏好設定';
      showNotice(key + '|' + op,
        label + (op === 'set' ? '同步失敗：' : '讀取失敗：') + message
        + '。本機設定已保留，恢復後會再同步。');
    }
    return prefError(message, err && err.status);
  }

  /* ---- 同帳號同 key 佇列序列化 ---- */
  var queues = {};
  function enqueue(qkey, task) {
    var prev = queues[qkey] || Promise.resolve();
    var run = prev.then(task, task);
    var tail = run.then(function () {}, function () {});
    queues[qkey] = tail;
    tail.then(function () { if (queues[qkey] === tail) delete queues[qkey]; });
    return run;
  }

  function rawGet(sess, key) {
    var url = SUPA + '/rest/v1/helm_ui_prefs?pref_key=eq.' + encodeURIComponent(key)
      + '&user_id=eq.' + encodeURIComponent(sess.u) + '&select=value';
    return fetch(url, { headers: { apikey: ANON, Authorization: 'Bearer ' + sess.t } })
      .then(function (r) {
        if (!r.ok) { var e = new Error('http ' + r.status); e.status = r.status; throw e; }
        return r.json();
      })
      .then(function (rows) { return rows && rows[0] ? rows[0].value : null; });
  }
  function rawSet(sess, key, value) {
    return fetch(SUPA + '/rest/v1/helm_ui_prefs', {
      method: 'POST',
      headers: {
        apikey: ANON, Authorization: 'Bearer ' + sess.t,
        'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({ user_id: sess.u, pref_key: key, value: value, updated_at: new Date().toISOString() })
    }).then(function (r) {
      if (!r.ok) { var e = new Error('http ' + r.status); e.status = r.status; throw e; }
      return null;
    });
  }

  function resolveSession(opts) {
    var sess = (opts && opts.session) || session();
    if (!sess || !sess.t || !sess.u) {
      var e = prefError('尚未登入');
      e.noSession = true;
      throw e;
    }
    return sess;
  }

  function get(key, opts) {
    opts = opts || {};
    var sess;
    try { sess = resolveSession(opts); } catch (e) { return Promise.reject(fail(key, 'get', opts, e)); }
    return enqueue(sess.u + '|' + key, function () { return rawGet(sess, key); })
      .then(function (value) { clearNotice(key + '|get'); return value; })
      .catch(function (err) { throw fail(key, 'get', opts, err); });
  }

  function set(key, value, opts) {
    opts = opts || {};
    var sess;
    try { sess = resolveSession(opts); } catch (e) { return Promise.reject(fail(key, 'set', opts, e)); }
    return enqueue(sess.u + '|' + key, function () {
      return rawSet(sess, key, value)
        .then(function () { return rawGet(sess, key); }) // 寫後讀回確認
        .then(function (back) {
          if (canon(back) !== canon(value)) {
            throw prefError('寫入後讀回不一致，尚未確認同步成功');
          }
          return back;
        });
    }).then(function (back) {
      clearNotice(key + '|set');
      emit('helm-prefs-synced', { key: key });
      return back;
    }).catch(function (err) { throw fail(key, 'set', opts, err); });
  }

  window.HelmPrefs = { session: session, get: get, set: set, version: 1 };
})();
