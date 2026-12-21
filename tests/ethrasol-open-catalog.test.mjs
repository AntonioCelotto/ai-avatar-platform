import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {searchProducts} from '../app/lib/ethrasol-catalog.js';
import {pvFacts} from '../app/lib/ethrasol-pv-components.js';
import {purchaseIntake,purchaseRequirements} from '../app/lib/ethrasol-purchase-intake.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/pv-catalog-synthetic.json',import.meta.url)));
const user=content=>({role:'user',content});
function api(rows=fixture.products){return async(url,options)=>{
 const u=new URL(url),table=u.pathname.split('/').at(-1);
 assert.doesNotMatch(u.searchParams.get('select'),/purchase|commission|margin|\*/);
 if(table!=='products'){assert.equal(options.headers.Authorization,'Bearer verified-session');return Response.json(table==='catalog_supplier_links'?fixture.suppliers:[]);}
 const start=Number(u.searchParams.get('offset')||0),limit=Number(u.searchParams.get('limit'));
 return Response.json(rows.slice(start,start+limit));
};}
test('Open 6 kW hybrid single-phase search returns real alternative brands and excludes string, three-phase and thermal units',async()=>{
 const results=await searchProducts('inverter ibrido 6 kW monofase','',api());
 assert.ok(results.length>=3);assert.ok(results.some(p=>p.brand==='Marca Alfa'));assert.ok(results.some(p=>p.brand==='Marca Beta'));assert.ok(results.some(p=>p.brand==='Marca Gamma'));
 assert.ok(!results.some(p=>/Stringa|Trifase|pompa/.test(p.name)));
 assert.equal(results.every(p=>fixture.products.some(r=>r.id===p.id)),true);
});
test('Pagination reaches brands after the first page, and the twelve-card limit does not discard all alternatives',async()=>{
 const example=fixture.products.find(p=>p.name==='Demo inverter Uno');
 const first=Array.from({length:500},(_,i)=>({...example,id:'00000000-0000-4000-8000-'+String(i).padStart(12,'0'),name:'AFORE candidate '+i,brand:'AFORE'}));
 const results=await searchProducts('inverter ibrido 6 kW monofase','',api([...first,example]));
 assert.ok(results.some(p=>p.id===example.id));assert.equal(results.length,12);
});
test('Supplier is read with the verified session and remains distinct from manufacturer and stock confirmation',async()=>{
 const results=await searchProducts('inverter ibrido 6 kW monofase','',api(),{authorization:'Bearer verified-session',supplier:'Fornitore Demo Uno'});
 assert.ok(results.length>0);assert.ok(results.every(p=>p.suppliers.some(s=>s.name==='Fornitore Demo Uno')));
 assert.ok(results.some(p=>p.brand==='Marca Alfa'));assert.equal(results.every(p=>p.price===null||p.price>0),true);
 await assert.rejects(searchProducts('inverter','',api(),{supplier:'Fornitore Demo Uno'}),/Accedi/);
});
test('Missing or contradictory battery capacities are never inferred from kW model names or BMS accessories',()=>{
 assert.notEqual(pvFacts(fixture.products.find(p=>p.name==='Demo control 5KW-C0')).family,'batteries');
 assert.equal(pvFacts(fixture.products.find(p=>p.name==='Demo modulo 5KW-E0')).kwh,null);
 assert.equal(pvFacts(fixture.products.find(p=>p.name==='Demo batteria 24 kWh')).conflict,true);
 assert.equal(pvFacts(fixture.products.find(p=>p.name==='Demo batteria 5.12 kWh')).kwh,5.12);
});
test('No-brand component intake survives confirmation and preserves site and exclusions; search-only does not silently create a draft',()=>{
 const message=user('Prepara una distinta per componenti singoli: fotovoltaico 6 kWp monofase, inverter ibrido, accumulo circa 15 kWh. Sola fornitura, senza strutture né posa né servizi. Nessuna marca vincolante. Indirizzo: Via Esempio 1, 20100 Citta Demo (XX).');
 const p=purchaseIntake([user('Confermo, procedi')],purchaseRequirements([message])).presentation.parameters;
 assert.equal(p.brand,'');assert.equal(p.componentsOnly,true);assert.equal(p.excludeMounting,true);assert.equal(p.siteAddress,'Via Esempio 1, 20100 Citta Demo (XX)');
 assert.equal(purchaseIntake([user('Confronta marche per sola fornitura fotovoltaico 6 kWp monofase, accumulo 15 kWh, nessuna marca vincolante.')]),null);
});
test('Catalog errors expose the failed operation and HTTP status, with no promise of future execution',async()=>{
 await assert.rejects(searchProducts('inverter','',async()=>new Response('',{status:503})),/lettura products.*HTTP 503/);
});
