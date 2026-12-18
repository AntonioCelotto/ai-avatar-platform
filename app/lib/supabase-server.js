import { knowledgeContext } from "./knowledge-context.js";
import { defaultTenantSlug, getTenant } from "../tenant-config";

const supabaseUrl =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

export const KNOWLEDGE_BUCKET = "knowledge-documents";
export const AVATAR_MEDIA_BUCKET = "avatar-media";
export const AVATAR_VOICE_BUCKET = "avatar-voice-samples";
export const DEFAULT_TENANT_SLUG = defaultTenantSlug;

export function isSupabaseConfigured() {
  return Boolean(supabaseUrl && serviceRoleKey);
}

function getHeaders(extra = {}) {
  return {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    ...extra
  };
}

function getSupabaseUrl(path) {
  return `${supabaseUrl.replace(/\/$/, "")}${path}`;
}

async function supabaseFetch(path, options = {}) {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured");
  }

  const response = await fetch(getSupabaseUrl(path), {
    ...options,
    headers: {
      ...getHeaders(options.headers || {})
    }
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Supabase request failed: ${response.status} ${body}`);
  }

  if (response.status === 204) return null;
  return response.json();
}

export async function listAvatarClients() {
  if (!isSupabaseConfigured()) return [];

  return supabaseFetch(
    "/rest/v1/avatar_clients?select=id,slug,company_name,category,status,website,whatsapp_phone,avatar_name,spoken_avatar_name,avatar_poster_url,avatar_video_url,features,media_mode,liveavatar_avatar_id,voice_provider,voice_id,voice_label,brand_mark,welcome_message,theme,created_at,updated_at&order=created_at.asc"
  );
}

export async function getAvatarClientBySlug(slug = DEFAULT_TENANT_SLUG) {
  if (!isSupabaseConfigured()) return null;
  const safeSlug = encodeURIComponent(slug);
  const rows = await supabaseFetch(
    `/rest/v1/avatar_clients?slug=eq.${safeSlug}&select=id,slug,company_name,category,status,website,whatsapp_phone,avatar_name,spoken_avatar_name,avatar_poster_url,avatar_video_url,features,media_mode,voice_provider,voice_id,voice_label,liveavatar_avatar_id,brand_mark,welcome_message,input_placeholder,suggestions,theme,personality,notes,features,plan_code,monthly_chat_limit,monthly_speech_character_limit,commercial_status,created_at,updated_at&limit=1`
  );
  return rows?.[0] || null;
}

export async function getAvatarClientById(id) {
  if (!isSupabaseConfigured() || !id) return null;
  const rows = await supabaseFetch(`/rest/v1/avatar_clients?id=eq.${encodeURIComponent(id)}&select=*&limit=1`);
  return rows?.[0] || null;
}

export async function getCustomerProfileByUserId(userId) {
  if (!isSupabaseConfigured() || !userId) return null;
  const rows = await supabaseFetch(`/rest/v1/customer_profiles?user_id=eq.${encodeURIComponent(userId)}&select=user_id,avatar_client_id,display_name,role,active&limit=1`);
  return rows?.[0] || null;
}

export async function listUsageSummary(clientId) {
  if (!isSupabaseConfigured() || !clientId) return {};
  const start = new Date(); start.setUTCDate(1); start.setUTCHours(0,0,0,0);
  const rows = await supabaseFetch(`/rest/v1/avatar_usage_events?client_id=eq.${encodeURIComponent(clientId)}&created_at=gte.${encodeURIComponent(start.toISOString())}&select=event_type,units&limit=5000`);
  return (rows || []).reduce((summary, row) => { summary[row.event_type] = (summary[row.event_type] || 0) + Number(row.units || 0); return summary; }, {});
}

export async function getAvatarKnowledgeText(clientId, question = "") {
  if (!isSupabaseConfigured() || !clientId) return "";
  const rows = await supabaseFetch(
    `/rest/v1/avatar_client_knowledge_sources?client_id=eq.${clientId}&status=eq.active&select=content,title,metadata&order=updated_at.desc&limit=50`
  );
  if ((rows || []).some(row => row.metadata?.workspaceItemId)) return knowledgeContext(rows, question);
  return (rows || []).slice(0, 12).map((row) => String(row.content || "").trim()).filter(Boolean).join("\n\n").slice(0, 14000);
}

export async function getEthrasolPortalKnowledge(clientId,question){
 if(!isSupabaseConfigured()||!clientId)return '';
 const rows=await supabaseFetch(`/rest/v1/avatar_client_knowledge_sources?client_id=eq.${encodeURIComponent(clientId)}&status=eq.active&select=title,content,metadata&order=updated_at.desc&limit=80`);
 const approved=(rows||[]).filter(row=>row.metadata?.ethrasol_access==='portal'||String(row.title||'').startsWith('[ETHRASOL PORTALE] '));
 if(!approved.length)return '';
 return knowledgeContext(approved.map(row=>({...row,title:String(row.title||'').replace(/^\[ETHRASOL PORTALE\]\s*/,''),content:String(row.content||'').slice(0,16000)})),question).slice(0,7000);
}

export async function upsertAvatarClient(avatar) {
  const rows = await supabaseFetch("/rest/v1/avatar_clients?on_conflict=slug", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=representation"
    },
    body: JSON.stringify(avatar)
  });
  return rows?.[0] || null;
}

export async function updateAvatarClient(slug, changes) {
  const rows = await supabaseFetch(`/rest/v1/avatar_clients?slug=eq.${encodeURIComponent(slug)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify(changes)
  });
  return rows?.[0] || null;
}

