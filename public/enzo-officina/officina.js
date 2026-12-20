const statusInitial = "Da diagnosticare";
const statusPlanned = "Verifica pianificata";
const views = {
  job: {
    source: "Accettazione / gestionale officina · dati demo",
    title: "Commessa OFF-024",
    reply: "La commessa zero ventiquattro riguarda una compatta diesel. Il cliente segnala spia motore e perdita di potenza. Ho aperto la scheda con il report di scansione associato.",
    fields: [
      ["Veicolo", "Compatta diesel 1.6, anno 2019 · veicolo dimostrativo"],
      ["Segnalazione", "Spia motore accesa e perdita di potenza"],
      ["Report associato", "SCAN-024 · centralina motore"],
      ["Stato", () => jobStatus]
    ]
  },
  diagnosis: {
    source: "Strumento di diagnosi · report demo SCAN-024",
    title: "Dati rilevati e ipotesi",
    reply: "Il report mostra un codice attuale sul filtro antiparticolato e uno memorizzato sul segnale del sensore di pressione differenziale. Confronterei i due indizi prima di decidere quale componente controllare.",
    fields: [
      ["P2002 · attuale", "Efficienza del filtro antiparticolato sotto soglia"],
      ["P2453 · memorizzato", "Segnale del sensore di pressione differenziale fuori dall’intervallo atteso"],
      ["Ipotesi", "Circuito di misura della pressione o anomalia del filtro. Il report da solo lascia aperta la causa."],
      ["Dati mancanti", "Parametri in tempo reale, condizioni di comparsa e storico interventi."]
    ]
  },
  proposal: {
    source: "Diagnosi e gestionale officina · flusso demo",
    title: "Proposta di verifica",
    reply: "Prima di proporre un ricambio, raccoglierei i parametri mancanti e farei controllare il circuito di misura da un tecnico, seguendo la procedura del costruttore. Puoi registrare questa verifica nella commessa demo.",
    fields: [
      ["1. Completare il quadro", "Associare alla commessa i parametri in tempo reale e le condizioni di comparsa dei codici."],
      ["2. Far verificare l’ipotesi", "Chiedere al tecnico di confrontare i dati del circuito di misura con la documentazione del veicolo."],
      ["3. Decidere l’intervento", "Registrare l’esito e confermare la compatibilità a catalogo prima di proporre un ricambio."],
      ["Stato", () => jobStatus]
    ]
  },
  parts: {
    source: "Catalogo ricambi e magazzino · dati demo",
    title: "Ricambio candidato",
    reply: "Ho trovato un sensore differenziale dimostrativo con due pezzi a magazzino. È un candidato da verificare: servono l’esito della diagnosi e il riferimento originale del veicolo per confermare la compatibilità.",
    fields: [
      ["Articolo", "DEMO-SENS-024 · sensore di pressione differenziale"],
      ["Disponibilità simulata", "2 pezzi · magazzino demo"],
      ["Compatibilità", "Da verificare su VIN, motorizzazione e riferimento originale. Nessun ordine creato."],
      ["Lotto associato", "LOT-DEMO-241 · consultabile in Scheda e lotto"]
    ]
  },
  document: {
    source: "Documentale e tracciabilità qualità · dati demo",
    title: "Scheda e tracciabilità del ricambio",
    reply: "Ho aperto la scheda del ricambio. La revisione demo è la tre e il lotto risulta accettato nel controllo qualità simulato. La verifica di compatibilità con il veicolo resta da fare.",
    fields: [
      ["Documento e revisione", "DOC-DEMO-024 · revisione 03"],
      ["Componente", "DEMO-SENS-024 · sensore di pressione differenziale"],
      ["Lotto e controllo", "LOT-DEMO-241 · accettato nel controllo qualità simulato"],
      ["Nota", "La scheda dimostra come Enzo risale a un documento e al suo lotto. Non è una scheda tecnica MAHLE."]
    ]
  },
  systems: {
    source: "Configurazione della demo · collegamenti reali da concordare",
    title: "Da quali sistemi arrivano le risposte",
    reply: "Questa demo riunisce commessa, diagnosi, catalogo, magazzino e documentazione. Per una prova reale scegliamo con MAHLE e con l’officina il primo sistema da collegare e le informazioni che Enzo può leggere.",
    fields: [
      ["Gestionale officina e diagnostica", "Contesto della commessa, stato e importazione del report tramite API o file concordato."],
      ["Sistemi MAHLE disponibili alle officine", "Cataloghi e documentazione tecnica da identificare con MAHLE, con accessi concordati."],
      ["Magazzino e qualità", "Disponibilità, revisione e lotti da consultare secondo i permessi del tecnico."],
      ["Primo pilota proposto", "Una commessa, un sistema e accesso in lettura. Scrittura su autorizzazione e con conferma dell’operatore."]
    ]
  }
};

