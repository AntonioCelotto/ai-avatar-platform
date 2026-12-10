// Some voice providers include a silent lead-in. Detect sustained speech energy
// so that the avatar can wait for the voice rather than the player's start event.
export function firstAudibleTime(buffer) {
  const windowSize = Math.max(1, Math.round(buffer.sampleRate * 0.01));
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const limit = Math.min(buffer.length, Math.round(buffer.sampleRate * 4));
  let consecutive = 0;
  for (let offset = 0; offset + windowSize <= limit; offset += windowSize) {
    const audible = channels.some((samples) => {
      let energy = 0;
      for (let i = offset; i < offset + windowSize; i += 1) energy += samples[i] ** 2;
      return energy / windowSize >= 0.000025;
    });
    consecutive = audible ? consecutive + 1 : 0;
    if (consecutive >= 2) return Math.max(0, (offset - windowSize) / buffer.sampleRate);
  }
  return 0;
}

export async function speechOnset(blob) {
  const Context = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Context) return 0;
  try {
    const context = new Context(1, 1, 44100);
    return firstAudibleTime(await context.decodeAudioData(await blob.arrayBuffer()));
  } catch {
    return 0;
  }
}
