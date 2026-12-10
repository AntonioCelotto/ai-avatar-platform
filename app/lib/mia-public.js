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
const clockUnits = { ora: 3600, ore: 3600, minuto: 60, minuti: 60, secondo: 1, secondi: 1 };

export function parseMiaTimer(message) {
  const request = message.trim().toLocaleLowerCase("it");
  if (/^(?:annulla|cancella)\s+(?:(?:il|un)\s+)?timer[.!? ]*$/.test(request)) return { action: "cancel" };
  if (!/^(?:(?:avvia|imposta|metti|fai partire)\s+(?:(?:mi|un|il)\s+)*)?timer\b/.test(request)) return null;

  const values = [...request.matchAll(/\b(\d{1,5}|[a-z]+)\s+(ora|ore|minuto|minuti|secondo|secondi)\b/g)];
  const seconds = values.reduce((total, [, amount, unit]) => {
    const value = /^\d+$/.test(amount) ? Number(amount) : spokenNumbers.indexOf(/^(?:uno|una)$/.test(amount) ? "un" : amount);
    return value < 0 ? NaN : total + value * clockUnits[unit];
  }, 0);
  return seconds > 0 && seconds <= 86400
    ? { action: "start", seconds }
    : { action: "invalid" };
}
