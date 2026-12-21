import test from 'node:test';
import assert from 'node:assert/strict';
import {purchaseIntake,purchaseRequirements,hasWorkingDraft} from '../app/lib/ethrasol-purchase-intake.js';
import {ethrasolResponse} from '../app/lib/ethrasol-chat.js';
import {prepareDraftEdits,numberedDraftItems} from '../app/lib/ethrasol-draft-edits.js';
const user=content=>({role:'user',content});
const initial=user('Prepara una bozza per un nuovo impianto FV da circa 6 kW monofase, inverter ibrido e accumulo circa 15 kWh. Sola fornitura dei materiali, posa esclusa. Struttura di fissaggio come voce separata da decidere. Cliente: Luca Lo Russo; cantiere: Via Aleardi 44, Gallarate (VA).');
test('21 December case: natural kW/FV preserves all requirements and requests only the missing brand',()=>{
 const first=purchaseIntake([initial]);assert.match(first.reply,/preferenza di marca/);assert.equal(first.presentation,undefined);
 const memory=purchaseRequirements([initial]);
 const next=purchaseIntake([user('Confermo AFORE.')],memory);
 assert.deepEqual(next.presentation.parameters,{kwp:6,storage:15,phase:'monofase',brand:'AFORE',excludeMounting:false,excludeInstallation:true,mountingSeparate:true,clientName:'Luca Lo Russo',siteAddress:'Via Aleardi 44, Gallarate (VA)'});
});
test('Missing numbers are requested individually; kWp, kW and spoken units all resume the same case',()=>{
 for(const unit of ['kWp','kW','chilowatt']){
  const history=[user('Prepara la bozza per sola fornitura fotovoltaica monofase AFORE, posa esclusa.'),user('Potenza 6 '+unit)];
  assert.match(purchaseIntake(history).reply,/accumulo/);
  const complete=purchaseIntake([...history,user('Accumulo 15 chilowattora')]);
  assert.equal(complete.presentation.parameters.kwp,6);assert.equal(complete.presentation.parameters.storage,15);
 }
});
test('A placeholder row does not block creation; a real draft or analyzed attachment remains protected',()=>{
 assert.equal(hasWorkingDraft({draftItems:[{description:'   ',quantity:1}]}),false);
 assert.equal(hasWorkingDraft({draftItems:[{description:'Pannelli',quantity:1}]}),true);
 assert.equal(hasWorkingDraft({draftItems:[],draftFiles:[{name:'progetto.pdf'}]}),true);
});
test('No brand preference is not mistaken for cancellation',()=>{
 const memory=purchaseRequirements([initial]);
 assert.equal(purchaseIntake([user('Non ho preferenze, procedi')],memory).presentation.type,'purchase_intake');
 assert.equal(purchaseIntake([user('Non voglio creare la bozza')],memory),null);
});
test('Do-not-send instructions are not mistaken for the reference customer',()=>{
 const text='Test tecnico, nessun invio al cliente o al back office. '+initial.content;
 assert.equal(purchaseRequirements([user(text)]).clientName,'Luca Lo Russo');
 assert.equal(purchaseRequirements([user('Non inviare al cliente o al back office.')]).clientName,undefined);
 assert.equal(purchaseRequirements([user('Prepara la bozza per il cliente Luca Lo Russo; cantiere: Via Aleardi 44.')]).clientName,'Luca Lo Russo');
});
test('Empty and zero-index row edits are rejected before reaching the host; sequential additions are supported',()=>{
 assert.throws(()=>prepareDraftEdits([{type:'quantity',row:1,quantity:10}],[]),/bozza è vuota/);
 assert.throws(()=>prepareDraftEdits([{type:'notes',row:0,text:'nota'}],[{}]),/da 1 a 1/);
 const batch=prepareDraftEdits([{type:'add',text:'Pannelli',quantity:10,unit:'pz'},{type:'notes',row:1,text:'Da verificare'}],[]);
 assert.equal(batch[1].row,1);assert.equal(numberedDraftItems([{description:'Pannelli'}])[0].row,1);
});
test('A model attempting to update a nonexistent row receives the actual error and can recover by adding it',async()=>{
 let round=0;
 const result=await ethrasolResponse({messages:[user('Prepara la distinta')],context:{embedded:true,draftEditable:true,draftRevision:'11111111-1111-4111-8111-111111111111',draftItems:[]},fetchImpl:async(url,options)=>{
  const body=JSON.parse(options.body);
  if(round++===0)return Response.json({output:[{type:'function_call',name:'edit_draft',call_id:'wrong',arguments:JSON.stringify({changes:[{type:'quantity',row:1,quantity:10,text:null,unit:null}],download_pdf:false})}]});
  if(round===2){
   const error=JSON.parse(body.input.at(-1).output);assert.equal(error.ok,false);assert.match(error.error,/bozza è vuota/);
   return Response.json({output:[{type:'function_call',name:'edit_draft',call_id:'recovered',arguments:JSON.stringify({changes:[{type:'add',row:null,quantity:10,text:'Pannelli da verificare',unit:'pz'}],download_pdf:false})}]});
  }
  return Response.json({output_text:'Verifico la bozza nel gestionale.'});
 }});
 assert.deepEqual(result.presentation.command.commands,[{type:'add',quantity:10,description:'Pannelli da verificare',unit:'pz'}]);
});
test('Reported AFORE AF-6K-ASL case retains the exact model, 15.36 kWh, full site and postcode across confirmation',()=>{
 const memory=purchaseRequirements([user('Prepara preventivo: impianto fotovoltaico da 6 kWp monofase, inverter ibrido AFORE AF-6K-ASL, accumulo AFORE da 15,36 kWh. Sola fornitura. Indirizzo: Via Aleardi 44, 21013 Gallarate (VA).')]);
 const result=purchaseIntake([user('Confermo, prepara la bozza senza inviarla.')],memory);
 assert.equal(result.presentation.parameters.inverterModel,'AF-6K-ASL');
 assert.equal(result.presentation.parameters.storage,15.36);
 assert.equal(result.presentation.parameters.siteAddress,'Via Aleardi 44, 21013 Gallarate (VA)');
 assert.equal(result.presentation.parameters.kwp,6);
 assert.equal(result.presentation.parameters.clientName,undefined);
});
