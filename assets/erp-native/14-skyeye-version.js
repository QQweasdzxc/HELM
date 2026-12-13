(function(root){'use strict';
 const release='skyeye-helm-only-r1';
 const site='https://qqweasdzxc.github.io/HELM/';
 const api='https://api.github.com/repos/QQweasdzxc/HELM';
 const validSha=/^[a-f0-9]{40}$/;
 const validIso=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/;
 function format(stamp){
  if(typeof stamp!=='string'||!validIso.test(stamp)||!Number.isFinite(Date.parse(stamp)))return '';
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(stamp)).map(x=>[x.type,x.value]));
  return parts.year+parts.month+parts.day+'-'+parts.hour+parts.minute;
 }
 function deploymentsOf(rows,sha){
  if(!Array.isArray(rows)||rows.length===0||rows.length>=30)return [];
  return rows.filter(x=>x.sha===sha&&x.environment==='github-pages'&&x.ref==='main'&&Number.isSafeInteger(x.id)&&validIso.test(x.created_at||'')).sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at)||a.id-b.id);
 }
 function statusOf(rows,dep){
  if(!Array.isArray(rows)||rows.length>=30)return null;
  return rows.filter(x=>x.state==='success'&&x.environment==='github-pages'&&x.environment_url===site&&format(x.created_at)&&x.created_at>=dep.created_at&&Number.isSafeInteger(x.id)).sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at)||a.id-b.id)[0]||null;
 }
 async function load({fetcher=root.fetch.bind(root),commit,storage=root.localStorage}={}){
  async function get(u){const r=await fetcher(u,{method:'GET',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(7000)});if(!r.ok)throw Error('unavailable');return r.json();}
  const sha=typeof commit==='string'&&validSha.test(commit)?commit:'';if(!sha)return null;
  const cacheKey='helm-skyeye-deployment-v1|'+release+'|'+sha;
  try {const saved=JSON.parse(storage?.getItem(cacheKey)||'null');if(saved?.commit===sha&&format(saved.stamp)&&Number.isSafeInteger(saved.deployment)&&Number.isSafeInteger(saved.status))return saved;}catch{}
  const matches=deploymentsOf(await get(api+'/deployments?environment=github-pages&sha='+sha+'&per_page=30'),sha);
  for(const dep of matches){const selected=statusOf(await get(api+'/deployments/'+dep.id+'/statuses?per_page=30'),dep);if(!selected)continue;
   const result={commit:sha,stamp:selected.created_at,deployment:dep.id,status:selected.id};try{storage?.setItem(cacheKey,JSON.stringify(result));}catch{}return result;}
  return null;
 }
 function apply(shadowRoot,commit){
  const footers=()=>Array.from(shadowRoot.querySelectorAll('[data-skyeye-version]'));
  if(!footers().length)return;
  let attempts=0;
  async function check(){
   attempts++;
   try {const meta=await load({commit});if(meta){for(const f of footers()){f.textContent='版本：'+format(meta.stamp);f.setAttribute('datetime',meta.stamp);f.dataset.commit=meta.commit;f.dataset.deployment=String(meta.deployment);}return;}}catch{}
   if(attempts<3&&shadowRoot.host.isConnected)root.setTimeout(check,attempts*20000);
   else for(const f of footers())f.textContent='版本：上線時間尚未確認';
  }
  void check();
 }
 root.HelmSkyeyeVersion=Object.freeze({release,format,load,apply});
})(globalThis);
