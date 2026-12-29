import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { leerTodo } from "@/lib/supabase/paginar";
import { calculateCampaignEfficiency, campaignMetricRange, sumKnown, type NullableNumber } from "@/lib/acquisition/costs";
import { selectPreferredMetricRows } from "@/lib/acquisition/campaign-metrics";
import { enPeriodo, eventosConDia, historialFunnel, mensajesConDia, totalesFunnel, type Totales } from "@/lib/acquisition/resumen";
import { diaMexico } from "@/lib/audiencia/core";
import { INICIO, limites, type Fila, type Periodo } from "@/lib/audiencia/periodo";
import { defaultAdsSyncStatuses, type AdsPlatform, type AdsSyncState } from "@/lib/acquisition/sync-status";

export type DashboardFilters = { days: number; stage?: string; lifecycle?: string; human?: boolean; archived?: boolean };
export type AdminLead = {
  id: string; numero: string; nombre_contacto: string | null; nombre_empresa: string | null; sector: string | null;
  lifecycle: string; stage: string; high_intent_detected_at: string | null; problema_descrito: string | null; servicio_probable: string | null; resumen: string | null;
  requiere_humano: boolean; created_at: string; ultima_interaccion: string; acquisition_event_id: string | null;
  source: string | null; campaign: string | null; medium: string | null;
  archived_at: string | null;
};

const COLUMNAS_LEAD = "id,numero,nombre_contacto,nombre_empresa,sector,lifecycle,stage,high_intent_detected_at,problema_descrito,servicio_probable,resumen,requiere_humano,created_at,ultima_interaccion,acquisition_event_id,archived_at,acquisition_events(source,medium,campaign)";
type Nombre = (platform: string | null | undefined, name: string | null | undefined) => string | null | undefined;

/** Id de campaña de la plataforma -> nombre sincronizado (sin filtro de fechas: el alias no caduca). */
const leerAlias = (supabase: NonNullable<ReturnType<typeof createServiceClient>>) =>
  supabase.from("acquisition_campaign_metrics").select("platform,campaign,external_campaign_id").not("external_campaign_id", "is", null).limit(2000);

/** Google manda su número de campaña en la URL ({campaignid}) y la API devuelve el nombre: aquí se unen. */
function nombreCanonico(filas: Array<{ platform: string; campaign: string; external_campaign_id: string | null }> | null): Nombre {
  const alias = new Map((filas ?? []).filter((f) => f.external_campaign_id).map((f) => [`${f.platform}::${f.external_campaign_id}`, f.campaign]));
  return (platform, name) => name ? (alias.get(`${platform ?? ""}::${name}`) ?? name) : name;
}

const aLeads = (filas: any[] | null, canon: Nombre): AdminLead[] => (filas ?? []).map((row) => {
  const attribution = Array.isArray(row.acquisition_events) ? row.acquisition_events[0] : row.acquisition_events;
  return { ...row, source: attribution?.source ?? null, medium: attribution?.medium ?? null, campaign: canon(attribution?.source, attribution?.campaign) ?? null };
});

const since = (days: number) => new Date(Date.now() - Math.max(1, Math.min(days, 365)) * 86400000).toISOString();


export type PlatformSummary = {
  platform: string; currency: string; spend: number | null; impressions: number | null; adClicks: number | null;
  visits: number; whatsappClicks: number; leads: number; campaigns: number;
  cpc: number | null; costPerVisit: number | null; costPerLead: number | null;
};

const addKnown = (a: number | null, b: number | null) => a === null && b === null ? null : (a ?? 0) + (b ?? 0);
const ratio = (num: number | null, den: number) => num === null || den <= 0 ? null : Math.round((num / den) * 100) / 100;

/** Una fila por plataforma (y moneda): lo que gastó y lo que trajo al sitio. Con ceros reales, no ocultos. */
type PerformanceLike = { platform: string; currency: string; spend: number | null; impressions: number | null; adClicks: number | null; visits?: number; whatsappClicks?: number; leads?: number };

