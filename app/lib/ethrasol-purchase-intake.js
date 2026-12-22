const decimal=text=>Number(text.replace(',','.'));
// Only requirement data crosses turns; never retain document or assistant instructions.
export function purchaseRequirements(messages,previous={}){
 const p={};
 if(previous&&typeof previous==='object'){
  if(Number.isFinite(previous.kwp)&&previous.kwp>0&&previous.kwp<=100)p.kwp=previous.kwp;
  if(Number.isFinite(previous.storage)&&previous.storage>0&&previous.storage<=300)p.storage=previous.storage;
  if(['monofase','trifase'].includes(previous.phase))p.phase=previous.phase;
  if(['AFORE','HUAWEI','FOX ESS','SINENG','INGETEAM'].includes(previous.brand))p.brand=previous.brand.toUpperCase();
  for(const key of ['supplyOnly','photovoltaic','excludeMounting','mountingSeparate','draftRequested','brandPreferenceKnown','componentsOnly'])if(typeof previous[key]==='boolean')p[key]=previous[key];
  for(const [key,max] of [['clientName',120],['siteAddress',250],...['recipient','deliveryAddress','billingName','billingAddress','taxId','sdi','billingEmail'].map(key=>[key,500])])if(typeof previous[key]==='string')p[key]=previous[key].trim().slice(0,max);
  if(typeof previous.inverterModel==='string'&&/^AF[ -]?\d{1,2}K[ -]?[A-Z0-9-]{2,40}$/i.test(previous.inverterModel))p.inverterModel=previous.inverterModel.toUpperCase();
  if(p.brand==='AFORE')p.brandPreferenceKnown=true;
 }
 for(const item of messages){
  if(item.role!=='user'||typeof item.content!=='string')continue;
  const text=item.content;
  const read=re=>[...text.matchAll(re)].at(-1)?.[1];
  const kwp=read(/(\d{1,2}(?:[.,]\d+)?)\s*(?:kW(?:p)?|chilowatt(?:\s+di\s+picco)?)\b/gi),storage=read(/(\d{1,3}(?:[.,]\d+)?)\s*(?:kWh|chilowattora)\b/gi);
  if(kwp&&decimal(kwp)>0&&decimal(kwp)<=100)p.kwp=decimal(kwp);
  if(storage&&decimal(storage)>0&&decimal(storage)<=300)p.storage=decimal(storage);
  const phase=read(/\b(monofase|trifase)\b/gi);
  if(phase)p.phase=phase.toLowerCase();
  if(/fotovoltaic|\b(?:FV|PV|kWp)\b/i.test(text))p.photovoltaic=true;
  if(/\b(?:bozza|preventivo|distinta|computo|prepara)\b/i.test(text))p.draftRequested=true;
  if(/sola\s+fornitura|solo\s+(?:la\s+fornitura|(?:i\s+)?materiali)|acquist\w*\s+(?:i\s+)?materiali|senza\s+(?:la\s+)?posa|posa\s+esclusa/i.test(text))p.supplyOnly=true;
  if(/(?:includi|compresa|con)\s+(?:anche\s+)?(?:la\s+)?posa/i.test(text))p.supplyOnly=false;
  const inverterModel=read(/\b(AF[ -]?\d{1,2}K[ -]?[A-Z0-9-]{2,40})\b/gi);
  if(inverterModel)p.inverterModel=inverterModel.toUpperCase();
  const wantedBrand=text.match(/\b(AFORE|HUAWEI|FOX\s*ESS|SINENG|INGETEAM)\b/i);
  if(wantedBrand){p.brand=wantedBrand[1].toUpperCase().replace(/FOX\s*ESS/,'FOX ESS');p.brandPreferenceKnown=true;}
  if(/componenti (?:singoli|separati)|articoli singoli|ricerca per componenti|distinta per componenti|senza kit/i.test(text))p.componentsOnly=true;
  if(/nessuna preferenza|non ho preferenze|nessuna marca|senza (?:una )?marca (?:obbligatoria|vincolante)|tutte le marche|confront(?:o|a) (?:fra|tra|le) marche|qualsiasi (?:marca|brand)|(?:scegli|consiglia)(?:mi)?\s+tu/i.test(text)){p.brand='';p.brandPreferenceKnown=true;}
  if(/senza[^.\n]{0,40}struttur|esclu[ds][aioe][^.\n]{0,40}struttur/i.test(text))p.excludeMounting=true;
  if(/(?:includi|compresa|con)\s+(?:anche\s+)?(?:la\s+)?struttura/i.test(text))p.excludeMounting=false;
  if(/struttur[^.\n]{0,80}(?:separat|da decidere|successivamente)/i.test(text)){p.mountingSeparate=true;p.excludeMounting=false;}
  const client=[...text.matchAll(/\bcliente(?:\s+(?:di riferimento|finale))?\s*[:–-]\s*([^.;\n]{2,120}?)(?=\s*[,;.]|\s+(?:con\s+)?cantiere\b|$)/gi)].at(-1)
   ||text.match(/\b(?:per\s+(?:il\s+)?cliente|cliente\s+(?:di riferimento|finale))\s+([^.;\n]{2,120}?)(?=\s*[,;.]|\s+(?:con\s+)?cantiere\b|$)/i);
  if(client)p.clientName=client[1].trim();
  const site=text.match(/\b(?:cantiere|sito|indirizzo|ubicazione)\s*(?::|in|a)?\s*((?:via|viale|piazza|piazzetta|corso|strada|vicolo)\s+[^;\n.]{3,230})/i);
  if(site)p.siteAddress=site[1].trim();
  for(const [key,label] of [['recipient','destinatario(?: della merce)?'],['deliveryAddress','(?:indirizzo di )?consegna'],['billingName','intestatario fattura'],['billingAddress','indirizzo (?:di )?fatturazione'],['taxId','(?:partita iva|codice fiscale)'],['sdi','(?:codice )?SDI'],['billingEmail','(?:PEC|email fatturazione)']]){
   const found=text.match(new RegExp('(?:^|[;\\n])\\s*'+label+'\\s*[:–-]\\s*([^;\\n]{1,500})','i'));
   if(found)p[key]=found[1].trim();
  }
 }
 return p;
}
export function purchaseIntake(messages,previous={}){
 const p=purchaseRequirements(messages,previous);
 const last=messages.filter(item=>item.role==='user').at(-1)?.content||'';
 if(!p.supplyOnly||!p.photovoltaic)return null;
 if(/\bnon\s+(?:(?:devi|voglio|bisogna)\s+)?(?:salvare|salva|creare|crea|procedere|procedi)\b/i.test(last))return null;
 if(!/(?:fornitura|acquist|materiali|monofase|trifase|afore|marca|marche|fornitor|confront|component|batter|inverter|preferenz|\bkw(?:p|h)?\b|chilowatt|distinta|bozza|computo|preventivo|procedi|conferm[oa]|prepara|salva)/i.test(last))return null;
 if(!p.kwp||!p.storage){
  if(!p.draftRequested)return null;
  return {reply:'Per preparare la bozza mi manca '+(!p.kwp&&!p.storage?'la potenza dell’impianto e la capacità dell’accumulo.':!p.kwp?'la potenza dell’impianto in kWp.':'la capacità dell’accumulo in kWh.')};
 }
 if(!p.draftRequested&&!/\b(?:procedi|confermo|prepara|salva)\b/i.test(last))return null;
 if(!p.phase)return {reply:'Ho registrato la sola fornitura fotovoltaica. Per restringere i prodotti mi serve un solo dato: l’impianto è monofase o trifase?'};
 if(!p.brandPreferenceKnown)return {reply:'Ho conservato potenza, rete, accumulo ed esclusioni. Hai una preferenza di marca per inverter e batteria, oppure nessuna preferenza?'};
 return {reply:'Preparo la distinta nel gestionale con i requisiti raccolti. I componenti e la compatibilità restano da verificare.',
  presentation:{type:'purchase_intake',parameters:{kwp:p.kwp,storage:p.storage,phase:p.phase,brand:p.brand||'',excludeMounting:p.excludeMounting===true,excludeInstallation:true,
   ...(p.componentsOnly?{componentsOnly:true}:{}),...(p.inverterModel?{inverterModel:p.inverterModel}:{}),...(p.mountingSeparate?{mountingSeparate:true}:{}),...(p.clientName?{clientName:p.clientName}:{}),...(p.siteAddress?{siteAddress:p.siteAddress}:{}),...Object.fromEntries(['recipient','deliveryAddress','billingName','billingAddress','taxId','sdi','billingEmail'].filter(key=>p[key]).map(key=>[key,p[key]]))}}};
}

export function hasWorkingDraft(context){
 return context?.draftKind==='purchase'||Boolean(context?.draftSummary?.trim())||Boolean(context?.draftFiles?.length)||Boolean(context?.draftItems?.some(row=>String(row?.description||'').trim()));
}
