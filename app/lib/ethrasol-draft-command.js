const units = { pz: 'pz', pezzo: 'pz', pezzi: 'pz', m: 'm', metro: 'm', metri: 'm', mq: 'm²', 'm²': 'm²', kg: 'kg', kit: 'kit', lotto: 'lotto', lotti: 'lotto' };
const quantity = value => Number(value.replace(',', '.'));

export function readEthrasolDraftCommand(question) {
  const text = String(question||'').trim();
  if(/^(?:salva|salvare|salvami)(?:\s+la)?\s+bozza[.!]?$/i.test(text))return {type:'action',action:'save'};
  if(/^(?:genera|crea|scarica|prepara|fammi)(?:\s+il|\s+un)?\s+pdf(?:\s+preliminare)?(?:\s+senza prezzi)?[.!]?$/i.test(text))return {type:'action',action:'pdf'};
  const contact=text.match(/^(?:imposta|modifica|aggiorna|scrivi|compila)\s+(?:il\s+|la\s+|l[’'])?(titolo|cliente|destinatario(?: della merce)?|(?:indirizzo di )?consegna|cantiere|intestatario fattura|indirizzo (?:di )?fatturazione|partita iva|codice fiscale|(?:codice )?sdi|pec|email fatturazione)\s*[:–-]\s*(.+)$/is);
  if(contact){const label=contact[1].toLowerCase(),type=label==='titolo'?'title':label==='cliente'?'client':label.startsWith('destinatario')?'recipient':label.includes('consegna')?'delivery':label==='cantiere'?'site':label==='intestatario fattura'?'billing_name':label.includes('indirizzo')?'billing_address':/iva|fiscale/.test(label)?'tax_id':/sdi/.test(label)?'sdi':'billing_email';return {type,[type]:contact[2].trim()};}
  const field=text.match(/^(?:imposta|modifica|aggiorna|scrivi|compila)\s+(?:la\s+|le\s+)?(descrizione|note)\s+(?:della\s+)?riga\s+(\d{1,2})\s*[:–-]\s*(.*)$/is);
  if(field){const type=field[1].toLowerCase()==='note'?'notes':'description';return {type,row:Number(field[2]),[type]:field[3].trim()};}
  const unknown=text.match(/^(?:aggiungi|inserisci)\s+(?:una\s+)?(?:voce\s+libera\s+)?(?:con\s+)?quantit[aà]\s+da\s+(?:definire|verificare)\s*[:–-]\s*(.+)$/is);
  if(unknown)return {type:'add',quantity:null,unit:'pz',description:unknown[1].trim()};
  const matchQuantity = text.match(/^(?:modifica|imposta|cambia|porta)(?:\s+la)?\s+(?:quantit[aà]\s+(?:della\s+)?)?riga\s+(\d{1,2})\s+(?:a\s+|quantit[aà]\s+)(\d+(?:[.,]\d{1,3})?)(?:\s+(?:pz|pezzi?))?[.!]?$/i);
  if (matchQuantity) return {type:'quantity',row:Number(matchQuantity[1]),quantity:quantity(matchQuantity[2])};
  const matchRemove = text.match(/^(?:rimuovi|elimina|togli|cancella)(?:\s+la)?\s+riga\s+(\d{1,2})[.!]?$/i);
  if (matchRemove) return {type:'remove',row:Number(matchRemove[1])};
  const matchFree = text.match(/^(?:aggiungi|inserisci)\s+(?:una\s+)?voce\s+libera\s+(\d+(?:[.,]\d{1,3})?)\s*(pz|pezzi?|m²|mq|metri?|m|kg|kit|lotti?)?\s*[:–-]\s*(.+)$/i);
  if (matchFree) return {type:'add',quantity:quantity(matchFree[1]),unit:units[matchFree[2]?.toLowerCase()]||'pz',description:matchFree[3].trim()};
  const matchSummary = text.match(/^(?:imposta|scrivi|aggiorna|compila)\s+(?:il\s+)?(?:riepilogo|esigenze)\s*[:–-]\s*(.+)$/is);
  if (matchSummary) return {type:'summary',summary:matchSummary[1].trim()};
  return null;
}

export function proposeEthrasolDraftCommand(question, context) {
  const command = readEthrasolDraftCommand(question);
  if (!command) return null;
  if (context?.embedded !== true || !/^[a-f0-9-]{36}$/i.test(context?.draftRevision||''))
    return {reply:'Apri Esmeralda dal gestionale ETHRASOL per modificare una bozza.'};
  if (context.draftEditable !== true)
    return {reply:'La richiesta è già registrata. Apri una nuova bozza per preparare altre modifiche.'};
  if(['title','client','recipient','delivery','site','billing_name','billing_address','tax_id','sdi','billing_email'].includes(command.type)&&command[command.type].length>(command.type==='title'?200:500))return {reply:'Il dato indicato è troppo lungo.'};
  const count = Array.isArray(context.draftItems) ? Math.min(context.draftItems.length,40) : 0;
  if (['remove','quantity','description','notes'].includes(command.type) && (command.row < 1 || command.row > count))
    return {reply:'Quella riga non è presente nella bozza. Apri il computo per leggere i numeri delle righe.'};
  if (command.type === 'add' && (count >= 40 || !command.description || command.description.length > 1000))
    return {reply:'Controlla la descrizione della voce e il limite di 40 righe della bozza.'};
  if (command.type==='summary'&&(!command.summary||command.summary.length>1800))
    return {reply:'Scrivi un riepilogo di massimo 1800 caratteri.'};
  if (['add','quantity'].includes(command.type) && command.quantity!==null&&(!Number.isFinite(command.quantity) || command.quantity <= 0 || command.quantity > 1000000))
    return {reply:'La quantità deve essere maggiore di zero e non può superare un milione.'};
  return {
    reply:'Applico la richiesta alla bozza aperta e verifico il risultato nel gestionale.',
    presentation:command.type==='action'?{type:'draft_action',revision:context.draftRevision,action:command.action}:{type:'draft_change',revision:context.draftRevision,command}
  };
}
