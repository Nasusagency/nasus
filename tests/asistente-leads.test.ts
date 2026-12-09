import { test } from "node:test";
import assert from "node:assert/strict";
import { codigoFormulario, dominioDe, firmarBajaLead, limpiarLead, numeroWa, remitenteNegocio, verificarBajaLead } from "@/lib/asistente/leads";

test("limpiarLead: nombre y teléfono o correo; honeypot = bot", () => {
  assert.deepEqual(limpiarLead({ website: "x", nombre: "A", correo: "a@b.mx" }), { ok: false, motivo: "bot" });
  assert.deepEqual(limpiarLead({ nombre: "Ana" }), { ok: false, motivo: "faltan_datos" });
  assert.deepEqual(limpiarLead({ nombre: "Ana", correo: "no-es-correo" }), { ok: false, motivo: "correo_invalido" });
  const r = limpiarLead({ nombre: " Ana​  López ", telefono: "33 1234 5678", mensaje: "Hola\r\n\n\n\nquiero", acepto: "si" });
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.lead.nombre, "Ana López");
    assert.equal(r.lead.telefono, "3312345678");
    assert.equal(r.lead.mensaje, "Hola\n\nquiero");
    assert.equal(r.lead.acepta, false, "sin correo no hay permiso de correos");
  }
  const c = limpiarLead({ nombre: "Ana", correo: "ANA@B.MX", acepto: "on" });
  assert.ok(c.ok && c.lead.correo === "ana@b.mx" && c.lead.acepta);
  const sin = limpiarLead({ nombre: "Ana", correo: "ana@b.mx" });
  assert.ok(sin.ok && !sin.lead.acepta, "la casilla nunca viene marcada por defecto");
});

test("dominio, wa.me y remitente", () => {
  assert.equal(dominioDe("https://Mi-Tienda.mx/contacto?x=1"), "mi-tienda.mx");
  assert.equal(dominioDe("basura"), null);
  assert.equal(numeroWa("3312345678"), "523312345678");
  assert.equal(numeroWa("12"), null);
  assert.equal(remitenteNegocio('Tacos "El <Güero>"\r\nBcc: x', "Nasus <news@nasus.online>"), '"Tacos El Güero Bcc: x vía Nasus" <news@nasus.online>');
});

test("baja firmada", () => {
  const id = "123e4567-e89b-12d3-a456-426614174000";
  const t = firmarBajaLead(id, "s");
  assert.equal(verificarBajaLead(t, "s"), id);
  assert.equal(verificarBajaLead(t, "otro"), null);
  assert.equal(verificarBajaLead(`${id}.x`, "s"), null);
});

test("el código del formulario apunta a la API y escapa el negocio", () => {
  const html = codigoFormulario("https://nasus.mx/", "a".repeat(24), 'Tienda "<b>"');
  assert.match(html, /action="https:\/\/nasus\.mx\/api\/f\/a{24}"/);
  assert.doesNotMatch(html, /<b>/);
  assert.match(html, /name="website"/);
  assert.doesNotMatch(html, /checked/);
});

import { readFileSync } from "node:fs";
import { menuTablero } from "@/lib/asistente/menu-tablero";
import { puedeVer } from "@/lib/asistente/roles";

test("menú: leads y correos son de Pro; equipo ve leads pero no correos", () => {
  const T = "b".repeat(64);
  const basica = menuTablero(T, "basica", {}, { tablas: false });
  assert.ok(basica.find((i) => i.id === "leads")?.bloqueado);
  const pro = menuTablero(T, "pro", {}, { tablas: false });
  assert.equal(pro.find((i) => i.id === "correos")?.href, `/asistente/${T}/correos`);
  assert.ok(puedeVer("equipo", "leads"));
  assert.ok(!puedeVer("equipo", "correos"));
});

test("API pública: CORS sin cookies, honeypot y límites; tablero: soporte solo mira", () => {
  const pub = readFileSync("app/api/f/[clave]/route.ts", "utf8");
  assert.match(pub, /"access-control-allow-origin": "\*"/);
  assert.doesNotMatch(pub, /allow-credentials/);
  assert.match(pub, /limpio\.motivo === "bot" \? responder\(true\)/);
  assert.match(pub, /espacioRecibe\(espacio\)/);
  assert.doesNotMatch(pub, /console\.\w+\([^)]*(lead|raw|correo)/);
  const api = readFileSync("app/api/asistente/[token]/leads/route.ts", "utf8");
  assert.match(api, /quien\.via === "soporte"/);
  assert.match(api, /case "campana": \{\n\s+if \(!admin \|\| !correos\)/);
  const st = readFileSync("lib/asistente/leads-store.ts", "utf8");
  // Campaña solo a quien aceptó y sin baja; toda respuesta respeta la baja.
  assert.match(st, /p\.tipo === "campana" && !lead\.acepta_correos\) return "sin_permiso"/);
  assert.match(st, /if \(lead\.baja_at\) return "baja"/);
  assert.match(st, /\.eq\("acepta_correos", true\)\.is\("baja_at", null\)/);
  assert.match(st, /List-Unsubscribe-Post/);
});

import { formatearLeads } from "@/lib/asistente/leads";

test("formatearLeads: vacío, nuevos y recorte", () => {
  assert.match(formatearLeads([], "https://x"), /No hay contactos/);
  const l = { nombre: "Ana", telefono: "3312345678", correo: null, mensaje: "x".repeat(200), estado: "nuevo" as const, created_at: "2026-12-01T18:00:00Z" };
  const r = formatearLeads(Array.from({ length: 12 }, () => l), "https://nasus.mx/asistente/t");
  assert.match(r, /12 contactos \(12 nuevos\)/);
  assert.match(r, /…y 2 más/);
  assert.match(r, /https:\/\/nasus\.mx\/asistente\/t\/leads/);
  assert.ok(!r.includes("x".repeat(121)));
});
