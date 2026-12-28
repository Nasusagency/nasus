import "server-only";
import * as store from "./store";
import type { EspacioPrueba } from "./core";
import { fechaProveedor } from "./membresia";
import { PRECIO_BASICA_DEFAULT, precioBasicaHoy, type PlanId } from "./planes";

/**
 * Suscripción de Nasus Assistant en PayPal (Subscriptions API v1): los planes (con 5 días de prueba y cobro
 * mensual en MXN) se crean una vez con `npm run paypal:planes` y sus ids van en PAYPAL_PLAN_*. Aquí solo se
 * crea la suscripción de un negocio, se consulta, se cancela y se procesa el webhook. El estado real SIEMPRE se
 * consulta a PayPal (el cuerpo del webhook no se usa para decidir). No se guarda el correo ni datos de pago:
 * solo el id de la suscripción y la referencia `asi_…`. Errores: solo códigos.
 */
type Estado = NonNullable<EspacioPrueba["mp_estado"]>;

const sitio = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
const base = () => (process.env.PAYPAL_ENV === "sandbox" ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com");
const env = (k: string) => process.env[k]?.trim() || "";

export const paypalConfigurado = (): boolean => !!env("PAYPAL_CLIENT_ID") && !!env("PAYPAL_CLIENT_SECRET");

/**
 * Plan de PayPal para un plan de Nasus. La Básica cambia de precio con la promoción: si hay promoción vigente se
 * usa PAYPAL_PLAN_BASICA_PROMO y, sin él, la Básica no se ofrece por PayPal (nunca se cobra un precio equivocado).
 */
export function planPaypalDe(plan: PlanId, normalBasica: number = PRECIO_BASICA_DEFAULT, ahora: number = Date.now()): string | null {
  if (plan === "pro") return env("PAYPAL_PLAN_PRO") || null;
  if (plan === "promax") return env("PAYPAL_PLAN_PROMAX") || null;
  const promo = precioBasicaHoy(normalBasica, ahora) < normalBasica;
  return (promo ? env("PAYPAL_PLAN_BASICA_PROMO") : env("PAYPAL_PLAN_BASICA")) || null;
}
export const paypalDisponible = (plan: PlanId, normalBasica?: number): boolean => paypalConfigurado() && !!planPaypalDe(plan, normalBasica);

/** Estado de PayPal → estado normalizado de la suscripción (el mismo que usa Mercado Pago). */
export function estadoDePaypal(status: unknown): Estado | null {
  switch (status) {
    case "ACTIVE": return "authorized";
    case "APPROVAL_PENDING": case "APPROVED": return "pending";
    case "SUSPENDED": return "paused";
    case "CANCELLED": case "EXPIRED": return "cancelled";
    default: return null;
  }
}

async function token(): Promise<string> {
  const basic = Buffer.from(`${env("PAYPAL_CLIENT_ID")}:${env("PAYPAL_CLIENT_SECRET")}`).toString("base64");
  const res = await fetch(`${base()}/v1/oauth2/token`, { method: "POST", headers: { authorization: `Basic ${basic}`, "content-type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials" });
  if (!res.ok) throw new Error(`asistente_pp_token_${res.status}`);
  const d = (await res.json()) as { access_token?: string };
  if (!d.access_token) throw new Error("asistente_pp_token_vacio");
  return d.access_token;
}
const cab = (t: string, extra: Record<string, string> = {}) => ({ authorization: `Bearer ${t}`, "content-type": "application/json", ...extra });

/** Crea la suscripción y devuelve el enlace de aprobación de PayPal. El que la aprueba escribe sus datos allá. */
export async function crearSuscripcionPaypal(input: { ref: string; plan: PlanId; normalBasica?: number; volver?: string }): Promise<{ id: string; url: string }> {
  const planId = planPaypalDe(input.plan, input.normalBasica);
  if (!paypalConfigurado() || !planId) throw new Error("asistente_pp_sin_config");
  const t = await token();
  const res = await fetch(`${base()}/v1/billing/subscriptions`, {
    method: "POST",
    headers: cab(t, { "paypal-request-id": input.ref, prefer: "return=representation" }),
    body: JSON.stringify({
      plan_id: planId,
      custom_id: input.ref,
      application_context: { brand_name: "Nasus Assistant", locale: "es-MX", user_action: "SUBSCRIBE_NOW", shipping_preference: "NO_SHIPPING", return_url: input.volver ? `${input.volver}?pago=ok` : `${sitio()}/asistente?tarjeta=ok`, cancel_url: input.volver ?? `${sitio()}/asistente` },
    }),
  });
  if (!res.ok) throw new Error(`asistente_pp_crear_${res.status}`);
  const d = (await res.json()) as { id?: string; links?: Array<{ rel?: string; href?: string }> };
  const url = d.links?.find((l) => l.rel === "approve")?.href;
  if (!d.id || !url || !/^https:\/\/([a-z0-9-]+\.)*paypal\.com\//.test(url)) throw new Error("asistente_pp_sin_enlace");
  return { id: d.id, url };
}

export async function consultarSuscripcionPaypal(id: string): Promise<{ estado: Estado; ref: string | null; hasta: string | null } | null> {
  const t = await token();
  const res = await fetch(`${base()}/v1/billing/subscriptions/${encodeURIComponent(id)}`, { headers: cab(t) });
  if (!res.ok) throw new Error(`asistente_pp_consulta_${res.status}`);
  const d = (await res.json()) as { status?: string; custom_id?: string | null; billing_info?: { next_billing_time?: string } };
  const estado = estadoDePaypal(d.status);
  return estado ? { estado, ref: d.custom_id ?? null, hasta: estado === "authorized" ? fechaProveedor(d.billing_info?.next_billing_time) : null } : null;
}

export async function cancelarSuscripcionPaypal(id: string): Promise<boolean> {
  const t = await token();
  const res = await fetch(`${base()}/v1/billing/subscriptions/${encodeURIComponent(id)}/cancel`, { method: "POST", headers: cab(t), body: JSON.stringify({ reason: "Cancelada por el cliente" }) });
  return res.ok;
}

/** Firma del webhook comprobada con PayPal (`verify-webhook-signature`). Sin PAYPAL_WEBHOOK_ID falla cerrado. */
export async function verificarWebhookPaypal(headers: Headers, evento: unknown): Promise<boolean> {
  const webhookId = env("PAYPAL_WEBHOOK_ID");
  if (!webhookId || !paypalConfigurado()) return false;
  const h = (n: string) => headers.get(n) ?? "";
  const certUrl = h("paypal-cert-url");
  if (!/^https:\/\/([a-z0-9-]+\.)+paypal\.com\//.test(certUrl)) return false;
  if (!h("paypal-transmission-id") || !h("paypal-transmission-sig") || !h("paypal-transmission-time") || !h("paypal-auth-algo")) return false;
  const t = await token();
  const res = await fetch(`${base()}/v1/notifications/verify-webhook-signature`, {
    method: "POST", headers: cab(t),
    body: JSON.stringify({ auth_algo: h("paypal-auth-algo"), cert_url: certUrl, transmission_id: h("paypal-transmission-id"), transmission_sig: h("paypal-transmission-sig"), transmission_time: h("paypal-transmission-time"), webhook_id: webhookId, webhook_event: evento }),
  });
  if (!res.ok) return false;
  const d = (await res.json()) as { verification_status?: string };
  return d.verification_status === "SUCCESS";
}

/** Evento ya verificado → consulta el estado real de la suscripción y lo aplica a la alta o al espacio. */
export async function procesarEventoPaypal(evento: { event_type?: unknown; resource?: { id?: unknown } }): Promise<{ ok: boolean; ignorado?: boolean }> {
  const tipo = typeof evento.event_type === "string" ? evento.event_type : "";
  if (!tipo.startsWith("BILLING.SUBSCRIPTION.")) return { ok: true, ignorado: true };
  const id = evento.resource?.id;
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{5,64}$/.test(id)) return { ok: true, ignorado: true };
  const s = await consultarSuscripcionPaypal(id);
  if (!s?.ref || !s.ref.startsWith("asi_")) return { ok: true, ignorado: true };
  await store.aplicarEstadoSuscripcion(s.ref, s.estado, s.hasta, { id, proveedor: "paypal" });
  return { ok: true };
}
