/* HELM sidebar entry: 天眼鑑庫 link into the nav. */
(function () {
  if (window.__helmErpNextEntry) return; window.__helmErpNextEntry = 1;
  var TARGET = './';
  var LABEL = '▣　天眼鑑庫';
  var BASE = './assets/erp-native/';
  var SCRIPTS = ['8-scan-core.js', '5-location-seed.js', '10-seat-core.js', '6-position-input-core.js', '2-skyeye-seal-position.js', '4-field-observation.js', '3-10-skyeye-inventory-flow-r1.js', '13-map-sheet-core.js', '13-map-sheet-view.js', '13-castle-mount.js', '14-skyeye-version.js', '1-skyeye-county-list.js'];
  var VER = '?v=8';
  var OPEN = 'helm-erpnext-open';
  var mount, retryHost, activeEntry, built = null, loaded = false;
  /* 天眼鑑庫專用網址：/HELM/ERP（本人 2026-12-14 指定）。ERP/index.html 是主頁複本，只由這個路徑載入。 */
  function hasParam(){
    try {
      return location.pathname.replace(/\/+$/, '').endsWith('/ERP');
    } catch (e) { return false; }
  }
  function writeParam(on){
    try {
      var u = new URL(location.href);
      var path = u.pathname.replace(/\/+$/, '');
      var isErp = path.endsWith('/ERP');
      if (on === isErp) return;
      u.pathname = on ? path + '/ERP' : path.replace(/\/ERP$/, '');
      history.replaceState(history.state, '', u);
    } catch (e) {}
  }
  function maybeAutoOpen(){
    if (!hasParam() || mount) return;
    var entry = document.querySelector('.helm-erpnext-entry');
    if (entry) open(entry);
  }
  var sessionLoader, gatePending, gateStamp, gateAllowed = false, gateGeneration=0;
  var featureUrl='https://lenpbbhwxyyfwgvjcozf.supabase.co/rest/v1/rpc/helm_feature_allowed_v1';
  // Public browser key, used only to call the current user's existing feature check.
  var apiKey='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  function authSnapshot(){return window.ErpCanonicalSession?.create({storage:localStorage})?.snapshot()||null;}
  function stamp(x){return x&&x.expiresAt>Date.now()?JSON.stringify([x.id,x.sessionId,x.epoch]):'';}
  function removeEntry(){var node=document.querySelector('.helm-erpnext-entry');if(node)node.remove();}
  function revoke(){writeParam(false);gateGeneration++;gatePending=null;gateAllowed=false;removeEntry();clean();}
  function checkGate(force){
    if(!document.querySelector('section.tf-board:not(#helm-erpnext)')){if(!hasParam())revoke();return Promise.resolve(false);}
    if(!sessionLoader)sessionLoader=window.ErpCanonicalSession?Promise.resolve():loadScript('11-session.js');
    return sessionLoader.then(async function(){
      var active=authSnapshot(), key=stamp(active);
      if(!key){if(!hasParam())revoke();return false;}
      if(gateStamp!==key){if(gateStamp)revoke();gateStamp=key;}
      if(gatePending)return gatePending;
      if(!force&&gateAllowed)return true;
      var generation=gateGeneration;
      var request=(async function(){
        try{
          var res=await fetch(featureUrl,{method:'POST',headers:{apikey:apiKey,Authorization:'Bearer '+active.token,'Content-Type':'application/json'},body:JSON.stringify({p_feature:'skyeye'}),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(6500)});
          var enabled=null;try{enabled=await res.json();}catch(e){}
          if(generation!==gateGeneration||gateStamp!==key||stamp(authSnapshot())!==key)return false;
          if(res.status===401||res.status===403||enabled===false){revoke();return false;}
          if(enabled!==true){if(gateAllowed&&mount)return true; /* 背景重查暫時失敗不拆正在用的畫面 */ if(hasParam()||mount||retryHost)showRetry();else revoke();return false;}
          gateAllowed=true;ensure();maybeAutoOpen();return true;
        }catch(e){if(generation!==gateGeneration||gateStamp!==key)return false;if(gateAllowed&&mount)return true;if(hasParam()||mount||retryHost)showRetry();else revoke();return false;}
      })();
      gatePending=request;return request.finally(function(){if(gatePending===request)gatePending=null;});
    }).catch(function(){revoke();return false;});
  }
  function loadNotice(host, failed) {
    var status=host.querySelector('.skyeye-entry-status');
    status.replaceChildren();
    var title=document.createElement('h2');title.textContent='天眼鑑庫';status.appendChild(title);
    var copy=document.createElement('p');copy.textContent=failed?'天眼鑑庫畫面未能載入。請重試。':'正在載入天眼鑑庫…';status.appendChild(copy);
    if(failed){var retry=document.createElement('button');retry.type='button';retry.textContent='重新載入';retry.style.cssText='padding:8px 13px;border-radius:8px;border:1px solid currentColor;color:inherit;background:transparent;cursor:pointer;font:inherit';retry.onclick=function(){location.reload();};status.appendChild(retry);}
  }
  function stopCamera() {
    var r = window.__erpR;
    var b = r && r.querySelector && r.querySelector('[data-action="scan-camera-stop"]');
    if (b) b.click();
  }
  var clean = function () {
    if (mount) { stopCamera(); mount.remove(); }
    if (retryHost) { retryHost.remove(); retryHost = null; }
    document.documentElement.classList.remove(OPEN);
    if (activeEntry) activeEntry.removeAttribute('aria-current');
    mount = activeEntry = null;
  };
  function loadScript(name) {
    return new Promise(function (ok, fail) {
      var s = document.createElement('script');
      s.src = BASE + name + (name==='11-session.js' ? '?v=5' : name==='1-skyeye-county-list.js' ? '?v=15' : ['13-castle-mount.js','13-map-sheet-view.js'].includes(name) ? '?v=14' : VER);
      s.onload = ok;
      s.onerror = function () { fail(new Error(name)); };
      document.head.appendChild(s);
    });
  }
  let decoder;
  window.__helmLoadSkyeyeDecoder = function(){
    if(window.ZXingWASM)return Promise.resolve();
    if(!decoder)decoder=new Promise(function(ok,fail){
      var script=document.createElement('script');script.src='./erp-next/vendor/zxing-reader-3.1.6.js';
      script.onload=function(){if(window.ZXingWASM)ok();else{decoder=null;fail(Error('decoder'));}};
      script.onerror=function(){decoder=null;fail(Error('decoder'));};document.head.appendChild(script);
    });
    return decoder;
  };
  function createHost() {
    var host=document.createElement('section');
    host.id='helm-erpnext';host.className='tf-board';host.setAttribute('aria-label','天眼鑑庫');
    var status=document.createElement('div');status.className='skyeye-entry-status';status.setAttribute('role','status');status.style.cssText='padding:24px;align-self:flex-start';
    host.appendChild(status);loadNotice(host,false);
    return {host,status};
  }
  function build(frame) {
    if (built) return built;
    built = fetch(BASE + '6-skyeye-inventory.html' + VER).then(function (r) { if(!r.ok)throw Error('template');return r.text(); }).then(function (markup) {
      var root=frame.host.attachShadow({mode:'open'});
      var statusSlot=document.createElement('slot');root.appendChild(statusSlot);
      var link=document.createElement('link');link.rel='stylesheet';link.href=BASE+'2-2-skyeye-county-list-r1.css?v=11';
      var app=document.createElement('div');app.className='erp-app helm-erp-embedded';app.style.display='none';app.innerHTML=markup;
      frame.host.__erpApp=app;window.__erpR=root;
      var styled=new Promise(function(ok,fail){link.onload=ok;link.onerror=fail;});root.append(link,app);
      var mapStyles=document.createElement('link');mapStyles.rel='stylesheet';mapStyles.href=BASE+'13-map-sheet.css?v=2';root.append(mapStyles);
      if(window.HelmInventoryQuery){var styleLink=document.createElement('link');styleLink.rel='stylesheet';styleLink.href=BASE+'12-helm-inventory-query.css?v=4';root.append(styleLink); }
      return styled.then(function(){return SCRIPTS.reduce(function(p,n){return p.then(function(){return loadScript(n);});},Promise.resolve());}).then(function(){
        if(!app.hasAttribute('data-skyeye-ready'))throw Error('init');
        frame.status.remove();app.style.removeProperty('display');loaded=true;
        window.HelmSkyeyeVersion.apply(root,document.querySelector('meta[name="helm-pages-build"]')?.content);

      });
    });
    var timer;
    Promise.race([built,new Promise(function(_,fail){timer=setTimeout(function(){fail(Error('timeout'));},12000);})]).then(function(){clearTimeout(timer);},function(){clearTimeout(timer);loadNotice(frame.host,true);});
    return built;
  }
  function showRetry(){
    gateAllowed=false;
    var board=document.querySelector('section.tf-board:not(#helm-erpnext)');
    if(!board)return;
    if(mount){stopCamera();mount.remove();mount=null;}
    if(retryHost&&retryHost.isConnected)return;
    installLayout();
    var frame=createHost();retryHost=frame.host;
    frame.status.replaceChildren();
    var title=document.createElement('h2');title.textContent='天眼鑑庫';
    var copy=document.createElement('p');copy.textContent='暫時無法確認鑑庫權限。確認前不會顯示資料或開放操作。';
    var retry=document.createElement('button');retry.type='button';retry.textContent='重新確認權限';
    retry.onclick=function(){retry.disabled=true;void checkGate(true).finally(function(){retry.disabled=false;});};
    frame.status.append(title,copy,retry);
    board.parentElement.insertBefore(retryHost,board.nextSibling);
    document.documentElement.classList.add(OPEN);
  }
  function installLayout(){
    if (!document.getElementById('helm-erpnext-layout')) {
      var style = document.createElement('style');
      style.id = 'helm-erpnext-layout';
      style.textContent = 'html.helm-erpnext-open section.tf-board:not(#helm-erpnext){display:none !important}html.helm-erpnext-open #helm-erpnext{display:flex;flex:1 1 auto;min-width:0;min-height:0;overflow:auto}#helm-erpnext{display:none}html.helm-erpnext-open .tf-nav button[aria-current="page"]{background:transparent;color:inherit;font-weight:inherit}html.helm-erpnext-open .tf-nav .helm-erpnext-entry[aria-current="page"]{background:var(--accent-soft,rgba(40,118,240,.12));font-weight:600}@media(max-width:760px){html.helm-erpnext-open #helm-theme-fab{position:relative!important}html.helm-erpnext-open #helm-theme-fab::after{content:"";position:absolute;inset:-9px 0}}';
      document.head.appendChild(style);
    }
  }
  function open(entry) {
    if (!gateAllowed||stamp(authSnapshot())!==gateStamp||!document.querySelector('section.tf-board')) return false;
    if (mount && mount.isConnected) return true;
    clean();
    installLayout();
    var backdrop = document.querySelector('button.helm-backdrop');
    if (backdrop && backdrop.getBoundingClientRect().width > 0) backdrop.click();
    activeEntry = entry;
    var mine = entry;
    entry.setAttribute('aria-current', 'page');
    var board=document.querySelector('section.tf-board:not(#helm-erpnext)');
    if (!board || activeEntry!==mine) return false;
    if(!window.__helmSkyeyeFrame) window.__helmSkyeyeFrame=createHost();
    var frame=window.__helmSkyeyeFrame;
    mount=frame.host;
    board.parentElement.insertBefore(mount,board.nextSibling);
    document.documentElement.classList.add(OPEN);
    writeParam(true);
    void build(frame).catch(function(){});
    return true;
  }
  const standalone = document.getElementById('skyeye-standalone');
  if (standalone) {
    let checking=false, frame=null, owner='', generation=0;
    const session=window.ErpCanonicalSession.create({storage:localStorage,locks:navigator.locks,renew:async token=>{
      const response=await fetch(new URL('/auth/v1/token?grant_type=refresh_token',featureUrl),{method:'POST',headers:{apikey:apiKey,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:token}),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(6500)});
      return response.ok?response.json():null;
    }});
    function status(text, login=false){
      if(frame?.host.isConnected)stopCamera();
      const box=document.createElement('section');box.className='skyeye-standalone-status';
      const heading=document.createElement('h1');heading.textContent='天眼鑑庫';
      const copy=document.createElement('p');copy.textContent=text;copy.setAttribute('role','status');box.append(heading,copy);
      if(login){const link=document.createElement('a');link.href='./';link.target='_blank';link.rel='noopener';link.textContent='使用 Google 登入';box.append(link);}
      const retry=document.createElement('button');retry.type='button';retry.textContent='重新確認權限';retry.onclick=()=>void enter();box.append(retry);
      standalone.replaceChildren(box);
    }
    async function gate(name,args,token){
      const r=await fetch(new URL('/rest/v1/rpc/'+name,featureUrl),{method:'POST',headers:{apikey:apiKey,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(args),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(6500)});
      if(r.status===401)return 'login';if(r.status===403)return false;if(!r.ok)throw Error('gate');return r.json();
    }
    async function enter(){
      if(checking)return;checking=true;const run=++generation;
      if(!frame?.host.isConnected)status('正在確認鑑庫權限…');
      try{
        let active=session.snapshot();
        if(active&&active.expiresAt<Date.now()+120000)active=await session.refresh(active,()=>run===generation);
        if(run!==generation)return;
        const key=stamp(active),current=()=>run===generation&&stamp(session.snapshot())===key;
        if(!key){status('請先完成 Google 登入，再回到本頁。',true);return;}
        const app=await gate('resolve_app_access',{},active.token);if(!current())return;
        if(app==='login'){status('登入已失效，請重新登入。',true);return;}
        if(app===false||app?.effective_allowed===false){status('目前帳號沒有 HELM 使用權限。');return;}
        if(app?.effective_allowed!==true)throw Error('approval');
        const feature=await gate('helm_feature_allowed_v1',{p_feature:'skyeye'},active.token);if(!current())return;
        if(feature==='login'){status('登入已失效，請重新登入。',true);return;}
        if(feature===false){status('目前帳號沒有天眼鑑庫權限。');return;}
        if(feature!==true)throw Error('feature');
        if(frame&&owner===key&&frame.host.isConnected)return;
        if(frame){location.reload();return;}
        owner=key;frame=createHost();standalone.replaceChildren(frame.host);await build(frame);
      }catch{if(run===generation&&!frame?.host.isConnected)status('暫時無法確認權限或載入鑑庫，請重試。'); /* 已掛載時暫時失敗保留畫面 */}
      finally{checking=false;}
    }
    function changed(){++generation;status('登入狀態已變更，正在重新確認。');location.reload();}
    window.addEventListener('storage',e=>{if(e.key===null||e.key===window.ErpCanonicalSession.epochKey||(e.key===window.ErpCanonicalSession.key&&stamp(session.snapshot())!==owner))changed();});
    window.addEventListener('helm-skyeye-denied',()=>{++generation;status('目前帳號無法讀取天眼鑑庫。');});
    window.addEventListener('focus',()=>void enter());
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)void enter();});
    void enter();return;
  }
  document.addEventListener('click', function (event) {
    if ((mount||retryHost) && event.target.closest && event.target.closest('aside.tf-nav button, aside.tf-nav a, aside.tf-nav summary') && !event.target.closest('.helm-erpnext-entry, .helm-nav-handle')) { writeParam(false); clean(); }
  }, true);
  window.addEventListener('popstate', function () {
    if (hasParam()) { if (!mount && !retryHost) void checkGate(true).then(function(ok){ if (ok) maybeAutoOpen(); }); }
    else if (mount || retryHost) clean();
  });
  var THEME_RETURN = 'helm.skyeye.return-after-theme';
  document.addEventListener('click', function (event) {
    if (!mount || !event.target.closest || !event.target.closest('.helm-theme-panel button[role="menuitemradio"]')) return;
    try {
      // Opened from HELM means the visible /ERP URL is only a history update.
      // The theme's normal reload must reload the shell, not the direct ERP page.
      var returnUrl = new URL(location.href);
      if (!returnUrl.pathname.replace(/\/+$/, '').endsWith('/ERP')) return;
      returnUrl.pathname = returnUrl.pathname.replace(/\/ERP\/?$/, '/');
      sessionStorage.setItem(THEME_RETURN, '1');
      history.replaceState(history.state, '', returnUrl);
    } catch (e) {}
  }, true);
  function wipe() { try { sessionStorage.removeItem(THEME_RETURN); } catch (e) {} var was = loaded; clean(); if (was) location.reload(); }
  window.addEventListener('tf-auth-ended', function(){revoke();wipe();});
  window.addEventListener('helm-skyeye-denied',revoke);
  window.addEventListener('focus',function(){void checkGate(true);});
  document.addEventListener('visibilitychange',function(){if(!document.hidden)void checkGate(true);});
  window.addEventListener('storage', function (event) {
    if(event.key===null||event.key==='trqn_helm_signed_out_v1'||(event.key==='zhuge_ai_os_google_auth_session_v1'&&stamp(authSnapshot())!==gateStamp)){revoke();wipe();if(event.key==='zhuge_ai_os_google_auth_session_v1')void checkGate(true);}
  });

  function styleEntry(a, nav) {
    var ref = [].slice.call(nav.querySelectorAll('button.helm-fn')).find(function (b) { return (b.textContent || '').indexOf('ERP 庫存設備') >= 0; }) || nav.querySelector('button.helm-fn');
    if (ref) {
      var cs = getComputedStyle(ref);
      ['padding', 'paddingRight', 'minHeight', 'fontSize', 'fontWeight', 'borderRadius', 'textAlign', 'lineHeight'].forEach(function (p) { a.style[p] = cs[p]; });
    }
    var colorRef = [].slice.call(nav.querySelectorAll('button.helm-fn')).find(function (b) { return !b.classList.contains('active') && b.getAttribute('aria-current') !== 'page'; }) || ref;
    if (colorRef) a.style.color = getComputedStyle(colorRef).color;
    a.style.display = 'block';
    a.style.cursor = 'pointer';
    a.style.textDecoration = 'none';
    a.style.boxSizing = 'border-box';
    a.style.width = '100%';
  }
  function ensure() {
    var nav = document.querySelector('.tf-nav');
    if (!nav||!gateAllowed||stamp(authSnapshot())!==gateStamp) return false;
    var a = nav.querySelector('.helm-erpnext-entry');
    if (!a) {
      a = document.createElement('a');
      a.className = 'helm-fn helm-erpnext-entry';
      a.href = TARGET;
      a.draggable = false;
      a.addEventListener('dragstart', function (e) { e.preventDefault(); });
      var anchor = nav.querySelector('.helm-project-search') || nav.querySelector('details.helm-projects') || null;
      if (anchor) nav.insertBefore(a, anchor); else nav.appendChild(a);
    }
    if (a.textContent !== LABEL) a.textContent = LABEL;
    if (!a.__erpnextClick) { a.__erpnextClick = 1; a.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (e.target.closest('.helm-nav-handle')) return; void checkGate(true).then(function(ok){if(ok&&a.isConnected)open(a);}); }); }
    styleEntry(a, nav);
    return true;
  }
  function restoreAfterTheme(){
    try {
      if (sessionStorage.getItem(THEME_RETURN)!=='1') return;
      sessionStorage.removeItem(THEME_RETURN);
    } catch (e) { return; }
    var tries=0, timer=setInterval(function(){
      var entry=document.querySelector('.helm-erpnext-entry');
      if ((entry && open(entry)) || ++tries>=40) clearInterval(timer);
    },250);
  }
  function boot() {
    var seenBoard=false;
    function verifyNewBoard(){
      var present=Boolean(document.querySelector('section.tf-board:not(#helm-erpnext)'));
      if(!present){if(seenBoard)revoke();seenBoard=false;return;}
      if(!seenBoard){seenBoard=true;void checkGate(false).then(function(ok){if(ok)restoreAfterTheme();});}
      else if(gateAllowed&&!document.querySelector('.helm-erpnext-entry'))ensure();
    }
    verifyNewBoard();
    new MutationObserver(function(){if(mount&&!mount.isConnected)clean();verifyNewBoard();}).observe(document.body,{childList:true,subtree:true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
