import "server-only";
import { randomBytes } from "node:crypto";
import { fechaProveedor } from "./membresia";
import * as store from "./store";
import type { EspacioPrueba } from "./core";
import { PRECIO_BASICA_DEFAULT, PRECIO_PRO, PRECIO_PROMAX, precioBasicaHoy, type PlanId } from "./planes";
import { cancelarSuscripcionPaypal, consultarSuscripcionPaypal, crearSuscripcionPaypal, paypalDisponible } from "./paypal";
import { cancelarSuscripcionStripe, consultarSuscripcionStripe, crearSuscripcionStripe, stripeDisponible } from "./stripe";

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

/**
 * `espacioId`: paga o cambia de plan alguien que ya tiene espacio: queda como cambio abierto y su suscripción de hoy sigue
 * igual hasta que esta se confirme. Sin él, la referencia se guarda en la alta. `dias` = días antes del primer cobro
 * (en PayPal son siempre los 5 de su plan). `volver` = página a la que regresa después de pagar.
 */
export async function crearSuscripcion(numero: string, correo: string, espacioId?: string, opts: { plan?: PlanId; proveedor?: Proveedor; dias?: number; volver?: string } = {}): Promise<string> {
  const plan = opts.plan ?? "basica";
  const proveedor = opts.proveedor ?? "mercadopago";
  const dias = opts.dias ?? 5, volver = opts.volver;
  const guardar = (id: string) => espacioId ? store.guardarCambioEspacio(espacioId, ref, id, proveedor, plan) : store.guardarPagoAlta(numero, ref, id, proveedor);
  const ref = `asi_${randomBytes(12).toString("hex")}`;
  if (proveedor === "paypal") {
    const r = await crearSuscripcionPaypal({ ref, plan, normalBasica: precioMensual() ?? PRECIO_BASICA_DEFAULT, volver });
    await guardar(r.id);
    return r.url;
  }
  if (proveedor === "stripe") {
    const precioStripe = precioCobroPlan(plan);
    if (!precioStripe) throw new Error("asistente_pago_sin_config");
    const r = await crearSuscripcionStripe({ ref, plan, precioMxn: precioStripe, correo: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo) ? correo : null, dias, volver });
    await guardar(r.id);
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
      back_url: volver ? `${volver}?pago=ok` : `${sitio()}/asistente?tarjeta=ok`,
      status: "pending",
      auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: precio, currency_id: "MXN", ...(dias > 0 ? { free_trial: { frequency: dias, frequency_type: "days" } } : {}) },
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
  await guardar(data.id);
  return data.init_point;
}

export async function consultarSuscripcion(id: string): Promise<{ estado: Estado; ref: string | null; hasta: string | null } | null> {
  const res = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(id)}`, { headers: cab() });
  if (!res.ok) throw new Error(`asistente_mp_consulta_${res.status}`);
  const d = (await res.json()) as { status?: string; external_reference?: string | null; next_payment_date?: string | null };
  const estado: Estado | null = d.status === "authorized" ? "authorized" : d.status === "pending" ? "pending" : d.status === "paused" ? "paused" : d.status === "cancelled" ? "cancelled" : null;
  return estado ? { estado, ref: d.external_reference ?? null, hasta: estado === "authorized" ? fechaProveedor(d.next_payment_date) : null } : null;
}

/** Estado real en el proveedor que sea. En Stripe el id puede cambiar (sesión pagada → suscripción). */
export async function consultarDe(id: string, proveedor: Proveedor | null | undefined): Promise<{ id: string; estado: Estado; ref: string | null; hasta: string | null } | null> {
  if (proveedor === "stripe") return consultarSuscripcionStripe(id);
  const s = await (proveedor === "paypal" ? consultarSuscripcionPaypal(id) : consultarSuscripcion(id));
  return s ? { id, ...s } : null;
}

/** true = ya no va a cobrar (se canceló ahora, ya lo estaba, o nunca se aprobó y no se puede cancelar). */
export async function cancelarSuscripcion(id: string, proveedor: Proveedor | null | undefined = "mercadopago"): Promise<boolean> {
  const directa = proveedor === "paypal" ? cancelarSuscripcionPaypal(id) : proveedor === "stripe" ? cancelarSuscripcionStripe(id)
    : fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(id)}`, { method: "PUT", headers: cab(), body: JSON.stringify({ status: "cancelled" }) }).then((r) => r.ok);
  if (await directa.catch(() => false)) return true;
  // Rechazó cancelar: puede que ya esté cancelada (o que PayPal aún no la apruebe). Se pregunta antes de darlo por fallido.
  try {
    const s = await consultarDe(id, proveedor);
    return s?.estado === "cancelled" || (proveedor === "paypal" && s?.estado === "pending");
  } catch (e) { return e instanceof Error && e.message.endsWith("_consulta_404"); }
}

/** Alguien pagó una suscripción que ya no es de ningún negocio (abrió un enlace viejo, borró su espacio): se cancela y se avisa. */
export async function retirarHuerfana(id: string, proveedor: Proveedor): Promise<void> {
  if (process.env.VERCEL_ENV !== "production" || await store.esAnterior(id)) return;
  const hecho = await cancelarSuscripcion(id, proveedor);
  console.error(`[asistente/pago] huerfana_${hecho ? "cancelada" : "sin_cancelar"}`);
  await (await import("@/lib/whatsapp/avisos-admin")).avisarAdmin(`Llegó un pago de Nasus Assistant (${proveedor}) que no es de ningún negocio. ${hecho ? "Ya cancelé esa suscripción; revisa si hay que devolver un cobro." : "No pude cancelarla: cancélala en el panel del proveedor y revisa si hay que devolver un cobro."}`,
    { motivo: "Pago sin negocio", contacto: proveedor, enlace: `${sitio()}/admin/asistente` }).catch(() => {});
}

/** Al volver de pagar: se pregunta al proveedor por el cambio abierto y se aplica sin esperar su aviso. true = quedó. Nunca lanza. */
export async function confirmarCambio(e: Pick<store.Espacio, "cambio_id" | "cambio_ref" | "cambio_proveedor">): Promise<boolean> {
  if (!e.cambio_id || !e.cambio_ref || !e.cambio_proveedor) return false;
  try {
    const s = await consultarDe(e.cambio_id, e.cambio_proveedor);
    if (!s || s.ref !== e.cambio_ref || s.estado !== "authorized") return false;
    if (e.cambio_proveedor === "stripe") await store.cambiarIdSuscripcion(s.ref, s.id);
    await store.aplicarEstadoSuscripcion(s.ref, s.estado, s.hasta, { id: s.id, proveedor: e.cambio_proveedor });
    return true;
  } catch (err) { console.error("[asistente/pago:regreso]", err instanceof Error ? err.message.split(" ")[0] : "error"); return false; }
}

/** Webhook `subscription_preapproval`: consulta el estado real a Mercado Pago (no confía en el cuerpo). */
export async function procesarWebhookSuscripcion(preapprovalId: string): Promise<{ ok: boolean }> {
  const s = await consultarSuscripcion(preapprovalId);
  if (!s?.ref || !s.ref.startsWith("asi_")) return { ok: true };
  await store.aplicarEstadoSuscripcion(s.ref, s.estado, s.hasta, { id: preapprovalId, proveedor: "mercadopago" });
  return { ok: true };
}
