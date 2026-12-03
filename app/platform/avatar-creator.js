"use client";
import { useEffect, useMemo, useState } from "react";
import RestaurantCreator from "./restaurant-creator";

const STORAGE_KEY = "avatarone:custom-avatars";
const EMPTY_MEDIA = { imageDataUrl: "", imageName: "", videoDataUrl: "", videoName: "", idleDataUrl: "", idleName: "", voiceDataUrl: "", voiceName: "" };
function readAvatars() { try { const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); return Array.isArray(value) ? value : []; } catch { return []; } }
function saveAvatar(avatar) { const current = readAvatars(); localStorage.setItem(STORAGE_KEY, JSON.stringify([avatar, ...current.filter((item) => item.slug !== avatar.slug)].slice(0, 20))); window.dispatchEvent(new Event("avatarone:avatars-changed")); }
function readSmallFile(file, maxBytes) { return new Promise((resolve, reject) => { if (!file) return resolve(""); if (file.size > maxBytes) return reject(new Error(`Il file supera ${Math.round(maxBytes / 1048576)} MB. Usa un URL pubblico.`)); const reader = new FileReader(); reader.onload = () => resolve(String(reader.result || "")); reader.onerror = () => reject(new Error("Non riesco a leggere il file.")); reader.readAsDataURL(file); }); }
function dataUrlToBlob(dataUrl) { const [header, encoded] = String(dataUrl || "").split(","); const type = header?.match(/^data:([^;]+)/)?.[1] || "application/octet-stream"; const binary = atob(encoded || ""); const bytes = new Uint8Array(binary.length); for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index); return new Blob([bytes], { type }); }
async function readJsonResponse(response, fallback) { const text = await response.text(); try { return JSON.parse(text); } catch { throw new Error(response.status === 413 ? "Il file è troppo grande per la pubblicazione." : fallback); } }

