#!/usr/bin/env python3
import json,sys,uuid,urllib.request,pathlib
sys.path.insert(0,"/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request, read_json_response
ROOT=pathlib.Path(__file__).resolve().parent
def cf(method,path,body=None,raw=None,ctype="application/json"):
    data=raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    req=urllib.request.Request("https://api.cloudflare.com/client/v4"+path,data=data,method=method,headers={"Content-Type":ctype})
    add_surrogate_to_request(req,"custom.cloudflare",allowed_hosts=["api.cloudflare.com"])
    try:
        with urllib.request.urlopen(req,timeout=120) as r: return read_json_response(r)
    except urllib.error.HTTPError as e:
        return {"success":False,"http_status":e.code,"body":e.read().decode("utf-8","replace")[:2000]}
acct=cf("GET","/accounts?per_page=50")["result"][0]; aid=acct["id"]
meta={"main_module":"index.js","compatibility_date":"2025-01-01","observability":{"enabled":True}}
b="----muse"+uuid.uuid4().hex
def part(name,fn,ct,data):
    return (f"--{b}\r\nContent-Disposition: form-data; name=\"{name}\""+(f"; filename=\"{fn}\"" if fn else "")+f"\r\nContent-Type: {ct}\r\n\r\n").encode()+data+b"\r\n"
body=part("metadata",None,"application/json",json.dumps(meta).encode())
for fn in ["index.js","html.js"]:
    body+=part(fn,fn,"application/javascript+module",(ROOT/"src"/fn).read_bytes())
body+=f"--{b}--\r\n".encode()
res=cf("PUT",f"/accounts/{aid}/workers/scripts/skyeye-nearby",raw=body,ctype=f"multipart/form-data; boundary={b}")
print("upload",res.get("success"),res.get("errors"),res.get("http_status"),res.get("body","")[:500])
if not res.get("success"): sys.exit(1)
print("enable",cf("POST",f"/accounts/{aid}/workers/scripts/skyeye-nearby/subdomain",{"enabled":True}).get("success"))
sub=cf("GET",f"/accounts/{aid}/workers/subdomain")
print("URL https://skyeye-nearby.%s.workers.dev"%sub["result"]["subdomain"])
