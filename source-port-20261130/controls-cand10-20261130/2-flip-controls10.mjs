// usage: node flip-controls10.mjs <delta.js> <out.js>. cand9 anchors + copy menu, project create menu, readme tab, labels panel picker. Each anchor must match exactly once.
import fs from 'fs';
const [,,src,out]=process.argv;let s=fs.readFileSync(src,'utf8');
const must=(a,b,n)=>{const c=s.split(a).length-1;if(c!==1)throw Error('anchor '+n+' count '+c);s=s.replace(a,()=>b);};
must('{disabled:!0,label:h(`歸檔議題（尚未接入）`,`Archive issue (not connected)`)','{disabled:!1,label:h(`歸檔議題`,`Archive issue`)','archive-menu');
must('disabled:e===`archived`,title:e===`archived`?`封存來源尚未接入`:`${n} ${a}`','disabled:!1,title:`${n} ${a}`','archived-tab');
must('children:e===`archived`?`?`:a})]},e)','children:a})]},e)','archived-count');
must('(0,K.jsx)(`div`,{className:`archive-capability-note`,role:`note`,children:u(`封存功能尚未連接，封存數量未知。此處顯示未封存任務。`,`Archive is not connected; archived count is unknown. This view shows active issues.`)}),','null,','archive-note');
must('o(`封存資料尚未接入，不代表零筆。`,`Archive data is not connected, not zero.`)','o(`目前沒有已歸檔議題`,`No archived issues`)','archived-empty');
must('function ta(e,t){return ea(e,`false`,t)}','function ta(e,t){return ea(e,`false`,t)}function __archT(e,t){return ea(e,`true`,t)}','archived-fn');
must('Promise.all([ta(r,t.signal),Promise.resolve([])])','Promise.all([ta(r,t.signal),__archT(r,t.signal).catch(e=>(U(Ln(e)),[]))])','archived-load');
must('N?M(`封存資料尚未接入，不代表零筆。`,`Archive data is not connected, not zero.`)','N?M(`目前沒有已歸檔議題`,`No archived issues`)','archived-empty-sidebar');
must('let o2=await __opsR().write(n,r,a);','let o2;try{o2=await __opsR().write(n,r,a)}catch(x){throw x&&(x.status===409||/VERSION_CONFLICT|version.?conflict/i.test(String(x.message||``)+String(x.pgcode||``)))?new yi(409,{error:{code:`VERSION_CONFLICT`,message:`該議題已在其他位置更新`}}):x}','conflict-map');
// relation controls (parent / sub-issue / related add, relation remove)
for(const k of ['subIssue','parent','related'])must('className:de===`'+k+'`?`is-open`:void 0,type:`button`,disabled:!0,title:`關係寫入尚未接入`','className:de===`'+k+'`?`is-open`:void 0,type:`button`,disabled:!1','rel-menu-'+k);
must('disabled:!0,title:`關係變更尚未接入`,onClick:n','disabled:!1,onClick:n','rel-remove');
must('candidates:u,disabled:!0,onSelect:async t=>{s(!0);try{await r(e,`parent`,t.id)}','candidates:u,disabled:!1,onSelect:async t=>{s(!0);try{await r(e,`parent`,t.id)}','rel-parent-picker');
must('candidates:g,disabled:!0,onSelect:async t=>{c(t.id);try{await r(t,`parent`,e.id)}','candidates:g,disabled:!1,onSelect:async t=>{c(t.id);try{await r(t,`parent`,e.id)}','rel-subissue-picker');
must('"aria-haspopup":`menu`,disabled:!0,title:`留言編輯與刪除尚未接入`,"aria-expanded":ge===i.id','"aria-haspopup":`menu`,"aria-expanded":ge===i.id','comment-menu-trigger');
must('open:N===`assignee`,disabled:!0,title:`現有指派可讀，變更尚未接入`,','open:N===`assignee`,','assignee-detail');
must('value:t,disabled:!0,onChange:t=>void s(e,{assigneeTarget:t.target.value})','value:t,onChange:t=>void s(e,{assigneeTarget:t.target.value})','assignee-select');
must('{disabled:!0,label:h(`建立副本（尚未接入）`,`Create copy (not connected)`)','{disabled:!1,label:h(`建立副本`,`Create copy`)','copy-menu');
must('disabled:!0,title:`新增專案尚未接入`,onClick:ga','disabled:!1,onClick:ga','project-create-menu');
must('disabled:!0,title:`專案檔案尚未接入`,onClick:()=>ci(`readme`)','disabled:!1,onClick:()=>ci(`readme`)','readme-tab');
must('(0,K.jsx)(Pm,{availableLabels:s,selectedLabels:M,disabled:!0,open:le===`labels`','(0,K.jsx)(Pm,{availableLabels:s,selectedLabels:M,disabled:!1,open:le===`labels`','labels-panel-picker');
fs.writeFileSync(out,s);console.log('ok',s.length);
