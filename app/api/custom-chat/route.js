import {portalScope,scopeInstructions} from '../../lib/ethrasol-scope.js';
import { getAvatarClientBySlug, getAvatarKnowledgeText, getEthrasolPortalKnowledge, insertUsageEvent, listUsageSummary } from "../../lib/supabase-server";
import { enforceRateLimit, requestIp } from "../../lib/rate-limit";
import { demoCupQuery, DEMO_SLUG } from "../../lib/cup-demo";
import { ETHRASOL_SLUG } from "../../lib/ethrasol-catalog.js";
import { ethrasolResponse } from "../../lib/ethrasol-chat.js";
import { proposeEthrasolDraftCommand } from "../../lib/ethrasol-draft-command.js";
import { purchaseIntake, purchaseRequirements, hasWorkingDraft } from "../../lib/ethrasol-purchase-intake.js";
import { MIA_PUBLIC_SLUG } from "../../lib/mia-public.js";
import { miaCitations, miaInstructions, miaNeedsSearch } from "../../lib/mia-public-chat.js";
import { MIA_QUOTE_FORMAT } from "../../lib/mia-quote.js";
import { limitAvatarReply, miaProgressiveReply } from "../../lib/mia-progressive.js";

import { usesProgressiveSpeech } from "../../lib/avatar-speech.js";

export const maxDuration = 60;

