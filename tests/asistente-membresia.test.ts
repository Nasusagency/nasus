import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { administrado, cambiosPorEstado, diasPrimerCobro, esCancelarMembresia, esPagar, fechaProveedor, notaPrimerCobro, planTrasPago, siguienteCorte, textoCancelada, textoPagar, vigenteHasta, type EspacioPago } from "@/lib/asistente/membresia";
import { cuerpoCheckout, periodoStripe } from "@/lib/asistente/stripe-core";
import { textoGracias } from "@/lib/asistente/gracias-texto";
import { textoAvisoPrueba, textoBloqueo } from "@/lib/asistente/core";
import { esTextoPrueba, PALABRA_GIRO, TEXTO_PRUEBA } from "@/lib/asistente/giro";
import { herramientasPara } from "@/lib/asistente/administrador";

const AHORA = Date.parse("2026-12-28T18:00:00Z"), DIA = 86_400_000;
const en = (d: number) => new Date(AHORA + d * DIA).toISOString();
const precio = { basica: 140, pro: 1500, promax: 2500 };
const e = (x: Partial<EspacioPago>): EspacioPago => ({ estado: "activo", plan: "basica", prueba_vence_at: en(-30), mp_estado: "authorized", mp_preapproval_id: "sub_1", pagado_hasta: en(20), activado_at: en(-10), ...x });

test("primer cobro: en prueba al terminarla; vencido hoy; mismo plan cuando acaba lo pagado", () => {
  assert.equal(diasPrimerCobro(e({ estado: "prueba", prueba_vence_at: en(2.3) }), "pro", precio, AHORA), 3);
  assert.equal(diasPrimerCobro(e({ estado: "prueba", prueba_vence_at: en(-1) }), "pro", precio, AHORA), 0);
  assert.equal(diasPrimerCobro(e({ estado: "vencido" }), "basica", precio, AHORA), 0);
  assert.equal(diasPrimerCobro(e({ mp_estado: "cancelled", acceso_hasta: en(12) }), "basica", precio, AHORA), 12);
  assert.equal(diasPrimerCobro(e({ mp_estado: "paused", acceso_hasta: en(4) }), "basica", precio, AHORA), 0);
});

test("subir de plan: lo pagado se convierte en días, nunca un mes de Pro Max por el precio de Básica", () => {
  assert.equal(diasPrimerCobro(e({ pagado_hasta: en(29) }), "promax", precio, AHORA), 2);
  assert.equal(diasPrimerCobro(e({ plan: "pro", pagado_hasta: en(30) }), "promax", precio, AHORA), 18);
  assert.equal(diasPrimerCobro(e({ plan: "promax", pagado_hasta: en(20) }), "basica", precio, AHORA), 20);
});

test("bajar de plan respeta lo pagado; subir entra ya", () => {
  assert.deepEqual(planTrasPago(e({ plan: "promax" }), "basica", AHORA), { plan_siguiente: "basica", plan_siguiente_at: en(20) });
  assert.equal(planTrasPago(e({}), "pro", AHORA).plan, "pro");
  assert.equal(planTrasPago(e({ estado: "prueba", plan: "promax", prueba_vence_at: en(3) }), "basica", AHORA).plan, "basica");
});

test("cancelar conserva lo pagado; un cobro fallido da 5 días y no más", () => {
  assert.equal(cambiosPorEstado(e({}), "cancelled", null, AHORA).acceso_hasta, en(20));
  const falla = cambiosPorEstado(e({}), "paused", null, AHORA);
  assert.equal(falla.acceso_hasta, en(5)); assert.equal(falla.pagado_hasta, null);
  assert.equal(cambiosPorEstado(e({ mp_estado: "paused", acceso_hasta: en(3) }), "cancelled", null, AHORA).acceso_hasta, en(3));
  assert.deepEqual(cambiosPorEstado(e({ estado: "prueba" }), "cancelled", null, AHORA), { mp_estado: "cancelled" });
  assert.equal(cambiosPorEstado(e({ mp_estado: "paused" }), "authorized", en(30), AHORA).acceso_hasta, null);
});

test("sin fecha del proveedor se usa el corte mensual; meses cortos no se saltan", () => {
  assert.equal(new Date(siguienteCorte("2026-12-10T12:00:00Z", AHORA)).toISOString(), "2027-01-10T12:00:00.000Z");
  assert.equal(new Date(siguienteCorte("2026-10-31T12:00:00Z", Date.parse("2027-02-01T00:00:00Z"))).toISOString(), "2027-02-28T12:00:00.000Z");
  assert.equal(vigenteHasta(e({ pagado_hasta: null, activado_at: "2026-12-10T12:00:00Z" }), AHORA), Date.parse("2027-01-10T12:00:00Z"));
  assert.equal(administrado(e({ mp_preapproval_id: null })), true);
});

test("fechas de los proveedores: solo las creíbles y con el pago al corriente", () => {
  assert.equal(fechaProveedor("2027-01-10T04:00:00.000-04:00", AHORA), "2027-01-10T08:00:00.000Z");
  for (const v of [null, "", "mañana", "2099-01-01", 5]) assert.equal(fechaProveedor(v, AHORA), null);
  assert.equal(periodoStripe({ status: "active", current_period_end: 1_800_000_000 }), new Date(1_800_000_000_000).toISOString());
  assert.equal(periodoStripe({ status: "trialing", items: { data: [{ current_period_end: 1_800_000_000 }] } }), new Date(1_800_000_000_000).toISOString());
  assert.equal(periodoStripe({ status: "past_due", current_period_end: 1_800_000_000 }), null);
});

