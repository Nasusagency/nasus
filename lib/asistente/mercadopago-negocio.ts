import "server-only";
/**
 * Mercado Pago DEL NEGOCIO (caja, fase 3b). El dueño conecta su propia cuenta con OAuth (la app de Nasus en
 * Mercado Pago, sin comisión para Nasus): el dinero va directo a su cuenta y Nasus nunca lo toca.
 * El token vive solo en Vault (funciones de redes, clave <espacio>:mpago:<user_id>); un trigger lo borra al
 * borrar la fila. Errores: solo códigos («mp_<paso>»), nunca el token ni datos del pagador.
 */
import { createServiceClient } from "@/lib/supabase/service";

const API = "https://api.mercadopago.com";
const sitio = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
export const redirectUriMp = () => `${sitio()}/api/asistente/redes/callback/mercadopago`;
const DEFAULT_INTEGRATOR_ID = "dev_3f9afaf7e9d011f1b80f56d281701d23";
const integratorId = () => process.env.MERCADOPAGO_INTEGRATOR_ID?.trim() || DEFAULT_INTEGRATOR_ID;
const cred = () => ({ id: process.env.MERCADOPAGO_CLIENT_ID?.trim() || "", secret: process.env.MERCADOPAGO_CLIENT_SECRET?.trim() || "" });

/** Encendido a propósito (`ASISTENTE_MP_COBROS=true`) y con las llaves de la app de Mercado Pago de Nasus. */
export const mpNegocioConfigurado = () => process.env.ASISTENTE_MP_COBROS === "true" && !!cred().id && !!cred().secret;

export function urlAutorizarMp(state: string): string {
  const { id } = cred();
  if (!id) throw new Error("mp_sin_llaves");
  return `https://auth.mercadopago.com.mx/authorization?${new URLSearchParams({ client_id: id, response_type: "code", platform_id: "mp", state, redirect_uri: redirectUriMp() })}`;
}

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_base");
  return c;
}
const pedir = (url: string, init?: RequestInit) => fetch(url, { ...init, signal: AbortSignal.timeout(15_000), cache: "no-store" }).catch(() => null);
const claveVault = (espacioId: string, userId: string) => `${espacioId}:mpago:${userId}`;

interface TokenMp { access_token: string; refresh_token: string; expira: number }
interface RespuestaToken { access_token?: string; refresh_token?: string; user_id?: number | string; expires_in?: number }

async function pedirToken(cuerpo: Record<string, string>, codigo: string): Promise<{ token: TokenMp; userId: string }> {
  const { id, secret } = cred();
  const r = await pedir(`${API}/oauth/token`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ client_id: id, client_secret: secret, ...cuerpo }) });
  if (!r || !r.ok) throw new Error(codigo);
  const j = await r.json().catch(() => ({})) as RespuestaToken;
  const userId = String(j.user_id ?? "");
  if (!j.access_token || !j.refresh_token || !/^[0-9]{1,20}$/.test(userId)) throw new Error(codigo);
  return { token: { access_token: j.access_token, refresh_token: j.refresh_token, expira: Date.now() + (j.expires_in ?? 15_552_000) * 1000 }, userId };
}

/** Canjea el código del regreso y guarda la cuenta (reemplaza la anterior del negocio, si había otra). */
export async function conectarMp(espacioId: string, miembroId: string | null, code: string): Promise<void> {
  const { token, userId } = await pedirToken({ grant_type: "authorization_code", code, redirect_uri: redirectUriMp() }, "mp_canje");
  let nombre: string | null = null;
  const yo = await pedir(`${API}/users/me`, { headers: { authorization: `Bearer ${token.access_token}` } });
  if (yo?.ok) {
    const j = await yo.json().catch(() => ({})) as { nickname?: string };
    nombre = typeof j.nickname === "string" ? j.nickname.slice(0, 80) : null;
  }
  const anterior = await cuentaMpDe(espacioId);
  // Primero la fila (si se borra en medio, el trigger se lleva el secreto) y luego Vault.
  if (anterior && anterior.mp_user_id !== userId) {
    const { error } = await db().from("asistente_mp_cuentas").delete().eq("espacio_id", espacioId);
    if (error) throw new Error("mp_guardar");
  }
  const { error } = await db().from("asistente_mp_cuentas").upsert({
    espacio_id: espacioId, mp_user_id: userId, nombre, conectado_por: miembroId, estado: "conectada", error: null,
    expira_at: new Date(token.expira).toISOString(), updated_at: new Date().toISOString(),
  });
  if (error) throw new Error("mp_guardar");
  const v = await db().rpc("asistente_redes_token_guardar", { clave: claveVault(espacioId, userId), token: JSON.stringify(token) });
  if (v.error) throw new Error("mp_vault");
}

export interface CuentaMp { mp_user_id: string; nombre: string | null; estado: "conectada" | "con_error"; error: string | null; expira_at: string | null }
export async function cuentaMpDe(espacioId: string): Promise<CuentaMp | null> {
  const { data, error } = await db().from("asistente_mp_cuentas").select("mp_user_id,nombre,estado,error,expira_at").eq("espacio_id", espacioId).maybeSingle();
  if (error) throw new Error("mp_lectura");
  return (data as CuentaMp | null) ?? null;
}

export async function desconectarMp(espacioId: string): Promise<void> {
  const { error } = await db().from("asistente_mp_cuentas").delete().eq("espacio_id", espacioId);
  if (error) throw new Error("mp_borrar");
}

