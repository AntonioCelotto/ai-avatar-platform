// Manufacturer evidence checked on 2026-12-22. This is document review, not site design approval.
const asl='https://afore.it/wp-content/uploads/2026/07/AF-XK-ASL-ATOM-AES-.pdf';
const wall='https://afore.it/wp-content/uploads/2026/07/AF512100-LVLVH.pdf';
const sineng='https://en.si-neng.com/products/energy-storage/hybrid/8';
const ingeteam='https://www.ingeteam.com/Portals/0/Catalogo/Producto/Documento/PRD_4411_Archivo_03-12-ss-1playtlm-in.pdf';
const key=value=>String(value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
export function manufacturerFacts(product){
 const code=key(product?.manufacturer_code||product?.code),brand=key(product?.brand);
 if(brand.startsWith('AFORE')){
  if(['AF512100LV','AF512100LVH'].includes(code))return {family:'batteries',kwh:5.12,voltage:'bassa',batteryMin:44.8,batteryMax:57.6,batteryNominal:51.2,maxParallel:15,sources:[wall]};
  if(code==='AF6KASL')return {family:'inverters',phase:'monofase',hybrid:true,kw:6,voltage:'bassa',batteryMin:40,batteryMax:60,sources:[asl]};
  if(/^AF6KASL(?:[123])?ATOMAES512KWH$/.test(code)){
   const modules=Number(code.match(/^AF6KASL([123])/)?.[1]||1);
   return {family:'all_in_one',phase:'monofase',hybrid:true,kw:6,kwh:modules*5.12,modules,documentedKit:true,sources:[asl],note:'Abbinamento AF6K-ASL / ATOM-AES documentato; capacità nominale da confermare sulla versione fornita. AF512100-LV è una batteria diversa.'};
  }
 }
 if(brand==='SINENG'&&['SN60HSWIFI','SN60HS'].includes(code))return {family:'inverters',phase:'monofase',hybrid:true,kw:6,voltage:'alta',batteryMin:85,batteryMax:460,sources:[sineng]};
 if(brand==='INGETEAM'&&code==='INGECON6TLM')return {family:'inverters',phase:'monofase',hybrid:true,kw:6,ambiguousModel:true,sources:[ingeteam],note:'Il codice abbreviato non identifica la versione completa. Verificare che sia SUN STORAGE 1Play TL M e la lista ufficiale di batterie ammesse; non basta la stessa tensione.'};
 return null;
}
export function voltageMatch(inverter,battery){
 if([inverter?.batteryMin,inverter?.batteryMax,battery?.batteryMin,battery?.batteryMax].every(Number.isFinite))return battery.batteryMin>=inverter.batteryMin&&battery.batteryMax<=inverter.batteryMax;
 return null;
}
export function reviewPvDraft(lines,products){
 const linked=(lines||[]).map(line=>({line,product:products.find(p=>p.id===(line.product_id||line.productId)&&p.active!==false)}));
 const known=linked.filter(x=>x.product&&x.line.code===x.product.manufacturer_code).map(x=>({...x,facts:manufacturerFacts(x.product)}));
 const inverters=known.filter(x=>x.facts?.family==='inverters'),batteries=known.filter(x=>x.facts?.family==='batteries'),kits=known.filter(x=>x.facts?.documentedKit);
 const notes=[],sources=[...new Set(known.flatMap(x=>x.facts?.sources||[]))];
 let state='unverified';
 if(kits.length){state='documented_kit';notes.push('Composizione del kit all-in-one documentata dal produttore. Versione, capacità nominale effettiva, accessori e progetto del sito restano da confermare.');if(inverters.length||batteries.length)notes.push('Gli ulteriori inverter o accumulatori separati non sono inclusi nella verifica del kit.');}
 for(const i of inverters){
  if(i.facts.ambiguousModel)notes.push(i.facts.note);
  for(const b of batteries){
   if(voltageMatch(i.facts,b.facts)===false){state='incompatible';notes.push(i.product.manufacturer_code+' e '+b.product.manufacturer_code+': intervalli di tensione batteria non compatibili; non collegare i moduli in serie per aggirare il limite. Scegliere un sistema documentato.');}
   else notes.push(i.product.manufacturer_code+' / '+b.product.manufacturer_code+': compatibilità BMS e configurazione non comprovate da una lista ufficiale; la tensione da sola non basta.');
   if(b.line.quantity>b.facts.maxParallel){state='incompatible';notes.push('Numero di moduli oltre il massimo documentato per '+b.product.manufacturer_code+'.');}
  }
 }
 if(!notes.length)notes.push('Compatibilità dei componenti non verificata: occorrono modello esatto, documentazione del produttore e verifica del tecnico.');
 const incomplete=(lines||[]).filter(l=>!l.code||l.quantity==null).length;
 const missing=['Schema elettrico, configurazione delle stringhe e distanze dei collegamenti','Sezioni e lunghezze cavi, collegamenti di terra, protezioni e misuratore/BMS eventualmente inclusi','Disponibilità del fornitore e trasporto da quotare'];
 if(incomplete)missing.unshift(incomplete+' righe con codice o quantità da completare');
 return {state,notes:[...new Set(notes)].slice(0,6),sources:sources.slice(0,6),missing,checkedOn:'2026-12-22'};
}
export function reviewSummary(summary,review){
 const parts=String(summary||'').split('Confronto articoli a catalogo:');
 const body=parts.shift().split('\n').filter(l=>!/^Verifica documentale FV:|^Fonti tecniche FV:|^Dati per il tecnico:/.test(l)).join('\n').trim();
 const block=['Verifica documentale FV: '+review.notes.join(' '),'Fonti tecniche FV: '+(review.sources.join(' · ')||'da acquisire'),'Dati per il tecnico: '+review.missing.join('; ')].join('\n');
 return [body,block,...(parts.length?['Confronto articoli a catalogo:'+parts.join('Confronto articoli a catalogo:')]:[])].filter(Boolean).join('\n').slice(0,10000);
}
export function accessoryCandidates(products,suppliers=[]){
 const groups=[['Quadro AC',/quadro|combiner/i,/\bAC\b|\bCA\b/i],['Quadro DC',/quadro|combiner/i,/\bDC\b|\bCC\b/i],['Cavi e collegamenti',/cavo|cavi|cablagg|connettor/i,null],['Misura e gestione accumulo',/meter|misurator|\bCT\b|\bBMS\b/i,null]];
 return groups.map(([label,type,side])=>({label,products:products.filter(p=>p.active!==false&&type.test(p.name+' '+p.subcategory)&&(!side||side.test(p.name))).slice(0,4).map(p=>({id:p.id,name:p.name,code:p.manufacturer_code||'',brand:p.brand||'',suppliers:[...new Set(suppliers.filter(s=>s.product_id===p.id).map(s=>s.supplier_name))].join('; ')}))}));
}
