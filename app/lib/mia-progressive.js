export const MIA_PROGRESSIVE_TYPE = "application/x-ndjson";

export async function* readTextLines(body) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      let newline;
      while ((newline = buffer.indexOf("\n")) !== -1) {
        yield buffer.slice(0, newline).replace(/\r$/, "");
        buffer = buffer.slice(newline + 1);
      }
      if (done) {
        if (buffer) yield buffer.replace(/\r$/, "");
        break;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

function businessTextPrefix(raw) {
  const match = raw.match(/^\s*\{\s*"reply"\s*:\s*"((?:[^"\\]|\\(?:["\\/bfnrt]|u[0-9a-f]{4}))*)/i);
  if (!match) return "";
  try { return JSON.parse('"' + match[1] + '"'); } catch { return ""; }
}

function cleanReply(value) {
  return String(value || "").replace(/\*\*|__|`/g, "").trim();
}

function firstSentence(text) {
  for (const match of text.matchAll(/[.!?](?=\s+\S)/g)) {
    const end = match.index + 1;
    if (end < 34) continue;
    if (end > 240) return "";
    const sentence = text.slice(0, end);
    if (/\b(?:sig|dott|es|ecc|art|pag|n)\.$/i.test(sentence) || /https?:|\[[^\]]*$/.test(sentence)) continue;
    return sentence;
  }
  return "";
}

export function limitAvatarReply(reply, opening = "") {
  const speechLimit = 380;
  if (reply.length <= speechLimit) return reply;
  const within = reply.slice(0, speechLimit);
  const last = [...within.matchAll(/[.!?](?=\s|$)/g)].at(-1);
  return last && (last.index > 80 || (opening && last.index + 1 >= opening.length))
    ? within.slice(0, last.index + 1).trim()
    : within.slice(0, within.lastIndexOf(" ")).trim().replace(/[,;:\s]+$/, "") + ".";
}

export function miaProgressiveReply(body, { business, limitReply = false, onComplete }) {
  const encoder = new TextEncoder();
  const stream = new TransformStream();
  const writer = stream.writable.getWriter();
  const emit = (value) => writer.write(encoder.encode(JSON.stringify(value) + "\n"));
  void (async () => {
    let raw = "";
    let opening = "";
    let completed = false;
    try {
      for await (const line of readTextLines(body)) {
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        const event = JSON.parse(payload);
        if (event.type === "response.completed") { completed = true; break; }
        if (event.type === "error" || ["response.failed", "response.incomplete"].includes(event.type)) break;
        if (event.type !== "response.output_text.delta") continue;
        raw += event.delta;
        if (!opening) {
          opening = firstSentence(cleanReply(business ? businessTextPrefix(raw) : raw));
          if (opening) await emit({ opening });
        }
      }
      if (!completed) throw new Error("Risposta AI incompleta.");
      const result = business ? JSON.parse(raw) : { reply: raw };
      const clean = cleanReply(result.reply);
      const reply = limitReply ? limitAvatarReply(clean, opening) : clean;
      if (!reply) throw new Error("Risposta AI vuota.");
      const quote = cleanReply(result.quote).slice(0, 1250);
      onComplete(reply);
      await emit({ reply, ...(quote ? { quote } : {}) });
    } catch {
      await emit({ error: "Risposta AI incompleta. Riprova tra poco." }).catch(() => {});
    } finally {
      await writer.close().catch(() => {});
    }
  })();
  return new Response(stream.readable, {
    headers: { "Content-Type": MIA_PROGRESSIVE_TYPE, "Cache-Control": "no-store, no-transform" }
  });
}
