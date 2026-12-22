import test from "node:test";
import assert from "node:assert/strict";
import { estadoDePaypal, paypalConfigurado, planPaypalDe, paypalDisponible, procesarEventoPaypal, verificarWebhookPaypal } from "../lib/asistente/paypal";
import { metodosPago, precioCobroPlan, esProveedor } from "../lib/asistente/suscripcion";

const ENV = ["PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET", "PAYPAL_WEBHOOK_ID", "PAYPAL_PLAN_BASICA", "PAYPAL_PLAN_BASICA_PROMO", "PAYPAL_PLAN_PRO", "PAYPAL_PLAN_PROMAX", "MERCADOPAGO_ACCESS_TOKEN", "ASISTENTE_PRECIO_MXN", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"] as const;
function conEnv(valores: Partial<Record<(typeof ENV)[number], string>>, fn: () => void) {
  const antes = Object.fromEntries(ENV.map((k) => [k, process.env[k]]));
  for (const k of ENV) delete process.env[k];
  Object.assign(process.env, valores);
  try { fn(); } finally { for (const k of ENV) { if (antes[k] === undefined) delete process.env[k]; else process.env[k] = antes[k]; } }
}
const FUERA_DE_PROMO = Date.parse("2027-03-01T12:00:00-06:00");
const EN_PROMO = Date.parse("2026-12-20T12:00:00-06:00");

test("estadoDePaypal normaliza los estados", () => {
  assert.equal(estadoDePaypal("ACTIVE"), "authorized");
  assert.equal(estadoDePaypal("APPROVAL_PENDING"), "pending");
  assert.equal(estadoDePaypal("APPROVED"), "pending");
  assert.equal(estadoDePaypal("SUSPENDED"), "paused");
  assert.equal(estadoDePaypal("CANCELLED"), "cancelled");
  assert.equal(estadoDePaypal("EXPIRED"), "cancelled");
  assert.equal(estadoDePaypal("OTRO"), null);
  assert.equal(estadoDePaypal(undefined), null);
});

test("planPaypalDe: Pro y Pro Max usan su plan; Básica cambia con la promoción y nunca cobra un precio equivocado", () => {
  conEnv({ PAYPAL_PLAN_BASICA: "P-NORMAL", PAYPAL_PLAN_BASICA_PROMO: "P-PROMO", PAYPAL_PLAN_PRO: "P-PRO", PAYPAL_PLAN_PROMAX: "P-MAX" }, () => {
    assert.equal(planPaypalDe("pro"), "P-PRO");
    assert.equal(planPaypalDe("promax"), "P-MAX");
    assert.equal(planPaypalDe("basica", 235, EN_PROMO), "P-PROMO");
    assert.equal(planPaypalDe("basica", 235, FUERA_DE_PROMO), "P-NORMAL");
  });
  conEnv({ PAYPAL_PLAN_BASICA: "P-NORMAL" }, () => {
    assert.equal(planPaypalDe("basica", 235, EN_PROMO), null, "con promoción y sin plan promo, la Básica no se ofrece por PayPal");
    assert.equal(planPaypalDe("pro"), null);
  });
});

test("paypalDisponible exige llaves y plan; metodosPago combina proveedores", () => {
  conEnv({ PAYPAL_PLAN_PRO: "P-PRO" }, () => { assert.equal(paypalConfigurado(), false); assert.equal(paypalDisponible("pro"), false); });
  conEnv({ PAYPAL_CLIENT_ID: "a", PAYPAL_CLIENT_SECRET: "b", PAYPAL_PLAN_PRO: "P-PRO", MERCADOPAGO_ACCESS_TOKEN: "t" }, () => {
    assert.deepEqual(metodosPago("pro"), ["mercadopago", "paypal"]);
    assert.deepEqual(metodosPago("promax"), ["mercadopago"]);
    assert.deepEqual(metodosPago("basica"), [], "Básica en Mercado Pago necesita ASISTENTE_PRECIO_MXN");
  });
  conEnv({ PAYPAL_CLIENT_ID: "a", PAYPAL_CLIENT_SECRET: "b", PAYPAL_PLAN_PRO: "P-PRO" }, () => assert.deepEqual(metodosPago("pro"), ["paypal"]));
  conEnv({}, () => assert.deepEqual(metodosPago("pro"), []));
  // Con Stripe, tarjeta o Link es el predeterminado; los demás quedan después.
  conEnv({ STRIPE_SECRET_KEY: "sk_test_x", STRIPE_WEBHOOK_SECRET: "whsec_x", PAYPAL_CLIENT_ID: "a", PAYPAL_CLIENT_SECRET: "b", PAYPAL_PLAN_PRO: "P-PRO", MERCADOPAGO_ACCESS_TOKEN: "t" }, () =>
    assert.deepEqual(metodosPago("pro"), ["stripe", "mercadopago", "paypal"]));
});

test("precios por plan y validación de proveedor", () => {
  conEnv({ ASISTENTE_PRECIO_MXN: "235" }, () => {
    assert.equal(precioCobroPlan("pro"), 1500);
    assert.equal(precioCobroPlan("promax"), 2500);
    assert.ok((precioCobroPlan("basica") ?? 0) > 0);
  });
  assert.equal(esProveedor("paypal"), true);
  assert.equal(esProveedor("mercadopago"), true);
  assert.equal(esProveedor("stripe"), true);
  assert.equal(esProveedor("otro"), false);
});

test("el webhook de PayPal falla cerrado sin webhook id, sin cabeceras o con cert_url ajeno", async () => {
  const h = (extra: Record<string, string> = {}) => new Headers({ "paypal-auth-algo": "SHA256withRSA", "paypal-cert-url": "https://api.paypal.com/v1/notifications/certs/CERT-1", "paypal-transmission-id": "t", "paypal-transmission-sig": "s", "paypal-transmission-time": "2026-12-13T00:00:00Z", ...extra });
  const antes = { ...process.env };
  delete process.env.PAYPAL_WEBHOOK_ID;
  process.env.PAYPAL_CLIENT_ID = "a"; process.env.PAYPAL_CLIENT_SECRET = "b";
  assert.equal(await verificarWebhookPaypal(h(), {}), false, "sin PAYPAL_WEBHOOK_ID");
  process.env.PAYPAL_WEBHOOK_ID = "W";
  assert.equal(await verificarWebhookPaypal(h({ "paypal-cert-url": "https://evil.example/cert" }), {}), false, "cert_url ajeno");
  assert.equal(await verificarWebhookPaypal(h({ "paypal-transmission-sig": "" }), {}), false, "falta la firma");
  for (const k of ["PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET", "PAYPAL_WEBHOOK_ID"]) { if (antes[k] === undefined) delete process.env[k]; else process.env[k] = antes[k]; }
});

test("procesarEventoPaypal ignora eventos ajenos o con id raro sin llamar a PayPal", async () => {
  assert.deepEqual(await procesarEventoPaypal({ event_type: "PAYMENT.SALE.COMPLETED", resource: { id: "ABCDE12345" } }), { ok: true, ignorado: true });
  assert.deepEqual(await procesarEventoPaypal({ event_type: "BILLING.SUBSCRIPTION.ACTIVATED", resource: { id: "../../x" } }), { ok: true, ignorado: true });
  assert.deepEqual(await procesarEventoPaypal({ event_type: "BILLING.SUBSCRIPTION.ACTIVATED" }), { ok: true, ignorado: true });
});
