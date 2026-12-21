import {pvFacts,diverseProducts} from './ethrasol-pv-components.js';
// Public Ethrasol catalogue only: the publishable key preserves database RLS.
export const ETHRASOL_SLUG = "twenty-seven-ethra-sol";
export const ETHRASOL_URL = "https://ethrasol.it/?rete=mc";
const DATABASE = "https://ambsotujefpcpxtmmqon.supabase.co";
const PUBLISHABLE_KEY = "sb_publishable_woNFroTOqw3ROH90gwqdpA_gYgtyHXQ";
const FIELDS = "id,code,name,category,subcategory,brand,description,unit,reference_price,quote_only,image_url,manufacturer_code";
export const CATEGORIES = ["Fotovoltaico ed energia", "Termico e riscaldamento", "Serramenti e schermature", "Isolanti", "Conglomerati e ceramici", "Lapidei e leganti", "Carpenteria metallica", "Materiali legnosi", "Impermeabilizzanti", "Materiali compositi", "Finiture"];

export function safeImage(value) {
  try {
    const url = new URL(String(value || ""), "https://ethrasol.it");
    return value && url.protocol === "https:" ? url.href : "";
  } catch { return ""; }
}

export function publicProduct(row) {
  // Explicit allowlist: never forward arbitrary database columns to the model or client.
  return {
    id: row.id, code: row.code, name: row.name, category: row.category,
    subcategory: row.subcategory || "", brand: row.brand || "",
    description: String(row.description || "").slice(0, 4000), unit: row.unit || "",
    manufacturerCode: row.manufacturer_code || "", image: safeImage(row.image_url),
    price: !row.quote_only && Number(row.reference_price) > 0 ? Number(row.reference_price) : null,
    quoteOnly: Boolean(row.quote_only) || !(Number(row.reference_price) > 0)
  };
}

