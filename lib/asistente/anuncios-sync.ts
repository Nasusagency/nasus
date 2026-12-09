import "server-only";

import { createServiceClient } from "@/lib/supabase/service";
import { fetchMetaAdsMetrics } from "@/lib/meta-ads/sync";
import { fetchGoogleAdsMetrics } from "@/lib/google-ads/sync";
import { MetaAdsSyncError } from "@/lib/meta-ads/core";
import { GoogleAdsSyncError } from "@/lib/google-ads/core";
import { moduloActivo } from "./modulos";
import type { Plan } from "./core";
import type { MetricaAnuncio } from "./anuncios";

/**
 * Sincronización de anuncios por negocio (Pro Max). Usa las mismas credenciales de Nasus: el cliente
 * comparte su cuenta de Meta con el Business Manager de Nasus y vincula su Google Ads a la cuenta de
 * administrador. Un error se guarda como código («meta:permission_denied»); nunca datos en consola.
 */

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_base");
  return c;
}

interface EspacioAnuncios { id: string; plan: Plan; modulos: Record<string, boolean> | null; estado: string; meta_ad_account_id: string | null; google_ads_customer_id: string | null }

const codigo = (plataforma: string, err: unknown) =>
  `${plataforma}:${err instanceof MetaAdsSyncError || err instanceof GoogleAdsSyncError ? err.code : "api_error"}`.slice(0, 40);

export async function sincronizarEspacio(e: EspacioAnuncios, dias = 3): Promise<{ filas: number; error: string | null }> {
  const filas: Array<MetricaAnuncio & { espacio_id: string; synced_at: string }> = [];
  const errores: string[] = [];
  const ahora = new Date().toISOString();
  if (e.meta_ad_account_id) {
    try {
      const r = await fetchMetaAdsMetrics({ days: dias, accountId: e.meta_ad_account_id });
      for (const m of r.metrics) filas.push({ espacio_id: e.id, plataforma: "meta", campana_id: m.campaignId.slice(0, 40), campana: m.campaignName.slice(0, 200), fecha: m.date, impresiones: m.impressions, clics: m.clicks, gasto: m.spend, conversiones: m.conversions ?? 0, conversaciones: m.conversations ?? 0, valor: m.conversionValue ?? 0, moneda: r.currency, synced_at: ahora });
    } catch (err) { errores.push(codigo("meta", err)); }
  }
  if (e.google_ads_customer_id) {
    try {
      const r = await fetchGoogleAdsMetrics({ days: dias, customerId: e.google_ads_customer_id });
      for (const m of r.metrics) filas.push({ espacio_id: e.id, plataforma: "google", campana_id: m.campaignId.slice(0, 40), campana: m.campaignName.slice(0, 200), fecha: m.date, impresiones: Math.round(m.impressions), clics: Math.round(m.clicks), gasto: Math.round(m.spend * 100) / 100, conversiones: m.conversions ?? 0, conversaciones: 0, valor: m.conversionValue ?? 0, moneda: r.currency, synced_at: ahora });
    } catch (err) { errores.push(codigo("google", err)); }
  }
  if (filas.length) {
    const { error } = await db().from("asistente_anuncios_metricas").upsert(filas, { onConflict: "espacio_id,plataforma,campana_id,fecha" });
    if (error) errores.push("base:guardar");
  }
  const error = errores[0] ?? null;
  await db().from("asistente_espacios").update({ anuncios_error: error, ...(errores.length < (Number(!!e.meta_ad_account_id) + Number(!!e.google_ads_customer_id)) ? { anuncios_sync_at: ahora } : {}) }).eq("id", e.id);
  return { filas: filas.length, error };
}

const COLS = "id,plan,modulos,estado,meta_ad_account_id,google_ads_customer_id";

/** Cron diario: todos los espacios con el módulo encendido y alguna cuenta conectada. */
export async function sincronizarAnuncios(dias = 3): Promise<{ espacios: number; filas: number; errores: number }> {
  const { data, error } = await db().from("asistente_espacios").select(COLS).neq("estado", "vencido")
    .or("meta_ad_account_id.not.is.null,google_ads_customer_id.not.is.null").limit(200);
  if (error) throw new Error("asistente_anuncios_lectura");
  const espacios = ((data ?? []) as EspacioAnuncios[]).filter((e) => moduloActivo(e.plan, e.modulos, "anuncios"));
  let filas = 0, errores = 0;
  for (const e of espacios) {
    const r = await sincronizarEspacio(e, dias).catch(() => ({ filas: 0, error: "fallo" }));
    filas += r.filas;
    if (r.error) errores++;
  }
  return { espacios: espacios.length, filas, errores };
}

/** Alta manual de la agencia: guarda las cuentas y trae 30 días de una vez. */
export async function conectarCuentas(espacioId: string, cuentas: { meta: string | null; google: string | null }): Promise<{ filas: number; error: string | null }> {
  const { error } = await db().from("asistente_espacios").update({ meta_ad_account_id: cuentas.meta, google_ads_customer_id: cuentas.google, anuncios_error: null }).eq("id", espacioId);
  if (error) throw new Error("asistente_anuncios_guardar");
  const { data } = await db().from("asistente_espacios").select(COLS).eq("id", espacioId).single();
  const e = data as EspacioAnuncios | null;
  if (!e || (!e.meta_ad_account_id && !e.google_ads_customer_id)) return { filas: 0, error: null };
  return sincronizarEspacio(e, 30);
}

export async function listarMetricas(espacioId: string, desde: string): Promise<MetricaAnuncio[]> {
  const { data, error } = await db().from("asistente_anuncios_metricas").select("plataforma,campana_id,campana,fecha,impresiones,clics,gasto,conversiones,conversaciones,valor,moneda")
    .eq("espacio_id", espacioId).gte("fecha", desde).order("fecha", { ascending: false }).limit(5000);
  if (error) throw new Error("asistente_anuncios_lectura");
  return ((data ?? []) as Array<Record<string, unknown>>).map((f) => ({ ...(f as unknown as MetricaAnuncio), gasto: Number(f.gasto), conversiones: Number(f.conversiones ?? 0), conversaciones: Number(f.conversaciones ?? 0), valor: Number(f.valor ?? 0) }));
}

/** Qué plataformas tiene conectadas el espacio. */
export async function cuentasAnuncios(espacioId: string): Promise<{ meta: boolean; google: boolean; sync_at: string | null; error: string | null }> {
  const { data, error } = await db().from("asistente_espacios").select("meta_ad_account_id,google_ads_customer_id,anuncios_sync_at,anuncios_error").eq("id", espacioId).single();
  if (error || !data) throw new Error("asistente_espacio_lectura");
  return { meta: !!data.meta_ad_account_id, google: !!data.google_ads_customer_id, sync_at: data.anuncios_sync_at, error: data.anuncios_error };
}
