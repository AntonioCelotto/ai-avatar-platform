// SpeechRecognition results are cumulative. Consume only new final results.
export function createEsmeraldaTranscriptReader(){
 let previous='';
 return event=>{
  const results=event?.results;if(!results?.length)return '';
  const start=Number.isInteger(event.resultIndex)&&event.resultIndex>=0?event.resultIndex:results.length-1;
  const entries=[];
  for(let i=start;i<results.length;i++)if(results[i]?.isFinal!==false){const text=String(results[i]?.[0]?.transcript||'').trim();if(text)entries.push({i,text});}
  if(!entries.length)return '';
  const signature=JSON.stringify(entries);if(signature===previous)return '';previous=signature;
  return entries.map(x=>x.text).join(' ');
 };
}
export function esmeraldaMicrophoneError(code){
 if(['not-allowed','service-not-allowed'].includes(code))return {stop:true,message:'Consenti il microfono al browser e ricarica il gestionale. Puoi continuare scrivendo.'};
 if(code==='audio-capture')return {stop:true,message:'Microfono non disponibile o già occupato. Controlla il dispositivo e riprova.'};
 if(code==='network')return {stop:true,message:'Servizio di riconoscimento vocale non raggiungibile. Riprova il microfono oppure scrivi.'};
 return {stop:false,message:code==='no-speech'?'Non ho sentito parole. Rimango in ascolto.':String(code||'Riprova il microfono.')};
}
