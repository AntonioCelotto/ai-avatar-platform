import { customerDb } from "../../../lib/customer-store";
import { getAvatarClientBySlug } from "../../../lib/supabase-server";
import { isRestaurant, restaurantDefaults, restaurantMenu, restaurantUrl } from "../../../lib/restaurant-profile.js";

export const dynamic = "force-dynamic";
const headers = {"Cache-Control":"no-store"};

export async function GET(_request, {params}) {
  const {slug} = await params;
  if (!/^mia-restaurant-[a-z0-9-]{1,52}$/.test(slug)) return Response.json({error:"Totem non disponibile."},{status:404,headers});
  try {
    const client = await getAvatarClientBySlug(slug);
    if (!client?.id || client.status !== "active" || !isRestaurant(client)) {
      return Response.json({error:"Totem non disponibile."},{status:404,headers});
    }
    const sources = await customerDb(`avatar_client_knowledge_sources?client_id=eq.${encodeURIComponent(client.id)}&status=eq.active&metadata->menu=not.is.null&select=metadata&order=created_at.asc&limit=50`);
    return Response.json({
      company:client.company_name,
      name:client.spoken_avatar_name || client.avatar_name || "Mia",
      welcome:client.welcome_message,
      logo:restaurantUrl(client.features?.restaurantLogo),
      accent:/^#[0-9a-f]{6}$/i.test(client.theme?.accent || "") ? client.theme.accent : restaurantDefaults.color,
      poster:restaurantUrl(client.avatar_poster_url) || restaurantDefaults.poster,
      idle:restaurantUrl(client.features?.idleVideoUrl) || restaurantDefaults.idle,
      talking:restaurantUrl(client.avatar_video_url) || restaurantDefaults.talking,
      items:restaurantMenu(sources)
    },{headers});
  } catch {
    return Response.json({error:"Il menu è momentaneamente indisponibile."},{status:503,headers});
  }
}
