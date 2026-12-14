(function(root){
  'use strict';
  const registry=root.ErpCanonicalSession;
  if(!registry||root.HelmInventoryQuery)return;
  root.HelmInventoryQueryConfig=root.HelmInventoryQueryConfig||{endpoint:'https://lenpbbhwxyyfwgvjcozf.supabase.co/functions/v1/zg-ledger-bridge',canShow:()=>true};
  const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  const key=/^[a-z0-9-]{1,48}$/;
  const normalize=text=>String(text??'').replace(/\s+/g,' ').trim();
  const siteLabel=site=>({'台北重北':'台北・重慶北','台北永春':'台北・永春','桃園蘆竹':'桃園・蘆竹・航空城堡'})[site]||site;
  const stateLabel=state=>({'尚無紀錄':'尚無正式盤點紀錄','帳面有設備，尚未盤點':'帳面有設備，尚無正式盤點紀錄'})[state]||state;
  const messages={401:'請重新登入 HELM。',403:'這個帳號未獲准查閱盤點。',404:'找不到這筆盤點資料。',503:'盤點資料暫時無法讀取。'};
  function button(text,action){const node=el('button',text);node.type='button';node.onclick=action;return node;}
  function select(label,placeholder,onchange){
    const wrap=el('label'),input=el('select');wrap.append(el('span',label),input);
    function options(values){input.replaceChildren(new Option(placeholder,''),...values.map(([value,text])=>new Option(text,value)));}
    options([]);input.onchange=()=>onchange(input.value);return {wrap,input,options};
  }
  function join(overview,ledger){
    const cols=['事件鍵','類型','圖版本','據點','區域','座位編號','資產編號','內容JSON','時間','經手人'];
    if(!Array.isArray(overview?.locations)||!Array.isArray(ledger?.rows)||ledger.rows.length>=9999||ledger.header?.join('|')!==cols.join('|'))throw Error('資料格式未核對');
    const maps=root.ErpSeatMapCore.reduce(root.ErpLocationSeed.mergeRows(ledger.rows)), seats=new Map(), duplicates=new Set();
    for(const m of maps)for(const s of m.seats){
      const id=m.id+'-'+s.number, label=normalize(s.rawLabel||(m.zone+' '+s.number));
      if(seats.has(id))duplicates.add(id);
      seats.set(id,{id,label,site:m.site,zone:m.zone});
    }
    const occurrences=new Map();for(const row of overview.locations)occurrences.set(row?.id,(occurrences.get(row?.id)||0)+1);
    const groups=new Map();let unmatched=0;
    for(const row of overview.locations){
      const match=seats.get(row?.id);
      if(!match||typeof row.state!=='string'||!key.test(row.id)||duplicates.has(row.id)||occurrences.get(row.id)!==1||match.label!==normalize(row.label)){unmatched++;continue;}
      const group=groups.get(match.site)||[];group.push(match);groups.set(match.site,group);
    }
    return {groups,unmatched};
  }
  function mount(host,{endpoint,session,read=fetch}){
    const uri=new URL(endpoint,location.href);
    if(uri.protocol!=='https:'||uri.username||uri.password||uri.search||uri.hash)throw Error('invalid read endpoint');
    const base=uri.href.replace(/\/$/,''), status=el('p'), note=el('p','只顯示正式盤點資料中的狀態，不含照片證據。'),columns=el('div');
    status.setAttribute('role','status');note.className='helm-query-note';columns.className='helm-query-columns';
    const nav=el('nav'),list=el('section'),detail=el('section');
    nav.setAttribute('aria-label','據點與座位');list.setAttribute('aria-label','目前查詢位置與盤點紀錄');detail.setAttribute('aria-label','設備明細');detail.hidden=true;
    columns.append(nav,list,detail);host.replaceChildren(el('h2','盤點查詢'),note,status,columns);
    let stamp, controller, generation=0, closed=false, selectedSite='', selectedSeat=null, groups=new Map();
    const siteMenu=select('1. 據點','選擇據點',chooseSite), seatMenu=select('2. 座位','選擇座位',chooseSeat);
    nav.append(siteMenu.wrap,seatMenu.wrap);siteMenu.input.disabled=true;seatMenu.input.disabled=true;
    function cancel(){controller?.abort();generation++;}
    function begin(){cancel();controller=new AbortController();return {seq:generation,signal:controller.signal};}
    function identity(seat=selectedSeat){return [siteLabel(selectedSite),seat?.zone?.replace(/^航空城堡\s*\/\s*/,''),seat?.label].filter(Boolean).join('／');}
    function current(ctx){return !closed&&ctx.seq===generation&&session.same(stamp,session.snapshot())&&(session.snapshot()?.expiresAt??0)>Date.now();}
    function clearDetail(){detail.hidden=true;detail.replaceChildren();}
    function reset(message){
      cancel();groups=new Map();selectedSite='';selectedSeat=null;siteMenu.options([]);siteMenu.input.disabled=true;seatMenu.options([]);seatMenu.input.disabled=true;
      clearDetail();list.replaceChildren(el('h3','尚未選擇據點'),el('p',message));status.textContent='';
    }
    function invalidate(){if(!stamp||!session.same(stamp,session.snapshot())||stamp.expiresAt<=Date.now()){stamp=null;reset(messages[401]);}}
    async function get(path,ctx){
      const r=await read(base+path,{method:'GET',headers:{Authorization:'Bearer '+stamp.token,'x-zg-erp-protocol':'shared-round-v1'},cache:'no-store',credentials:'omit',redirect:'error',signal:ctx.signal});
      if(!current(ctx))return null;if(!r.ok)throw Error(messages[r.status]||messages[503]);return r.json();
    }
    function failed(ctx,error){if(current(ctx))reset(error.message||messages[503]);else if(ctx.seq===generation&&!closed)invalidate();}
    function chooseSite(site){
      if(!stamp||!session.same(stamp,session.snapshot())||stamp.expiresAt<=Date.now()){invalidate();return;}
      cancel();clearDetail();selectedSeat=null;selectedSite=groups.has(site)?site:'';
      const seats=groups.get(selectedSite)||[];seatMenu.options(seats.map(s=>[s.id,`${s.zone.replace(/^航空城堡\s*\/\s*/,'')}／${s.label}`]));seatMenu.input.disabled=!seats.length;
      list.replaceChildren(el('h3',selectedSite?identity():'尚未選擇據點'),el('p',selectedSite?'請選擇座位後查詢。':'請先選擇據點，再選座位。'));
    }
    async function chooseSeat(id){
      if(!stamp||!session.same(stamp,session.snapshot())||stamp.expiresAt<=Date.now()){invalidate();return;}
      cancel();clearDetail();selectedSeat=(groups.get(selectedSite)||[]).find(s=>s.id===id)||null;
      if(!selectedSeat){chooseSite(selectedSite);return;}
      const seat=selectedSeat, title=identity(), ctx=begin();list.replaceChildren(el('h3',title),el('p','讀取這個座位的紀錄…'));
      try{
        const result=await get('/position/'+seat.id,ctx);if(!current(ctx)){if(ctx.seq===generation&&!closed)invalidate();return;}
        if(result?.id!==seat.id||normalize(result.label)!==seat.label||!Array.isArray(result.items))throw Error('座位身分無法核對，未顯示紀錄。');
        if(typeof result.state!=='string'||!result.items.every(r=>r&&typeof r.id==='string'&&typeof r.name==='string'&&typeof r.state==='string'))throw Error('紀錄格式未核對，未顯示紀錄。');
        list.replaceChildren(el('h3',title),el('p',stateLabel(result.state)));
        if(!result.items.length){list.append(el('p','這個座位沒有可顯示的設備明細。'));return;}
        const entries=el('ul');entries.className='helm-query-records';
        for(const item of result.items){const li=el('li');if(key.test(item.id))li.append(button(item.name,()=>void showEquipment(seat,item.id)));else li.append(el('strong',item.name));li.append(el('small',stateLabel(item.state)+' · 紀錄鍵：'+item.id));entries.append(li);}
        list.append(entries);
      }catch(error){if(current(ctx)&&![messages[401],messages[403]].includes(error.message))list.replaceChildren(el('h3',title),el('p',error.message||messages[503]));else failed(ctx,error);}
    }
    async function showEquipment(seat,id){
      if(selectedSeat!==seat||!key.test(id))return;
      if(!stamp||!session.same(stamp,session.snapshot())||stamp.expiresAt<=Date.now()){invalidate();return;}
      const title=identity(seat),ctx=begin();detail.hidden=false;detail.replaceChildren(el('h3',title),el('p','讀取設備明細…'));
      try{
        const item=await get('/equipment/'+seat.id+'/'+id,ctx);if(!current(ctx)){if(ctx.seq===generation&&!closed)invalidate();return;}
        if(item?.id!==id||normalize(item.position)!==seat.label)throw Error('設備或座位身分無法核對，未顯示明細。');
        detail.replaceChildren(el('h3','設備明細'),el('p',title),el('strong',item.name),el('p',stateLabel(item.state)));
        if(item.savedAt)detail.append(el('p','保存時間：'+item.savedAt),el('p','依據：'+item.basis),el('p','紀錄鍵：'+(item.recordId||item.id)));
      }catch(error){if(current(ctx)&&![messages[401],messages[403]].includes(error.message))detail.replaceChildren(el('h3',title),el('p',error.message||messages[503]));else failed(ctx,error);}
    }
    async function overview(){
      stamp=session.snapshot();if(!stamp||stamp.expiresAt<=Date.now()){invalidate();return;}
      const ctx=begin();list.replaceChildren(el('h3','讀取據點與座位…'));
      try{
        const [summary,ledger]=await Promise.all([get('/overview',ctx),get('?action=read&tab='+encodeURIComponent('座位圖'),ctx)]);if(!current(ctx))return;
        const result=join(summary,ledger);groups=result.groups;
        siteMenu.options([...groups.keys()].sort((a,b)=>siteLabel(a).localeCompare(siteLabel(b),'zh-Hant')).map(s=>[s,siteLabel(s)]));siteMenu.input.disabled=!groups.size;
        chooseSite('');if(!groups.size)list.replaceChildren(el('h3','目前沒有可核對的座位'));
        if(result.unmatched)status.textContent=`有 ${result.unmatched} 個座位無法核對據點與座位身分，已略過。`;
      }catch(error){failed(ctx,error);}
    }
    const changed=e=>{if(e.key===null||e.key===registry.key||e.key===registry.epochKey)invalidate();};
    const ended=()=>{stamp=null;invalidate();}, visible=()=>{if(!document.hidden)invalidate();};
    root.addEventListener('storage',changed);root.addEventListener('tf-auth-ended',ended);document.addEventListener('visibilitychange',visible);
    void overview();
    return ()=>{closed=true;cancel();root.removeEventListener('storage',changed);root.removeEventListener('tf-auth-ended',ended);document.removeEventListener('visibilitychange',visible);host.replaceChildren();};
  }
  function attach(app){
    const cfg=root.HelmInventoryQueryConfig;
    if(!cfg?.endpoint||typeof cfg.canShow!=='function'||!root.matchMedia('(min-width: 900px)').matches)return ()=>{};
    const session=registry.create({storage:localStorage}),stamp=session.snapshot();
    if(!stamp||cfg.canShow(stamp)!==true)return ()=>{};
    const panel=el('section');panel.className='helm-inventory-query';panel.setAttribute('aria-label','盤點查詢');
    const dispose=mount(panel,{endpoint:cfg.endpoint,session});app.prepend(panel);
    return ()=>{dispose();panel.remove();};
  }
  root.HelmInventoryQuery=Object.freeze({mount,attach});
})(globalThis);
