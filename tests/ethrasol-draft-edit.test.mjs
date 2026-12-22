import test from 'node:test';
import assert from 'node:assert/strict';
import {readEthrasolDraftCommand,proposeEthrasolDraftCommand} from '../app/lib/ethrasol-draft-command.js';
import {ethrasolResponse} from '../app/lib/ethrasol-chat.js';
const context={embedded:true,draftEditable:true,draftRevision:'11111111-1111-4111-8111-111111111111',draftItems:[{description:'FuturaSun 450 W',quantity:42}]};
test('Explicit field, unknown-quantity, save and PDF commands target the active draft',()=>{
 assert.deepEqual(readEthrasolDraftCommand('Modifica descrizione riga 1: pannelli FuturaSun'),{type:'description',row:1,description:'pannelli FuturaSun'});
 assert.equal(readEthrasolDraftCommand('Aggiungi quantità da definire: quadri AC/DC').quantity,null);
 assert.equal(proposeEthrasolDraftCommand('Scarica PDF senza prezzi',context).presentation.action,'pdf');
 assert.equal(proposeEthrasolDraftCommand('Salva la bozza',context).presentation.action,'save');
 assert.equal(proposeEthrasolDraftCommand('Salva la bozza',{...context,draftEditable:false}).presentation,undefined);
});
test('Natural-language edits produce one batch plus PDF and never report a completed save before host acknowledgement',async()=>{
 let round=0;
 const result=await ethrasolResponse({messages:[{role:'user',content:'Porta i pannelli a 126, annota il sito e prepara il PDF'}],context,fetchImpl:async(url,options)=>{
  assert.match(String(url),/api.openai.com/);
  const body=JSON.parse(options.body);assert.ok(body.tools.some(t=>t.name==='edit_draft'));
  if(round++===0)return Response.json({output:[{type:'function_call',name:'edit_draft',call_id:'edit',arguments:JSON.stringify({changes:[{type:'quantity',row:1,quantity:126,text:null,unit:null},{type:'summary',row:null,quantity:null,text:'Sito da confermare',unit:null}],download_pdf:true})}]});
  const output=JSON.parse(body.input.at(-1).output);assert.equal(output.saved,false);assert.equal(output.submitted,false);
  return Response.json({output_text:'Verifico il salvataggio nel gestionale.'});
 }});
 assert.equal(result.presentation.type,'draft_change');assert.equal(result.presentation.pdf,true);
 assert.equal(result.presentation.command.commands[0].quantity,126);
 assert.equal(result.presentation.command.commands[1].summary,'Sito da confermare');
});
test('Draft editing tools are absent for a standalone page or a readonly request',async()=>{
 for(const extra of [{embedded:false},{draftEditable:false}]){
  await ethrasolResponse({messages:[{role:'user',content:'Correggi la bozza'}],context:{...context,...extra},fetchImpl:async(url,options)=>{
   const body=JSON.parse(options.body);assert.ok(!body.tools.some(t=>['edit_draft','draft_document'].includes(t.name)));
   return Response.json({output_text:'Apri una bozza modificabile nel gestionale.'});
  }});
 }
});
test('Catalog searches after a prepared edit cannot discard the saved draft changes or its PDF request',async()=>{
 let round=0;
 const result=await ethrasolResponse({messages:[{role:'user',content:'Correggi le quantità, verifica AFORE e prepara il PDF senza inviare'}],context,fetchImpl:async(url)=>{
  if(!String(url).startsWith('https://api.openai.com'))return Response.json([]);
  const calls=[
   ['edit_draft',{changes:[{type:'quantity',row:1,quantity:10}],download_pdf:true}],
   ['search_products',{query:'AFORE'}],
   ['draft_document',{action:'save'}]
  ];
  const next=calls[round++];
  return Response.json(next?{output:[{type:'function_call',name:next[0],call_id:'step'+round,arguments:JSON.stringify(next[1])}]}:{output_text:'Verifico l’esito del gestionale.'});
 }});
 assert.equal(result.presentation.type,'draft_change');
 assert.equal(result.presentation.pdf,true);
 assert.deepEqual(result.presentation.command.commands,[{type:'quantity',row:1,quantity:10}]);
});
test('A PDF operation survives catalog navigation and a later save cannot downgrade it',async()=>{
 let round=0;
 const result=await ethrasolResponse({messages:[{role:'user',content:'Prepara il PDF e verifica il catalogo'}],context,fetchImpl:async(url)=>{
  if(!String(url).startsWith('https://api.openai.com'))return Response.json([]);
  const calls=[['draft_document',{action:'pdf'}],['search_products',{query:'AFORE'}],['draft_document',{action:'save'}]];
  const next=calls[round++];return Response.json(next?{output:[{type:'function_call',name:next[0],call_id:'step'+round,arguments:JSON.stringify(next[1])}]}:{output_text:'Verifico il PDF.'});
 }});
 assert.equal(result.presentation.type,'draft_action');assert.equal(result.presentation.action,'pdf');
});
test('A catalog product addition and a PDF requested together both reach the portal',async()=>{
 const id='b0726cfc-e162-45df-bd35-8f9a01443f6e';let round=0;
 const result=await ethrasolResponse({messages:[{role:'user',content:'Aggiungi questo inverter e scarica il PDF'}],context,fetchImpl:async(url)=>{
  if(!String(url).startsWith('https://api.openai.com'))return Response.json([{id,name:'Inverter AFORE',active:true}]);
  const calls=[['add_to_draft',{id,quantity:1}],['draft_document',{action:'pdf'}]];
  const next=calls[round++];return Response.json(next?{output:[{type:'function_call',name:next[0],call_id:'step'+round,arguments:JSON.stringify(next[1])}]}:{output_text:'Verifico il salvataggio e il PDF.'});
 }});
 assert.equal(result.presentation.type,'draft_item');assert.equal(result.presentation.product.id,id);assert.equal(result.presentation.pdf,true);
});

