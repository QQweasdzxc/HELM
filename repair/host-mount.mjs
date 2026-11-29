// Caller is supplied by the actual host's existing in-memory auth boundary.
// This module never asks an SDK to refresh/read storage or adopts worker tokens.
export async function mountRepair({container,callerBearer,assertCaller=()=>{},onClose=()=>{},fetchImpl=fetch,recovery=false}){
 assertCaller();if(!(container instanceof HTMLElement)||!/^Bearer \S+$/.test(callerBearer))throw Error('HOST_CAPABILITY');
 const response=await fetchImpl(new URL('./repair.html',import.meta.url),{cache:'no-store',credentials:'same-origin'});if(!response.ok)throw Error('UI_LOAD');
 const doc=new DOMParser().parseFromString(await response.text(),'text/html');
 const main=doc.querySelector('main'),style=doc.querySelector('style');if(!main||!style)throw Error('UI_TEMPLATE');
 const shadow=container.attachShadow({mode:'closed'});style.textContent+=':host{display:block;font:17px/1.7 system-ui,sans-serif;color:#1e293b;background:#f5f6f8}main{margin:0 auto;box-sizing:border-box;width:100%}';shadow.append(style,main);
 // Page controller is deliberately scoped to this mount instead of global IDs.
 const {mountRepairPage}=await import('./repair-page.mjs');assertCaller();return mountRepairPage(shadow,callerBearer,{assertCaller,onClose,recovery});
}
