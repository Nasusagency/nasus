import "server-only";
import { createHash } from "node:crypto";
import { formaPagoSat } from "./reglas";

/**
 * Cobros reales de cada proveedor, consultados a su API (el cuerpo de un webhook nunca decide un monto).
 * - Mercado Pago: /authorized_payments/search (cobros de la suscripción) + /v1/payments/{id}.
 * - PayPal: /v1/billing/subscriptions/{id}/transactions.
 * - Stripe: /v1/subscriptions/{id} → cliente → /v1/charges.
 * No se lee ni se guarda nada del pagador. Errores: solo códigos.
 */
export type Proveedor = "mercadopago" | "paypal" | "stripe";
export type CobroProveedor = { id: string; monto: number; moneda: string; formaPago: string; pagadoAt: string; devuelto: number; /** Hubo devolución parcial y el proveedor no dice cuánto. */ devueltoIncierto?: boolean; /** Lo que se quedó el proveedor (con su IVA), si lo dice. */ comision?: number };

const env = (k: string) => process.env[k]?.trim() || "";
const limpio = (id: string) => /^[A-Za-z0-9_-]{4,120}$/.test(id);
async function leer<T>(url: string, headers: Record<string, string>, codigo: string): Promise<T> {
  const r = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`${codigo}_${r.status}`);
  return (await r.json()) as T;
}
const n = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? Math.round(x * 100) / 100 : 0; };
const iso = (v: unknown) => { const t = typeof v === "number" ? v * 1000 : Date.parse(String(v ?? "")); if (!Number.isFinite(t)) throw new Error("cobro_sin_fecha"); return new Date(t).toISOString(); };

