// Replayable delta: pinned live bundle index-DAxkR1PA.js (sha256 recorded in PROVENANCE) + ops routes hook.
// usage: node apply-delta.mjs <pinned index-DAxkR1PA.js> <out.js>   (needs esbuild)
import fs from 'fs';import {buildSync} from 'esbuild';
const [,, src, out]=process.argv;
let s=fs.readFileSync(src,'utf8');
const b=buildSync({entryPoints:['ops-routes.ts'],bundle:true,format:'iife',globalName:'__helmOps',write:false,minify:true,target:'es2022'}).outputFiles[0].text;
const must=(a,x,y)=>{const n=s.split(a).length-1;if(n!==1)throw Error('anchor count '+n+' for '+x);s=s.replace(a,()=>y);};
const hook=b+'var __opsI,__opsK;function __opsR(){return(__opsI&&__opsK===Et)?__opsI:(__opsK=Et,__opsI=__helmOps.createOpsRoutes({rpc:__helmOps.createRpc({url:ce.url,anonKey:ce.anonKey,token:()=>Tt,renew:Nt,gen:()=>Et,onAuthEnded:()=>{Mt(),window.dispatchEvent(new Event(`tf-auth-ended`))}}),reload:async()=>{await It()},snapshot:()=>Dt,project:e=>yt(e,Dt.prefix,Dt),detail:e=>Rt(e),forget:e=>void Ot.delete(e),commentView:(e,t)=>Xt(e,t),cachedDetails:()=>Ot.entries()}))}';
must('var Qt=!0;','Qt','\n'+hook+'\nvar Qt=!0;');
// read hook: archived list + project readme
must('if(!Dt)throw Error(`請先登入`);let r=new URL(e,location.origin),i=r.pathname,a;','Vt','if(!Dt)throw Error(`請先登入`);let r=new URL(e,location.origin),i=r.pathname,a;{let q=__opsR();await(q.ld??=q.load());let o=await q.read(i,r.searchParams);if(o!==void 0)return o}');
// write hook: fall-through
must('}else throw Error(`此操作尚未承接，未送出`);if(s.state!==`committed`)','Zt','}else{let o2=await __opsR().write(n,r,a);if(o2!==void 0)return o2;throw Error(`此操作尚未承接，未送出`)}if(s.state!==`committed`)');
must('.map(e=>yt(e,Dt.prefix,Dt))}}if(a=i.match(','list','.map(e=>__opsR().taskView(e))}}if(a=i.match(');
must('Dt.prefix,Dt)}}if(a=i.match(/^\\/api\\/tasks\\/([^/]+)\\/comments$/))','detail','Dt.prefix,Dt))}}if(a=i.match(/^\\/api\\/tasks\\/([^/]+)\\/comments$/))');
must('return{task:yt({...e.issue,labels:e.labels,property_definitions:e.property_definitions,label_catalog:e.label_catalog,property_members:e.property_members,actors:e.actors},Dt.prefix,Dt','detail2','return{task:await __opsR().decorate(yt({...e.issue,labels:e.labels,property_definitions:e.property_definitions,label_catalog:e.label_catalog,property_members:e.property_members,actors:e.actors},Dt.prefix,Dt');
// assign via PATCH
must('if(!t||a.version!==t.revision)throw Error(`任務版本已變更，請重讀`);if(Object.hasOwn(a,`status`))','assign','if(!t||a.version!==t.revision)throw Error(`任務版本已變更，請重讀`);if(Object.hasOwn(a,`assigneeTarget`)){if(Object.keys(a).some(e=>![`version`,`assigneeTarget`].includes(e)))throw Error(`指派需獨立變更，未送出`);return await __opsR().assign(e,a.version,a.assigneeTarget)}if(Object.hasOwn(a,`status`))');
fs.writeFileSync(out,s);console.log('ok',s.length);
