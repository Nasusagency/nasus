import "server-only";
/**
 * Cuenta publicitaria de Meta del negocio (fase 1 de «lanzar anuncios», docs/asistente-anuncios-meta.md).
 * El negocio entra con Login for Business (`META_ANUNCIOS_CONFIG_ID`, permisos ads_management y ads_read) y elige
 * qué cuentas comparte. El token va directo a Vault (mismas funciones que redes, red «metaads»); en la tabla solo
 * id, nombre, moneda, zona horaria y estado. Todo filtrado por espacio_id. Nunca en consola (solo códigos).
 */
import { createServiceClient } from "@/lib/supabase/service";
import { expiraEn, type TokenRed } from "./redes";
import { limpiarCuentaAds, transformarCuentasAds, type CuentaAnunciosMeta } from "./anuncios-crear";

const sitio = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
const version = () => process.env.META_GRAPH_VERSION || "v23.0";
const GRAPH = () => `https://graph.facebook.com/${version()}`;
/** URL fija que se registra en la app de Meta (comparte ruta y cookie con el regreso de redes). */
export const redirectUriAnuncios = () => `${sitio()}/api/asistente/redes/callback/meta_ads`;

const env = (...nombres: string[]) => nombres.map((n) => process.env[n]).find((v) => !!v) || "";
export function credenciales(): { id: string; secret: string } | null {
  const id = env("META_REDES_APP_ID", "META_APP_ID", "NEXT_PUBLIC_META_APP_ID");
  const secret = env("META_REDES_APP_SECRET", "META_APP_SECRET", "WHATSAPP_APP_SECRET");
  return id && secret ? { id, secret } : null;
}

/** Se enciende a propósito: la app necesita acceso avanzado a ads_management (App Review) y su propia configuración. */
export const anunciosConfigurado = () => process.env.ASISTENTE_ANUNCIOS_CREAR === "true" && !!process.env.META_ANUNCIOS_CONFIG_ID && !!credenciales();

const qs = (o: Record<string, string>) => new URLSearchParams(o).toString();

export function urlAutorizarAnuncios(state: string): string {
  const c = credenciales(), config = process.env.META_ANUNCIOS_CONFIG_ID;
  if (!c || !config) throw new Error("metaads_sin_llaves");
  return `https://www.facebook.com/${version()}/dialog/oauth?${qs({ client_id: c.id, redirect_uri: redirectUriAnuncios(), state, response_type: "code", config_id: config })}`;
}

const pedir = (url: string, init?: RequestInit) => fetch(url, { ...init, signal: AbortSignal.timeout(15_000), cache: "no-store" }).catch(() => null);
async function json(r: Response | null, codigo: string): Promise<Record<string, unknown>> {
  if (!r || !r.ok) throw new Error(codigo);
  return await r.json().catch(() => { throw new Error(codigo); }) as Record<string, unknown>;
}

/** Canjea el código por el token y las cuentas publicitarias que la persona compartió. */
export async function canjearAnuncios(code: string): Promise<{ token: TokenRed; cuentas: CuentaAnunciosMeta[] }> {
  const c = credenciales();
  if (!c) throw new Error("metaads_sin_llaves");
  const t = await json(await pedir(`${GRAPH()}/oauth/access_token?${qs({ client_id: c.id, client_secret: c.secret, redirect_uri: redirectUriAnuncios(), code })}`), "metaads_token");
  let access = typeof t.access_token === "string" ? t.access_token : "";
  if (!access) throw new Error("metaads_token");
  let expira = expiraEn(t.expires_in);
  // Token de usuario → larga duración (60 días). Un token de usuario del sistema de la integración no se
  // canjea (ya no vence): si el canje falla se queda el original.
  const largo = await pedir(`${GRAPH()}/oauth/access_token?${qs({ grant_type: "fb_exchange_token", client_id: c.id, client_secret: c.secret, fb_exchange_token: access })}`);
  if (largo?.ok) {
    const l = await largo.json().catch(() => null) as Record<string, unknown> | null;
    if (typeof l?.access_token === "string") { access = l.access_token; expira = expiraEn(l.expires_in); }
  }
  const r = await json(await pedir(`${GRAPH()}/me/adaccounts?${qs({ fields: "account_id,name,currency,timezone_name,account_status", limit: "25" })}`, { headers: { authorization: `Bearer ${access}` } }), "metaads_cuentas");
  // /me/adaccounts trae todo lo que la persona alcanza; solo se guardan las cuentas que eligió compartir con
  // ads_management (granular_scopes). Sin lista explícita, Meta dio el permiso sobre todas.
  const d = await json(await pedir(`${GRAPH()}/debug_token?${qs({ input_token: access })}`, { headers: { authorization: `Bearer ${c.id}|${c.secret}` } }), "metaads_scopes");
  const scopes = ((d.data as Record<string, unknown> | undefined)?.granular_scopes as { scope?: unknown; target_ids?: unknown }[] | undefined) ?? [];
  const ads = scopes.find((x) => x?.scope === "ads_management");
  if (!ads) throw new Error("metaads_sin_permiso");
  const elegidas = Array.isArray(ads.target_ids) ? new Set(ads.target_ids.map((x) => limpiarCuentaAds(x)).filter(Boolean)) : null;
  const cuentas = transformarCuentasAds(r.data, 25).filter((x) => !elegidas || elegidas.has(x.cuentaId));
  return { token: { access, expira }, cuentas };
}

