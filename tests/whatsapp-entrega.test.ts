import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { codigoDeError, DESDE, ErrorEnvioWhatsApp, errorDeRespuesta, extraerEntregas, idDeEnvio, motivoFallo, vistaEntrega } from "@/lib/whatsapp/entrega";
import { performAdminReply } from "@/lib/whatsapp/admin-reply";
import { buildContactInbox } from "@/lib/whatsapp/inbox-model";
import { separarPayload } from "@/lib/asistente/whatsapp-propio";

const aviso = (statuses: unknown[], field: string | undefined = "messages", pnid = "11111") => ({ object: "whatsapp_business_account", entry: [{ id: "1", changes: [{ field, value: { metadata: { phone_number_id: pnid }, statuses } }] }] });

test("saca enviado, entregado, leído y fallido con su código", () => {
  const e = extraerEntregas(aviso([
    { id: "wamid.A", status: "sent", timestamp: "1797880000", recipient_id: "523300000000" },
    { id: "wamid.A", status: "read", timestamp: "1797880060" },
    { id: "wamid.B", status: "failed", timestamp: "1797880000", errors: [{ code: 131047, title: "Re-engagement message to 523300000000" }] },
  ]));
  assert.deepEqual(e.map((x) => [x.waMessageId, x.estado, x.error]), [["wamid.A", "sent", null], ["wamid.A", "read", null], ["wamid.B", "failed", "131047"]]);
  assert.equal(e[0].fecha, new Date(1797880000_000).toISOString());
  assert.doesNotMatch(JSON.stringify(e), /523300000000/, "nunca el número");
});

test("ignora lo que no reconoce, las llamadas y los números de otros negocios", () => {
  assert.deepEqual(extraerEntregas(aviso([{ id: "x", status: "deleted" }, { status: "read" }, null, { id: 5, status: "read" }])), []);
  assert.deepEqual(extraerEntregas(aviso([{ id: "c", status: "RINGING", type: "call" }, { id: "c", status: "read" }], "calls")), []);
  assert.deepEqual(extraerEntregas(null), []);
  const s = separarPayload(aviso([{ id: "wamid.Z", status: "read" }], "messages", "99999"), "11111");
  assert.deepEqual(extraerEntregas(s.nasus), []);
  assert.equal(extraerEntregas(separarPayload(aviso([{ id: "wamid.Z", status: "read" }]), "11111").nasus).length, 1);
});

test("los avisos desordenados no quitan palomitas", () => {
  assert.ok(!DESDE.sent.includes("delivered") && !DESDE.delivered.includes("read") && !DESDE.failed.includes("delivered") && DESDE.read.includes("sent"));
  for (const d of Object.values(DESDE)) assert.ok(!d.includes("failed"));
});

test("id y error al enviar", () => {
  assert.equal(idDeEnvio({ messages: [{ id: "wamid.A" }] }), "wamid.A");
  assert.equal(idDeEnvio({}), null);
  const err = errorDeRespuesta("whatsapp_send_failed", 400, { error: { code: 131030, message: "Recipient 523300000000 no" } });
  assert.deepEqual(codigoDeError(err), { error: "131030", detalle: null });
  assert.doesNotMatch(err.message, /5233/);
  assert.equal(codigoDeError(errorDeRespuesta("x", 502, null)).error, "http_502");
  assert.equal(codigoDeError(new Error("whatsapp_not_configured")).error, "sin_configurar");
  assert.equal(codigoDeError(new DOMException("t", "TimeoutError")).error, "red");
});

test("el motivo se entiende y trae el código", () => {
  assert.match(motivoFallo("131047"), /24 h.*plantilla.*131047/);
  assert.match(motivoFallo("999999", "Algo raro"), /Algo raro.*999999/);
  assert.match(motivoFallo("http_502"), /502/);
  assert.ok(motivoFallo(null) && motivoFallo("desconocido"));
});

test("palomitas del chat y de la lista", () => {
  const v = (delivery_status: string, direccion = "saliente") => vistaEntrega({ direccion, delivery_status });
  assert.equal(v("sent")?.palomitas, "✓");
  assert.deepEqual([v("delivered")?.palomitas, v("delivered")?.tono], ["✓✓", "gris"]);
  assert.deepEqual([v("read")?.palomitas, v("read")?.tono], ["✓✓", "azul"]);
  assert.equal(v("failed")?.tono, "rojo");
  assert.equal(v("received", "entrante"), null);
  const [i] = buildContactInbox([{ conversation_id: "a", numero: "1", direccion: "saliente", contenido: "Hola", created_at: "2026-12-21T10:00:00Z", delivery_status: "failed" }], [], []);
  assert.equal(i.entrega?.tono, "rojo");
});

test("la respuesta de una persona guarda el id de Meta o la causa del fallo", async () => {
  const marcas: unknown[] = [];
  const base = { reserve: async () => "reserved" as const, takeConversation: async () => true, markDelivery: async (...a: unknown[]) => { marcas.push(a); } };
  assert.equal((await performAdminReply({ ...base, send: async () => "wamid.A" })).ok, true);
  const causa = new ErrorEnvioWhatsApp("x", "131047");
  assert.equal((await performAdminReply({ ...base, send: async () => { throw causa; } })).ok, false);
  assert.deepEqual(marcas, [["sent", { waMessageId: "wamid.A" }], ["failed", { causa }]]);
  // Si ya salió y falla la marca, no se dice que no se envió (la persona lo repetiría).
  assert.equal((await performAdminReply({ ...base, send: async () => "w", markDelivery: async () => { throw new Error("db"); } })).ok, true);
});

test("todo lo que sale del 1602 se guarda con su id", () => {
  for (const f of ["app/api/whatsapp/webhook/route.ts", "lib/asistente/enviar.ts", "lib/whatsapp/avisos-admin.ts", "lib/cotizaciones/envio.ts"]) {
    const s = readFileSync(f, "utf8");
    assert.match(s, /enviarYGuardar\(/, f);
    assert.doesNotMatch(s, /await sendWhatsApp(Text|Template)\(/, `${f}: envío sin registrar`);
  }
  assert.match(readFileSync("app/api/whatsapp/webhook/route.ts", "utf8"), /registrarEntregas\(entregas\)/);
});
