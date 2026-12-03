import { getAvatarClientBySlug } from "../../lib/supabase-server";
import { enforceRateLimit } from "../../lib/rate-limit";
import { isRestaurant } from "../../lib/restaurant-profile.js";

export async function POST(request) {
  const limited = enforceRateLimit(request,"restaurant-transcribe",{limit:24,windowMs:60000});
  if (limited) return limited;
  const slug = new URL(request.url).searchParams.get("client") || "";
  if (!/^mia-restaurant-[a-z0-9-]{1,52}$/.test(slug)) return Response.json({error:"Totem non disponibile."},{status:404});
  const client = await getAvatarClientBySlug(slug).catch(()=>null);
  if (client?.status !== "active" || !isRestaurant(client)) return Response.json({error:"Totem non disponibile."},{status:404});
  if (!process.env.OPENAI_API_KEY) return Response.json({error:"Trascrizione non disponibile."},{status:503});
  const type = (request.headers.get("content-type") || "").split(";")[0];
  const extensions = {"audio/webm":"webm","audio/mp4":"m4a","audio/ogg":"ogg","audio/wav":"wav"};
  if (!Object.hasOwn(extensions,type) || !request.body) return Response.json({error:"Formato audio non supportato."},{status:415});
  try {
    const reader = request.body.getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 1500000) {
        await reader.cancel();
        return Response.json({error:"Registrazione troppo grande."},{status:413});
      }
      chunks.push(value);
    }
    if (size < 1000) return Response.json({text:""});
    const form = new FormData();
    form.set("file",new Blob(chunks,{type}),"comando."+extensions[type]);
    form.set("model","gpt-4o-mini-transcribe");
    form.set("language","it");
    const upstream = await fetch("https://api.openai.com/v1/audio/transcriptions",{
      method:"POST", headers:{Authorization:`Bearer ${process.env.OPENAI_API_KEY}`}, body:form, signal:AbortSignal.timeout(12000)
    });
    if (!upstream.ok) throw new Error("Trascrizione non disponibile");
    const data = await upstream.json();
    return Response.json({text:String(data.text || "").slice(0,400)},{headers:{"Cache-Control":"no-store"}});
  } catch {
    return Response.json({error:"Trascrizione non disponibile."},{status:502});
  }
}
