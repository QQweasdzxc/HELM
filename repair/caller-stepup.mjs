import {createSignatureVerifier} from './signature.mjs';
const BASE='https://lenpbbhwxyyfwgvjcozf.supabase.co',OWNER='ac5afcc7-f045-41a9-8827-eaf085a04c0d',FACTOR='1a4a2c66-ec9f-4a02-87e8-00a352bd6db4';
export function createCallerStepup({anon,lock,capture,unchanged,commit,fetchImpl=fetch,verifySigned=createSignatureVerifier({base:BASE,fetchImpl}),now=Date.now}){
 let used=false,busy=false;
 return async code=>{
  if(used||busy)throw Error('本頁已嘗試驗證，請先人工核對結果，勿重複提交');
  if(!/^\d{6}$/.test(code||''))throw Error('請輸入六位驗證器代碼');
  busy=true;
  try{return await lock(async()=>{
   const before=capture();
   if(before.user!==OWNER||!before.ready)throw Error('請先完成原工作台登入');
   const claims=await verifySigned(before.token);
   function check(c,aal){if(c.sub!==OWNER||c.session_id!==claims.session_id||c.aal!==aal||!Number.isFinite(c.exp)||c.exp*1000<=now())throw Error('工作台登入不符，已停止');}
   check(claims,'aal1');
   const fence=()=>{if(!unchanged(before))throw Error('工作台登入已改變，這次結果未套用');};
   const request=async(path,{token=before.token,body}={})=>{
    fence();const r=await fetchImpl(BASE+'/auth/v1/'+path,{method:body===undefined?'GET':'POST',headers:{apikey:anon,Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
    fence();const value=await r.json().catch(()=>null);fence();if(!r.ok||!value)throw Error('驗證未完成，請先核對後再試');return value;
   };
   const user=await request('user');
   if(user.id!==OWNER||!user.factors?.some(f=>f.id===FACTOR&&f.factor_type==='totp'&&f.status==='verified'))throw Error('找不到原本已驗證的驗證器，已停止');
   fence();used=true;
   const challenge=await request('factors/'+FACTOR+'/challenge',{body:{}});
   if(typeof challenge.id!=='string'||!challenge.id)throw Error('驗證挑戰無法確認');
   const session=await request('factors/'+FACTOR+'/verify',{body:{challenge_id:challenge.id,code}});
   fence();const after=await verifySigned(session.access_token);fence();check(after,'aal2');
   if(typeof session.refresh_token!=='string'||!session.refresh_token)throw Error('驗證回應不完整，已停止');
   if((await request('user',{token:session.access_token})).id!==OWNER)throw Error('驗證後身分不符');
   fence();commit(session,before);return {status:'verified-existing-caller',session_id:after.session_id};
  });}finally{busy=false;code='';}
 };
}
