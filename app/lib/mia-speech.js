export const MIA_SERVER_SPEECH_LIMIT = 4000;

export function miaSpeechSegments(text, limit = 180) {
  const segments = [];
  let remaining = text.trim();
  while (remaining.length > limit) {
    const window = remaining.slice(0, limit + 1);
    const sentenceEnd = [...window.matchAll(/[.!?;:](?=\s)/g)].at(-1)?.index ?? -1;
    const boundary = sentenceEnd >= limit / 3 ? sentenceEnd + 1 : window.lastIndexOf(" ");
    const end = boundary > 0 ? boundary : limit;
    segments.push(remaining.slice(0, end).trim());
    remaining = remaining.slice(end).trimStart();
  }
  if (remaining) segments.push(remaining);
  return segments;
}
