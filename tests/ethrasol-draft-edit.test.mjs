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
