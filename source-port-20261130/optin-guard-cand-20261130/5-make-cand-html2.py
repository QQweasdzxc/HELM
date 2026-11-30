# usage: python3 make-cand-html2.py <formal index.html> <candidate entry path> <formal entry path> <guard.js> > cand.html
# Same-origin opt-in page. Differences from make-cand-html.py: guard.js is embedded as the FIRST inline CLASSIC script in <head> (right after the CSP meta)
# (runs during parsing, before any module script or statically imported dependency is fetched/evaluated), and its hash is added to the page CSP.
import sys,hashlib,base64
src,cand,formal,guard=sys.argv[1:5]
h=open(src).read();g=open(guard).read()
im='{"imports":{"%s":"%s"}}'%(formal,cand)
ld='import "%s";'%formal
d=lambda s:base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()
a="script-src 'self';";assert h.count(a)==1
h=h.replace(a,"script-src 'self' 'sha256-%s' 'sha256-%s' 'sha256-%s';"%(d(g),d(im),d(ld)))
m='<meta name="referrer" content="no-referrer" />';assert h.count(m)==1
h=h.replace(m,m+'\n    <meta http-equiv="X-HELM-Cand" content="guard-first">\n    <script>%s</script>'%g)
t='<script type="module" crossorigin src="./assets/index-repair-candidate.js"></script>';assert h.count(t)==1
h=h.replace(t,'<meta name="robots" content="noindex"><script type="importmap">%s</script>\n    <script type="module">%s</script>'%(im,ld))
h=h.replace("<title>TRQN HELM｜舵台</title>","<title>HELM candidate (owner test only)</title>")
sys.stdout.write(h)
