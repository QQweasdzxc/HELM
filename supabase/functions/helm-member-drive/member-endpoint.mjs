import {limited} from './limits.mjs';
const keys=['expectedOwner','googleAccessToken','googleRefreshToken'];
const ORIGIN='https://qqweasdzxc.github.io';
const codes=new Set(['DRIVE_ACCESS_REQUIRED','DRIVE_OWNER_MISMATCH','DRIVE_REAUTHORIZE','DRIVE_SCOPE_REQUIRED','DRIVE_ALLOCATE_FAILED','DRIVE_FOLDER_UNAVAILABLE','DRIVE_FOLDER_PENDING','DRIVE_CONNECT_BUSY','BAD_PICK','PICK_NOT_AVAILABLE','PICK_TOO_LARGE','PICK_UNSUPPORTED_TYPE','PICK_NO_TEXT','PICK_TEXT_INVALID','DRIVE_CONNECTION_REQUIRED','PICKER_NOT_CONFIGURED']);
export function createMemberDriveEndpoint({authorize,service,pickerConfig,ingest}){
 return async (req,op)=>{
  const origin=req.headers.get('Origin')||'';
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',Vary:'Origin',...(origin===ORIGIN?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':'authorization,apikey,content-type'}:{})};
  const send=(body,status=200)=>Response.json(body,{status,headers});
  if(origin!==ORIGIN)return send({code:'ORIGIN_REQUIRED'},403);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(req.method!=='POST')return send({code:'METHOD_NOT_ALLOWED'},405);
  try{
   const identity=await authorize(req.headers.get('Authorization')||'');
   if(op==='drive-status')return send(await service().status(identity));
   if(op==='drive-disconnect')return send(await service().disconnect(identity));
   if(op==='drive-picker-token'){
    const config=pickerConfig();
    if(!config?.developerKey||!config?.appId)return send({code:'PICKER_NOT_CONFIGURED'},503);
    const grant=await service().memberAccess(identity);
    await grant.assertCurrent();
    return send({appId:config.appId,developerKey:config.developerKey,accessToken:grant.access});
   }
   if(op==='drive-pick-register'){
    const body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await limited(req,4096)));
    if(!body||Object.keys(body).join(',')!=='fileIds')return send({code:'BAD_PICK'},400);
    return send(await ingest(identity,body.fileIds));
   }
   if(op!=='drive-connect')return send({code:'ACTION_UNSUPPORTED'},400);
   const args=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await limited(req,16000)));
   if(!args||Object.getPrototypeOf(args)!==Object.prototype||Object.keys(args).sort().join(',')!==keys.join(',')||keys.some(k=>typeof args[k]!=='string'||!args[k]||args[k].length>8192))return send({code:'INVALID_REQUEST'},400);
   return send(await service().connect(identity,args));
  }catch(e){const code=codes.has(e?.code)?e.code:'DRIVE_CONNECTION_UNAVAILABLE';return send({code},code==='DRIVE_ACCESS_REQUIRED'?403:409);}
 };
}
