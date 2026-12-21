import {sheetInput,sheetSchema,sheetInstructions,verifiedSheetResult} from './ethrasol-service-sheet.js';
export function createServiceSheetPost({authenticateEthrasol,portalScope,enforceRateLimit,getAvatarClientBySlug,listUsageSummary,insertUsageEvent,ETHRASOL_SLUG,fetch=globalThis.fetch,apiKey=()=>process.env.OPENAI_API_KEY,modelName=()=>process.env.OPENAI_MODEL||'gpt-5.2'}){
return async function POST(request){
 const limited=enforceRateLimit(request,'ethrasol-service-sheet',{limit:8,windowMs:60000});if(limited)return limited;
 try{
  const userId=await authenticateEthrasol(request),scope=await portalScope(request);
  if(Number(request.headers.get('content-length'))>650000)return Response.json({error:'Documento troppo grande.'},{status:413});
  const raw=await request.text();if(raw.length>650000)return Response.json({error:'Documento troppo grande.'},{status:413});
  let payload;try{payload=JSON.parse(raw);}catch{return Response.json({error:'Richiesta non valida.'},{status:400});}
  if(!scope.services.includes(payload.service)||!['terreni','fotovoltaico','altri_interventi','cer','cessione_impianti','efficientamento','immobiliari','tetti'].includes(payload.service))return Response.json({error:'Servizio non disponibile.'},{status:403});
  const modelResponse=await fetch('https://ethrasol.it/api/rev26-word?service='+encodeURIComponent(payload.service),{headers:{Authorization:request.headers.get('authorization')},cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!modelResponse.ok)return Response.json({error:'Modello non disponibile per questo account.'},{status:403});
  const {model}=await modelResponse.json(),input=sheetInput(payload,model);
  const avatar=await getAvatarClientBySlug(ETHRASOL_SLUG);
  if(!avatar||avatar.status!=='active'||avatar.commercial_status==='suspended')return Response.json({error:'Esmeralda non disponibile.'},{status:503});
  const usage=await listUsageSummary(avatar.id);
  if(Number(usage.chat||0)>=Number(avatar.monthly_chat_limit||1000))return Response.json({error:'Limite mensile raggiunto.'},{status:429});
  if(!apiKey())return Response.json({error:'Analisi non configurata.'},{status:503});
  const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:`Bearer ${apiKey()}`,'Content-Type':'application/json'},body:JSON.stringify({model:modelName(),store:false,instructions:sheetInstructions,input:JSON.stringify({service:payload.service,...input}),text:{format:{type:'json_schema',name:'ethrasol_service_sheet',strict:true,schema:sheetSchema}}}),signal:AbortSignal.timeout(45000)});
  if(!response.ok)return Response.json({error:'Analisi non disponibile. Riprova tra poco.'},{status:502});
  const data=await response.json();if(data.status==='incomplete')return Response.json({error:'Documento troppo complesso: carica una sezione più breve.'},{status:422});
  const text=data.output_text||data.output?.flatMap(x=>x.content||[]).map(x=>x.text||'').join('');
  const result=verifiedSheetResult(JSON.parse(text),input);
  await insertUsageEvent({clientId:avatar.id,eventType:'chat',units:1,metadata:{source:'ethrasol-service-sheet',userId,fields:result.suggestions.length}});
  return Response.json(result,{headers:{'Cache-Control':'no-store'}});
 }catch(error){return Response.json({error:error.status?error.message:'Non riesco a leggere il documento. Riprova o carica una sezione più breve.'},{status:error.status||502,headers:{'Cache-Control':'no-store'}});}
};
}