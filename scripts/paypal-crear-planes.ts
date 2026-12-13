/**
 * Crea en PayPal el producto y los planes de suscripción de Nasus Assistant (5 días gratis y cobro mensual en MXN,
 * IVA incluido) y imprime las variables PAYPAL_PLAN_* para pegarlas en Vercel. Se corre una sola vez por entorno:
 *   npm run paypal:planes            (usa PAYPAL_ENV: live por defecto, sandbox para pruebas)
 * Necesita PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET en .env.local (nunca en el repo). No imprime secretos.
 */
import { PRECIO_BASICA_DEFAULT, PRECIO_PRO, PRECIO_PROMAX, PROMOCIONES } from "../lib/asistente/planes";

const base = process.env.PAYPAL_ENV === "sandbox" ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com";
const id = process.env.PAYPAL_CLIENT_ID?.trim(), secreto = process.env.PAYPAL_CLIENT_SECRET?.trim();
if (!id || !secreto) { console.error("Faltan PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET en el entorno."); process.exit(1); }

async function api<T>(ruta: string, cuerpo: unknown, rid: string, token?: string): Promise<T> {
  const res = await fetch(`${base}${ruta}`, {
    method: "POST",
    headers: { authorization: token ? `Bearer ${token}` : `Basic ${Buffer.from(`${id}:${secreto}`).toString("base64")}`, "content-type": token ? "application/json" : "application/x-www-form-urlencoded", "paypal-request-id": rid, prefer: "return=representation" },
    body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
  });
  if (!res.ok) throw new Error(`PayPal ${ruta} → ${res.status}`);
  return (await res.json()) as T;
}

// Mismo precio normal que Mercado Pago (ASISTENTE_PRECIO_MXN); el de promoción, el de la promoción más reciente
// (hoy las tres valen lo mismo; si una futura vale distinto, crear otro plan y actualizar PAYPAL_PLAN_BASICA_PROMO).
const normal = Number(process.env.ASISTENTE_PRECIO_MXN) >= 10 ? Number(process.env.ASISTENTE_PRECIO_MXN) : PRECIO_BASICA_DEFAULT;
const precioPromo = PROMOCIONES[PROMOCIONES.length - 1].basica;

(async () => {
  const { access_token } = await api<{ access_token: string }>("/v1/oauth2/token", "grant_type=client_credentials", "token");
  const producto = await api<{ id: string }>("/v1/catalogs/products", { name: "Nasus Assistant", description: "Asistente de negocio por WhatsApp: inventario, ventas, cobros y citas.", type: "SERVICE", category: "SOFTWARE" }, "nasus-assistant-producto-v1", access_token);
  const planes: Array<[string, string, number]> = [
    ["PAYPAL_PLAN_BASICA", "Nasus Assistant Básica", normal],
    ["PAYPAL_PLAN_BASICA_PROMO", "Nasus Assistant Básica (promoción)", precioPromo],
    ["PAYPAL_PLAN_PRO", "Nasus Assistant Pro", PRECIO_PRO],
    ["PAYPAL_PLAN_PROMAX", "Nasus Assistant Pro Max", PRECIO_PROMAX],
  ];
  for (const [variable, nombre, precio] of planes) {
    const plan = await api<{ id: string }>("/v1/billing/plans", {
      product_id: producto.id, name: nombre, description: `${nombre} · 5 días gratis y después ${precio} MXN al mes, IVA incluido`, status: "ACTIVE",
      billing_cycles: [
        { frequency: { interval_unit: "DAY", interval_count: 5 }, tenure_type: "TRIAL", sequence: 1, total_cycles: 1, pricing_scheme: { fixed_price: { value: "0", currency_code: "MXN" } } },
        { frequency: { interval_unit: "MONTH", interval_count: 1 }, tenure_type: "REGULAR", sequence: 2, total_cycles: 0, pricing_scheme: { fixed_price: { value: precio.toFixed(2), currency_code: "MXN" } } },
      ],
      payment_preferences: { auto_bill_outstanding: true, setup_fee: { value: "0", currency_code: "MXN" }, setup_fee_failure_action: "CANCEL", payment_failure_threshold: 3 },
      taxes: { percentage: "16", inclusive: true },
    }, `nasus-assistant-${variable.toLowerCase()}-${precio}`, access_token);
    console.log(`${variable}=${plan.id}`);
  }
  console.log("\nPega estas variables en Vercel y agrega PAYPAL_WEBHOOK_ID (webhook https://nasus.mx/api/payments/paypal/webhook con los eventos BILLING.SUBSCRIPTION.*).");
})().catch((e) => { console.error(e instanceof Error ? e.message : "error"); process.exit(1); });
