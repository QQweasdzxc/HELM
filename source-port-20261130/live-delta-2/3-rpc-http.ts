/* HELM ops rpc over PostgREST: keeps HTTP status + pg code on errors so task-ops can tell a business
   rejection (4xx, clear pending) from an unknown outcome (5xx/network, keep pending, replay same id). */
export type RpcEnv={url:string,anonKey:string,token:()=>string|null,renew:()=>Promise<any>,gen:()=>number,onAuthEnded:()=>void};
export function createRpc(E:RpcEnv){
 return async(name:string,body:any)=>{
  if(!E.token())throw Error('請先登入');
  await E.renew();const g=E.gen();
  let r:Response;
  try{r=await fetch(E.url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:E.anonKey,Authorization:'Bearer '+E.token(),'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});}
  catch{throw Object.assign(Error('網路中斷，結果待確認'),{status:0});}
  if(g!==E.gen())throw Error('登入已改變');
  if(!r.ok){
   let j:any=null;try{j=await r.json();}catch{}
   if(r.status===401||r.status===403)E.onAuthEnded();
   throw Object.assign(Error((j&&j.message)||'正式操作未完成'),{status:r.status,pgcode:j&&j.code});
  }
  try{return await r.json();}catch{throw Object.assign(Error('回應無法解析，結果待確認'),{status:0});}
 };
}
