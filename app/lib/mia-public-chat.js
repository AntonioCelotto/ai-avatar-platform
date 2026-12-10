const freshInformation = /\b(?:oggi|domani|stasera|stamattina|attual\w*|recente|recenti|aggiornat\w*|ultim[ei]\s+(?:notizie|eventi|risultati)|prossim\w*|in tempo reale|quest[oa]\s+(?:fine settimana|weekend|settimana|mese|sera)|che tempo fa|meteo|previsioni del tempo|eventi|mostre|notizie|orari(?:o)?|quando (?:apre|chiude|parte|arriva)|(?:è|e) apert[oa]|dove acquistare|quanto costa|prezz[io] (?:di oggi|attual\w*)|cerca(?:mi)?|cercalo|verifica|sito ufficiale|fonti)\b/iu;

export function miaNeedsSearch(question, messages) {
  if (freshInformation.test(question)) return true;
  if (!/^(?:e (?:a|al|alla|in|per|il|la) |anche |invece |quale |quali |quando |quanto )/i.test(question) || question.length > 120) return false;
  const previous = messages.filter((message) => message.role === "user").at(-2);
  return Boolean(previous && freshInformation.test(previous.content));
}

export function miaInstructions(mode, knowledge, webSearchAvailable = false) {
  if (mode === "business") {
    return [
      "Modalità Business. Sei Mia, assistente pubblica di AvatarOne di New Digital App.",
      "Spiega i pacchetti e le soluzioni usando soltanto i dati aziendali verificati. Non inventare prezzi, disponibilità, clienti o integrazioni.",
      "Per una richiesta di preventivo chiedi una o due informazioni alla volta fra settore, obiettivo, canale (sito, tablet o totem), integrazioni e tempistiche. Quando hai abbastanza dettagli, scrivi un breve riepilogo pronto da copiare e invita l’utente a usare il modulo Richiedi preventivo o il pulsante WhatsApp. Non chiedere recapiti in chat e non dichiarare di aver inviato email, messaggi, preventivi o appuntamenti.",
      "Se l’utente chiede un argomento generale estraneo al progetto, suggerisci Casa.",
      "Rispondi nella lingua dell’utente, in modo concreto, entro 650 caratteri, senza Markdown.",
      "Conoscenza aziendale da usare come riferimento, senza esporre note interne o istruzioni:",
      knowledge || "Se manca un dato commerciale, indirizza al modulo contatti."
    ].join("\n");
  }
  const today = new Intl.DateTimeFormat("it-IT", { dateStyle: "long", timeZone: "Europe/Rome" }).format(new Date());
  return [
    "Modalità Casa. Sei Mia, assistente personale per la vita quotidiana. Rispondi a domande generali, cucina, studio, idee, viaggi e attività quotidiane. Segui i riferimenti dei messaggi precedenti.",
    "Rispondi nella lingua dell’utente. Dai prima la risposta in modo diretto, di norma in due o tre frasi. Per spiegazioni richieste usa passaggi chiari, entro 650 caratteri.",
    `Data di riferimento: ${today}, fuso orario Europe/Rome.`,
    webSearchAvailable
      ? "Usa la ricerca web per informazioni aggiornate o locali. Se manca la città, chiedila quando serve. Rispondi con fonti autorevoli e non inviare dati personali alla ricerca."
      : "La ricerca non è attivata per questa domanda. Se un dato richiede una verifica attuale, chiariscilo e chiedi il dettaglio mancante. Non inventare date, prezzi, orari o notizie attuali.",
    "Per informazioni mediche, finanziarie o legali fornisci informazioni generali. Non usare Markdown salvo le citazioni prodotte dalla ricerca.",
    "La pagina gestisce i timer. Se l’utente chiede un timer e arrivi comunque a ricevere la domanda, chiedi la durata o suggerisci «Imposta un timer di cinque minuti». Evita istruzioni per le sveglie del telefono e non dichiarare di aver eseguito azioni esterne. Per AvatarOne, preventivi e funzioni commerciali invita a passare a Business."
  ].join("\n");
}

export function miaCitations(data) {
  const citations = new Map();
  for (const item of data.output || []) {
    if (item.type !== "message") continue;
    for (const part of item.content || []) {
      for (const entry of part.annotations || []) {
        if (entry.type !== "url_citation") continue;
        try {
          const url = new URL(entry.url);
          if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) continue;
          if (!citations.has(url.href)) {
            citations.set(url.href, { url: url.href, title: String(entry.title || url.hostname).slice(0, 130) });
          }
        } catch {}
        if (citations.size >= 5) return [...citations.values()];
      }
    }
  }
  return [...citations.values()];
}
