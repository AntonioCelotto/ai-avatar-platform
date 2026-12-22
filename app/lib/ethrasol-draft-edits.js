const contactTypes=['client','recipient','delivery','billing_name','billing_address','tax_id','sdi','billing_email'];
const units=['pz','m','m²','kg','kit','lotto'];
const rowTypes=['quantity','remove','description','notes','unit'];
export function numberedDraftItems(items){
 return (Array.isArray(items)?items:[]).slice(0,40).map((item,index)=>({row:index+1,description:String(item?.description||'').slice(0,300),quantity:item?.quantity??null,unit:String(item?.unit||'pz').slice(0,30),notes:String(item?.notes||'').slice(0,300)}));
}
// Validate the full sequential batch against the exact host snapshot before emitting an action.
export function prepareDraftEdits(changes,items){
 if(!Array.isArray(changes)||!changes.length||changes.length>40)throw Error('Indica da 1 a 40 modifiche.');
 let count=Array.isArray(items)?items.length:0;
 return changes.map(c=>{
  if(!c||!['quantity','remove','add','description','notes','summary','title','site','unit',...contactTypes].includes(c.type))throw Error('Modifica non disponibile.');
  if(rowTypes.includes(c.type)&&(!Number.isInteger(c.row)||c.row<1||c.row>count))
   throw Error(count===0?'La bozza è vuota: aggiungi le righe prima di modificarle.':'Usa soltanto i numeri delle righe esistenti, da 1 a '+count+'. Nessuna modifica applicata.');
  if(['quantity','add'].includes(c.type)&&c.quantity!==null&&(!Number.isFinite(c.quantity)||c.quantity<=0||c.quantity>1000000))throw Error('Quantità non valida. Usa null soltanto se resta da definire.');
  const command={type:c.type};
  if(rowTypes.includes(c.type))command.row=c.row;
  if(['quantity','add'].includes(c.type))command.quantity=c.quantity;
  if(c.type==='add'){
   if(count>=40||typeof c.text!=='string'||!c.text.trim()||c.text.length>1000||!units.includes(c.unit||'pz'))throw Error('Controlla la voce da aggiungere e il limite delle righe.');
   command.description=c.text.trim();command.unit=c.unit||'pz';count++;
  }else if(c.type==='remove')count--;
  else if(['description','notes','summary','title','site','unit',...contactTypes].includes(c.type)){
   const max=c.type==='summary'?10000:c.type==='title'?200:c.type==='site'||contactTypes.includes(c.type)?500:1000;
   if(typeof c.text!=='string'||(!c.text.trim()&&c.type!=='notes')||c.text.length>max||c.type==='unit'&&!units.includes(c.text))throw Error('Testo della modifica non valido.');
   command[c.type]=c.text.trim();
  }
  return command;
 });
}
