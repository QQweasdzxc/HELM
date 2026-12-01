/* HELM TRON skin (stage44). Visual only: forces the dark TRQN look for everyone. */
(function () {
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
/* HELM TRON B Flynn (orange gold, cyan secondary) */
html:root,html:root[data-theme],html:root[data-theme=dark],html:root[data-theme=light]{
 color-scheme:dark;
 --bg:#0a0502;--header-bg:#0a0502;--sidebar-bg:#0a0502;
 --surface:#150b04;--surface-raised:#1e1006;--surface-muted:#1e1006;--surface-hover:#2c1808;--surface-active:#2c1808;
 --column-header:#0a0502;
 --text-primary:#fff3e2;--text-secondary:#e9c9a0;--text-tertiary:#b08a60;--text-quaternary:#b08a60;
 --border:#ff9a1f33;--border-strong:#ff9a1f77;
 --accent:#ff9a1f;--accent-hover:#ffb21a;--accent-soft:#ff9a1f26;
 --danger:#ff5a5f;--danger-soft:#ff5a5f22;--warning:#ffb21a;--success:#4dffb0;
 --status-backlog:#b08a60;--status-todo:#19e3ff;--status-progress:#ffb21a;--status-review:#4dffb0;--status-blocked:#ff5a5f;--status-done:#8f9bff;--status-canceled:#b08a60;
 --scrollbar-thumb:#ff9a1f44;--scrollbar-thumb-hover:#ff9a1faa;
 --card-shadow:none;--dialog-shadow:0 0 40px #ffb21a44,0 24px 64px #000000cc;
}
html,body{background:#0a0502 !important;}
body::after{content:"";position:fixed;left:-60%;right:-60%;bottom:0;height:42vh;z-index:0;pointer-events:none;
 background:linear-gradient(#ff9a1f55 1px,transparent 1px) 0 0/64px 64px,linear-gradient(90deg,#ff9a1f55 1px,transparent 1px) 0 0/64px 64px;
 transform:perspective(380px) rotateX(64deg);transform-origin:50% 100%;
 -webkit-mask-image:linear-gradient(to top,#000,transparent 85%);mask-image:linear-gradient(to top,#000,transparent 85%);opacity:.55;}
#root{position:relative;z-index:1;background:
 radial-gradient(ellipse 80% 40% at 50% 108%,#ff8a1f66,transparent 70%),
 radial-gradient(ellipse 45% 45% at 100% 105%,#19e3ff55,transparent 70%),
 radial-gradient(ellipse 35% 55% at 0% 0%,#ff9a1f1f,transparent 72%),
 linear-gradient(112deg,transparent 56.6%,#ff9a1f2e 56.9%,transparent 57.2%),
 linear-gradient(112deg,transparent 71.7%,#ffb21a33 72%,transparent 72.3%),
 linear-gradient(112deg,transparent 83.8%,#ff9a1f22 84%,transparent 84.2%),
 #0a0502 !important;}
.workspace,.tf-sb-root,.app-shell,.issue-board-layout,.board-scroll,.board,.board-column,.column-list{background:transparent !important;}
/* sidebar */
.tf-nav{background:linear-gradient(180deg,#150b04f5,#0a0502f8) !important;border-right:2px solid transparent !important;border-image:linear-gradient(180deg,#ff9a1f,#ff9a1f00 38%,#ffb21a00 62%,#ffb21a) 1 !important;box-shadow:6px 0 28px #ff9a1f22 !important;color:#fff3e2;}
.helm-brand h1{font-size:23px;letter-spacing:.14em;font-weight:800;color:transparent !important;-webkit-text-stroke:1px #ff9a1f;text-shadow:0 0 14px #ff9a1f99,0 0 2px #ff9a1f;}
.helm-brand small{color:#ffb21a !important;letter-spacing:.2em;}
.helm-eyebrow{color:#ffb21a !important;letter-spacing:.24em;font-size:11px;}
.tf-nav button:hover,.tf-nav a:hover{background:linear-gradient(90deg,#ff9a1f26,transparent) !important;}
.tf-nav [aria-current=page],.tf-nav .active{background:linear-gradient(90deg,#ffb21a55,#ffb21a00) !important;box-shadow:inset 3px 0 0 #ffb21a !important;color:#fff !important;clip-path:polygon(0 0,calc(100% - 12px) 0,100% 12px,100% 100%,0 100%);}
.helm-project-link.active,.helm-project-item [aria-current=true]{background:linear-gradient(90deg,#ffb21a55,transparent) !important;}
.tf-nav input{clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,0 100%);}
/* top bar */
.helm-topbar{background:linear-gradient(90deg,#0a0502,#150b04 55%,#0a0502) !important;border-bottom:2px solid transparent !important;border-image:linear-gradient(90deg,#ffb21a,#ffb21a00 28%,#ff9a1f00 55%,#ff9a1f) 1 !important;box-shadow:0 4px 26px #ff9a1f2a !important;color:#fff3e2;letter-spacing:.16em;}
.workspace-header{border-bottom:1px solid #ff9a1f33 !important;background:linear-gradient(90deg,#ff9a1f12,transparent 60%) !important;}
.header-create-button{background:linear-gradient(135deg,#ffb21a,#ffd86b) !important;color:#160a00 !important;border:0 !important;clip-path:polygon(0 0,calc(100% - 9px) 0,100% 9px,100% 100%,9px 100%,0 calc(100% - 9px));box-shadow:0 0 20px #ffb21aaa !important;font-weight:800;}
.view-tab{letter-spacing:.08em;}
.view-tab[aria-selected=true],.view-tab.active,.view-tab[aria-current=true]{background:linear-gradient(135deg,#ffb21a,#ffd86b) !important;color:#160a00 !important;border-color:#ffb21a !important;font-weight:800;box-shadow:0 0 16px #ffb21a99 !important;}
/* columns and cards */
.column-header{background:linear-gradient(90deg,#ff9a1f30,#ff9a1f08 70%,transparent) !important;border:0 !important;border-left:3px solid #ff9a1f !important;border-bottom:1px solid #ff9a1f55 !important;border-radius:0 !important;clip-path:polygon(0 0,calc(100% - 14px) 0,100% 14px,100% 100%,0 100%);box-shadow:none !important;letter-spacing:.06em;}
.board-column.status-in_progress .column-header{background:linear-gradient(90deg,#ffb21a55,#ffb21a10 75%,transparent) !important;border-left-color:#ffb21a !important;border-bottom-color:#ffb21a99 !important;}
.task-card{background:linear-gradient(0deg,#ffb21a22,transparent 28%),linear-gradient(90deg,#ffb21a,#ffb21a) 0 0/20px 2px no-repeat,linear-gradient(180deg,#ffb21a,#ffb21a) 0 0/2px 20px no-repeat,linear-gradient(145deg,#1e1006f2,#150b04f6) !important;border:1px solid #ff9a1f44 !important;border-radius:0 !important;clip-path:polygon(0 0,calc(100% - 16px) 0,100% 16px,100% 100%,16px 100%,0 calc(100% - 16px));box-shadow:none !important;transition:background .15s,border-color .15s;}
.task-card:hover{border-color:#ffb21a !important;background:linear-gradient(0deg,#ffb21a44,transparent 40%),linear-gradient(90deg,#ffb21a,#ffb21a) 0 0/28px 3px no-repeat,linear-gradient(180deg,#ffb21a,#ffb21a) 0 0/3px 28px no-repeat,linear-gradient(145deg,#2c1808,#1e1006) !important;}
.board-column.status-in_progress .task-card{border-color:#ffb21a77 !important;background:linear-gradient(0deg,#ffb21a30,transparent 34%),linear-gradient(90deg,#ffb21a,#ffb21a) 0 0/20px 2px no-repeat,linear-gradient(180deg,#ffb21a,#ffb21a) 0 0/2px 20px no-repeat,linear-gradient(145deg,#1e1006f2,#150b04f6) !important;}
.task-card.is-unread{border-color:#ffb21a99 !important;}
.task-unread-dot{background:#ffb21a !important;box-shadow:0 0 10px #ffb21a !important;}
.card-reference,.card-topline{font-family:ui-monospace,Menlo,monospace;letter-spacing:.1em;color:#19e3ff !important;}
/* forms and dialogs */
button,input,textarea,select{border-color:#ff9a1f55;}
input,textarea,select{background:#0a0502 !important;color:#fff3e2;}
input:focus,textarea:focus,select:focus,button:focus-visible{outline:none;border-color:#ffb21a !important;box-shadow:0 0 12px #ffb21aaa;}
dialog,[role=dialog]{background:linear-gradient(160deg,#1e1006,#150b04) !important;border:1px solid #ffb21a88 !important;box-shadow:0 0 40px #ffb21a44,0 0 26px #ff9a1f30,0 24px 64px #000c !important;}
*{scrollbar-color:#ff9a1f66 transparent;}
::selection{background:#ffb21a99;color:#fff;}
/* captain page */
#helm-captain-page .hc-top{background:linear-gradient(90deg,#ffb21a22,transparent 60%) !important;border-bottom:2px solid #ffb21a !important;}
#helm-captain-page .hc-title{font-size:26px !important;letter-spacing:.14em;color:transparent !important;-webkit-text-stroke:1px #ff9a1f;text-shadow:0 0 14px #ff9a1f99;}
#helm-captain-page .hc-brand{color:#ffb21a !important;letter-spacing:.24em;}
#helm-captain-page .hc-tab{background:linear-gradient(90deg,#ff9a1f22,transparent) !important;border:0 !important;border-left:3px solid #ff9a1f !important;border-radius:0 !important;clip-path:polygon(0 0,calc(100% - 12px) 0,100% 12px,100% 100%,0 100%);color:#fff3e2 !important;text-align:left;}
#helm-captain-page .hc-tab[aria-current=true]{background:linear-gradient(90deg,#ffb21a,#ffd86b) !important;border-left-color:#fff !important;color:#160a00 !important;font-weight:800;box-shadow:0 0 18px #ffb21a88;}
#helm-captain-page .hc-btn{background:linear-gradient(135deg,#ffb21a,#ffd86b) !important;color:#160a00 !important;border-radius:0 !important;clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,10px 100%,0 calc(100% - 10px));box-shadow:none !important;}
#helm-captain-page .hc-btn2{background:transparent !important;border:1px solid #ff9a1f !important;border-radius:0 !important;color:#ff9a1f !important;clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,0 100%);}
#helm-captain-page .hc-h{color:#fff3e2 !important;border-left:4px solid #ffb21a;padding-left:10px;letter-spacing:.08em;}

/* stage45 nav: single-line rows, width follows the longest name; AI group hidden (nav only) */
details.helm-projects[data-project-group=ai]{display:none !important;}
.tf-nav{width:max-content !important;min-width:228px;max-width:min(360px,82vw);}
.tf-nav .helm-project-link span,.tf-nav .helm-project-link{white-space:nowrap;}
.tf-nav .helm-project-link span{overflow:hidden;text-overflow:ellipsis;min-width:0;}
`;
  var s = document.createElement('style'); s.id = 'helm-tron-css'; s.textContent = css;
  (document.head || document.documentElement).appendChild(s);
  function force() { var h = document.documentElement; if (h.getAttribute('data-theme') !== 'dark') h.setAttribute('data-theme', 'dark'); if (h.style.colorScheme !== 'dark') h.style.colorScheme = 'dark'; }
  force();
  new MutationObserver(force).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style'] });
})();
