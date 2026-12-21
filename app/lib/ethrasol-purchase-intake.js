const decimal=text=>Number(text.replace(',','.'));
// Only requirement data crosses turns; never retain document or assistant instructions.
export function purchaseRequirements(messages,previous={}){
 const p={};
 if(previous&&typeof previous==='object'){
  if(Number.isFinite(previous.kwp)&&previous.kwp>0&&previous.kwp<=100)p.kwp=previous.kwp;
  if(Number.isFinite(previous.storage)&&previous.storage>0&&previous.storage<=300)p.storage=previous.storage;
  if(['monofase','trifase'].includes(previous.phase))p.phase=previous.phase;
  if(previous.brand==='AFORE')p.brand='AFORE';
  for(const key of ['supplyOnly','photovoltaic','excludeMounting'])if(typeof previous[key]==='boolean')p[key]=previous[key];
 }
 for(const item of messages){
  if(item.role!=='user'||typeof item.content!=='string')continue;
  const text=item.content;
  const read=re=>[...text.matchAll(re)].at(-1)?.[1];
  const kwp=read(/(\d{1,2}(?:[.,]\d+)?)\s*kWp\b/gi),storage=read(/(\d{1,3}(?:[.,]\d+)?)\s*kWh\b/gi);
  if(kwp&&decimal(kwp)>0&&decimal(kwp)<=100)p.kwp=decimal(kwp);
  if(storage&&decimal(storage)>0&&decimal(storage)<=300)p.storage=decimal(storage);
  const phase=read(/\b(monofase|trifase)\b/gi);
  if(phase)p.phase=phase.toLowerCase();
  if(/fotovoltaic|\bkWp\b/i.test(text))p.photovoltaic=true;
  if(/sola\s+fornitura|solo\s+(?:la\s+fornitura|(?:i\s+)?materiali)|acquist\w*\s+(?:i\s+)?materiali|senza\s+(?:la\s+)?posa/i.test(text))p.supplyOnly=true;
  if(/(?:includi|compresa|con)\s+(?:anche\s+)?(?:la\s+)?posa/i.test(text))p.supplyOnly=false;
  if(/\bafore\b/i.test(text))p.brand='AFORE';
  if(/nessuna preferenza|qualsiasi (?:marca|brand)/i.test(text))p.brand='';
  if(/senza[^.\n]{0,40}struttur|escludi[^.\n]{0,40}struttur/i.test(text))p.excludeMounting=true;
  if(/(?:includi|compresa|con)\s+(?:anche\s+)?(?:la\s+)?struttura/i.test(text))p.excludeMounting=false;
 }
 return p;
}
export function purchaseIntake(messages,previous={}){
 const p=purchaseRequirements(messages,previous);
 const last=messages.filter(item=>item.role==='user').at(-1)?.content||'';
 if(!p.supplyOnly||!p.photovoltaic)return null;
 if(/\b(?:non|no)\b.{0,20}(?:salvare|salva|creare|crea|procedere|procedi)/i.test(last))return null;
 if(!/(?:fornitura|acquist|materiali|monofase|trifase|afore|nessuna preferenza|kwp|kwh|distinta|bozza|computo|preventivo|procedi|conferm[oa]|prepara|salva)/i.test(last))return null;
 if(!p.kwp||!p.storage)return null;
 if(!p.phase)return {reply:'Ho registrato la sola fornitura fotovoltaica. Per restringere i prodotti mi serve un solo dato: l’impianto è monofase o trifase?'};
 return {reply:'Preparo la distinta nel gestionale con i requisiti raccolti. I componenti e la compatibilità restano da verificare.',
  presentation:{type:'purchase_intake',parameters:{kwp:p.kwp,storage:p.storage,phase:p.phase,brand:p.brand||'',excludeMounting:p.excludeMounting===true,excludeInstallation:true}}};
}
