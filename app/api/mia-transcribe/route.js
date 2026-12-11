import { getAvatarClientBySlug } from "../../lib/supabase-server";
import { enforceRateLimit } from "../../lib/rate-limit";
import { MIA_PUBLIC_SLUG } from "../../lib/mia-public.js";
import { transcribeAudio } from "../../lib/transcribe-audio.js";

const recordingAvatars = new Set([MIA_PUBLIC_SLUG, "clio-new-digital-app"]);

export async function POST(request) {
  const limited = enforceRateLimit(request, "mia-transcribe", { limit: 12, windowMs: 60_000 });
  if (limited) return limited;
  const slug = new URL(request.url).searchParams.get("avatar") || MIA_PUBLIC_SLUG;
  if (!recordingAvatars.has(slug)) return Response.json({ error: "Avatar non disponibile." }, { status: 404 });
  const avatar = await getAvatarClientBySlug(slug).catch(() => null);
  if (!avatar?.id || avatar.status !== "active" || avatar.commercial_status === "suspended") {
    return Response.json({ error: "Avatar non disponibile." }, { status: 404 });
  }
  return transcribeAudio(request);
}
