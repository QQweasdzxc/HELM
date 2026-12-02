/* helm-zh-polish-stage62: Traditional Chinese wording polish (Taiwan usage).
   Only rewrites exact UI strings of the zh locale; English locale and user content are untouched. */
(function(){
'use strict';
var EX={"重置為預設": "重設為預設", "Codex 正在整理當前專案的進展、風險和下一步重點…": "Codex 正在整理目前專案的進展、風險和下一步重點…", "當前沒有需要關注的任務": "目前沒有需要關注的任務", "當前沒有執行中的對話": "目前沒有執行中的對話", "當前沒有角色資料": "目前沒有角色資料", "當前沒有標籤資料": "目前沒有標籤資料", "無法渲染 Mermaid 圖，下面顯示圖表原始碼。": "無法顯示 Mermaid 圖，下面顯示圖表原始碼。", "沒有匹配的可選項": "沒有符合的可選項", "當前篩選下沒有匹配任務": "目前篩選下沒有符合的任務", "Jira 地址": "Jira 網址", "HTTP 會在內網中以可讀取形式傳輸賬號密碼。": "HTTP 會在內部網路中以可讀取形式傳輸帳號密碼。", "當前賬號：": "目前帳號：", "當前篩選下無匹配任務": "目前篩選下沒有符合的任務", "當前額度可用": "目前額度可用", "當前賬戶無法讀取額度": "目前帳戶無法讀取額度", "當前待辦任務都需要等待，已暫停本輪自動認領。新增可執行任務，或更新任務說明、最新留言後，將自動重新判斷。": "目前待辦任務都需要等待，已暫停本輪自動認領。新增可執行任務，或更新任務說明、最新留言後，將自動重新判斷。", "沒有匹配的任務": "沒有符合的任務", "被阻擋於": "被以下任務阻擋", "新建子任務": "新增子任務", "複製終端命令": "複製終端機指令", "釋出中…": "發布中…", "新建任務": "新增任務", "自定義…": "自訂…", "當前檢視中無匹配": "目前檢視中沒有符合的項目", "沒有匹配的篩選值": "沒有符合的篩選值", "沒有匹配的篩選項": "沒有符合的篩選項", "已儲存的 SSH 遠端專案或主機當前不可用": "已儲存的 SSH 遠端專案或主機目前不可用", "請先在 Codex 中新增並對映該專案目錄": "請先在 Codex 中新增並對應此專案目錄", "撤回": "復原", "該任務已在其他位置更新，看板已重新同步。": "此任務已在其他位置更新，看板已重新同步。", "該對話繫結的 SSH 遠端專案或主機當前不可用。": "此對話綁定的 SSH 遠端專案或主機目前不可用。", "已儲存的 SSH 遠端專案或主機當前不可用。": "已儲存的 SSH 遠端專案或主機目前不可用。", "目標 SSH worktree 未在儲存的主機中新增或對映。": "目標 SSH worktree 未在儲存的主機中新增或對應。", "SSH 遠端專案缺少精確工作目錄對映。": "SSH 遠端專案缺少精確工作目錄對應。", "沒有匹配專案": "沒有符合的專案", "新建任務 (C)": "新增任務 (C)", "當前專案還沒有任務": "目前專案還沒有任務", "讓 Codex 檢查當前專案目錄對應的對話，並整理任務狀態。": "讓 Codex 檢查目前專案目錄對應的對話，並整理任務狀態。", "只檢查當前專案目錄對應的 Codex 對話。請將其中已完成、處理中和待執行的任務整理並匯入當前專案的 Taskboard。": "只檢查目前專案目錄對應的 Codex 對話。請將其中已完成、處理中和待執行的任務整理並匯入目前專案的 Taskboard。", "匯入當前專案任務狀態": "匯入目前專案任務狀態", "知道了": "我知道了"};
var DY={"${a} ${t.title}，按退格鍵或刪除鍵移除": "${a} ${t.title}，按 Backspace 鍵或刪除鍵移除", "${a}，按退格鍵或刪除鍵移除": "${a}，按 Backspace 鍵或刪除鍵移除", "${i} ${e.label}，按退格鍵或刪除鍵移除": "${i} ${e.label}，按 Backspace 鍵或刪除鍵移除", "在${P}中新建任務": "在${P}中新增任務", "無法撤回這次操作：${Ln(e)}": "無法復原這次操作：${Ln(e)}", "該專案還有 ${Zt} 個任務（包含已封存任務）。請先移動或刪除這些任務。": "此專案還有 ${Zt} 個任務（包含已封存任務）。請先移動或刪除這些任務。"};
var RX=[];
Object.keys(DY).forEach(function(k){
  var re='^'+k.split(/\$\{[^}]*\}/g).map(function(x){return x.replace(/[.*+?^$()|[\]\\{}]/g,'\\$&');}).join('(.+?)')+'$';
  var out=DY[k].split(/\$\{[^}]*\}/g);
  RX.push({re:new RegExp(re),out:out});
});
function fix(s){
  if(!s)return s;
  var t=s.trim(); if(!t)return s;
  if(Object.prototype.hasOwnProperty.call(EX,t))return s.replace(t,EX[t]);
  for(var i=0;i<RX.length;i++){var m=RX[i].re.exec(t);if(m){var o=RX[i].out[0];for(var j=1;j<RX[i].out.length;j++)o+=m[j]+RX[i].out[j];return s.replace(t,o);}}
  return s;
}
var ATTRS=['title','aria-label','placeholder'];
function walk(root){
  if(!root)return;
  if(root.nodeType===3){var n=fix(root.nodeValue);if(n!==root.nodeValue)root.nodeValue=n;return;}
  if(root.nodeType!==1)return;
  var tag=root.tagName;if(tag==='SCRIPT'||tag==='STYLE'||tag==='TEXTAREA')return;
  if(root.isContentEditable||(root.closest&&root.closest('.ProseMirror,[contenteditable=true]')))return;
  ATTRS.forEach(function(a){var v=root.getAttribute&&root.getAttribute(a);if(v){var n=fix(v);if(n!==v)root.setAttribute(a,n);}});
  for(var c=root.firstChild;c;c=c.nextSibling)walk(c);
}
var pending=false,queue=[];
function flush(){pending=false;var q=queue;queue=[];q.forEach(walk);}
function schedule(n){queue.push(n);if(!pending){pending=true;setTimeout(flush,50);}}
function start(){
  walk(document.body);
  new MutationObserver(function(ms){
    ms.forEach(function(m){
      if(m.type==='childList'){m.addedNodes.forEach(schedule);}
      else if(m.type==='characterData'){schedule(m.target);}
      else if(m.type==='attributes'){schedule(m.target);}
    });
  }).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTRS});
}
if(document.body)start();else document.addEventListener('DOMContentLoaded',start);
})();
