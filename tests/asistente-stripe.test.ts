import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { cancelarSuscripcionStripe } from "../lib/asistente/stripe";
import { cuerpoCheckout, esIdStripe, estadoDeStripe, firmaStripeValida } from "../lib/asistente/stripe-core";

const firmar = (cuerpo: string, secreto: string, t: number) => `t=${t},v1=${createHmac("sha256", secreto).update(`${t}.${cuerpo}`).digest("hex")}`;

test("firma de Stripe: válida, alterada, vieja y sin secreto", () => {
  const ahora = 1_800_000_000, cuerpo = '{"id":"evt_1"}', sec = "whsec_prueba";
  assert.equal(firmaStripeValida(cuerpo, firmar(cuerpo, sec, ahora), sec, ahora), true);
  assert.equal(firmaStripeValida(cuerpo, `v1=${"0".repeat(64)},${firmar(cuerpo, sec, ahora)}`, sec, ahora), true);
  assert.equal(firmaStripeValida(cuerpo + " ", firmar(cuerpo, sec, ahora), sec, ahora), false);
  assert.equal(firmaStripeValida(cuerpo, firmar(cuerpo, "otro", ahora), sec, ahora), false);
  assert.equal(firmaStripeValida(cuerpo, firmar(cuerpo, sec, ahora - 600), sec, ahora), false);
  assert.equal(firmaStripeValida(cuerpo, firmar(cuerpo, sec, ahora), "", ahora), false);
  assert.equal(firmaStripeValida(cuerpo, null, sec, ahora), false);
});

test("estado de Stripe normalizado", () => {
  assert.equal(estadoDeStripe("trialing"), "authorized");
  assert.equal(estadoDeStripe("active"), "authorized");
  assert.equal(estadoDeStripe("incomplete"), "pending");
  assert.equal(estadoDeStripe("past_due"), "paused");
  assert.equal(estadoDeStripe("canceled"), "cancelled");
  assert.equal(estadoDeStripe("otro"), null);
});

test("sesión de Checkout: MXN en centavos, 5 días y referencia", () => {
  const p = cuerpoCheckout({ ref: "asi_abc", nombre: "Nasus Assistant Pro", precioMxn: 1500, sitio: "https://nasus.mx" });
  assert.equal(p.get("mode"), "subscription");
  assert.equal(p.get("line_items[0][price_data][unit_amount]"), "150000");
  assert.equal(p.get("line_items[0][price_data][currency]"), "mxn");
  assert.equal(p.get("subscription_data[trial_period_days]"), "5");
  assert.equal(p.get("subscription_data[metadata][ref]"), "asi_abc");
  assert.equal(p.get("customer_email"), null);
  assert.equal(p.get("success_url"), "https://nasus.mx/asistente?tarjeta=ok&s={CHECKOUT_SESSION_ID}");
});

test("ids de Stripe", () => {
  assert.equal(esIdStripe("cs_test_a1B2c3D4", "cs"), true);
  assert.equal(esIdStripe("sub_1AbcDEF", "sub"), true);
  assert.equal(esIdStripe("sub_../x", "sub"), false);
  assert.equal(esIdStripe("cs_1abcdef", "sub"), false);
});

test("cancelar una sesión ya pagada cancela la suscripción aunque el webhook no haya guardado su id", async () => {
  const antes = { fetch: globalThis.fetch, llave: process.env.STRIPE_SECRET_KEY };
  process.env.STRIPE_SECRET_KEY = "sk_test_x";
  const correr = async (respuestas: Record<string, [number, unknown]>) => {
    const pedidos: string[] = [];
    globalThis.fetch = (async (url: unknown, init?: { method?: string }) => {
      const k = `${init?.method ?? "GET"} ${String(url).replace("https://api.stripe.com/v1", "")}`;
      pedidos.push(k);
      const [status, cuerpo] = respuestas[k] ?? [500, {}];
      return new Response(JSON.stringify(cuerpo), { status });
    }) as typeof fetch;
    return { ok: await cancelarSuscripcionStripe("cs_live_abc123").catch(() => false), pedidos };
  };
  const EXP = "POST /checkout/sessions/cs_live_abc123/expire", VER = "GET /checkout/sessions/cs_live_abc123";
  try {
    assert.deepEqual(await correr({ [EXP]: [200, {}] }), { ok: true, pedidos: [EXP] });
    assert.deepEqual(await correr({ [EXP]: [400, {}], [VER]: [200, { subscription: null }] }), { ok: true, pedidos: [EXP, VER] });
    assert.deepEqual(await correr({ [EXP]: [400, {}], [VER]: [200, { subscription: "sub_1AbcDEF" }], "DELETE /subscriptions/sub_1AbcDEF": [200, {}] }), { ok: true, pedidos: [EXP, VER, "DELETE /subscriptions/sub_1AbcDEF"] });
    assert.equal((await correr({ [EXP]: [400, {}] })).ok, false, "si no se pudo revisar, no se da por cancelada");
  } finally {
    globalThis.fetch = antes.fetch;
    if (antes.llave === undefined) delete process.env.STRIPE_SECRET_KEY; else process.env.STRIPE_SECRET_KEY = antes.llave;
  }
});
