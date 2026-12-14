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
  function mountPosition(host,{map,seat,current,store}){
    const cfg=root.HelmInventoryQueryConfig, session=registry.create({storage:localStorage});
    const stamp=session.snapshot(), id=map.id+'-'+seat.number, label=normalize(seat.rawLabel||(map.zone+' '+seat.number));
    if(!stamp||cfg.canShow(stamp)!==true||!key.test(id)||!label||!root.matchMedia('(min-width: 900px)').matches)return ()=>{};
    host.hidden=false;
    const title=[siteLabel(map.site),map.zone.replace(/^航空城堡\s*\/\s*/,''),label].join('／');
    const heading=el('h3','正式盤點紀錄'), list=el('div'),detail=el('section');
    detail.setAttribute('aria-label','設備紀錄明細');detail.hidden=true;
    host.append(heading,el('p','只顯示正式盤點資料中的狀態，不含照片證據。'),list,detail);
    let generation=0, closed=false;
    const live=()=>!closed&&host.isConnected&&current()&&session.same(stamp,session.snapshot())&&stamp.expiresAt>Date.now()&&cfg.canShow(session.snapshot())===true;
    const clear=()=>{closed=true;++generation;host.hidden=true;host.replaceChildren();};
    const ended=()=>clear();const change=e=>{if(e.key===null||e.key===registry.key||e.key===registry.epochKey)clear();};
    const access=()=>{if(cfg.canShow(session.snapshot())!==true)clear();};
    root.addEventListener('tf-auth-ended',ended);root.addEventListener('storage',change);root.addEventListener('helm-inventory-query-access-changed',access);
    async function read(suffix){
      const transport=store(),base=cfg.endpoint.replace(/\/$/,'');
      const res=await transport._fetchAuth(base+suffix,{method:'GET',headers:transport._authHeaders(),cache:'no-store',credentials:'omit',redirect:'error'},live);
      if(!live())throw Error(messages[401]);
      if(!res.ok)throw Error(messages[res.status]||messages[503]);return res.json();
    }
    async function equipment(id2){
      if(!live()||!key.test(id2))return;
      const n=++generation;detail.hidden=false;detail.replaceChildren(el('h4','設備紀錄明細'),el('p',title),el('p','讀取設備明細…'));
      try{const item=await read('/equipment/'+id+'/'+id2);if(!live()||n!==generation)return;
       if(item?.id!==id2||normalize(item.position)!==label)throw Error('設備或座位身分無法核對，未顯示明細。');
       detail.replaceChildren(el('h4','設備紀錄明細'),el('p',title),el('strong',item.name),el('p',stateLabel(item.state)));
       if(item.savedAt)detail.append(el('p','保存時間：'+item.savedAt),el('p','依據：'+item.basis),el('p','紀錄鍵：'+(item.recordId||item.id)));
      }catch(e){if(live()&&n===generation)detail.replaceChildren(el('h4','設備紀錄明細'),el('p',e.message||messages[503]));}
    }
    async function load(){
      if(!live())return;const n=++generation;detail.hidden=true;detail.replaceChildren();list.replaceChildren(el('p','讀取這個座位的正式紀錄…'));
      try{const r=await read('/position/'+id);if(!live()||n!==generation)return;
       if(r?.id!==id||normalize(r.label)!==label||typeof r.state!=='string'||!Array.isArray(r.items)||!r.items.every(i=>i&&typeof i.id==='string'&&typeof i.name==='string'&&typeof i.state==='string'))throw Error('座位身分或紀錄無法核對，未顯示紀錄。');
       list.replaceChildren(el('p',stateLabel(r.state)));
       if(!r.items.length){list.append(el('p','這個座位沒有可顯示的設備明細。'));return;}
       const ul=el('ul');ul.className='helm-query-records';for(const i of r.items){const li=el('li');li.append(key.test(i.id)?button(i.name,()=>void equipment(i.id)):el('strong',i.name),el('small',stateLabel(i.state)+' · 紀錄鍵：'+i.id));ul.append(li);}list.append(ul);
      }catch(e){if(live()&&n===generation)list.replaceChildren(el('p',e.message||messages[503]),button('重新讀取正式盤點紀錄',load));}
    }
    void load();return ()=>{clear();root.removeEventListener('tf-auth-ended',ended);root.removeEventListener('storage',change);root.removeEventListener('helm-inventory-query-access-changed',access);};
  }
  root.HelmInventoryQuery=Object.freeze({mountPosition});
})(globalThis);
