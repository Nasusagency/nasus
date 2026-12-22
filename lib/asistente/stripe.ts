import "server-only";
import * as store from "./store";
import { PLANES, type PlanId } from "./planes";
import { cuerpoCheckout, esIdStripe, estadoDeStripe, firmaStripeValida, type EstadoSuscripcion } from "./stripe-core";

/**
 * Suscripción de Nasus Assistant en Stripe (Checkout en modo suscripción; acepta tarjeta y Link según lo que tenga
 * encendido la cuenta). Sin SDK: REST con STRIPE_SECRET_KEY. Mientras la persona no paga se guarda el id de la
 * sesión (`cs_…`); al completarla, el de la suscripción (`sub_…`). El estado real SIEMPRE se consulta a Stripe:
 * el cuerpo del webhook no decide nada. No se guarda el correo ni datos de pago. Errores: solo códigos.
 */
const API = "https://api.stripe.com/v1";
const sitio = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
const llave = () => process.env.STRIPE_SECRET_KEY?.trim() || "";

export const stripeConfigurado = (): boolean => /^(sk|rk)_(live|test)_/.test(llave());

/** ¿Se puede OFRECER? Sin el secreto del webhook un pago no activaría el plan, y en producción una llave de prueba no cobra. */
export const stripeDisponible = (): boolean =>
  stripeConfigurado() && !!process.env.STRIPE_WEBHOOK_SECRET?.trim() && (process.env.VERCEL_ENV !== "production" || /_live_/.test(llave()));

const cab = (extra: Record<string, string> = {}) => ({ authorization: `Bearer ${llave()}`, "content-type": "application/x-www-form-urlencoded", "stripe-version": "2024-06-20", ...extra });

/** Crea la sesión de Checkout y devuelve su enlace. Quien paga escribe sus datos en Stripe. */
export async function crearSuscripcionStripe(input: { ref: string; plan: PlanId; precioMxn: number; correo?: string | null }): Promise<{ id: string; url: string }> {
  if (!stripeConfigurado()) throw new Error("asistente_stripe_sin_config");
  const nombre = `Nasus Assistant ${PLANES.find((p) => p.id === input.plan)?.nombre ?? ""} · membresía mensual`.replace(/\s+/g, " ");
  const res = await fetch(`${API}/checkout/sessions`, {
    method: "POST",
    headers: cab({ "idempotency-key": input.ref }),
    body: cuerpoCheckout({ ref: input.ref, nombre, precioMxn: input.precioMxn, sitio: sitio(), correo: input.correo }).toString(),
  });
  if (!res.ok) {
    const e = (await res.json().catch(() => null)) as { error?: { code?: string; type?: string } } | null;
    const cod = [e?.error?.type, e?.error?.code].filter((c): c is string => !!c && /^[\w-]{1,40}$/.test(c)).join(":");
    throw new Error(`asistente_stripe_crear_${res.status}${cod ? `:${cod}` : ""}`);
  }
  const d = (await res.json()) as { id?: string; url?: string };
  if (!esIdStripe(d.id, "cs") || !d.url || !/^https:\/\/checkout\.stripe\.com\//.test(d.url)) throw new Error("asistente_stripe_sin_enlace");
  return { id: d.id, url: d.url };
}

async function leer<T>(ruta: string): Promise<T> {
  const res = await fetch(`${API}${ruta}`, { headers: cab() });
  if (!res.ok) throw new Error(`asistente_stripe_consulta_${res.status}`);
  return (await res.json()) as T;
}

type Sub = { id?: string; status?: string; metadata?: { ref?: string } };
export async function consultarSuscripcionStripe(subId: string): Promise<{ id: string; estado: EstadoSuscripcion; ref: string | null } | null> {
  if (!esIdStripe(subId, "sub")) return null;
  const s = await leer<Sub>(`/subscriptions/${encodeURIComponent(subId)}`);
  const estado = estadoDeStripe(s.status);
  return estado ? { id: subId, estado, ref: s.metadata?.ref ?? null } : null;
}

/** Cancela de inmediato. Con una sesión aún sin pagar (`cs_…`) la expira para que el enlace ya no sirva. */
export async function cancelarSuscripcionStripe(id: string): Promise<boolean> {
  if (!stripeConfigurado()) return false;
  if (esIdStripe(id, "cs")) {
    const res = await fetch(`${API}/checkout/sessions/${encodeURIComponent(id)}/expire`, { method: "POST", headers: cab() });
    if (res.ok) return true;
    if (res.status !== 400) return false;
    // No se pudo expirar: ya había expirado o ya la pagaron. Si la pagaron y el webhook no guardó el `sub_…`, se cancela aquí
    // la suscripción de verdad (si no, seguiría cobrando).
    const sesion = await leer<{ subscription?: string | null }>(`/checkout/sessions/${encodeURIComponent(id)}`);
    return esIdStripe(sesion.subscription, "sub") ? cancelarSuscripcionStripe(sesion.subscription) : true;
  }
  if (!esIdStripe(id, "sub")) return false;
  const res = await fetch(`${API}/subscriptions/${encodeURIComponent(id)}`, { method: "DELETE", headers: cab() });
  return res.ok || res.status === 404;
}

export const verificarFirmaStripe = (cuerpo: string, encabezado: string | null): boolean =>
  firmaStripeValida(cuerpo, encabezado, process.env.STRIPE_WEBHOOK_SECRET?.trim() || "");

/** Evento ya verificado → consulta a Stripe y aplica el estado a la alta o al espacio con esa referencia. */
export async function procesarEventoStripe(evento: { type?: unknown; data?: { object?: { id?: unknown } } }): Promise<{ ok: boolean; ignorado?: boolean }> {
  const tipo = typeof evento.type === "string" ? evento.type : "";
  const id = evento.data?.object?.id;
  let subId: string | null = null;
  if (tipo === "checkout.session.completed" || tipo === "checkout.session.async_payment_succeeded") {
    if (!esIdStripe(id, "cs")) return { ok: true, ignorado: true };
    const sesion = await leer<{ mode?: string; subscription?: string | null; client_reference_id?: string | null }>(`/checkout/sessions/${encodeURIComponent(id)}`);
    if (sesion.mode !== "subscription" || !esIdStripe(sesion.subscription, "sub")) return { ok: true, ignorado: true };
    subId = sesion.subscription;
  } else if (tipo.startsWith("customer.subscription.")) {
    if (!esIdStripe(id, "sub")) return { ok: true, ignorado: true };
    subId = id;
  } else return { ok: true, ignorado: true };
  const s = await consultarSuscripcionStripe(subId);
  if (!s?.ref || !s.ref.startsWith("asi_")) return { ok: true, ignorado: true };
  await store.cambiarIdSuscripcion(s.ref, s.id);
  await store.aplicarEstadoSuscripcion(s.ref, s.estado);
  return { ok: true };
}

/**
 * La persona volvió de Stripe con su sesión: se consulta a la API y se aplica igual que con el webhook (que puede tardar
 * o fallar). Repetirlo no cambia nada. Nunca lanza.
 */
export async function confirmarRegresoStripe(sesionId: string): Promise<void> {
  if (!stripeConfigurado() || !esIdStripe(sesionId, "cs")) return;
  await procesarEventoStripe({ type: "checkout.session.completed", data: { object: { id: sesionId } } })
    .catch((e) => console.error("[stripe/regreso]", e instanceof Error ? e.message : "error"));
}