// --- Mercado Pago ---
type PagoMp = { id?: number | string; status?: string; transaction_amount?: number; transaction_amount_refunded?: number; currency_id?: string; date_approved?: string | null; payment_type_id?: string; fee_details?: Array<{ amount?: number; fee_payer?: string }> };
/** Interpreta un pago de Mercado Pago. null = no es dinero recibido (pendiente, rechazado…). */
export function leerPagoMp(p: PagoMp): CobroProveedor | null {
  if (!["approved", "refunded", "charged_back"].includes(p.status ?? "") || !p.date_approved || !p.id) return null;
  const monto = n(p.transaction_amount);
  if (!(monto > 0)) return null;
  const comision = n((p.fee_details ?? []).filter((f) => f.fee_payer !== "payer").reduce((t, f) => t + n(f.amount), 0));
  return { id: String(p.id), monto, ...(comision > 0 ? { comision } : {}), moneda: (p.currency_id ?? "MXN").toUpperCase(), formaPago: formaPagoSat("mercadopago", p.payment_type_id), pagadoAt: iso(p.date_approved), devuelto: p.status === "approved" ? Math.min(monto, n(p.transaction_amount_refunded)) : monto };
}
const cabMp = () => ({ authorization: `Bearer ${env("MERCADOPAGO_ACCESS_TOKEN")}` });
export async function pagoMercadoPago(id: string): Promise<CobroProveedor | null> {
  if (!limpio(id)) return null;
  return leerPagoMp(await leer<PagoMp>(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(id)}`, cabMp(), "cobros_mp_pago"));
}
/** Suscripción a la que pertenece un cobro (`subscription_authorized_payment`). */
export async function suscripcionDeCobroMp(id: string): Promise<string | null> {
  if (!limpio(id)) return null;
  const d = await leer<{ preapproval_id?: string }>(`https://api.mercadopago.com/authorized_payments/${encodeURIComponent(id)}`, cabMp(), "cobros_mp_autorizado");
  return d.preapproval_id && limpio(d.preapproval_id) ? d.preapproval_id : null;
}
async function deMercadoPago(sub: string, desde: Date): Promise<CobroProveedor[]> {
  type Lista = { results?: Array<{ date_created?: string; debit_date?: string; payment?: { id?: string | number; status?: string } }> };
  const out: CobroProveedor[] = [];
  for (let offset = 0; offset < 300; offset += 50) {
    const d = await leer<Lista>(`https://api.mercadopago.com/authorized_payments/search?preapproval_id=${encodeURIComponent(sub)}&limit=50&offset=${offset}`, cabMp(), "cobros_mp_lista");
    const filas = d.results ?? [];
    for (const f of filas) {
      const fecha = Date.parse(f.debit_date ?? f.date_created ?? "");
      if (!f.payment?.id || (Number.isFinite(fecha) && fecha < desde.getTime())) continue;
      const p = await pagoMercadoPago(String(f.payment.id));
      if (p) out.push(p);
    }
    if (filas.length < 50) break;
  }
  return out;
}

// --- PayPal ---
type TxPp = { id?: string; status?: string; time?: string; amount_with_breakdown?: { gross_amount?: { currency_code?: string; value?: string }; fee_amount?: { value?: string } } };
export function leerTransaccionPaypal(t: TxPp): CobroProveedor | null {
  if (!t.id || !["COMPLETED", "REFUNDED", "PARTIALLY_REFUNDED"].includes(t.status ?? "")) return null;
  const monto = n(t.amount_with_breakdown?.gross_amount?.value);
  if (!(monto > 0)) return null; // las devoluciones salen como renglones negativos
  const comision = Math.abs(n(t.amount_with_breakdown?.fee_amount?.value));
  return { id: t.id, monto, ...(comision > 0 ? { comision } : {}), moneda: (t.amount_with_breakdown?.gross_amount?.currency_code ?? "MXN").toUpperCase(), formaPago: formaPagoSat("paypal", null), pagadoAt: iso(t.time), devuelto: t.status === "REFUNDED" ? monto : 0, ...(t.status === "PARTIALLY_REFUNDED" ? { devueltoIncierto: true } : {}) };
}
async function dePaypal(sub: string, desde: Date): Promise<CobroProveedor[]> {
  const base = env("PAYPAL_ENV") === "sandbox" ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com";
  const r = await fetch(`${base}/v1/oauth2/token`, { method: "POST", headers: { authorization: `Basic ${Buffer.from(`${env("PAYPAL_CLIENT_ID")}:${env("PAYPAL_CLIENT_SECRET")}`).toString("base64")}`, "content-type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials", signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`cobros_pp_token_${r.status}`);
  const t = ((await r.json()) as { access_token?: string }).access_token;
  const q = new URLSearchParams({ start_time: desde.toISOString(), end_time: new Date().toISOString() });
  const d = await leer<{ transactions?: TxPp[] }>(`${base}/v1/billing/subscriptions/${encodeURIComponent(sub)}/transactions?${q}`, { authorization: `Bearer ${t}` }, "cobros_pp_lista");
  return (d.transactions ?? []).map(leerTransaccionPaypal).filter((x): x is CobroProveedor => !!x);
}

// --- Stripe ---
type CargoSt = { id?: string; paid?: boolean; status?: string; amount?: number; amount_refunded?: number; currency?: string; created?: number; disputed?: boolean; livemode?: boolean; payment_method_details?: { card?: { funding?: string | null } | null } | null; balance_transaction?: string | { fee?: number; currency?: string } | null };
export function leerCargoStripe(c: CargoSt): CobroProveedor | null {
  if (!c.id || !c.paid || c.status !== "succeeded" || c.livemode === false) return null; // un cargo de prueba no es ingreso
  const monto = n((c.amount ?? 0) / 100);
  if (!(monto > 0)) return null;
  const b = c.balance_transaction, comision = b && typeof b === "object" && b.currency === c.currency ? n((b.fee ?? 0) / 100) : 0;
  return { id: c.id, monto, ...(comision > 0 ? { comision } : {}), moneda: (c.currency ?? "mxn").toUpperCase(), formaPago: formaPagoSat("stripe", c.payment_method_details?.card?.funding), pagadoAt: iso(c.created), devuelto: Math.min(monto, n((c.amount_refunded ?? 0) / 100)) };
}
async function deStripe(sub: string, desde: Date): Promise<CobroProveedor[]> {
  if (!sub.startsWith("sub_")) return []; // sesión sin pagar
  const cab = { authorization: `Bearer ${env("STRIPE_SECRET_KEY")}`, "stripe-version": "2024-06-20" };
  const s = await leer<{ customer?: string }>(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(sub)}`, cab, "cobros_st_suscripcion");
  if (!s.customer || !/^cus_[A-Za-z0-9]+$/.test(s.customer)) return [];
  const d = await leer<{ data?: CargoSt[] }>(`https://api.stripe.com/v1/charges?customer=${s.customer}&limit=100&expand[]=data.balance_transaction&created[gte]=${Math.floor(desde.getTime() / 1000)}`, cab, "cobros_st_cargos");
  return (d.data ?? []).map(leerCargoStripe).filter((x): x is CobroProveedor => !!x);
}

export function cobrosDeSuscripcion(proveedor: Proveedor, sub: string, desde: Date): Promise<CobroProveedor[]> {
  if (!limpio(sub)) return Promise.resolve([]);
  return proveedor === "mercadopago" ? deMercadoPago(sub, desde) : proveedor === "paypal" ? dePaypal(sub, desde) : deStripe(sub, desde);
}

/** Uuid estable a partir de un texto (para la clave de intento de lo que nace solo). */
export const uuidDe = (t: string): string => { const h = createHash("sha256").update(t).digest("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`; };
