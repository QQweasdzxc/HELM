(() => {
  'use strict';
  const ROOT = 'helm-related-party-info';
  const QUERY = 'month-close-info';
  const ENTRY = 'helm-related-party-info-entry';
  const ENTRY_LABEL = '司庫總賬';
  const FEATURE = 'month_close';
  // This is a static help document, not a month-close function. It does not read,
  // upload or store financial data or ask anyone for Google Drive access.
  const CONTENT = `<article class="hmci-inner"><header class="hmci-head"><div><p class="hmci-kicker">月結工具</p><h1 id="hmci-title">${ENTRY_LABEL}</h1></div><button type="button" class="hmci-close" aria-label="關閉使用說明">關閉</button></header>
<div class="hmci-body"><section class="hmci-status" aria-labelledby="hmci-status"><h2 id="hmci-status">目前僅開放說明</h2><p>可先閱讀規則與使用說明。上傳、判讀、產出與寫入 Google Drive 尚未開放；完整功能須等 Drive 授權及驗收完成。現在不用在這裡上傳檔案或授權。</p></section>
<section aria-labelledby="hmci-flow"><h2 id="hmci-flow">每月三步</h2><ol><li><strong>整理來源：</strong>上期已核定的 01／02、當期清冊、該報表月的 ECP 簽名利潤試算表。08 由工具計算，不另上傳。</li><li><strong>判讀確認：</strong>依證據核對成交月、案名、分項、期間、席位、清冊與當月扣款；有缺項或對不上，先停下核對。</li><li><strong>產出寫入：</strong>核對兩份試算再一次確認，才可產出 XLSX 並存進當月指定位置。已核定原件不覆蓋。</li></ol></section>
<section aria-labelledby="hmci-rules"><h2 id="hmci-rules">規則與使用說明</h2><ul><li><strong>月份：</strong>依 ECP 確認的成交月認列，月結通常做上一個完整月。早段應攤金額併入成交當期，已結月份不回改。簽名日、填表日及合約起日都不是成交日。</li><li><strong>租金、人力與席位：</strong>上繳租金與另列人力服務分列，按各自核對後的期間攤提。訂單和席位都用同一套月份邏輯，席位按實際核定的席數及使用月份，不套收費期間。</li><li><strong>判讀與查重：</strong>看案名、金額、期間與歸屬，不靠商機代碼。重疊案並排確認，不自動合併。讀不出的欄留白待核，不拿別欄或零代替。</li><li><strong>金額：</strong>核對當月扣款與已核定的未稅檢核條件。數量只提供一組符合條件的建議；沒有符合的解就停下。歷史只補必要的連動公式，不改已核數字。</li></ul></section>
<section aria-labelledby="hmci-files"><h2 id="hmci-files">檔名、開局與列印</h2><ul><li><strong>正式版：</strong>用報表月份和實際產出日命名，只有兩份核定版加 <code>(Final)</code>。過程檔可另命名，未指示不刪除。</li><li><strong>新月開局：</strong>複製上期兩份 Final、清冊及利潤試算表資料夾到新月。只改複本的月份並先拿掉 Final；清冊和簽名來源換成當期，兩份報表驗收後才掛回 Final。</li><li><strong>報價 PDF：</strong>由使用者用 Mac Excel 開啟核定的 XLSX，按「全部重新整理」，確認數字、版面後再列印。本期有製作季報才加 Q 頁。工具不代印、不寄送，也不申請發票。</li></ul></section>
<section aria-labelledby="hmci-modes"><h2 id="hmci-modes">Mac 與手機</h2><p>工具正式開放後，Mac 開著時可從 HELM 進本機工具，核對並授權寫入 Drive；Mac 沒開時，可把三類來源放進 Drive，再用手機從原對話請協助。兩種方式使用同一套核對規則和輸出位置。</p></section></div></article>`;
  const STYLE = `
.helm-topbar #${ENTRY}{display:inline-flex;align-items:center;justify-content:center;min-block-size:44px;border:0;border-radius:8px;padding:0 10px;max-inline-size:min(210px,43vw);flex:0 0 auto;font:inherit;font-size:13px;font-weight:650;color:var(--text-primary,#16263b);background:transparent;text-decoration:none;white-space:nowrap;z-index:2;text-overflow:ellipsis;overflow:hidden;cursor:pointer}
.helm-topbar #${ENTRY}:hover{background:color-mix(in srgb,currentColor 9%,transparent)}
.helm-topbar #${ENTRY}:focus-visible,#${ROOT} button:focus-visible{outline:2px solid #0071dc;outline-offset:2px}
#${ROOT}{--hmci-surface:#fff;--hmci-fg:#1d2939;--hmci-edge:#d6dee9;--hmci-accent:#1e4f85;--hmci-note:#edf5ff;box-sizing:border-box;width:min(740px,calc(100vw - 32px));max-width:none;height:auto;max-height:calc(100dvh - 32px);padding:0;margin:auto;border:1px solid var(--hmci-edge);border-radius:15px;background:var(--hmci-surface);color:var(--hmci-fg);font:15px/1.65 system-ui,sans-serif;overflow:auto;overscroll-behavior:contain}
html[data-helm-theme="hig-dark"] #${ROOT},html[data-theme="dark"] #${ROOT}{--hmci-surface:#202126;--hmci-fg:#f3f4f7;--hmci-edge:#48505f;--hmci-accent:#a6cfff;--hmci-note:#253549}
html[data-helm-theme="hig-dark"] .helm-topbar #${ENTRY},html[data-theme="dark"] .helm-topbar #${ENTRY}{color:#e8edf5}
html[data-helm-theme="christmas"] #${ROOT}{--hmci-surface:#fffaf4;--hmci-fg:#29292a;--hmci-edge:#ead8c4;--hmci-accent:#144a38;--hmci-note:#eaf4ee}
#${ROOT}::backdrop{background:rgba(10,14,22,.55)}#${ROOT} .hmci-head{position:sticky;top:0;z-index:1;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 20px;border-bottom:1px solid var(--hmci-edge);background:var(--hmci-surface)}#${ROOT} .hmci-body{padding:16px 20px 22px}
#${ROOT} .hmci-kicker{font-size:12px;color:var(--hmci-accent);font-weight:650}#${ROOT} h1{font-size:23px;line-height:1.2;letter-spacing:normal;margin:0}#${ROOT} h2{font-size:16px;color:var(--hmci-accent);margin:0 0 5px}#${ROOT} p{margin:0}#${ROOT} ul,#${ROOT} ol{margin:3px 0 0;padding-inline-start:1.4em}#${ROOT} li+li{margin-top:5px}#${ROOT} section + section{margin-top:15px;padding-top:12px;border-top:1px solid var(--hmci-edge)}#${ROOT} .hmci-status{background:var(--hmci-note);border:1px solid var(--hmci-edge);border-radius:10px;padding:11px 12px}#${ROOT} .hmci-close{font:inherit;min-height:44px;min-width:48px;padding:0 10px;color:var(--hmci-accent);background:transparent;border:0;border-radius:8px;cursor:pointer}#${ROOT} code{font:inherit;font-weight:650;overflow-wrap:anywhere}
@media(max-width:520px){#${ROOT} .hmci-head,#${ROOT} .hmci-body{padding-inline:16px}#${ROOT} h1{font-size:20px}.helm-topbar #${ENTRY}{font-size:12px;padding-inline:7px}}
`;
  function allowed(){return typeof window.__helmExplicitFeatureOn==='function' && window.__helmExplicitFeatureOn(FEATURE)===true;}
  function init() {
    if(!allowed()){const e=document.getElementById(ENTRY);if(e)e.remove();const pane=document.getElementById(ROOT);if(pane){if(pane.open)pane.close();pane.remove();}return;}
    const bar=document.querySelector('header.helm-topbar');
    const work=document.querySelector('main.workspace');
    if(!bar || !work || bar.querySelector('#'+ENTRY)) return;
    if(!document.getElementById(ROOT+'-css')) { const css=document.createElement('style');css.id=ROOT+'-css';css.textContent=STYLE;document.head.append(css); }
    let guide=document.getElementById(ROOT);
    if(!guide){guide=document.createElement('dialog');guide.id=ROOT;guide.setAttribute('aria-labelledby','hmci-title');guide.innerHTML=CONTENT;document.body.append(guide);}
    const label = (typeof window.__helmExplicitFeatureLabel==='function' && window.__helmExplicitFeatureLabel(FEATURE)) || ENTRY_LABEL;
    guide.querySelector('#hmci-title').textContent=label;
    const link=document.createElement('a');link.id=ENTRY;link.href='?guide='+QUERY;link.textContent=label;link.setAttribute('aria-haspopup','dialog');
    const show=()=>{if(!allowed())return;if(!guide.open){guide.showModal();guide.scrollTop=0;guide.querySelector('.hmci-close').focus({preventScroll:true});}};
    link.addEventListener('click',ev=>{if(ev.altKey||ev.metaKey||ev.ctrlKey||ev.shiftKey)return;ev.preventDefault();show();});
    guide.querySelector('.hmci-close').onclick=()=>{guide.close();if(new URL(location.href).searchParams.get('guide')===QUERY){const here=new URL(location.href);here.searchParams.delete('guide');history.replaceState(history.state,'',here);}link.focus({preventScroll:true});};
    const theme=bar.querySelector('.helm-theme-fab');bar.insertBefore(link,theme||null);
    if(new URL(location.href).searchParams.get('guide')===QUERY)show();
  }
  const obs=new MutationObserver(init);obs.observe(document.body,{childList:true,subtree:true});window.addEventListener('helm-explicit-feature-gate',init);init();
})();
