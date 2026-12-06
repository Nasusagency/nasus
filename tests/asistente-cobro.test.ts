import test from "node:test";
import assert from "node:assert/strict";
import { esCancelarMembresia, evaluarPrueba, textoAvisoPrueba } from "@/lib/asistente/core";
import { sanearAtribucion } from "@/lib/asistente/atribucion";

const base = { estado: "prueba" as const, prueba_vence_at: new Date(Date.now() + 86_400_000).toISOString(), limite_movimientos: 50 };

test("cancelar membresía: frases exactas, no 'cancelar' suelto ni DESHACER", () => {
  assert.ok(esCancelarMembresia("CANCELAR MEMBRESÍA"));
  assert.ok(esCancelarMembresia("cancelar mi suscripcion"));
  assert.ok(!esCancelarMembresia("cancelar"));
  assert.ok(!esCancelarMembresia("deshacer"));
});

test("prueba con tarjeta autorizada: sin tope de movimientos ni bloqueo al vencer; cancelada sí bloquea", () => {
  assert.equal(evaluarPrueba({ ...base, mp_estado: "authorized" }, 500).permitido, true);
  const vencida = { ...base, prueba_vence_at: new Date(Date.now() - 1000).toISOString() };
  assert.equal(evaluarPrueba({ ...vencida, mp_estado: "authorized" }, 0).permitido, true);
  assert.equal(evaluarPrueba({ ...vencida, mp_estado: "cancelled" }, 0).permitido, false);
  assert.equal(evaluarPrueba({ ...base, mp_estado: null }, 50).motivo, "limite");
});

test("aviso del día 4: con tarjeta explica cómo cancelar; sin tarjeta lleva el enlace", () => {
  assert.match(textoAvisoPrueba("Dulcería", true), /CANCELAR MEMBRESÍA/);
  assert.match(textoAvisoPrueba("Dulcería", false, "https://pago.test/x"), /https:\/\/pago\.test\/x/);
});

test("atribución: solo claves conocidas, referrer como dominio y canal normalizado", () => {
  const a = sanearAtribucion({ source: "google", campaign: "distribuidores", referrer: "https://www.google.com/search?q=secreto", extra: "x", numero: "5233" });
  assert.equal(a?.canal, "google");
  assert.equal(a?.referrer, "www.google.com");
  assert.equal(a?.campaign, "distribuidores");
  assert.ok(!("extra" in (a ?? {})) && !("numero" in (a ?? {})));
  assert.equal(sanearAtribucion(null), null);
});
