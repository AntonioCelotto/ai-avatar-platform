import { DEMO_SLUG } from "./cup-demo.js";
import { ETHRASOL_SLUG } from "./ethrasol-catalog.js";
import { MIA_PUBLIC_SLUG } from "./mia-public.js";
import { isRestaurant } from "./restaurant-profile.js";

const dedicatedPlayers = new Set([
  DEMO_SLUG, ETHRASOL_SLUG, "emma-farmacia-dimostrativa",
  "enzo-new-digital-app", "lorenzo-reggia-di-caserta"
]);

export function usesProgressiveSpeech(avatar) {
  if (!avatar?.slug) return false;
  if (avatar.slug === MIA_PUBLIC_SLUG) return true;
  return !dedicatedPlayers.has(avatar.slug)
    && !isRestaurant(avatar)
    && avatar.features?.packageType !== "experience"
    && !String(avatar.voice_provider || "").startsWith("browser");
}
