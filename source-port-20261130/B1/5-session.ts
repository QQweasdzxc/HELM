/* Reconstructed from live 11/27 behaviour (je/ke/Me). Minimal: reads the shared-session record, enforces the
   signed-out epoch, and rejects expired tokens. NOT yet ported: cross-tab renew lock, refresh, step-up. */
export const SESSION_KEY='zhuge_ai_os_google_auth_session_v1',SIGNED_OUT_KEY='trqn_helm_signed_out_v1';
export function jwtClaims(t:string|null|undefined):any{try{return JSON.parse(atob((t||'').split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));}catch{return null;}}
export function storedSession(now=Date.now()):{access_token:string}|null{
 let r:any;try{r=JSON.parse(localStorage.getItem(SESSION_KEY)||'null');}catch{throw Error('登入紀錄無法讀取，請重新登入');}
 if(!r||(r._trqn_epoch??null)!==localStorage.getItem(SIGNED_OUT_KEY))return null;
 const c=jwtClaims(r.access_token);if(!c||typeof c.sub!=='string'||typeof c.session_id!=='string'||!(c.exp*1000>now+30000))return null;
 return r;
}
