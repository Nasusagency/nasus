import "server-only";
import { randomBytes } from "node:crypto";
import * as store from "./store";
import type { EspacioPrueba } from "./core";
import { PRECIO_BASICA_DEFAULT, PRECIO_PRO, PRECIO_PROMAX, precioBasicaHoy, type PlanId } from "./planes";
import { cancelarSuscripcionPaypal, crearSuscripcionPaypal, paypalDisponible } from "./paypal";
import { cancelarSuscripcionStripe, crearSuscripcionStripe, stripeDisponible } from "./stripe";

/**
 * Suscripción de Nasus Assistant en Mercado Pago (preapproval): 5 días de prueba con tarjeta y cobro
 * mensual automático después; se cancela cuando la persona quiera. Sin ASISTENTE_PRECIO_MXN no hay tarjeta.
 * El correo del pagador viaja solo a Mercado Pago: aquí no se guarda. Errores: solo códigos.
 */
type Estado = NonNullable<EspacioPrueba["mp_estado"]>;
const INTEGRATOR = process.env.MERCADOPAGO_INTEGRATOR_ID?.trim() || "dev_3f9afaf7e9d011f1b80f56d281701d23";
const sitio = () => process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx";

export const precioMensual = (): number | null => {
  const n = Number(process.env.ASISTENTE_PRECIO_MXN);
  return Number.isFinite(n) && n >= 10 && n <= 100000 ? n : null;
};
/** Lo que se cobra hoy (precio de lanzamiento mientras dure). Mercado Pago lo congela en la suscripción. */
export const precioCobro = (): number | null => { const n = precioMensual(); return n === null ? null : precioBasicaHoy(n); };
export const tarjetaDisponible = (): boolean => precioMensual() !== null && !!process.env.MERCADOPAGO_ACCESS_TOKEN;

export type Proveedor = store.ProveedorPago;
export const esProveedor = (v: unknown): v is Proveedor => v === "mercadopago" || v === "paypal" || v === "stripe";

/** Lo que se cobra al mes (MXN, IVA incluido) en Mercado Pago por plan; null si ese plan no se puede cobrar ahí. */
export function precioCobroPlan(plan: PlanId): number | null {
  if (plan === "pro") return PRECIO_PRO;
  if (plan === "promax") return PRECIO_PROMAX;
  return precioCobro();
}
/** Con qué se puede pagar cada plan hoy (según las llaves configuradas). El primero es el predeterminado: Stripe (tarjeta o Link). */
export function metodosPago(plan: PlanId): Proveedor[] {
  const out: Proveedor[] = [];
  if (stripeDisponible() && precioCobroPlan(plan) !== null) out.push("stripe");
  if (process.env.MERCADOPAGO_ACCESS_TOKEN && precioCobroPlan(plan) !== null) out.push("mercadopago");
  if (paypalDisponible(plan, precioMensual() ?? PRECIO_BASICA_DEFAULT)) out.push("paypal");
  return out;
}

const cab = () => ({ authorization: `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN ?? ""}`, "content-type": "application/json", "x-integrator-id": INTEGRATOR });

/** Mensaje de error de Mercado Pago sin datos personales (correos y números largos fuera), para diagnosticar. */
export const limpiarMensajeMp = (m: string) => m.replace(/\S+@\S+/g, "<correo>").replace(/\d{6,}/g, "<n>").replace(/\s+/g, " ").trim().slice(0, 140);

