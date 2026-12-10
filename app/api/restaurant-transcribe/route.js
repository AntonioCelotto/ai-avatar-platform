import { getAvatarClientBySlug } from "../../lib/supabase-server";
import { enforceRateLimit } from "../../lib/rate-limit";
import { transcribeAudio } from "../../lib/transcribe-audio.js";
import { isRestaurant } from "../../lib/restaurant-profile.js";

export async function POST(request) {
  const limited = enforceRateLimit(request,"restaurant-transcribe",{limit:24,windowMs:60000});
  if (limited) return limited;
  const slug = new URL(request.url).searchParams.get("client") || "";
  if (!/^mia-restaurant-[a-z0-9-]{1,52}$/.test(slug)) return Response.json({error:"Totem non disponibile."},{status:404});
  const client = await getAvatarClientBySlug(slug).catch(()=>null);
  if (client?.status !== "active" || !isRestaurant(client)) return Response.json({error:"Totem non disponibile."},{status:404});
  return transcribeAudio(request);
}
