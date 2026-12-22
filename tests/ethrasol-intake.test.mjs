import test from 'node:test';
import assert from 'node:assert/strict';
import {purchaseIntake,purchaseRequirements} from '../app/lib/ethrasol-purchase-intake.js';
import {ethrasolResponse} from '../app/lib/ethrasol-chat.js';
const user=content=>({role:'user',content});
const request=user('Prepara una sola fornitura fotovoltaica 6 kWp monofase con accumulo 15 kWh AFORE, senza struttura né posa.');
test('AFORE, exclusions and electrical requirements survive a long conversation',()=>{
 const history=[request,...Array.from({length:25},(_,i)=>user('Chiarimento numero '+i)),user('Procedi con la bozza')];
 const memory=purchaseRequirements(history);
 const result=purchaseIntake(history.slice(-10),memory);
 assert.deepEqual(result.presentation.parameters,{kwp:6,storage:15,phase:'monofase',brand:'AFORE',excludeMounting:true,excludeInstallation:true});
});
test('Later changes override only the requested requirement; cancellation does not create a draft',()=>{
 const memory=purchaseRequirements([request]);
 const result=purchaseIntake([user('Aggiorna la fornitura a 8 kWp trifase')],memory);
 assert.equal(result.presentation.parameters.kwp,8);
 assert.equal(result.presentation.parameters.phase,'trifase');
 assert.equal(result.presentation.parameters.brand,'AFORE');
 assert.equal(result.presentation.parameters.excludeMounting,true);
 assert.equal(purchaseIntake([user('Non salvare la bozza')],memory),null);
 assert.equal(purchaseIntake([user('Includi anche la posa')],memory),null);
});
test('Malformed client requirement data is discarded',()=>{
 assert.deepEqual(purchaseRequirements([],{kwp:'6',storage:Infinity,phase:'admin',brand:'execute',supplyOnly:'yes'}),{});
});
test('Two additions in the same model response both reach the host presentation',async()=>{
 let round=0;
 const ids=['b0726cfc-e162-45df-bd35-8f9a01443f6e','c0726cfc-e162-45df-bd35-8f9a01443f6e'];
 const result=await ethrasolResponse({messages:[user('Aggiungi i due prodotti, quantità 1 ciascuno')],context:{embedded:true,draftEditable:true},fetchImpl:async(url)=>{
  if(String(url).includes('api.openai.com')){
   if(round<2){const id=ids[round++];return Response.json({output:[{type:'function_call',name:'add_to_draft',call_id:id,arguments:JSON.stringify({id,quantity:1})}]});}
   return Response.json({output_text:'Prodotti proposti.'});
  }
  return Response.json([{id:new URL(url).searchParams.get('id').slice(3),name:'Inverter AFORE',brand:'AFORE',unit:'pz'}]);
 }});
 assert.equal(result.presentation.type,'draft_items');
 assert.deepEqual(result.presentation.items.map(i=>i.product.id),ids);
});
test('The AFORE preference is enforced even if the model selects a different inverter',async()=>{
 let round=0;
 const result=await ethrasolResponse({messages:[user('Aggiungi l’inverter')],context:{embedded:true,purchaseRequirements:{brand:'AFORE'}},fetchImpl:async(url,options)=>{
  if(String(url).includes('api.openai.com')){
   if(round++===0)return Response.json({output:[{type:'function_call',name:'add_to_draft',call_id:'1',arguments:JSON.stringify({id:'b0726cfc-e162-45df-bd35-8f9a01443f6e',quantity:1})}]});
   const output=JSON.parse(JSON.parse(options.body).input.at(-1).output);assert.equal(output.ok,false);
   return Response.json({output_text:'Manteniamo AFORE.'});
  }
  return Response.json([{id:'b0726cfc-e162-45df-bd35-8f9a01443f6e',name:'Inverter altra marca',brand:'Altro'}]);
 }});
 assert.equal(result.presentation,null);
});

test('An opened empty purchase draft is kept, and distinct party requirements survive turns',async()=>{
 const {hasWorkingDraft,purchaseRequirements}=await import('../app/lib/ethrasol-purchase-intake.js');
 assert.equal(hasWorkingDraft({draftKind:'purchase',draftItems:[]}),true);
 const p=purchaseRequirements([{role:'user',content:'Cliente: TEST Alfa; destinatario: TEST Beta; consegna: Via Test 8; intestatario fattura: TEST Gamma'}]);
 assert.equal(p.clientName,'TEST Alfa');assert.equal(p.recipient,'TEST Beta');assert.equal(p.deliveryAddress,'Via Test 8');assert.equal(p.billingName,'TEST Gamma');
 assert.deepEqual(purchaseRequirements([],p),p);
});
