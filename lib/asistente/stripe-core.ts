import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Partes puras de Stripe (sin red ni base): firma del webhook, estado normalizado y cuerpo de la sesión de
 * Checkout. Así se prueban sin llaves. Ver `stripe.ts`.
 */
export type EstadoSuscripcion = "pending" | "authorized" | "paused" | "cancelled";

/** Estado de una suscripción de Stripe → el mismo estado normalizado que usan Mercado Pago y PayPal. */
export function estadoDeStripe(status: unknown): EstadoSuscripcion | null {
  switch (status) {
    case "trialing": case "active": return "authorized";
    case "incomplete": return "pending";
    case "past_due": case "unpaid": case "paused": return "paused";
    case "canceled": case "incomplete_expired": return "cancelled";
    default: return null;
  }
}

/** Fin del periodo (segundos UNIX) → ISO, solo con la suscripción al corriente: con un cobro fallido esa fecha no está pagada. */
export function periodoStripe(s: { status?: unknown; current_period_end?: unknown; items?: { data?: Array<{ current_period_end?: unknown }> } }): string | null {
  if (s.status !== "active" && s.status !== "trialing") return null;
  const n = Number(s.current_period_end ?? s.items?.data?.[0]?.current_period_end);
  return Number.isFinite(n) && n > 1_500_000_000 && n < 5_000_000_000 ? new Date(n * 1000).toISOString() : null;
}

/**
 * Encabezado `Stripe-Signature` (`t=…,v1=…[,v1=…]`): HMAC-SHA256 de `t.cuerpo` con el secreto del webhook,
 * comparación en tiempo constante y tolerancia de 5 min. Sin secreto, falla cerrado.
 */
export function firmaStripeValida(cuerpo: string, encabezado: string | null, secreto: string, ahoraSeg: number = Math.floor(Date.now() / 1000), toleranciaSeg = 300): boolean {
  if (!secreto || !encabezado || encabezado.length > 2000) return false;
  let t = "";
  const firmas: string[] = [];
  for (const parte of encabezado.split(",")) {
    const i = parte.indexOf("=");
    if (i < 0) continue;
    const k = parte.slice(0, i).trim(), v = parte.slice(i + 1).trim();
    if (k === "t") t = v;
    else if (k === "v1" && /^[a-f0-9]{64}$/.test(v)) firmas.push(v);
  }
  if (!/^\d{1,12}$/.test(t) || !firmas.length) return false;
  if (Math.abs(ahoraSeg - Number(t)) > toleranciaSeg) return false;
  const esperada = Buffer.from(createHmac("sha256", secreto).update(`${t}.${cuerpo}`, "utf8").digest("hex"), "hex");
  return firmas.some((f) => { const b = Buffer.from(f, "hex"); return b.length === esperada.length && timingSafeEqual(b, esperada); });
}

/**
 * Cuerpo (form-urlencoded) de la sesión de Checkout: suscripción mensual en MXN. `dias` = días antes del primer cobro
 * (5 al registrarse; 0 = se cobra hoy). `volver` = página a la que regresa (sin ella, la de registro).
 */
export function cuerpoCheckout(i: { ref: string; nombre: string; precioMxn: number; sitio: string; correo?: string | null; dias?: number; volver?: string }): URLSearchParams {
  const p = new URLSearchParams();
  p.set("mode", "subscription");
  p.set("client_reference_id", i.ref);
  p.set("metadata[ref]", i.ref);
  p.set("locale", "es-419");
  p.set("line_items[0][quantity]", "1");
  p.set("line_items[0][price_data][currency]", "mxn");
  p.set("line_items[0][price_data][unit_amount]", String(Math.round(i.precioMxn * 100)));
  p.set("line_items[0][price_data][recurring][interval]", "month");
  p.set("line_items[0][price_data][product_data][name]", i.nombre);
  const dias = i.dias ?? 5;
  if (dias > 0) {
    p.set("subscription_data[trial_period_days]", String(dias));
    p.set("subscription_data[trial_settings][end_behavior][missing_payment_method]", "cancel");
  }
  p.set("subscription_data[metadata][ref]", i.ref);
  p.set("payment_method_collection", "always");
  // Stripe cambia {CHECKOUT_SESSION_ID} por el id de la sesión: al volver se confirma con su API aunque el webhook no llegue.
  p.set("success_url", i.volver ? `${i.volver}?pago=ok` : `${i.sitio}/asistente?tarjeta=ok&s={CHECKOUT_SESSION_ID}`);
  p.set("cancel_url", i.volver ?? `${i.sitio}/asistente`);
  if (i.correo) p.set("customer_email", i.correo);
  return p;
}

export const esIdStripe = (v: unknown, prefijo: "cs" | "sub"): v is string => typeof v === "string" && new RegExp(`^${prefijo}_[A-Za-z0-9_]{6,250}$`).test(v);

export type ModoLlave = "real" | "prueba" | "no_valida" | "falta";

/** Qué clase de clave hay guardada, sin revelar nada de ella (`/admin/configuracion`). `pk_…` o `whsec_…` no sirven como secreta. */
export function modoLlaveStripe(llave: string | undefined): ModoLlave {
  const l = llave?.trim() ?? "";
  if (!l) return "falta";
  const m = /^(?:sk|rk)_(live|test)_/.exec(l);
  return m ? (m[1] === "live" ? "real" : "prueba") : "no_valida";
}

/** El secreto del webhook empieza con `whsec_`; Stripe no indica en él si es de prueba o real. */
export const secretoWebhookValido = (secreto: string | undefined): boolean => /^whsec_\S+$/.test(secreto?.trim() ?? "");
