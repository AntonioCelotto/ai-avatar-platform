export const RESTAURANT_PACKAGE = "restaurant";
export const RESTAURANT_LABEL = "Mia Restaurant";
export const RESTAURANT_DEMO = "https://avatarone-experience-git-feature-c4f046-ndas-projects-99fee88b.vercel.app/restaurant-mia-demo.html";

const miaMedia = "https://gwqkqbmwanbyqwhvvdup.supabase.co/storage/v1/object/public/avatar-media/mia-nda/";
export const restaurantDefaults = {
  color: "#b9d642",
  poster: miaMedia + "image-1793889348703-mia-nuova-respira.jpeg",
  idle: miaMedia + "idle-1793889953867-mia_riposo_loop_fluido.mp4",
  talking: miaMedia + "video-1793891318741-mia_parlato_taglio_preciso.mp4"
};

export function isRestaurant(client) {
  return client?.features?.packageType === RESTAURANT_PACKAGE;
}

export function restaurantUrl(value) {
  const clean = typeof value === "string" ? value.trim() : "";
  if (!clean) return "";
  try {
    if (clean.length > 2048) return "";
    const url = new URL(clean);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}

export function restaurantDraft(value) {
  const name = String(value?.companyName || "").trim();
  if (name.length < 2 || name.length > 100) throw new Error("Inserisci il nome del locale (da 2 a 100 caratteri).");
  const slugName = name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 52).replace(/-$/, "");
  if (!slugName) throw new Error("Usa almeno una lettera o un numero nel nome del locale.");
  const avatarName = String(value?.avatarName || "Mia").trim();
  if (!avatarName || avatarName.length > 40) throw new Error("Inserisci un nome per l’avatar (massimo 40 caratteri).");
  const logo = restaurantUrl(value?.logo);
  if (String(value?.logo || "").trim() && !logo) throw new Error("Per il logo inserisci un URL HTTPS valido.");
  const accent = /^#[0-9a-f]{6}$/i.test(value?.accent || "") ? value.accent : restaurantDefaults.color;
  return {slug: "mia-restaurant-" + slugName, name, avatarName, logo, accent};
}

export function restaurantMenu(sources) {
  const items = [];
  for (const source of sources || []) {
    const menu = source?.metadata?.menu;
    if (!Array.isArray(menu)) continue;
    for (const row of menu) {
      if (items.length >= 200) return items;
      const name = String(row?.name || "").trim().slice(0, 140);
      const price = String(row?.price ?? "").trim().replace(",", ".");
      if (!name || row?.available === false || !/^\d{1,5}(\.\d{1,2})?$/.test(price)) continue;
      items.push({
        id: items.length + 1, name,
        category: String(row.category || "").trim().slice(0, 80) || "Menu",
        cents: Math.round(Number(price) * 100),
        photo: restaurantUrl(row.imageUrl),
        allergens: String(row.allergens || "").trim().slice(0, 250)
      });
    }
  }
  return items;
}
