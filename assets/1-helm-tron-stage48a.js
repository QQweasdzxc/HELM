/* HELM TRON skin (stage48a = 46d + calm refresh + project file list (no 45s auto-reload) + cyan project-docs box). Visual only: forces the dark TRQN look for everyone. */
(function () {
  window.__helmPoll = 1; /* blocks the built-in 45s auto-reload; cross-tab sync (BroadcastChannel) and manual reload stay */
  if (window.__helmTron) return; window.__helmTron = 1;
  try {
    var mm = window.matchMedia.bind(window);
    window.matchMedia = function (q) {
      var r = mm(q);
      if (typeof q === 'string' && /prefers-color-scheme/.test(q)) {
        var dark = /dark/.test(q);
        return new Proxy(r, { get: function (t, k) { if (k === 'matches') return dark; var v = t[k]; return typeof v === 'function' ? v.bind(t) : v; } });
      }
      return r;
    };
  } catch (e) {}
  var css = `
/* HELM TRON A Legacy (cyan, orange hero) */
html:root,html:root[data-theme],html:root[data-theme=dark],html:root[data-theme=light]{
 color-scheme:dark;
 --bg:#020a10;--header-bg:#020a10;--sidebar-bg:#020a10;
 --surface:#041620;--surface-raised:#06202e;--surface-muted:#06202e;--surface-hover:#0a2c40;--surface-active:#0a2c40;
 --column-header:#020a10;
 --text-primary:#e8fbff;--text-secondary:#a6dbe6;--text-tertiary:#6fa5b3;--text-quaternary:#6fa5b3;
 --border:#19e3ff33;--border-strong:#19e3ff77;
 --accent:#19e3ff;--accent-hover:#ff8a1f;--accent-soft:#19e3ff26;
 --danger:#ff5a5f;--danger-soft:#ff5a5f22;--warning:#ff8a1f;--success:#4dffb0;
 --status-backlog:#6fa5b3;--status-todo:#7ff0ff;--status-progress:#ff8a1f;--status-review:#4dffb0;--status-blocked:#ff5a5f;--status-done:#8f9bff;--status-canceled:#6fa5b3;
 --scrollbar-thumb:#19e3ff44;--scrollbar-thumb-hover:#19e3ffaa;
 --card-shadow:none;--dialog-shadow:0 0 40px #ff8a1f44,0 24px 64px #000000cc;
}
html,body{background:#020a10 !important;}
body::after{content:"";position:fixed;left:-60%;right:-60%;bottom:0;height:42vh;z-index:0;pointer-events:none;
 background:linear-gradient(#19e3ff55 1px,transparent 1px) 0 0/64px 64px,linear-gradient(90deg,#19e3ff55 1px,transparent 1px) 0 0/64px 64px;
 transform:perspective(380px) rotateX(64deg);transform-origin:50% 100%;
 -webkit-mask-image:linear-gradient(to top,#000,transparent 85%);mask-image:linear-gradient(to top,#000,transparent 85%);opacity:.55;}
#root{position:relative;z-index:1;background:
 radial-gradient(ellipse 80% 40% at 50% 108%,#19e3ff66,transparent 70%),
 radial-gradient(ellipse 45% 45% at 100% 105%,#ff8a1f55,transparent 70%),
 radial-gradient(ellipse 35% 55% at 0% 0%,#19e3ff1f,transparent 72%),
 linear-gradient(112deg,transparent 56.6%,#19e3ff2e 56.9%,transparent 57.2%),
 linear-gradient(112deg,transparent 71.7%,#ff8a1f33 72%,transparent 72.3%),
 linear-gradient(112deg,transparent 83.8%,#19e3ff22 84%,transparent 84.2%),
 #020a10 !important;}
.workspace,.tf-sb-root,.app-shell,.issue-board-layout,.board-scroll,.board,.board-column,.column-list{background:transparent !important;}
/* sidebar */
.tf-nav{background:linear-gradient(180deg,#041620f5,#020a10f8) !important;border-right:2px solid transparent !important;border-image:linear-gradient(180deg,#19e3ff,#19e3ff00 38%,#ff8a1f00 62%,#ff8a1f) 1 !important;box-shadow:6px 0 28px #19e3ff22 !important;color:#e8fbff;}
.helm-brand h1{font-size:23px;letter-spacing:.14em;font-weight:800;color:transparent !important;-webkit-text-stroke:1px #19e3ff;text-shadow:0 0 14px #19e3ff99,0 0 2px #19e3ff;}
.helm-brand small{color:#ff8a1f !important;letter-spacing:.2em;}
.helm-eyebrow{color:#ff8a1f !important;letter-spacing:.24em;font-size:11px;}
.tf-nav button:hover,.tf-nav a:hover{background:linear-gradient(90deg,#19e3ff26,transparent) !important;}
.tf-nav [data-helm-invest-current],:where(body:not(:has(#helm-invest-overlay))) .tf-nav :is([aria-current=page],.active){background:linear-gradient(90deg,#ff8a1f55,#ff8a1f00) !important;box-shadow:inset 3px 0 0 #ff8a1f !important;color:#fff !important;clip-path:polygon(0 0,calc(100% - 12px) 0,100% 12px,100% 100%,0 100%);}
.helm-project-link.active,.helm-project-item [aria-current=true]{background:linear-gradient(90deg,#ff8a1f55,transparent) !important;}
.tf-nav input{clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,0 100%);}
/* top bar */
.helm-topbar{background:linear-gradient(90deg,#020a10,#041620 55%,#020a10) !important;border-bottom:2px solid transparent !important;border-image:linear-gradient(90deg,#ff8a1f,#ff8a1f00 28%,#19e3ff00 55%,#19e3ff) 1 !important;box-shadow:0 4px 26px #19e3ff2a !important;color:#e8fbff;letter-spacing:.16em;}
.workspace-header{border-bottom:1px solid #19e3ff33 !important;background:linear-gradient(90deg,#19e3ff12,transparent 60%) !important;}
.header-create-button{background:linear-gradient(135deg,#ff8a1f,#ffc04d) !important;color:#160a00 !important;border:0 !important;clip-path:polygon(0 0,calc(100% - 9px) 0,100% 9px,100% 100%,9px 100%,0 calc(100% - 9px));box-shadow:0 0 20px #ff8a1faa !important;font-weight:800;}
.view-tab{letter-spacing:.08em;}
.view-tab[aria-selected=true],.view-tab.active,.view-tab[aria-current=true]{background:linear-gradient(135deg,#ff8a1f,#ffc04d) !important;color:#160a00 !important;border-color:#ff8a1f !important;font-weight:800;box-shadow:0 0 16px #ff8a1f99 !important;}
/* columns and cards */
.column-header{background:linear-gradient(90deg,#19e3ff30,#19e3ff08 70%,transparent) !important;border:0 !important;border-left:3px solid #19e3ff !important;border-bottom:1px solid #19e3ff55 !important;border-radius:0 !important;clip-path:polygon(0 0,calc(100% - 14px) 0,100% 14px,100% 100%,0 100%);box-shadow:none !important;letter-spacing:.06em;}
.board-column.status-in_progress .column-header{background:linear-gradient(90deg,#ff8a1f55,#ff8a1f10 75%,transparent) !important;border-left-color:#ff8a1f !important;border-bottom-color:#ff8a1f99 !important;}
.task-card{background:linear-gradient(0deg,#ff8a1f22,transparent 28%),linear-gradient(90deg,#ff8a1f,#ff8a1f) 0 0/20px 2px no-repeat,linear-gradient(180deg,#ff8a1f,#ff8a1f) 0 0/2px 20px no-repeat,linear-gradient(145deg,#06202ef2,#041620f6) !important;border:1px solid #19e3ff44 !important;border-radius:0 !important;clip-path:polygon(0 0,calc(100% - 16px) 0,100% 16px,100% 100%,16px 100%,0 calc(100% - 16px));box-shadow:none !important;transition:background .15s,border-color .15s;}
.task-card:hover{border-color:#ff8a1f !important;background:linear-gradient(0deg,#ff8a1f44,transparent 40%),linear-gradient(90deg,#ff8a1f,#ff8a1f) 0 0/28px 3px no-repeat,linear-gradient(180deg,#ff8a1f,#ff8a1f) 0 0/3px 28px no-repeat,linear-gradient(145deg,#0a2c40,#06202e) !important;}
.board-column.status-in_progress .task-card{border-color:#ff8a1f77 !important;background:linear-gradient(0deg,#ff8a1f30,transparent 34%),linear-gradient(90deg,#ff8a1f,#ff8a1f) 0 0/20px 2px no-repeat,linear-gradient(180deg,#ff8a1f,#ff8a1f) 0 0/2px 20px no-repeat,linear-gradient(145deg,#06202ef2,#041620f6) !important;}
.task-card.is-unread{border-color:#ff8a1f99 !important;}
.task-unread-dot{background:#ff8a1f !important;box-shadow:0 0 10px #ff8a1f !important;}
.card-reference,.card-topline{font-family:ui-monospace,Menlo,monospace;letter-spacing:.1em;color:#ffb15c !important;}
/* forms and dialogs */
button,input,textarea,select{border-color:#19e3ff55;}
input,textarea,select{background:#020a10 !important;color:#e8fbff;}
input:focus,textarea:focus,select:focus,button:focus-visible{outline:none;border-color:#ff8a1f !important;box-shadow:0 0 12px #ff8a1faa;}
dialog,[role=dialog]{background:linear-gradient(160deg,#06202e,#041620) !important;border:1px solid #ff8a1f88 !important;box-shadow:0 0 40px #ff8a1f44,0 0 26px #19e3ff30,0 24px 64px #000c !important;}
*{scrollbar-color:#19e3ff66 transparent;}
::selection{background:#ff8a1f99;color:#fff;}
/* captain page */
#helm-captain-page .hc-top{background:linear-gradient(90deg,#ff8a1f22,transparent 60%) !important;border-bottom:2px solid #ff8a1f !important;}
#helm-captain-page .hc-title{font-size:26px !important;letter-spacing:.14em;color:transparent !important;-webkit-text-stroke:1px #19e3ff;text-shadow:0 0 14px #19e3ff99;}
#helm-captain-page .hc-brand{color:#ff8a1f !important;letter-spacing:.24em;}
#helm-captain-page .hc-tab{background:linear-gradient(90deg,#19e3ff22,transparent) !important;border:0 !important;border-left:3px solid #19e3ff !important;border-radius:0 !important;clip-path:polygon(0 0,calc(100% - 12px) 0,100% 12px,100% 100%,0 100%);color:#e8fbff !important;text-align:left;}
#helm-captain-page .hc-tab[aria-current=true]{background:linear-gradient(90deg,#ff8a1f,#ffc04d) !important;border-left-color:#fff !important;color:#160a00 !important;font-weight:800;box-shadow:0 0 18px #ff8a1f88;}
#helm-captain-page .hc-btn{background:linear-gradient(135deg,#ff8a1f,#ffc04d) !important;color:#160a00 !important;border-radius:0 !important;clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,10px 100%,0 calc(100% - 10px));box-shadow:none !important;}
#helm-captain-page .hc-btn2{background:transparent !important;border:1px solid #19e3ff !important;border-radius:0 !important;color:#19e3ff !important;clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,0 100%);}
#helm-captain-page .hc-h{color:#e8fbff !important;border-left:4px solid #ff8a1f;padding-left:10px;letter-spacing:.08em;}

/* stage45 nav: single-line rows, width follows the longest name; AI group hidden (nav only) */
details.helm-projects[data-project-group=ai]{display:none !important;}
.tf-nav{width:max-content !important;min-width:228px;max-width:min(360px,82vw);}
.tf-nav .helm-project-link span,.tf-nav .helm-project-link{white-space:nowrap;}
.tf-nav .helm-project-link span{overflow:hidden;text-overflow:ellipsis;min-width:0;}
/* 46c contrast patch: readable text on bright buttons, chips, placeholders */
.button.primary{background:linear-gradient(135deg,#7ff0ff,#19e3ff) !important;color:#02222e !important;font-weight:800 !important;text-shadow:none !important;box-shadow:0 0 14px #19e3ff66,inset 0 0 0 .5px #ffffff2e !important;}
.button.primary:hover:not(:disabled){background:linear-gradient(135deg,#a5f4ff,#4ceaff) !important;color:#02222e !important;}
.button.primary:disabled{color:#04303f !important;opacity:.75;}
.button.secondary{color:#e8fbff !important;border-color:#19e3ff88 !important;background:#06202e !important;}
.button.secondary:hover:not(:disabled){color:#ffffff !important;background:#0a2c40 !important;}
.property-control{color:#e8fbff !important;border-color:#19e3ff99 !important;background:#06202ecc !important;}
.property-control:hover{color:#ffffff !important;background:#0a2c40 !important;}
.property-control input{color:#e8fbff !important;}
.create-more-control,.dialog-updated{color:#a6dbe6 !important;}
.comment-attach-button,.issue-description-attach-button{color:#a6dbe6 !important;}
.comment-attach-button:hover,.issue-description-attach-button:hover{color:#ffffff !important;}
.icon-button{color:#a6dbe6 !important;}
.icon-button:hover:not(:disabled){color:#ffffff !important;}
.property-control:disabled,.property-control[disabled],.property-control[aria-disabled=true],button.property-control:disabled{opacity:.88 !important;color:#c9eef6 !important;border-color:#19e3ff77 !important;}
.button:disabled,.icon-button:disabled{opacity:.8;}
::placeholder{color:#a6dbe6 !important;opacity:1 !important;}
.header-create-button{color:#160a00 !important;}
.project-readme-content :is(.inline-media-composer,.ProseMirror,[contenteditable],textarea,input,[class*=composer]){border-color:#19e3ff77 !important;outline-color:#19e3ff !important;box-shadow:none !important;}
.project-readme-content :is(.inline-media-composer,.ProseMirror,[contenteditable]):focus{box-shadow:0 0 0 1px #19e3ff88 !important;}
.hpf-wrap{width:min(900px,100%);margin:0 auto;padding:0 14px 34px;box-sizing:border-box;}
.hpf-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:14px;}
.hpf-search{flex:1 1 220px;min-width:0;background:#06202e;color:#e8fbff;border:1px solid #19e3ff55;border-radius:4px;padding:8px 10px;font-size:14px;}
.hpf-search::placeholder{color:#8fc3d0;}
.hpf-chips{display:flex;gap:6px;flex-wrap:wrap;}
.hpf-chip{background:#06202e;color:#cfeff7;border:1px solid #19e3ff44;border-radius:4px;padding:6px 12px;font-size:13px;cursor:pointer;}
.hpf-chip.on{background:#19e3ff;color:#031016;border-color:#19e3ff;font-weight:600;}
.hpf-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;}
.hpf-row{display:grid;grid-template-columns:28px minmax(0,1.4fr) minmax(0,1.6fr) minmax(0,90px) auto auto;gap:10px;align-items:center;background:#041620;border:1px solid #19e3ff26;border-radius:4px;padding:8px 10px;}
.hpf-file,.hpf-task{background:none;border:0;text-align:left;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;padding:2px 0;}
.hpf-file{color:#19e3ff;text-decoration:underline;}
.hpf-task{color:#cfeff7;}.hpf-task b{color:#ff8a1f;}
.hpf-up{overflow:hidden;text-overflow:ellipsis;}.hpf-meta{color:#a6dbe6;font-size:12px;white-space:nowrap;}
.hpf-empty{color:#a6dbe6;text-align:center;padding:48px 0;font-size:14px;}
@media (max-width:700px){.hpf-row{grid-template-columns:24px minmax(0,1fr);}.hpf-row .hpf-task{grid-column:2;}.hpf-row .hpf-meta{grid-column:2;}}
.project-readme-content .issue-description-read{border-color:#19e3ff55 !important;}
.project-readme-content .issue-description-read:focus,.project-readme-content .issue-description-read:focus-visible{outline:1px solid #19e3ff !important;outline-offset:2px;border-color:#19e3ff !important;box-shadow:none !important;}
.project-readme-content .issue-description-read.empty{color:#a6dbe6 !important;}
@media (pointer:coarse),(max-width:768px){
 .header-project-menu{max-height:calc(100dvh - 120px) !important;display:flex;flex-direction:column;}
 .header-project-menu .project-menu-list{overflow-y:auto !important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;min-height:0;flex:1 1 auto;}
 .header-project-menu .project-menu-search input{font-size:16px !important;}
}

`;
  var s = document.createElement('style'); s.id = 'helm-tron-css'; s.textContent = css;
  (document.head || document.documentElement).appendChild(s);
  function force() { var h = document.documentElement; if (h.getAttribute('data-theme') !== 'dark') h.setAttribute('data-theme', 'dark'); if (h.style.colorScheme !== 'dark') h.style.colorScheme = 'dark'; }
  force();
  new MutationObserver(force).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style'] });
})();
