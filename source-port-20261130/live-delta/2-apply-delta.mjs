// Replayable delta: pinned live bundle index-DAxkR1PA.js (sha256 recorded in PROVENANCE) + ops routes hook.
// usage: node apply-delta.mjs <pinned index-DAxkR1PA.js> <out.js>   (needs esbuild)
import fs from 'fs';import {buildSync} from 'esbuild';
const [,, src, out]=process.argv;
let s=fs.readFileSync(src,'utf8');
const b=buildSync({entryPoints:['ops-routes.ts'],bundle:true,format:'iife',globalName:'__helmOps',write:false,minify:true,target:'es2022'}).outputFiles[0].text;
const must=(a,x,y)=>{const n=s.split(a).length-1;if(n!==1)throw Error('anchor count '+n+' for '+x);s=s.replace(a,()=>y);};
const hook=b+'var __opsI,__opsK;function __opsR(){return(__opsI&&__opsK===Et)?__opsI:(__opsK=Et,__opsI=__helmOps.createOpsRoutes({rpc:Pt,reload:async()=>{await It()},snapshot:()=>Dt,project:e=>yt(e,Dt.prefix,Dt),detail:e=>Rt(e),forget:e=>void Ot.delete(e),commentView:(e,t)=>Xt(e,t),cachedDetails:()=>Ot.entries()}))}';
must('var Qt=!0;','Qt','\n'+hook+'\nvar Qt=!0;');
// read hook: archived list + project readme
must('if(!Dt)throw Error(`請先登入`);let r=new URL(e,location.origin),i=r.pathname,a;','Vt','if(!Dt)throw Error(`請先登入`);let r=new URL(e,location.origin),i=r.pathname,a;{let o=await __opsR().read(i,r.searchParams);if(o!==void 0)return o}');
// write hook: fall-through
must('}else throw Error(`此操作尚未承接，未送出`);if(s.state!==`committed`)','Zt','}else{let o2=await __opsR().write(n,r,a);if(o2!==void 0)return o2;throw Error(`此操作尚未承接，未送出`)}if(s.state!==`committed`)');
fs.writeFileSync(out,s);console.log('ok',s.length);
