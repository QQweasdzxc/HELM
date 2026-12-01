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
  var css = `/* HELM TRON skin (stage45). Colors/visuals only. Forced dark. */
html:root,html:root[data-theme],html:root[data-theme=dark],html:root[data-theme=light]{
 color-scheme:dark;
 --bg:#03070d;--header-bg:#040a12;--sidebar-bg:#03080f;
 --surface:#050d17;--surface-raised:#07111d;--surface-muted:#0a1624;--surface-hover:#0d1d30;--surface-active:#102640;
 --column-header:#040b14;
 --text-primary:#e6fbff;--text-secondary:#9fd6e2;--text-tertiary:#6fa5b3;--text-quaternary:#4b7a88;
 --border:#19e3ff33;--border-strong:#19e3ff66;
 --accent:#19e3ff;--accent-hover:#6ff0ff;--accent-soft:#19e3ff26;
 --danger:#ff5a5f;--danger-soft:#ff5a5f22;--warning:#ff8a1f;--success:#4dffb0;
 --status-backlog:#6fa5b3;--status-todo:#9fd6e2;--status-progress:#ff8a1f;--status-review:#4dffb0;--status-blocked:#ff5a5f;--status-done:#8f9bff;--status-canceled:#4b7a88;
 --scrollbar-thumb:#19e3ff44;--scrollbar-thumb-hover:#19e3ffaa;
 --card-shadow:0 0 10px #19e3ff1f,inset 0 0 14px #19e3ff0d;--dialog-shadow:0 0 36px #19e3ff40,0 24px 64px #000000cc;
}
html,body{background:#03070d !important;}
#root{background:
 radial-gradient(ellipse 120% 40% at 50% 104%,#19e3ff2e,transparent 70%),
 radial-gradient(ellipse 50% 30% at 100% 100%,#ff8a1f1f,transparent 70%),
 linear-gradient(rgba(25,227,255,.055) 1px,transparent 1px) 0 0/30px 30px,
 linear-gradient(90deg,rgba(25,227,255,.055) 1px,transparent 1px) 0 0/30px 30px,#03070d;}
.workspace,.tf-sb-root,.app-shell,.issue-board-layout,.board-scroll,.board{background:transparent !important;}
.tf-nav{background:linear-gradient(180deg,#041019f2,#03080ff2) !important;border-right:1px solid #19e3ff88 !important;box-shadow:2px 0 18px #19e3ff2a;color:var(--text-primary);}
.helm-topbar{background:linear-gradient(90deg,#03101a,#051a28 60%,#0a1a22) !important;border-bottom:1px solid #19e3ff88 !important;box-shadow:0 0 16px #19e3ff33;color:#e6fbff;}
.workspace-header,.header-project-menu{border-color:#19e3ff44 !important;}
.board-column,.column-list{background:transparent !important;}
.column-header{background:#04101ccc !important;border:1px solid #19e3ff55 !important;border-radius:10px;box-shadow:0 0 12px #19e3ff22,inset 0 0 12px #19e3ff0f;}
.task-card{background:#050d17ee !important;border:1px solid #19e3ff40 !important;box-shadow:0 0 10px #19e3ff1f,inset 0 0 14px #19e3ff0d !important;transition:box-shadow .15s,border-color .15s;}
.task-card:hover{border-color:#19e3ffcc !important;box-shadow:0 0 18px #19e3ff66,inset 0 0 16px #19e3ff1a !important;}
.card-reference,.card-topline{font-family:ui-monospace,Menlo,monospace;letter-spacing:.06em;color:#19e3ff !important;}
button,input,textarea,select{border-color:#19e3ff44;}
input,textarea,select{background:#02060b !important;color:#e6fbff;}
input:focus,textarea:focus,select:focus,button:focus-visible{outline:none;border-color:#19e3ff !important;box-shadow:0 0 10px #19e3ff88;}
.tf-nav button:hover,.tf-nav a:hover{background:#19e3ff1a !important;}
.tf-nav [aria-current=page],.tf-nav .active,.tf-nav [aria-pressed=true]{background:#19e3ff26 !important;box-shadow:inset 2px 0 0 #ff8a1f,0 0 10px #19e3ff33;color:#fff;}
dialog,[role=dialog]{border:1px solid #19e3ff88;box-shadow:0 0 36px #19e3ff40,0 24px 64px #000c;}
*{scrollbar-color:#19e3ff55 transparent;}
::selection{background:#ff8a1f88;color:#fff;}

/* stage45 orange accents */
#root{background:
 radial-gradient(ellipse 70% 38% at 88% 108%,#ff8a1f66,transparent 72%),
 radial-gradient(ellipse 60% 30% at 10% 104%,#19e3ff2e,transparent 70%),
 radial-gradient(ellipse 120% 12% at 50% 101%,#ffb15c33,transparent 70%),
 linear-gradient(rgba(25,227,255,.05) 1px,transparent 1px) 0 0/30px 30px,
 linear-gradient(90deg,rgba(25,227,255,.05) 1px,transparent 1px) 0 0/30px 30px,#03070d !important;}
.helm-topbar{border-image:linear-gradient(90deg,#ff8a1f,#ffb15c 35%,#19e3ff 70%,#19e3ff88) 1 !important;box-shadow:0 2px 18px #ff8a1f44 !important;}
.tf-nav{border-right:1px solid #ff8a1f99 !important;box-shadow:2px 0 18px #ff8a1f33 !important;}
.tf-nav [aria-current=page],.tf-nav .active{background:#ff8a1f26 !important;box-shadow:inset 3px 0 0 #ff8a1f,0 0 14px #ff8a1f66 !important;color:#ffe9cf !important;}
.column-header{box-shadow:inset 0 2px 0 #ff8a1f,0 0 12px #19e3ff22,inset 0 0 12px #19e3ff0f !important;}
.board-column.status-in_progress .column-header{border-color:#ff8a1faa !important;box-shadow:inset 0 2px 0 #ffb15c,0 0 18px #ff8a1f66 !important;}
.board-column.status-in_progress .task-card{border-color:#ff8a1f88 !important;box-shadow:0 0 14px #ff8a1f44,inset 0 0 14px #ff8a1f14 !important;}
.task-card:hover{border-color:#ff8a1fdd !important;box-shadow:0 0 22px #ff8a1f77,inset 0 0 16px #ff8a1f1f !important;}
.task-card.is-unread{border-color:#ffb15c88 !important;}
.task-unread-dot{background:#ff8a1f !important;box-shadow:0 0 8px #ff8a1f !important;}
.card-reference,.card-topline{color:#ffb15c !important;}
.header-create-button{background:linear-gradient(135deg,#ff8a1f,#ffb15c) !important;color:#1a0d00 !important;border-color:#ffb15c !important;box-shadow:0 0 16px #ff8a1f99 !important;}
button[aria-selected=true],[role=tab][aria-selected=true]{border-color:#ff8a1f !important;box-shadow:0 0 12px #ff8a1f77 !important;}
dialog,[role=dialog]{border:1px solid #ff8a1f99 !important;box-shadow:0 0 36px #ff8a1f40,0 0 24px #19e3ff30,0 24px 64px #000c !important;}
input:focus,textarea:focus,select:focus,button:focus-visible{border-color:#ff8a1f !important;box-shadow:0 0 10px #ff8a1faa !important;}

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