test('Party data and title can be edited without any product row',async()=>{
 const empty={...context,draftKind:'purchase',draftItems:[]};
 for(const [text,type] of [['Imposta cliente: COLLAUDO Alfa','client'],['Imposta destinatario: COLLAUDO Beta','recipient'],['Imposta indirizzo di consegna: Via Prova 8','delivery'],['Imposta intestatario fattura: COLLAUDO Gamma','billing_name'],['Imposta titolo: Fornitura di prova','title']]){
  assert.equal(proposeEthrasolDraftCommand(text,empty).presentation.command.type,type);
 }
 let round=0;
 const result=await ethrasolResponse({messages:[{role:'user',content:'Imposta cliente Alfa e destinatario Beta'}],context:empty,fetchImpl:async(url,options)=>{
  const body=JSON.parse(options.body);assert.ok(body.tools.some(t=>t.name==='edit_draft'));
  return Response.json(round++===0?{output:[{type:'function_call',name:'edit_draft',call_id:'edit',arguments:JSON.stringify({changes:[{type:'client',text:'COLLAUDO Alfa'},{type:'recipient',text:'COLLAUDO Beta'}],download_pdf:false})}]}:{output_text:'Verifico il salvataggio.'});
 }});
 assert.equal(result.presentation.command.commands[1].recipient,'COLLAUDO Beta');
});

test('Replacing a catalog product emits one complete row replacement rather than a description patch',async()=>{
 const id='22222222-2222-4222-8222-222222222222';let round=0;
 const result=await ethrasolResponse({messages:[{role:'user',content:'Sostituisci inverter riga 1 con TEST nuovo inverter'}],context,fetchImpl:async(url,options)=>{
  if(!String(url).startsWith('https://api.openai.com'))return Response.json([{id,name:'TEST nuovo inverter',manufacturer_code:'TEST-NEW',brand:'TEST',active:true,unit:'pz'}]);
  const body=JSON.parse(options.body);assert.ok(body.tools.some(t=>t.name==='replace_draft_product'));
  return Response.json(round++===0?{output:[{type:'function_call',name:'replace_draft_product',call_id:'replace',arguments:JSON.stringify({id,row:1,quantity:1})}]}:{output_text:'Verifico la sostituzione nel gestionale.'});
 }});
 assert.deepEqual(result.presentation.command,{type:'replace',row:1,productId:id,quantity:1});
 assert.equal(result.presentation.revision,context.draftRevision);
});
