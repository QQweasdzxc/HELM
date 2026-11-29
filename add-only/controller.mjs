export class RunControl {
 constructor({batches,storage,send,verifyCaller,now=Date.now}){Object.assign(this,{batches,storage,send,verifyCaller,now});this.key='trqn.addonly.80.6e46b9f2.remaining5';this.state=JSON.parse(storage.getItem(this.key)||'{"index":0,"phase":"ready","used":[]}');}
 save(){this.storage.setItem(this.key,JSON.stringify(this.state));}
 async execute(runId){
  if(this.state.phase!=='ready'||this.state.index>=this.batches.length)throw Error('LOCKED');
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(runId)||this.state.used.includes(runId))throw Error('RUN_ID');
  const batch=this.batches[this.state.index];this.state.phase='validating';this.save();try{await this.verifyCaller(batch.caller_session);}catch{this.state.phase='stopped';this.save();throw Error('CALLER_CHECK_FAILED');}
  this.state={...this.state,phase:'sending',runId,used:[...this.state.used,runId]};this.save();
  try{const result=await this.send({action:'execute',runId,scope:batch.scope});if(result.status!=='completed'||result.holdRemains!==true)throw Error('STOPPED');this.state.phase='readback';this.save();return result;}
  catch(e){this.state.phase='stopped';this.save();throw Error('STOP_CHECK_REQUIRED');}
 }
 confirmReadback(runId){if(this.state.phase!=='readback'||runId!==this.state.runId)throw Error('READBACK_REQUIRED');this.state.index++;this.state.phase=this.state.index===this.batches.length?'complete':'ready';this.save();}
}