export function summarizeByPlatform(performance: PerformanceLike[]): PlatformSummary[] {
  const map = new Map<string, PlatformSummary>();
  for (const p of performance) {
    const key = `${p.platform}::${p.currency}`;
    const row = map.get(key) ?? { platform: p.platform, currency: p.currency, spend: null, impressions: null, adClicks: null, visits: 0, whatsappClicks: 0, leads: 0, campaigns: 0, cpc: null, costPerVisit: null, costPerLead: null };
    row.spend = addKnown(row.spend, p.spend); row.impressions = addKnown(row.impressions, p.impressions); row.adClicks = addKnown(row.adClicks, p.adClicks);
    row.visits += p.visits ?? 0; row.whatsappClicks += p.whatsappClicks ?? 0; row.leads += p.leads ?? 0; row.campaigns += 1;
    map.set(key, row);
  }
  return [...map.values()].map(r => ({ ...r, cpc: ratio(r.spend, r.adClicks ?? 0), costPerVisit: ratio(r.spend, r.visits), costPerLead: ratio(r.spend, r.leads) }))
    .sort((a, b) => (b.spend ?? -1) - (a.spend ?? -1));
}

const SIN_DATOS: Totales = { visits: 0, whatsappClicks: 0, conversations: 0, leads: 0, qualified: 0, highIntent: 0, impressions: null, adClicks: null, spend: null, currency: null };

/**
 * Funnel comercial. Lee siempre todo el historial y de ahí saca el periodo: así un día vale lo mismo en los
 * filtros, en el acumulado y en la tabla día por día.
 */
