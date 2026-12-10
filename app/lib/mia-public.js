export const MIA_PUBLIC_SLUG = "mia-nda";

export const MIA_MODES = {
  casa: {
    label: "Casa",
    welcome: "Ciao, sono Mia! Posso aiutarti con domande di tutti i giorni, ricette, idee, ricerche e timer. Da dove partiamo?",
    suggestions: ["Dammi un’idea per cena", "Imposta un timer di 5 minuti"]
  },
  business: {
    label: "Business",
    welcome: "Ciao, sono Mia di AvatarOne. Ti aiuto a esplorare le nostre soluzioni o a preparare una richiesta di preventivo.",
    suggestions: ["Quale pacchetto fa per me?", "Aiutami a preparare un preventivo"]
  }
};

const spokenNumbers = ["zero", "un", "due", "tre", "quattro", "cinque", "sei", "sette", "otto", "nove", "dieci", "undici", "dodici", "tredici", "quattordici", "quindici", "sedici", "diciassette", "diciotto", "diciannove", "venti"];
const commonNumbers = { venticinque:25, trenta:30, trentacinque:35, quaranta:40, quarantacinque:45, cinquanta:50, cinquantacinque:55, sessanta:60 };
const clockUnits = { ora: 3600, ore: 3600, minuto: 60, minuti: 60, secondo: 1, secondi: 1 };
const amountAndUnit = /\b(\d{1,5}(?:[.,]\d+)?|[a-z]+)\s+(ora|ore|minuto|minuti|secondo|secondi)\b(?:\s+e\s+mezz[oa]\b)?/g;

function miaDuration(text) {
  const values = [...text.matchAll(amountAndUnit)];
  if (!values.length) return /^mezz[oa]\s+ora$/.test(text) ? 1800 : 0;
  return values.reduce((total, [match, amount, unit]) => {
    const value = /^\d/.test(amount)
      ? Number(amount.replace(",", "."))
      : commonNumbers[amount] ?? spokenNumbers.indexOf(/^(?:uno|una)$/.test(amount) ? "un" : amount);
    if (value < 0) return NaN;
    return total + (value + (/e\s+mezz[oa]$/.test(match) ? 0.5 : 0)) * clockUnits[unit];
  }, 0);
}

export function parseMiaTimer(message, awaitingDuration = false) {
  const request = message.trim().toLocaleLowerCase("it").replace(/[.!?]+$/, "");
  if (/^(?:annulla(?:mi)?|cancella(?:mi)?|ferma(?:mi)?|stop|disattiva(?:mi)?)\s+(?:(?:il|un)\s+)?timer$/.test(request) ||
      (awaitingDuration && /^(?:annulla|lascia (?:stare|perdere))$/.test(request))) return { action: "cancel" };
  if (/^(?:quanto (?:tempo )?manca(?: al timer)?|a che punto è il timer)$/.test(request)) return { action: "status" };

  const start = request.match(/^(?:(?:avvia(?:mi)?|attiva(?:mi)?|imposta(?:mi)?|metti(?:mi)?|setta(?:mi)?|fai partire|fammi partire|fammi)\s+(?:(?:mi|un|il)\s+)*)?timer\b/);
  const durationText = (start ? request.slice(start[0].length) : request).trim().replace(/^(?:di|per|da)\s+/, "");
  const hasDuration = /^(?:(?:\d|[a-z]+\s+(?:ora|ore|minuto|minuti|secondo|secondi)\b)|mezz[oa]\s+ora\b)/.test(durationText);
  if (!start && (!awaitingDuration || !hasDuration)) return null;
  if (!hasDuration) return { action: "ask" };
  const seconds = miaDuration(durationText);
  return Number.isFinite(seconds) && seconds >= 1 && seconds <= 86400
    ? { action: "start", seconds: Math.round(seconds) }
    : { action: "invalid" };
}

export function formatMiaTimer(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const remainder = String(seconds % 60).padStart(2, "0");
  if (hours) return `${hours}:${String(minutes).padStart(2, "0")}:${remainder}`;
  return `${minutes}:${remainder}`;
}