function searchTerms(query) {
  const stop = new Set("fammi mi fai vedere mostra mostrami vorrei cerco cerca prodotto prodotti articolo articoli dei delle della del gli le con per una uno un che avete catalogo da di confronta confronto alternative disponibili disponibile circa kw kwp kwh monofase trifase ibrido ibridi hybrid".split(" "));
  const clean=String(query||'').replace(/\d+(?:[.,]\d+)?\s*k[wW](?:[ph])?\b/gi,' ');
  let terms=(clean.toLowerCase().match(/[a-z0-9àèéìòù][a-z0-9àèéìòù-]{1,44}/g)||[]).filter(t=>!stop.has(t)&&!/^\d+$/.test(t)).slice(0,6);
  const synonyms={fotovoltaici:'fotovolta',fotovoltaico:'fotovolta',pannelli:'pannell',pannello:'pannell',moduli:'modul',modulo:'modul',batterie:'batter',batteria:'batter',accumulo:'batter',serramenti:'serrament',isolanti:'isolant'};
  terms=[...new Set(terms.map(t=>synonyms[t]||t))];
  if(terms.includes('inverter')||terms.includes('batter'))terms=terms.filter(t=>!['fotovolta','pannell','modul'].includes(t));
  return terms;
}
const columns=['name','code','manufacturer_code','brand','category','subcategory','description'];
const aliases=term=>term==='batter'?['batter','accumul']:['pannell','modul'].includes(term)?['pannell','modul']: [term];
async function readTable(table,params,fetchImpl,authorization){
 const url=new URL(`${DATABASE}/rest/v1/${table}`);url.search=new URLSearchParams(params);
 const response=await fetchImpl(url,{headers:{apikey:PUBLISHABLE_KEY,...(authorization?{Authorization:authorization}:{})},cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error(`Catalogo ETHRASOL: lettura ${table} non riuscita (HTTP ${response.status}).`);
 const rows=await response.json();if(!Array.isArray(rows))throw Error('Risposta catalogo non valida: '+table+'.');return rows;
}
async function read(params,fetchImpl,authorization){return (await readTable('products',{select:FIELDS,active:'eq.true',...params},fetchImpl,authorization)).map(publicProduct);}
async function metadata(products,fetchImpl,authorization){
 if(!authorization||!products.length)return products;
 const ids=products.map(p=>p.id),specs=[],offers=[];
 for(let offset=0;offset<ids.length;offset+=60){
  const product_id='in.('+ids.slice(offset,offset+60).join(',')+')';
  const pair=await Promise.all([
   readTable('catalog_product_specs',{select:'product_id,family_key,attributes,availability,state,model',product_id,limit:'1000'},fetchImpl,authorization),
   readTable('catalog_supplier_links',{select:'product_id,supplier_name,supplier_code,availability,format,conditions',product_id,limit:'1000'},fetchImpl,authorization)
  ]);specs.push(...pair[0]);offers.push(...pair[1]);
 }
 return products.map(p=>{const spec=specs.find(s=>s.product_id===p.id)||{};return {...p,facts:pvFacts(p,spec),availability:spec.availability||'unknown',state:spec.state||'unknown',suppliers:offers.filter(s=>s.product_id===p.id).map(s=>({name:s.supplier_name,code:s.supplier_code,availability:s.availability||'unknown',format:s.format||'unknown',conditions:String(s.conditions||'').slice(0,400)}))};});
}
export async function searchProducts(query='',category='',fetchImpl=fetch,options={}){
 const supplier=String(options.supplier||'').trim().slice(0,120);
 if(supplier&&!options.authorization)throw Error('Accedi al gestionale per verificare i fornitori censiti per il tuo account.');
 const terms=searchTerms(query),params={limit:'500',order:'id.asc'};
 const groups=terms.map(term=>'or('+aliases(term).flatMap(t=>columns.map(f=>`${f}.ilike.*${t}*`)).join(',')+')');
 if(groups.length>1)params.and='('+groups.join(',')+')';
 else if(groups.length)params.or=groups[0].slice(2);
 if(CATEGORIES.includes(category))params.category='eq.'+category;
 const rows=[];const complete=Boolean(query.trim()||supplier);
 for(let page=0;page<10;page++){
  const batch=await read({...params,limit:complete?'500':'48',offset:String(page*500)},fetchImpl,options.authorization);rows.push(...batch);
  if(!complete||batch.length<500)break;
  if(page===9)throw Error('Ricerca catalogo troppo ampia: specifica una famiglia di materiali.');
 }
 let products=await metadata(rows,fetchImpl,options.authorization);
 const phase=/\bmonofase\b/i.test(query)?'monofase':/\btrifase\b/i.test(query)?'trifase':'';
 const power=String(query).match(/(\d+(?:[.,]\d+)?)\s*kw\b/i);const kw=power?Number(power[1].replace(',','.')):null;
 const family=terms.includes('inverter')?'inverters':terms.includes('batter')?'batteries':terms.some(t=>['pannell','modul'].includes(t))?'panels':'';
 products=products.filter(p=>{
  const f=p.facts||pvFacts(p);
  return p.state!=='exhausted'&&(!family||f.family===family)&&(!phase||family!=='inverters'||f.phase===phase)&&(!/ibrid|hybrid/i.test(query)||family!=='inverters'||f.hybrid)&&(!kw||family!=='inverters'||f.kw!==null&&Math.abs(f.kw-kw)<0.05)&&(!supplier||p.suppliers?.some(s=>s.name.toLowerCase().includes(supplier.toLowerCase())));
 });
 const score=p=>terms.reduce((n,t)=>n+(String(p.name).toLowerCase().includes(t)?8:0)+(String(p.manufacturerCode).toLowerCase().includes(t)?7:0)+(String(p.brand).toLowerCase().includes(t)?5:0),0);
 products.sort((a,b)=>score(b)-score(a)||String(a.name).localeCompare(String(b.name)));
 return diverseProducts(products,12);
}

export async function getProduct(id, fetchImpl = fetch, options={}) {
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(String(id))) return null;
  return (await metadata(await read({ id: `eq.${id}`, limit: "1" }, fetchImpl,options.authorization),fetchImpl,options.authorization))[0] || null;
}
