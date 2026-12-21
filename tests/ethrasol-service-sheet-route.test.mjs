import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServiceSheetPost} from '../app/lib/ethrasol-service-sheet-handler.js';
const model={groups:[{title:'Cliente',fields:[{id:'client',label:'Cliente',kind:'text'}]}]};
function fixture(overrides={}){
 const calls=[],events=[];
 const deps={authenticateEthrasol:async()=> 'user-id',portalScope:async()=>({services:['tetti']}),enforceRateLimit:()=>null,getAvatarClientBySlug:async()=>({id:'avatar',status:'active',monthly_chat_limit:100}),listUsageSummary:async()=>({chat:0}),insertUsageEvent:async event=>events.push(event),ETHRASOL_SLUG:'esmeralda',apiKey:()=> 'synthetic-key',fetch:async(url,options)=>{calls.push({url,options});if(url.includes('rev26-word'))return Response.json({model});return Response.json({status:'completed',output_text:JSON.stringify({suggestions:[{fieldId:'client',value:'ESEMPIO SRL',blockId:0,quote:'Cliente ESEMPIO SRL'}],warnings:[]})});},...overrides};
 return {post:createServiceSheetPost(deps),calls,events};
}
const request=payload=>new Request('https://example.test/api/ethrasol/service-sheet',{method:'POST',headers:{Authorization:'Bearer synthetic-session'},body:JSON.stringify(payload??{service:'tetti',blocks:[{text:'Cliente ESEMPIO SRL'}]})});
test('unauthorized and disabled-service requests never reach the model',async()=>{
 let f=fixture({authenticateEthrasol:async()=>{throw Object.assign(Error('Sessione scaduta'),{status:401});}});assert.equal((await f.post(request())).status,401);assert.equal(f.calls.length,0);
 f=fixture({portalScope:async()=>({services:[]})});assert.equal((await f.post(request())).status,403);assert.equal(f.calls.length,0);
});
test('uses canonical authorized model, no stored responses, and logs only usage counts',async()=>{
 const f=fixture(),response=await f.post(request());assert.equal(response.status,200);assert.equal((await response.json()).suggestions[0].value,'ESEMPIO SRL');
 const outbound=JSON.parse(f.calls[1].options.body);assert.equal(outbound.store,false);assert.equal(outbound.text.format.strict,true);assert.ok(outbound.instructions.includes('fornitore'));
 assert.equal(f.events[0].metadata.fields,1);assert.ok(!JSON.stringify(f.events).includes('ESEMPIO SRL'));
});
test('bad input, model refusals/incomplete responses and exhausted quota fail explicitly',async()=>{
 let f=fixture();assert.equal((await f.post(request({service:'tetti',blocks:[]}))).status,422);assert.equal(f.calls.length,1);
 f=fixture({listUsageSummary:async()=>({chat:100})});assert.equal((await f.post(request())).status,429);assert.equal(f.events.length,0);
 f=fixture({fetch:async url=>url.includes('rev26-word')?Response.json({model}):Response.json({status:'incomplete'})});assert.equal((await f.post(request())).status,422);assert.equal(f.events.length,0);
});
