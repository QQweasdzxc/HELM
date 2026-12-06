/* HELM settings page (stage82).
   - Renames the nav item and page title 「工時與日曆」 to 「航行日誌」 (display only).
   - Adds a 「航行設定」 sub item under 「航行日誌」 (opens when 航行日誌 is clicked) that opens the settings page in the content area.
   - 職務: saved in public.helm_ui_prefs (pref_key "settings-roles"), owner row only.
   - ECP 設定: 負責人/負責部門 -> user_work_profiles + user_export_settings; 任務 -> user_ecp_tasks;
     「每月自動產生」 switches -> helm_ui_prefs (pref_key "settings-ecp-auto").
   - 知識庫: block shell only in this stage (no data yet).
   Every write is read back from the database before the screen is updated. No polling. */
(function () {
  if (window.__helmSettings) return; window.__helmSettings = 1;
  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  var OLD = '工時與日曆', NEW = '航行日誌';
  var MONTHLY = /^(20\d{2})(0[1-9]|1[0-2])(.+)$/;

  var css = ''
    + 'html.helm-settings-open section.tf-board:not(#helm-settings){display:none !important;}'
    + '#helm-settings{display:none;flex-direction:column;overflow:auto;}'
    + 'html.helm-settings-open #helm-settings{display:flex;flex:1 1 auto;min-width:0;}'
    + '#helm-settings .hs-head{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;}'
    + '#helm-settings .hs-cols{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:12px;align-items:start;margin-top:12px;}'
    + '#helm-settings .hs-col{display:flex;flex-direction:column;gap:12px;min-width:0;}'
    + '@media (max-width:900px){#helm-settings .hs-cols{grid-template-columns:minmax(0,1fr);}}'
    + '#helm-settings .hs-card{border:1px solid color-mix(in srgb,currentColor 28%,transparent);border-radius:8px;padding:11px 12px;min-width:0;}'
    + '#helm-settings h2{margin:0 0 3px;font-size:15px;font-weight:700;}'
    + '#helm-settings .hs-desc{margin:0 0 7px;font-size:11.5px;opacity:.75;line-height:1.45;}'
    + '#helm-settings .hs-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;border:1px solid color-mix(in srgb,currentColor 22%,transparent);border-radius:7px;padding:7px 9px;margin-bottom:6px;}'
    + '#helm-settings .hs-row .hs-grow{flex:1 1 180px;min-width:0;}'
    + '#helm-settings .hs-row b{font-size:13px;}'
    + '#helm-settings .hs-row small{display:block;font-size:11px;opacity:.7;margin-top:2px;}'
    + '#helm-settings .hs-cur{border-color:#f5bd62;}'
    + '#helm-settings .hs-add{display:flex;gap:8px;margin-top:4px;align-items:center;flex-wrap:wrap;}'
    + '#helm-settings .hs-role2{display:block;margin-bottom:6px;border:1px solid color-mix(in srgb,currentColor 22%,transparent);border-radius:7px;padding:7px 9px;}'
    + '#helm-settings .hs-role2 .hs-l1{display:flex;align-items:center;gap:8px;margin-bottom:6px;}'
    + '#helm-settings .hs-role2 .hs-l1 b{flex:0 0 auto;font-size:13px;}'
    + '#helm-settings .hs-role2 .hs-l1 span{flex:1 1 auto;font-size:11px;opacity:.7;}'
    + '#helm-settings .hs-role2 select{width:100%;}'
    + '#helm-settings .hs-add .hs-msg{margin:0;font-size:11px;flex:1 1 auto;}'
    + '#helm-settings .hs-fields{gap:8px;margin-bottom:6px;}'
    + '#helm-settings .hs-add input[type=text]{flex:1 1 120px;min-width:0;}'
    + '#helm-settings input[type=text],#helm-settings select{font:inherit;font-size:13px;padding:6px 8px;border-radius:6px;border:1px solid color-mix(in srgb,currentColor 28%,transparent);background:transparent;color:inherit;min-width:0;}'
    + '#helm-settings select option{color:#111;background:#fff;}'
    + '#helm-settings button{font:inherit;font-size:12px;cursor:pointer;}'
    + '#helm-settings .hs-btn{padding:6px 11px;border-radius:7px;border:1px solid color-mix(in srgb,currentColor 28%,transparent);background:transparent;color:inherit;}'
    + '#helm-settings .hs-btn.hs-go{background:#f5bd62;border-color:#f5bd62;color:#1a1611;font-weight:700;}'
    + '#helm-settings .hs-btn.hs-del{color:#e5736b;border-color:#e5736b66;}'
    + '#helm-settings .hs-btn[disabled]{opacity:.45;cursor:default;}'
    + '#helm-settings .hs-fields{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;}'
    + '#helm-settings .hs-fields label{display:flex;flex-direction:column;gap:4px;font-size:12px;}'
    + '#helm-settings .hs-sw{display:inline-flex;align-items:center;gap:7px;font-size:12px;}'
    + '#helm-settings .hs-sw input{appearance:none;-webkit-appearance:none;width:34px;height:19px;border-radius:10px;background:color-mix(in srgb,currentColor 25%,transparent);position:relative;cursor:pointer;margin:0;transition:background .15s;}'
    + '#helm-settings .hs-sw input::after{content:"";position:absolute;top:2px;left:2px;width:15px;height:15px;border-radius:50%;background:#fff;transition:left .15s;}'
    + '#helm-settings .hs-sw input:checked{background:#f5bd62;}'
    + '#helm-settings .hs-sw input:checked::after{left:17px;}'
    + '#helm-settings .hs-sw input[disabled]{opacity:.45;cursor:default;}'
    + '#helm-settings .hs-msg{font-size:12px;margin:8px 0 0;min-height:16px;}'
    + '#helm-settings .hs-msg.hs-err{color:#e5736b;}'
    + '#helm-settings .hs-msg.hs-ok{color:#4fb98a;}'
    + '#helm-settings .hs-steps{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 10px;font-size:11px;}'
    + '#helm-settings .hs-steps span{border:1px solid color-mix(in srgb,currentColor 22%,transparent);border-radius:14px;padding:3px 9px;opacity:.85;}'
    + '#helm-settings .hs-note{border:1px dashed color-mix(in srgb,currentColor 35%,transparent);border-radius:7px;padding:12px;font-size:12px;line-height:1.6;}'
    + '#helm-settings .hs-card{background:color-mix(in srgb,currentColor 5%,transparent);border-radius:14px;border-color:color-mix(in srgb,currentColor 16%,transparent);padding:16px 18px;box-shadow:0 1px 0 rgba(255,255,255,.03) inset;}'
    + '#helm-settings .hs-col{gap:14px;}'
    + '#helm-settings .hs-cols{gap:14px;}'
    + '#helm-settings h2{font-size:17px;margin:0 0 5px;letter-spacing:.2px;}'
    + '#helm-settings .hs-desc{font-size:12.5px;line-height:1.55;margin:0 0 10px;opacity:.7;}'
    + '#helm-settings .hs-row,#helm-settings .hs-role2{background:color-mix(in srgb,#000 22%,transparent);border-radius:10px;border-color:color-mix(in srgb,currentColor 16%,transparent);padding:10px 12px;margin-bottom:8px;}'
    + '#helm-settings .hs-row.hs-cur{border-color:#f5bd62;box-shadow:0 0 0 1px #f5bd6233 inset;}'
    + '#helm-settings .hs-ym{color:#f5bd62;}'
    + '#helm-settings input[type=text],#helm-settings select{height:38px !important;min-height:0 !important;box-sizing:border-box !important;padding:0 12px !important;font-size:14px !important;line-height:1.2 !important;border-radius:9px !important;background:color-mix(in srgb,#000 30%,transparent) !important;border:1px solid color-mix(in srgb,currentColor 18%,transparent) !important;margin:0 !important;width:auto;}'
    + '#helm-settings .hs-role2 select{width:100% !important;}'
    + '#helm-settings .hs-fields input[type=text]{width:100% !important;}'
    + '#helm-settings .hs-btn{height:36px !important;min-height:0 !important;box-sizing:border-box !important;padding:0 16px !important;font-size:13px !important;line-height:1 !important;border-radius:9px !important;display:inline-flex;align-items:center;justify-content:center;width:auto !important;margin:0 !important;white-space:nowrap;}'
    + '#helm-settings .hs-btn.hs-del{height:30px !important;padding:0 12px !important;background:#e5736b1a !important;font-size:12px !important;}'
    + '#helm-settings .hs-btn.hs-go{box-shadow:none !important;}'
    + '#helm-settings .hs-sw{gap:9px !important;font-size:13px !important;}'
    + '#helm-settings .hs-sw input{appearance:none !important;-webkit-appearance:none !important;width:52px !important;height:32px !important;min-width:52px !important;min-height:0 !important;padding:0 !important;margin:0 !important;border:0 !important;border-radius:16px !important;background:#c7ccd3 !important;flex:0 0 52px;display:inline-block;box-sizing:border-box !important;position:relative;cursor:pointer;transition:background-color .3s cubic-bezier(.4,0,.2,1);box-shadow:inset 0 0 0 1px rgba(0,0,0,.08);}'
    + '#helm-settings .hs-sw input::after{content:"";position:absolute;top:2px;left:2px;width:28px;height:28px;border-radius:50%;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.28),0 1px 1px rgba(0,0,0,.16);transition:transform .3s cubic-bezier(.4,0,.2,1);}'
    + '#helm-settings .hs-sw input:active::after{width:32px;}'
    + '#helm-settings .hs-sw input:checked{background:#34c759 !important;}'
    + '#helm-settings .hs-sw input:checked::after{left:2px;transform:translateX(20px);}'
    + '#helm-settings .hs-sw input:checked:active::after{left:2px;transform:translateX(16px);}'
    + '#helm-settings .hs-sw input:focus-visible{outline:2px solid #f5bd62;outline-offset:3px;}'
    + '#helm-settings .hs-sw input[disabled]{opacity:.5;cursor:not-allowed;}'
    + '#helm-settings .hs-row .hs-ctl{display:flex;align-items:center;gap:10px 12px;flex:1 1 auto;flex-wrap:wrap;}'
    + '#helm-settings .hs-cf{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12.5px;color:#f0a39d;flex:1 1 100%;order:3;}'
    + '#helm-settings .hs-msg{font-size:12px;margin:0;min-height:0;}'
    + '#helm-settings .hs-add{gap:10px;margin-top:6px;}'
    + '#helm-settings .hs-fields label{font-size:12.5px;gap:5px;opacity:.9;}'
    + '.tf-nav .helm-sub-wrap{display:none;}'
    + '.tf-nav .helm-sub-wrap.hs-exp{display:block;}'
    + '.tf-nav .helm-sub-wrap button.helm-nav-settings{width:100%;text-align:left;padding-left:34px;font-size:.95em;}'
    + 'html.helm-settings-open .tf-nav button[aria-current="page"]:not(.helm-nav-settings){background:transparent;color:var(--text-secondary,inherit);font-weight:inherit;}';
    css += '#helm-settings .hs-pick{position:relative;width:100%;}';
  css += '#helm-settings .hs-pk-btn{display:flex !important;align-items:center;justify-content:space-between;gap:10px;width:100% !important;height:38px !important;box-sizing:border-box !important;padding:0 12px !important;margin:0 !important;border:0 !important;border-radius:10px !important;background:rgba(118,118,128,.24) !important;color:inherit !important;font-size:14px !important;text-align:left;cursor:pointer;transition:opacity .15s;}';
  css += '#helm-settings .hs-pk-btn:active{opacity:.6;}';
  css += '#helm-settings .hs-pk-btn:focus-visible{outline:2px solid #0a84ff;outline-offset:2px;}';
  css += '#helm-settings .hs-pk-t{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}';
  css += '#helm-settings .hs-pk-c{flex:0 0 auto;width:7px;height:7px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:translateY(-2px) rotate(45deg);opacity:.55;}';
  css += '#helm-settings .hs-pk-btn[aria-expanded="true"] .hs-pk-c{transform:translateY(2px) rotate(-135deg);}';
  css += '#helm-settings .hs-pk-menu{position:absolute;left:0;right:0;top:calc(100% + 6px);z-index:60;padding:6px;border-radius:14px;background:rgba(44,44,46,.96);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);box-shadow:0 12px 40px rgba(0,0,0,.45),0 0 0 .5px rgba(255,255,255,.12);animation:hspk .16s cubic-bezier(.2,.8,.2,1);transform-origin:top center;}';
  css += '@keyframes hspk{from{opacity:0;transform:scale(.97) translateY(-4px);}to{opacity:1;transform:none;}}';
  css += '#helm-settings .hs-pk-it{display:flex !important;align-items:center;gap:8px;width:100% !important;min-height:40px;box-sizing:border-box !important;padding:0 10px !important;margin:0 !important;border:0 !important;border-radius:9px !important;background:transparent !important;color:#fff !important;font-size:14px !important;text-align:left;cursor:pointer;}';
  css += '#helm-settings .hs-pk-it:hover,#helm-settings .hs-pk-it:focus-visible{background:rgba(255,255,255,.12) !important;outline:none;}';
  css += '#helm-settings .hs-pk-it+.hs-pk-it{box-shadow:0 -.5px 0 rgba(255,255,255,.12);}';
  css += '#helm-settings .hs-pk-ck{flex:0 0 18px;color:#0a84ff;font-weight:700;}';
    css += '#helm-settings .hs-fld{position:relative;display:block;flex:1 1 120px;min-width:0;}';
  css += '#helm-settings .hs-fields .hs-fld{width:100%;}';
  css += '#helm-settings .hs-fld input[type=text]{width:100% !important;height:38px !important;box-sizing:border-box !important;padding:0 34px 0 12px !important;border:0 !important;border-radius:10px !important;background:rgba(118,118,128,.24) !important;color:inherit !important;font-size:14px !important;outline:none !important;box-shadow:none !important;transition:background-color .15s;caret-color:#0a84ff;}';
  css += '#helm-settings .hs-fld input[type=text]:focus{background:rgba(118,118,128,.36) !important;}';
  css += '#helm-settings .hs-fld input[type=text]::placeholder{color:rgba(235,235,245,.38);}';
  css += '#helm-settings .hs-clr{display:none !important;position:absolute;right:8px;top:50%;transform:translateY(-50%);width:18px !important;height:18px !important;min-width:0 !important;padding:0 !important;margin:0 !important;border:0 !important;border-radius:50% !important;background:rgba(235,235,245,.4) !important;color:#1c1c1e !important;font-size:14px !important;line-height:18px !important;text-align:center;cursor:pointer;}';
  css += '#helm-settings .hs-fld.hs-has:focus-within .hs-clr{display:block !important;}';
    css += '#helm-settings .hs-btn{border:0 !important;border-radius:12px !important;height:38px !important;padding:0 18px !important;font-size:15px !important;font-weight:600;transition:opacity .15s,transform .15s;}';
  css += '#helm-settings .hs-btn:active{opacity:.6;transform:scale(.97);}';
  css += '#helm-settings .hs-btn:focus-visible{outline:2px solid #0a84ff;outline-offset:2px;}';
  css += '#helm-settings .hs-btn.hs-go{background:#f5bd62 !important;color:#1a1611 !important;}';
  css += '#helm-settings .hs-btn[disabled]{opacity:.4 !important;}';
    css += '#helm-settings .hs-btn.hs-del{background:transparent !important;color:#ff453a !important;height:34px !important;padding:0 10px !important;font-size:15px !important;font-weight:500;}';
  css += '#helm-settings .hs-btn.hs-del:active{opacity:.4;}';
    css += '.hs-al-ov{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.4);animation:hsalo .18s ease-out;}';
  css += '@keyframes hsalo{from{opacity:0;}to{opacity:1;}}';
  css += '@keyframes hsal{from{opacity:0;transform:scale(1.1);}to{opacity:1;transform:none;}}';
  css += '.hs-al{width:270px;max-width:calc(100vw - 48px);border-radius:14px;overflow:hidden;background:rgba(44,44,46,.94);backdrop-filter:blur(30px);-webkit-backdrop-filter:blur(30px);color:#fff;text-align:center;animation:hsal .2s cubic-bezier(.2,.8,.2,1);font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Noto Sans TC",sans-serif;}';
  css += '.hs-al-t{padding:20px 16px 18px;font-size:17px;font-weight:600;line-height:1.35;word-break:break-word;}';
  css += '.hs-al-r{display:flex;border-top:.5px solid rgba(255,255,255,.2);}';
  css += '.hs-al-b{flex:1 1 50%;height:44px;border:0;background:transparent;color:#0a84ff;font:inherit;font-size:17px;cursor:pointer;}';
  css += '.hs-al-b+.hs-al-b{border-left:.5px solid rgba(255,255,255,.2);}';
  css += '.hs-al-b.hs-al-d{color:#ff453a;font-weight:600;}';
  css += '.hs-al-b:active,.hs-al-b:focus-visible{background:rgba(255,255,255,.12);outline:none;}';
    css += '#helm-settings .hs-cols{grid-template-columns:minmax(540px,2fr) minmax(0,3fr);}';
  css += '@media (max-width:900px){#helm-settings .hs-cols{grid-template-columns:minmax(0,1fr);}}';
  css += '#helm-settings .hs-card{border:0 !important;border-radius:16px !important;background:rgba(255,255,255,.06) !important;box-shadow:0 0 0 .5px rgba(255,255,255,.1) inset !important;}';
  css += '#helm-settings .hs-row,#helm-settings .hs-role2{background:transparent !important;border:0 !important;border-radius:0 !important;margin:0 !important;padding:10px 0 !important;box-shadow:none !important;}';
  css += '#helm-settings .hs-row+.hs-row,#helm-settings .hs-role2+.hs-role2,#helm-settings .hs-desc+.hs-row{border-top:.5px solid rgba(255,255,255,.16) !important;}';
  css += '#helm-settings .hs-row{flex-wrap:nowrap !important;}';
  css += '#helm-settings .hs-row .hs-grow{flex:1 1 auto;min-width:0;}';
  css += '#helm-settings .hs-row .hs-grow b{display:block;white-space:nowrap;}';
  css += '#helm-settings .hs-row .hs-ctl{flex:0 0 auto !important;flex-wrap:nowrap !important;white-space:nowrap;}';
  css += '@media (max-width:600px){#helm-settings .hs-row{flex-wrap:wrap !important;}#helm-settings .hs-row .hs-grow b{white-space:normal;}}';
    css += '#helm-settings .hs-fields .hs-fld{flex:0 0 auto !important;}';
  css += '#helm-settings .hs-pk-it:focus-visible{outline:none !important;}';
    css += '#helm-settings .hs-desc,#helm-settings .hs-role2 .hs-l1 span{color:rgba(235,235,245,.6) !important;opacity:1 !important;}';
  css += '#helm-settings .hs-role2 .hs-l1 span{font-size:12px !important;}';
  css += '#helm-settings .hs-steps span{border:0 !important;background:rgba(118,118,128,.24);color:rgba(235,235,245,.75);opacity:1 !important;}';
  css += '#helm-settings .hs-note{border:.5px dashed rgba(235,235,245,.3) !important;border-radius:12px !important;color:rgba(235,235,245,.6);}';
  /*EXTRA*/
  var st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st);

  /* ---------- helpers ---------- */
  function h(tag, props) {
    var e = document.createElement(tag), k, i, c;
    for (k in (props || {})) {
      if (k === 'cls') e.className = props[k];
      else if (k === 'text') e.textContent = props[k];
      else if (k === 'on') { for (var ev in props.on) e.addEventListener(ev, props.on[ev]); }
      else if (props[k] !== undefined && props[k] !== null) e[k] = props[k];
    }
    for (i = 2; i < arguments.length; i++) { c = arguments[i]; if (c == null) continue; e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }
    return e;
  }
  function sess() {
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return null;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!p.sub || !p.exp || p.exp * 1e3 <= Date.now() + 15e3) return null;
      return { t: s.access_token, u: p.sub };
    } catch (e) { return null; }
  }
  function api(path, opts) {
    var s = sess();
    if (!s) return Promise.reject(new Error('登入已過期，請按左側「重新讀取」後再試'));
    opts = opts || {};
    var hd = { apikey: ANON, Authorization: 'Bearer ' + s.t };
    if (opts.body) hd['Content-Type'] = 'application/json';
    if (opts.prefer) hd.Prefer = opts.prefer;
    return fetch(SUPA + '/rest/v1/' + path, { method: opts.method || 'GET', headers: hd, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' })
      .then(function (r) {
        return r.text().then(function (tx) {
          var j = null; try { j = tx ? JSON.parse(tx) : null; } catch (e) { }
          if (!r.ok) throw new Error('資料庫回應 ' + r.status + (j && j.message ? '：' + j.message : ''));
          return j;
        });
      });
  }
  function me() { var s = sess(); return s ? s.u : null; }
  function thisMonth() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit' }).format(new Date()).replace('-', ''); }
  function monthly(name) { var m = MONTHLY.exec(name || ''); return m ? { ym: m[1] + m[2], suffix: m[3] } : null; }

  /* ---------- data ---------- */
  var S = { loaded: false, err: '', roles: [], auto: null, profile: null, exp: null, tasks: [], msg: {} };

  function getPref(key) { return api('helm_ui_prefs?pref_key=eq.' + encodeURIComponent(key) + '&select=value').then(function (j) { return j && j[0] ? j[0].value : null; }); }
  function setPref(key, value) {
    var u = me(); if (!u) return Promise.reject(new Error('登入已過期'));
    return api('helm_ui_prefs', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { user_id: u, pref_key: key, value: value, updated_at: new Date().toISOString() } })
      .then(function () { return getPref(key); })
      .then(function (back) { if (JSON.stringify(back) !== JSON.stringify(value)) throw new Error('讀回內容不符，未確認儲存'); return back; });
  }
  function loadAll() {
    var u = me();
    if (!u) { S.err = '登入已過期，請按左側「重新讀取」後再試'; S.loaded = true; return Promise.resolve(); }
    return Promise.all([
      getPref('settings-roles'), getPref('settings-ecp-auto'),
      api('user_work_profiles?user_uuid=eq.' + u + '&select=id,ecp_responsible_person,ecp_department,default_task,task_effective_month'),
      api('user_export_settings?user_uuid=eq.' + u + '&export_profile=eq.ecp&select=id,ecp_owner,ecp_department'),
      api('user_ecp_tasks?user_uuid=eq.' + u + '&select=id,name,is_active,sort_order&order=sort_order.asc,name.asc')
    ]).then(function (r) {
      S.roles = r[0] && Array.isArray(r[0].roles) ? r[0].roles : [];
      S.auto = r[1] && r[1].suffixes && typeof r[1].suffixes === 'object' ? r[1] : null;
      S.profile = r[2] && r[2][0] || null; S.exp = r[3] && r[3][0] || null; S.tasks = r[4] || [];
      S.err = ''; S.loaded = true;
    }).catch(function (e) { S.err = String(e.message || e); S.loaded = true; });
  }
  /* auto switch value for a monthly suffix. Before the user ever saves a switch, a monthly-format task counts as on. */
  function autoOn(suffix) { if (S.auto && Object.prototype.hasOwnProperty.call(S.auto.suffixes, suffix)) return !!S.auto.suffixes[suffix]; return true; }

  /* ---------- monthly generation ---------- */
  var genBusy = false;
  function generate() {
    if (genBusy) return Promise.resolve(false);
    var u = me(); if (!u || !S.loaded || S.err) return Promise.resolve(false);
    var cur = thisMonth(), sfx = {}, ops = [], changed = false;
    S.tasks.forEach(function (t) { var m = monthly(t.name); if (m && t.is_active && autoOn(m.suffix)) sfx[m.suffix] = 1; });
    var plan = [];
    Object.keys(sfx).forEach(function (sf) {
      var name = cur + sf, ex = S.tasks.filter(function (t) { return t.name === name; })[0];
      if (!ex) plan.push({ k: 'add', name: name });
      else if (!ex.is_active) plan.push({ k: 'on', id: ex.id });
    });
    S.tasks.forEach(function (t) { var m = monthly(t.name); if (m && t.is_active && m.ym !== cur && autoOn(m.suffix)) plan.push({ k: 'off', id: t.id }); });
    if (!plan.length) return Promise.resolve(false);
    genBusy = true;
    var chain = Promise.resolve();
    plan.forEach(function (p) {
      chain = chain.then(function () {
        if (p.k === 'add') return api('user_ecp_tasks', { method: 'POST', prefer: 'return=representation', body: { user_uuid: u, name: p.name, is_active: true, sort_order: 0 } });
        return api('user_ecp_tasks?user_uuid=eq.' + u + '&id=eq.' + p.id, { method: 'PATCH', prefer: 'return=representation', body: { is_active: p.k === 'on', updated_at: new Date().toISOString() } });
      });
    });
    return chain.then(function () {
      /* keep the profile default task on the new month when it was the old month of an auto task */
      var pr = S.profile, m = pr && monthly(pr.default_task);
      if (pr && m && m.ym !== cur && sfx[m.suffix]) {
        return api('user_work_profiles?user_uuid=eq.' + u, { method: 'PATCH', prefer: 'return=representation', body: { default_task: cur + m.suffix, task_effective_month: cur.slice(0, 4) + '-' + cur.slice(4), updated_at: new Date().toISOString() } });
      }
    }).then(function () { genBusy = false; return loadAll().then(function () { return true; }); })
      .catch(function (e) { genBusy = false; S.err = '每月自動產生失敗：' + String(e.message || e); return loadAll().then(function () { S.err = S.err || ''; return false; }); });
  }

  /* ---------- rendering ---------- */
  var root = null, navBtn = null;
  function setMsg(key, text, ok) { S.msg[key] = text ? { t: text, ok: !!ok } : null; }
  function persist(key) { return ''; }
  function persist_unused(key) {
    if (key === 'roles') return S.roles && S.roles.length ? '職務對應已儲存（讀自資料庫）' : '';
    if (key === 'ident') { var o = (S.profile && S.profile.ecp_responsible_person) || '', d = (S.profile && S.profile.ecp_department) || ''; return o && d ? '已儲存（讀自資料庫）' : ''; }
    return '';
  }
  function msgEl(key) { var m = S.msg[key]; return h('p', { cls: 'hs-msg' + (m && !m.ok ? ' hs-err' : ''), text: m && !m.ok ? m.t : '' }); }

  function taskChoices() {
    var cur = thisMonth(), seen = {}, out = [];
    S.tasks.forEach(function (t) {
      if (!t.is_active) return;
      var m = monthly(t.name);
      if (m && m.ym !== cur) return;
      var key = m ? m.suffix : t.name;
      if (seen[key]) return; seen[key] = 1; out.push({ key: key, label: m ? cur + m.suffix : t.name });
    });
    return out;
  }

  function picker(r, choices, onPick) {
    var opts = [{ key: '', label: '未對應 ECP 任務' }].concat(choices);
    if (r.task && !choices.some(function (c) { return c.key === r.task; })) opts.push({ key: r.task, label: r.task + '（目前不在清單）' });
    var cur = opts.filter(function (o) { return o.key === (r.task || ''); })[0] || opts[0];
    var wrap = h('div', { cls: 'hs-pick' }), menu = null;
    var btn = h('button', { cls: 'hs-pk-btn', type: 'button' }, h('span', { cls: 'hs-pk-t', text: cur.label }), h('span', { cls: 'hs-pk-c' }));
    btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', cur.label);
    function items() { return menu ? [].slice.call(menu.querySelectorAll('.hs-pk-it')) : []; }
    function close() {
      if (menu) { menu.remove(); menu = null; }
      btn.setAttribute('aria-expanded', 'false');
      document.removeEventListener('mousedown', outside, true); document.removeEventListener('keydown', key, true);
    }
    function outside(e) { if (!wrap.contains(e.target)) close(); }
    function key(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); btn.focus(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); var it = items(), i = it.indexOf(document.activeElement);
        i = e.key === 'ArrowDown' ? (i + 1) % it.length : (i <= 0 ? it.length - 1 : i - 1); it[i].focus();
      }
    }
    function open() {
      menu = h('div', { cls: 'hs-pk-menu' }); menu.setAttribute('role', 'listbox');
      opts.forEach(function (o) {
        var sel = o.key === cur.key;
        var it = h('button', { cls: 'hs-pk-it', type: 'button' }, h('span', { cls: 'hs-pk-ck', text: sel ? '✓' : '' }), h('span', { text: o.label }));
        it.setAttribute('role', 'option'); it.setAttribute('aria-selected', sel ? 'true' : 'false');
        it.addEventListener('click', function () { close(); if (o.key !== cur.key) onPick(o.key); });
        menu.appendChild(it);
      });
      wrap.appendChild(menu); btn.setAttribute('aria-expanded', 'true');
      document.addEventListener('mousedown', outside, true); document.addEventListener('keydown', key, true);
      var s0 = items().filter(function (x) { return x.getAttribute('aria-selected') === 'true'; })[0] || items()[0]; if (s0) s0.focus();
    }
    btn.addEventListener('click', function () { if (menu) close(); else open(); });
    wrap.appendChild(btn);
    return wrap;
  }

  function fld(inp) {
    var w = h('span', { cls: 'hs-fld' }), x = h('button', { cls: 'hs-clr', type: 'button', text: '×' });
    x.setAttribute('aria-label', '清除'); x.tabIndex = -1;
    function sync() { w.classList.toggle('hs-has', !!inp.value); }
    inp.addEventListener('input', sync); sync();
    x.addEventListener('mousedown', function (e) { e.preventDefault(); });
    x.addEventListener('click', function () { inp.value = ''; sync(); inp.focus(); });
    w.appendChild(inp); w.appendChild(x); return w;
  }

  function iosAlert(title, okText, onOk) {
    var prev = document.activeElement;
    var ov = h('div', { cls: 'hs-al-ov' }), box = h('div', { cls: 'hs-al' }), ttl = h('div', { cls: 'hs-al-t', text: title });
    box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title);
    function close() { document.removeEventListener('keydown', key, true); ov.remove(); if (prev && prev.focus && prev.isConnected) prev.focus(); }
    function key(e) { if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === no ? ok : no).focus(); } }
    var no = h('button', { cls: 'hs-al-b', type: 'button', text: '取消' }), ok = h('button', { cls: 'hs-al-b hs-al-d', type: 'button', text: okText });
    no.addEventListener('click', close); ok.addEventListener('click', function () { close(); onOk(); });
    ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(); });
    box.appendChild(ttl); box.appendChild(h('div', { cls: 'hs-al-r' }, no, ok)); ov.appendChild(box);
    document.body.appendChild(ov); document.addEventListener('keydown', key, true); no.focus();
  }

  function rolesCard() {
    var card = h('section', { cls: 'hs-card' }, h('h2', { text: '職務' }),
      h('p', { cls: 'hs-desc', text: '每人填寫自己的職務，一人可有多個；每個職務各自對應 ECP 任務，職務與任務不必一對一。' }));
    var choices = taskChoices();
    S.roles.forEach(function (r) {
      var sel = picker(r, choices, function (key) { saveRoles(S.roles.map(function (x) { return x.id === r.id ? { id: x.id, name: x.name, task: key } : x; }), '職務對應已儲存'); });
      card.appendChild(h('div', { cls: 'hs-role2' },
        h('div', { cls: 'hs-l1' }, h('b', { text: r.name }), h('span', { text: '對應 ECP 任務' }),
          h('button', { cls: 'hs-btn hs-del', text: '移除', on: { click: function () { iosAlert('移除職務「' + r.name + '」？', '移除', function () { saveRoles(S.roles.filter(function (x) { return x.id !== r.id; }), '已移除職務'); }); } } })),
        sel));
    });
    var inp = h('input', { type: 'text', placeholder: '新增職務，例如：倉管', maxLength: 40 });
    var add = function () {
      var v = inp.value.trim(); if (!v) return;
      if (S.roles.some(function (x) { return x.name === v; })) { setMsg('roles', '已有同名職務', false); render(); return; }
      saveRoles(S.roles.concat([{ id: 'r' + Date.now().toString(36), name: v, task: '' }]), '已新增職務');
    };
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
    card.appendChild(h('div', { cls: 'hs-add' }, fld(inp), h('button', { cls: 'hs-btn hs-go hw-primary', text: '＋ 新增', on: { click: add } }), msgEl('roles')));
    return card;
  }
  function saveRoles(next, okText) {
    setMsg('roles', '儲存中…', true); render();
    setPref('settings-roles', { roles: next }).then(function (back) { S.roles = back.roles; setMsg('roles', okText + '（已從資料庫讀回確認）', true); render(); })
      .catch(function (e) { setMsg('roles', '儲存失敗：' + String(e.message || e) + '。畫面維持原狀。', false); render(); });
  }

  function ecpCard() {
    var card = h('section', { cls: 'hs-card' }, h('h2', { text: 'ECP 設定' }),
      h('p', { cls: 'hs-desc', text: 'ECP 匯出的負責人、負責部門與任務清單。任務為通則，不綁定個人。' }));
    var owner = (S.profile && S.profile.ecp_responsible_person) || (S.exp && S.exp.ecp_owner) || '';
    var dept = (S.profile && S.profile.ecp_department) || (S.exp && S.exp.ecp_department) || '';
    var fo = h('input', { type: 'text', value: owner, maxLength: 60 }), fd = h('input', { type: 'text', value: dept, maxLength: 60 });
    card.appendChild(h('div', { cls: 'hs-fields' }, h('label', { text: 'ECP 負責人' }, fld(fo)), h('label', { text: 'ECP 負責部門' }, fld(fd))));
    card.appendChild(h('div', { cls: 'hs-add' }, h('button', { cls: 'hs-btn hs-go hw-primary', text: '儲存負責人與部門', on: { click: function () { saveIdentity(fo.value.trim(), fd.value.trim()); } } }), msgEl('ident')));
    card.appendChild(h('p', { cls: 'hs-desc', text: 'ECP 任務' }));
    var cur = thisMonth(), shown = 0;
    S.tasks.filter(function (t) { return t.is_active; }).forEach(function (t) {
      var m = monthly(t.name);
      if (m && m.ym !== cur) return; /* old months leave the list; records stay in the calendar and worklogs */
      shown++;
      var on = m ? autoOn(m.suffix) : false;
      var sw = h('input', { type: 'checkbox', checked: on, disabled: !m, title: m ? '' : '名稱以 YYYYMM 開頭的任務才能每月自動產生' });
      sw.addEventListener('change', function () { saveAuto(m.suffix, sw.checked); });
      var row = h('div', { cls: 'hs-row' },
        h('div', { cls: 'hs-grow' }, h('b', { text: t.name })),
        h('div', { cls: 'hs-ctl' }, h('label', { cls: 'hs-sw' }, '每月自動產生', sw),
          h('button', { cls: 'hs-btn hs-del', text: '移除', on: { click: function () { iosAlert('移除「' + t.name + '」？', '移除', function () { removeTask(t); }); } } })));
      card.appendChild(row);
    });
    var inp = h('input', { type: 'text', placeholder: '新增 ECP 任務，例如：採購案件處理', maxLength: 80 });
    var add = function () { var v = inp.value.trim(); if (v) addTask(v); };
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
    card.appendChild(h('div', { cls: 'hs-add' }, fld(inp), h('button', { cls: 'hs-btn hs-go hw-primary', text: '＋ 新增 ECP 任務', on: { click: add } })));
    var tm = S.msg.tasks; if (tm && !tm.ok) card.appendChild(h('p', { cls: 'hs-msg hs-err', text: tm.t }));
    return card;
  }
  function nextYm(ym) { var y = +ym.slice(0, 4), m = +ym.slice(4); m++; if (m > 12) { m = 1; y++; } return '' + y + (m < 10 ? '0' : '') + m; }

  function saveIdentity(owner, dept) {
    var u = me();
    if (!owner || !dept) { setMsg('ident', '負責人與負責部門都要填', false); render(); return; }
    setMsg('ident', '儲存中…', true); render();
    var now = new Date().toISOString();
    api('user_work_profiles?user_uuid=eq.' + u, { method: 'PATCH', prefer: 'return=representation', body: { ecp_responsible_person: owner, ecp_department: dept, updated_at: now } })
      .then(function (a) {
        if (!a || a.length !== 1 || a[0].ecp_responsible_person !== owner || a[0].ecp_department !== dept) throw new Error('工作身分讀回不符');
        return api('user_export_settings?user_uuid=eq.' + u + '&export_profile=eq.ecp', { method: 'PATCH', prefer: 'return=representation', body: { ecp_owner: owner, ecp_department: dept, updated_at: now } });
      })
      .then(function (b) {
        if (!b || b.length !== 1 || b[0].ecp_owner !== owner || b[0].ecp_department !== dept) throw new Error('匯出設定讀回不符');
        return loadAll();
      })
      .then(function () { setMsg('ident', '已儲存（工作身分與 ECP 匯出設定都已從資料庫讀回確認）', true); render(); })
      .catch(function (e) { setMsg('ident', '儲存失敗：' + String(e.message || e) + '。請重新整理後確認目前值。', false); return loadAll().then(render); });
  }
  function saveAuto(suffix, on) {
    var cur = S.auto && S.auto.suffixes ? S.auto.suffixes : {};
    var next = {}; Object.keys(cur).forEach(function (k) { next[k] = cur[k]; });
    /* record every monthly suffix currently shown so defaults stay stable after the first save */
    S.tasks.forEach(function (t) { var m = monthly(t.name); if (m && t.is_active && !Object.prototype.hasOwnProperty.call(next, m.suffix)) next[m.suffix] = true; });
    next[suffix] = !!on;
    setMsg('tasks', '儲存中…', true); render();
    setPref('settings-ecp-auto', { suffixes: next }).then(function (back) { S.auto = back; setMsg('tasks', on ? '已開啟每月自動產生' : '已關閉每月自動產生，這個任務變成臨時任務', true); render(); })
      .catch(function (e) { setMsg('tasks', '儲存失敗：' + String(e.message || e), false); loadAll().then(render); });
  }
  function addTask(name) {
    var u = me();
    if (S.tasks.some(function (t) { return t.name === name && t.is_active; })) { setMsg('tasks', '已有同名任務', false); render(); return; }
    setMsg('tasks', '儲存中…', true); render();
    var ex = S.tasks.filter(function (t) { return t.name === name; })[0];
    var p = ex ? api('user_ecp_tasks?user_uuid=eq.' + u + '&id=eq.' + ex.id, { method: 'PATCH', prefer: 'return=representation', body: { is_active: true, updated_at: new Date().toISOString() } })
      : api('user_ecp_tasks', { method: 'POST', prefer: 'return=representation', body: { user_uuid: u, name: name, is_active: true, sort_order: 0 } });
    p.then(function (a) { if (!a || a.length !== 1 || a[0].name !== name || !a[0].is_active) throw new Error('讀回不符'); return loadAll(); })
      .then(function () { setMsg('tasks', '已新增任務「' + name + '」（已讀回確認）', true); render(); })
      .catch(function (e) { setMsg('tasks', '新增失敗：' + String(e.message || e), false); return loadAll().then(render); });
  }
  function removeTask(t) {
    var u = me();
    setMsg('tasks', '儲存中…', true); render();
    api('user_ecp_tasks?user_uuid=eq.' + u + '&id=eq.' + t.id, { method: 'PATCH', prefer: 'return=representation', body: { is_active: false, updated_at: new Date().toISOString() } })
      .then(function (a) { if (!a || a.length !== 1 || a[0].is_active !== false) throw new Error('讀回不符'); return loadAll(); })
      .then(function () { setMsg('tasks', '已移除任務「' + t.name + '」（停用，不再出現在清單）；歷史工時紀錄不動', true); render(); })
      .catch(function (e) { setMsg('tasks', '移除失敗：' + String(e.message || e), false); return loadAll().then(render); });
  }


  /* ---------- Google 日曆連結（航行日誌雙向同步） ---------- */
  var GCAL_FN = SUPA + '/functions/v1/worklog-google-sync';
  var GCAL_CB = 'https://qqweasdzxc.github.io/HELM/google-calendar-connect.html';
  function fmtWhen(x) {
    try { return new Date(x).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return x; }
  }
  function loadGcal() {
    var s = sess();
    if (!s) { S.gcal = { loaded: true, err: '登入已過期' }; return Promise.resolve(); }
    return fetch(GCAL_FN, { method: 'POST', headers: { apikey: ANON, Authorization: 'Bearer ' + s.t, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'status' }), credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' })
      .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) { if (!r.ok) throw new Error((j && j.code) || ('HTTP ' + r.status)); return j; }); })
      .then(function (j) { S.gcal = { loaded: true, status: (j && j.status) || 'disconnected', calendarName: (j && j.calendarName) || '', lastSyncedAt: (j && j.lastSyncedAt) || '', error: (j && j.error) || '' }; })
      .catch(function (e) { S.gcal = { loaded: true, err: String(e.message || e) }; });
  }
  function gcalConnect() {
    var url = SUPA + '/auth/v1/authorize?provider=google'
      + '&redirect_to=' + encodeURIComponent(GCAL_CB)
      + '&scopes=' + encodeURIComponent('https://www.googleapis.com/auth/calendar')
      + '&access_type=offline&prompt=consent';
    window.location.assign(url);
  }
  function gcalCard() {
    var g = S.gcal || {};
    var card = h('section', { cls: 'hs-card' }, h('h2', { text: 'Google 日曆連結' }),
      h('p', { cls: 'hs-desc', text: '連結後，航行日誌的工時會即時雙向同步到 Google 日曆：卡片上的日期會排成有時段的事件，事前 10 分鐘提醒；同步在背景安靜進行，不另外發通知。' }));
    if (!g.loaded) card.appendChild(h('p', { cls: 'hs-desc', text: '讀取連結狀態中…' }));
    else if (g.err) card.appendChild(h('p', { cls: 'hs-msg hs-err', text: '狀態讀取失敗：' + g.err }));
    else if (g.status === 'connected') {
      card.appendChild(h('p', { cls: 'hs-desc', text: '已連結' + (g.calendarName ? '：' + g.calendarName : '') + (g.lastSyncedAt ? '，最近同步 ' + fmtWhen(g.lastSyncedAt) : '') }));
      if (g.error) card.appendChild(h('p', { cls: 'hs-msg hs-err', text: g.error }));
    } else card.appendChild(h('p', { cls: 'hs-desc', text: '尚未連結。' }));
    card.appendChild(h('div', { cls: 'hs-add' },
      h('button', { cls: 'hs-btn hs-go hw-primary', text: g.status === 'connected' ? '重新連結 Google 日曆' : '連結 Google 日曆', on: { click: gcalConnect } })));
    return card;
  }

  function kbCard() {
    return h('section', { cls: 'hs-card' }, h('h2', { text: '知識庫' }),
      h('p', { cls: 'hs-desc', text: '文件放在你的 Google Drive，系統讀取後列出這個職務的工作；跨文件合併重複的工作，成為航行日誌的工時建議卡。' }),
      h('div', { cls: 'hs-steps' }, h('span', { text: '1 文件放在 Google Drive（原檔不動）' }), h('span', { text: '2 系統讀取列出工作' }), h('span', { text: '3 跨文件合併去重' }), h('span', { text: '4 成為工時建議卡' })),
      h('div', { cls: 'hs-note', text: '知識庫這一塊尚未接上資料，會在下一階段完成（先確認 Google Drive 授權）。目前不顯示任何示範資料。' }));
  }

  function render() {
    if (!root) return;
    var main = root.querySelector('main'); if (!main) return;
    var keepScroll = root.scrollTop;
    while (main.children.length > 1) main.removeChild(main.lastChild);
    if (!S.loaded) return;
    if (S.err) main.appendChild(h('p', { cls: 'hs-msg hs-err', text: S.err }));
    var left = h('div', { cls: 'hs-col' }), right = h('div', { cls: 'hs-col' });
    if (!S.err || S.profile || S.tasks.length) { left.appendChild(rolesCard()); left.appendChild(ecpCard()); }
    right.appendChild(gcalCard());
    right.appendChild(kbCard());
    main.appendChild(h('div', { cls: 'hs-cols' }, left, right));
    root.scrollTop = keepScroll;
  }

  /* ---------- page + nav wiring ---------- */
  function ensureRoot() {
    var board = document.querySelector('section.tf-board');
    if (!board || !board.parentElement) return null;
    if (!root || !root.isConnected) {
      root = h('section', { id: 'helm-settings', cls: 'tf-board' },
        h('main', { cls: 'hw-page' }, h('header', { cls: 'hw-heading' }, h('div', null, h('h1', { text: '設定' })))));
      board.parentElement.insertBefore(root, board.nextSibling);
      if (document.documentElement.classList.contains('helm-settings-open')) render();
    }
    return root;
  }
  function openSettings() {
    if (!ensureRoot()) return;
    document.documentElement.classList.add('helm-settings-open');
    if (navBtn) navBtn.setAttribute('aria-current', 'page');
    setExpanded(true);
    render();
    S.loaded = false; render();
    var pMain = loadAll().then(function () { return generate(); });
    var pGcal = loadGcal();
    Promise.all([pMain, pGcal]).then(render);
    /* on phones the nav is a drawer: close it the way the app does (tap its backdrop) */
    var bd = document.querySelector('button.helm-backdrop'); if (bd && bd.getBoundingClientRect().width > 0) bd.click();
  }
  function closeSettings() {
    if (!document.documentElement.classList.contains('helm-settings-open')) return;
    document.documentElement.classList.remove('helm-settings-open');
    if (navBtn) navBtn.removeAttribute('aria-current');
  }
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('aside.tf-nav button, aside.tf-nav a, .helm-topbar button.tf-nav-toggle') : null;
    if (!t || t === navBtn || (navBtn && navBtn.contains(t))) return;
    if (t.classList.contains('tf-nav-toggle')) return;
    closeSettings();
    var cal = calBtn();
    if (cal && (t === cal || cal.contains(t))) setExpanded(!expanded); else if (t.tagName === 'BUTTON' && t.closest('aside.tf-nav')) setExpanded(false);
  }, true);

  function rename() {
    var a = document.querySelector('aside.tf-nav');
    if (a) {
      var w = document.createTreeWalker(a, NodeFilter.SHOW_TEXT), n, list = [];
      while ((n = w.nextNode())) if (n.data.indexOf(OLD) >= 0) list.push(n);
      list.forEach(function (x) { x.data = x.data.replace(OLD, NEW); });
    }
    var hs = document.querySelectorAll('.hw-heading h1');
    [].forEach.call(hs, function (x) { if (x.textContent === OLD) x.textContent = NEW; });
    /* 「航行設定」 sub item, directly under 「航行日誌」, collapsed until 航行日誌 is clicked */
    var cal = calBtn();
    if (a && cal) {
      if (!subWrap || !subWrap.isConnected || !navBtn) {
        navBtn = cal.cloneNode(true);
        navBtn.className = cal.className.replace(/\bhelm-fn\b/g, '').trim() + ' helm-nav-settings';
        navBtn.removeAttribute('aria-current'); navBtn.removeAttribute('style');
        navBtn.textContent = '航行設定';
        navBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openSettings(); });
        subWrap = h('div', { cls: 'helm-sub-wrap' + (expanded ? ' hs-exp' : '') }, navBtn);
      }
      if (cal.nextSibling !== subWrap) cal.parentNode.insertBefore(subWrap, cal.nextSibling);
      /* same flex order as 航行日誌 (ties keep DOM order, so it stays right below it, also after drag reorder) */
      if (subWrap.style.order !== cal.style.order) subWrap.style.order = cal.style.order;
    }
  }
  var subWrap = null, expanded = false;
  function calBtn() {
    var a = document.querySelector('aside.tf-nav'); if (!a) return null;
    return [].filter.call(a.children, function (b) { return b.tagName === 'BUTTON' && b.textContent.indexOf(NEW) >= 0 && !b.classList.contains('helm-nav-settings'); })[0] || null;
  }
  function setExpanded(v) { expanded = !!v; if (subWrap) subWrap.classList.toggle('hs-exp', expanded); }
  var pend = 0;
  function sched() { if (pend) return; pend = requestAnimationFrame(function () { pend = 0; rename(); }); }
  new MutationObserver(sched).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['style'] });
  sched();

  /* monthly generation also runs once when the app opens (bounded wait for login, max 20 tries) */
  var bootTries = 0;
  function boot() {
    if (!me()) { if (bootTries++ < 20) setTimeout(boot, 1500); return; }
    loadAll().then(generate).then(function () { if (document.documentElement.classList.contains('helm-settings-open')) render(); });
  }
  setTimeout(boot, 2500);
})();