export function AvatarCreator() {
  const [packageType, setPackageType] = useState("smart");
  const restaurant = packageType === "restaurant";
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(null);
  const [media, setMedia] = useState(EMPTY_MEDIA);
  const [imageUrl, setImageUrl] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [idleUrl, setIdleUrl] = useState("");
  const [voice, setVoice] = useState("openai:marin");
  const [elevenVoiceId, setElevenVoiceId] = useState("");
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [knowledgeUrl, setKnowledgeUrl] = useState("");
  const [knowledgeNotes, setKnowledgeNotes] = useState("");
  const [consent, setConsent] = useState(false);
  const [created, setCreated] = useState(null);
  const [publishLoading, setPublishLoading] = useState(false);
  const [websiteStatus, setWebsiteStatus] = useState("");
  const [publishStep, setPublishStep] = useState("");
  const preview = useMemo(() => ({ image: media.imageDataUrl || imageUrl.trim(), video: media.videoDataUrl || videoUrl.trim(), idle: media.idleDataUrl || idleUrl.trim() }), [imageUrl, media, videoUrl, idleUrl]);
  const updateDraft = (field, value) => setDraft((current) => ({ ...current, [field]: value }));

  async function createConfiguration(event) {
    event.preventDefault(); const cleanPrompt = prompt.trim();
    if (cleanPrompt.length < 15) return setError("Descrivi l’avatar con almeno 15 caratteri.");
    setLoading(true); setError(""); setCreated(null);
    try { const response = await fetch("/api/avatar-creator", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: cleanPrompt }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Creazione non riuscita."); setDraft(data.avatar); setKnowledgeNotes(data.avatar.knowledgeSummary || ""); }
    catch (creationError) { setError(creationError.message); } finally { setLoading(false); }
  }

  async function selectMedia(event, kind) {
    const file = event.target.files?.[0]; if (!file) return; setError("");
    try { const dataUrl = await readSmallFile(file, kind === "image" ? 3145728 : kind === "voice" ? 5242880 : 20971520); setMedia((current) => ({ ...current, [`${kind}DataUrl`]: dataUrl, [`${kind}Name`]: file.name })); }
    catch (fileError) { setError(fileError.message); }
  }

  async function testVoice() {
    if (!draft) return;
    setError("");
    const text = `Ciao, sono ${draft.name}. Questa è la mia voce di prova.`;
    if (voice === "elevenlabs") {
      if (!/^[a-zA-Z0-9]{15,40}$/.test(elevenVoiceId.trim())) return setError("Inserisci un Voice ID ElevenLabs valido.");
      try {
        const response = await fetch("/api/speech", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, provider: "elevenlabs", voiceId: elevenVoiceId.trim() }) });
        if (!response.ok) throw new Error("Voce ElevenLabs non disponibile.");
        const audioUrl = URL.createObjectURL(await response.blob());
        const audio = new Audio(audioUrl);
        audio.onended = () => URL.revokeObjectURL(audioUrl);
        audio.onerror = () => URL.revokeObjectURL(audioUrl);
        await audio.play();
        return;
      } catch { return setError("Non riesco a riprodurre la voce ElevenLabs. Controlla il Voice ID."); }
    }
    if (voice.startsWith("openai:")) {
      try {
        const response = await fetch("/api/speech", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, provider: "openai", voiceId: voice.split(":")[1] })
        });
        if (!response.ok) throw new Error("Prova voce non disponibile.");
        const audioUrl = URL.createObjectURL(await response.blob());
        const audio = new Audio(audioUrl);
        audio.onended = () => URL.revokeObjectURL(audioUrl);
        audio.onerror = () => URL.revokeObjectURL(audioUrl);
        await audio.play();
        return;
      } catch {
        return setError("Non riesco a riprodurre questa voce. Riprova.");
      }
    }
    if (!("speechSynthesis" in window)) return setError("La prova voce non è disponibile in questo browser.");
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "it-IT";
    const voices = speechSynthesis.getVoices();
    const preferred = voice === "browser-female" ? voices.find((item) => /elsa|isabella|female/i.test(item.name)) : voices.find((item) => item.lang?.startsWith("it"));
    if (preferred) utterance.voice = preferred;
    speechSynthesis.speak(utterance);
  }

  async function publishAvatar() {
    if (!preview.image && !preview.video) return setError("Carica una foto o un video prima di pubblicare.");

    if (voice === "elevenlabs" && !/^[a-zA-Z0-9]{15,40}$/.test(elevenVoiceId.trim())) return setError("Inserisci un Voice ID ElevenLabs valido.");
    if (!consent) return setError("Conferma di avere i diritti per utilizzare immagine, video e voce.");
    setPublishLoading(true); setError(""); setWebsiteStatus(""); setPublishStep("Preparazione pubblicazione…");
    try {
      async function uploadMedia(kind, dataUrl, fileName) {
        if (!dataUrl) return null;
        const blob = dataUrlToBlob(dataUrl);
        const prepareResponse = await fetch("/api/avatar-creator", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create_media_upload", slug: draft.slug, kind, fileName, fileType: blob.type }) });
        const prepared = await readJsonResponse(prepareResponse, `Non riesco a preparare il caricamento ${kind}.`);
        if (!prepareResponse.ok) throw new Error(prepared.error || `Non riesco a preparare il caricamento ${kind}.`);
        setWebsiteStatus(`Caricamento ${kind === "image" ? "immagine" : kind === "video" ? "video" : "voce"}…`); setPublishStep(`Caricamento ${kind} in corso…`);
        const sent = await fetch(prepared.upload.signedUrl, { method: "PUT", headers: { "Content-Type": blob.type, "x-upsert": "false" }, body: blob });
        if (!sent.ok) throw new Error(`Caricamento ${kind} non riuscito.`);
        return prepared.upload;
      }
      const [imageUpload, videoUpload, idleUpload, voiceUpload] = await Promise.all([
        uploadMedia("image", media.imageDataUrl, media.imageName),
        uploadMedia("video", media.videoDataUrl, media.videoName),
        packageType === "experience" ? uploadMedia("idle", media.idleDataUrl, media.idleName) : Promise.resolve(null),
        uploadMedia("voice", media.voiceDataUrl, media.voiceName)
      ]);
      let websiteKnowledge = "";
      let verifiedKnowledgeUrl = "";
      if (knowledgeUrl.trim()) {
        setWebsiteStatus("Sto leggendo il sito…");
        const response = await fetch("/api/avatar-creator", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "website", url: knowledgeUrl.trim() }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Non riesco a leggere il sito indicato.");
        websiteKnowledge = data.website.text;
        verifiedKnowledgeUrl = data.website.url;
        setWebsiteStatus(`Sito importato: ${data.website.hostname}`);
      }
      const completed = { ...draft, packageType, imageDataUrl: "", imageUrl: imageUpload?.publicUrl || imageUrl.trim(), imageName: media.imageName, videoDataUrl: "", videoUrl: videoUpload?.publicUrl || videoUrl.trim(), videoName: media.videoName, idleDataUrl: "", idleVideoUrl: packageType === "experience" ? (idleUpload?.publicUrl || idleUrl.trim()) : "", idleName: media.idleName, voiceDataUrl: "", voiceName: media.voiceName, voiceSamplePath: voiceUpload?.storagePath || "", voice: voice === "elevenlabs" ? `elevenlabs:${elevenVoiceId.trim()}` : voice, whatsappPhone: whatsappPhone.replace(/\D/g, ""), knowledgeUrl: verifiedKnowledgeUrl, websiteKnowledge, knowledgeSummary: knowledgeNotes.trim() || draft.knowledgeSummary, mediaMode: preview.video ? "video" : preview.image ? "image" : "placeholder", syncMode: preview.video ? "speaking-loop" : "still-image", publishedAt: new Date().toISOString() };
      setWebsiteStatus("Salvataggio sicuro nel cloud…"); setPublishStep("Salvataggio nel cloud…");
      const cloudResponse = await fetch("/api/avatar-creator", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "publish", avatar: completed }) });
      const cloudData = await readJsonResponse(cloudResponse, "Il server non ha restituito una risposta valida.");
      if (!cloudResponse.ok) throw new Error(cloudData.error || "Pubblicazione cloud non riuscita.");
      saveAvatar(cloudData.avatar); setCreated(cloudData.avatar); setWebsiteStatus("Avatar salvato nel cloud"); setPublishStep("Pubblicazione completata. Il link è disponibile qui sotto.");
    } catch (publishError) { setError(publishError.message || "Pubblicazione non riuscita."); setPublishStep("Pubblicazione non completata: controlla il messaggio di errore."); }
    finally { setPublishLoading(false); }
  }

  return <div className="creator-flow">
    <div className="platform-creator-card"><label htmlFor="avatarPackageType"><strong>Pacchetto acquistato dal cliente</strong></label><select id="avatarPackageType" value={packageType} onChange={(event) => setPackageType(event.target.value)}><option value="smart">AvatarOne Smart · AI conversazionale · €39/mese</option><option value="connect">AvatarOne Connect · AI e integrazioni · €99/mese</option><option value="experience">AvatarOne Experience · AI immersiva · su preventivo</option><option value="restaurant">Mia Restaurant · totem e menu · su preventivo</option></select><p>{restaurant ? "Crea un totem con menu e identità da configurare per ogni locale." : packageType === "smart" ? "AI, chat e voce, conoscenza aziendale, link e QR code." : packageType === "connect" ? "Tutte le funzioni Smart, con integrazioni API per gestionali e software su progetto." : "Tutte le funzioni Connect, video di riposo e parlato, ascolto continuo, modalità immersiva e integrazioni avanzate su progetto."}</p></div>
    {restaurant ? <RestaurantCreator /> : <>
    <form className="platform-creator-card" onSubmit={createConfiguration}><label htmlFor="creatorPrompt">Descrivi cosa vuoi creare</label><textarea id="creatorPrompt" onChange={(e) => setPrompt(e.target.value)} placeholder="Esempio: crea Ettore, assistente commerciale che presenta prodotti e servizi alle aziende." value={prompt} /><button disabled={loading} type="submit">{loading ? "Sto creando…" : draft ? "↻ Rigenera con AI" : "✨ Crea con AI"}</button></form>
    {error ? <p role="alert" className="creator-message creator-message--error" style={{background:"#fff1f2",color:"#9f1239",border:"2px solid #fb7185",padding:16,borderRadius:12,fontWeight:700}}>{error}</p> : null}
    {publishStep ? <p role="status" style={{background:"#eaf2ff",color:"#123e75",padding:16,borderRadius:12,fontWeight:700}}>{publishStep}</p> : null}
    {draft ? <div className="creator-blocks">
      <CreatorBlock number="1" title="Azienda e identità" text="Controlla la configurazione proposta dall’AI."><div className="creator-fields"><Field label="Nome avatar" value={draft.name} onChange={(v) => updateDraft("name", v)} /><Field label="Azienda" value={draft.companyName} onChange={(v) => updateDraft("companyName", v)} /><Field label="Categoria" value={draft.category} onChange={(v) => updateDraft("category", v)} /><Field label="WhatsApp" placeholder="Es. 393457980259" value={whatsappPhone} onChange={setWhatsappPhone} /><label>Colore<input type="color" value={draft.accent} onChange={(e) => updateDraft("accent", e.target.value)} /></label><Field area wide label="Messaggio di benvenuto" value={draft.welcomeMessage || ""} onChange={(v) => updateDraft("welcomeMessage", v)} /><Field area wide label="Ruolo" value={draft.role} onChange={(v) => updateDraft("role", v)} /><Field area wide label="Tono" value={draft.tone} onChange={(v) => updateDraft("tone", v)} /></div></CreatorBlock>
      <CreatorBlock number="2" title="Immagine e video" text="Carica file leggeri per il test oppure usa URL pubblici."><div className="creator-media-grid"><label className="creator-upload">Foto avatar<input accept="image/jpeg,image/png,image/webp" type="file" onChange={(e) => selectMedia(e, "image")} /><small>{media.imageName || "JPG, PNG o WebP · max 1,5 MB"}</small></label><label className="creator-upload">Video avatar<input accept="video/mp4,video/webm" type="file" onChange={(e) => selectMedia(e, "video")} /><small>{media.videoName || "MP4 o WebM · max 20 MB"}</small></label><Field label="URL immagine" placeholder="https://…/avatar.jpg" value={imageUrl} onChange={setImageUrl} /><Field label="URL video" placeholder="https://…/avatar.mp4" value={videoUrl} onChange={setVideoUrl} />{packageType === "experience" ? <><label className="creator-upload">Video respirazione (in attesa)<input accept="video/mp4,video/webm" type="file" onChange={(e) => selectMedia(e, "idle")} /><small>{media.idleName || "MP4 o WebM, max 20 MB (opzionale)"}</small></label><Field label="URL video respirazione" placeholder="https://…/idle.mp4" value={idleUrl} onChange={setIdleUrl} /></> : null}</div><div className="creator-preview">{preview.video ? <video autoPlay loop muted playsInline src={preview.video} /> : preview.image ? <img alt={`Anteprima ${draft.name}`} src={preview.image} /> : <div>{draft.name.slice(0, 1)}</div>}<span>{preview.video ? "Video pronto: si attiva quando parla" : preview.image ? "Foto pronta: lip-sync da generare" : "Aggiungi foto o video"}</span></div></CreatorBlock>
      <CreatorBlock number="3" title="Voce" text="Scegli una voce oppure conserva un campione autorizzato per una futura clonazione."><div className="creator-inline"><select aria-label="Voce avatar" value={voice} onChange={(e) => setVoice(e.target.value)}><option value="elevenlabs">ElevenLabs · Voice ID personalizzato</option><option value="openai:marin">OpenAI Marin · naturale</option><option value="openai:cedar">OpenAI Cedar · profonda</option><option value="openai:coral">OpenAI Coral · brillante</option><option value="openai:nova">OpenAI Nova · chiara</option><option value="openai:onyx">OpenAI Onyx · maschile</option><option value="browser-it">Voce italiana del dispositivo</option><option value="browser-female">Voce italiana femminile del dispositivo</option></select><button type="button" onClick={testVoice}>▶ Prova voce</button></div>{voice === "elevenlabs" ? <Field label="ElevenLabs Voice ID" placeholder="Incolla il Voice ID" value={elevenVoiceId} onChange={setElevenVoiceId} /> : null}<label className="creator-upload creator-voice-upload">Campione voce autorizzato<input accept="audio/mpeg,audio/mp4,audio/wav,audio/webm" type="file" onChange={(e) => selectMedia(e, "voice")} /><small>{media.voiceName || "MP3, M4A, WAV o WebM · max 5 MB. Il caricamento non clona automaticamente la voce."}</small></label></CreatorBlock>
      <CreatorBlock number="4" title="Knowledge" text="Aggiungi il sito ufficiale e una conoscenza iniziale. Dopo il salvataggio potrai caricare tutti i PDF dal Knowledge Center."><div className="creator-fields"><Field wide label="Sito web" placeholder="https://www.azienda.it" value={knowledgeUrl} onChange={(value) => { setKnowledgeUrl(value); setWebsiteStatus(""); }} /><Field area wide label="Conoscenza iniziale" value={knowledgeNotes} onChange={setKnowledgeNotes} />{websiteStatus ? <p className="creator-website-status">✓ {websiteStatus}</p> : null}<div className="creator-upload creator-wide"><strong>Documenti PDF</strong><small>Disponibili nel Knowledge Center subito dopo la pubblicazione · fino a 10 MB.</small></div></div></CreatorBlock>
      <CreatorBlock number="5" title="Test e pubblicazione" text="Prima della pubblicazione controlliamo identità, media, voce e sito."><div className="creator-status-grid"><span className="is-ready">Identità</span><span className={preview.image || preview.video ? "is-ready" : ""}>Media</span><span className="is-ready">Voce</span><span className={knowledgeUrl.trim() || knowledgeNotes ? "is-ready" : ""}>Knowledge</span><span>{preview.video ? "Video parlante" : "Foto statica"}</span></div><label className="creator-consent"><input checked={consent} type="checkbox" onChange={(e) => setConsent(e.target.checked)} /> Confermo di avere l’autorizzazione a utilizzare immagine, video e voce caricati.</label><button className="creator-publish" disabled={publishLoading} type="button" onClick={publishAvatar}>{publishLoading ? "Importazione e pubblicazione…" : "Pubblica persona digitale"}</button></CreatorBlock>
    </div> : null}
    {created ? <div className="creator-result" id="avatar-published-result"><div><span>✓ Persona digitale pubblicata</span><strong>{created.name}</strong><small>{created.companyName}</small></div><div className="creator-result-actions"><a href={`/avatar/${created.slug}`} target="_blank" rel="noopener noreferrer">Apri e prova {created.name} ↗</a><label style={{display:"block",width:"100%",marginTop:12}}>Link pubblico avatar<input readOnly value={typeof window !== "undefined" ? `${window.location.origin}/avatar/${created.slug}` : `/avatar/${created.slug}`} onClick={(event) => event.currentTarget.select()} style={{display:"block",width:"100%",padding:12,color:"#17212b",background:"#fff"}} /></label><button type="button" onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/avatar/${created.slug}`)}>Copia link avatar</button><a href={`/platform/knowledge?client=${created.slug}`}>Carica PDF e conoscenza</a></div></div> : null}
    </>}
  </div>;
}

function CreatorBlock({ number, title, text, children }) { return <section className="creator-block"><div className="creator-block-head"><span>{number}</span><div><h3>{title}</h3><p>{text}</p></div></div>{children}</section>; }
function Field({ area, label, onChange, placeholder, value, wide }) { return <label className={wide ? "creator-wide" : ""}>{label}{area ? <textarea rows="4" value={value} onChange={(e) => onChange(e.target.value)} /> : <input placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />}</label>; }

export function CreatedAvatarCards({ excludedSlugs = [] }) {
  const [avatars, setAvatars] = useState([]);
  useEffect(() => { const refresh = () => setAvatars(readAvatars()); refresh(); addEventListener("avatarone:avatars-changed", refresh); addEventListener("storage", refresh); return () => { removeEventListener("avatarone:avatars-changed", refresh); removeEventListener("storage", refresh); }; }, []);
  return avatars.filter((avatar) => !excludedSlugs.includes(avatar.slug)).map((avatar) => <article className="platform-client-card" key={avatar.slug}><div className="platform-client-head"><div className="platform-client-avatar">✨</div><mark>{avatar.cloud ? "Cloud" : "Test"}</mark></div><div className="platform-client-title"><span>AI</span><div><h3>{avatar.name}</h3><p>{avatar.companyName}</p></div></div><div className="platform-client-meta"><span>{avatar.category}</span><span>{avatar.voice === "elevenlabs" ? "ElevenLabs" : "Voce AI"}</span></div><div className="platform-client-launch"><span>{avatar.mediaMode === "video" ? "Video dinamico" : avatar.mediaMode === "image" ? "Immagine" : "Creator Beta"}</span><strong>Pronto</strong></div><div className="platform-client-actions"><a className="platform-open-button" href={`/avatar/${avatar.slug}`} target="_blank">Apri e prova {avatar.name} <span>↗</span></a><span className="platform-local-label">{avatar.cloud ? "Salvato nel cloud" : "Salvato su questo dispositivo"}</span></div></article>);
}

