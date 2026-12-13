import { test } from "node:test";
import assert from "node:assert/strict";
import { separarPayload, textoLlamada, ventanaAbierta, type FilaMensaje } from "@/lib/asistente/whatsapp-propio";
import { mensajeErrorNegocio } from "@/lib/asistente/llamadas-negocio";
import type { WhatsAppWebhookPayload } from "@/lib/whatsapp/types";

const NASUS = "111111";
const NEGOCIO = "222222";

test("las llamadas al número de un negocio se separan del 1602 y no tocan su CRM", () => {
  const payload = { object: "whatsapp_business_account", entry: [{ id: "w", changes: [
    { field: "calls", value: { messaging_product: "whatsapp", metadata: { phone_number_id: NEGOCIO }, calls: [{ id: "wacid.1", from: "5213312345678", to: "5213300000000", event: "connect", direction: "USER_INITIATED", session: { sdp_type: "offer", sdp: "v=0\r\no=- 1 2 IN IP4 0.0.0.0" } }] } },
    { field: "calls", value: { messaging_product: "whatsapp", metadata: { phone_number_id: NASUS }, calls: [{ id: "wacid.2", from: "5213399999999", event: "terminate", direction: "USER_INITIATED", status: "COMPLETED", duration: 30 }] } },
  ] }] } as unknown as WhatsAppWebhookPayload;
  const s = separarPayload(payload, NASUS);
  assert.equal(s.llamadas.length, 1);
  assert.equal(s.llamadas[0].phoneNumberId, NEGOCIO);
  assert.deepEqual(s.llamadas[0].eventos.map((e) => e.tipo), ["connect"]);
  assert.equal(s.nasus.entry?.[0].changes?.length, 1);
  assert.equal(s.clientes.length, 0);
  assert.deepEqual(separarPayload(payload, undefined).llamadas, []);
});

test("las llamadas no abren la ventana de 24 h y dejan una línea clara en el hilo", () => {
  const ahora = new Date("2026-12-10T18:00:00Z");
  const llamada: FilaMensaje = { contacto: "5213312345678", nombre: null, direccion: "entrante", tipo: "llamada", texto: "📞 Llamada perdida", created_at: "2026-12-10T17:00:00Z" };
  assert.equal(ventanaAbierta([llamada], ahora), false);
  assert.equal(ventanaAbierta([llamada, { ...llamada, tipo: "texto", texto: "hola" }], ahora), true);
  assert.equal(textoLlamada("entrante", "terminada", 125), "📞 Llamada recibida · 2:05");
  assert.equal(textoLlamada("entrante", "perdida", null), "📞 Llamada perdida");
  assert.equal(textoLlamada("saliente", "perdida", null), "📞 Llamaste · no contestó");
  assert.equal(textoLlamada("saliente", "terminada", 59), "📞 Llamaste · 0:59");
});

test("errores de Meta hablan del número del negocio, no del 1602", () => {
  for (const code of [138000, 138006, 138013, null]) assert.doesNotMatch(mensajeErrorNegocio(code), /1602/);
  assert.match(mensajeErrorNegocio(138006), /permiso/);
});
