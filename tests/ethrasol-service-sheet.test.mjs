import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sheetInput,verifiedSheetResult} from '../app/lib/ethrasol-service-sheet.js';
const model={groups:[{title:'Cliente e sito',fields:[{id:'client',label:'Cliente',kind:'text'},{id:'site',label:'Indirizzo intervento',kind:'text'},{id:'asbestos',label:'Amianto presente?',kind:'choice'},{id:'signed',label:'Firma committente',kind:'text'}]}]};
const blocks=[{text:'Cliente: ESEMPIO SRL. Sito di intervento: Via Esempio 2, Milano. Opere escluse: rifacimento coperture. Si suppone assenza di amianto.'}];
test('partial import keeps supported identity and site while rejecting assumptions and excluded work',()=>{
 const input=sheetInput({blocks},model);
 const result=verifiedSheetResult({suggestions:[
 {fieldId:'client',value:'ESEMPIO SRL',blockId:0,quote:'Cliente: ESEMPIO SRL.'},
 {fieldId:'site',value:'Via Esempio 2, Milano',blockId:0,quote:'Sito di intervento: Via Esempio 2, Milano.'},
 {fieldId:'asbestos',value:'No',blockId:0,quote:'Si suppone assenza di amianto.'},
 {fieldId:'client',value:'rifacimento coperture',blockId:0,quote:'Opere escluse: rifacimento coperture.'}
 ],warnings:['Documento fotovoltaico, verificare il servizio.']},input);
 assert.deepEqual(result.suggestions.map(s=>s.fieldId),['client','site']);
 assert.equal(result.warnings.length,1);
});
test('fabricated evidence, invented values, signatures and unknown fields cannot become suggestions',()=>{
 const input=sheetInput({blocks},model);
 const bad=[{fieldId:'client',value:'Inventato',blockId:0,quote:'Cliente: ESEMPIO SRL.'},{fieldId:'client',value:'ESEMPIO SRL',blockId:1,quote:'Cliente: ESEMPIO SRL.'},{fieldId:'client',value:'ESEMPIO SRL',blockId:0,quote:'Questo estratto non esiste nel file ESEMPIO SRL'},{fieldId:'signed',value:'ESEMPIO SRL',blockId:0,quote:'Cliente: ESEMPIO SRL.'}];
 assert.deepEqual(verifiedSheetResult({suggestions:bad},input).suggestions,[]);
});
test('oversize and empty input fail explicitly; historical POD and attestation groups stay out',()=>{
 assert.throws(()=>sheetInput({blocks:[]},model),/Documento vuoto/);
 assert.throws(()=>sheetInput({blocks:[{text:'x'.repeat(20001)}]},model),/troppo esteso/);
 const m={groups:[...model.groups,{title:'Dati della fornitura e POD',fields:[{id:'pod',label:'Consumo',kind:'text'}]}]};
 assert.ok(!sheetInput({blocks},m).fields.some(f=>['signed','pod'].includes(f.id)));
});

test('a municipality alone must not populate the street address field',()=>{
 const input=sheetInput({blocks:[{text:'Sito a Comune Esempio (XX).'}]},model);
 assert.deepEqual(verifiedSheetResult({suggestions:[{fieldId:'site',value:'Comune Esempio (XX)',blockId:0,quote:'Sito a Comune Esempio (XX).'}]},input).suggestions,[]);
});
