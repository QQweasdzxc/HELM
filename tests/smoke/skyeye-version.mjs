import assert from 'node:assert/strict';
import '../../assets/erp-native/14-skyeye-version.js';
const {load, format} = globalThis.HelmSkyeyeVersion;
const sha='a'.repeat(40), newer='b'.repeat(40);
const site='https://qqweasdzxc.github.io/HELM/';
const dep=(id,commit)=>({id,sha:commit,environment:'github-pages',ref:'main',created_at:'2026-12-14T04:00:00Z'});
const status=(id,state,created_at,environment_url=site)=>({id,state,created_at,environment_url,environment:'github-pages'});
const memory=new Map();const storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
let stage=0, reads=[];
const fetcher=async (url,options)=>{
  assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-store');assert.equal(options.method,'GET');
  reads.push(url);const u=new URL(url);
  if (u.pathname.endsWith('/deployments')) {
    assert.equal(u.searchParams.get('sha'),sha);
    return {ok:true,json:async()=>stage===0?[dep(11,newer)]:[dep(11,newer),dep(12,sha)]};
  }
  assert(u.pathname.endsWith('/deployments/12/statuses'));
  return {ok:true,json:async()=>stage===1?[status(19,'in_progress','2026-12-14T04:02:00Z')]:[
    status(25,'success','2026-12-14T07:00:00Z'),status(24,'success','2026-12-14T04:50:00Z','https://wrong.example/'),
    status(23,'success','2026-12-14T04:51:15Z'),status(19,'in_progress','2026-12-14T04:02:00Z'),
  ]};
};
const options={fetcher,storage,commit:sha};
assert.equal(await load({...options,commit:'{{ not built }}'}),null);assert.deepEqual(reads,[]);
assert.equal(await load(options),null,'a newer/stale deployment in the response must not label this release');
stage=1;assert.equal(await load(options),null,'queued/in-progress release has no timestamp');
stage=2;const result=await load(options);
assert.deepEqual(result,{commit:sha,stamp:'2026-12-14T04:51:15Z',deployment:12,status:23});
assert.equal(format(result.stamp),'20261214-1251');
assert.equal(format('2026-12-14T16:00:00Z'),'20261215-0000');
const readCount=reads.length;
assert.deepEqual(await load(options),result);assert.equal(reads.length,readCount,'same build retains successful timestamp without querying at each open');
const unrelated=await load({...options,commit:newer,fetcher:async()=>({ok:true,json:async()=>[dep(12,sha)]})});
assert.equal(unrelated,null,'different build cannot use cached prior release time');
console.log('PASS Skyeye version: delayed publish, exact SHA, stale and foreign status rejected, stable Taipei footer');