export async function getAcquisitionDashboard(filters: { periodo: Periodo; source?: string; campaign?: string }) {
  const supabase = createServiceClient();
  const empty = { configured: false, ...SIN_DATOS, total: SIN_DATOS, historial: [] as Fila[], campaigns: [] as string[], recentLeads: [] as AdminLead[], campaignPerformance: [] as any[], platformSummary: [] as PlatformSummary[], manualMetricRows: [] as any[], adsSyncStatuses: defaultAdsSyncStatuses() };
  if (!supabase) return empty;
  const p = filters.periodo, inicio = limites({ desde: INICIO, hasta: INICIO }).desde;
  const [eventsResult, leadsResult, messagesResult, metricsResult, syncStatusesResult, aliasResult] = await Promise.all([
    leerTodo<{ event_type: string; session_id: string; source: string | null; campaign: string | null; created_at: string }>((a, b) => supabase.from("acquisition_events").select("event_type,session_id,source,campaign,created_at").in("event_type", ["page_view", "whatsapp_click"]).gte("created_at", inicio).order("id").range(a, b), 500_000),
    leerTodo<any>((a, b) => supabase.from("whatsapp_leads").select(COLUMNAS_LEAD).is("archived_at", null).gte("created_at", inicio).order("ultima_interaccion", { ascending: false }).order("id").range(a, b)),
    leerTodo<{ conversation_id: string | null; numero: string; created_at: string }>((a, b) => supabase.from("whatsapp_mensajes").select("conversation_id,numero,created_at").eq("direccion", "entrante").gte("created_at", inicio).order("id").range(a, b), 500_000),
    leerTodo<any>((a, b) => supabase.from("acquisition_campaign_metrics").select("id,platform,campaign,metric_date,impressions,ad_clicks,spend,currency,daily_budget,total_budget,source_type").gte("metric_date", INICIO).order("metric_date", { ascending: false }).order("id").range(a, b)),
    supabase.from("acquisition_ads_sync_status").select("platform,status,last_success_at,last_attempt_at,last_error_code").in("platform", ["google", "meta", "chatgpt"]),
    leerAlias(supabase),
  ]);
  if (eventsResult.error || leadsResult.error || messagesResult.error || metricsResult.error) return empty;
  // Gasto, visitas y leads de una misma campaña caen en una sola tarjeta.
  const canon = nombreCanonico(aliasResult.data);
  const allEvents = eventsResult.data.map((e) => ({ ...e, campaign: canon(e.source, e.campaign) }));
  const deFiltro = (source: string | null | undefined, campaign: string | null | undefined) => (!filters.source || source === filters.source) && (!filters.campaign || campaign === filters.campaign);
  const leadsTodos = aLeads(leadsResult.data, canon).filter((l) => deFiltro(l.source, l.campaign)).map((l) => ({ ...l, dia: diaMexico(l.created_at) }));
  const attributedNumbers = new Set(leadsTodos.map((lead) => lead.numero));
  const metricasTodas = metricsResult.data.filter((row) => deFiltro(row.platform, row.campaign)).map((row) => ({ ...row, dia: row.metric_date as string }));
  const todo = {
    events: eventosConDia(allEvents.filter((e) => deFiltro(e.source, e.campaign))),
    leads: leadsTodos,
    messages: mensajesConDia(messagesResult.data.filter((m) => !filters.source && !filters.campaign || attributedNumbers.has(m.numero))),
    metrics: selectPreferredMetricRows(metricasTodas),
  };
  const { events, leads, messages, metrics: metricRows } = enPeriodo(todo, p);
  const keys = new Set<string>();
  metricRows.forEach(row => keys.add(`${row.platform}::${row.campaign}::${row.currency}`));
  events.filter(e => e.campaign).forEach(e => keys.add(`${e.source ?? "otros"}::${e.campaign}::${metricRows.find(r => r.platform === e.source && r.campaign === e.campaign)?.currency ?? "MXN"}`));
  const campaignPerformance = [...keys].map(key => {
    const [platform, campaignName, currency] = key.split("::");
    const rows = metricRows.filter(r => r.platform === platform && r.campaign === campaignName && r.currency === currency);
    const ownedEvents = events.filter(e => e.source === platform && e.campaign === campaignName);
    const campaignLeads = leads.filter(l => l.source === platform && l.campaign === campaignName);
    const numbers = new Set(leadsTodos.filter(l => l.source === platform && l.campaign === campaignName).map(l => l.numero));
    const owned = {
      visits: new Set(ownedEvents.filter(e => e.event_type === "page_view").map(e => e.session_id)).size,
      whatsappClicks: ownedEvents.filter(e => e.event_type === "whatsapp_click").length,
      conversations: new Set(messages.filter(m => numbers.has(m.numero)).map(m => m.conversation_id)).size,
      leads: campaignLeads.length, qualified: campaignLeads.filter(l => l.stage === "qualified").length, highIntent: campaignLeads.filter(l => Boolean(l.high_intent_detected_at)).length,
    };
    const external = { impressions: sumKnown(rows.map(r => r.impressions === null ? null : Number(r.impressions))), adClicks: sumKnown(rows.map(r => r.ad_clicks === null ? null : Number(r.ad_clicks))), spend: sumKnown(rows.map(r => r.spend === null ? null : Number(r.spend))) };
    return { platform, campaign: campaignName, currency, rows, ...owned, ...external, ...calculateCampaignEfficiency({ ...external, ...owned }) };
  }).sort((a, b) => (b.spend ?? -1) - (a.spend ?? -1));
  const statusRows = syncStatusesResult.data ?? [];
  const adsSyncStatuses = defaultAdsSyncStatuses().map(fallback => {
    const row = statusRows.find(item => item.platform === fallback.platform);
    return row ? { platform: row.platform as AdsPlatform, status: row.status as AdsSyncState, lastSuccessAt: row.last_success_at, lastAttemptAt: row.last_attempt_at, lastErrorCode: row.last_error_code } : fallback;
  });
  return {
    configured: true,
    ...totalesFunnel({ events, leads, messages, metrics: metricRows }),
    total: totalesFunnel(todo),
    historial: historialFunnel(todo, INICIO),
    campaigns: [...new Set([...(allEvents.map((e) => e.campaign).filter(Boolean) as string[]), ...metricsResult.data.map(row => row.campaign as string)])].sort(),
    recentLeads: leadsTodos.filter((l) => { const d = diaMexico(l.ultima_interaccion); return d >= p.desde && d <= p.hasta; }).slice(0, 8),
    manualMetricRows: metricasTodas.filter(row => row.source_type === "manual" && row.dia >= p.desde && row.dia <= p.hasta),
    campaignPerformance,
    platformSummary: summarizeByPlatform(campaignPerformance),
    adsSyncStatuses,
  };
}

