import test from "node:test";
import assert from "node:assert/strict";
import { textoGracias } from "../lib/asistente/gracias-texto";

const AHORA = Date.parse("2026-12-14T12:00:00-06:00");
test("gracias: en prueba dice cuándo es el primer cobro", () => {
  const t = textoGracias({ plan: "pro", proveedor: "paypal", precio: 1500, pruebaVenceAt: "2026-12-19T12:00:00-06:00", ahora: AHORA });
  assert.match(t, /Muchas gracias por suscribirte a Nasus Assistant Pro/);
  assert.match(t, /PayPal/); assert.match(t, /19 de diciembre/); assert.match(t, /\$1,500/);
  assert.match(t, /CANCELAR MEMBRESÍA/);
});
test("gracias: sin prueba vigente, el plan ya está activo", () => {
  const t = textoGracias({ plan: "basica", proveedor: "mercadopago", precio: 140, pruebaVenceAt: "2026-12-01T12:00:00-06:00", ahora: AHORA });
  assert.match(t, /Mercado Pago/); assert.match(t, /ya está activo/); assert.doesNotMatch(t, /5 días gratis/);
  assert.match(textoGracias({ plan: "promax", proveedor: null, precio: null, pruebaVenceAt: null, ahora: AHORA }), /tu método de pago/);
});