/** `espacioId`: el número ya tiene espacio (prueba sin tarjeta); si no, la referencia se guarda en la alta. */
export async function crearSuscripcion(numero: string, correo: string, espacioId?: string, opts: { plan?: PlanId; proveedor?: Proveedor } = {}): Promise<string> {
  const plan = opts.plan ?? "basica";
  const proveedor = opts.proveedor ?? "mercadopago";
  const ref = `asi_${randomBytes(12).toString("hex")}`;
  if (proveedor === "paypal") {
    const r = await crearSuscripcionPaypal({ ref, plan, normalBasica: precioMensual() ?? PRECIO_BASICA_DEFAULT });
    if (espacioId) await store.guardarPagoEspacio(espacioId, ref, r.id, "paypal");
    else await store.guardarPagoAlta(numero, ref, r.id, "paypal");
    return r.url;
  }
  if (proveedor === "stripe") {
    const precioStripe = precioCobroPlan(plan);
    if (!precioStripe) throw new Error("asistente_pago_sin_config");
    const r = await crearSuscripcionStripe({ ref, plan, precioMxn: precioStripe, correo: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo) ? correo : null });
    if (espacioId) await store.guardarPagoEspacio(espacioId, ref, r.id, "stripe");
    else await store.guardarPagoAlta(numero, ref, r.id, "stripe");
    return r.url;
  }
  const precio = precioCobroPlan(plan);
  if (!precio || !process.env.MERCADOPAGO_ACCESS_TOKEN) throw new Error("asistente_pago_sin_config");
  const res = await fetch("https://api.mercadopago.com/preapproval", {
    method: "POST",
    headers: cab(),
    body: JSON.stringify({
      reason: `Nasus Assistant ${plan === "pro" ? "Pro" : plan === "promax" ? "Pro Max" : "Básica"} · membresía mensual`,
      external_reference: ref,
      payer_email: correo,
      back_url: `${sitio()}/asistente?tarjeta=ok`,
      status: "pending",
      auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: precio, currency_id: "MXN", free_trial: { frequency: 5, frequency_type: "days" } },
    }),
  });
  if (!res.ok) {
    // Solo códigos de causa de Mercado Pago (sin mensaje ni correo) para poder diagnosticar el rechazo.
    const err = (await res.json().catch(() => null)) as { cause?: Array<{ code?: string | number }>; error?: string; message?: string } | null;
    const codigos = (err?.cause ?? []).map((c) => String(c.code ?? "")).filter((c) => /^[\w-]{1,20}$/.test(c)).slice(0, 3).join(",");
    throw new Error(`asistente_mp_crear_${res.status}${codigos ? `:${codigos}` : ""}${err?.message ? ` ${limpiarMensajeMp(err.message)}` : ""}`);
  }
  const data = (await res.json()) as { id?: string; init_point?: string };
  if (!data.id || !data.init_point) throw new Error("asistente_mp_sin_enlace");
  if (espacioId) await store.guardarPagoEspacio(espacioId, ref, data.id);
  else await store.guardarPagoAlta(numero, ref, data.id);
  return data.init_point;
}

export async function consultarSuscripcion(id: string): Promise<{ estado: Estado; ref: string | null } | null> {
  const res = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(id)}`, { headers: cab() });
  if (!res.ok) throw new Error(`asistente_mp_consulta_${res.status}`);
  const d = (await res.json()) as { status?: string; external_reference?: string | null };
  const estado: Estado | null = d.status === "authorized" ? "authorized" : d.status === "pending" ? "pending" : d.status === "paused" ? "paused" : d.status === "cancelled" ? "cancelled" : null;
  return estado ? { estado, ref: d.external_reference ?? null } : null;
}

export async function cancelarSuscripcion(id: string, proveedor: Proveedor | null | undefined = "mercadopago"): Promise<boolean> {
  if (proveedor === "paypal") return cancelarSuscripcionPaypal(id).catch(() => false);
  if (proveedor === "stripe") return cancelarSuscripcionStripe(id).catch(() => false);
  const res = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(id)}`, { method: "PUT", headers: cab(), body: JSON.stringify({ status: "cancelled" }) });
  return res.ok;
}

/** Webhook `subscription_preapproval`: consulta el estado real a Mercado Pago (no confía en el cuerpo). */
export async function procesarWebhookSuscripcion(preapprovalId: string): Promise<{ ok: boolean }> {
  const s = await consultarSuscripcion(preapprovalId);
  if (!s?.ref || !s.ref.startsWith("asi_")) return { ok: true };
  await store.aplicarEstadoSuscripcion(s.ref, s.estado);
  return { ok: true };
}