/** Lista de contactos: solo lee contactos y nombres de campaña (no arma todo el Dashboard). */
export async function getAdminLeads(filters: DashboardFilters): Promise<AdminLead[]> {
  const supabase = createServiceClient();
  if (!supabase) return [];
  let consulta = supabase.from("whatsapp_leads").select(COLUMNAS_LEAD).gte("ultima_interaccion", since(filters.days));
  consulta = filters.archived ? consulta.not("archived_at", "is", null) : consulta.is("archived_at", null);
  if (filters.stage) consulta = consulta.eq("stage", filters.stage);
  if (filters.lifecycle) consulta = consulta.eq("lifecycle", filters.lifecycle);
  if (filters.human) consulta = consulta.eq("requiere_humano", true);
  const [leads, alias] = await Promise.all([consulta.order("ultima_interaccion", { ascending: false }).limit(1000), leerAlias(supabase)]);
  return aLeads(leads.data, nombreCanonico(alias.data));
}

export async function getAdminLead(id: string) {
  const supabase = createServiceClient();
  if (!supabase) return null;
  const { data: lead } = await supabase.from("whatsapp_leads")
    .select("id,numero,nombre_contacto,nombre_empresa,sector,lifecycle,stage,high_intent_detected_at,responsible,converted_at,converted_by,problema_descrito,servicio_probable,resumen,requiere_humano,razon_handoff,ultima_interaccion,created_at,acquisition_event_id,archived_at,archived_by,acquisition_events(attribution_id,session_id,source,medium,campaign,content,term,landing_path,created_at)")
    .eq("id", id).maybeSingle();
  if (!lead) return null;
  const attribution: any = Array.isArray(lead.acquisition_events) ? lead.acquisition_events[0] : lead.acquisition_events;
  const [messages, requirements, proposals, activities, suggestions, conversations, firstMessage, sessionEvents, metricRows, quotes, payments] = await Promise.all([
    supabase.from("whatsapp_mensajes").select("id,direccion,contenido,created_at").eq("numero", lead.numero).order("created_at", { ascending: false }).limit(20),
    supabase.from("whatsapp_requerimientos").select("id,tipo,resumen,prioridad,estado,created_at").eq("numero_contacto", lead.numero).order("created_at", { ascending: false }).limit(20),
    supabase.from("crm_proposals").select("id,slug,title,status,value,currency,generated_at,sent_at,updated_at").eq("contact_id", lead.id).order("updated_at", { ascending: false }).limit(20),
    supabase.from("crm_activities").select("id,event_type,actor,actor_user_id,old_value,new_value,metadata,created_at").eq("contact_id", lead.id).order("created_at", { ascending: false }).limit(100),
    supabase.from("crm_suggestions").select("id,suggestion_type,status,reason,proposal_id,created_at").eq("contact_id", lead.id).order("created_at", { ascending: false }).limit(20),
    supabase.from("whatsapp_conversations").select("conversation_id,mode,status,updated_at").eq("numero", lead.numero).order("updated_at", { ascending: false }).limit(100),
    supabase.from("whatsapp_mensajes").select("created_at").eq("numero", lead.numero).eq("direccion", "entrante").order("created_at", { ascending: true }).limit(1).maybeSingle(),
    attribution?.session_id ? supabase.from("acquisition_events").select("event_type,session_id,created_at").eq("session_id", attribution.session_id).order("created_at", { ascending: true }).limit(10000) : Promise.resolve({ data: [] }),
    attribution?.source && attribution?.campaign ? supabase.from("acquisition_campaign_metrics").select("platform,campaign,metric_date,impressions,ad_clicks,spend,currency,source_type").eq("platform", attribution.source).eq("campaign", attribution.campaign).order("metric_date", { ascending: true }).limit(5000) : Promise.resolve({ data: [] }),
    supabase.from("crm_quotes").select("id,title,status,total,currency,version,revision,updated_at").eq("contact_id", lead.id).order("updated_at", { ascending: false }).limit(20),
    supabase.from("crm_payments").select("id,amount,currency,status,description,due_at,paid_at,public_token,created_at").eq("contact_id", lead.id).order("created_at", { ascending: false }).limit(20),
  ]);
  const rows: any[] = selectPreferredMetricRows(metricRows.data ?? []);
  let campaignPerformance = null;
  if (rows.length > 0 && attribution?.source && attribution?.campaign) {
    const metricRange = campaignMetricRange(rows)!;
    const rangeStart = `${metricRange.start}T00:00:00.000Z`;
    const rangeEnd = new Date(`${metricRange.end}T00:00:00.000Z`); rangeEnd.setUTCDate(rangeEnd.getUTCDate() + 1);
    const [campaignEventsResult, campaignLeadsResult] = await Promise.all([
      leerTodo<{ event_type: string; session_id: string }>((a, b) => supabase.from("acquisition_events").select("event_type,session_id").eq("source", attribution.source).eq("campaign", attribution.campaign).gte("created_at", rangeStart).lt("created_at", rangeEnd.toISOString()).order("id").range(a, b), 100_000),
      supabase.from("whatsapp_leads").select("numero,stage,high_intent_detected_at,acquisition_events!inner(source,campaign)").eq("acquisition_events.source", attribution.source).eq("acquisition_events.campaign", attribution.campaign).gte("created_at", rangeStart).lt("created_at", rangeEnd.toISOString()).limit(5000),
    ]);
    const campaignLeads: any[] = campaignLeadsResult.data ?? []; const numbers = campaignLeads.map(item => item.numero);
    const campaignMessages = numbers.length ? await supabase.from("whatsapp_mensajes").select("conversation_id").in("numero", numbers).eq("direccion", "entrante").gte("created_at", rangeStart).lt("created_at", rangeEnd.toISOString()).limit(10000) : { data: [] };
    const campaignEvents = campaignEventsResult.data ?? [];
    const currencies = new Set(rows.filter(row => row.spend !== null).map(row => row.currency));
    const external = { impressions: sumKnown(rows.map(row => row.impressions === null ? null : Number(row.impressions))), adClicks: sumKnown(rows.map(row => row.ad_clicks === null ? null : Number(row.ad_clicks))), spend: currencies.size <= 1 ? sumKnown(rows.map(row => row.spend === null ? null : Number(row.spend))) : null };
    const owned = { visits: new Set(campaignEvents.filter(event => event.event_type === "page_view").map(event => event.session_id)).size, whatsappClicks: campaignEvents.filter(event => event.event_type === "whatsapp_click").length, conversations: new Set((campaignMessages.data ?? []).map(message => message.conversation_id)).size, leads: campaignLeads.length, qualified: campaignLeads.filter(item => item.stage === "qualified").length, highIntent: campaignLeads.filter(item => Boolean(item.high_intent_detected_at)).length };
    campaignPerformance = { ...external, ...owned, currency: rows[0].currency, sourceTypes: [...new Set(rows.map(row => row.source_type))], rangeStart: metricRange.start, rangeEnd: metricRange.end, ...calculateCampaignEfficiency({ ...external, ...owned }) };
  }
  const exactEvents: any[] = sessionEvents.data ?? [];
  return { lead, messages: messages.data ?? [], requirements: requirements.data ?? [], proposals: proposals.data ?? [], activities: activities.data ?? [], suggestions: suggestions.data ?? [], conversations: conversations.data ?? [], quotes: quotes.data ?? [], payments: payments.data ?? [], acquisition: { attribution, firstInteractionAt: firstMessage.data?.created_at ?? null, sessions: exactEvents.some(event => event.event_type === "page_view") ? new Set(exactEvents.map(event => event.session_id)).size : null, pageViews: exactEvents.filter(event => event.event_type === "page_view").length, whatsappClicks: exactEvents.filter(event => event.event_type === "whatsapp_click").length, conversationStarted: Boolean(firstMessage.data), campaignPerformance } };
}
