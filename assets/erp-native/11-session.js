(function(root){
  'use strict';
  const key = 'zhuge_ai_os_google_auth_session_v1';
  const epochKey = 'trqn_helm_signed_out_v1';
  const lockName = 'trqn-canonical-session-v1';
  function claims(token) {
    try {
      const part = String(token).split('.')[1];
      const c = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
      return typeof c.sub === 'string' && c.sub && typeof c.session_id === 'string' && c.session_id && Number.isFinite(c.exp) ? c : null;
    } catch { return null; }
  }
  function create({storage, locks, renew}) {
    function snapshot() {
      const epoch=storage.getItem(epochKey), raw=storage.getItem(key);
      let sess;
      try { sess=JSON.parse(raw); } catch { return null; }
      const c=claims(sess?.access_token);
      if (!c || (sess._trqn_epoch ?? null)!==epoch || (sess.user?.id && sess.user.id!==c.sub)) return null;
      return { key, raw, sess, token:sess.access_token, epoch, id:c.sub, sessionId:c.session_id, account:String(c.email||c.sub).toLowerCase(), expiresAt:c.exp*1000 };
    }
    function same(a,b) { return !!a && !!b && a.epoch===b.epoch && a.id===b.id && a.sessionId===b.sessionId; }
    async function refresh(before, needed=()=>true) {
      if (!before || !locks?.request) return null;
      return locks.request(lockName,async()=>{
        if (!needed()) return null;
        const active=snapshot();
        if (!same(before,active)) return null;
        if (active.raw!==before.raw && active.expiresAt>Date.now()+120000) return active;
        if (!active.sess.refresh_token) return null;
        const data=await renew(active.sess.refresh_token);
        const current=snapshot(), c=claims(data?.access_token);
        if (!needed() || !same(active,current) || current.raw!==active.raw || !c || c.sub!==active.id || c.session_id!==active.sessionId || c.exp*1000<=Date.now() || typeof data.refresh_token!=='string' || !data.refresh_token || (data.user?.id && data.user.id!==active.id)) return null;
        storage.setItem(key,JSON.stringify({...active.sess,...data,expires_at:c.exp*1000,_trqn_epoch:active.epoch}));
        const after=snapshot(); return same(active,after) ? after : null;
      });
    }
    return Object.freeze({snapshot,same,refresh});
  }
  root.ErpCanonicalSession=Object.freeze({key,epochKey,create});
})(globalThis);
