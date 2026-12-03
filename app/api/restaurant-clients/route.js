import { isAdminRequest } from "../../lib/admin-auth";
import { customerDb, sameOrigin } from "../../lib/customer-store";
import { enforceRateLimit } from "../../lib/rate-limit";
import { RESTAURANT_PACKAGE, restaurantDefaults, restaurantDraft } from "../../lib/restaurant-profile.js";

export async function POST(request) {
  if (!isAdminRequest(request)) return Response.json({error:"Accesso amministratore richiesto."},{status:401});
  if (!sameOrigin(request)) return Response.json({error:"Origine non valida."},{status:403});
  const limited = enforceRateLimit(request, "restaurant-clients", {limit:12, windowMs:60000});
  if (limited) return limited;
  let form;
  try {
    form = restaurantDraft(await request.json());
  } catch (error) {
    return Response.json({error:error instanceof SyntaxError ? "Richiesta non valida." : error.message},{status:400});
  }
  try {
    // Plain INSERT. A duplicate slug is a conflict, never an update to another customer's data.
    const rows = await customerDb("avatar_clients?select=slug", {
      method:"POST", headers:{Prefer:"return=representation"},
      body:JSON.stringify({
        slug:form.slug, company_name:form.name, category:"Ristorazione", status:"active",
        avatar_name:form.avatarName, spoken_avatar_name:form.avatarName, media_mode:"video",
        avatar_poster_url:restaurantDefaults.poster, avatar_video_url:restaurantDefaults.talking,
        voice_provider:"elevenlabs", voice_id:process.env.ELEVENLABS_FRANCESCA_VOICE_ID || "EnMjgV8GaKfSk1f0AlV9", voice_label:"Francesca",
        brand_mark:form.avatarName.toUpperCase().slice(0,12),
        welcome_message:"Ti aiuto a sfogliare il menu e a preparare il tuo ordine.",
        input_placeholder:`Scrivi a ${form.avatarName}`,
        theme:{accent:form.accent},
        features:{packageType:RESTAURANT_PACKAGE,cloud:true,idleVideoUrl:restaurantDefaults.idle,restaurantLogo:form.logo,customerModules:{restaurantMenu:true}}
      })
    });
    const slug = rows?.[0]?.slug;
    if (slug !== form.slug) throw new Error("Inserimento non confermato.");
    return Response.json({slug,publicPath:`/avatar/${slug}`,menuPath:`/client-area/workspace?client=${slug}#menu-editor`},{status:201});
  } catch (error) {
    if (error.code === "23505") return Response.json({error:"Esiste già un cliente Mia Restaurant con questo nome. Aprilo dall’elenco oppure specifica un’altra sede."},{status:409});
    return Response.json({error:"Non riesco a salvare il cliente. Riprova tra poco."},{status:503});
  }
}
