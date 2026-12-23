import Link from "next/link";
import { tenants } from "../tenant-config";
import { isSupabaseConfigured, listAvatarClients } from "../lib/supabase-server";
import { AvatarCreator } from "./avatar-creator";
import AvatarManager from "./avatar-manager";
import ShareAvatar from "./share-avatar";
import { isRestaurant, RESTAURANT_DEMO, RESTAURANT_LABEL, restaurantDefaults } from "../lib/restaurant-profile.js";

function fallbackClients() {
  return tenants.map((tenant) => ({ id: tenant.slug, slug: tenant.slug, company_name: tenant.name, category: tenant.slug === "demo-cliente-01" ? "Centro Anziani" : "Business", status: "active", avatar_name: tenant.assistantName, spoken_avatar_name: tenant.spokenAssistantName, avatar_video_url: tenant.avatarVideo, media_mode: "video", voice_provider: tenant.slug === "demo-cliente-01" ? "elevenlabs" : "openai", voice_label: tenant.slug === "demo-cliente-01" ? "Francesca RSA" : "OpenAI Marin", brand_mark: tenant.brandMark, website: tenant.website, whatsapp_phone: tenant.whatsappPhone }));
}

async function getPlatformClients() {
  if (!isSupabaseConfigured()) return { clients: fallbackClients(), source: "locale" };
  try { const clients = await listAvatarClients(); return { clients: clients?.length ? clients : fallbackClients(), source: clients?.length ? "Supabase" : "locale" }; }
  catch { return { clients: fallbackClients(), source: "locale" }; }
}

function getClientUrl(client) {
  if (client.slug === "new-digital-app") return "/mia";
  if (client.slug === "demo-cliente-01") return "/demo-cliente-01";
  return `/avatar/${client.slug}`;
}

function statusLabel(status) { return status === "active" ? "Online" : status === "paused" ? "In pausa" : "Bozza"; }
function mediaLabel(client) { if (client.media_mode === "liveavatar") return client.liveavatar_avatar_id ? "LiveAvatar pronto" : "LiveAvatar da collegare"; if (client.media_mode === "video" || client.avatar_video_url) return "Video parlante"; if (client.media_mode === "image" || client.avatar_poster_url) return "Immagine statica"; return "Media da configurare"; }
function hasWhatsapp(client) { return Boolean(client.whatsapp_phone && client.whatsapp_phone !== "390000000000"); }
function launchProgress(client) { const checks = [Boolean(client.avatar_video_url || client.avatar_poster_url), Boolean(client.voice_provider), Boolean(client.website), hasWhatsapp(client), client.status === "active"]; return Math.round((checks.filter(Boolean).length / checks.length) * 100); }

const metricIcons = {
  people: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2 M16 5a3 3 0 0 1 0 6 M17 14a4 4 0 0 1 4 4v2",
  online: "M3 12h4l3-7 4 14 3-7h4",
  checklist: "M5 3h14v18H5z M8 8l2 2 5-4 M8 15h8"
};

function Metric({ label, value, icon }) {
  return (
    <article className="studio-metric">
      <span className="studio-metric-icon">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={metricIcons[icon]} /></svg>
      </span>
      <p>{label}</p>
      <strong>{value}</strong>
    </article>
  );
}

function AvatarCard({ client }) {
  const name = client.spoken_avatar_name || client.avatar_name;
  const path = getClientUrl(client);
  const progress = launchProgress(client);

  return (
    <article className="studio-avatar-card">
      <div className="studio-avatar-heading">
        {client.avatar_poster_url
          ? <img className="studio-portrait" src={client.avatar_poster_url} alt="" width="44" height="44" loading="lazy" />
          : <span className="studio-portrait studio-initial" aria-hidden="true">{(name || client.company_name || "A").slice(0, 1)}</span>}
        <div className="studio-avatar-name"><h3>{name}</h3><p>{client.company_name}</p></div>
        <span className={"studio-badge studio-badge--" + (client.status === "active" ? "ok" : client.status === "paused" ? "wait" : "neutral")}>
          {statusLabel(client.status)}
        </span>
      </div>

      <dl className="studio-avatar-detail">
        <div><dt>Categoria</dt><dd>{isRestaurant(client) ? "Mia Restaurant" : client.category || "Generico"}</dd></div>
        <div><dt>Voce</dt><dd>{client.voice_label || client.voice_provider || "Da scegliere"}</dd></div>
        <div><dt>Media</dt><dd>{mediaLabel(client)}</dd></div>
      </dl>

      <div className="studio-progress">
        <div><span>Configurazione</span><strong>{progress}%</strong></div>
        <progress value={progress} max="100" aria-label={"Configurazione " + name} />
      </div>

      <div className="studio-card-actions">
        <Link className="studio-button" href={path} target="_blank" rel="noopener noreferrer">Apri e prova <span aria-hidden="true">↗</span></Link>
        <Link className="studio-button studio-button--secondary" href={`/platform/knowledge?client=${encodeURIComponent(client.slug)}`}>Knowledge</Link>
        <Link className="studio-button studio-button--secondary" href={`/platform/skills?client=${encodeURIComponent(client.slug)}`}>Skill e verifiche</Link>
        <Link className="studio-button studio-button--secondary" href={`/client-area/workspace?client=${encodeURIComponent(client.slug)}`}>
          {isRestaurant(client) ? "Menu del totem" : "Bozze e pubblicazione"}
        </Link>
      </div>
      <ShareAvatar path={path} name={name} />
      <AvatarManager key={isRestaurant(client) ? client.updated_at : undefined} client={client} />
    </article>
  );
}

