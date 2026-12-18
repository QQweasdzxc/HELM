/* Ordinary read coordinator. Permission checks and write receipts do not use this scheduler.
   原則（2026-12-18 本人確認）：背景更新/同步不得打斷前台操作——
   不清除輸入、不搶焦點、不跳捲動、不關彈窗選單、不用整頁重繪覆蓋正在編輯的內容。
   重新整理間隔只有一個設定：localStorage 'helm_sync_interval_min'（分鐘，1–60，預設 3），
   航行設定可調；所有背景刷新路徑都讀這裡，改了立即生效、不用重新整理頁面。 */
(function(root){
  'use strict';
  if(root.HelmRefresh)return;
  var active=new Map(), fresh=new Map(), idleWaiters=new Map();
  var scopes=new Set(['workspace','voyage','vendors','invest','skyeye','shortcuts']);
  var DEFAULT_MIN=3, STORAGE_KEY='helm_sync_interval_min';
  function intervalMin(){
    try{
      var v=parseFloat(root.localStorage.getItem(STORAGE_KEY));
      if(v>=1&&v<=60)return v;
    }catch(e){}
    return DEFAULT_MIN;
  }
  function cadenceMs(){return intervalMin()*60000;}
  function setIntervalMin(min){
    var v=Math.min(60,Math.max(1,parseFloat(min)||DEFAULT_MIN));
    try{root.localStorage.setItem(STORAGE_KEY,String(v));}catch(e){}
    try{root.dispatchEvent(new CustomEvent('helm-refresh-interval',{detail:{minutes:v}}));}catch(e){}
    return v;
  }
  function focusedEditable(doc){
    var focus=doc.activeElement;
    while(focus&&focus.shadowRoot&&focus.shadowRoot.activeElement)focus=focus.shadowRoot.activeElement;
    return focus&&(focus.matches&&focus.matches('input,textarea,select')||focus.isContentEditable)?focus:null;
  }
  function blocked(){
    var doc=root.document;
    if(doc.visibilityState!=='visible')return true;
    var overlays=doc.querySelectorAll('dialog[open],[aria-modal="true"],[role="dialog"],[role="menu"],[role="listbox"],.context-menu,.helm-col-menu,.project-dialog,#hv-form-wrap,.is-dragging,.helm-nav-dragging,.helm-col-drag-src');
    for(var i=0;i<overlays.length;i++){var r=overlays[i].getBoundingClientRect();if(r.width>0&&r.height>0)return true;} /* 只算看得見的，隱藏的選單殼不擋背景同步 */
    try{if(doc.querySelector(':popover-open'))return true;}catch(e){}
    return !!focusedEditable(doc);
  }
  /* 資料已抓回來但前台正忙時，把「套用」延後到閒置；同 key 只保留最新一次。 */
  function whenIdle(key,apply){
    if(!blocked()){apply();return;}
    idleWaiters.set(key,apply);
    if(whenIdle.timer)return;
    whenIdle.timer=root.setInterval(function(){
      if(blocked())return;
      root.clearInterval(whenIdle.timer);whenIdle.timer=null;
      var pending=[...idleWaiters.values()];idleWaiters.clear();
      pending.forEach(function(fn){try{fn();}catch(e){}});
    },1000);
  }
  function run(scope,reason,task,options){
    if(!scopes.has(scope))throw Error('Unregistered refresh surface');
    options=options||{};
    var quiet=['background','focus','visible'].includes(reason);
    var valid=()=>!options.current||options.current();
    var canApply=()=>valid()&&(!quiet||(!blocked()&&(!options.busy||!options.busy())));
    var canRead=()=>valid()&&(canApply()||(quiet&&options.fetchWhileBusy&&root.document.visibilityState==='visible'));
    if(!canRead())return Promise.resolve(options.skipped);
    var key=scope+':'+(options.key||'');
    if(quiet&&options.maxAgeMs&&fresh.has(key)&&Date.now()-fresh.get(key)<options.maxAgeMs)return Promise.resolve(options.skipped);
    if(options.join&&active.has(key))return active.get(key);
    var result=Promise.resolve().then(()=>canRead()?task({quiet,canApply}):options.skipped);
    if(quiet)result=result.catch(()=>options.skipped);
    result.then(value=>{if(canApply()&&value!==false&&value!==undefined&&value!==options.skipped)fresh.set(key,Date.now());},()=>{});
    if(options.join){active.set(key,result);result.then(clear,clear);}
    function clear(){if(active.get(key)===result)active.delete(key);}
    return result;
  }
  /* ms 傳入註冊當下的 cadenceMs（舊預設 180000）時，每輪重讀設定，調間隔立即生效。
     回傳 {clear()}；呼叫端不要再用 clearInterval 停它。 */
  function every(ms,task){
    var timer=null,stopped=false;
    function delay(){return ms===180000||ms==null?cadenceMs():ms;}
    var nextAt=Date.now()+delay();
    function loop(){
      if(stopped)return;
      timer=root.setTimeout(function(){
        nextAt+=delay();
        if(nextAt<=Date.now())nextAt=Date.now()+delay(); /* 睡眠喚醒不連環補跑 */
        if(root.document.visibilityState==='visible')void task();
        loop();
      },Math.max(0,nextAt-Date.now()));
    }
    loop();
    return{clear:function(){stopped=true;if(timer)root.clearTimeout(timer);}};
  }
  function onReturn(task){
    var onFocus=()=>{if(root.document.visibilityState==='visible')void task('focus');};
    var onVisible=()=>{if(root.document.visibilityState==='visible')void task('visible');};
    root.addEventListener('focus',onFocus);
    root.document.addEventListener('visibilitychange',onVisible);
    return()=>{root.removeEventListener('focus',onFocus);root.document.removeEventListener('visibilitychange',onVisible);};
  }
  var api={run,every,onReturn,whenIdle,busy:blocked,intervalMin,setIntervalMin};
  Object.defineProperty(api,'cadenceMs',{enumerable:true,get:cadenceMs});
  root.HelmRefresh=Object.freeze(api);
})(window);
