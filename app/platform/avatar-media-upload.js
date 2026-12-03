export const logoFileTypes = "image/png,image/jpeg,image/webp";

export async function uploadAvatarMedia(file, slug, kind) {
  const isLogo = kind === "logo";
  if (!file.size || file.size > (isLogo ? 5 : 30) * 1024 * 1024) {
    throw new Error(isLogo ? "Scegli un logo di massimo 5 MB." : "Scegli un file di massimo 30 MB.");
  }
  if (isLogo && !logoFileTypes.split(",").includes(file.type)) {
    throw new Error("Per il logo scegli un file PNG, JPG o WebP.");
  }
  const prepared = await fetch("/api/avatar-creator", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "create_media_upload", slug, kind: isLogo ? "image" : kind,
      fileName: isLogo ? "logo-" + file.name : file.name, fileType: file.type
    })
  });
  const data = await prepared.json();
  const url = data.upload?.publicUrl || data.upload?.url;
  if (!prepared.ok || !data.upload?.signedUrl || !url) {
    throw new Error(data.error || "Preparazione del caricamento non riuscita.");
  }
  const sent = await fetch(data.upload.signedUrl, {
    method: "PUT", headers: { "Content-Type": file.type, "x-upsert": "false" }, body: file
  });
  if (!sent.ok) throw new Error("Caricamento del file non riuscito.");
  return url;
}

export async function saveAvatarMedia(slug, kind, url) {
  const changes = {
    logo: { restaurantLogo: url },
    image: { avatarPosterUrl: url },
    idle: { idleVideoUrl: url },
    video: { avatarVideoUrl: url, mediaMode: "video" }
  }[kind];
  const saved = await fetch("/api/avatar-clients", {
    method: "PATCH", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slug, ...changes })
  });
  if (!saved.ok) {
    const data = await saved.json();
    throw new Error(data.error || "Il file è stato caricato ma non associato al locale.");
  }
}
