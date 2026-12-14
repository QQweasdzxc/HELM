/* Ordinary read coordinator. Permission checks and write receipts do not use this scheduler. */
(function(root){
  'use strict';
  if(root.HelmRefresh)return;
  var active=new Map(), fresh=new Map();
  var scopes=new Set(['workspace','voyage','vendors','invest','skyeye','shortcuts']);
  function blocked(scope){
    var doc=root.document, focus=doc.activeElement;
    while(focus?.shadowRoot?.activeElement)focus=focus.shadowRoot.activeElement;
    return doc.visibilityState!=='visible'||!!doc.querySelector('dialog[open],[aria-modal="true"],[role="dialog"],[role="menu"],#hv-form-wrap,.is-dragging,.helm-nav-dragging')||
      !!focus&&(focus.matches?.('input,textarea,select')||focus.isContentEditable);
  }
  function run(scope,reason,task,options){
    if(!scopes.has(scope))throw Error('Unregistered refresh surface');
    options=options||{};
    var quiet=['background','focus','visible'].includes(reason);
    var valid=()=>!options.current||options.current();
    var canApply=()=>valid()&&(!quiet||(!blocked(scope)&&(!options.busy||!options.busy())));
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
  function every(ms,task){return root.setInterval(()=>{if(root.document.visibilityState==='visible')void task();},ms);}
  function onReturn(task){
    var onFocus=()=>{if(root.document.visibilityState==='visible')void task('focus');};
    var onVisible=()=>{if(root.document.visibilityState==='visible')void task('visible');};
    root.addEventListener('focus',onFocus);
    root.document.addEventListener('visibilitychange',onVisible);
    return()=>{root.removeEventListener('focus',onFocus);root.document.removeEventListener('visibilitychange',onVisible);};
  }
  root.HelmRefresh=Object.freeze({run,every,onReturn,cadenceMs:180000});
})(window);
