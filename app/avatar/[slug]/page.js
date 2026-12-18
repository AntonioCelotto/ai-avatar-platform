import CustomAvatar from "./custom-avatar";
import { getAvatarClientBySlug, getAvatarKnowledgeText } from "../../lib/supabase-server";
import { redirect } from "next/navigation";
import EthrasolExperience from "./ethrasol-experience";
import { ETHRASOL_SLUG } from "../../lib/ethrasol-catalog";
import { MIA_PUBLIC_SLUG } from "../../lib/mia-public.js";
import { isRestaurant } from "../../lib/restaurant-profile.js";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  if (slug === "custom-elisa-gmwug") return { title: "Ilaria · AvatarOne", openGraph: { images: ["/icon.svg"] }, twitter: { images: ["/icon.svg"] } };
  try {
    const avatar = await getAvatarClientBySlug(slug);
    const name = avatar?.spoken_avatar_name || avatar?.avatar_name || "Persona digitale";
    return {
      title: `${name} · AvatarOne`,
      manifest: `/avatar/${encodeURIComponent(slug)}/manifest.webmanifest`,
      appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: name.slice(0, 30) },
      description: `${name}, persona digitale AI di ${avatar?.company_name || "AvatarOne"}.`,
      openGraph: { title: `${name} · AvatarOne`, images: [{ url: "/icon.svg", alt: "AvatarOne" }] },
      twitter: { card: "summary_large_image", images: ["/icon.svg"] }
    };
  } catch {
    return { title: "Persona digitale · AvatarOne", openGraph: { images: ["/icon.svg"] }, twitter: { images: ["/icon.svg"] } };
  }
}

export default async function CustomAvatarPage({ params }) {
  const { slug } = await params;
  if (slug === "custom-elisa-gmwug") redirect("/avatar/ilaria");
  let cloudAvatar = null;
  try {
    cloudAvatar = await getAvatarClientBySlug(slug);
    if (cloudAvatar?.id && slug !== MIA_PUBLIC_SLUG && slug !== ETHRASOL_SLUG && !isRestaurant(cloudAvatar)) cloudAvatar.website_knowledge = await getAvatarKnowledgeText(cloudAvatar.id);
  } catch {}
  if (slug === MIA_PUBLIC_SLUG && cloudAvatar) {
    const { notes, website_knowledge, personality, ...publicAvatar } = cloudAvatar;
    cloudAvatar = publicAvatar;
  }
  if (isRestaurant(cloudAvatar)) redirect(`/mia-restaurant/totem.html?client=${encodeURIComponent(slug)}`);
  if (slug === ETHRASOL_SLUG && cloudAvatar?.status === "active") {
    const {notes,personality,website_knowledge,...publicAvatar}=cloudAvatar;
    return <EthrasolExperience slug={slug} initialAvatar={publicAvatar} />;
  }
  const isExperience = cloudAvatar?.features?.packageType === "experience";
  return <CustomAvatar slug={slug} initialAvatar={cloudAvatar} initialImmersive={isExperience} experienceMode={isExperience} />;
}

