const decimal=text=>Number(text.replace(',','.'));
export function purchaseIntake(messages){
 const user=messages.filter(item=>item.role==='user').map(item=>item.content);
 const last=user.at(-1)||'';
 const context=user.slice(-10).join('\n');
 if(!/(?:sola\s+fornitura|solo\s+(?:la\s+fornitura|(?:i\s+)?materiali)|acquist\w*\s+(?:i\s+)?materiali|senza\s+(?:la\s+)?posa)/i.test(context)||
    !/fotovoltaic|\bkWp\b/i.test(context))return null;
 if(!/(?:fornitura|acquist|materiali|monofase|trifase|afore|nessuna preferenza|kwp|kwh|distinta|bozza|computo|preventivo)/i.test(last))return null;
 const read=(re)=>{const values=[...context.matchAll(re)];return values.length?decimal(values.at(-1)[1]):null;};
 const kwp=read(/(\d{1,2}(?:[.,]\d+)?)\s*kWp\b/gi);
 const storage=read(/(\d{1,3}(?:[.,]\d+)?)\s*kWh\b/gi);
 if(!kwp||!storage||kwp>100||storage>300)return null;
 const phase=[...context.matchAll(/\b(monofase|trifase)\b/gi)].at(-1)?.[1]?.toLowerCase();
 if(!phase)return {reply:'Ho registrato la sola fornitura fotovoltaica. Per restringere i prodotti mi serve un solo dato: l’impianto è monofase o trifase?'};
 const brand=/\bafore\b/i.test(context)&&!/nessuna preferenza/i.test(last)?'AFORE':'';
 return {reply:'Ho raccolto i requisiti per Acquisti e prodotti. Ti apro la distinta da rivedere e salvare. I componenti e gli importi da confermare sono segnalati nella bozza.',
  presentation:{type:'purchase_intake',parameters:{kwp,storage,phase,brand,excludeMounting:/senza[^.\n]{0,40}struttur|escludi[^.\n]{0,40}struttur/i.test(context),excludeInstallation:true}}};
}
