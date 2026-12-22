import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { destinoPermitido, duracionTexto, elegirNumero, estadoEntrante, leerNumeros, limpiarSid, limpiarToken, twimlEntrante } from "../lib/asistente/telefono";

const PN = (n: string) => `PN${n.repeat(32)}`;
test("destinos: México, EE. UU. y Canadá; nada de tarifa especial ni países caros", () => {
  assert.equal(destinoPermitido("33 1234 5678"), "+523312345678");
  assert.equal(destinoPermitido("5213312345678"), "+523312345678");
  assert.equal(destinoPermitido("+1 415 555 2671"), "+14155552671");
  for (const malo of ["9001234567", "+5353123456", "+19005551234", "+18765551234", "+18095551234", "911", "", null]) assert.equal(destinoPermitido(malo), null, String(malo));
});
test("número: usa el único con voz y pide elegir si hay varios", () => {
  const uno = { sid: PN("a"), phone_number: "+523300000001", capabilities: { voice: true } }, sms = { sid: PN("b"), phone_number: "+523300000002", capabilities: { voice: false } };
  const l = leerNumeros({ incoming_phone_numbers: [uno, sms, { basura: 1 }] });
  assert.equal(l.length, 2);
  assert.deepEqual(elegirNumero(l, null), { ok: true, numero: l[0] });
  assert.deepEqual(elegirNumero(l, "+523300000009"), { ok: false, codigo: "numero_ajeno" });
  assert.deepEqual(elegirNumero(l, l[1].numero), { ok: false, codigo: "numero_ajeno" });
  assert.deepEqual(elegirNumero([], null), { ok: false, codigo: "sin_numero" });
  assert.equal((elegirNumero([l[0], { ...l[0], numero: "+523300000003" }], null) as { codigo: string }).codigo, "elige_numero");
});
test("datos, TwiML y estados", () => {
  assert.equal(limpiarSid(` AC${"0".repeat(32)} `), `AC${"0".repeat(32)}`);
  assert.equal(limpiarSid("SK123"), null);
  assert.equal(limpiarToken("x"), null);
  assert.match(twimlEntrante("+523312345678", "https://nasus.mx/a?e=1&t=2"), /action="https:\/\/nasus\.mx\/a\?e=1&amp;t=2"/);
  assert.equal(estadoEntrante("completed"), "terminada");
  assert.equal(estadoEntrante("no-answer"), "no_contesto");
  assert.equal(duracionTexto(75), "1 min 15 s");
});
test("los avisos de Twilio exigen firma del negocio y el token vive en Vault", () => {
  const s = fs.readFileSync("lib/asistente/telefono-store.ts", "utf8");
  assert.match(s, /firmaTwilioValida/);
  assert.doesNotMatch(s, /console\.\w+\([^)]*(numero|nombre|token)\b/);
  const sql = fs.readFileSync("supabase/migrations/0095_asistente_telefono.sql", "utf8");
  assert.doesNotMatch(sql.replace(/--.*$/gm, ""), /auth_token/);
  assert.match(sql, /delete from vault\.secrets/);
});