function LaunchCard({ client }) {
  const path = getClientUrl(client);
  const checks = [
    [Boolean(client.avatar_video_url || client.avatar_poster_url), "Avatar", mediaLabel(client)],
    [Boolean(client.voice_provider), "Voce", client.voice_provider ? "Configurata" : "Da scegliere"],
    [Boolean(client.website), "Sito", client.website ? "Collegato" : "Da collegare"],
    [hasWhatsapp(client), "WhatsApp", hasWhatsapp(client) ? "Collegato" : "Da collegare"],
    [client.status === "active", "Pubblicazione", statusLabel(client.status)]
  ];

  return (
    <article className="studio-launch-card">
      <h3>{client.spoken_avatar_name || client.avatar_name}</h3>
      <p>{client.company_name}</p>
      <dl className="studio-checks">
        {checks.map(([ready, label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={"studio-badge studio-badge--" + (ready ? "ok" : "wait")}>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="studio-card-actions">
        <Link className="studio-button studio-button--secondary" href={path} target="_blank" rel="noopener noreferrer">Apri</Link>
        <a className="studio-button studio-button--secondary" href={`https://api.qrserver.com/v1/create-qr-code/?size=600x600&data=${encodeURIComponent("https://www.avatarone.it" + path)}`} target="_blank" rel="noreferrer">Genera QR</a>
      </div>
    </article>
  );
}

export default async function PlatformDashboard() {
  const { clients, source } = await getPlatformClients();
  const active = clients.filter((client) => client.status === "active").length;
  const complete = clients.filter((client) => launchProgress(client) === 100).length;

  return (
    <main className="studio-page">
      <header className="studio-page-heading" id="dashboard">
        <div>
          <h1>Panoramica AvatarOne</h1>
          <p>Crea, configura e pubblica le tue persone digitali.</p>
          {source === "locale" ? <span className="studio-badge studio-badge--wait">Dati locali</span> : null}
        </div>
        <a className="studio-button" href="#nuovo-cliente">+ Crea avatar</a>
      </header>

      <section className="studio-metrics" aria-label="Statistiche principali">
        <Metric label="Persone digitali" value={clients.length} icon="people" />
        <Metric label="Online" value={active} icon="online" />
        <Metric label="Configurazione completa" value={complete} icon="checklist" />
      </section>

      <section className="studio-section" id="persone-digitali">
        <div className="studio-section-heading"><h2>Persone digitali</h2></div>
        <div className="studio-avatar-grid">
          {clients.map((client) => <AvatarCard client={client} key={client.slug} />)}
        </div>
      </section>

      <section className="studio-section" aria-labelledby="studio-demo-title">
        <div className="studio-section-heading"><h2 id="studio-demo-title">Demo</h2></div>
        <div className="studio-demo-grid">
          <article className="studio-demo-card">
            <img className="studio-portrait" src={restaurantDefaults.poster} width="44" height="44" loading="lazy" alt="" />
            <div><h3>{RESTAURANT_LABEL}</h3><p>Green Bar Alessandria</p></div>
            <a className="studio-button studio-button--secondary" href={RESTAURANT_DEMO} target="_blank" rel="noreferrer">Apri totem ↗</a>
          </article>
          <article className="studio-demo-card">
            <div><h3>Giulia Experience</h3><p>Avatar a figura intera con CUP dimostrativo</p></div>
            <Link className="studio-button studio-button--secondary" href="/experience/giulia" target="_blank" rel="noopener noreferrer">Apri demo ↗</Link>
          </article>
        </div>
      </section>

      <section className="studio-section" id="launch-center">
        <div className="studio-section-heading">
          <div><h2>Configurazione e collaudo</h2><p>Controlla i dati di pubblicazione e apri ogni avatar per provarlo.</p></div>
        </div>
        <div className="studio-launch-grid">
          {clients.map((client) => <LaunchCard client={client} key={client.slug} />)}
        </div>
      </section>

      <section className="studio-section" id="nuovo-cliente">
        <div className="studio-section-heading"><h2>Nuovo avatar</h2></div>
        <AvatarCreator />
      </section>
    </main>
  );
}
