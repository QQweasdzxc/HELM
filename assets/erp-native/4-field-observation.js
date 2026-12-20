(function(t) {
    "use strict";
    const e = t => String(t ?? "").replace(/[&<>"']/g, t => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[t]));
    function a({store: a, context: s, drafts: r, account: n, render: o, recover: i, recoverShared: joinShared, canReconcileUncertain, canAutoReplayUncertain, canTransmitObservation, describeScannedAsset}) {
        let l = null, c = false, d = "", u = [], f = n();
        const p = () => {
            if (f !== n()) {
                f = n();
                l = null;
                d = "";
                u = [];
            }
        };
        const targetSeat=target=>target?.kind==='area'?'整區':Number(target?.seat);
        const rowTarget=row=>({kind:String(row?.[4]||'').startsWith('area:')?'area':'seat',map:row?.[4],seat:String(row?.[4]||'').startsWith('area:')?'整區':Number(row?.[5])});
        const sameTarget=(a,b)=>a?.map===b?.map&&targetSeat(a)===targetSeat(b)&&(a?.kind==='area')===(b?.kind==='area');
        const targetLabel=target=>target?.kind==='area'?'整區':String(target?.seat)+'號座位';
        const rowLabel=row=>String(row?.[4]||'').startsWith('area:')?'整區':String(row?.[5])+'號座位';
        const scannedLabel=raw=>{const value=String(raw||'沒有QR');try{return String(describeScannedAsset?.(value)||value)}catch{return value}};
        function validTarget(target,zone,site){if(target?.kind==='area'){const expected=t.ErpLocationSeed?.areaTargetForKey?.(zone);return !!expected&&expected.site===site&&expected.zone===zone&&expected.map===target.map&&expected.seat===target.seat&&target.zone===zone;}return !!target?.map&&Number.isInteger(target.seat);}
        function epochAt(target,zone){if(!target||target.kind==='area')return '';const states=t.ErpPositionInputCore?.reduceInputs(a.seatRows||[]).current,site=target.site||t.ErpSeatCore?.reduce(a.seatRows||[]).maps.find(m=>m.id===target.map&&m.zone===zone)?.site;return states?[...states.values()].find(v=>v.start[2]===target.map&&(!site||v.start[3]===site)&&v.start[4]===zone&&Number(v.start[5])===Number(target.seat))?.epoch||'':'';}
        const allDrafts=()=>r?r.list(n(),"field-observation"):[];
        const b = () => allDrafts().filter(entry=>{const v=entry.payload.values;return (v.inputEpoch||'')===epochAt(v.seatTarget,v.zone)});
        const visibleRows=()=>u.filter(row=>(row[15]||'')===epochAt(rowTarget(row),row[3]));
        const g = () => {
            if (!l || !r) return false;
            if (l.autoCapture !== true && !["sending", "uncertain", "queued"].includes(l.state) && l.requestPayload?.observationId !== l.observationId && !l.rejectedLegacy) {
                r.discard(n(), "field-observation", l.observationId);
                return true;
            }
            const t = r.put(n(), "field-observation", l.observationId, {
                values: {
                    ...l
                },
                base: {}
            });
            return !!t.saved;
        };
        function m() {
            p();
            if (c) return;
            if (l && !g()) {
                d = "無法保留目前這台草稿，先不要新增。";
                o();
                return;
            }
            try {
                const t = s();
                if (!t?.sessionId || !validTarget(t.seatTarget,t.zone,t.seatTarget?.site)) throw Error("請先開始場次並選擇有效位置。");
                if(t.seatTarget.inventoryReview)throw Error("正在核對差異，請先返回繼續掃描，沒有送出。");
                if(t.seatTarget.inventoryClosed)throw Error("此座位已定案，請先明確開新一輪，沒有送出。");
                if(t.seatTarget.inventoryRequired)throw Error("請先開始此座位盤點或接續既有未定案紀錄。");
                l = {
                    observationId: crypto.randomUUID(),
                    inputEpoch:t.seatTarget.inputEpoch||"",
                    sessionId: t.sessionId,
                    zone: t.zone,
                    seatTarget: JSON.parse(JSON.stringify(t.seatTarget)),
                    labelStatus: "沒有QR",
                    scanRaw: "",
                    serial: "暫編-" + new Date().toISOString().slice(0,10).replace(/-/g,"") + "-" + crypto.randomUUID().slice(0,4).toUpperCase(),
                    model: "",
                    note: "待查補貼",
                    capturedAt: (new Date).toISOString(),
                    state: "draft",
                    localAccount: n()
                };
                if (!g()) throw Error("這台裝置無法保留觀察草稿，尚未送出。");
                d = "";
            } catch (t) {
                d = t.message;
            }
            o();
        }
        async function h() {
            p();
            if (!l || c || l.autoCapture === true || l.state === "uncertain") return;
            c = true;
            d = "";
            const t = JSON.parse(JSON.stringify(l));
            const e = n();
            let r = false;
            const operation = l.operationId || a.newOperationId?.();
            const reservation = l.reservationToken || crypto.randomUUID();
            t.operationId = operation;
            t.reservationToken = reservation;
            l.operationId = operation;
            l.reservationToken = reservation;
            l.localAccount = e;
            l.requestPayload = JSON.parse(JSON.stringify(t));
            l.state = "sending";
            l.sendStartedAt = Date.now();
            if (!g()) {
                l.state = "draft";
                c = false;
                d = "無法保留草稿，沒有送出。";
                o();
                return;
            }
            o();
            try {
                const o = s();
                if (o?.sessionId !== t.sessionId) throw Error("目前場次與原觀察不同，未送出，原草稿保留。");
                await o.sessionWrite;
                if (n() !== e) throw Error("帳號已切換，沒有送出。");
                if (o.sessionUnsynced?.()) throw Error("場次尚未確認保存，未送出。");
                r = true;
                const i = await a._fetchAuth(a._url("field-observation", "現場觀察"), {
                    method: "POST",
                    headers: a._authHeaders({
                        "content-type": "application/json"
                    }),
                    body: JSON.stringify(t)
                });
                const l = await i.json();
                if (!i.ok || l.ok !== true) throw Object.assign(Error(l.error?.message || "觀察保存尚未確認。"), {
                    legacyRejected: i.status === 409 && l.error?.code === "JOIN_CURRENT_SHARED_ROUND",
                    serverRejected: i.status >= 400 && i.status < 500 && i.status !== 401
                });
                if (n() !== e) throw Error("帳號已切換，請回原帳號查保存結果。");
                if (l.duplicate) acceptDuplicate(l.row, t); else y(l.row, t, l.warnings);
            } catch (t) {
                if (n() !== e) return;
                if (l) {
                    l.state = t.legacyRejected || t.serverRejected ? "blocked" : r ? "uncertain" : "draft";
                    if (t.legacyRejected) { l.rejectedLegacy = true; l.requiresAction = "return-seats"; l.remoteAbsentHistorical = true; }
                    if (t.serverRejected && !t.legacyRejected) { l.serverRejected = true; l.requiresAction = "retry-transmission"; l.lastError = t.message; }
                    if (r && !t.legacyRejected && !t.serverRejected) {
                        l.lastError = t.message;
                        l.nextAttemptAt = forcedStatusAt >= (l.sendStartedAt || 1) ? 0 : Date.now() + 30000;
                    }
                    if (r && !t.legacyRejected && !t.serverRejected) l.transmitAttempts = (l.transmitAttempts || 0) + 1;
                    delete l.sendStartedAt;
                    g();
                }
                d = (r ? "尚未確認保存，原座位與觀察鍵已保留。請查保存結果，不要重新新增同一台。 " : "尚未送出，可修正後再保存；原座位與觀察鍵已保留。 ") + t.message;
                if (r && !t.legacyRejected) scheduleQueue();
            } finally {
                c = false;
                o();
            }
        }
        function y(t, e, a) {
            if ((t?.[15]||'')!==(e.inputEpoch||'') || !Array.isArray(t) || t.length < 15 || t[11] !== e.capturedAt || !Number.isFinite(Date.parse(t[12])) || !t[13] || t[14] !== "待核實" || t[0] !== e.observationId || t[1] !== e.sessionId || t[3] !== e.zone || !sameTarget(rowTarget(t),e.seatTarget) || t[6] !== e.labelStatus || t[7] !== e.scanRaw || [ 8, 9, 10 ].some(a => String(t[a] ?? "") !== String(e[[ "serial", "model", "note" ][a - 8]] || "").trim())) throw Error("保存回讀內容與原觀察不同，保留原草稿。");
            r.discard(n(), "field-observation", e.observationId);
            u = u.filter(e => e[0] !== t[0]);
            u.unshift(t);
            if (l?.observationId === e.observationId) l = null;
            d = "已保存原位置的現場觀察，待核實，不算舊帳已盤。" + (a?.length ? " " + a.join(" ") : "");
        }
        function acceptDuplicate(row, input) {
            if ((row?.[15]||'')!==(input.inputEpoch||'') || !Array.isArray(row) || row.length < 15 || !row[0] || (row[1] !== input.sessionId && !(input.inputEpoch&&a.seatRows?.some(r=>r[0]===input.inputEpoch&&r[1]==='inventory-open'))) || row[6] !== "有QR" || row[7] !== input.scanRaw || !Number.isFinite(Date.parse(row[12])) || !row[13] || row[14] !== "待核實") throw Error("重複觀察回讀不符，保留原草稿");
            r.discard(n(), "field-observation", input.observationId);
            u = u.filter(x => x[0] !== row[0]);
            u.unshift(row);
            if (l?.observationId === input.observationId) l = null;
            d = "這台已在本次場次記錄於 " + row[3] + " " + rowLabel(row) + "，不新增、不加台數，也不改原位置。";
            o();
        }
        async function w(t) {
            p();
            if (c) return;
            const e = allDrafts().find(e => e.entity === t);
            if (!e || e.payload.values.autoCapture && e.payload.values.localAccount !== n()) return;
            const s = n();
            c = true;
            o();
            try {
                const r = e.payload.values;
                const o = a._url("observation-status", "現場觀察") + "&observationId=" + encodeURIComponent(t) + "&inputEpoch="+encodeURIComponent(r.inputEpoch||'')+"&sessionId=" + encodeURIComponent(r.sessionId) + "&scanRaw=" + encodeURIComponent(r.labelStatus === "有QR" ? r.scanRaw : "");
                const i = await a._fetchAuth(o, {
                    method: "GET",
                    headers: a._authHeaders()
                });
                const l = await i.json();
                if (!i.ok || l.ok !== true) throw Error(l.error?.message || "尚未查到保存結果。");
                if (n() !== s) return;
                if (l.found) {
                    if (l.duplicate) acceptDuplicate(l.row, r); else y(l.row, r, []);
                } else d = "目前尚未查到這筆觀察；草稿與原座位保留，不代表可以盲目重送。";
            } catch (t) {
                if (n() === s) d = t.message;
            } finally {
                c = false;
                o();
            }
        }
        function v(t) {
            p();
            if (c) return;
            const e = b().find(e => e.entity === t);
            if (!e) return;
            if (l && !g()) {
                d = "目前草稿無法保留。";
                o();
                return;
            }
            try {
                const t = JSON.parse(JSON.stringify(e.payload.values));
                if (t.autoCapture === true) {
                    if (i) i(copy(t));
                    if(t.state==="blocked"){d=t.lastError;o();return}
                    l = null;
                    d = "這筆掃描已接回原場次與位置，由保存佇列接續；結果未知時只查不重送，可以繼續其他設備。";
                    scheduleQueue();
                    o();
                    return;
                }
                if (i) i(t);
                l = t;
            } catch (t) {
                d = t.message;
                o();
                return;
            }
            if (l.state === "sending") l.state = "uncertain";
            d = "已還原原座位草稿，不會自動送出。";
            o();
        }
        async function migrateRejected(id) {
            p();
            if (c || !joinShared) return;
            const entry = b().find(x => x.entity === id), old = entry?.payload?.values;
            if (!old || old.state !== "draft" || old.rejectedLegacy !== true) return;
            if (l && l.observationId !== id && !g()) {
                d = "目前草稿無法保留，未轉輪";
                o();
                return;
            }
            c = true;
            const who = n();
            o();
            try {
                const response = await a._fetchAuth(a._url("observation-status", "現場觀察") + "&observationId=" + encodeURIComponent(id), {
                    method: "GET",
                    headers: a._authHeaders()
                }), body = await response.json();
                if (!response.ok || body.ok !== true || body.found !== false) throw Error("原觀察可能已保存，請先查保存結果，不轉移");
                if (n() !== who) throw Error("帳號已切換，保留原稿");
                const current = await joinShared(JSON.parse(JSON.stringify(old)));
                if (n() !== who || !current?.sessionId || current.zone !== old.zone || !sameTarget(current.seatTarget,old.seatTarget)) throw Error("原位置核對不符，保留原稿");
                const next = {
                    ...old,
                    originalSessionId: old.originalSessionId || old.sessionId,
                    sessionId: current.sessionId,
                    state: "draft",
                    autoCapture: false,
                    rejectedLegacy: false
                };
                if (!r.put(who, "field-observation", id, {
                    values: next,
                    base: {}
                }).saved) throw Error("新輪草稿無法保留，原稿保留");
                l = next;
                d = "已接到目前共同盤點，原位置與內容不變；尚未送出，請核對後保存。";
            } catch (error) {
                d = error.message;
            } finally {
                c = false;
                o();
            }
        }
        function canContinueDraft(v){let ctx;try{ctx=s()}catch{}return !!(v.inputEpoch&&ctx?.seatTarget?.inputEpoch===v.inputEpoch&&ctx.sessionId&&ctx.sessionId!==v.sessionId&&ctx.zone===v.zone&&ctx.seatTarget.map===v.seatTarget?.map&&ctx.seatTarget.seat===v.seatTarget?.seat&&(["queued","draft"].includes(v.state)||v.state==="blocked"&&v.precheckUnsent===true));}
        async function continueDraft(id){
            p();if(c)return;const old=b().find(x=>x.entity===id)?.payload.values;if(!old||!canContinueDraft(old))return;
            c=true;const who=n();o();try{
                const sessions=await a._readFull("盤點場次"),before=s(),original=sessions.rows.filter(x=>x[0]===old.sessionId),active=sessions.rows.filter(x=>x[0]===before.sessionId);
                if(original.length!==1||original[0][10]!=="已結束"||active.length!==1||active[0][10]!=="進行中"||active[0][13]!=="erp-shared-round-v1"||original[0][1]!==active[0][1])throw Error("原共同盤點尚未確認結束，原草稿保留，不跨輪送出。");
                const response=await a._fetchAuth(a._url("observation-status","現場觀察")+"&observationId="+encodeURIComponent(id)+"&inputEpoch="+encodeURIComponent(old.inputEpoch)+"&sessionId="+encodeURIComponent(old.sessionId),{method:"GET",headers:a._authHeaders()}),body=await response.json();
                if(n()!==who||!canContinueDraft(old)||s().sessionId!==before.sessionId)throw Error("帳號或位置已切換，保留原稿。");
                if(!response.ok||body.ok!==true||body.found!==false)throw Error("原觀察可能已保存，請先查保存結果，未接續草稿。");
                const latest=b().find(x=>x.entity===id)?.payload.values;
                if(!latest||JSON.stringify(latest)!==JSON.stringify(old))throw Error("原草稿已在其他頁面變更，保留最新內容，不覆寫。");
                const next={...copy(old),originalSessionId:old.originalSessionId||old.sessionId,sessionId:before.sessionId,state:"draft",autoCapture:false,rejectedLegacy:false};
                if(!r.put(who,"field-observation",id,{values:next,base:{}}).saved)throw Error("本機保存失敗，原稿保留。");
                l=next;d="已將確定未送出的原稿接到目前共同盤點，原位置與觀察鍵不變；尚未送出，請核對後保存。";
            }catch(error){if(n()===who)d=error.message}finally{c=false;o()}
        }
        function I(t, e) {
            p();
            if (!l || c || l.autoCapture === true || l.state === "uncertain" || ![ "serial", "model", "note" ].includes(t)) return;
            l[t] = String(e);
            if (!g()) d = "本機草稿保留失敗，請勿離開頁面。";
        }
        function transmissionEntries(){return allDrafts().filter(entry=>{const value=entry.payload.values;return(value.autoCapture===true&&["queued","sending","uncertain","blocked"].includes(value.state))||["sending","uncertain"].includes(value.state)||(value.state==="queued"&&value.requestPayload?.observationId===value.observationId)||!!value.requiresAction}).sort((left,right)=>String(right.payload.values.capturedAt||"").localeCompare(String(left.payload.values.capturedAt||"")))}
        function clearUnsubmittedForms(){for(const entry of allDrafts()){const value=entry.payload.values;if(value.state==="draft"&&value.autoCapture!==true&&!value.requestPayload?.observationId&&!value.rejectedLegacy)r.discard(n(),"field-observation",entry.entity)}}
        function transmissionStatusHtml(){
            const entries=transmissionEntries(),needs=entries.find(entry=>entry.payload.values.state==="blocked"||entry.payload.values.requiresAction||entry.payload.values.rejectedLegacy);
            if(needs){const value=needs.payload.values,action=value.precheckUnsent?'retry-precheck':value.requiresAction==='retry-transmission'?'retry-transmission':value.requiresAction==='return-seats'?'return-seats':'status',label=action==='retry-precheck'?'重新嘗試傳送':action==='retry-transmission'?'重新嘗試傳送':action==='return-seats'?'返回座位圖重新盤點':'重新確認保存狀態';return '<div class="hint amber" role="status"><b>需處理</b><button class="pill sm" data-observation-action="'+action+'" data-observation-id="'+e(needs.entity)+'"'+(c?' disabled':'')+'>'+label+'</button></div>'}
            const pending=entries[0]?.payload.values;let context;try{context=s()}catch{}
            const saved=A(context).sort((left,right)=>String(right[11]||'').localeCompare(String(left[11]||'')))[0];
            if(pending&&(!saved||Date.parse(pending.capturedAt||'')>=Date.parse(saved[11]||'')))return '<p class="hint blue" role="status">傳送中（自動重試中）</p>';
            if(/^已保存/.test(d))return '<p class="hint green" role="status">已保存</p>';
            return saved?'<p class="hint green" role="status">已保存</p>':'';
        }
        const TYPES=["電腦","螢幕","印表機","網路設備","話機","其他"];
        function setType(v){p();if(!l||c||l.autoCapture===true||!TYPES.includes(v))return;l.model=v;if(!g())d="本機草稿保留失敗，請勿離開頁面。";o();}
        function photoKey(){return l?"skyeye-photo-"+l.observationId:""}
        function photoUrl(){try{return photoKey()?localStorage.getItem(photoKey())||"":""}catch{return""}}
        async function setPhoto(file){p();if(!l||!file)return;try{const bmp=await createImageBitmap(file),scale=Math.min(1,1200/Math.max(bmp.width,bmp.height)),cv=document.createElement("canvas");cv.width=Math.round(bmp.width*scale);cv.height=Math.round(bmp.height*scale);const ctx=cv.getContext("2d");ctx.drawImage(bmp,0,0,cv.width,cv.height);const seat=l.seatTarget?.kind==="area"?"整區":String(l.seatTarget?.seat??"")+"號座位",now=new Date(),stamp=now.toLocaleString("zh-TW",{hour12:false}),label=[l.seatTarget?.site||"",l.zone||"",seat,stamp,l.serial||""].filter(Boolean).join(" · "),fs=Math.max(20,Math.round(cv.width/22));ctx.font="bold "+fs+"px sans-serif";const bh=fs*2.2;ctx.fillStyle="rgba(0,0,0,0.72)";ctx.fillRect(0,cv.height-bh,cv.width,bh);ctx.fillStyle="#fff";ctx.textBaseline="middle";ctx.fillText(label,12,cv.height-bh/2,cv.width-24);const fname="skyeye-"+String(l.seatTarget?.site||"site").replace(/[^\w\u4e00-\u9fff-]+/g,"")+"-seat"+String(l.seatTarget?.seat??"area")+"-"+String(l.serial||l.observationId).replace(/[^\w-]+/g,"")+".jpg";const dataUrl=cv.toDataURL("image/jpeg",0.75);localStorage.setItem(photoKey(),dataUrl);localStorage.setItem(photoKey()+"-name",fname);try{const blob=await new Promise(r=>cv.toBlob(r,"image/jpeg",0.75));const path=await a.uploadSkyeyePhoto(blob,fname);l.note=((l.note||"待查補貼").replace(/ 已拍照:\S+/,"")+" 照片:"+path).trim();localStorage.removeItem(photoKey());d="照片已烙印座位並上傳，連結寫進備註。";}catch(err){if(!(l.note||"").includes(fname))l.note=((l.note||"待查補貼")+" 已拍照待補傳:"+fname).trim();d=err.message||"照片先存手機待補傳；紀錄先送出。";}g();}catch{d="照片存不下，先送紀錄，照片請另外保留。";}o();}
        function S(t = false) {
            p();
            if(t)return "";
            const form=l&&l.autoCapture!==true&&l.state==="draft"?"<div><b>原位置 "+e(targetLabel(l.seatTarget))+" · 沒有QR／帳上沒有</b><p class=\"small\">不用打字：點種類、拍張照，就能送出。暫編號 "+e(l.serial)+"，掛待查補貼。</p><div class=\"sk-types\">"+TYPES.map(v=>'<button type="button" class="sk-type'+(l.model===v?' on':'')+'" data-observation-type="'+v+'"'+(c?' disabled':'')+'>'+v+'</button>').join("")+"</div>"+(photoUrl()?'<img class="sk-photo" alt="設備照片預覽" src="'+photoUrl()+'">':"")+'<label class="sk-photo-btn">📷 拍照（選填）<input id="observationPhoto" type="file" accept="image/*" capture="environment" hidden></label><label class="lbl" style="display:block;margin:10px 0">備註（選填）<input class="inp" style="display:block;box-sizing:border-box;width:100%;margin-top:4px" data-observation-field="note" maxlength="2000" value="'+e(l.note)+'"></label>'+"<button class=\"pill em sk-big\" data-observation-action=\"save\""+(c?" disabled":"")+">"+(c?"傳送中":"記下來，送出")+"</button></div>":"";
            return '<section class="card field-observation"><button class="pill" data-observation-action="new"'+(c?" disabled":"")+'>沒有QR／帳上沒有，記下來</button><p class="small">點種類、拍照就好，不用打字。</p>'+form+"</section>";
        }
        let T = false, E = "", R = "", startupResumeDone = false;
        async function O() {
            p();
            if (T || !n() || typeof a._readFull !== "function") return;
            clearUnsubmittedForms();
            if (!startupResumeDone) {
                startupResumeDone = true;
                for (const entry of allDrafts()) {
                    const value = entry.payload.values;
                    const needsExplicitAction = value.serverRejected || value.precheckUnsent || value.rejectedLegacy || value.requiresAction === "retry-transmission" || (value.remoteAbsentHistorical && value.requiresAction === "return-seats");
                    if (value.state === "blocked" && !needsExplicitAction) {
                        value.state = "uncertain";
                        delete value.requiresAction;
                        value.statusAttempts = 0;
                    }
                    if (value.state === "draft" && value.requestPayload?.observationId === value.observationId && !value.rejectedLegacy) {
                        value.state = "queued";
                        value.nextAttemptAt = 0;
                    }
                    if (["sending", "uncertain"].includes(value.state) && !value.rejectedLegacy) { value.nextAttemptAt = 0; persistCapture(n(),value); }
                    else if (value.state === "queued" && value.requestPayload?.observationId === value.observationId) persistCapture(n(),value);
                }
            }
            scheduleQueue();
            const t = n();
            T = true;
            try {
                const e = await a._readFull("現場觀察");
                if (n() !== t) return;
                if (!Array.isArray(e.rows) || e.rows.some(t => !Array.isArray(t) || t.length < 15)) throw Error("現場觀察讀取內容不完整");
                const s = new Map(e.rows.map(t => [ t[0], t ]));
                for (const t of visibleRows()) if (!s.has(t[0])) s.set(t[0], t);
                u = [ ...s.values() ];
                R = t;
                E = "";
            } catch (e) {
                if (n() === t) E = e.message;
            } finally {
                T = false;
                o();
            }
        }
        function A(t) {
            return visibleRows().filter(e => (t?.seatTarget?.inputEpoch ? e[15] === t.seatTarget.inputEpoch : e[1] === t?.sessionId) && sameTarget(rowTarget(e),t?.seatTarget));
        }
        function N(t = false) {
            p();
            if (!queueRunning && queueTimer === null && b().some(entry => { const value=entry.payload.values; return !value.rejectedLegacy && value.state === "queued" && (value.autoCapture === true || value.requestPayload?.observationId === value.observationId); })) scheduleQueue();
            let a;
            try {
                a = s();
            } catch {}
            const r = t ? visibleRows().filter(t => t[1] === a?.sessionId) : A(a);
            return '<section class="card"><b>' + (t ? "本次場次現場記錄 " : "原位置現場記錄 ") + r.length + '台</b><p class="small">掃碼完成後會自動保存，核實過的現場記錄列在這裡。</p>' + r.map(t => '<div class="small" style="overflow-wrap:anywhere">' + e(rowLabel(t)) + " · " + e(scannedLabel(t[7] || "沒有QR")) + " · 已保存</div>").join("") + transmissionStatusHtml() + "</section>";
        }
        function j(t) {
            p();
            const a = visibleRows().filter(e => sameTarget(rowTarget(e),t));
            return '<section class="card"><b>此位置已保存的現場觀察 ' + a.length + '筆</b><p class="small">與設備清冊分開呈現。</p>' + a.map(t => '<div class="small" style="overflow-wrap:anywhere">' + e(scannedLabel(t[7] || "沒有QR")) + " · " + e(t[9] || "型號未填") + " · 已保存</div>").join("") + "</section>";
        }
        let queueTimer = null, queueRunning = false, forcedStatusAt = 0;
        const copy = value => JSON.parse(JSON.stringify(value));
        const persistCapture = (who, value) => !!r?.put(who, "field-observation", value.observationId, {values:copy(value),base:{}})?.saved;
        function clearTransmissionIds(value) {
            delete value.operationId;
            delete value.reservationToken;
            if (value.requestPayload?.observationId === value.observationId) {
                delete value.requestPayload.operationId;
                delete value.requestPayload.reservationToken;
            }
        }
        function syncRequestPayloadIds(value) {
            if (value.autoCapture !== true && value.requestPayload?.observationId === value.observationId) {
                value.requestPayload.operationId = value.operationId;
                value.requestPayload.reservationToken = value.reservationToken;
            }
        }
        function scheduleQueue(delay = 0) {
            if (queueTimer !== null) clearTimeout(queueTimer);
            queueTimer = setTimeout(() => { queueTimer = null; void drainQueue(); }, delay);
        }
        async function lookupCapture(value, who) {
            const url = a._url("observation-status", "現場觀察") + "&observationId=" + encodeURIComponent(value.observationId) + "&inputEpoch="+encodeURIComponent(value.inputEpoch||'')+"&sessionId=" + encodeURIComponent(value.sessionId) + "&scanRaw=" + encodeURIComponent(value.scanRaw);
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(),15000);
            let response, body;
            try {
                response = await a._fetchAuth(url, {method:"GET",headers:a._authHeaders(),signal:controller.signal}, () => n() === who);
                body = await response.json();
            } finally { clearTimeout(timeout); }
            if (!response.ok || body.ok !== true) throw Error(body.error?.message || "保存結果待查");
            if (n() !== who) return { found: false, stale: true };
            if (body.found) {
                if (body.duplicate) acceptDuplicate(body.row, value); else y(body.row, value, []);
                return { found: true, duplicate: body.duplicate === true, historical: body.historical === true };
            }
            return { found: false, historical: body.historical === true };
        }
        function readbackMismatch(value) {
            return /保存回讀內容與原觀察不同|重複觀察回讀不符|保存回讀與原觀察不同/.test(String(value?.lastError || ""));
        }
        function fieldObservationPayload(value) {
            return {
                observationId:value.observationId,
                inputEpoch:value.inputEpoch||"",
                sessionId:value.sessionId,
                zone:value.zone,
                seatTarget:copy(value.seatTarget),
                labelStatus:value.labelStatus,
                scanRaw:value.scanRaw,
                serial:value.serial||"",
                model:value.model||"",
                note:value.note||"",
                capturedAt:value.capturedAt,
                state:"sending",
                localAccount:value.localAccount,
                autoCapture:true,
                operationId:value.operationId,
                reservationToken:value.reservationToken
            };
        }
        async function capturePlaceAllowsSend(value, who) {
            if (n() !== who || value.localAccount !== who) return false;
            if (value.seatTarget?.inventoryClosed || value.seatTarget?.inventoryReview || value.seatTarget?.inventoryRequired) return false;
            const isArea = value.seatTarget?.kind === "area" && !value.inputEpoch;
            const [sessions, seats] = await Promise.all([a._readFull("sessions"), a._readFull("seats")]);
            if (n() !== who) return false;
            const active = sessions.rows.filter(row => row[0] === value.sessionId && row[10] === "進行中" && row[13] === "erp-shared-round-v1");
            if (active.length !== 1 || active[0][1] !== value.seatTarget.site) return false;
            if (isArea) {
                const expected = t.ErpLocationSeed?.areaTargetForKey?.(value.zone);
                return !!expected && expected.site === value.seatTarget.site && expected.map === value.seatTarget.map && expected.seat === value.seatTarget.seat;
            }
            const place = JSON.stringify([value.seatTarget.map, active[0][1], value.zone, Number(value.seatTarget.seat)]);
            const input = t.ErpPositionInputCore?.reduceInputs(seats.rows).current.get(place);
            return !!(input?.inventory === true && input.epoch === value.inputEpoch && input.sessionId === value.sessionId && !input.closed);
        }
        let startupContextRestoreAttempted = false;
        function restoreAutomaticContext(who) {
            if (startupContextRestoreAttempted) return true;
            if (!a.seatReady) return true;
            let current;
            try { current = s(); } catch {}
            if (current?.seatTarget) { startupContextRestoreAttempted = true; return true; }
            const pending = allDrafts().map(entry => entry.payload.values).filter(value => value.autoCapture === true && ["queued","sending","uncertain"].includes(value.state) && !value.rejectedLegacy && value.localAccount === who);
            if (!pending.length) { startupContextRestoreAttempted = true; return true; }
            if (typeof i !== "function") { startupContextRestoreAttempted = true; return true; }
            try {
                i(copy(pending[0]));
                const restored = s();
                if (n() !== who || restored?.sessionId !== pending[0].sessionId || restored.zone !== pending[0].zone || !sameTarget(restored.seatTarget,pending[0].seatTarget)) throw Error("原場次或位置無法一致核對");
            } catch (error) { d = error.message; }
            startupContextRestoreAttempted = true;
            o();
            return true;
        }
        const canStartTransmission = () => canTransmitObservation?.() ?? canAutoReplayUncertain?.();
        async function mayReplayAfterMiss(value, who, status) {
            const hasStablePayload = value.autoCapture === true || value.requestPayload?.observationId === value.observationId;
            if (!canReconcileUncertain?.() || !canAutoReplayUncertain?.() || status?.found || status?.stale || status?.historical || readbackMismatch(value) || /僅自動查詢|原輪已結束|位置已定案/.test(String(value?.lastError || ""))) return false;
            if (value.localAccount !== who || !hasStablePayload || !["sending", "uncertain"].includes(value.state)) return false;
            return capturePlaceAllowsSend(value, who);
        }
        async function drainQueue() {
            if (queueRunning) return;
            const who = n();
            if (!who) return;
            if (!restoreAutomaticContext(who)) { o(); return; }
            if (typeof t.navigator?.locks?.request !== "function") {
                d = "這個瀏覽器無法安全協調保存，掃描已留本機但沒有送出；仍可繼續記錄。";
                o();
                return;
            }
            queueRunning = true;
            try {
                await t.navigator.locks.request("erp-field-capture:" + who, {mode:"exclusive",ifAvailable:true}, async lock => {
                    if (!lock) { scheduleQueue(1000); return; }
                    if (n() === who) await drainOwnedQueue();
                });
            } finally { queueRunning = false; }
        }
        async function drainOwnedQueue() {
            let again = false;
            try {
                p();
                const who = n();
                if (!who) return;
                const entries = allDrafts().filter(entry => {
                    const value = entry.payload.values;
                    return (value.autoCapture === true && ["queued","sending","uncertain"].includes(value.state)) || ["sending","uncertain"].includes(value.state) || (value.state === "queued" && value.requestPayload?.observationId === value.observationId);
                })
                    .sort((left,right) => Number(right.payload.values.state === "queued") - Number(left.payload.values.state === "queued"));
                for (const entry of entries) {
                    if (n() !== who) break;
                    const value = copy(entry.payload.values);
                    if ((value.localAccount && value.localAccount !== who) || value.rejectedLegacy || value.state === "blocked") continue;
                    if (value.state === "queued" && (value.nextAttemptAt || 0) > Date.now()) { again = true; continue; }
                    if (["sending", "uncertain"].includes(value.state) && (value.nextAttemptAt || 0) > Date.now()) continue;
                    // A reload of a POST in flight is unknown, never a fresh send.
                    if (value.state === "sending" || value.state === "uncertain") {
                        if (!canReconcileUncertain?.()) continue;
                        value.state = "uncertain";
                        if (!persistCapture(who,value)) { d = "本機保存失敗，沒有重送；請保留此頁。"; continue; }
                        let status;
                        try { status = await lookupCapture(value,who); }
                        catch (error) {
                            if (n() === who) {
                                value.statusAttempts = (value.statusAttempts || 0) + 1;
                                value.nextAttemptAt = Date.now() + 30000;
                                value.lastError = error.message;
                                persistCapture(who,value);
                                again = false;
                                o();
                            }
                            continue;
                        }
                        if (status?.found || status?.stale || n() !== who) continue;
                        if (status?.historical || readbackMismatch(value)) {
                            value.statusAttempts = (value.statusAttempts || 0) + 1;
                            value.nextAttemptAt = Date.now() + 30000;
                            if (status?.historical) {
                                value.lastError = "原輪已結束或位置已定案，僅自動查詢，未補送。";
                                value.remoteAbsentHistorical = true;
                            }
                            if (value.statusAttempts >= 5 && status?.historical) { value.state = "blocked"; value.requiresAction = "return-seats"; }
                            persistCapture(who,value);
                            again = value.state !== "blocked";
                            o();
                            continue;
                        }
                        let safeToReplay = false, verificationFailed = false;
                        try { safeToReplay = await mayReplayAfterMiss(value,who,status); }
                        catch (error) { verificationFailed = true; if (n() === who) d = "自動對帳尚未重新確認場次與座位；原鍵保留，稍後再查。 " + error.message; }
                        if (n() === who && safeToReplay) {
                            value.state = "queued";
                            value.nextAttemptAt = 0;
                            value.lastError = "查詢未發現保存列，正以原觀察鍵接續保存。";
                            persistCapture(who,value);
                            d = "自動對帳未查到保存列，正在以原觀察鍵接續保存。";
                            o();
                        } else if (n() === who) {
                            value.statusAttempts = (value.statusAttempts || 0) + 1;
                            value.nextAttemptAt = Date.now() + 30000;
                            if (verificationFailed) value.lastError = "再次確認場次與座位暫時失敗，稍後自動查詢。";
                            else if (!canReconcileUncertain?.() || !canAutoReplayUncertain?.()) value.lastError = "目前畫面不在手機掃描頁，原觀察已保留，回到掃描頁會自動接續。";
                            else if (!readbackMismatch(value) && !/僅自動查詢|原輪已結束|位置已定案/.test(String(value.lastError || ""))) value.lastError = "原場次或位置已變更，僅自動查詢，未補送。";
                            persistCapture(who,value);
                            again = false;
                            o();
                        }
                        continue;
                    }
                    if (value.state !== "queued") continue;
                    let attempted = false;
                    try {
                        if (!canStartTransmission()) continue;
                        if ((value.transmitAttempts || 0) > 0 && !canAutoReplayUncertain?.()) continue;
                        if (!await capturePlaceAllowsSend(value,who)) {
                            if (n() === who) {
                                value.nextAttemptAt = Date.now() + 30000;
                                value.lastError = "原場次或位置尚未確認，稍後自動再試。";
                                persistCapture(who,value);
                            }
                            continue;
                        }
                        if (n() !== who) break;
                        if (!canStartTransmission()) continue;
                        const latest = allDrafts().find(item => item.entity === value.observationId)?.payload?.values;
                        if (!latest || latest.state !== "queued" || latest.localAccount !== who) continue;
                        value.operationId = value.operationId || a.newOperationId?.();
                        value.reservationToken = value.reservationToken || crypto.randomUUID();
                        syncRequestPayloadIds(value);
                        value.transmitAttempts = (value.transmitAttempts || 0) + 1;
                        value.sendStartedAt = Date.now();
                        value.state = "sending";
                        delete value.precheckUnsent;
                        if (!persistCapture(who,value)) { d = "本機無法保留，沒有送出；可繼續其他筆。"; continue; }
                        o();
                        const controller = new AbortController();
                        const timeout = setTimeout(() => controller.abort(),30000);
                        let response, body;
                        try {
                            attempted = true;
                            const payload = value.autoCapture === true ? fieldObservationPayload(value) : copy(value.requestPayload);
                            if (!payload || payload.observationId !== value.observationId || payload.operationId !== value.operationId || payload.reservationToken !== value.reservationToken) throw Error("原觀察 payload 無法核對，保留待查，不重送。");
                            response = await a._fetchAuth(a._url("field-observation","現場觀察"), {method:"POST",headers:a._authHeaders({"content-type":"application/json"}),signal:controller.signal,body:JSON.stringify(payload)}, () => n() === who && canStartTransmission());
                            body = await response.json();
                        } finally { clearTimeout(timeout); }
                        if (n() !== who) break;
                        if (response.ok && body.ok === true) {
                            if (body.duplicate) acceptDuplicate(body.row,value); else y(body.row,value,body.warnings);
                            continue;
                        }
                        if (((response.status === 409 && body.error?.code === "RECORD_BUSY") || (response.status === 503 && body.error?.code === "OBSERVATION_PRECHECK_UNAVAILABLE")) && body.error?.details?.observationWriteState === "not-started") {
                            const precheck = body.error.code === "OBSERVATION_PRECHECK_UNAVAILABLE";
                            clearTransmissionIds(value);
                            if(precheck && (value.precheckAttempts = (value.precheckAttempts || 0) + 1) >= 5){
                                value.state="blocked";value.precheckUnsent=true;
                                value.requiresAction="retry-precheck";
                                value.lastError="保存前讀取連續失敗5次，確定未送出；原鍵與位置保留，暫停自動重試。";
                                persistCapture(who,value);d=value.lastError;continue;
                            }
                            value.state = "queued";
                            value.queueAttempts = Math.min((value.queueAttempts || 0) + 1, 6);
                            value.nextAttemptAt = Date.now() + (precheck?[5000,15000,30000,60000][value.precheckAttempts-1]:Math.min(30000,1000 * 2 ** (value.queueAttempts - 1)));
                            value.lastError = body.error.code === "OBSERVATION_PRECHECK_UNAVAILABLE" ? "保存前讀取暫時失敗，這筆確定未送出；原觀察與座位保留，稍後自動接續，不用重掃。" : "本輪保存受前筆佔用影響，可能仍有前筆待查；這筆已留本機但尚未保存，不用重掃，也不要清除或重送。";
                            d = value.lastError;
                            persistCapture(who,value);
                            again = true;
                            continue;
                        }
                        if (response.status === 503 && body.error?.code === "OBSERVATION_PRECHECK_BLOCKED" && body.error?.details?.observationWriteState === "not-started") {
                            clearTransmissionIds(value);
                            value.state = "blocked";
                            value.precheckUnsent = true;
                            value.requiresAction = "retry-precheck";
                            value.lastError = "確定未送出，請先修復讀取條件；原鍵與位置保留，不自動重試。";
                            persistCapture(who,value);
                            d = value.lastError;
                            continue;
                        }
                        if (response.status === 409 && body.error?.code === "JOIN_CURRENT_SHARED_ROUND") {
                            value.state = "blocked";
                            value.rejectedLegacy = true;
                            value.requiresAction = "return-seats";
                            value.remoteAbsentHistorical = true;
                            value.lastError = "原輪已結束，這筆未保存，原位置保留";
                            persistCapture(who,value);
                            continue;
                        }
                        if (response.status >= 400 && response.status < 500 && response.status !== 401) {
                            value.state = "blocked";
                            value.requiresAction = "retry-transmission";
                            value.serverRejected = true;
                            value.lastError = body.error?.message || "伺服器拒絕這筆保存";
                            persistCapture(who,value);
                            continue;
                        }
                        throw Error(body.error?.message || "保存結果尚未確認");
                    } catch (error) {
                        if (n() !== who) break;
                        value.state = attempted ? "uncertain" : "queued";
                        value.lastError = error.message;
                        value.nextAttemptAt = forcedStatusAt >= (value.sendStartedAt || 1) ? 0 : Date.now() + 30000;
                        delete value.sendStartedAt;
                        if (attempted && value.transmitAttempts >= 5) { value.state = "blocked"; value.requiresAction = "retry-transmission"; }
                        persistCapture(who,value);
                        again = value.state !== "blocked";
                    } finally { if (n() === who) o(); }
                }
            } finally {
                const hasQueued = allDrafts().some(entry => { const value=entry.payload.values; return value.state === "queued" && (value.autoCapture === true || value.requestPayload?.observationId === value.observationId); });
                if (again || hasQueued) scheduleQueue(1000);
            }
        }
        function duplicateAt(raw,override){let ctx;try{ctx=s()}catch{}const sessionId=override?.sessionId||ctx?.sessionId,target=override?.seatTarget||ctx?.seatTarget,epoch=target?.inputEpoch||'';return b().some(({payload:{values:v}})=>v.sessionId===sessionId&&sameTarget(v.seatTarget,target)&&(v.inputEpoch||'')===epoch&&v.labelStatus==='有QR'&&v.scanRaw===raw)||visibleRows().some(row=>(epoch?row[15]===epoch:row[1]===sessionId)&&sameTarget(rowTarget(row),target)&&(row[15]||'')===epoch&&row[6]==='有QR'&&row[7]===raw);}
        function _(raw, override) {
            p();
            const ctx = s(), who = n();
            const sessionId = override?.sessionId || ctx.sessionId;
            const target = override?.seatTarget || ctx.seatTarget;
            if (!sessionId || !validTarget(target,override?.zone||ctx.zone,target.site||ctx.site)) throw Error("請先選擇原場次與有效位置，沒有送出。");
            if(ctx.seatTarget?.inventoryReview||target.inventoryReview)throw Error("正在核對差異，請先返回繼續掃描，沒有送出。");
            if(ctx.seatTarget?.inventoryClosed||target.inventoryClosed)throw Error("此座位已定案，請先明確開新一輪，沒有送出。");
            if(ctx.seatTarget?.inventoryRequired||target.inventoryRequired)throw Error("請先開始此座位盤點或接續既有未定案紀錄，沒有送出。");
            if (!who) throw Error("登入身份尚未確認，未送出。");
            const saved=visibleRows().find(row=>(target.inputEpoch?row[15]===target.inputEpoch:row[1]===sessionId)&&sameTarget(rowTarget(row),target)&&(row[15]||'')===(target.inputEpoch||'')&&row[6]==='有QR'&&row[7]===String(raw));if(saved){d='這台已掃過，不重複新增。保存狀態另外顯示。';o();return saved[0];}
            const value = {observationId:crypto.randomUUID(),inputEpoch:target.inputEpoch||"",sessionId,zone:override?.zone || ctx.zone,seatTarget:copy(target),labelStatus:"有QR",scanRaw:String(raw),serial:"",model:"",note:override?.note||"",capturedAt:new Date().toISOString(),state:"queued",localAccount:who,autoCapture:true};
            const prior = b().find(entry => {const v=entry.payload.values;return v.labelStatus === "有QR" && (v.inputEpoch||'')===(value.inputEpoch||'') && sameTarget(v.seatTarget,target) && v.sessionId === sessionId && v.scanRaw === value.scanRaw;});
            if (prior) {
                d = "這筆原觀察已在本機保留，不重複新增；可以繼續掃其他設備。";
                scheduleQueue(); o(); return prior.entity;
            }
            if (!persistCapture(who,value)) throw Error("本機無法保留原座位與觀察鍵，沒有送出；請保留此頁。");
            d = "已辨識並留在本機，正在接續保存；可繼續掃下一台。";
            scheduleQueue();
            o();
            return value.observationId;
        }
        const repairInFlight=new Set();
        async function retryPrecheck(id){
            const key=n()+":"+id;
            if(repairInFlight.has(key))return;
            if(typeof t.navigator?.locks?.request!=="function"){d="此瀏覽器不支援安全接續。原稿未送，請更新目前瀏覽器後在同一裝置重開原頁，勿換瀏覽器、清資料或另建一筆。";o();return}
            repairInFlight.add(key);
            try{await t.navigator.locks.request("erp-field-repair:"+key,{mode:"exclusive",ifAvailable:true},async lock=>{if(lock)await retryPrecheckOwned(id);else{d="另一分頁正在接續，請回該頁查看；本頁未重送。";o()}})}finally{repairInFlight.delete(key)}
        }
        async function retryPrecheckOwned(id) {
            p();const who=n(),value=allDrafts().find(entry=>entry.entity===id)?.payload.values;
            if(!value||value.state!=="blocked"||value.precheckUnsent!==true||value.localAccount!==who)return;
            const matches=()=>{let current;try{current=s()}catch{}return n()===who&&current?.sessionId===value.sessionId&&current.zone===value.zone&&sameTarget(current.seatTarget,value.seatTarget)};
            try{
                if(!matches())throw Error("原帳號、場次或位置未接回，沒有送出。");
                if((value.precheckResumeAfter||0)>Date.now())throw Error("接續查核請間隔30秒，沒有送出。");
                value.precheckResumeAfter=Date.now()+30000;
                if(!persistCapture(who,value))throw Error("無法保留接續時間，沒有送出。");
                const [sessions,seats]=await Promise.all([a._readFull("盤點場次"),a._readFull("座位圖")]);
                const active=sessions.rows.filter(row=>row[0]===value.sessionId&&row[10]==="進行中"&&row[13]==="erp-shared-round-v1");
                const seededSeats=t.ErpLocationSeed?.mergeRows? t.ErpLocationSeed.mergeRows(seats.rows):seats.rows;
                const maps=t.ErpSeatCore.reduce(seededSeats).maps;
                const areaValid=value.seatTarget?.kind==='area'&&validTarget(value.seatTarget,value.zone,active[0]?.[1]);
                if(active.length!==1||!(areaValid||maps.some(map=>map.id===value.seatTarget.map&&map.site===active[0][1]&&map.zone===value.zone&&map.seats.some(seat=>seat.number===value.seatTarget.seat))))throw Error("原場次已結束或原位置無法核實，沒有送出。");
                const latest=allDrafts().find(entry=>entry.entity===id)?.payload.values;
                if(!matches()||latest?.state!=="blocked"||latest.precheckUnsent!==true)return;
                value.state="queued";value.nextAttemptAt=0;value.precheckAttempts=0;
                if(persistCapture(who,value)){scheduleQueue();o()}
            }catch(error){if(n()===who){d=error.message+" 原鍵與草稿保留。";o()}}
        }
        function retryTransmission(id){
            p();const who=n(),entry=allDrafts().find(item=>item.entity===id),value=entry?.payload.values;
            if(!value||value.state!=="blocked"||value.requiresAction!=="retry-transmission"||value.localAccount!==who)return false;
            value.state="uncertain";value.requiresAction="";value.statusAttempts=0;value.transmitAttempts=0;value.nextAttemptAt=0;
            if(!persistCapture(who,value))return false;
            scheduleQueue();o();return true;
        }
        function returnToSeats(id){
            p();const who=n(),entry=allDrafts().find(item=>item.entity===id),value=entry?.payload.values;
            if(!value||value.requiresAction!=="return-seats"||(!value.rejectedLegacy&&!value.remoteAbsentHistorical)||value.localAccount!==who)return false;
            r.discard(who,"field-observation",id);d="";o();return true;
        }
        const observationHeader = [ "觀察鍵", "場次鍵", "據點", "區域", "圖版本", "座位編號", "標籤狀態", "掃碼原文", "設備序號", "型號", "備註", "掃描時間", "保存時間", "經手人", "核對狀態" ];
        async function stageObservations() {
            p();
            const who = n();
            if (!who || c || T || l || b().length) throw Error("現場觀察尚有本機操作，資料更新已延後");
            const result = await a._readFull("現場觀察");
            if (!Array.isArray(result.header) || observationHeader.some((h, i) => result.header[i] !== h) || !Array.isArray(result.rows) || result.rows.some(row => !Array.isArray(row) || row.length < 15 || !row[0]) || new Set(result.rows.map(row => row[0])).size !== result.rows.length) throw Error("現場觀察資料不完整，保留原畫面");
            return {
                owner: observationOwner,
                who: who,
                rows: result.rows.map(row => row.slice())
            };
        }
        const observationOwner = {};
        function canCommitObservations(snapshot) {
            return snapshot?.owner === observationOwner && snapshot.who === n() && !c && !T && !l && !b().length;
        }
        function commitObservations(snapshot) {
            if (!canCommitObservations(snapshot)) throw Error("現場觀察更新期間有本機操作，保留原畫面");
            u = snapshot.rows;
            R = snapshot.who;
            E = "";
        }
        function reconcileUncertain(force = false) {
            p();
            const who = n();
            if (!who || !canReconcileUncertain?.() || t.navigator?.onLine === false) return false;
            if (force) forcedStatusAt = Date.now();
            for (const entry of allDrafts()) {
                const value = entry.payload.values;
                if ((value.localAccount && value.localAccount !== who) || value.rejectedLegacy || !["sending", "uncertain"].includes(value.state)) continue;
                if (force && (value.nextAttemptAt || 0) !== 0) {
                    value.nextAttemptAt = 0;
                    persistCapture(who,value);
                }
            }
            scheduleQueue();
            return true;
        }
        async function autoPhoto(srcCanvas, raw){const ctx0=s();const target=ctx0?.seatTarget;if(!target)return"";const scale=Math.min(1,1200/Math.max(srcCanvas.width,srcCanvas.height)),cv=document.createElement("canvas");cv.width=Math.round(srcCanvas.width*scale);cv.height=Math.round(srcCanvas.height*scale);const ctx=cv.getContext("2d");ctx.drawImage(srcCanvas,0,0,cv.width,cv.height);const seat=target.kind==="area"?"整區":String(target.seat??"")+"號座位",stamp=new Date().toLocaleString("zh-TW",{hour12:false}),label=[target.site||"",ctx0.zone||"",seat,stamp,String(raw||"")].filter(Boolean).join(" · "),fs=Math.max(20,Math.round(cv.width/22));ctx.font="bold "+fs+"px sans-serif";const bh=fs*2.2;ctx.fillStyle="rgba(0,0,0,0.72)";ctx.fillRect(0,cv.height-bh,cv.width,bh);ctx.fillStyle="#fff";ctx.textBaseline="middle";ctx.fillText(label,12,cv.height-bh/2,cv.width-24);const fname="skyeye-"+String(target.site||"site").replace(/[^\w\u4e00-\u9fff-]+/g,"")+"-seat"+String(target.seat??"area")+"-"+String(raw||"scan").replace(/[^\w-]+/g,"")+"-"+Date.now()+".jpg";try{const blob=await new Promise(r=>cv.toBlob(r,"image/jpeg",0.75));const path=await a.uploadSkyeyePhoto(blob,fname);return "照片:"+path;}catch{try{localStorage.setItem("skyeye-photo-auto-"+fname,cv.toDataURL("image/jpeg",0.75));}catch{}return "已拍照待補傳:"+fname;}}
        return {
            savedStamp:target=>visibleRows().filter(r=>sameTarget(rowTarget(r),target)).map(r=>r[0]).sort().join('|'),
            positionReset:()=>{l=null;d="";},
            html: S,
            field: I,
            photo: setPhoto,
            autoPhoto,
            capture: _,
            isDuplicate:duplicateAt,
            scanHtml: N,
            locationHtml: j,
            load: O,
            hasPending: () => c || b().length > 0,
            needsReadback: () => c || b().some(({payload:{values:v}})=>!["draft","queued"].includes(v.state)&&!(v.state==="blocked"&&v.precheckUnsent===true)),
            recent: () => {p();let context;try{context=s()}catch{}const pending=transmissionEntries()[0];if(pending){const value=pending.payload.values;return{raw:scannedLabel(value.scanRaw||'沒有QR'),at:value.capturedAt,state:value.state==='blocked'||value.requiresAction?'需處理':'傳送中（自動重試中）'}}const saved=A(context).sort((left,right)=>String(right[11]).localeCompare(String(left[11])))[0];return saved?{raw:scannedLabel(saved[7]||'沒有QR'),at:saved[11],state:'已保存'}:null},
            progress: () => {const pending=transmissionEntries()[0];if(pending)return pending.payload.values.state==='blocked'||pending.payload.values.requiresAction?'需處理':'傳送中（自動重試中）';let context;try{context=s()}catch{}return A(context).length?'已保存':''},
            stageObservations: stageObservations,
            canCommitObservations: canCommitObservations,
            commitObservations: commitObservations,
            reconcileUncertain: reconcileUncertain,
            action: (t, e) => t === "type" ? setType(e) : t === "new" ? m() : t === "save" ? h() : t === "status" ? w(e) : t === "retry-precheck" ? retryPrecheck(e) : t === "retry-transmission" ? retryTransmission(e) : t === "return-seats" ? returnToSeats(e) : null
        };
    }
    t.ErpFieldObservation = Object.freeze({
        create: a
    });
})(globalThis);
