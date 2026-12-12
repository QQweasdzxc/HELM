/* HELM sidebar entry: 天眼鑑庫 link into the nav. */
(function () {
  if (window.__helmErpNextEntry) return; window.__helmErpNextEntry = 1;
  var TARGET = './erp-next/';
  var LABEL = '▣　天眼鑑庫';
  var BASE = './assets/erp-native/';
  var SCRIPTS = ['8-scan-core.js', '5-location-seed.js', '10-seat-core.js', '6-position-input-core.js', '2-skyeye-seal-position.js', '4-field-observation.js', '11-session.js', '3-10-skyeye-inventory-flow-r1.js', '1-skyeye-county-list.js'];
  var VER = '?v=6';
  var OPEN = 'helm-erpnext-open';
  var mount, activeEntry, built = null, loaded = false, disposeQuery = null;
  function closeQuery(){ if(disposeQuery){ disposeQuery(); disposeQuery=null; } }
  function attachQuery(frame){
    if(!frame.host.isConnected||disposeQuery||!window.HelmInventoryQuery)return;
    var app=frame.host.__erpApp;
    if(!app||!app.hasAttribute('data-skyeye-ready'))return;
    try{ disposeQuery=window.HelmInventoryQuery.attach(app); }catch{}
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
    closeQuery();
    if (mount) { stopCamera(); mount.remove(); }
    document.documentElement.classList.remove(OPEN);
    if (activeEntry) activeEntry.removeAttribute('aria-current');
    mount = activeEntry = null;
  };
  function loadScript(name) {
    return new Promise(function (ok, fail) {
      var s = document.createElement('script');
      s.src = BASE + name + VER;
      s.onload = ok;
      s.onerror = function () { fail(new Error(name)); };
      document.head.appendChild(s);
    });
  }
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
      if(window.HelmInventoryQuery){var styleLink=document.createElement('link');styleLink.rel='stylesheet';styleLink.href=BASE+'12-helm-inventory-query.css?v=2';root.append(styleLink); }
      return styled.then(function(){return SCRIPTS.reduce(function(p,n){return p.then(function(){return loadScript(n);});},Promise.resolve());}).then(function(){
        if(!app.hasAttribute('data-skyeye-ready'))throw Error('init');
        frame.status.remove();app.style.removeProperty('display');loaded=true;
        var narrow = window.matchMedia('(max-width: 760px)'), cameraRequested = false;
        function prepareCamera(){ if(narrow.matches&&!cameraRequested){cameraRequested=true;void loadScript('4-zxing-js-0.23.0.min.js').catch(function(){cameraRequested=false;});} }
        narrow.addEventListener('change',prepareCamera);prepareCamera();
      });
    });
    var timer;
    Promise.race([built,new Promise(function(_,fail){timer=setTimeout(function(){fail(Error('timeout'));},12000);})]).then(function(){clearTimeout(timer);},function(){clearTimeout(timer);loadNotice(frame.host,true);});
    return built;
  }
  function open(entry) {
    if (!document.querySelector('section.tf-board')) return false;
    if (mount && mount.isConnected) return true;
    clean();
    if (!document.getElementById('helm-erpnext-layout')) {
      var style = document.createElement('style');
      style.id = 'helm-erpnext-layout';
      style.textContent = 'html.helm-erpnext-open section.tf-board:not(#helm-erpnext){display:none !important}html.helm-erpnext-open #helm-erpnext{display:flex;flex:1 1 auto;min-width:0;min-height:0;overflow:auto}#helm-erpnext{display:none}html.helm-erpnext-open .tf-nav button[aria-current="page"]{background:transparent;color:inherit;font-weight:inherit}html.helm-erpnext-open .tf-nav .helm-erpnext-entry[aria-current="page"]{background:var(--accent-soft,rgba(40,118,240,.12));font-weight:600}@media(max-width:760px){html.helm-erpnext-open #helm-theme-fab{position:relative!important}html.helm-erpnext-open #helm-theme-fab::after{content:"";position:absolute;inset:-9px 0}}';
      document.head.appendChild(style);
    }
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
    void build(frame).then(function(){attachQuery(frame);},function(){});
    return true;
  }
  document.addEventListener('click', function (event) {
    if (mount && event.target.closest && event.target.closest('aside.tf-nav button, aside.tf-nav a, aside.tf-nav summary') && !event.target.closest('.helm-erpnext-entry, .helm-nav-handle')) clean();
  }, true);
  var THEME_RETURN = 'helm.skyeye.return-after-theme';
  document.addEventListener('click', function (event) {
    if (!mount || !event.target.closest || !event.target.closest('.helm-theme-panel button[role="menuitemradio"]')) return;
    try { sessionStorage.setItem(THEME_RETURN, '1'); } catch (e) {}
  }, true);
  function wipe() { try { sessionStorage.removeItem(THEME_RETURN); } catch (e) {} var was = loaded; clean(); if (was) location.reload(); }
  window.addEventListener('tf-auth-ended', wipe);
  window.addEventListener('helm-inventory-query-access-changed',function(){closeQuery();if(mount&&window.__helmSkyeyeFrame)attachQuery(window.__helmSkyeyeFrame);});
  window.addEventListener('storage', function (event) { if (event.key === null || event.key === 'trqn_helm_signed_out_v1') wipe(); });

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
    if (!nav) return false;
    var a = nav.querySelector('.helm-erpnext-entry');
    if (!a) {
      a = document.createElement('a');
      a.className = 'helm-fn helm-erpnext-entry';
      a.href = TARGET;
      var anchor = nav.querySelector('.helm-project-search') || nav.querySelector('details.helm-projects') || null;
      if (anchor) nav.insertBefore(a, anchor); else nav.appendChild(a);
    }
    if (a.textContent !== LABEL) a.textContent = LABEL;
    if (!a.__erpnextClick) { a.__erpnextClick = 1; a.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (e.target.closest('.helm-nav-handle')) return; open(a); }); }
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
    if (ensure()) { restoreAfterTheme(); watch(); return; }
    var tries = 0, t = setInterval(function () {
      tries++;
      if (ensure() || tries > 40) { clearInterval(t); restoreAfterTheme(); watch(); }
    }, 250);
  }
  function watch() {
    new MutationObserver(function () { if (mount && (!mount.isConnected || !document.querySelector('section.tf-board:not(#helm-erpnext)'))) clean(); ensure(); }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
