// usage: node flip-controls.mjs <delta.js> <out.js>. Flips ONLY archive menu item and archived tab. Each anchor must match once.
import fs from 'fs';
const [,,src,out]=process.argv;let s=fs.readFileSync(src,'utf8');
const must=(a,b,n)=>{const c=s.split(a).length-1;if(c!==1)throw Error('anchor '+n+' count '+c);s=s.replace(a,()=>b);};
must('{disabled:!0,label:h(`歸檔議題（尚未接入）`,`Archive issue (not connected)`)','{disabled:!1,label:h(`歸檔議題`,`Archive issue`)','archive-menu');
must('disabled:e===`archived`,title:e===`archived`?`封存來源尚未接入`:`${n} ${a}`','disabled:!1,title:`${n} ${a}`','archived-tab');
fs.writeFileSync(out,s);console.log('ok',s.length);
