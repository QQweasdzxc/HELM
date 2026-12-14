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
  var sessionLoader, gatePending, gateStamp, gateAllowed = false, gateGeneration=0;
  var featureUrl='https://lenpbbhwxyyfwgvjcozf.supabase.co/rest/v1/rpc/helm_feature_allowed_v1';
  // Public browser key, used only to call the current user's existing feature check.
  var apiKey='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  function authSnapshot(){return window.ErpCanonicalSession?.create({storage:localStorage})?.snapshot()||null;}
  function stamp(x){return x&&x.expiresAt>Date.now()?JSON.stringify([x.id,x.sessionId,x.epoch]):'';}
  var RETURN_KEY='helm.skyeye.active.v1';
  var restoring=performance.getEntriesByType('navigation')[0]?.type==='reload';
  function readIntent(){try{return sessionStorage.getItem(RETURN_KEY)||'';}catch{return '';}}
  function setIntent(id){try{if(id)sessionStorage.setItem(RETURN_KEY,id);else sessionStorage.removeItem(RETURN_KEY);}catch{}}
  function removeEntry(){var node=document.querySelector('.helm-erpnext-entry');if(node)node.remove();}
  function revoke(){restoring=false;setIntent('');gateGeneration++;gatePending=null;gateAllowed=false;removeEntry();clean();}
  function retryOnly(active){
    gateAllowed=false;
    if (!mount&&!retryHost&&!(restoring&&readIntent()===stamp(active))) return;
    var board=document.querySelector('section.tf-board:not(#helm-erpnext)');
    if (!board) return;
    if(mount){stopCamera();mount.remove();mount=null;}
    if(retryHost?.isConnected)return;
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
  function checkGate(force){
    if(!document.querySelector('section.tf-board:not(#helm-erpnext)'))return Promise.resolve(false);
    if(!sessionLoader)sessionLoader=loadScript('11-session.js');
    return sessionLoader.then(async function(){
      var active=authSnapshot(), key=stamp(active);
      if(!key){revoke();return false;}
      if(gateStamp!==key){if(gateStamp)revoke();gateStamp=key;}
      if(restoring&&readIntent()!==key){restoring=false;setIntent('');}
      if(gatePending)return gatePending;
      if(!force&&gateAllowed)return true;
      var generation=gateGeneration;
      var current=function(){return generation===gateGeneration&&gateStamp===key&&stamp(authSnapshot())===key;};
      var request=(async function(){
        try{
          var res=await fetch(featureUrl,{method:'POST',headers:{apikey:apiKey,Authorization:'Bearer '+active.token,'Content-Type':'application/json'},body:JSON.stringify({p_feature:'skyeye'}),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(6500)});
          var enabled=res.ok?await res.json():null;
          if(!current())return false;
          if(res.status===401||res.status===403||enabled===false){revoke();return false;}
          if(enabled!==true){retryOnly(active);return false;}
          gateAllowed=true;ensure();
          var entry=document.querySelector('.helm-erpnext-entry');
          if(entry&&(retryHost||restoring)&&readIntent()===stamp(active)){restoring=false;open(entry);}
          return true;
        }catch(e){if(current())retryOnly(active);return false;}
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
    if(retryHost){retryHost.remove();retryHost=null;}
    document.documentElement.classList.remove(OPEN);
    if (activeEntry) activeEntry.removeAttribute('aria-current');
    mount = activeEntry = null;
  };
  function loadScript(name) {
    return new Promise(function (ok, fail) {
      var s = document.createElement('script');
      s.src = BASE + name + (['1-skyeye-county-list.js','13-castle-mount.js','13-map-sheet-view.js'].includes(name) ? '?v=11' : VER);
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
      var link=document.createElement('link');link.rel='stylesheet';link.href=BASE+'2-2-skyeye-county-list-r1.css'+VER;
      var app=document.createElement('div');app.className='erp-app helm-erp-embedded';app.style.display='none';app.innerHTML=markup;
      frame.host.__erpApp=app;window.__erpR=root;
      var styled=new Promise(function(ok,fail){link.onload=ok;link.onerror=fail;});root.append(link,app);
      var mapStyles=document.createElement('link');mapStyles.rel='stylesheet';mapStyles.href=BASE+'13-map-sheet.css?v=1';root.append(mapStyles);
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
    setIntent(stamp(authSnapshot()));
    board.parentElement.insertBefore(mount,board.nextSibling);
    document.documentElement.classList.add(OPEN);
    void build(frame).catch(function(){});
    return true;
  }
  function exit(){restoring=false;setIntent('');clean();}
  if(!restoring)setIntent('');
  document.addEventListener('click', function (event) {
    if ((mount||retryHost) && event.target.closest && event.target.closest('aside.tf-nav button, aside.tf-nav a, aside.tf-nav summary') && !event.target.closest('.helm-erpnext-entry, .helm-nav-handle')) exit();
  }, true);
  window.addEventListener('popstate',exit);
  function wipe() { var was = loaded; exit(); if (was) location.reload(); }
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
      var anchor = nav.querySelector('.helm-project-search') || nav.querySelector('details.helm-projects') || null;
      if (anchor) nav.insertBefore(a, anchor); else nav.appendChild(a);
    }
    if (a.textContent !== LABEL) a.textContent = LABEL;
    if (!a.__erpnextClick) { a.__erpnextClick = 1; a.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (e.target.closest('.helm-nav-handle')) return; void checkGate(true).then(function(ok){if(ok&&a.isConnected)open(a);}); }); }
    styleEntry(a, nav);
    return true;
  }
  function boot() {
    var seenBoard=false;
    function verifyNewBoard(){
      var present=Boolean(document.querySelector('section.tf-board:not(#helm-erpnext)'));
      if(!present){if(seenBoard)revoke();seenBoard=false;return;}
      if(!seenBoard){seenBoard=true;void checkGate(false);}
      else if(gateAllowed&&!document.querySelector('.helm-erpnext-entry'))ensure();
    }
    verifyNewBoard();
    new MutationObserver(function(){if(mount&&!mount.isConnected)clean();verifyNewBoard();}).observe(document.body,{childList:true,subtree:true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
