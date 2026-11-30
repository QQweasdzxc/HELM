# usage: python3 make-cand-html.py <formal index.html> <candidate entry URL path, e.g. /HELM/assets/cand6-entry.js> <formal entry path e.g. /HELM/assets/index-repair-candidate.js> > cand.html
# Builds a same-origin opt-in page: inline import map remaps the formal entry to the candidate (chunks, CSS, icons stay the formal files),
# CSP gets sha256 hashes for exactly the two inline scripts. The formal index.html is not modified.
import sys,hashlib,base64
src,cand,formal=sys.argv[1:4]
h=open(src).read()
im='{"imports":{"%s":"%s"}}'%(formal,cand)
ld='import "%s";'%formal
d=lambda s:base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()
a="script-src 'self';";assert h.count(a)==1
h=h.replace(a,"script-src 'self' 'sha256-%s' 'sha256-%s';"%(d(im),d(ld)))
t='<script type="module" crossorigin src="./assets/index-repair-candidate.js"></script>';assert h.count(t)==1
h=h.replace(t,'<meta name="robots" content="noindex"><script type="importmap">%s</script>\n    <script type="module">%s</script>'%(im,ld))
h=h.replace("<title>TRQN HELM｜舵台</title>","<title>HELM candidate (owner test only)</title>")
sys.stdout.write(h)
