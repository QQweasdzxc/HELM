/* PREVIEW-ONLY test harness for the preview pages (v2: also mocks work-entry save). Not loaded by index.html.
   Adds 3 synthetic candidate rows to the in-page response (DB untouched) and mocks
   PATCH of knowledge candidates and the create-model RPC (nothing is written). */
(function(){
  var of=window.fetch; window.__calls=[];
  var uid='ac5afcc7-f045-41a9-8827-eaf085a04c0d';
  function mk(n,title,src,dur){return {id:'00000000-0000-4000-8000-00000000000'+n,user_uuid:uid,knowledge_source_id:null,knowledge_unit_id:null,type:'work_model',title:title,content:'（測試用合成資料）'+title,source_knowledge_id:src,source_unit_id:null,default_duration:dur,applicable_role:null,triggers:[],related_work_models:[],status:'candidate',priority:'medium',confidence:0.7,version:1,created_at:'2026-12-05T00:00:00Z',updated_at:'2026-12-05T00:00:00Z'};}
  var SYN=[mk(1,'詢比議價並下單作業','KB-TEST-A',2),mk(2,'應付款發票處理','KB-TEST-B',1),mk(3,'專案進度管理作業','KB-TEST-C',1)];
  window.__saved=[];
  window.fetch=function(u,o){
    var url=String(u&&u.url||u),m=((o&&o.method)||'GET').toUpperCase();
    if(m==='GET'&&url.indexOf('/rest/v1/work_entries?')>=0&&url.indexOf('user_uuid=eq.')>=0&&!/(\?|&)id=eq\./.test(url)&&url.indexOf('offset=0')>=0&&window.__saved.length){
      return of.apply(this,arguments).then(function(r){return r.clone().json().then(function(j){
        if(!Array.isArray(j))return r;return new Response(JSON.stringify(j.concat(window.__saved)),{status:200,headers:{'content-type':'application/json'}});});});
    }
    if(url.indexOf('/rpc/helm_worklog_operation_v1')>=0){var q=JSON.parse(o.body);window.__calls.push({m:m,url:'rpc/operation',body:o.body});
      var row=Object.assign({id:q.p_entity,user_uuid:uid,status:'completed',source:'ai-card',updated_at:new Date().toISOString(),deleted_at:null,date_only:false},q.p_values||{});
      if(q.p_kind==='entry_create')window.__saved.push(row);
      return Promise.resolve(new Response(JSON.stringify({operation:q.p_operation,state:'committed',row:row}),{status:200,headers:{'content-type':'application/json'}}));}
    if(url.indexOf('/rest/v1/knowledge_recommendation_candidates')>=0){
      if(m==='GET'&&url.indexOf('user_uuid=eq.')>=0&&url.indexOf('offset=0')>=0){
        return of.apply(this,arguments).then(function(r){return r.clone().json().then(function(j){
          return new Response(JSON.stringify(j.concat(SYN)),{status:200,headers:{'content-type':'application/json'}});});});
      }
      if(m==='GET'&&url.indexOf('offset=0')<0){return of.apply(this,arguments);}
      if(m==='PATCH'){window.__calls.push({m:m,url:url.split('?')[1],body:o.body});
        var b=JSON.parse(o.body),id=(url.match(/[?&]id=eq\.([0-9a-f-]+)/)||[])[1];
        return Promise.resolve(new Response(JSON.stringify([{id:id,title:b.title,default_duration:b.default_duration}]),{status:200,headers:{'content-type':'application/json'}}));}
    }
    if(url.indexOf('/rpc/helm_worklog_create_model_v1')>=0){window.__calls.push({m:m,url:'rpc/create_model',body:o.body});
      var p=JSON.parse(o.body);
      return Promise.resolve(new Response(JSON.stringify({id:p.p_id,user_uuid:uid,name:p.p_name,description:p.p_description,category:p.p_category,default_duration_minutes:p.p_minutes,is_active:true}),{status:200,headers:{'content-type':'application/json'}}));}
    return of.apply(this,arguments);
  };
})();