const byId = (id) => document.getElementById(id);
const idle = byId("idle");
const talk = byId("talk");
const portrait = document.querySelector(".portrait");
const status = byId("voice-status");
const control = byId("voice-toggle");
const microphone = byId("microphone");
const audio = new Audio();
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const controls = [...document.querySelectorAll("[data-view]")];
const storageKey = "enzo-officina-commessa-off024";
const media = "https://gwqkqbmwanbyqwhvvdup.supabase.co/storage/v1/object/public/avatar-media/enzo-new-digital-app/";
let jobStatus = statusInitial;
let currentView = "job";
let reply = "";
let request;
let audioUrl;
let recognition;
let conversationActive = false;
let questionRequest;
let conversationHistory = [];
let voicePending = false;
let speaking = false;
let primed = false;

try {
  if (sessionStorage.getItem(storageKey) === statusPlanned) jobStatus = statusPlanned;
} catch {}

idle.src = media + "idle-1795530634651-enzo-respiro-v2.mp4";
talk.src = media + "video-1795530115517-enzo-parlato-v2.mp4";
microphone.hidden = !Recognition;
audio.setAttribute("playsinline", "");

function render(view) {
  currentView = view;
  const { source, title, fields } = views[view];
  controls.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.view === view)));
  byId("source").textContent = source;
  byId("detail-title").textContent = title;
  byId("job-status").textContent = jobStatus;
  byId("save").hidden = view !== "proposal" || jobStatus === statusPlanned;
  byId("feedback").textContent = "";
  byId("fields").replaceChildren(...fields.map(([name, value]) => {
    const field = document.createElement("div");
    const label = document.createElement("dt");
    const detail = document.createElement("dd");
    label.textContent = name;
    detail.textContent = typeof value === "function" ? value() : value;
    field.append(label, detail);
    return field;
  }));
}

function clearVoice() {
  request?.abort();
  request = null;
  voicePending = false;
  speaking = false;
  audio.pause();
  audio.removeAttribute("src");
  if (audioUrl) URL.revokeObjectURL(audioUrl);
  audioUrl = null;
  window.speechSynthesis?.cancel();
  rest();
}

function rest() {
  portrait.dataset.state = "idle";
  talk.pause();
  idle.play().catch(() => {});
  control.textContent = "Ascolta risposta";
  status.textContent = "Enzo pronto";
}

function finishVoice(message) {
  clearVoice();
  if (message) status.textContent = message;
  startListening();
}

function showSpeaking() {
  portrait.dataset.state = "speaking";
  talk.play().catch(() => {});
  status.textContent = "Enzo sta parlando";
}

function primeAudio() {
  if (primed) return;
  primed = true;
  idle.play().catch(() => {});
  talk.play().then(() => { if (!speaking) talk.pause(); }).catch(() => {});
  audio.src = "/avatar-audio-primer.wav";
  audio.play().catch(() => {});
}

async function speak() {
  if (!reply) return;
  clearVoice();
  recognition?.abort();
  const controller = new AbortController();
  request = controller;
  voicePending = true;
  control.textContent = "Ferma voce";
  status.textContent = "Preparo la voce di Enzo…";
  const spoken = reply;
  try {
    const response = await fetch("/api/speech", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenantSlug: "enzo-new-digital-app", text: spoken }),
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)])
    });
    if (!response.ok) throw new Error("Audio non disponibile");
    const blob = await response.blob();
    if (controller.signal.aborted) return;
    audioUrl = URL.createObjectURL(blob);
    audio.src = audioUrl;
    talk.currentTime = 0;
    await audio.play();
  } catch {
    if (controller.signal.aborted) return;
    if (!window.speechSynthesis) {
      finishVoice("Voce non disponibile. La risposta è visibile qui sotto.");
      return;
    }
    const utterance = new SpeechSynthesisUtterance(spoken);
    utterance.lang = "it-IT";
    utterance.onstart = () => {
      if (controller.signal.aborted) return;
      speaking = true;
      showSpeaking();
    };
    utterance.onend = () => { if (!controller.signal.aborted) finishVoice(); };
    utterance.onerror = () => {
      if (controller.signal.aborted) return;
      finishVoice("Voce non disponibile. La risposta è visibile qui sotto.");
    };
    window.speechSynthesis.speak(utterance);
  }
}

function showReply(text) {
  reply = text;
  byId("answer").textContent = text;
  control.disabled = false;
  speak();
}

