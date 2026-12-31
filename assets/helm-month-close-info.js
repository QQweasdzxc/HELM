(() => {
  'use strict';
  const ROOT='helm-related-party-info', ENTRY='helm-related-party-info-entry', LABEL='司庫總賬';
  const FLAG='month_close', QUERY='month-close-info';
  const allowed=()=>typeof window.__helmExplicitFeatureOn==='function'&&window.__helmExplicitFeatureOn(FLAG)===true;
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const xround=x=>Math.floor(x+0.5);
  const addMonth=(ym,n)=>{const y=Math.floor(ym/100),m=ym%100,t=y*12+(m-1)+n;return Math.floor(t/12)*100+(t%12)+1;};
  const colName=n=>{let s='';while(n>0){const r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=Math.floor((n-1)/26);}return s;};
  const colNum=c=>{let n=0;for(const ch of c)n=n*26+(ch.charCodeAt(0)-64);return n;};
  const splitRef=ref=>{const m=/^([A-Z]+)(\d+)$/.exec(ref);return[m[1],+m[2]];};

  // ---------- zip (stored write, deflate read) ----------
  const CRC_TABLE=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
  const crc32=buf=>{let c=0xFFFFFFFF;for(let i=0;i<buf.length;i++)c=CRC_TABLE[(c^buf[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;};
  async function unzip(buf){
    const u=new Uint8Array(buf), dv=new DataView(buf);
    let eocd=-1; for(let i=u.length-22;i>=0;i--){if(dv.getUint32(i,true)===0x06054b50){eocd=i;break;}}
    if(eocd<0)throw new Error('這個檔案不是有效的 XLSX，請確認上傳的是 Excel 原檔（.xlsx），不要只改副檔名。');
    const count=dv.getUint16(eocd+10,true); let off=dv.getUint32(eocd+16,true);
    const parts=new Map(); const dec=new TextDecoder();
    for(let i=0;i<count;i++){
      if(dv.getUint32(off,true)!==0x02014b50)throw new Error('這個 XLSX 檔案損壞或不完整，請重新下載／複製原檔再上傳。');
      const method=dv.getUint16(off+10,true), csize=dv.getUint32(off+20,true);
      const nlen=dv.getUint16(off+28,true), elen=dv.getUint16(off+30,true), clen=dv.getUint16(off+32,true);
      const lho=dv.getUint32(off+42,true);
      const name=dec.decode(u.subarray(off+46,off+46+nlen));
      const lnlen=dv.getUint16(lho+26,true), lelen=dv.getUint16(lho+28,true);
      const data=u.subarray(lho+30+lnlen+lelen,lho+30+lnlen+lelen+csize);
      if(method===0)parts.set(name,new Uint8Array(data));
      else if(method===8){
        const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        parts.set(name,new Uint8Array(await new Response(stream).arrayBuffer()));
      }else throw new Error('這個 XLSX 的壓縮方式工具讀不了，請用 Excel 開啟後另存為 .xlsx 再上傳。');
      off+=46+nlen+elen+clen;
    }
    return parts;
  }
  function zipStored(parts){
    const enc=new TextEncoder(); const chunks=[]; const central=[]; let offset=0;
    for(const [name,data] of parts){
      const nb=enc.encode(name), crc=crc32(data);
      const h=new DataView(new ArrayBuffer(30));
      h.setUint32(0,0x04034b50,true); h.setUint16(4,20,true); h.setUint16(8,0,true);
      h.setUint32(14,crc,true); h.setUint32(18,data.length,true); h.setUint32(22,data.length,true);
      h.setUint16(26,nb.length,true);
      chunks.push(new Uint8Array(h.buffer),nb,data);
      const c=new DataView(new ArrayBuffer(46));
      c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true); c.setUint16(6,20,true);
      c.setUint32(16,crc,true); c.setUint32(20,data.length,true); c.setUint32(24,data.length,true);
      c.setUint16(28,nb.length,true); c.setUint32(42,offset,true);
      central.push(new Uint8Array(c.buffer),nb);
      offset+=30+nb.length+data.length;
    }
    const cdSize=central.reduce((a,c)=>a+c.length,0);
    const e=new DataView(new ArrayBuffer(22));
    e.setUint32(0,0x06054b50,true); e.setUint16(8,parts.size,true); e.setUint16(10,parts.size,true);
    e.setUint32(12,cdSize,true); e.setUint32(16,offset,true);
    return new Blob([...chunks,...central,new Uint8Array(e.buffer)],
      {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }

  // ---------- workbook ----------
  const NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  class Book{
    constructor(parts){this.parts=parts;this.trees=new Map();this.sheets=new Map();this.cellMaps=new Map();
      const dec=new TextDecoder(); this.dec=dec;
      if(!parts.has('xl/workbook.xml')||!parts.has('xl/_rels/workbook.xml.rels'))
        throw new Error('這個檔案不是 Excel 工作簿（.xlsx），請確認上傳的是正確的 Excel 原檔。');
      const wb=new DOMParser().parseFromString(dec.decode(parts.get('xl/workbook.xml')),'text/xml');
      const rel=new DOMParser().parseFromString(dec.decode(parts.get('xl/_rels/workbook.xml.rels')),'text/xml');
      const mp={}; for(const e of rel.getElementsByTagName('Relationship'))mp[e.getAttribute('Id')]=e.getAttribute('Target');
      for(const s of wb.getElementsByTagNameNS(NS,'sheet')){
        let t=(mp[s.getAttribute('r:id')]||'').replace(/^\//,'');
        if(t.startsWith('xl/')){/* 絕對路徑 */}else if(t.startsWith('../'))t=t.slice(3);else t='xl/'+t;
        this.sheets.set(s.getAttribute('name'),t);
      }
      this.shared=[];
      if(parts.has('xl/sharedStrings.xml')){
        const ss=new DOMParser().parseFromString(dec.decode(parts.get('xl/sharedStrings.xml')),'text/xml');
        for(const si of ss.getElementsByTagNameNS(NS,'si')){
          let txt=''; for(const t of si.getElementsByTagNameNS(NS,'t'))txt+=t.textContent;
          this.shared.push(txt);
        }
      }
    }
    static async open(file){return new Book(await unzip(await file.arrayBuffer()));}
    tree(sheet){
      if(!this.trees.has(sheet)){
        if(!this.sheets.has(sheet))throw new Error('上傳的檔案裡找不到「'+sheet+'」頁籤，請確認 01／02／清冊沒有放反、上傳的是上月 Final 原檔。');
        const root=new DOMParser().parseFromString(this.dec.decode(this.parts.get(this.sheets.get(sheet))),'text/xml');
        this.trees.set(sheet,root);
        const map=new Map();
        for(const c of root.getElementsByTagNameNS(NS,'c'))map.set(c.getAttribute('r'),c);
        this.cellMaps.set(sheet,map);
      }
      return this.trees.get(sheet);
    }
    cellEl(sheet,ref,create=true){
      const root=this.tree(sheet);
      const existing=this.cellMaps.get(sheet).get(ref);
      if(existing)return existing;
      if(!create)return null;
      const sd=root.getElementsByTagNameNS(NS,'sheetData')[0];
      const [col,rownum]=splitRef(ref); let row=null;
      for(const r of sd.getElementsByTagNameNS(NS,'row'))if(+r.getAttribute('r')===rownum){row=r;break;}
      if(!row){ if(!create)return null;
        row=root.createElementNS(NS,'row'); row.setAttribute('r',rownum);
        let before=null; for(const r of sd.getElementsByTagNameNS(NS,'row'))if(+r.getAttribute('r')>rownum){before=r;break;}
        sd.insertBefore(row,before);
      }
      const c=root.createElementNS(NS,'c'); c.setAttribute('r',ref);
      this.cellMaps.get(sheet).set(ref,c);
      let before=null;
      for(const cc of row.getElementsByTagNameNS(NS,'c'))if(colNum(splitRef(cc.getAttribute('r'))[0])>colNum(col)){before=cc;break;}
      row.insertBefore(c,before); return c;
    }
    value(sheet,ref){
      const c=this.cellEl(sheet,ref,false); if(!c)return null;
      const t=c.getAttribute('t');
      if(t==='inlineStr'){let txt='';for(const e of c.getElementsByTagNameNS(NS,'t'))txt+=e.textContent;return txt;}
      const v=c.getElementsByTagNameNS(NS,'v')[0]; if(!v)return null;
      if(t==='s')return this.shared[+v.textContent]??null;
      if(t==='str'||t==='e')return v.textContent;
      const n=Number(v.textContent); return Number.isNaN(n)?v.textContent:n;
    }
    rows(sheet,maxRow=2000,maxCol=200){
      const out=[];
      for(let r=1;r<=maxRow;r++){const row=[];let any=false;
        for(let c=1;c<=maxCol;c++){const v=this.value(sheet,colName(c)+r);row.push(v);if(v!==null&&v!==undefined)any=true;}
        out.push(row); if(r>50&&!any&&out.slice(-20).every(x=>x.every(v=>v==null)))break;
      }
      return out;
    }
    set(sheet,ref,{value=null,formula=null,style=null,typ=null,cached=null}={}){
      const c=this.cellEl(sheet,ref), root=this.tree(sheet);
      if(style!==null)c.setAttribute('s',style);
      while(c.firstChild)c.removeChild(c.firstChild);
      if(typ)c.setAttribute('t',typ); else c.removeAttribute('t');
      if(formula!==null){
        const f=root.createElementNS(NS,'f'); f.textContent=formula; c.appendChild(f);
        const v=cached!==null?cached:value;
        if(v!==null&&v!==undefined){const ve=root.createElementNS(NS,'v');ve.textContent=String(v);c.appendChild(ve);}
      }else if(typ==='inlineStr'){
        const is=root.createElementNS(NS,'is'), t=root.createElementNS(NS,'t');
        t.textContent=String(value); is.appendChild(t); c.appendChild(is);
      }else if(value!==null&&value!==undefined){
        const ve=root.createElementNS(NS,'v'); ve.textContent=String(value); c.appendChild(ve);
      }
      return c;
    }
    setCached(sheet,ref,cached){
      const c=this.cellEl(sheet,ref), root=this.tree(sheet);
      let v=c.getElementsByTagNameNS(NS,'v')[0];
      if(!v){v=root.createElementNS(NS,'v');c.appendChild(v);}
      v.textContent=String(cached);
      if(c.getAttribute('t')==='e')c.removeAttribute('t');
    }
    hasFormula(sheet,ref){const c=this.cellEl(sheet,ref,false);return !!(c&&c.getElementsByTagNameNS(NS,'f')[0]);}
    save(){
      const enc=new TextEncoder(), ser=new XMLSerializer();
      const xmlBytes=root=>{const x=ser.serializeToString(root);return enc.encode(x.startsWith('<?xml')?x:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'+x);};
      for(const [sheet,root] of this.trees)
        this.parts.set(this.sheets.get(sheet),xmlBytes(root));
      const wb=new DOMParser().parseFromString(this.dec.decode(this.parts.get('xl/workbook.xml')),'text/xml');
      let calc=wb.getElementsByTagNameNS(NS,'calcPr')[0];
      if(!calc){calc=wb.createElementNS(NS,'calcPr');wb.documentElement.appendChild(calc);}
      calc.setAttribute('fullCalcOnLoad','1');
      this.parts.set('xl/workbook.xml',xmlBytes(wb));
      if(this.parts.has('xl/calcChain.xml')){
        this.parts.delete('xl/calcChain.xml');
        const rel=new DOMParser().parseFromString(this.dec.decode(this.parts.get('xl/_rels/workbook.xml.rels')),'text/xml');
        for(const e of [...rel.getElementsByTagName('Relationship')])if(e.getAttribute('Target')==='calcChain.xml')e.remove();
        this.parts.set('xl/_rels/workbook.xml.rels',xmlBytes(rel));
        const ct=new DOMParser().parseFromString(this.dec.decode(this.parts.get('[Content_Types].xml')),'text/xml');
        for(const e of [...ct.getElementsByTagName('Override')])if(e.getAttribute('PartName')==='/xl/calcChain.xml')e.remove();
        this.parts.set('[Content_Types].xml',xmlBytes(ct));
      }
      return zipStored(this.parts);
    }
  }
  const excelDate=(y,m,d)=>Math.round((Date.UTC(y,m-1,d)-Date.UTC(1899,11,30))/86400000);
  const monthCol=(header,ym)=>{const i=header.indexOf(ym);if(i<0)throw new Error('底稿裡找不到 '+ym+' 的月份欄，請確認成交月份填對、上傳的是上月 Final（底稿要含成交月與下一個月欄位）。');return colName(i+1);};

  // ---------- engine (port of sikuo build.py) ----------
  function processBooks(b1,b2,rosterRows,cfg){
    const DEAL=cfg.deal, exceptions=[];
    const orderHeader=b1.rows('01.訂單明細',2,220)[1];
    const seatHeader=b1.rows('02.營運席位',1,120)[0];
    const rows04=b1.rows('04.同仁匯總表(From人資)',187,20).slice(1);
    const norm=x=>x==null?'':String(x).toLowerCase().replace(/[\s\-_()（）]/g,'');
    const alias={'財團法人新興民族文教基金會':'新興民族'};
    const mapped=new Map(), used=new Set(), unmatched=[];
    for(const r of rosterRows){
      const comp=alias[r[0]]||r[0], dept=norm(r[2]), proj=norm(r[3]); const cand=[];
      rows04.forEach((row,i)=>{const rn=i+2; if(used.has(rn))return; let score=0;
        if(row[1]===comp)score+=3;
        if(proj&&norm(row[3])===proj)score+=5;
        else if(proj&&norm(row[3])&&(proj.includes(norm(row[3]))||norm(row[3]).includes(proj)))score+=2;
        if(dept&&norm(row[2]).endsWith(dept))score+=4;
        if(dept&&norm(row[2])===dept)score+=2;
        if(score>=7)cand.push([score,rn]);});
      cand.sort((a,b)=>b[0]-a[0]);
      if(cand.length&&(cand.length===1||cand[0][0]>cand[1][0])){mapped.set(cand[0][1],r[5]);used.add(cand[0][1]);}
      else unmatched.push(r);
    }
    for(const [rn,v] of Object.entries(cfg.rosterManual||{})){mapped.set(+rn,v);used.add(+rn);}
    const newRows=new Map();
    let nextRow=rows04.findIndex(row=>!row[1]&&!row[3]&&row.slice(7,19).every(v=>v==null))+2;
    for(const r of unmatched){
      if(cfg.rosterManual&&Object.values(cfg.rosterManual).includes(r[5])&&r[0]&&cfg.manualDone)continue;
    }
    if((cfg.rosterNew||[]).length&&nextRow<2)throw new Error('04 找不到可新增的空白列，請先在 04 底稿留一列空白再重跑。');
    // unmatched that are new companies (confirmed in UI as new rows)
    const stillUnmatched=[];
    for(const r of unmatched){
      const key=(r[0]||'')+'|'+(r[3]||'');
      if((cfg.rosterNew||[]).includes(key)){
        mapped.set(nextRow,r[5]); newRows.set(nextRow,[r[0],r[2]||r[3],r[3]==='---'?r[2]:r[3]]); nextRow++;
      }else if(!(cfg.manualKeys||[]).includes(key)) stillUnmatched.push(r);
    }
    if(stillUnmatched.length)exceptions.push(['清冊有 '+stillUnmatched.length+' 列未配對到 04（'+stillUnmatched.map(r=>r[3]||r[0]).join('、')+'），未寫入。','先確認是新專案還是改名：新專案在 04 新增列、改名對到舊列；確認後改清冊或 04 底稿再重跑，不要直接改產出檔硬湊。']);
    const dealCol04=colName(7+(DEAL%100)); // H=1月
    const priorCol04=colName(6+(DEAL%100));
    const all04=new Map();
    rows04.forEach((row,i)=>{const rn=i+2;
      if(mapped.has(rn))all04.set(rn,mapped.get(rn));
      else if(typeof row[16]==='number')all04.set(rn,row[16]);});
    const sum04b=(comp,attr)=>{let t=0;rows04.forEach((row,i)=>{if(row[1]===comp&&row[4]===attr)t+=all04.get(i+2)||0;});return t;};
    const lease={ck_qs:sum04b('程高資訊服務股份有限公司','QS'),
      ck_sipxqs:sum04b('程高資訊服務股份有限公司','SIPX+QS'),
      cs_sipxqs:sum04b('程曦資訊整合股份有限公司','SIPX+QS')};
    lease.ck_total=lease.ck_qs+lease.ck_sipxqs; lease.cs_total=lease.cs_sipxqs;
    const aiPivot={};
    for(const attr of ['QS','SIPX+QS','行政','SIPX']){
      let t=0;rows04.forEach((row,i)=>{if(['人工智能股份有限公司','CS-AI','CK-AI','錦華資訊科技股份有限公司'].includes(row[1])&&row[4]===attr)t+=all04.get(i+2)||0;});
      aiPivot[attr]=t;
    }
    const terminal={CK:lease.ck_sipxqs*2730+lease.ck_total*1950,CS:lease.cs_sipxqs*2730+lease.cs_total*2100};
    const orderMonthly=(amount,months,first)=>{
      const per=amount/months,out={};
      for(let k=0;k<months;k++){const ym=addMonth(first,k);out[ym]=(out[ym]||0)+per;}
      let pre=0; for(const ym of Object.keys(out))if(+ym<DEAL){pre+=out[ym];delete out[ym];}
      if(pre)out[DEAL]=(out[DEAL]||0)+pre;
      return out;
    };
    const monthlies=cfg.orders.map(o=>orderMonthly(o.amount,o.months,o.first));
    const agg={}; agg[DEAL]={}; agg[addMonth(DEAL,1)]={};
    const orderRows=b1.rows('01.訂單明細',1300,220);
    for(const ym of [DEAL,addMonth(DEAL,1)]){
      const idx=colNum(monthCol(orderHeader,ym))-1;
      for(const row of orderRows.slice(2)){
        if(typeof row[idx]==='number'){const k=row[1]+'|'+row[2]+'|'+row[8];agg[ym][k]=(agg[ym][k]||0)+row[idx];}
      }
      cfg.orders.forEach((o,i)=>{const v=monthlies[i][ym];if(v){const k=o.comp+'|AI|'+o.cat;agg[ym][k]=(agg[ym][k]||0)+v;}});
    }
    const total=(ym,comp,cat)=>Object.entries(agg[ym]).reduce((s,[k,v])=>{
      const [c,t,ct]=k.split('|');return s+(c===comp&&t==='AI'&&(!cat||ct===cat)?v:0);},0);
    const ck_total=total(DEAL,'CK'),cs_pre=total(DEAL,'CS'),cs_total=cs_pre*1.15;
    const ck_service=total(DEAL,'CK','服務'),cs_service=total(DEAL,'CS','服務');
    const ck_ke=terminal.CK,cs_ke=terminal.CS*1.15;
    const ck_line=ck_total-ck_ke-ck_service,cs_line=cs_total-cs_ke-cs_service;

    // 01 orders
    let sheet='01.訂單明細';
    let firstNew=orderRows.reduce((mx,row,i)=>row[0]!=null&&i>1?i+1:mx,0)+1;
    const headerDelta={};
    cfg.orders.forEach((o,idx)=>{
      const row=firstNew+idx, monthly=monthlies[idx];
      const m=/\((\d{8})-(\d{8})\)/.exec(o.name); if(!m)throw new Error('訂單名稱缺期間：'+o.name);
      const sd=m[1],ed=m[2],dept=o.cat==='租金'?'AI董事長室':'雲端服務部';
      b1.set(sheet,'A'+row,{value:DEAL,style:3});
      b1.set(sheet,'B'+row,{formula:`IF(ISNUMBER(SEARCH("CS",D${row})),"CS",IF(ISNUMBER(SEARCH("CK",D${row})),"CK",IF(ISNUMBER(SEARCH("UU",D${row})),"UU","")))`,style:3,typ:'str',cached:o.comp});
      b1.set(sheet,'C'+row,{formula:`IF(B${row}<>"","AI","")`,style:3,typ:'str',cached:'AI'});
      b1.set(sheet,'D'+row,{value:o.name,style:164,typ:'inlineStr'});
      b1.set(sheet,'E'+row,{formula:`DATE(LEFT(MID(D${row},FIND("(",D${row})+1,8),4),MID(D${row},FIND("(",D${row})+5,2),RIGHT(MID(D${row},FIND("(",D${row})+1,8),2))`,style:53,cached:excelDate(+sd.slice(0,4),+sd.slice(4,6),+sd.slice(6))});
      b1.set(sheet,'F'+row,{formula:`DATE(LEFT(MID(D${row},FIND("(",D${row})+10,8),4),MID(D${row},FIND("(",D${row})+14,2),RIGHT(MID(D${row},FIND("(",D${row})+10,8),2))`,style:53,cached:excelDate(+ed.slice(0,4),+ed.slice(4,6),+ed.slice(6))});
      b1.set(sheet,'G'+row,{value:o.months,style:169});
      b1.set(sheet,'H'+row,{value:o.amount,style:78});
      b1.set(sheet,'I'+row,{value:o.cat,style:3,typ:'inlineStr'});
      b1.set(sheet,'J'+row,{formula:`IF(I${row}="租金","AI董事長室",IF(I${row}="服務","雲端服務部",""))`,style:3,typ:'str',cached:dept});
      for(const [ym,val] of Object.entries(monthly)){
        const col=monthCol(orderHeader,+ym); b1.set(sheet,col+row,{value:val,style:46});
        headerDelta[col]=(headerDelta[col]||0)+val;
      }
      for(const [col,year] of [['DU',2026],['EH',2027],['EU',2028],['FH',2029]]){
        const lo=monthCol(orderHeader,year*100+1),hi=monthCol(orderHeader,year*100+12);
        const val=Object.entries(monthly).reduce((s,[ym,v])=>s+(Math.floor(ym/100)===year?v:0),0);
        b1.set(sheet,col+row,{formula:`SUM(${lo}${row}:${hi}${row})`,style:62,cached:val});
        headerDelta[col]=(headerDelta[col]||0)+val;
      }
      b1.set(sheet,'AF'+row,{formula:`SUM(AU${row},BH${row},BU${row},CH${row},CU${row},DH${row},DU${row},EH${row},EU${row},FH${row})`,style:79,cached:o.amount});
      b1.set(sheet,'AG'+row,{formula:`IF(AF${row}=H${row},"正確","錯誤")`,style:80,typ:'str',cached:'正確'});
      b1.set(sheet,'AH'+row,{value:'執行中',style:80,typ:'inlineStr'});
    });
    const termCol=monthCol(orderHeader,DEAL-100);
    orderRows.forEach((row,i)=>{
      const rn=i+1,d=row[3];
      if(d&&String(d).includes('終端設備費用')&&row[0]===(Math.floor(DEAL/100)-1)*100+1){
        const comp=row[1],old=b1.value(sheet,termCol+rn)||0;
        b1.setCached(sheet,termCol+rn,terminal[comp]);
        headerDelta[termCol]=(headerDelta[termCol]||0)+(terminal[comp]-old);
        const dhNew=(b1.value(sheet,'DH'+rn)||0)+(terminal[comp]-old);
        b1.setCached(sheet,'DH'+rn,dhNew);b1.setCached(sheet,'H'+rn,dhNew);b1.setCached(sheet,'AF'+rn,dhNew);
        headerDelta.DH=(headerDelta.DH||0)+(terminal[comp]-old);
      }
    });
    for(const [col,delta] of Object.entries(headerDelta)){
      if(b1.value(sheet,col+'1')==null)continue;
      const idx=colNum(col)-1;
      const colsum=orderRows.slice(2,1274).reduce((s,r)=>s+(typeof r[idx]==='number'?r[idx]:0),0);
      b1.setCached(sheet,col+'1',colsum+delta);
    }
    // seats
    sheet='02.營運席位';
    const seatRows=b1.rows(sheet,700,120);
    let firstSeat=seatRows.reduce((mx,row,i)=>row[2]!=null&&i>0?i+1:mx,0)+1;
    const seatDelta={};
    cfg.seats.forEach((s,idx)=>{
      const row=firstSeat+idx;
      b1.set(sheet,'A'+row,{value:s.group,style:110,typ:'inlineStr'});
      b1.set(sheet,'B'+row,{value:s.project,style:110,typ:'inlineStr'});
      b1.set(sheet,'C'+row,{value:s.name,style:164,typ:'inlineStr'});
      b1.set(sheet,'D'+row,{value:s.equip,style:109,typ:'inlineStr'});
      b1.set(sheet,'E'+row,{formula:`IF(ISNUMBER(SEARCH("CS",C${row})),"CS",IF(ISNUMBER(SEARCH("CK",C${row})),"CK",""))`,style:109,typ:'str',cached:s.income});
      b1.set(sheet,'F'+row,{value:s.belong,style:109,typ:'inlineStr'});
      b1.set(sheet,'G'+row,{formula:`IFERROR(IF(MID(C${row},FIND("(",C${row})+10,8)>=TEXT('99.表單函數使用'!$B$1,"yyyymmdd"),"執行中","結案"),"")`,style:109,typ:'str',cached:'執行中'});
      for(const [ym,val] of Object.entries(s.monthly)){
        const col=monthCol(seatHeader,+ym);
        b1.set(sheet,col+row,{value:val,style:+ym<=addMonth(DEAL,1)?153:23});
        seatDelta[col]=(seatDelta[col]||0)+val;
      }
    });
    let totalRow=null;
    for(let r=firstSeat;r<firstSeat+40;r++){
      const c=b1.cellEl(sheet,'H'+r,false);
      const f=c&&c.getElementsByTagNameNS(NS,'f')[0];
      if(f&&f.textContent.includes('SUBTOTAL')){totalRow=r;break;}
    }
    if(totalRow)for(const [col,delta] of Object.entries(seatDelta)){
      const old=b1.value(sheet,col+totalRow);
      if(typeof old==='number')b1.setCached(sheet,col+totalRow,old+delta);
    }
    // 04
    sheet='04.同仁匯總表(From人資)';
    for(const [rn,v] of all04)b1.set(sheet,dealCol04+rn,{value:v,style:185});
    for(const [rn,[comp,dept,proj]] of newRows){
      b1.set(sheet,'B'+rn,{value:comp,style:162,typ:'inlineStr'});
      b1.set(sheet,'C'+rn,{value:dept,style:163,typ:'inlineStr'});
      b1.set(sheet,'D'+rn,{value:proj,style:162,typ:'inlineStr'});
    }
    for(const [rn,v] of Object.entries(cfg.priorFill||{}))b1.set(sheet,priorCol04+rn,{value:v,style:185});
    for(const [rn,labels] of Object.entries(cfg.priorLabels||{}))
      'BCDEF'.split('').forEach((col,i)=>b1.set(sheet,col+rn,{value:labels[i],style:162,typ:'inlineStr'}));
    for(const rn of new Set([...all04.keys(),...Object.keys(cfg.priorFill||{}).map(Number)])){
      const row=rows04[rn-2]||[];
      let tot=row.slice(7,16).reduce((s,x)=>s+(typeof x==='number'?x:0),0);
      tot+=((cfg.priorFill||{})[rn]??row[16]??0)+(all04.get(rn)||0);
      if(newRows.has(rn))b1.set(sheet,'T'+rn,{formula:`SUM(H${rn}:S${rn})`,style:163,cached:tot});
      else if(b1.hasFormula(sheet,'T'+rn))b1.setCached(sheet,'T'+rn,tot);
    }
    const qTotal=rows04.reduce((s,r)=>s+(typeof r[16]==='number'?r[16]:0),0)
      +Object.values(cfg.priorFill||{}).reduce((a,b)=>a+b,0);
    const rTotal=[...all04.values()].reduce((a,b)=>a+b,0);
    b1.setCached(sheet,priorCol04+'188',qTotal);
    b1.setCached(sheet,dealCol04+'188',rTotal);
    // 05
    sheet='05.2025租賃數量';
    const ncol=colName(3+(DEAL%100)), m=DEAL%100;
    const old05=ref=>b1.value(sheet,ref)||0;
    const pivotVals={4:lease.ck_total,5:lease.ck_qs,6:lease.ck_sipxqs,7:lease.cs_total,9:lease.cs_total,10:lease.ck_total+lease.cs_total};
    for(const [r,v] of Object.entries(pivotVals)){
      b1.set(sheet,ncol+r,{value:v});
      b1.set(sheet,'P'+r,{value:old05('P'+r)+v});
    }
    const ckSipxAmt=lease.ck_sipxqs*2730,ckQsAmt=lease.ck_total*1950;
    const csSipxAmt=lease.cs_sipxqs*2730,csQsAmt=lease.cs_total*2100;
    const nvals={21:lease.ck_sipxqs,22:ckSipxAmt,23:lease.ck_total,24:ckQsAmt,
      25:lease.cs_sipxqs,26:csSipxAmt,27:lease.cs_total,28:csQsAmt,
      29:lease.ck_sipxqs+lease.cs_sipxqs,30:ckSipxAmt+csSipxAmt,
      31:lease.ck_total+lease.cs_total,32:ckQsAmt+csQsAmt,
      34:lease.ck_sipxqs,35:((old05('X14'))-(old05('W14')))*lease.ck_sipxqs,
      36:lease.ck_total,37:((old05('AA14'))-(old05('Z14')))*lease.ck_total,
      39:lease.cs_sipxqs,40:((old05('X16'))-(old05('W16')))*lease.cs_sipxqs,
      41:lease.cs_total,42:((old05('AA16'))-(old05('Z16')))*lease.cs_total};
    nvals[38]=nvals[35]+nvals[37];nvals[43]=nvals[40]+nvals[42];
    nvals[44]=nvals[38];nvals[45]=nvals[43];nvals[46]=nvals[44]+nvals[45];
    for(const [r,v] of Object.entries(nvals)){
      b1.setCached(sheet,ncol+r,v);
      b1.setCached(sheet,'P'+r,old05('P'+r)+v);
    }
    for(const col of ['AH','AT']){
      b1.set(sheet,col+(4+m),{value:aiPivot['QS']});
      b1.set(sheet,col+(17+m),{value:aiPivot['SIPX+QS']});
      b1.set(sheet,col+(30+m),{value:aiPivot['行政']});
      b1.set(sheet,col+(43+m),{value:aiPivot['SIPX']});
      b1.set(sheet,col+'66',{value:Object.values(aiPivot).reduce((a,b)=>a+b,0)});
    }
    for(const ref of ['AJ'+(4+m),'AV'+(4+m)])b1.setCached(sheet,ref,aiPivot['QS']);
    for(const ref of ['AI'+(17+m),'AJ'+(17+m),'AU'+(17+m),'AV'+(17+m)])b1.setCached(sheet,ref,aiPivot['SIPX+QS']);
    for(const ref of ['AI'+(30+m),'AJ'+(30+m),'AU'+(30+m),'AV'+(30+m)])b1.setCached(sheet,ref,aiPivot['行政']);
    for(const ref of ['AI'+(43+m)])b1.setCached(sheet,ref,aiPivot['SIPX']);
    const q4Sipx=old05('AM9')+aiPivot['SIPX+QS']+aiPivot['SIPX'];
    const q4Qs=old05('AN9')+aiPivot['QS']+aiPivot['SIPX+QS'];
    const q4Admin=old05('AO9')+aiPivot['行政'];
    const am10=old05('AM10')+(q4Sipx-old05('AM9')),an10=old05('AN10')+(q4Qs-old05('AN9'));
    const ao10=old05('AO10')+(q4Admin-old05('AO9')),ap10=old05('AP10')+(q4Admin-old05('AP9'));
    for(const [ref,v] of Object.entries({AM9:q4Sipx,AN9:q4Qs,AO9:q4Admin,AP9:q4Admin,AM10:am10,AN10:an10,AO10:ao10,AP10:ap10,AQ10:am10+an10+ao10+ap10}))
      b1.setCached(sheet,ref,v);
    const ai67=old05('AI67')+aiPivot['SIPX+QS']+aiPivot['行政']+aiPivot['SIPX'];
    const aj67=old05('AJ67')+aiPivot['QS']+aiPivot['SIPX+QS']+aiPivot['行政'];
    const ay18=old05('AY18')+aiPivot['SIPX+QS'],az18=old05('AZ18')+aiPivot['QS']+aiPivot['SIPX+QS'];
    const ba18=old05('BA18')+aiPivot['行政'],bb18=old05('BB18')+aiPivot['行政'];
    const au54=old05('AU54')+aiPivot['SIPX+QS']+aiPivot['行政'];
    const av54=old05('AV54')+aiPivot['QS']+aiPivot['SIPX+QS']+aiPivot['行政'];
    for(const [ref,v] of Object.entries({AI67:ai67,AJ67:aj67,AK67:ai67+aj67,AO12:ai67,AP12:aj67,AQ12:ai67+aj67,
      AY16:aiPivot['SIPX+QS'],AZ16:aiPivot['QS']+aiPivot['SIPX+QS'],BA16:aiPivot['行政'],BB16:aiPivot['行政'],
      AY18:ay18,AZ18:az18,BA18:ba18,BB18:bb18,BC18:ay18+az18+ba18+bb18,
      AU54:au54,AV54:av54,AW54:au54+av54,BA19:au54,BB19:av54,BC19:au54+av54}))
      b1.setCached(sheet,ref,v);
    // 07
    sheet='07.集團統計(每月)';
    const stats=ym=>{
      const ck=total(ym,'CK'),cs=total(ym,'CS');
      const gf=Object.entries(agg[ym]).reduce((s,[k,v])=>s+(k.startsWith('GF|')?v:0),0);
      const st={11:ck,12:ck,13:total(ym,'CK','服務'),14:total(ym,'CK','租金'),
        15:cs,16:cs,17:total(ym,'CS','服務'),18:total(ym,'CS','租金'),
        29:ck+cs+gf,33:ck,34:cs*1.15,35:0,36:0,38:ck,39:cs*1.15};
      const tck=ym===DEAL?terminal.CK:0,tcs=ym===DEAL?terminal.CS*1.15:0;
      st[43]=tck;st[44]=st[13];st[42]=st[33]-st[43]-st[44];st[45]=st[33];
      st[48]=tcs;st[49]=st[17];st[47]=st[34]-st[48]-st[49];st[50]=st[34];
      return st;
    };
    const old07={};
    for(const r of Object.keys(stats(DEAL)))old07[r]={n:b1.value(sheet,'N'+r)||0,o:b1.value(sheet,'O'+r)||0,p:b1.value(sheet,'P'+r)};
    for(const [col,ym] of [['N',DEAL],['O',addMonth(DEAL,1)]]){
      for(const [r,v] of Object.entries(stats(ym))){
        if(b1.hasFormula(sheet,col+r))b1.setCached(sheet,col+r,v);
        else b1.set(sheet,col+r,{value:v});
      }
    }
    for(const r of Object.keys(stats(DEAL))){
      if(typeof old07[r].p==='number'){
        const newP=old07[r].p+(stats(DEAL)[r]-old07[r].n)+(stats(addMonth(DEAL,1))[r]-old07[r].o);
        if(b1.hasFormula(sheet,'P'+r))b1.setCached(sheet,'P'+r,newP);
        else b1.set(sheet,'P'+r,{value:newP});
      }
    }
    // 99
    sheet='99.嘉信對Ai3(每季產出報價單)';
    const old99=ref=>b1.value(sheet,ref)||0;
    const d161=old99('D161')+aiPivot['行政'],d163=old99('D163')+aiPivot['SIPX+QS'];
    const d167=old99('D167')+aiPivot['QS']+aiPivot['SIPX+QS'];
    const f161=d161*old99('E161'),f163=d163*old99('E163'),f165=d161*old99('E165'),f167=d167*old99('E167');
    let f169=0;for(let r=161;r<=168;r++)f169+=old99('F'+r);
    f169+=(f161-old99('F161'))+(f163-old99('F163'))+(f165-old99('F165'))+(f167-old99('F167'));
    for(const [ref,v] of Object.entries({D161:d161,F161:f161,D163:d163,F163:f163,H163:d163/3,
      D165:d161,F165:f165,D167:d167,F167:f167,H167:d167/3,F169:f169,F170:f169*0.05,F171:f169*1.05}))
      b1.setCached(sheet,ref,v);

    // ---------- 02 ----------
    const ck_q=cfg.qty.CK,cs_q=cfg.qty.CS;
    const ckPrices=[800,250,6000,4000,7000],csPrices=[850,260,11500,8400];
    const ck_target=ck_total-cfg.deduct.CK,cs_target=cs_total-cfg.deduct.CS;
    const ck_items=ck_q.reduce((s,q,i)=>s+q*ckPrices[i],0),ck_tech=ck_target-ck_items;
    const cs_items=cs_q.reduce((s,q,i)=>s+q*csPrices[i],0),cs_tech=cs_target-cs_items;
    if(ck_tech<12000||ck_tech>15000||cs_tech<12000||cs_tech>15000)
      exceptions.push(['技術支援人力殘差不在 12,000～15,000（CK '+Math.round(ck_tech).toLocaleString()+'／CS '+Math.round(cs_tech).toLocaleString()+'）。','回核對表改 09 選量或扣款金額，改完重跑；真的調不進範圍就列例外核定，不要手改產出檔硬湊。']);
    const ck_al=ck_q.reduce((s,q,i)=>s+q*xround(ckPrices[i]*0.9),0)+xround(ck_tech*0.9);
    const aile_cons=ck_al-cfg.aileQ*6000;
    if(aile_cons<20000||aile_cons>25000)
      exceptions.push(['13 顧問一式未稅不在 20,000～25,000（目前 '+Math.round(aile_cons).toLocaleString()+'）。','回核對表改 Aile 數量或 09 選量重跑；真的調不進範圍就列例外核定，不要手改產出檔硬湊。']);
    sheet='08.營運(由SIPX及QS統計-貼上)';
    const hdr08=b2.rows(sheet,1,80)[0],bi=monthCol(hdr08,DEAL);
    for(const [ref,v] of Object.entries({[bi+'2']:ck_line,[bi+'3']:ck_ke,[bi+'4']:ck_service,[bi+'5']:ck_total,
      [bi+'8']:cs_line,[bi+'9']:cs_ke,[bi+'10']:cs_service,[bi+'11']:cs_total}))
      b2.set(sheet,ref,{value:v});
    b2.setCached(sheet,bi+'6',ck_total*1.05);b2.setCached(sheet,bi+'12',cs_total*1.05);
    b2.setCached(sheet,'BK5',(b2.value(sheet,'BK5')||0)+ck_total);
    b2.setCached(sheet,'BK11',(b2.value(sheet,'BK11')||0)+cs_total);
    sheet='09.試算';
    ck_q.forEach((q,i)=>b2.set(sheet,'X'+(3+i),{value:q}));
    b2.set(sheet,'Y21',{value:cfg.deduct.CK});b2.set(sheet,'AA21',{value:cfg.deduct.CK});
    [['X28',cs_q[0]],['X29',cs_q[1]],['X30',cs_q[2]],['X32',cs_q[3]]].forEach(([r,v])=>b2.set(sheet,r,{value:v}));
    b2.set(sheet,'Y43',{value:cfg.deduct.CS});
    const yvals={Y8:ck_tech,Y9:ck_target,Y10:ck_target*1.05,X15:ck_q[0]*800+ck_q[1]*250,Y15:ck_line,
      X16:ck_q[2]*6000+ck_q[3]*4000+ck_q[4]*7000,Y16:ck_ke,Y17:ck_service,Y18:ck_target,Y19:0,Y20:ck_tech,
      Y22:ck_target,Y23:ck_target*1.05,Y33:cs_tech,Y34:cs_target,Y35:cs_target*1.05,
      X37:cs_q[0]*850+cs_q[1]*260,Y37:cs_line,X38:cs_q[2]*11500+cs_q[3]*8400,Y38:cs_ke,Y39:cs_service,
      Y40:cs_target,Y41:0,Y42:cs_tech,Y44:cs_target,Y45:cs_target*1.05};
    ck_q.forEach((q,i)=>yvals['Y'+(3+i)]=q*ckPrices[i]);
    cs_q.forEach((q,i)=>yvals[['Y28','Y29','Y30','Y32'][i]]=q*csPrices[i]);
    const aaItems=85*800+85*250+80*6000+80*4000+8*7000;
    Object.assign(yvals,{AA8:-cfg.deduct.CK-aaItems,AA9:-cfg.deduct.CK,AA10:-cfg.deduct.CK*1.05,
      AA18:-cfg.deduct.CK,AA20:-cfg.deduct.CK-aaItems,AA22:-cfg.deduct.CK,AA23:-cfg.deduct.CK*1.05});
    for(const [ref,v] of Object.entries(yvals))b2.setCached(sheet,ref,v);
    if(cfg.deductNote)for(const ref of ['Y24','AA24']){
      const old=b2.value(sheet,ref)||'';
      if(!old.includes(cfg.deductNote)){
        const style=b2.cellEl(sheet,ref).getAttribute('s');
        b2.set(sheet,ref,{value:old+'\n'+cfg.deductNote,style,typ:'inlineStr'});
      }
    }
    sheet='10.進入ECP';
    const prevYm=addMonth(DEAL,-1);
    const prevTxt=Math.floor(prevYm/100)+'-'+String(prevYm%100).padStart(2,'0');
    const dealTxt=Math.floor(DEAL/100)+'-'+String(DEAL%100).padStart(2,'0');
    for(const col of 'CDEFG'){
      const old=b2.value(sheet,col+'9');
      if(old&&old.includes(prevTxt)){
        const style=b2.cellEl(sheet,col+'9').getAttribute('s');
        b2.set(sheet,col+'9',{value:old.replace(prevTxt,dealTxt),style,typ:'inlineStr'});
      }
    }
    const mm=String(DEAL%100).padStart(2,'0'),dealSlash=Math.floor(DEAL/100)+'/'+mm;
    sheet='CS-'+mm;
    b2.set(sheet,'G2',{value:'報價單 (每月不使用此報價單。每季時才使用)\n數量累積到每季的數量上',typ:'inlineStr'});
    b2.set(sheet,'E6',{value:dealSlash,typ:'inlineStr'});
    const j9=cs_q[2],j13=Math.ceil((cs_q[2]+cs_q[3])/5);
    for(const [ref,v] of Object.entries({C8:cs_q[0],C9:cs_q[1],C10:cs_q[2],C12:cs_q[3],D13:cs_tech,
      E8:cs_q[0]*850,E9:cs_q[1]*260,E10:cs_q[2]*11500,E12:cs_q[3]*8400,E13:cs_tech,
      E14:cs_target,E15:cs_target*0.05,E16:cs_target*1.05,J9:j9,L9:j9*1440,J13:j13,L13:j13*500,
      L16:j9*1440+j13*500,L17:(j9*1440+j13*500)*0.05,L18:(j9*1440+j13*500)*1.05,L6:dealSlash}))
      b2.setCached(sheet,ref,v);
    sheet='CK-'+mm+'(AL)';
    b2.set(sheet,'D3',{value:dealSlash,typ:'inlineStr'});
    for(const ref of ['I6','N6','S6'])b2.setCached(sheet,ref,dealSlash);
    ck_q.forEach((q,i)=>{
      b2.setCached(sheet,'B'+(8+i),q);b2.setCached(sheet,'D'+(8+i),q*ckPrices[i]);
      b2.setCached(sheet,'G'+(8+i),q);b2.setCached(sheet,'H'+(8+i),xround(ckPrices[i]*0.9));
      b2.setCached(sheet,'I'+(8+i),q*xround(ckPrices[i]*0.9));
    });
    for(const [ref,v] of Object.entries({C13:ck_tech,D13:ck_tech,D14:ck_target,D15:ck_target*0.05,
      D16:ck_target*1.05,H13:xround(ck_tech*0.9),I13:xround(ck_tech*0.9),I14:ck_al,I15:ck_al*0.05,I16:ck_al*1.05,
      L8:ck_q[0],L9:ck_q[1]}))b2.setCached(sheet,ref,v);
    const m8=xround(xround(800*0.9)*0.995),m9=xround(xround(250*0.9)*0.995),m10=xround(xround(ck_tech*0.9)*0.995);
    const n11=ck_q[0]*m8+ck_q[1]*m9+m10;
    const r8=xround(xround(6000*0.9)*0.995),r9=xround(xround(4000*0.9)*0.995),r10=xround(xround(7000*0.9)*0.995);
    const s11=ck_q[2]*r8+ck_q[3]*r9+ck_q[4]*r10;
    for(const [ref,v] of Object.entries({M8:m8,M9:m9,M10:m10,N8:ck_q[0]*m8,N9:ck_q[1]*m9,N10:m10,
      N11:n11,N12:n11*0.05,N13:n11*1.05,Q8:ck_q[2],Q9:ck_q[3],Q10:ck_q[4],
      R8:r8,R9:r9,R10:r10,S8:ck_q[2]*r8,S9:ck_q[3]*r9,S10:ck_q[4]*r10,S11:s11,S12:s11*0.05,S13:s11*1.05}))
      b2.setCached(sheet,ref,v);
    sheet='13. 2026(AL&嘉信)';
    const f8style=b2.cellEl(sheet,'F8').getAttribute('s');
    b2.set(sheet,'F8',{value:cfg.aileQ,style:f8style});
    for(const [ref,v] of Object.entries({G9:aile_cons,H8:cfg.aileQ*6000,H9:aile_cons,H10:ck_al,
      H11:ck_al*0.05,H12:ck_al*1.05,H14:ck_al*1.05,H15:0}))b2.setCached(sheet,ref,v);
    for(const ref of ['D8','D9','D10','D11','D12','D14','D15']){
      const c=b2.cellEl(sheet,ref),v=c.getElementsByTagNameNS(NS,'v')[0];
      if(v)v.remove();
    }
    sheet='11.統整';
    for(const [ref,v] of Object.entries({J33:cs_target,Q33:cs_target,R33:cs_target*1.05,
      F34:ck_target,G34:ck_al,H34:ck_target-ck_al,J34:n11,K34:ck_al-n11,
      L34:(ck_target-ck_al)+(ck_al-n11),M34:s11,Q34:n11,R34:n11*1.05,Q35:s11,R35:s11*1.05}))
      b2.setCached(sheet,ref,v);
    sheet='12.發票記錄';
    for(const [ref,v] of Object.entries({L8:cs_items,L9:cs_tech,L10:cs_target,L11:cs_target*1.05,
      L22:ck_q[0]*m8+ck_q[1]*m9,L23:m10,L24:n11,L25:n11*1.05,
      L36:ck_q[2]*r8+ck_q[3]*r9,L37:ck_q[4]*r10,L38:s11,L39:s11*1.05}))
      b2.setCached(sheet,ref,v);
    exceptions.push(['樞紐表（03.席位統計樞紐等）未由工具重建。','桌面 Excel 開 01 → 資料 → 全部重新整理，再核對 07／05／99 數字有跟著動；沒動先檢查樞紐來源範圍，不要手改樞紐數字。']);
    exceptions.push(['10.進入ECP／11.統整／12.發票記錄的申請與發票編號未填。','產出後人工填入；工具不送 ECP、不寄報價、不開發票，編號沒填之前不要當已送出。']);
    exceptions.push(['簽名 PDF 為掃描檔、無文字層，工具不自動讀取。','訂單、席位與扣款以核對表人工確認值為準；數字對不上先回 PDF 原件核對，改核對表重跑，不要改產出檔。']);
    return {ck_total,cs_total,ck_ke,cs_ke,ck_line,cs_line,ck_tech,cs_tech,lease,terminal,
      qTotal,rTotal,unmatched:stillUnmatched,exceptions};
  }
  function exceptionBook(deal,report,approvals,contact){
    const enc=new TextEncoder();
    const rows=[['項目','說明','有問題怎麼辦'],['月份',String(deal),''],
      ['CK小計',report.ck_total,'與 02 的 08 同月欄核對，不一致回核對表改輸入重跑。'],
      ['CS小計',report.cs_total,'同上；CS 小計已含 1.15 計價係數。'],
      ...report.exceptions.map((e,i)=>['例外'+(i+1),e[0],e[1]]),
      ['產出後檢查1','桌面 Excel 開 01、02，確認不跳修復、公式有重算。','跳修復或數字沒重算：不要存檔，截圖回報並重新產出。'],
      ['產出後檢查2','01 全部重新整理樞紐，核對 07 八個值＝02 的 08 同月。','不一致：先查新訂單／席位核對表與清冊，改輸入重跑，不要手改 07／08。'],
      ['產出後檢查3','02 的 09：CK／CS 技援殘差每家 12,000～15,000、差額 0。','超出範圍或差額不為 0：改 09 選量或扣款重跑；無合法整數解列例外核定，不要硬湊。'],
      ['產出後檢查4','月報價 CK／CS 各自重算；13 顧問一式未稅 20,000～25,000、驗算 0。','超出門檻：回 09 選量／Aile 數量調整重跑，或列例外請核定。'],
      ['產出後檢查5','列印預覽逐頁看，編號欄（ECP／發票）人工補齊。','版面跑掉先調列印設定；編號未補不要送出。'],
      ['定版','以上都過、例外都核定後，才把檔名改 Final。','工具產出永遠是「試做待核」，不要直接改名 Final 跳過檢查。'],
      ...Array.from({length:report.exceptions.length},(_,i)=>['例外'+(i+1)+'核定',(approvals||[])[i]||'未處理','核定人與日期請註記在下一欄或紙本簽核。']),
      ['聯絡窗口',contact||'（未填，見交接手冊聯絡窗口欄）','自助檢查都做完還解不了，帶例外報告找窗口，不要自行改產出檔。']];
    const cell=(r,c,v)=>'<c r="'+colName(c)+r+'"'+(typeof v==='string'?' t="inlineStr"><is><t>'+esc(v)+'</t></is>':"><v>"+v+'</v>')+'</c>';
    const sheetXml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="'+NS+'"><sheetData>'
      +rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>cell(i+1,j+1,v)).join('')+'</row>').join('')
      +'</sheetData></worksheet>';
    const parts=new Map([
      ['[Content_Types].xml',enc.encode('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')],
      ['_rels/.rels',enc.encode('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')],
      ['xl/workbook.xml',enc.encode('<?xml version="1.0"?><workbook xmlns="'+NS+'" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="例外報告" sheetId="1" r:id="rId1"/></sheets></workbook>')],
      ['xl/_rels/workbook.xml.rels',enc.encode('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')],
      ['xl/worksheets/sheet1.xml',enc.encode(sheetXml)]]);
    return zipStored(parts);
  }

  // ---------- UI（內建頁面：內容區、左欄保留） ----------
  const css=`
[data-helm-sikuo-open] > main.workspace{display:none}
body:has(#${ROOT}) main:not(.workspace){display:none!important}
#${ROOT}{--bg:var(--helm-surface);--page:var(--helm-surface);--ink:var(--helm-text);--edge:var(--helm-border);--accent:var(--helm-sikuo-accent);--quiet:var(--helm-sikuo-quiet);--soft:var(--helm-sikuo-soft);--alert:var(--helm-sikuo-alert);flex:1;min-width:0;min-height:0;overflow-y:auto;overflow-x:hidden;background:var(--page);color:var(--ink);font:15px/1.55 system-ui,sans-serif;box-sizing:border-box}
html[data-theme="dark"] #${ROOT}{--accent:#b5daff;--quiet:#c2cad7;--soft:#28384e;--alert:#ffc0af}
html[data-helm-theme="christmas"] #${ROOT}{--accent:var(--helm-sikuo-accent);--quiet:var(--helm-sikuo-quiet);--soft:var(--helm-sikuo-soft)}
#${ROOT} *{box-sizing:border-box}
#${ROOT} .hmt-wrap{max-width:980px;margin:0 auto;padding:16px 16px 48px}
#${ROOT} h1{font-size:26px;margin:0}#${ROOT} h2{font-size:18px;margin:24px 0 8px}#${ROOT} h3{font-size:15px;margin:0}#${ROOT} p{margin:0}
#${ROOT} .hmt-sub{color:var(--quiet);margin-top:4px}
#${ROOT} .hmt-steps{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 4px}
#${ROOT} .hmt-steps span{background:var(--soft);color:var(--accent);border-radius:999px;padding:4px 12px;font-weight:650;font-size:13px}
#${ROOT} button{font:inherit;color:var(--accent);background:var(--bg);border:1px solid var(--edge);border-radius:10px;min-height:44px;padding:6px 14px;cursor:pointer}
#${ROOT} button.hmt-main{background:var(--accent);color:var(--page);border-color:var(--accent);font-weight:700;font-size:17px;min-height:52px;padding:10px 26px}
#${ROOT} button:disabled{opacity:.55;cursor:default}
#${ROOT} .hmt-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}
#${ROOT} .hmt-box{background:var(--bg);border:1px solid var(--edge);border-radius:16px;padding:16px;min-width:0}
#${ROOT} .hmt-box.done{border-color:var(--accent)}
#${ROOT} .hmt-box p,#${ROOT} .hmt-note{color:var(--quiet);font-size:13px;margin:4px 0 8px;overflow-wrap:anywhere}
#${ROOT} .hmt-file{margin-top:6px;font-size:13px;font-weight:650;color:var(--accent);overflow-wrap:anywhere}
#${ROOT} label{display:block;font-weight:650;margin-top:8px;font-size:13px}
#${ROOT} input,#${ROOT} select{background:var(--bg);color:var(--ink);border:1px solid var(--edge);border-radius:8px;padding:6px 8px;width:100%;min-height:44px;font:inherit;font-size:15px}
#${ROOT} input[type=file]{padding:9px 8px}
#${ROOT} .hmt-row{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
#${ROOT} .hmt-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px;align-items:center}
#${ROOT} .hmt-error{color:var(--alert);font-weight:650;margin:10px 0}
#${ROOT} details.hmt-more{background:var(--bg);border:1px solid var(--edge);border-radius:14px;padding:6px 14px 14px;margin-top:18px}
#${ROOT} details.hmt-more>summary{cursor:pointer;font-weight:700;font-size:16px;padding:10px 0;min-height:44px}
#${ROOT} table{width:100%;border-collapse:collapse;font-size:13px}#${ROOT} td,#${ROOT} th{padding:3px;vertical-align:top;text-align:left}
#${ROOT} th{white-space:nowrap}
#${ROOT} .hmt-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
#${ROOT} .hmt-table-o{min-width:720px}#${ROOT} .hmt-table-s{min-width:880px}
#${ROOT} td select{min-width:76px}
#${ROOT} td input[data-k=amount]{min-width:118px}
#${ROOT} td input[data-k=months],#${ROOT} td input[data-k=first]{min-width:82px}
#${ROOT} td input[data-k=group],#${ROOT} td input[data-k=project]{min-width:104px}
#${ROOT} td input[data-k=equip],#${ROOT} td input[data-k=income],#${ROOT} td input[data-k=belong]{min-width:76px}#${ROOT} .hmt-dl{display:flex;flex-direction:column;gap:2px;align-items:center}#${ROOT} .hmt-dl small{font-size:11px;font-weight:400;overflow-wrap:anywhere}
#${ROOT} .hmt-result{margin-top:18px}
#${ROOT} .hmt-result ul{margin:8px 0;padding-inline-start:20px;color:var(--quiet);font-size:13px}
#${ROOT} .hmt-guide{margin:8px 0;padding-inline-start:22px;color:var(--quiet);font-size:13px}
#${ROOT} .hmt-guide li{margin:4px 0}
#${ROOT}.hmt-drop{outline:3px dashed var(--accent);outline-offset:-8px}
@media(max-width:640px){#${ROOT} .hmt-scroll{border:1px solid var(--edge);border-radius:10px;padding:2px}#${ROOT} .hmt-grid,#${ROOT} .hmt-row{grid-template-columns:1fr}#${ROOT} .hmt-wrap{padding:14px 12px 40px}#${ROOT} button.hmt-main{width:100%}}
`;
  let root=null,entry=null,state=null;
  const today=new Date();
  const defaultDeal=(()=>{const d=new Date(today.getFullYear(),today.getMonth()-1,1);return d.getFullYear()*100+d.getMonth()+1;})();
  function fresh(){return {files:{},deal:defaultDeal,deduct:{CK:'',CS:''},deductNote:'',
    qty:{CK:[88,88,74,74,7],CS:[318,318,78,6]},aileQ:131,
    orders:[{comp:'CS',name:'',amount:'',cat:'租金',months:12,first:defaultDeal}],
    seats:[{group:'',project:'',name:'',equip:'CK',income:'CS',belong:'CK',spec:''}],
    result:null,error:'',busy:false,moreOpen:false,approvals:[],contact:(()=>{try{return localStorage.getItem('helm-sikuo-contact')||'';}catch(e){return '';}})()};}
  function orderRow(o,i){return `<tr>
    <td><select data-o="${i}" data-k="comp">${['CK','CS'].map(c=>`<option ${o.comp===c?'selected':''}>${c}</option>`).join('')}</select></td>
    <td style="min-width:220px"><input data-o="${i}" data-k="name" value="${esc(o.name)}" placeholder="【CS】案名(20261101-20271031)"></td>
    <td><input data-o="${i}" data-k="amount" inputmode="decimal" value="${esc(o.amount)}" placeholder="總金額"></td>
    <td><select data-o="${i}" data-k="cat">${['租金','服務'].map(c=>`<option ${o.cat===c?'selected':''}>${c}</option>`).join('')}</select></td>
    <td><input data-o="${i}" data-k="months" inputmode="numeric" value="${esc(o.months)}" aria-label="攤提月數"></td>
    <td><input data-o="${i}" data-k="first" inputmode="numeric" value="${esc(o.first)}" aria-label="起攤月份"></td>
    <td><button type="button" data-del-o="${i}">刪</button></td></tr>`;}
  function seatRow(s,i){return `<tr>
    <td><input data-s="${i}" data-k="group" value="${esc(s.group)}" placeholder="人力組"></td>
    <td><input data-s="${i}" data-k="project" value="${esc(s.project)}" placeholder="專案"></td>
    <td style="min-width:200px"><input data-s="${i}" data-k="name" value="${esc(s.name)}" placeholder="商機全名"></td>
    <td><input data-s="${i}" data-k="equip" value="${esc(s.equip)}" aria-label="設備歸屬"></td>
    <td><input data-s="${i}" data-k="income" value="${esc(s.income)}" aria-label="收入歸屬"></td>
    <td><input data-s="${i}" data-k="belong" value="${esc(s.belong)}" aria-label="歸屬"></td>
    <td style="min-width:170px"><input data-s="${i}" data-k="spec" value="${esc(s.spec)}" placeholder="202611:22,202612:11"></td>
    <td><button type="button" data-del-s="${i}">刪</button></td></tr>`;}
  function repaint(){
    if(!state||!allowed()||!root||!root.isConnected)return;
    const s=state,host=root.querySelector('.hmt-view');
    const name=(typeof window.__helmExplicitFeatureLabel==='function'&&window.__helmExplicitFeatureLabel(FLAG))||LABEL;
    const fileBox=(key,label,hint,accept,multiple)=>{
      const picked=s.files[key]?[].concat(s.files[key]):[];
      return `<section class="hmt-box${picked.length?' done':''}"><h3>${label}</h3><p>${hint}</p>
      <input type="file" data-file="${key}" accept="${accept}" ${multiple?'multiple':''} aria-label="${label}">
      ${picked.length?`<p class="hmt-file" role="status">✓ ${esc(picked.map(f=>f.name).join('、'))}</p>`:''}</section>`;};
    host.innerHTML=`
    <h1>${esc(name)}</h1>
    <p class="hmt-sub">上傳檔案，產出下載。可一次拖放多個檔案到這一頁，自動分類。檔案只在這台瀏覽器處理，不外傳。</p>
    <div class="hmt-steps"><span>1 上傳</span><span>2 產出</span><span>3 下載 01／02／例外報告</span></div>
    ${s.error?`<p class="hmt-error" role="alert">${esc(s.error)}</p>`:''}
    <div class="hmt-grid">
      ${fileBox('f01','上月 Final 01','SIPX 及 QS 統計 XLSX','.xlsx')}
      ${fileBox('f02','上月 Final 02','合作公司交易報價 XLSX','.xlsx')}
      ${fileBox('pdf','簽名利潤試算表','本月成交案簽名 PDF，可多選','.pdf',true)}
      ${fileBox('roster','人員清冊','本月人資清冊 XLSX','.xlsx')}
    </div>
    <h2>月份與扣款</h2>
    <div class="hmt-box"><div class="hmt-row">
      <label>成交月份（YYYYMM）<input id="hmt-deal" inputmode="numeric" value="${s.deal}"></label>
      <label>CK 扣款（未稅）<input id="hmt-dck" inputmode="decimal" value="${esc(s.deduct.CK)}" placeholder="空白＝沿用上月"></label>
      <label>CS 扣款（未稅）<input id="hmt-dcs" inputmode="decimal" value="${esc(s.deduct.CS)}" placeholder="空白＝沿用上月"></label>
    </div>
    <label>扣款備註（仕凱哥有新指示才填）<input id="hmt-dnote" value="${esc(s.deductNote)}" placeholder="例：261231 - 仕凱哥指示扣款金額調整（照指示原文寫）"></label></div>
    <details class="hmt-more" ${s.moreOpen||s.orders.some(o=>o.name)||s.seats.some(x=>x.name)?'open':''}>
      <summary>核對本月新案（依簽名 PDF 填，沒新案可跳過）</summary>
      <p class="hmt-note">簽名 PDF 是掃描檔、工具不自動讀取，新案金額與席位照 PDF 在這裡填、確認。訂單金額填合約總額，攤提照合約月數；起攤早於成交月的部分併入成交月。手機上表格可左右滑動填寫。</p>
      <h3>新訂單</h3>
      <div class="hmt-scroll"><table class="hmt-table-o"><thead><tr><th>公司</th><th>案名（含期間）</th><th>總金額</th><th>類別</th><th>攤提月</th><th>起攤月</th><th></th></tr></thead>
      <tbody>${s.orders.map(orderRow).join('')}</tbody></table></div>
      <div class="hmt-actions"><button type="button" id="hmt-add-o">＋新增訂單</button></div>
      <h3 style="margin-top:16px">營運席位</h3>
      <p class="hmt-note">席位規格填「月份:席數」逗號分隔，例 202611:22,202612:11；非專小數照填（如 0.2）。</p>
      <div class="hmt-scroll"><table class="hmt-table-s"><thead><tr><th>人力組</th><th>專案</th><th>商機</th><th>設備</th><th>收入</th><th>歸屬</th><th>席位規格</th><th></th></tr></thead>
      <tbody>${s.seats.map(seatRow).join('')}</tbody></table></div>
      <div class="hmt-actions"><button type="button" id="hmt-add-s">＋新增席位</button></div>
      <h3 style="margin-top:16px">09 選量與 Aile</h3>
      <p class="hmt-note">下面數量是工具預帶的舊確認值，不一定是本月的；產出前請依本月確認值核對再改。</p>
      <div class="hmt-row">
        <label>CK 數量（線路,語音,電話席次,關懷席次,主管）<input id="hmt-qck" value="${s.qty.CK.join(',')}"></label>
        <label>CS 數量（連線,Vxml,Foundation,督導）<input id="hmt-qcs" value="${s.qty.CS.join(',')}"></label>
        <label>Aile 數量<input id="hmt-aile" inputmode="numeric" value="${s.aileQ}"></label>
      </div>
    </details>
    <details class="hmt-more">
      <summary>故障排除（先自助檢查）</summary>
      <ol class="hmt-guide">
        <li><b>左欄找不到司庫總賬</b>：功能開關沒開。請艦長在「艦長大小事」開啟司庫開關，重新整理再看。</li>
        <li><b>按產出跳錯誤訊息</b>：照訊息補齊檔案／欄位；成交月份填 YYYYMM（如 202611），訂單名稱要含期間 (20261101-20271031)。</li>
        <li><b>拖放沒反應</b>：拖到司庫頁面範圍內放開；檔名含 01／02／清冊會自動分類，PDF 一律進簽名利潤試算表。分類錯就用各格「選擇檔案」重選。</li>
        <li><b>下載檔 Excel 跳修復</b>：不要存檔、不要改名 Final。重新產出一次；還跳，截圖錯誤訊息＋例外報告找聯絡窗口。</li>
        <li><b>數字跟 Final／預期對不上</b>：先核對簽名 PDF 原件金額、攤提月數、起攤月、席位規格、清冊人數、扣款；改核對表重跑，不要手改產出檔。</li>
        <li><b>清冊未配對</b>：確認新專案（04 新增列）或改名（對到舊列），改清冊或底稿重跑。</li>
        <li><b>技援殘差負或超 12,000～15,000、顧問超 20,000～25,000</b>：改 09 選量／扣款／Aile 數量重跑；無合法整數解在例外核定選「待窗口確認」。</li>
        <li><b>樞紐數字沒跟著動</b>：Excel「全部重新整理」後再看；還沒動檢查樞紐來源範圍，不要手改樞紐。</li>
        <li><b>下載檔名亂碼</b>：換 Chrome 下載；檔案內容不受影響，核對後再改名。</li>
        <li><b>以上都檢查還解不了</b>：例外逐筆選核定狀態，下載例外報告，帶報告找聯絡窗口，不要自行改產出檔硬湊。</li>
      </ol>
      <label>聯絡窗口（姓名／分機／信箱，交接時填，會記在這台瀏覽器並寫進例外報告）
        <input id="hmt-contact" value="${esc(s.contact)}" placeholder="例：王小明 分機1234 wang@example.com"></label>
    </details>
    <div class="hmt-actions">
      <button type="button" class="hmt-main" id="hmt-run" ${s.busy?'disabled':''}>${s.busy?'處理中…':'產出 01／02'}</button>
      <a href="./docs/HELM-SIKUO-HANDOFF.md" target="_blank" rel="noopener">交接手冊</a>
    </div>
    <div id="hmt-result">${s.result?resultHtml(s.result):''}</div>`;
    host.querySelectorAll('[data-file]').forEach(inp=>inp.onchange=()=>{
      s.files[inp.dataset.file]=inp.multiple?[...inp.files]:inp.files[0]; repaint();});
    root.ondragover=e=>{e.preventDefault();root.classList.add('hmt-drop');};
    root.ondragleave=()=>root.classList.remove('hmt-drop');
    root.ondrop=e=>{
      e.preventDefault(); root.classList.remove('hmt-drop');
      const dropped=[...e.dataTransfer.files]; if(!dropped.length)return;
      const pdfs=dropped.filter(f=>/\.pdf$/i.test(f.name));
      if(pdfs.length)s.files.pdf=[...(s.files.pdf||[]),...pdfs];
      for(const f of dropped.filter(f=>/\.xlsx$/i.test(f.name))){
        if(/清冊|^03/i.test(f.name))s.files.roster=f;
        else if(/合作|報價|^02/i.test(f.name))s.files.f02=f;
        else if(/SIPX|QS|統計|^01/i.test(f.name))s.files.f01=f;
        else if(!s.files.f01)s.files.f01=f;
        else if(!s.files.f02)s.files.f02=f;
        else s.files.roster=f;
      }
      repaint();
    };
    const bind=(id,fn)=>{const e=host.querySelector(id);if(e)e.oninput=()=>fn(e.value);};
    bind('#hmt-deal',v=>s.deal=v.trim());
    bind('#hmt-dck',v=>s.deduct.CK=v); bind('#hmt-dcs',v=>s.deduct.CS=v);
    bind('#hmt-dnote',v=>s.deductNote=v);
    bind('#hmt-qck',v=>s.qty.CK=v.split(',').map(x=>+x.trim()));
    bind('#hmt-qcs',v=>s.qty.CS=v.split(',').map(x=>+x.trim()));
    bind('#hmt-aile',v=>s.aileQ=v.trim()===''?NaN:+v);
    bind('#hmt-contact',v=>{s.contact=v;try{localStorage.setItem('helm-sikuo-contact',v);}catch(e){}});
    host.querySelectorAll('[data-appr]').forEach(e=>e.onchange=()=>{s.approvals[+e.dataset.appr]=e.value;});
    host.querySelectorAll('[data-o]').forEach(e=>e.oninput=()=>{s.orders[+e.dataset.o][e.dataset.k]=e.value;});
    host.querySelectorAll('[data-s]').forEach(e=>e.oninput=()=>{s.seats[+e.dataset.s][e.dataset.k]=e.value;});
    host.querySelectorAll('[data-del-o]').forEach(b=>b.onclick=()=>{s.orders.splice(+b.dataset.delO,1);repaint();});
    host.querySelectorAll('[data-del-s]').forEach(b=>b.onclick=()=>{s.seats.splice(+b.dataset.delS,1);repaint();});
    host.querySelector('details.hmt-more').addEventListener('toggle',e=>{s.moreOpen=e.target.open;});
    host.querySelector('#hmt-add-o').onclick=()=>{s.orders.push({comp:'CS',name:'',amount:'',cat:'租金',months:12,first:s.deal});repaint();};
    host.querySelector('#hmt-add-s').onclick=()=>{s.seats.push({group:'',project:'',name:'',equip:'CK',income:'CS',belong:'CK',spec:''});repaint();};
    host.querySelector('#hmt-run').onclick=run;
    if(s.result)host.querySelectorAll('[data-dl]').forEach(b=>b.onclick=()=>download(+b.dataset.dl));
  }
  function resultHtml(r){
    return `<section class="hmt-box hmt-result" role="status"><h3>產出完成（${r.deal}），下載核對後再定 Final</h3>
    <p>CK 小計 ${Math.round(r.report.ck_total).toLocaleString()}（終端 ${r.report.terminal.CK.toLocaleString()}）；
    CS 小計 ${Math.round(r.report.cs_total).toLocaleString()}（終端 ${r.report.terminal.CS.toLocaleString()}）；
    清冊合計 ${r.report.rTotal} 人。</p>
    <ul>${r.report.exceptions.map((e,i)=>'<li>'+esc(e[0])+'<br><b>怎麼辦：</b>'+esc(e[1])
      +'<br><label style="display:inline-block;margin-top:4px">核定：<select data-appr="'+i+'" style="width:auto;min-height:44px">'
      +['未處理','改輸入重跑','核定接受','待窗口確認'].map(o=>'<option '+((state.approvals[i]||'未處理')===o?'selected':'')+'>'+o+'</option>').join('')
      +'</select></label></li>').join('')}</ul>
    <p class="hmt-note">例外核定選項會寫進例外報告（下載時即時產生），一筆一決定。</p>
    <h3 style="margin-top:14px">產出後檢查（都過才改名 Final）</h3>
    <ol class="hmt-guide">
      <li>桌面 Excel 開 01、02：不跳修復、公式有重算。跳修復不要存檔，截圖回報重新產出。</li>
      <li>01「全部重新整理」樞紐，核對 07 八個值＝02 的 08 同月欄。</li>
      <li>02 的 09：技援殘差每家 12,000～15,000、差額 0；13 顧問一式未稅 20,000～25,000、驗算 0。</li>
      <li>列印預覽逐頁看；ECP／發票編號人工補齊（工具不送 ECP、不寄報價、不開發票）。</li>
      <li>有問題：改核對表／清冊／扣款等輸入重跑，不要手改產出檔硬湊；無合法解的列例外請核定，一筆一決定。</li>
      <li>檢查都過、例外都核定，才把「試做待核」改名 Final。</li>
    </ol>
    <div class="hmt-actions">${r.files.map((f,i)=>`<button type="button" class="hmt-main hmt-dl" data-dl="${i}">下載 ${['01','02','例外報告'][i]}<small>${esc(f.name)}</small></button>`).join('')}</div></section>`;
  }
  function download(i){
    let f=state.result.files[i]; if(!f)return;
    if(i===2)f={name:f.name,blob:exceptionBook(state.result.deal,state.result.report,state.approvals,state.contact)};
    const url=URL.createObjectURL(f.blob);
    const a=document.createElement('a');a.href=url;a.setAttribute('download',f.name);document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  async function run(){
    const s=state; s.error=''; s.result=null; s.approvals=[];
    try{
      if(!s.files.f01||!s.files.f02||!s.files.roster)throw new Error('請先上傳上月 Final 01、02 與人員清冊。');
      if(!s.files.pdf||!s.files.pdf.length)throw new Error('請上傳簽名 PDF（至少一檔）。');
      const validYm=v=>/^\d{6}$/.test(String(v))&&+String(v).slice(4)>=1&&+String(v).slice(4)<=12;
      if(!validYm(s.deal))throw new Error('成交月份請填 YYYYMM（例：202611），月份要在 01～12。');
      for(const f of s.files.pdf){
        const head=new Uint8Array(await f.slice(0,4).arrayBuffer());
        if(String.fromCharCode(...head)!=='%PDF')throw new Error('簽名利潤試算表「'+f.name+'」不是 PDF 檔，請上傳簽名 PDF 原檔。');
      }
      s.busy=true; repaint();
      const b1=await Book.open(s.files.f01), b2=await Book.open(s.files.f02);
      const rosterBook=await Book.open(s.files.roster);
      const rosterSheet=[...rosterBook.sheets.keys()][0];
      const rosterRows=rosterBook.rows(rosterSheet,500,10).slice(1).filter(r=>r[5]!=null&&r[5]!=='');
      if(!rosterRows.length)throw new Error('人員清冊讀不到資料列，請確認上傳的是本月清冊（第一個頁籤、含「人數（計算）」欄），不要上傳空檔。');
      if(rosterRows.some(r=>typeof r[5]!=='number'||!(r[5]>=0)))
        throw new Error('人員清冊「人數（計算）」有不是數字或負數的列，請改清冊後重跑。');
      // 扣款空白＝沿用上月（02 09試算上月欄）；仕凱哥沒更新就沿用
      const deduct={CK:s.deduct.CK.trim()===''?b2.value('09.試算','W21'): +s.deduct.CK,
                    CS:s.deduct.CS.trim()===''?b2.value('09.試算','W43'): +s.deduct.CS};
      if(!Number.isFinite(deduct.CK)||!Number.isFinite(deduct.CS))
        throw new Error('扣款金額讀不到：空白是沿用上月（02「09.試算」上月欄要有金額）；有新指示請直接填數字，不要填文字。');
      if(s.qty.CK.length!==5||s.qty.CS.length!==4||[...s.qty.CK,...s.qty.CS].some(q=>!Number.isFinite(q)||q<0))
        throw new Error('09 選量請照格數填數字：CK 5 個、CS 4 個，逗號分隔（例：88,88,74,74,7），不要留空或填文字。');
      if(!Number.isFinite(s.aileQ)||s.aileQ<0)throw new Error('Aile 數量請填數字（0 以上）。');
      const orders=s.orders.filter(o=>o.name.trim()).map(o=>({comp:o.comp,name:o.name.trim(),
        amount:+o.amount,cat:o.cat,months:+o.months,first:+o.first}));
      if(orders.some(o=>!(o.amount>0)||!(o.months>0)))throw new Error('訂單金額與攤提月數需為正數。');
      if(orders.some(o=>!Number.isInteger(o.months)))throw new Error('攤提月數請填整數（例：12、36）。');
      if(orders.some(o=>!validYm(o.first)))throw new Error('訂單起攤月請填 YYYYMM（例：202611）。');
      const seats=s.seats.filter(x=>x.name.trim()).map(x=>{
        const monthly={};
        for(const part of x.spec.split(',')){
          const [ym,v]=part.split(':').map(t=>(t||'').trim());
          if(!validYm(ym)||v===''||!Number.isFinite(+v))
            throw new Error('席位「'+x.name.trim()+'」規格填錯：請照「月份:席數」逗號分隔（例：202611:22,202612:11），非專小數可填 0.2。');
          monthly[+ym]=+v;
        }
        return {...x,monthly};
      });
      const cfg={deal:+s.deal,orders,seats,deduct,deductNote:s.deductNote.trim(),
        qty:s.qty,aileQ:s.aileQ,rosterManual:{},rosterNew:[],manualKeys:[]};
      const report=processBooks(b1,b2,rosterRows,cfg);
      const now=new Date(),stamp=now.getFullYear()+String(now.getMonth()+1).padStart(2,'0')+String(now.getDate()).padStart(2,'0');
      s.result={deal:+s.deal,report,files:[
        {name:`01.${s.deal}-SIPX及QS統計${stamp}(試做待核).xlsx`,blob:b1.save()},
        {name:`02.${s.deal}-合作公司交易報價${stamp}(試做待核).xlsx`,blob:b2.save()},
        {name:`${s.deal}-關係人交易-對帳例外報告(試做待核).xlsx`,blob:exceptionBook(s.deal,report)}]};
    }catch(e){ s.error=e.message||String(e); }
    s.busy=false; repaint();
    const res=root&&root.querySelector('#hmt-result');
    if(res&&state.result)res.scrollIntoView({behavior:'smooth',block:'start'});
  }
  function close(){
    document.querySelectorAll('main[data-helm-sikuo-hidden]').forEach(el=>{el.style.removeProperty('display');if(el.dataset.helmSikuoHidden)el.style.display=el.dataset.helmSikuoHidden;delete el.dataset.helmSikuoHidden;});
    document.querySelectorAll('[data-helm-sikuo-open]').forEach(el=>el.removeAttribute('data-helm-sikuo-open'));
    if(root){root.remove();root=null;}
    document.removeEventListener('click',closeOnNav,true);
  }
  function closeOnNav(e){
    const item=e.target.closest&&e.target.closest('aside.tf-nav :is(button, a)');
    if(item&&item.id!==ENTRY)close();
  }
  function show(){
    if(!allowed())return;
    if(root&&root.isConnected)return;
    if(!document.getElementById(ROOT+'-css')){
      const st=document.createElement('style');st.id=ROOT+'-css';st.textContent=css;document.head.append(st);
    }
    const backdrop=document.querySelector('button.helm-backdrop');
    if(backdrop&&backdrop.getBoundingClientRect().width>0)backdrop.click();
    if(!state)state=fresh();
    root=document.createElement('section');root.id=ROOT;root.setAttribute('aria-label',LABEL);
    root.innerHTML='<div class="hmt-wrap"><div class="hmt-view"></div></div>';
    const main=document.querySelector('main.workspace');
    if(main){main.after(root);main.parentElement.setAttribute('data-helm-sikuo-open','');document.querySelectorAll('main:not(.workspace)').forEach(el=>{if(!el.contains(root)){el.dataset.helmSikuoHidden=el.style.display;el.style.setProperty('display','none','important');}});}
    else {const shell=document.querySelector('.tf-sb-root')||document.getElementById('root')||document.body;shell.append(root);shell.setAttribute('data-helm-sikuo-open','');}
    document.addEventListener('click',closeOnNav,true);
    root.scrollTop=0; window.scrollTo(0,0); repaint();
  }
  function clearPath(){const u=new URL(location.href);
    if(u.searchParams.get('guide')===QUERY){u.searchParams.delete('guide');history.replaceState(history.state,'',u);}}
  function sync(){
    if(!allowed()){
      close(); clearPath();
      if(entry){entry.remove();entry=null;}
      return;
    }
    const nav=document.querySelector('aside.tf-nav');
    const anchor=nav?.querySelector(':scope > .helm-project-search');
    if(!anchor)return;
    if(!entry||!entry.isConnected){
      entry=document.createElement('button');entry.type='button';entry.id=ENTRY;entry.className='helm-fn';
      const name=(typeof window.__helmExplicitFeatureLabel==='function'&&window.__helmExplicitFeatureLabel(FLAG))||LABEL;
      entry.textContent='＄　'+name;entry.setAttribute('aria-label',name);
      entry.onclick=show;nav.insertBefore(entry,anchor);
    }
    if(new URL(location.href).searchParams.get('guide')===QUERY)show();
    window.__helmSikuoEngine={Book,processBooks,exceptionBook};
  }
  /* 融合第4批:監看登記 HelmCore 註冊表,core缺席退回原生。 */
  const observeBox=(key,targets,cb,opts)=>{
    if(window.HelmCore)return window.HelmCore.observe(key,targets,cb,opts);
    const mo=new MutationObserver(cb);
    (Array.isArray(targets)?targets:[targets]).forEach(t=>{if(t)mo.observe(t,opts||{childList:true,subtree:true});});
    return ()=>mo.disconnect();
  };
  window.addEventListener('helm-explicit-feature-gate',sync);
  observeBox('sikuo-entry',document.body,sync,{childList:true,subtree:true});
  sync();
})();