const marcarError = (espacioId: string, codigo: string) =>
  db().from("asistente_mp_cuentas").update({ estado: "con_error", error: codigo.slice(0, 60), updated_at: new Date().toISOString() }).eq("espacio_id", espacioId).then(() => undefined, () => undefined);

/** Token vigente del negocio; si vence en menos de 7 días se renueva. null si no hay cuenta o falló. */
async function tokenDe(espacioId: string, cuenta: CuentaMp): Promise<string | null> {
  const { data, error } = await db().rpc("asistente_redes_token_leer", { clave: claveVault(espacioId, cuenta.mp_user_id) });
  if (error || typeof data !== "string") return null;
  let t: TokenMp;
  try { t = JSON.parse(data) as TokenMp; } catch { return null; }
  if (t.expira - Date.now() > 7 * 86_400_000) return t.access_token;
  try {
    const nuevo = await pedirToken({ grant_type: "refresh_token", refresh_token: t.refresh_token }, "mp_renovar");
    if (nuevo.userId !== cuenta.mp_user_id) throw new Error("mp_renovar");
    await db().from("asistente_mp_cuentas").update({ expira_at: new Date(nuevo.token.expira).toISOString(), estado: "conectada", error: null, updated_at: new Date().toISOString() }).eq("espacio_id", espacioId).eq("mp_user_id", cuenta.mp_user_id);
    await db().rpc("asistente_redes_token_guardar", { clave: claveVault(espacioId, cuenta.mp_user_id), token: JSON.stringify(nuevo.token) });
    return nuevo.token.access_token;
  } catch {
    // Mientras no venza, el token viejo sigue sirviendo.
    if (t.expira > Date.now()) return t.access_token;
    await marcarError(espacioId, "mp_token_vencido");
    return null;
  }
}

/**
 * Preferencia de Checkout Pro con la cuenta del negocio: un solo concepto por el total, vence en 24 h.
 * `external_reference` = id del cobro (no lleva datos del cliente). El aviso llega a nuestra URL firmada.
 */
export async function crearPreferenciaMp(espacioId: string, cuenta: CuentaMp, datos: { cobroId: string; titulo: string; monto: number; avisoUrl: string }): Promise<{ id: string; enlace: string }> {
  const token = await tokenDe(espacioId, cuenta);
  if (!token) throw new Error("mp_sin_token");
  const r = await pedir(`${API}/checkout/preferences`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "x-integrator-id": integratorId(), "x-idempotency-key": datos.cobroId },
    body: JSON.stringify({
      items: [{ id: datos.cobroId, title: datos.titulo.slice(0, 120), quantity: 1, unit_price: datos.monto, currency_id: "MXN" }],
      external_reference: datos.cobroId,
      notification_url: datos.avisoUrl,
      expires: true,
      expiration_date_to: new Date(Date.now() + 24 * 3_600_000).toISOString(),
    }),
  });
  if (!r) throw new Error("mp_red");
  if (r.status === 401 || r.status === 403) { await marcarError(espacioId, "mp_sin_permiso"); throw new Error("mp_sin_permiso"); }
  if (!r.ok) throw new Error(`mp_preferencia_${r.status}`);
  const j = await r.json().catch(() => ({})) as { id?: string; init_point?: string };
  if (!j.id || !j.init_point || !/^https:\/\/[a-z0-9.-]*mercadopago\.com(\.mx)?\//.test(j.init_point)) throw new Error("mp_preferencia");
  return { id: String(j.id).slice(0, 80), enlace: j.init_point };
}

export interface PagoMp { id: string; status: string; monto: number; moneda: string; referencia: string | null; cobrador: string | null }
const aPago = (j: Record<string, unknown>): PagoMp => ({
  id: String(j.id ?? ""), status: String(j.status ?? ""), monto: Number(j.transaction_amount ?? 0), moneda: String(j.currency_id ?? ""),
  referencia: typeof j.external_reference === "string" ? j.external_reference : null,
  cobrador: j.collector_id != null ? String(j.collector_id) : (j.collector && typeof j.collector === "object" && "id" in j.collector ? String((j.collector as { id: unknown }).id) : null),
});

/** Un pago por id, leído con el token del negocio (el aviso no se cree: se consulta). */
export async function leerPagoMp(espacioId: string, cuenta: CuentaMp, pagoId: string): Promise<PagoMp | null> {
  if (!/^[0-9]{1,20}$/.test(pagoId)) return null;
  const token = await tokenDe(espacioId, cuenta);
  if (!token) return null;
  const r = await pedir(`${API}/v1/payments/${pagoId}`, { headers: { authorization: `Bearer ${token}` } });
  if (!r?.ok) return null;
  return aPago(await r.json().catch(() => ({})) as Record<string, unknown>);
}

/** Pagos aprobados de un cobro (por si el aviso de Mercado Pago no llegó). */
export async function buscarPagosMp(espacioId: string, cuenta: CuentaMp, cobroId: string): Promise<PagoMp[]> {
  const token = await tokenDe(espacioId, cuenta);
  if (!token) return [];
  const r = await pedir(`${API}/v1/payments/search?${new URLSearchParams({ external_reference: cobroId, status: "approved", limit: "5" })}`, { headers: { authorization: `Bearer ${token}` } });
  if (!r?.ok) return [];
  const j = await r.json().catch(() => ({})) as { results?: Array<Record<string, unknown>> };
  return (j.results ?? []).map(aPago);
}
