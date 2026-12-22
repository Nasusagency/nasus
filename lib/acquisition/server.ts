import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { ctaLocationFromPhrase } from "@/lib/acquisition/whatsapp-phrases";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export type AcquisitionEventInput = {
  eventType: "page_view" | "whatsapp_click" | "assistant_demo_click" | "asistente_paso" | "lectura" | "noticiero_click";
  sessionId: string;
  source?: string | null;
  medium?: string | null;
  campaign?: string | null;
  content?: string | null;
  term?: string | null;
  landingPath: string;
  referrer?: string | null;
  metadata?: Record<string, string>;
};

function shortId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join("");
}

export async function recordAcquisitionEvent(input: AcquisitionEventInput) {
  const supabase = createServiceClient();
  if (!supabase) return { attributionId: null, stored: false };
  const attributionId = input.eventType === "whatsapp_click" ? shortId() : null;
  const { error } = await supabase.from("acquisition_events").insert({
    event_type: input.eventType,
    attribution_id: attributionId,
    session_id: input.sessionId,
    source: input.source ?? null,
    medium: input.medium ?? null,
    campaign: input.campaign ?? null,
    content: input.content ?? null,
    term: input.term ?? null,
    landing_path: input.landingPath,
    referrer: input.referrer ?? null,
    metadata: input.metadata ?? {},
  });
  if (error) return { attributionId: null, stored: false };
  return { attributionId, stored: true };
}

/**
 * Registra la llegada desde un anuncio "clic a WhatsApp" de Meta como un evento de
 * adquisición (origen "meta"), igual que un clic desde el sitio, y devuelve su
 * attribution_id para ligarlo al lead con resolveAndAssociateAttribution.
 *
 * Meta no manda el nombre de la campaña en el mensaje: se usa el titular del anuncio
 * como campaña legible y el id del anuncio como `content`. Nada de esto es PII.
 */
/** Nombre de la campaña a la que pertenece un anuncio (Graph API). Timeout corto: corre dentro del webhook. */
async function metaCampaignNameForAd(adId: string | null): Promise<string | null> {
  const token = process.env.META_ADS_ACCESS_TOKEN?.trim();
  if (!token || !adId || !/^\d{5,25}$/.test(adId)) return null;
  const version = process.env.META_GRAPH_VERSION?.match(/^v\d{2}\.\d$/)?.[0] ?? "v23.0";
  const response = await fetch(`https://graph.facebook.com/${version}/${adId}?fields=campaign%7Bname%7D`, {
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(2_500),
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { campaign?: { name?: unknown } };
  return typeof body.campaign?.name === "string" ? body.campaign.name : null;
}

export async function recordMetaAdReferral(referral: {
  adId: string | null; sourceType: string | null; sourceUrl: string | null; headline: string | null; ctwaClid: string | null;
}): Promise<string | null> {
  const supabase = createServiceClient();
  if (!supabase) return null;
  const attributionId = shortId();
  const clean = (value: string | null, max: number) => value?.trim().slice(0, max) || null;
  // Si Meta Ads está conectado, el nombre de la campaña real (el mismo que usa la sincronización
  // de gasto) permite unir leads y costo. Best-effort: sin token o con error, se usa el titular.
  const campaignName = await metaCampaignNameForAd(referral.adId).catch(() => null);
  const { error } = await supabase.from("acquisition_events").insert({
    event_type: "whatsapp_click",
    attribution_id: attributionId,
    session_id: clean(`ctwa:${referral.ctwaClid ?? referral.adId ?? attributionId}`, 80),
    source: "meta",
    medium: "paid_social",
    campaign: clean(campaignName, 160) ?? clean(referral.headline, 160) ?? (referral.adId ? `anuncio ${referral.adId}`.slice(0, 160) : "anuncio de meta"),
    content: clean(referral.adId, 160),
    term: null,
    landing_path: "/whatsapp-ad",
    referrer: clean(referral.sourceUrl, 500),
    metadata: {
      destination_type: "comercial",
      cta_location: "meta_ctwa",
      ...(referral.sourceType ? { source_type: referral.sourceType.slice(0, 40) } : {}),
      ...(referral.ctwaClid ? { ctwa_clid: referral.ctwaClid.slice(0, 100) } : {}),
    },
  });
  if (error) {
    console.error(`[acquisition] meta_referral_failed code=${error.code}`);
    return null;
  }
  return attributionId;
}

/**
 * UTMs del clic a WhatsApp (sitio o anuncio de Meta) para guardarlos en el alta de Nasus Assistant
 * que empieza por WhatsApp. Sin datos personales: solo origen, medio, campaña y anuncio.
 */
export async function atribucionDeClic(attributionId: string): Promise<Record<string, string> | null> {
  const supabase = createServiceClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from("acquisition_events")
    .select("source,medium,campaign,content,term,metadata")
    .eq("attribution_id", attributionId)
    .eq("event_type", "whatsapp_click")
    .maybeSingle();
  if (!data) return null;
  const out: Record<string, string> = { canal: "whatsapp" };
  for (const k of ["source", "medium", "campaign", "content", "term"] as const) {
    const v = data[k];
    if (typeof v === "string" && v) out[k] = v.slice(0, 120);
  }
  const cta = (data.metadata as Record<string, unknown> | null)?.cta_location;
  if (typeof cta === "string" && cta) out.cta = cta.slice(0, 60);
  return out;
}

export async function resolveAndAssociateAttribution(attributionId: string, numero: string): Promise<void> {
  const supabase = createServiceClient();
  if (!supabase) return;
  const { data } = await supabase
    .from("acquisition_events")
    .select("id")
    .eq("attribution_id", attributionId)
    .eq("event_type", "whatsapp_click")
    .maybeSingle();
  if (!data) return;
  await supabase
    .from("whatsapp_leads")
    .update({ acquisition_event_id: data.id })
    .eq("numero", numero)
    .is("acquisition_event_id", null);
}

/**
 * Sin código visible: si el primer mensaje es exactamente la frase prellenada de un botón del
 * sitio, se liga con el clic más reciente de ese botón (últimos 30 min) que todavía no tenga
 * un lead asociado. Es una coincidencia por ventana de tiempo, no exacta: con poco volumen
 * acierta casi siempre. Devuelve el attribution_id o null.
 */
export async function resolveAttributionByPhrase(text: string | null | undefined): Promise<string | null> {
  const match = ctaLocationFromPhrase(text);
  if (!match) return null;
  const supabase = createServiceClient();
  if (!supabase) return null;
  const since = new Date(Date.now() - 30 * 60_000).toISOString();
  const query = supabase
    .from("acquisition_events")
    .select("id, attribution_id")
    .eq("event_type", "whatsapp_click")
    .not("attribution_id", "is", null)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(10);
  const { data } = await (match.demo
    ? query.eq("metadata->>destination_type", "demo")
    : query.eq("metadata->>destination_type", "comercial").eq("metadata->>cta_location", match.ctaLocation));
  if (!data?.length) return null;
  const ids = data.map(row => row.id);
  const { data: used } = await supabase.from("whatsapp_leads").select("acquisition_event_id").in("acquisition_event_id", ids);
  const taken = new Set((used ?? []).map(row => row.acquisition_event_id));
  return data.find(row => !taken.has(row.id))?.attribution_id ?? null;
}