async function answer(text) {
  questionRequest?.abort();
  questionRequest = null;
  clearVoice();
  const input = text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
    .trim().replace(/[.!?]+$/, "").replace(/^(?:apri|mostra|mostrami|fammi vedere)\s+/, "")
    .replace(/^(?:la|il|i|lo|le|gli)\s+/, "");
  const view =
    /^(?:sistemi(?: collegati)?|integrazioni)$/.test(input) ? "systems" :
    /^(?:scheda e lotto|lotto|documenti|documentazione)$/.test(input) ? "document" :
    /^(?:ricambi|quali ricambi|magazzino|catalogo ricambi)$/.test(input) ? "parts" :
    /^(?:intervento|proposta di verifica|verifiche)$/.test(input) ? "proposal" :
    /^(?:diagnosi|report di scansione|scansione)$/.test(input) ? "diagnosis" :
    /^(?:commessa(?: (?:demo|off[ -]?024|zero ventiquattro))?|off[ -]?024)$/.test(input) ? "job" : null;
  if (view) {
    render(view);
    showReply(views[view].reply);
    return;
  }

  const controller = new AbortController();
  questionRequest = controller;
  recognition?.abort();
  control.disabled = true;
  status.textContent = "Enzo sta valutando la domanda…";
  byId("answer").textContent = "Sto valutando i dati che mi hai dato.";
  const messages = [...conversationHistory, { role: "user", content: text.slice(0, 300) }];
  try {
    const response = await fetch("/api/enzo-officina", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(19000)]),
      body: JSON.stringify({ messages })
    });
    if (!response.ok) throw new Error("Risposta tecnica non disponibile");
    const data = await response.json();
    if (controller.signal.aborted) return;
    if (typeof data.reply !== "string" || !data.reply.trim()) throw new Error("Risposta tecnica vuota");
    questionRequest = null;
    conversationHistory = [...messages, { role: "assistant", content: data.reply }].slice(-8);
    showReply(data.reply);
  } catch {
    if (controller.signal.aborted) return;
    questionRequest = null;
    reply = "";
    byId("answer").textContent = "Al momento non riesco a rispondere alla domanda tecnica. Riprova o apri una scheda della commessa demo.";
    startListening();
  }
}

audio.addEventListener("playing", () => {
  if (!audioUrl) return;
  speaking = true;
  showSpeaking();
});
audio.addEventListener("waiting", () => {
  if (!audioUrl) return;
  portrait.dataset.state = "idle";
  talk.pause();
});
audio.addEventListener("ended", () => { if (audioUrl) finishVoice(); });
audio.addEventListener("error", () => {
  if (!speaking) return;
  finishVoice("Audio interrotto. Puoi riascoltare la risposta.");
});

controls.forEach(button => button.addEventListener("click", () => {
  questionRequest?.abort();
  questionRequest = null;
  clearVoice();
  render(button.dataset.view);
  reply = views[currentView].reply;
  byId("answer").textContent = reply;
  control.disabled = false;
  startListening();
}));

byId("question-form").addEventListener("submit", event => {
  event.preventDefault();
  const value = byId("question").value.trim();
  if (!value) return;
  primeAudio();
  byId("question").value = "";
  answer(value);
});

control.addEventListener("click", () => {
  if (voicePending || speaking) return finishVoice();
  primeAudio();
  speak();
});

function stopConversation() {
  conversationActive = false;
  microphone.setAttribute("aria-pressed", "false");
  microphone.textContent = "Parla con Enzo";
  recognition?.abort();
  if (status.textContent === "Ti ascolto…") status.textContent = "Enzo pronto";
}

function startListening() {
  if (!conversationActive || recognition || questionRequest || voicePending || speaking) return;
  const listener = new Recognition();
  recognition = listener;
  let transcript = "";
  listener.lang = "it-IT";
  listener.maxAlternatives = 1;
  listener.onstart = () => {
    if (conversationActive && !voicePending) status.textContent = "Ti ascolto…";
  };
  listener.onresult = event => {
    transcript = event.results[0][0].transcript.trim();
  };
  function unavailable() {
    stopConversation();
    status.textContent = "Microfono non disponibile. Puoi scrivere la domanda.";
  }
  listener.onerror = event => {
    if (event.error !== "no-speech" && event.error !== "aborted") unavailable();
  };
  listener.onend = () => {
    recognition = null;
    if (!conversationActive || questionRequest || voicePending || speaking) return;
    if (transcript) {
      byId("question").value = transcript;
      answer(transcript);
      return;
    }
    startListening();
  };
  try { listener.start(); } catch {
    recognition = null;
    unavailable();
  }
}

microphone.addEventListener("click", () => {
  if (conversationActive) return stopConversation();
  clearVoice();
  primeAudio();
  conversationActive = true;
  microphone.setAttribute("aria-pressed", "true");
  microphone.textContent = "Ferma ascolto";
  startListening();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && conversationActive) stopConversation();
});

byId("save").addEventListener("click", () => {
  jobStatus = statusPlanned;
  try { sessionStorage.setItem(storageKey, jobStatus); } catch {}
  render(currentView);
  byId("feedback").textContent = "Verifica salvata nella commessa demo di questa sessione.";
});

render(currentView);
