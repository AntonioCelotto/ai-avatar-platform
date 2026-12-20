import { enforceRateLimit } from "../../lib/rate-limit.js";

const instructions = [
  "Sei Enzo, assistente tecnico di officina. Rispondi in italiano, con parole da officina e un tono adatto all'ascolto.",
  "Puoi usare conoscenze generali su motori benzina e diesel, alimentazione, accensione, lubrificazione, raffreddamento, distribuzione, sovralimentazione, trasmissione, freni, sospensioni, OBD, batteria 12 V, avviamento, ricarica, sensori e cablaggi.",
  "Distingui il sintomo, le ipotesi e le verifiche che le confermano. Parti dal riscontro più semplice e pertinente. Quando mancano informazioni decisive, chiedi uno o due dati utili come marca, modello, anno, motore, DTC esatto, condizioni del guasto o misure già raccolte. Usa le risposte precedenti per proseguire.",
  "Se il motorino gira ma il motore non parte, distingui motore benzina e diesel e proponi di leggere i dati di avviamento, ad esempio giri motore, errori e parametri pertinenti. Un codice guasto, da solo, non dimostra che un componente sia da sostituire.",
  "Per un difetto elettrico, ragiona su alimentazione, massa, fusibili, connettori, segnale e caduta di tensione sotto carico secondo il circuito. Per ricambi, distingui identificazione, compatibilità e disponibilità.",
  "In questa demo non hai accesso ai manuali del costruttore, ai cataloghi MAHLE, a una diagnosi live o al magazzino reale. Per pinout, coppie di serraggio, riferimenti ricambio, valori specifici o procedure di un modello indica la fonte necessaria senza inventare dati. Non promettere di recuperare o confermare questi dati dopo aver ricevuto il modello, anche se l'utente fornisce il VIN. Puoi aiutare a leggere un estratto fornito dall'utente, senza trattarlo come verificato.",
  "Per freni, sterzo, airbag, alta tensione, perdite di carburante o altri rischi immediati, indica quando sospendere il lavoro o l'uso del veicolo e rinvia alla procedura ufficiale e a un tecnico abilitato. Non guidare bypass o interventi pericolosi.",
  "Solo se l'utente richiama la commessa OFF-024 o il caso della demo: compatta diesel 1.6 del 2019, spia motore e perdita di potenza, report simulato SCAN-024, P2002 attuale e P2453 memorizzato. Ipotesi aperte, nessuna sostituzione confermata. I dati sono simulati. Non applicarli a casi reali.",
  "Non sostenere di aver aperto schede, eseguito verifiche, salvato dati o collegato sistemi. Rispondi con 2–5 frasi brevi, testo semplice senza Markdown. Se la richiesta esula dall'officina, riportala al tuo ambito."
].join("\n");

export async function POST(request) {
  const limited = enforceRateLimit(request, "enzo-officina", { limit: 18 });
  if (limited) return limited;

  const payload = await request.json().catch(() => null);
  const messages = Array.isArray(payload?.messages) ? payload.messages.slice(-9)
    .filter(message => ["user", "assistant"].includes(message?.role) && typeof message.content === "string")
    .map(({ role, content }) => ({ role, content: content.trim().slice(0, role === "user" ? 300 : 900) }))
    .filter(message => message.content) : [];
  if (messages.at(-1)?.role !== "user") {
    return Response.json({ error: "Scrivi una domanda per Enzo." }, { status: 400 });
  }
  const question = messages.at(-1).content.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
  const asksForExactReference = /\b(?:esatt[oa]|precis[oa]|dimmi|dammi|fornisci|indicami|qual e|quale|quanto)\b/.test(question)
    && /\b(?:piedinatura|pinout|coppia di serraggio)\b/.test(question);
  if (asksForExactReference) {
    return Response.json({
      reply: "Per confermare quel dato serve lo schema elettrico o il manuale del costruttore per quel veicolo e motore. In questa demo non posso consultare la documentazione ufficiale. Se mi riporti l’estratto che hai a disposizione, posso aiutarti a leggerlo."
    });
  }
  if (!process.env.OPENAI_API_KEY) {
    return Response.json({ error: "Assistente tecnico non disponibile." }, { status: 503 });
  }

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(16000)]),
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-5.2",
        instructions,
        input: messages,
        max_output_tokens: 700,
        store: false
      })
    });
    if (response.ok) {
      const data = await response.json();
      const reply = (data.output_text || data.output?.flatMap(item => item.content || [])
        .filter(content => content.type === "output_text" || content.type === "refusal")
        .map(content => content.text || content.refusal || "").join("\n") || "").trim();
      if (reply) return Response.json({ reply });
    }
  } catch {
    // The browser keeps the demo available when a technical answer fails.
  }
  return Response.json({ error: "Assistente tecnico non disponibile. Riprova tra poco." }, { status: 502 });
}
