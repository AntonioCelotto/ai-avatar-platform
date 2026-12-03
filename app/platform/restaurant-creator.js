"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { restaurantDraft } from "../lib/restaurant-profile.js";
import { logoFileTypes, saveAvatarMedia, uploadAvatarMedia } from "./avatar-media-upload";

const avatarFiles = [
  { kind: "image", label: "Foto dell’avatar", accept: "image/png,image/jpeg,image/webp" },
  { kind: "idle", label: "Video di respirazione", accept: "video/mp4" },
  { kind: "video", label: "Video parlato", accept: "video/mp4,video/webm" }
];

export default function RestaurantCreator() {
  const router = useRouter();
  const heading = useRef(null);
  const uploadedLogo = useRef(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [mediaBusy, setMediaBusy] = useState("");
  const [savedFiles, setSavedFiles] = useState({});

  useEffect(() => { if (result) heading.current?.focus(); }, [result]);

  async function createClient(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const { companyName, avatarName, accent } = Object.fromEntries(new FormData(form));
    const file = form.elements.logoFile.files[0];
    setBusy(true);
    setError("");
    try {
      const draft = restaurantDraft({ companyName, avatarName, accent });
      let logo = "";
      if (file) {
        const previous = uploadedLogo.current;
        logo = previous?.file === file && previous.slug === draft.slug
          ? previous.url : await uploadAvatarMedia(file, draft.slug, "logo");
        uploadedLogo.current = { file, slug: draft.slug, url: logo };
      }
      const response = await fetch("/api/restaurant-clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyName, avatarName, accent, logo })
      });
      const value = await response.json();
      if (!response.ok) throw new Error(value.error || "Creazione non riuscita.");
      uploadedLogo.current = null;
      setSavedFiles({});
      setResult({ ...value, companyName: draft.name });
      router.refresh();
    } catch (reason) {
      setError(reason.message || "Creazione non riuscita.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadFile(event, kind) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setMediaBusy(kind);
    setError("");
    try {
      const url = await uploadAvatarMedia(file, result.slug, kind);
      await saveAvatarMedia(result.slug, kind, url);
      setSavedFiles(current => ({ ...current, [kind]: file.name }));
      router.refresh();
    } catch (reason) {
      setError(reason.message || "Caricamento non riuscito.");
    } finally {
      setMediaBusy("");
    }
  }

  return <>
    {result ? (
      <section className="creator-block restaurant-creator" aria-labelledby="restaurant-media-heading">
        <h3 id="restaurant-media-heading" ref={heading} tabIndex={-1}>Configura l’avatar di {result.companyName}</h3>
        <p>Il locale è stato creato con i media di Mia. Puoi sostituirli con i tuoi file o passare subito al menu.</p>
        <div className="restaurant-media-fields">
          {avatarFiles.map(({ kind, label, accept }) => (
            <label key={kind} className="creator-upload">{label}
              <input type="file" accept={accept} disabled={Boolean(mediaBusy)} onChange={event => uploadFile(event, kind)} />
              <small role="status">{mediaBusy === kind ? "Caricamento in corso…" : savedFiles[kind] ? `Salvato · ${savedFiles[kind]}` : "Facoltativo · massimo 30 MB"}</small>
            </label>
          ))}
        </div>
        {!mediaBusy ? <div className="restaurant-creator-actions">
          <a className="creator-publish" href={result.menuPath}>Configura il menu</a>
          <a href={result.publicPath} target="_blank" rel="noreferrer">Apri il totem</a>
          <button type="button" className="platform-manage-link" onClick={() => {setError(""); setResult(null);}}>Crea un altro locale</button>
        </div> : null}
      </section>
    ) : (
      <form className="creator-block restaurant-creator" onSubmit={createClient} aria-label="Nuovo cliente Mia Restaurant">
        <h3>Nuovo cliente Mia Restaurant</h3>
        <div className="creator-fields restaurant-creator-fields">
          <label>Nome del locale<input name="companyName" placeholder="Es. Green Bar Alessandria" minLength={2} maxLength={100} required /></label>
          <label>Nome della persona digitale<input name="avatarName" defaultValue="Mia" maxLength={40} required /></label>
          <label>Logo del locale<input name="logoFile" type="file" accept={logoFileTypes} aria-describedby="restaurant-logo-formats" /><small id="restaurant-logo-formats">PNG, JPG o WebP · massimo 5 MB</small></label>
          <label>Colore del totem<input name="accent" type="color" defaultValue="#b9d642" /></label>
        </div>
        <button type="submit" className="creator-publish" disabled={busy}>{busy ? "Creazione in corso…" : "Crea cliente Mia Restaurant"}</button>
      </form>
    )}
    {error ? <p role="alert" className="creator-message creator-message--error">{error}</p> : null}
  </>;
}
