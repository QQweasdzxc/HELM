import {createMemberDrive,makeGoogleDrive,makeMemberDriveCrypto} from './member-drive.mjs';
import {makeDriveStore} from './store.mjs';
import {createMemberDriveEndpoint} from './member-endpoint.mjs';
import {createKnowledgeIngestion} from './knowledge-ingestion.mjs';
const env=(key:string)=>Deno.env.get(key)||'';
const base=env('SUPABASE_URL'),service=env('SUPABASE_SERVICE_ROLE_KEY'),anon=env('SUPABASE_ANON_KEY');
const legacyOwner='ac5afcc7-f045-41a9-8827-eaf085a04c0d';
const err=(code:string)=>Object.assign(Error(code),{code});
const actions=new Set(['drive-status','drive-connect','drive-disconnect','drive-picker-token','drive-pick-register']);
async function rpc(name:string,body:unknown,auth='Bearer '+service,key=service){
 const r=await fetch(base+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,Authorization:auth,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw err('DRIVE_CONNECTION_UNAVAILABLE');return r.json();
}
let drive:any;
function driveService(){
 if(!drive){
  const secret=env('HELM_MEMBER_DRIVE_KEY'),clientId=env('GOOGLE_CLIENT_ID'),clientSecret=env('GOOGLE_CLIENT_SECRET');
  if(!secret||!clientId||!clientSecret)throw err('DRIVE_CONNECTION_UNAVAILABLE');
  drive=createMemberDrive({store:makeDriveStore({base,service}),google:makeGoogleDrive({clientId,clientSecret}),sealer:makeMemberDriveCrypto(secret)});
 }
 return drive;
}
const endpoint=createMemberDriveEndpoint({
 async authorize(auth:string){
  if(!/^Bearer [^\s]{1,8180}$/.test(auth))throw err('DRIVE_ACCESS_REQUIRED');
  const r=await fetch(base+'/auth/v1/user',{headers:{apikey:anon,Authorization:auth},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw err('DRIVE_ACCESS_REQUIRED');
  const u=await r.json();if(!u.id||!u.email||u.is_anonymous||u.id===legacyOwner)throw err('DRIVE_ACCESS_REQUIRED');
  const raw=await rpc('resolve_app_access',{},auth,anon), decision=Array.isArray(raw)?raw[0]:raw;
  if(decision?.status!=='APPROVED'||decision.user_id&&decision.user_id!==u.id||await rpc('helm_feature_allowed_v1',{p_feature:'worklog'},auth,anon)!==true)throw err('DRIVE_ACCESS_REQUIRED');
  return {id:u.id,email:u.email,eligible:true};
 },
 service:driveService,
 pickerConfig:()=>({appId:'857474892718',developerKey:env('HELM_DRIVE_PICKER_BROWSER_KEY')}),
 ingest:(identity:any,ids:any)=>createKnowledgeIngestion({memberDrive:driveService(),register:({owner,generation,files}:any)=>rpc('helm_register_member_drive_knowledge_v1',{p_owner:owner,p_generation:generation,p_items:files})})(identity,ids)
});
Deno.serve((req:Request)=>{
 const u=new URL(req.url), names=[...u.searchParams.keys()], op=u.searchParams.get('operation')||'';
 if(names.length!==1||names[0]!=='operation'||!actions.has(op))return Response.json({code:'ACTION_UNSUPPORTED'},{status:400,headers:{'Cache-Control':'no-store'}});
 return endpoint(req,op);
});