test("Stripe: sin días gratis no manda prueba y regresa al tablero", () => {
  const p = cuerpoCheckout({ ref: "asi_1", nombre: "x", precioMxn: 140, sitio: "https://nasus.mx", dias: 0, volver: "https://nasus.mx/asistente/t/ajustes" });
  assert.equal([...p.keys()].some((k) => k.includes("trial")), false);
  assert.equal(p.get("success_url"), "https://nasus.mx/asistente/t/ajustes?pago=ok");
  assert.equal(cuerpoCheckout({ ref: "asi_1", nombre: "x", precioMxn: 140, sitio: "s", dias: 17 }).get("subscription_data[trial_period_days]"), "17");
});

test("PAGAR se entiende de varias formas, sin confundirse con pagos del negocio", () => {
  for (const t of ["PAGAR", "quiero pagar", "¿Cómo pago mi plan?", "cambiar de plan", "quiero subir a Pro Max", "Quiero el plan Pro", "renovar mi membresía", "planes", "activar mi plan", "hola, quiero pagar por favor"]) assert.ok(esPagar(t), t);
  for (const t of ["pagar a Don Juan 500", "quiero pagarle al proveedor", "Laura pagó $600", "pagó", "recuérdame pagar la luz", "vendí 3 planes de celular", "contratar un chofer", "cancelar mi plan"]) assert.equal(esPagar(t), false, t);
});

test("CANCELAR también en palabras normales, nunca por mencionarlo de paso", () => {
  for (const t of ["CANCELAR MEMBRESÍA", "cancelar mi suscripción", "quiero cancelar mi plan", "cancela mi membresia por favor", "ya no quiero el plan", "darme de baja de la suscripción"]) assert.ok(esCancelarMembresia(t), t);
  for (const t of ["cancelar", "cancela el pedido de Laura", "cancelar el recordatorio 2", "¿cómo cancelo mi membresía si no me gusta?", "no quiero cancelar mi plan", "cancelar cita"]) assert.equal(esCancelarMembresia(t), false, t);
});

test("el texto de los botones empieza la prueba siempre; uno parecido no", () => {
  for (const t of [TEXTO_PRUEBA, ...Object.values(PALABRA_GIRO), "hola quiero probar nasus assistant 5 dias gratis"]) assert.ok(esTextoPrueba(t), t);
  for (const t of ["quiero probar Nasus Assistant", "Hola, quiero probar Nasus Assistant 5 días gratis y también cotizar una página"]) assert.equal(esTextoPrueba(t), false, t);
});

test("los textos llevan a pagar solo, sin «escríbenos»", () => {
  for (const t of [textoBloqueo("vencida", 50), textoBloqueo("limite", 50), textoAvisoPrueba("Dulcería", false)]) { assert.match(t, /escribe PAGAR/); assert.doesNotMatch(t, /escr[ií]b(enos|ele a Nasus)/i); }
  assert.match(textoBloqueo("vencida", 50, undefined, true), /Tu membresía terminó/);
  assert.match(textoCancelada(e({}), new Date(Date.now() + 9 * DIA).toISOString()), /sigues con tu plan hasta el/);
  assert.match(notaPrimerCobro(e({ estado: "vencido" }), "pro", 0, AHORA), /Se cobra hoy/);
  assert.match(notaPrimerCobro(e({ plan: "pro" }), "basica", 20, AHORA), /Sigues con tu plan actual hasta el 17 de enero/);
  const t = textoPagar({ nombrePlan: "Básica", e: e({}), opciones: [{ id: "basica", nombre: "Básica", precio: "$140" }], enlace: "https://x", unSoloUso: true, minutos: 15, ahora: AHORA });
  assert.match(t, /activo y pagado/); assert.match(t, /el que tienes/);
  assert.match(textoGracias({ plan: "basica", proveedor: "stripe", precio: 140, pruebaVenceAt: null, cambiaEl: "2027-01-17T18:00:00Z" }), /hasta el 17 de enero; ese día cambias a Básica/);
});

test("solo el dueño tiene la herramienta de membresía", () => {
  const n = (d: boolean) => herramientasPara(["inventario"], d).map((t) => t.name);
  assert.ok(n(true).includes("membresia")); assert.equal(n(false).includes("membresia"), false);
});

test("la página de entrar manda su origen: con «no-referrer» el botón daba 403 en todos los navegadores", () => {
  const pagina = readFileSync("app/asistente/[token]/entrar/page.tsx", "utf8");
  assert.match(pagina, /referrer: "same-origin"/); assert.doesNotMatch(pagina, /no-referrer/);
  assert.match(readFileSync("app/api/asistente/[token]/entrar/route.ts", "utf8"), /sec-fetch-site/);
});

test("el reloj de la base despierta por lo mismo que revisa el código", () => {
  const sql = readFileSync("supabase/migrations/0109_asistente_membresia.sql", "utf8");
  for (const c of ["acceso_hasta <= now()", "por_cancelar_at <= now()", "plan_siguiente_at <= now()", "asistente_recordatorios", "crm_interacciones"]) assert.ok(sql.includes(c), c);
});