export async function deleteAvatarClient(slug) {
  const client = await getAvatarClientBySlug(slug);
  if (!client?.id) return false;
  await supabaseFetch(`/rest/v1/avatar_client_knowledge_sources?client_id=eq.${client.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
  await supabaseFetch(`/rest/v1/avatar_documents?client_id=eq.${client.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
  await supabaseFetch(`/rest/v1/avatar_clients?id=eq.${client.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
  return true;
}

function decodeDataUrl(dataUrl) {
  const match = String(dataUrl || "").match(/^data:([^;,]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], buffer: Buffer.from(match[2], "base64") };
}

export async function uploadAvatarMedia({ dataUrl, fileName, slug, kind }) {
  const decoded = decodeDataUrl(dataUrl);
  if (!decoded) return "";
  const extension = decoded.mimeType.split("/")[1]?.replace("jpeg", "jpg") || (kind === "video" ? "mp4" : "jpg");
  const safeName = String(fileName || `${kind}.${extension}`).replace(/[^a-zA-Z0-9_.-]+/g, "-").toLowerCase();
  const storagePath = `${slug}/${kind}-${Date.now()}-${safeName}`;
  const bucket = kind === "voice" ? AVATAR_VOICE_BUCKET : AVATAR_MEDIA_BUCKET;
  const response = await fetch(getSupabaseUrl(`/storage/v1/object/${bucket}/${storagePath}`), {
    method: "POST",
    headers: getHeaders({ "Content-Type": decoded.mimeType, "x-upsert": "true" }),
    body: decoded.buffer
  });
  if (!response.ok) throw new Error(`Caricamento ${kind} non riuscito.`);
  return kind === "voice" ? storagePath : `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${AVATAR_MEDIA_BUCKET}/${storagePath}`;
}

export async function createAvatarMediaSignedUpload({ fileName, fileType, slug, kind }) {
  const safeSlug = String(slug || "avatar").replace(/[^a-zA-Z0-9_.-]+/g, "-").toLowerCase();
  const safeKind = ["image", "video", "idle", "voice"].includes(kind) ? kind : "image";
  const extension = String(fileType || "").split("/")[1]?.replace("jpeg", "jpg") || (safeKind === "video" ? "mp4" : safeKind === "voice" ? "mp3" : "jpg");
  const safeName = String(fileName || `${safeKind}.${extension}`).replace(/[^a-zA-Z0-9_.-]+/g, "-").toLowerCase();
  const storagePath = `${safeSlug}/${safeKind}-${Date.now()}-${safeName}`;
  const bucket = safeKind === "voice" ? AVATAR_VOICE_BUCKET : AVATAR_MEDIA_BUCKET;
  const response = await fetch(getSupabaseUrl(`/storage/v1/object/upload/sign/${bucket}/${storagePath}`), {
    method: "POST",
    headers: getHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({})
  });
  const data = await response.json();
  if (!response.ok || !data?.url) throw new Error(data?.message || data?.error || `Impossibile preparare il caricamento ${safeKind}.`);
  return {
    storagePath,
    signedUrl: `${supabaseUrl.replace(/\/$/, "")}/storage/v1${data.url}`,
    publicUrl: safeKind === "voice" ? "" : `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${bucket}/${storagePath}`
  };
}

export async function listAvatarDocuments(clientId) {
  if (!isSupabaseConfigured() || !clientId) return [];
  return supabaseFetch(
    `/rest/v1/avatar_documents?client_id=eq.${clientId}&select=id,title,file_name,file_type,file_url,storage_path,status,metadata,created_at,updated_at&order=created_at.desc&limit=100`
  );
}

export async function createAvatarKnowledgeSignedUpload({ fileName, clientSlug }) {
  const safeSlug = String(clientSlug || "avatar").replace(/[^a-zA-Z0-9_.-]+/g, "-").toLowerCase();
  const safeName = String(fileName || "documento.pdf").replace(/[^a-zA-Z0-9_.-]+/g, "-").toLowerCase();
  const storagePath = `avatar-clients/${safeSlug}/${Date.now()}-${safeName}`;
  const response = await fetch(getSupabaseUrl(`/storage/v1/object/upload/sign/${KNOWLEDGE_BUCKET}/${storagePath}`), {
    method: "POST",
    headers: getHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({})
  });
  const data = await response.json();
  if (!response.ok || !data?.url) throw new Error(data?.message || data?.error || "Impossibile preparare il caricamento.");
  return { storagePath, signedUrl: `${supabaseUrl.replace(/\/$/, "")}/storage/v1${data.url}` };
}

export async function deleteAvatarDocument(documentId, clientId) {
  const rows = await supabaseFetch(`/rest/v1/avatar_documents?id=eq.${encodeURIComponent(documentId)}&client_id=eq.${clientId}&select=title`, {
    method: "DELETE",
    headers: { Prefer: "return=representation" }
  });
  const title = rows?.[0]?.title;
  if (title) {
    await supabaseFetch(`/rest/v1/avatar_client_knowledge_sources?client_id=eq.${clientId}&title=eq.${encodeURIComponent(title)}`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" }
    });
  }
  return Boolean(rows?.length);
}

export async function insertAvatarDocument({
  clientId,
  title,
  fileName,
  fileType,
  fileUrl,
  storagePath,
  extractedText,
  status = "ready",
  metadata = {}
}) {
  const rows = await supabaseFetch("/rest/v1/avatar_documents", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "return=representation"
    },
    body: JSON.stringify({
      client_id: clientId,
      title,
      file_name: fileName,
      file_type: fileType,
      file_url: fileUrl,
      storage_path: storagePath,
      extracted_text: extractedText,
      status,
      metadata
    })
  });

  return rows?.[0];
}

export async function insertAvatarKnowledgeSource({
  clientId,
  sourceType,
  title,
  sourceUrl,
  content,
  status = "active",
  metadata = {}
}) {
  const rows = await supabaseFetch("/rest/v1/avatar_client_knowledge_sources", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "return=representation"
    },
    body: JSON.stringify({
      client_id: clientId,
      source_type: sourceType,
      title,
      source_url: sourceUrl,
      content,
      status,
      metadata
    })
  });

  return rows?.[0];
}

export async function insertCommercialLead(lead) {
  const rows = await supabaseFetch("/rest/v1/commercial_leads", {
    method: "POST",
    headers: { "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify({ name: lead.name, company: lead.company, email: lead.email, phone: lead.phone, category: lead.category || null, plan: lead.plan || null, message: lead.message || null, source: lead.source || "website", status: "new", metadata: { ip: lead.ip || "" } })
  });
  return rows?.[0] || null;
}

export async function insertUsageEvent({ clientId, eventType, units = 1, metadata = {} }) {
  if (!clientId) return null;
  const rows = await supabaseFetch("/rest/v1/avatar_usage_events", {
    method: "POST",
    headers: { "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify({ client_id: clientId, event_type: eventType, units, metadata })
  });
  return rows?.[0] || null;
}

export function chunkText(text, maxLength = 1200) {
  const cleanText = String(text || "").replace(/\s+/g, " ").trim();
  if (!cleanText) return [];

  const sentences = cleanText.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [cleanText];
  const chunks = [];
  let current = "";

  for (const sentence of sentences) {
    const next = `${current} ${sentence}`.trim();
    if (next.length > maxLength && current) {
      chunks.push(current);
      current = sentence.trim();
    } else {
      current = next;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

export async function ensureDefaultVenue(tenantSlug = DEFAULT_TENANT_SLUG) {
  const tenant = getTenant(tenantSlug);
  const existingVenues = await supabaseFetch(
    `/rest/v1/venues?slug=eq.${tenant.slug}&select=id&limit=1`
  );
  if (existingVenues?.[0]?.id) return existingVenues[0].id;

  const organizations = await supabaseFetch("/rest/v1/organizations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "return=representation"
    },
    body: JSON.stringify({
      name: tenant.name,
      owner_name: tenant.ownerName
    })
  });

  const organizationId = organizations?.[0]?.id;
  if (!organizationId) throw new Error("Unable to create organization");

  const venues = await supabaseFetch("/rest/v1/venues", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "return=representation"
    },
    body: JSON.stringify({
      organization_id: organizationId,
      slug: tenant.slug,
      name: tenant.name,
      vertical: "agency",
      whatsapp_order_phone: tenant.whatsappPhone,
      website_url: tenant.website,
      status: "active"
    })
  });

  const venueId = venues?.[0]?.id;
  if (!venueId) throw new Error("Unable to create venue");
  return venueId;
}

export async function uploadKnowledgeFile({
  fileName,
  mimeType,
  buffer,
  tenantSlug = DEFAULT_TENANT_SLUG
}) {
  const tenant = getTenant(tenantSlug);
  const safeName = fileName.replace(/[^a-zA-Z0-9_.-]+/g, "-").toLowerCase();
  const storagePath = `${tenant.slug}/${Date.now()}-${safeName}`;
  const response = await fetch(
    getSupabaseUrl(`/storage/v1/object/${KNOWLEDGE_BUCKET}/${storagePath}`),
    {
      method: "POST",
      headers: getHeaders({
        "Content-Type": mimeType || "application/pdf",
        "x-upsert": "false"
      }),
      body: buffer
    }
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Supabase storage upload failed: ${response.status} ${body}`);
  }

  return storagePath;
}

export async function createKnowledgeSignedUpload({
  fileName,
  tenantSlug = DEFAULT_TENANT_SLUG
}) {
  const tenant = getTenant(tenantSlug);
  const safeName = String(fileName || "documento.pdf")
    .replace(/[^a-zA-Z0-9_.-]+/g, "-")
    .toLowerCase();
  const storagePath = `${tenant.slug}/${Date.now()}-${safeName}`;
  const response = await fetch(
    getSupabaseUrl(`/storage/v1/object/upload/sign/${KNOWLEDGE_BUCKET}/${storagePath}`),
    {
      method: "POST",
      headers: getHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({})
    }
  );
  const data = await response.json();

  if (!response.ok || !data?.url) {
    throw new Error(data?.message || data?.error || "Impossibile preparare il caricamento del PDF.");
  }

  return {
    storagePath,
    signedUrl: `${supabaseUrl.replace(/\/$/, "")}/storage/v1${data.url}`
  };
}

export async function downloadKnowledgeFile(storagePath) {
  const response = await fetch(
    getSupabaseUrl(`/storage/v1/object/${KNOWLEDGE_BUCKET}/${storagePath}`),
    { headers: getHeaders() }
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Impossibile leggere il PDF caricato: ${response.status} ${body}`);
  }

  return Buffer.from(await response.arrayBuffer());
}

export async function insertKnowledgeSource({
  venueId,
  title,
  sourceType = "document",
  sourceUrl,
  storagePath,
  extractedText
}) {
  const rows = await supabaseFetch("/rest/v1/knowledge_sources", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "return=representation"
    },
    body: JSON.stringify({
      venue_id: venueId,
      source_type: sourceType,
      title,
      source_url: sourceUrl,
      storage_path: storagePath,
      status: "ready",
      extracted_text: extractedText
    })
  });

  const source = rows?.[0];
  if (!source?.id) throw new Error("Unable to create knowledge source");
  return source;
}

export async function insertKnowledgeChunks({ sourceId, chunks }) {
  if (!chunks.length) return [];

  return supabaseFetch("/rest/v1/knowledge_chunks", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "return=representation"
    },
    body: JSON.stringify(
      chunks.map((content, index) => ({
        source_id: sourceId,
        chunk_index: index,
        content
      }))
    )
  });
}

export async function listKnowledgeSources(tenantSlug = DEFAULT_TENANT_SLUG) {
  const venueId = await ensureDefaultVenue(tenantSlug);
  return supabaseFetch(
    `/rest/v1/knowledge_sources?venue_id=eq.${venueId}&select=id,title,source_type,source_url,status,storage_path,created_at&order=created_at.desc&limit=30`
  );
}

export async function deleteKnowledgeSource(sourceId, tenantSlug = DEFAULT_TENANT_SLUG) {
  const venueId = await ensureDefaultVenue(tenantSlug);
  await supabaseFetch(
    `/rest/v1/knowledge_sources?id=eq.${sourceId}&venue_id=eq.${venueId}`,
    {
      method: "DELETE",
      headers: {
        Prefer: "return=minimal"
      }
    }
  );
}

export async function findRelevantKnowledge(question, tenantSlug = DEFAULT_TENANT_SLUG) {
  if (!isSupabaseConfigured()) return "";

  try {
    const venueId = await ensureDefaultVenue(tenantSlug);
    const terms = String(question || "")
      .toLowerCase()
      .replace(/[^a-z0-9àèéìòùç\s]/gi, " ")
      .split(/\s+/)
      .filter((term) => term.length > 4)
      .slice(0, 6);

    if (!terms.length) return "";

    const sources = await supabaseFetch(
      `/rest/v1/knowledge_sources?venue_id=eq.${venueId}&status=eq.ready&select=id&limit=20`
    );
    const sourceIds = sources.map((source) => source.id);
    if (!sourceIds.length) return "";

    const chunks = await supabaseFetch(
      `/rest/v1/knowledge_chunks?source_id=in.(${sourceIds.join(",")})&select=content,source_id&limit=80`
    );

    const scored = chunks
      .map((chunk) => {
        const content = chunk.content || "";
        const lower = content.toLowerCase();
        const score = terms.reduce(
          (total, term) => total + (lower.includes(term) ? 1 : 0),
          0
        );
        return { ...chunk, score };
      })
      .filter((chunk) => chunk.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

    return scored.map((chunk) => `- ${chunk.content}`).join("\n");
  } catch {
    return "";
  }
}

