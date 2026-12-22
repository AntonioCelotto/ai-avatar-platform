import {manufacturerFacts,voltageMatch} from './ethrasol-pv-technical-review.js';
// Catalogue facts are candidate data, never a compatibility certification.
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const decimal=v=>Number(String(v).replace(',','.'));
const values=(text,re)=>[...text.matchAll(re)].map(m=>decimal(m[1])).filter(n=>Number.isFinite(n)&&n>0);
const first=(text,re)=>values(text,re)[0]||null;
export function pvFacts(p,spec={}){
 const name=norm(p.name),kind=norm(p.subcategory),text=norm([p.name,p.subcategory,p.description].join(' ')),a=spec.attributes||{};
 const excluded=/pompa|calore|bollitor|termic|carport|pensilin|staffa|bracket|smart meter|interfaccia|bms|combiner|cavi|cablagg|monitoraggio|\bbox\b/.test(name+' '+kind)||(/\bbms\b.*\bbatteria\b/.test(norm(p.description))&&!/modulo batteria|capacita nominale|batteria.*\bda\b/.test(norm(p.description)));
 let family=spec.family_key||'';
 if(!['panels','inverters','batteries','all_in_one'].includes(family)){
  family='';
  if(!excluded){
   if(/\bkit\b/.test(name)&&/inverter|accumul|batter/.test(text))family='all_in_one';
   else if(/batteria(?:\s+per|\b)|modulo batteria/.test(norm(p.description))&&/batter|accum/.test(kind)&&!/inverter/.test(name))family='batteries';
   else if(/inverter/.test(name+' '+kind)&&!/(?:batteria per|modulo batteria)/.test(name))family='inverters';
   else if(/batter|accumul/.test(name+' '+kind))family='batteries';
   else if(/(?:modul|pannell).{0,30}(?:fotovolta|solar)|fotovolta.{0,30}(?:modul|pannell)/.test(text))family='panels';
  }
 }
 const phase=norm(a.phase)||(/monofase/.test(kind)?'monofase':/trifase/.test(kind)?'trifase':/monofase/.test(text)&&!/trifase/.test(text)?'monofase':/trifase/.test(text)&&!/monofase/.test(text)?'trifase':'');
 const hybrid=/ibrid|hybrid/.test(norm(a.inverter_type)||kind)||(/ibrid|hybrid/.test(text)&&!/on-grid|di stringa/.test(kind));
 const kw=typeof a.power_kw==='number'?a.power_kw:first(norm(p.description),/(\d+(?:[.,]\d+)?)\s*kw\b/g);
 const wp=typeof a.power_wp==='number'?a.power_wp:first(text,/(\d{2,4}(?:[.,]\d+)?)\s*w(?:p)?\b/g);
 const namedEnergy=first(name,/(\d+(?:[.,]\d+)?)\s*kwh\b/g);
 const nominal=first(norm(p.description),/(?:capacit[aà]\s+nominale|prodotto|energia totale)\s*:?\s*(\d+(?:[.,]\d+)?)\s*kwh\b/g);
 const specified=first(norm(p.description),/\bda\s+(\d+(?:[.,]\d+)?)\s*kwh\b/g);
 const energy=typeof a.capacity_kwh==='number'?a.capacity_kwh:nominal||namedEnergy||specified||first(norm(p.description),/(\d+(?:[.,]\d+)?)\s*kwh\b/g);
 const conflict=Boolean(namedEnergy&&nominal&&Math.abs(namedEnergy-nominal)>0.05);
 const voltage=norm(a.voltage_type)||(/bassa tensione/.test(text)?'bassa':/alta tensione/.test(text)?'alta':'');
 const official=manufacturerFacts(p);
 return {...{family,phase,hybrid,kw,wp,kwh:conflict?null:energy,voltage,conflict},...official};
}
export function diverseProducts(rows,max=12){
 const groups=new Map();for(const p of rows){const key=norm(p.brand)||'non indicata';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p);}
 const result=[];while(result.length<max&&groups.size){for(const [key,items] of groups){result.push(items.shift());if(!items.length)groups.delete(key);if(result.length===max)break;}}
 return result;
}
export function componentCandidates(parameters,products,{specs=[],suppliers=[],relations=[]}={}){
 const bySpec=new Map((specs||[]).map(s=>[s.product_id,s]));
 const rows=products.filter(p=>p.active!==false&&bySpec.get(p.id)?.state!=='exhausted').map(p=>({...p,facts:pvFacts(p,bySpec.get(p.id)),offers:(suppliers||[]).filter(s=>s.product_id===p.id)}));
 const brand=p=>!parameters.brand||norm(p.brand).includes(norm(parameters.brand));
 const inverters=rows.filter(p=>brand(p)&&p.facts.family==='inverters'&&p.facts.hybrid&&p.facts.phase===parameters.phase&&p.facts.kw&&Math.abs(p.facts.kw-parameters.kwp)<0.05).sort((a,b)=>a.name.localeCompare(b.name));
 const panels=rows.filter(p=>p.facts.family==='panels'&&p.facts.wp>=100&&p.facts.wp<=1000).sort((a,b)=>b.facts.wp-a.facts.wp);
 const batteries=rows.filter(p=>brand(p)&&p.facts.family==='batteries'&&(!p.facts.phase||p.facts.phase===parameters.phase)&&p.facts.kwh&&p.facts.kwh<=parameters.storage*1.1).map(p=>({...p,quantity:Math.ceil((parameters.storage-1e-8)/p.facts.kwh)})).filter(p=>p.quantity<=20).sort((a,b)=>(a.quantity*a.facts.kwh-parameters.storage)-(b.quantity*b.facts.kwh-parameters.storage)||a.name.localeCompare(b.name));
 const kits=rows.filter(p=>brand(p)&&p.facts.family==='all_in_one');
 const documentedKit=!parameters.componentsOnly?kits.find(p=>p.facts.documentedKit):null;
 const inverter=inverters.find(p=>!p.facts.ambiguousModel)||inverters[0]||null;
 const pairable=batteries.filter(p=>voltageMatch(inverter?.facts,p.facts)!==false&&(!inverter?.facts.voltage||!p.facts.voltage||p.facts.voltage===inverter.facts.voltage));
 const battery=pairable.find(p=>norm(p.brand)===norm(inverter?.brand))||pairable[0]||null;
 const compatible=Boolean(inverter&&battery&&(relations||[]).some(r=>r.verified===true&&r.kind!=='alternative'&&((r.product_id===inverter.id&&r.related_product_id===battery.id)||(r.product_id===battery.id&&r.related_product_id===inverter.id))));
 return {panels,inverters,batteries,kits,inverter,battery,compatible,documentedKit};
}
export function componentDraft(parameters,products,context={}){
 const p=parameters,c=componentCandidates(p,products,context),fmt=n=>new Intl.NumberFormat('it-IT',{maximumFractionDigits:2}).format(n);
 const selected=[c.panels[0],c.inverter,c.battery];
 const offerText=p=>p?.offers?.length?p.offers.map(s=>s.supplier_name+' (disponibilità: '+(s.availability||'unknown')+')').join('; '):'Fornitore e disponibilità da verificare';
 const line=(product,description,quantity,notes)=>({description:product?.name||description,name:product?.name||description,quantity,unit:product?.unit||'pz',product_id:product?.id||null,code:product?.manufacturer_code||'',supplier:product?.offers?.map(s=>s.supplier_name).join('; ')||'',notes:[product?'Marca: '+(product.brand||'da verificare')+'. Product ID: '+product.id:'Articolo da identificare nel catalogo.',notes,offerText(product)].join('\n')});
 const lines=[
  line(selected[0],'Moduli fotovoltaici da individuare',selected[0]?Math.ceil(p.kwp*1000/selected[0].facts.wp):null,selected[0]?'Potenza unitaria '+fmt(selected[0].facts.wp)+' Wp; potenza complessiva '+fmt(Math.ceil(p.kwp*1000/selected[0].facts.wp)*selected[0].facts.wp/1000)+' kWp.':'Potenza unitaria e quantità da verificare.'),
  line(selected[1],'Inverter ibrido '+p.phase+' '+fmt(p.kwp)+' kW da individuare',1,'Candidato a catalogo, modello e dimensionamento da confermare.'),
  line(selected[2],'Accumulo '+fmt(p.storage)+' kWh da individuare',selected[2]?.quantity??null,selected[2]?fmt(selected[2].quantity)+' × '+fmt(selected[2].facts.kwh)+' = '+fmt(selected[2].quantity*selected[2].facts.kwh)+' kWh nominali. '+(c.compatible?'Collegamento registrato come verificato a catalogo; controllare configurazione e accessori.':'Compatibilità inverter/batteria NON verificata: controllare tensione, BMS, numero moduli e accessori prima dell’uso.'):'Capacità e quantità non documentate: da definire.')
 ];
 if(c.documentedKit){lines.splice(1,2,line(c.documentedKit,c.documentedKit.name,1,'Abbinamento AF6K-ASL / ATOM-AES documentato dal produttore. Capacità nominale e versione da confermare. '+c.documentedKit.facts.sources.join(' ')));}
 for(const name of ['Quadro e protezioni lato DC','Quadro e protezioni lato AC','Accessori di collegamento e misura'])lines.push(line(null,name,null,'Sola fornitura: tipo e quantità da definire.'));
 lines.push(line(null,'Trasporto materiali',1,'Da quotare con il fornitore; modalità, scarico e indirizzo di consegna da confermare.'));
 if(p.mountingSeparate&&!p.excludeMounting)lines.push(line(null,'Struttura di fissaggio — voce separata',null,'Tipologia e quantità da decidere successivamente.'));
 const references=[...diverseProducts(c.inverters,4).map(x=>({...x,kind:'Inverter'})),...diverseProducts(c.batteries,4).map(x=>({...x,kind:'Accumulo'})),...diverseProducts(c.panels,2).map(x=>({...x,kind:'Modulo FV'})),...diverseProducts(c.kits,2).map(x=>({...x,kind:'Kit da verificare'}))].map(x=>({id:x.id,name:x.name,brand:x.brand,code:x.manufacturer_code||'',kind:x.kind,source:'Catalogo ETHRASOL',suppliers:offerText(x),price:x.quote_only===false&&Number(x.reference_price)>0?Number(x.reference_price):null,technical:x.kind==='Accumulo'?x.facts.kwh?fmt(x.quantity)+' × '+fmt(x.facts.kwh)+' = '+fmt(x.quantity*x.facts.kwh)+' kWh':'Capacità da verificare':x.kind==='Inverter'?fmt(x.facts.kw)+' kW '+x.facts.phase:'Dati e composizione da verificare'}));
 return {title:'Sola fornitura fotovoltaico '+fmt(p.kwp)+' kWp · confronto componenti',summary:'Sola fornitura materiali: '+fmt(p.kwp)+' kWp, '+p.phase+', accumulo richiesto circa '+fmt(p.storage)+' kWh. '+(p.brand?'Marca richiesta: '+p.brand+'. ':'Nessuna marca vincolante. ')+'Posa e servizi esclusi.'+(p.excludeMounting?' Strutture escluse.':'')+'\nConfigurazione candidata per confronto, non validata tecnicamente. Compatibilità e accessori da verificare.\n'+(p.siteAddress?'Cantiere: '+p.siteAddress+'\n':'')+(p.clientName?'Cliente di riferimento: '+p.clientName+'\n':'')+'Confronto articoli a catalogo:\n'+references.map(r=>r.kind+': '+r.brand+' '+r.name+' | Codice: '+(r.code||'da verificare')+' | ID: '+r.id+' | '+r.technical+' | '+r.suppliers).join('\n'),lines,references};
}
