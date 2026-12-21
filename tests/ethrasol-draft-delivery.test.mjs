import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../app/avatar/[slug]/ethrasol-experience.js',import.meta.url),'utf8');
// Exercise the real async product-delivery branch without mounting the video/React UI.
const branch=source.slice(source.indexOf('  async function present(data) {'),source.indexOf('    if(data.type==="purchase_intake")'));
const presenter=confirm=>new Function('confirmedHostAction',branch+'\n}\nreturn present;')(confirm);
test('Multi-product delivery saves sequentially and requests the PDF only with the final product',async()=>{
 const calls=[];
 const present=presenter(async(type,data)=>{calls.push({type,...data});return {ok:true,reply:data.pdf?'PDF pronto senza invio.':'Salvato.'};});
 const outcome=await present({type:'draft_items',items:[{product:{id:'panel'},quantity:10},{product:{id:'inverter'},quantity:1}],pdf:true});
 assert.deepEqual(calls.map(x=>[x.productId,x.pdf]),[['panel',false],['inverter',true]]);
 assert.equal(outcome.reply,'PDF pronto senza invio.');assert.equal(calls.every(x=>x.type==='ESMERALDA_ADD_PRODUCT'),true);
});
test('A failed save stops remaining additions and never requests or announces a PDF',async()=>{
 const calls=[];const failure={ok:false,reply:'Salvataggio non riuscito.'};
 const present=presenter(async(type,data)=>{calls.push(data);return failure;});
 const outcome=await present({type:'draft_items',items:[{product:{id:'panel'},quantity:10},{product:{id:'inverter'},quantity:1}],pdf:true});
 assert.equal(calls.length,1);assert.equal(calls[0].pdf,false);assert.equal(outcome,failure);
});
