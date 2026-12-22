import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { agruparConversaciones, esContacto, limpiarRespuesta, separarPayload, ventanaAbierta, type FilaMensaje } from "@/lib/asistente/whatsapp-propio";
import type { WhatsAppWebhookPayload } from "@/lib/whatsapp/types";

const cambio = (pnid: string | undefined, from = "5213312345678", texto = "hola") => ({
  field: "messages",
  value: { messaging_product: "whatsapp", ...(pnid ? { metadata: { phone_number_id: pnid } } : {}), contacts: [{ wa_id: from, profile: { name: "Ana" } }], messages: [{ id: `wamid.${pnid}`, from, timestamp: "1", type: "text", text: { body: texto } }] },
});

describe("whatsapp propio: separar el webhook", () => {
  const payload: WhatsAppWebhookPayload = { entry: [{ id: "1", changes: [cambio("111111"), cambio("999999"), cambio(undefined)] }] };
  test("lo de Nasus (o sin metadata) sigue igual; lo de negocios va aparte", () => {
    const r = separarPayload(payload, "111111");
    assert.equal(r.nasus.entry![0].changes!.length, 2);
    assert.equal(r.clientes.length, 1);
    assert.deepEqual(r.clientes[0], { phoneNumberId: "999999", messageId: "wamid.999999", from: "5213312345678", nombre: "Ana", tipo: "texto", texto: "hola", anuncio: null });
  });
  test("sin número de Nasus configurado no cambia nada", () => {
    const r = separarPayload(payload, undefined);
    assert.equal(r.clientes.length, 0);
    assert.equal(r.nasus, payload);
  });
  test("descarta remitentes raros", () => {
    assert.equal(separarPayload({ entry: [{ changes: [cambio("999999", "abc")] }] }, "111111").clientes.length, 0);
  });
});

describe("whatsapp propio: bandeja", () => {
  const AHORA = new Date("2026-12-07T18:00:00Z");
  const m = (p: Partial<FilaMensaje>): FilaMensaje => ({ contacto: "5213311111111", nombre: null, direccion: "entrante", tipo: "texto", texto: "x", created_at: "2026-12-07T17:00:00Z", ...p });
  test("ventana de 24 h desde el último mensaje del cliente", () => {
    assert.ok(ventanaAbierta([m({})], AHORA));
    assert.ok(!ventanaAbierta([m({ created_at: "2026-12-06T17:00:00Z" }), m({ direccion: "saliente", created_at: "2026-12-07T17:30:00Z" })], AHORA));
    assert.ok(!ventanaAbierta([], AHORA));
  });
  test("conversaciones: la más reciente arriba y cuántos sin responder", () => {
    const c = agruparConversaciones([
      m({ nombre: "Ana", created_at: "2026-12-07T10:00:00Z" }), m({ direccion: "saliente", created_at: "2026-12-07T11:00:00Z" }), m({ created_at: "2026-12-07T12:00:00Z" }), m({ created_at: "2026-12-07T12:01:00Z" }),
      m({ contacto: "5213322222222", created_at: "2026-12-07T13:00:00Z" }),
    ], AHORA);
    assert.equal(c[0].contacto, "5213322222222");
    assert.equal(c[1].sinResponder, 2);
    assert.equal(c[1].nombre, "Ana");
  });
  test("validaciones", () => {
    assert.ok(esContacto("5213312345678"));
    assert.ok(!esContacto("+52 33"));
    assert.equal(limpiarRespuesta("   "), null);
    assert.equal(limpiarRespuesta("x".repeat(5000))!.length, 4000);
  });
});

describe("whatsapp propio: seguridad", () => {
  test("token solo en Vault, API exige contraseña y mismo origen, webhook separa antes del CRM", () => {
    const sql = fs.readFileSync("supabase/migrations/0055_asistente_whatsapp_propio.sql", "utf8");
    assert.doesNotMatch(sql, /token\s+text\s+(not null|check)/);
    assert.match(sql, /revoke all on function public\.asistente_wa_token_leer/);
    const api = fs.readFileSync("app/api/asistente/[token]/whatsapp/route.ts", "utf8");
    assert.match(api, /await accesoApi\(token, espacio\)/);
    assert.match(api, /quien\.via === "soporte"/);
    assert.match(api, /puede\(quien\.rol, "whatsapp_conectar"\)/);
    assert.match(api, /origin/);
    const hook = fs.readFileSync("app/api/whatsapp/webhook/route.ts", "utf8");
    assert.ok(hook.indexOf("separarPayload(") < hook.indexOf("extractMessages(payload)"));
    const st = fs.readFileSync("lib/asistente/whatsapp-propio-store.ts", "utf8");
    for (const l of st.split("\n").filter((x) => x.includes("console."))) assert.doesNotMatch(l, /token|texto|contacto|from/);
  });
});
