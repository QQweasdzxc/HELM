// Read-only signed JWT verifier. Uses only fixed project's public JWKS.
export function createSignatureVerifier({base,fetchImpl=fetch,cryptoImpl=globalThis.crypto,now=Date.now}){
 const origin=new URL(base).origin,issuer=origin+'/auth/v1';let keys,keysAt=0;
 const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 return async token=>{
  if(typeof token!=='string'||token.length>16000)throw Error('JWT_FORMAT');const parts=token.split('.');if(parts.length!==3)throw Error('JWT_FORMAT');
  const h=JSON.parse(new TextDecoder().decode(decode(parts[0]))),c=JSON.parse(new TextDecoder().decode(decode(parts[1])));
  if(!['RS256','ES256'].includes(h.alg)||typeof h.kid!=='string')throw Error('JWT_ALGORITHM');
  if(!keys||now()-keysAt>300000||!keys.some(k=>k.kid===h.kid)){const r=await fetchImpl(issuer+'/.well-known/jwks.json',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('JWT_KEYS');keys=(await r.json()).keys;keysAt=now();}
  const jwk=keys?.find(k=>k.kid===h.kid&&(!k.alg||k.alg===h.alg));if(!jwk)throw Error('JWT_KEY');
  const alg=h.alg==='RS256'?{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'}:{name:'ECDSA',namedCurve:'P-256'};
  const key=await cryptoImpl.subtle.importKey('jwk',jwk,alg,false,['verify']);const valid=await cryptoImpl.subtle.verify(h.alg==='RS256'?{name:alg.name}:{name:'ECDSA',hash:'SHA-256'},key,decode(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1]));
  if(!valid||c.iss!==issuer||!(c.aud==='authenticated'||Array.isArray(c.aud)&&c.aud.includes('authenticated'))||!Number.isFinite(c.exp)||c.exp*1000<=now()||c.nbf&&c.nbf*1000>now()||typeof c.sub!=='string'||typeof c.session_id!=='string')throw Error('JWT_CLAIMS');return c;
 }
}
