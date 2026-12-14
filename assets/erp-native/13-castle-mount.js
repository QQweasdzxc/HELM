(function(root){'use strict';
 const SITE='桃園蘆竹', SHEET=326214544;
 function lifecycle({canonical,state,store,onSelect,label,isShown,desktopOpen=true}){
  const instances=new Map();
  function sync(screen){
   if(!screen)return;
   for(const [k,v] of instances){if(!k.isConnected||!v.slot.isConnected||!isShown(k)){v.api.dispose();instances.delete(k);}}
   const slot=screen.querySelector('[data-castle-workbook]');if(!slot||!isShown(screen))return;
   const stamp=canonical.snapshot();if(!stamp||!state.loaded||!canonical.same(state.authStamp,stamp))return;
   const mode=slot.dataset.castleWorkbook;
   const prior=instances.get(screen);
   if(prior&&prior.slot===slot&&canonical.same(stamp,prior.stamp))return;
   if(prior){prior.api.dispose();instances.delete(screen);}
   const mapHost=slot.ownerDocument.createElement('section');mapHost.className='castle-workbook-map';slot.replaceChildren(mapHost);
   const current=()=>mapHost.isConnected&&state.loaded&&isShown(screen)&&canonical.same(stamp,state.authStamp)&&canonical.same(stamp,canonical.snapshot());
   const read=async(action,params={})=>{
    if(!current())throw Object.assign(Error('session'),{status:401});
    const path=store()._url(action,'座位圖')+'&'+new URLSearchParams(params);
    const response=await store()._fetchAuth(path,{method:'GET',headers:store()._authHeaders(),cache:'no-store'},current);
    if(response.status===403&&current()){const denied=await response.clone().json().catch(()=>null);if(['SKYEYE_FEATURE_DISABLED','SKYEYE_FEATURE_CHECK_FAILED','ACCESS_NOT_APPROVED'].includes(denied?.error?.code||denied?.code))root.dispatchEvent(new Event('helm-skyeye-denied'));}
    if(!response.ok||!current())throw Object.assign(Error('map read'),{status:response.status});
    const body=await response.json();if(!current())throw Object.assign(Error('session'),{status:401});return body;
   };
   const api=root.HelmMapSheetView.mount(mapHost,{fixedSite:SITE,fixedSheet:SHEET,current,read,registeredReadback:mode==='desktop'&&root.matchMedia('(min-width: 900px)').matches?(id,num)=>{const target=root.HelmMapSheetCore.registeredSeat(state.seatMaps,SITE,id,num);if(target&&current())onSelect(id,num,'desktop');}:null,openLabel:mode==='desktop'?(desktopOpen?'查看這個座位的盤點明細':''):'前往這個座位掃描',model:()=>({maps:state.seatMaps,loaded:current(),sites:[SITE]}),siteLabel:label,
    async scan(id,num,cell,still){
     if(!cell||cell.sheetId!==SHEET||!current()||!still())throw Error('unregistered');
     const fresh=await read('map-layout',{sheetId:SHEET});
     const core=root.HelmMapSheetCore;
     const target=core.validLayout(fresh,SHEET)&&fresh.revision===cell.revision&&core.layoutSeats(fresh.cells,state.seatMaps,SITE).find(x=>x.ref===cell.ref&&x.target?.map.id===id&&x.target.number===num);
     if(!target||!current()||!still())throw Error('layout changed');onSelect(id,num,mode);
    }
   });
   instances.set(screen,{slot,stamp,api});
  }
  function render(screen,html){
   if(!screen)return;const old=screen.querySelector('[data-castle-workbook]'), entry=instances.get(screen);
   const marker=html.includes('data-castle-workbook');
   if(old&&marker&&entry&&isShown(screen)&&canonical.same(entry.stamp,canonical.snapshot()))old.remove();
   else if(entry){entry.api.dispose();instances.delete(screen);}
   screen.innerHTML=html;
   const next=screen.querySelector('[data-castle-workbook]');
   if(next&&old&&entry&&instances.has(screen)){if(old.dataset.castleWorkbook===next.dataset.castleWorkbook)next.replaceWith(old);else{entry.api.dispose();instances.delete(screen);}}
   sync(screen);
  }
  return {render,sync};
 }
 root.HelmCastleView=Object.freeze({lifecycle,SITE});
})(globalThis);
