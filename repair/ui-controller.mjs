// Isolated UI controller. Holds only caller bearer in memory supplied by host.
// No SDK session adoption, storage, timer retry or verification-code retention.
export function createRepairUI({send,openPopup,reservePopup,navigatePopup,origin,show}){
 let tx=null,popup=null,nonce=null,busy=false,stopped=false,committed=false;
 async function call(action,extra={}){if(busy||stopped)throw Error('STOPPED');busy=true;try{const r=await send({action,...(tx?{transaction:tx}:{}),...extra});if(r.status==='committed')committed=true;if(r.status==='uncertain'){stopped=true;show('登入結果未能確認，已停止，沒有自動重試。');}return r;}catch{stopped=true;show('登入結果未能確認，已停止，沒有自動重試。');throw Error('UNCERTAIN');}finally{busy=false;}}
 return {
  async start(){if(reservePopup){popup=reservePopup();if(!popup)throw Error('POPUP_BLOCKED');}let r;try{r=await call('start');}catch(e){popup?.close?.();throw e;}if(!r.transaction||!r.authorize_url||!r.nonce)throw Error('START');const u=new URL(r.authorize_url);if(u.origin!==origin||u.pathname!=='/auth/v1/authorize')throw Error('AUTHORIZE_ORIGIN');tx=r.transaction;nonce=r.nonce;if(reservePopup)navigatePopup(popup,r.authorize_url);else popup=openPopup(r.authorize_url);if(!popup)throw Error('POPUP_BLOCKED');return r.status;},
  async message(e){if(stopped||busy||!tx||e.origin!==new URL(location.href).origin||e.source!==popup||e.data?.type!=='worklog-repair-code'||e.data.nonce!==nonce)return false;nonce=null;await call('exchange',{code:e.data.code});return true;},
  async verify(input){const code=input.value;input.value='';if(!/^\d{6}$/.test(code))throw Error('CODE');return call('verify',{code});},
  async commit(){if(committed)return {status:'committed'};return call('commit');},async cancel(){if(committed)return {status:'committed'};return call('cancel');},dispose(){stopped=true;nonce=null;popup?.close?.();},get committed(){return committed;},get stopped(){return stopped;}
 }
}