// ── Tabla ───────────────────────────────────────────────────────────────────

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_supabase");
  return c;
}
const claveVault = (espacioId: string, cuentaId: string) => `${espacioId}:metaads:${cuentaId}`;

export interface CuentaAnuncios { id: string; cuenta_id: string; nombre: string | null; moneda: string | null; zona_horaria: string | null; estado_meta: number | null; estado: "conectada" | "con_error"; error: string | null; token_expira_at: string | null; updated_at: string }
const COLS = "id,cuenta_id,nombre,moneda,zona_horaria,estado_meta,estado,error,token_expira_at,updated_at";

export async function cuentasAnunciosMetaDe(espacioId: string): Promise<CuentaAnuncios[]> {
  const { data, error } = await db().from("asistente_anuncios_cuentas").select(COLS).eq("espacio_id", espacioId).order("created_at");
  if (error) throw new Error("asistente_anuncios_cuentas_lectura");
  return (data ?? []) as CuentaAnuncios[];
}

/** Primero el token en Vault, luego la fila (si la fila falla, el secreto se borra para no dejarlo huérfano). */
export async function guardarCuentasAnuncios(espacioId: string, miembroId: string | null, token: TokenRed, cuentas: CuentaAnunciosMeta[], yaConectadas: Set<string> = new Set()): Promise<number> {
  let n = 0;
  for (const c of cuentas) {
    const clave = claveVault(espacioId, c.cuentaId);
    const { error: ev } = await db().rpc("asistente_redes_token_guardar", { clave, token: JSON.stringify(token) });
    if (ev) throw new Error("asistente_anuncios_vault");
    const { error } = await db().from("asistente_anuncios_cuentas").upsert({
      espacio_id: espacioId, cuenta_id: c.cuentaId, nombre: c.nombre, moneda: c.moneda, zona_horaria: c.zonaHoraria, estado_meta: c.estadoMeta,
      estado: "conectada", error: null, token_expira_at: token.expira ?? null, conectada_por: miembroId, updated_at: new Date().toISOString(),
    }, { onConflict: "espacio_id,cuenta_id" });
    if (error) {
      // Cuenta nueva: no dejar el secreto huérfano. Ya conectada: el token anterior ya se reemplazó; se marca
      // con error para que el dueño la vuelva a conectar en vez de verla «conectada» sin servir.
      if (!yaConectadas.has(c.cuentaId)) await db().rpc("asistente_redes_token_borrar", { clave });
      else await db().from("asistente_anuncios_cuentas").update({ estado: "con_error", error: "guardar" }).eq("espacio_id", espacioId).eq("cuenta_id", c.cuentaId);
      throw new Error("asistente_anuncios_guardar");
    }
    n++;
  }
  return n;
}

/** Desconecta: borra la fila; el trigger de la migración 0068 borra su token de Vault. */
export async function desconectarCuentaAnuncios(espacioId: string, filaId: string): Promise<boolean> {
  const { data, error } = await db().from("asistente_anuncios_cuentas").delete().eq("espacio_id", espacioId).eq("id", filaId).select("id");
  if (error) throw new Error("asistente_anuncios_borrar");
  return (data ?? []).length > 0;
}

/** Token de una cuenta del espacio (para las fases que crean campañas). */
export async function tokenAnuncios(espacioId: string, cuentaId: string): Promise<TokenRed | null> {
  const { data, error } = await db().rpc("asistente_redes_token_leer", { clave: claveVault(espacioId, cuentaId) });
  if (error || typeof data !== "string") return null;
  try { return JSON.parse(data) as TokenRed; } catch { return null; }
}
