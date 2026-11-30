# Opt-in guarded candidate manifest (2026-11-30). NOT deployed, NOT published, nothing opened by a user.
Inputs (pinned): base entry index-repair-candidate.js sha256 1abe8e45868f7723c5493fc5be7d43314e30f55ef5cb0c2a912c001c9f3874e3 (same bytes as the formal root entry); formal index.html used as template = baseroot/index.html (see hash below).
Build: build-candG.sh (apply-delta.mjs + ops-routes.ts + task-ops-gated.ts as task-ops.ts -> deltaG.js 6abdd4c1...b792b36e; flip-norel.mjs -> candG0.js; key rename to cand7.*) -> candG-entry.js; then make-cand-html2.py <formal index.html> /assets/candG-entry.js /assets/index-repair-candidate.js guard.js > cand.html.
New files that would be published (formal files untouched): cand.html, assets/candG-entry.js. The formal entry URL is remapped by an import map inside cand.html and never fetched.
47fb50454f39e7b29716cbed29067ed8b738c427fcdb2173c2e1e89b9c9e341c  cand.html
b83f710e10e6b5f65df65eeacd07335fc35787835e2bd05ba85843afc2afb9cb  guard.js
023cfd9994d5ab8ce24dee0906735b6d2a25e39d9f3b8c8e68bf81dcef2de5bc  candG-entry.js
f2d3d22562ddaa625571ad83b88df117755ba715022f4ac67f4a608942841f7d  make-cand-html2.py
129e4def310556c10986832777ac8779759f1a06c51db40786e949c2d411a8dd  build-candG.sh
7b7460676694a26f58b31c91b17fda078c953cc64b0c9fcc6668fa13cdf4188a  task-ops-gated.ts
77f342864174847a4191917d329278aa8238e51a962f79049ab277a7c18bc7e5  ops-routes.ts
25af113da068f417220a9693f826c43e987522c5584887adfbd86108d3908ab1  flip-norel.mjs
6e961f35bcb271c3ca7d98757b518970c4860fa3852caa6bb5358122a242d807  apply-delta.mjs
3696af998e7c19cc160e58debc9464168024a50fd1fbdbc69d8882ddb3e50dc6  baseroot/index.html
1abe8e45868f7723c5493fc5be7d43314e30f55ef5cb0c2a912c001c9f3874e3  cand/base.js
Note: the earlier candH.js (guard concatenated before the ESM body) is superseded by this page-level guard.
