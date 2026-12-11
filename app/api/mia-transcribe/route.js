import { getAvatarClientBySlug } from "../../lib/supabase-server";
import { enforceRateLimit } from "../../lib/rate-limit";
import { MIA_PUBLIC_SLUG } from "../../lib/mia-public.js";
import { transcribeAudio } from "../../lib/transcribe-audio.js";

export async function POST(request) {
  const limited = enforceRateLimit(request, "mia-transcribe", { limit: 12, windowMs: 60_000 });
  if (limited) return limited;
  const avatar = await getAvatarClientBySlug(MIA_PUBLIC_SLUG).catch(() => null);
  if (!avatar?.id || avatar.status !== "active" || avatar.commercial_status === "suspended") {
    return Response.json({ error: "Mia non disponibile." }, { status: 404 });
  }
  return transcribeAudio(request);
}
