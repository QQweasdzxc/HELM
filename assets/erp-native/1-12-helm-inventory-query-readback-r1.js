(function(root){
  'use strict';
  const registry = root.ErpCanonicalSession;
  if (!registry || root.HelmInventoryQuery) return;
  root.HelmInventoryQueryConfig=root.HelmInventoryQueryConfig||{endpoint:'https://lenpbbhwxyyfwgvjcozf.supabase.co/functions/v1/zg-ledger-bridge',canShow:function(){return true;}};
  const ui = document.createElement.bind(document);
  const el=(tag,text)=>{const n=ui(tag);if(text!==undefined)n.textContent=String(text);return n;};
  const pathKey=/^[a-z0-9-]{1,48}$/;
  const messages={401:'請重新登入 HELM。',403:'這個帳號未獲准查閱盤點。',404:'找不到這筆盤點資料。',503:'盤點資料暫時無法讀取。'};
  function mount(host,{endpoint,session,read=fetch}){
    const endpointURL=new URL(endpoint,location.href);
    if(!['https:',location.protocol].includes(endpointURL.protocol)||endpointURL.username||endpointURL.password||endpointURL.search||endpointURL.hash)throw Error('invalid read endpoint');
    let controller, stamp, generation=0, closed=false, overview, position;
    const nav=el('nav'), list=el('section'), detail=el('section'), columns=el('div');
    const heading=el('h2','盤點查詢'); const status=el('p'); status.setAttribute('role','status');
    columns.className='helm-query-columns'; columns.append(nav,list,detail); host.replaceChildren(heading,status,columns);
    nav.setAttribute('aria-label','據點與位置'); list.setAttribute('aria-label','設備清單'); detail.setAttribute('aria-label','設備明細');
    function wipe(msg=''){controller?.abort(); generation++; overview=position=null; nav.replaceChildren(); list.replaceChildren(); detail.replaceChildren(); status.textContent=msg;}
    function invalidate(){if(stamp&&!session.same(stamp,session.snapshot())){stamp=null;wipe(messages[401]);}}
    async function fetchView(view,keys){
      invalidate();
      const active=session.snapshot(); if(!active||active.expiresAt<=Date.now()){wipe(messages[401]); return;}
      stamp=active;
      if(keys.some(key=>!pathKey.test(key))) {wipe(messages[404]); return;}
      controller?.abort(); const now=++generation; controller=new AbortController(); const {signal}=controller;
      const base=endpointURL.href.replace(/\/$/,'');
      status.textContent='讀取中…';
      const current=()=>!closed && now===generation && session.same(active,session.snapshot()) && (session.snapshot()?.expiresAt??0)>Date.now();
      try {
        const r=await read(base+'/'+[view,...keys].join('/'),{method:'GET',headers:{Authorization:'Bearer '+active.token},cache:'no-store',credentials:'omit',redirect:'error',signal});
        if(!current()){if(now===generation)wipe(messages[401]);return;}
        if(!r.ok){wipe(messages[r.status]||messages[503]);return;}
        const result=await r.json();
        if(!current()){if(now===generation)wipe(messages[401]);return;}
        status.textContent=''; return result;
      } catch {if(current())wipe(messages[503]);else if(now===generation)wipe(messages[401]);}
    }
    function formalState(state){
      if(state==='尚無紀錄')return '尚無正式盤點紀錄';
      if(state==='帳面有設備，尚未盤點')return '帳面有設備，尚無正式盤點紀錄';
      return state;
    }
    function button(label,fn){const n=el('button',label);n.type='button';n.onclick=fn;return n;}
    async function showEquipment(id){
      const key=position?.id;detail.replaceChildren();if(!key)return;
      const item=await fetchView('equipment',[key,id]); if(!item)return;
      detail.replaceChildren(el('h3','設備明細'),el('strong',item.name),el('p','位置：'+item.position),el('p',formalState(item.state)));
      if(item.savedAt)detail.append(el('p','保存時間：'+item.savedAt),el('p','依據：'+item.basis),el('p','紀錄鍵：'+(item.recordId || item.id)));
    }
    async function showPosition(key){
      position=null;list.replaceChildren();detail.replaceChildren();
      const p=await fetchView('position',[key]); if(!p)return;
      position=p; const table=el('table'),head=el('thead'),body=el('tbody'),tr=el('tr');
      tr.append(...['設備／掃描內容','紀錄鍵','狀態'].map(k=>el('th',k))); head.append(tr); table.append(head,body);
      for (const i of p.items){const r=el('tr'),td=el('td');td.append(button(i.name,()=>void showEquipment(i.id)));r.append(td,el('td',i.id),el('td',formalState(i.state)));body.append(r);}
      list.replaceChildren(el('h3',p.label),el('p',formalState(p.state)),p.items.length?table:el('p','無設備明細'));
    }
    async function showOverview(){
      wipe(); const data=await fetchView('overview',[]); if(!data)return;
      overview=data;
      nav.replaceChildren(el('h3',overview.site),...overview.locations.map(p=>button(p.label+' · '+formalState(p.state),()=>void showPosition(p.id))));
      list.append(el('p','請選擇位置。'));
      nav.prepend(el('p','狀態只反映正式盤點紀錄，不含照片證據。'));
    }
    const changed=e=>{if(e.key===null||e.key===registry.key||e.key===registry.epochKey)invalidate();};
    const end=()=>{stamp=null;wipe(messages[401]);};
    const visibility=()=>{if(document.visibilityState==='visible')invalidate();};
    root.addEventListener('storage',changed);root.addEventListener('tf-auth-ended',end);document.addEventListener('visibilitychange',visibility);
    void showOverview();
    return ()=>{closed=true;wipe();root.removeEventListener('storage',changed);root.removeEventListener('tf-auth-ended',end);document.removeEventListener('visibilitychange',visibility);host.replaceChildren();};
  }
  function attach(existingApp){
    const cfg=root.HelmInventoryQueryConfig;
    if(!cfg?.endpoint||typeof cfg.canShow!=='function'||!root.matchMedia('(min-width: 900px)').matches)return ()=>{};
    const session=registry.create({storage:localStorage});
    const stamp=session.snapshot();
    if(!stamp||cfg.canShow(stamp)!==true)return ()=>{};
    const panel=el('section');panel.className='helm-inventory-query';
    panel.setAttribute('aria-label','盤點查詢');
    const disposer=mount(panel,{endpoint:cfg.endpoint,session});
    existingApp.prepend(panel);
    return ()=>{disposer();panel.remove();};
  }
  root.HelmInventoryQuery=Object.freeze({mount,attach});
})(globalThis);