export async function POST(request) {
  const limited = enforceRateLimit(request, "custom-chat", { limit: 18, windowMs: 60_000 });
  if (limited) return limited;
  let payload;
  try { payload = await request.json(); } catch { return Response.json({ error: "Richiesta non valida." }, { status: 400 }); }
  const slug = String(payload?.slug || "").trim().slice(0, 80);
  if (!slug) return Response.json({ error: "Avatar non valido." }, { status: 400 });
  const avatar = await getAvatarClientBySlug(slug).catch(() => null);
  if (!avatar?.id || avatar.status !== "active") return Response.json({ error: "Avatar non disponibile." }, { status: 404 });
  if (avatar.commercial_status === "suspended") return Response.json({ error: "Servizio temporaneamente sospeso." }, { status: 402 });
  const usage = await listUsageSummary(avatar.id).catch(() => ({}));
  if (Number(usage.chat || 0) >= Number(avatar.monthly_chat_limit || 1000)) return Response.json({ error: "Limite mensile conversazioni raggiunto." }, { status: 429 });
  const messages = Array.isArray(payload.messages)
    ? payload.messages.filter((item) => item && ["user", "assistant"].includes(item.role)).slice(slug===ETHRASOL_SLUG?-40:-10).map((item) => ({ role: item.role, content: String(item.content || "").slice(0, 1800) }))
    : [];
  if (!messages.some((item) => item.role === "user" && item.content.trim())) return Response.json({ error: "Messaggio mancante." }, { status: 400 });
  let verifiedPortalScope=null;
  if(slug===ETHRASOL_SLUG&&(request.headers.get('authorization')||payload.catalogContext?.embedded)){
    try{verifiedPortalScope=await portalScope(request,payload.catalogContext?.networkId);}catch(error){return Response.json({error:error.message},{status:error.status||403,headers:{'Cache-Control':'no-store'}});}
  }
  const latestQuestion = [...messages].reverse().find((item) => item.role === "user")?.content || "";
  if (slug === ETHRASOL_SLUG) {
    if (verifiedPortalScope&&payload.catalogContext?.embedded&&payload.catalogContext?.purchaseIntake===true&&!hasWorkingDraft(payload.catalogContext)) {
      const intake=purchaseIntake(messages,payload.purchaseContext);
      if(intake)return Response.json(intake,{headers:{'Cache-Control':'no-store'}});
    }
    const proposal = proposeEthrasolDraftCommand(latestQuestion,verifiedPortalScope?payload.catalogContext:null);
    if (proposal) return Response.json(proposal,{headers:{'Cache-Control':'no-store'}});
  }
  if (!process.env.OPENAI_API_KEY) return Response.json({ error: "Motore AI non configurato." }, { status: 503 });
  const miaMode = slug === MIA_PUBLIC_SLUG ? (payload.mode === "casa" ? "casa" : "business") : null;
  const knowledge = slug===ETHRASOL_SLUG
    ? (verifiedPortalScope?await getEthrasolPortalKnowledge(avatar.id,latestQuestion).catch(()=> ''):'')
    : miaMode==="casa"?"":await getAvatarKnowledgeText(avatar.id,latestQuestion).catch(()=>"");
  // CUP demo actions are explicit, confirmed, and isolated to Giulia.
  if (slug === DEMO_SLUG) {
    const q = latestQuestion.toLocaleLowerCase("it").trim();
    const prior = [...messages].reverse().find(m => m.role === "assistant")?.content || "";
    const api = async (body) => {
      const response = await fetch(new URL("/api/cup-demo", request.url), { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({slug:DEMO_SLUG,...body}),cache:"no-store" });
      return {ok:response.ok,data:await response.json()};
    };
    const result = (reply) => Response.json({reply},{headers:{"Cache-Control":"no-store"}});
    const pending = prior.match(/CONFERMA DEMO: (.+?) \\| (.+?) \\| (.+?)\\./);
    if (/^(confermo|sì confermo|si confermo|conferma)$/i.test(q) && pending) {
      const [,service,slot] = pending;
      const res = await api({action:"book",service,slot,confirm:true}).catch(()=>null);
      if (!res?.ok) return result("Non sono riuscita a registrare la prenotazione dimostrativa. Riprova tra poco.");
      return result("Prenotazione dimostrativa confermata. Il codice è "+res.data.booking.booking_code+". Conservalo per consultare o pagare il ticket demo.");
    }
    const service = demoCupQuery({action:"availability"}).results.find(s => q.includes(s.service.toLowerCase()) || q.includes(s.doctor.toLowerCase()));
    const isBook = /prenot|fissa.*visita|voglio.*visita|vorrei.*visita/.test(q);
    if (isBook && service) {
      const slots = service.slots.filter(t=>new Date(t)>new Date());
      if(!slots.length)return result("Per questa prestazione non ci sono date future disponibili nella demo.");
      const requested=slots.find(t=>{const d=new Date(t);return q.includes(String(d.getDate())) && q.includes(String(d.getHours()).padStart(2,"0"));});
      const slot=requested||slots[0];
      const label=new Intl.DateTimeFormat("it-IT",{timeZone:"Europe/Rome",day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"}).format(new Date(slot));
      return result("Per "+service.service+" con "+service.doctor+" propongo il "+label+". CONFERMA DEMO: "+service.service+" | "+slot+" | "+service.doctor+". Se vuoi registrare questa prenotazione fittizia, rispondi: confermo.");
    }
    const code=latestQuestion.toUpperCase().match(/DEMO-[A-F0-9]{24}/)?.[0];
    if(code){
      const u=new URL("/api/cup-demo",request.url);u.searchParams.set("slug",DEMO_SLUG);u.searchParams.set("action","booking");u.searchParams.set("code",code);
      const check=await fetch(u,{cache:"no-store"}).then(async r=>({ok:r.ok,data:await r.json()})).catch(()=>null);
      if(!check?.ok)return result("Non trovo questa prenotazione dimostrativa. Verifica il codice.");
      const booking=check.data.booking;
      if(/pag|ticket/.test(q)){
        if(/confermo|procedi/.test(q)){
          const pay=await api({action:"pay",code,confirm:true}).catch(()=>null);
          return result(pay?.ok?"Pagamento del ticket simulato completato, senza alcun addebito reale.":"Non riesco a completare il pagamento dimostrativo.");
        }
        return result("Il ticket dimostrativo è di "+Number(booking.ticket_amount).toFixed(2).replace(".",",")+" euro. Per simulare il pagamento senza addebiti, scrivi: confermo pagamento "+code+".");
      }
      if(/annull|cancell/.test(q)){
        if(/confermo/.test(q)){
          const cancelled=await api({action:"cancel",code,confirm:true}).catch(()=>null);
          return result(cancelled?.ok?"Prenotazione dimostrativa annullata.":"Non riesco ad annullare la prenotazione demo.");
        }
        return result("Per annullare la prenotazione fittizia, scrivi: confermo annullamento "+code+".");
      }
      return result("Ho trovato la prenotazione demo per "+booking.service_id+". Stato: "+(booking.booking_status==="confirmed"?"confermata":"annullata")+". Ticket: "+(booking.ticket_status==="paid_demo"?"pagato nella simulazione":"da pagare nella simulazione")+".");
    }
  }
  const cupContext = slug === DEMO_SLUG ? JSON.stringify({ services: demoCupQuery({action:"services"}), availability: demoCupQuery({action:"availability"}), directions: demoCupQuery({action:"directions"}), tickets: demoCupQuery({action:"ticket"}) }) : "";
  const wantsQuote = miaMode === "business" && payload.mode === "business";
  const miaWebSearch = miaMode === "casa" && miaNeedsSearch(latestQuestion, messages);
  const progressive = Boolean(usesProgressiveSpeech(avatar) && payload.progressive === true && !miaWebSearch);
  const instructions = miaMode ? miaInstructions(miaMode, knowledge || String(avatar.notes || "").slice(0, 1200), miaWebSearch) : [
    `Sei ${String(avatar.spoken_avatar_name || avatar.avatar_name).slice(0, 50)}, assistente digitale di ${String(avatar.company_name).slice(0, 120)}.`,
    `Ruolo: ${String(avatar.personality?.role || "assistente digitale").slice(0, 500)}.`,
    `Tono: ${String(avatar.personality?.tone || "naturale e professionale").slice(0, 500)}.`,
    `Conoscenza aziendale verificata:\n${knowledge || String(avatar.notes || "").slice(0, 1200)}`,
    "Rispondi in italiano in 2 o 3 frasi complete, chiare e naturali, senza Markdown. Mantieni ogni risposta entro 350 caratteri, così l’avatar può pronunciarla interamente. Non interrompere mai una frase.",
    "Usa solo i fatti della conoscenza di questo avatar. Non utilizzare dati di altri clienti.",
    "Non inventare prezzi, orari, indirizzi, disponibilità o servizi. Se il dato manca, proponi il contatto con l’azienda.",
    ...(cupContext ? [`CUP DIMOSTRATIVO (DATI TOTALMENTE FITTIZI, API INTERNA): ${cupContext}`, "Per domande su CUP, visite, dottori, ambulatori e ticket usa soltanto i dati demo sopra. Specifica chiaramente che si tratta di una dimostrazione. Puoi guidare le prenotazioni demo; la conferma e il pagamento simulato richiedono comandi espliciti e un codice. Non dichiarare mai operazioni eseguite senza la risposta del sistema. Puoi mostrare l’importo del ticket ma non richiedere carte, dati sanitari o codici fiscali. Per prevenzione offri informazioni generali, non diagnosi né indicazioni cliniche personalizzate."] : [])
  ].join("\n");
  try {
    let data, presentation = null, quote = null;
    const recordUsage = (reply) => insertUsageEvent({ clientId: avatar.id, eventType: "chat", units: 1, metadata: { ip: requestIp(request), inputCharacters: messages.at(-1)?.content?.length || 0, outputCharacters: reply.length } }).catch(() => {});
    if (slug === ETHRASOL_SLUG) {
      ({data, presentation} = await ethrasolResponse({messages,catalogSession:verifiedPortalScope?request.headers.get('authorization'):null,instructions:scopeInstructions(verifiedPortalScope),knowledge,context:{...payload.catalogContext,portalScope:verifiedPortalScope,purchaseRequirements:purchaseRequirements(messages,payload.purchaseContext)}}));
    } else {
      const response = await fetch("https://api.openai.com/v1/responses", { method: "POST", ...(progressive ? { signal: request.signal } : {}), headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-5.2",
        instructions: wantsQuote ? instructions + "\nCompila reply con la risposta da pronunciare. Per una richiesta commerciale, compila quote con un breve riepilogo autonomo da mandare ad Antonio, usando settore, obiettivo, canale, integrazioni e tempi effettivamente citati. Se un dato manca, omettilo. Evita prezzi non verificati, impegni e recapiti privati. Usa null per saluti e domande generiche senza un progetto concreto." : instructions,
        input: messages,
        ...(wantsQuote ? { text: { format: MIA_QUOTE_FORMAT } } : {}),
        ...(miaMode ? { store: false } : {}),
        ...(progressive ? { stream: true } : {}),
        ...(miaWebSearch ? { tools: [{ type: "web_search" }], max_tool_calls: 3 } : {})
      }) });
      if (!response.ok) return Response.json({ error: "Risposta AI non disponibile." }, { status: 502 });
      if (progressive && response.body) return miaProgressiveReply(response.body, { business: wantsQuote, limitReply: !miaMode, onComplete: recordUsage });
      data = await response.json();
    }
    const citations = miaMode === "casa" ? miaCitations(data) : [];
    let outputText = String(data.output_text || data.output?.flatMap((item) => item.content || []).map((item) => item.text || "").join("") || "").trim();
    if (wantsQuote) {
      try {
        const response = JSON.parse(outputText);
        if (typeof response.reply === "string") {
          outputText = response.reply;
          quote = typeof response.quote === "string" ? response.quote.replace(/\*\*|__|`/g, "").trim().slice(0, 1250) : null;
        }
      } catch {
        if (outputText.startsWith("{")) return Response.json({ error: "Risposta AI incompleta." }, { status: 502 });
      }
    }
    const cleanText = outputText.replace(/\*\*|__|`/g, "").trim();
    const rawReply = citations.length
      ? cleanText.replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g, "$1")
      : cleanText;
    const reply = miaMode ? rawReply : limitAvatarReply(rawReply);
    if (!reply) return Response.json({ error: "Risposta AI vuota." }, { status: 502 });
    recordUsage(reply);
    return Response.json({ reply, ...(presentation ? {presentation} : {}), ...(citations.length ? { citations } : {}), ...(quote ? { quote } : {}) }, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ error: "Connessione AI non disponibile." }, { status: 502 }); }
}

