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

import { esReactivar } from "@/lib/asistente/core";
test("reactivar: frases exactas", () => {
  assert.ok(esReactivar("REACTIVAR"));
  assert.ok(esReactivar("quiero probar de nuevo"));
  assert.ok(!esReactivar("reactivarlo mañana tal vez"));
});

import { CRM_LIFECYCLES } from "@/lib/crm/domain";
import { readFileSync } from "node:fs";
test("CRM: existe el lifecycle trial y el registro web crea el lead y guarda permiso solo si lo marcó", () => {
  assert.ok((CRM_LIFECYCLES as readonly string[]).includes("trial"));
  const src = readFileSync("app/api/asistente/registro/route.ts", "utf8");
  assert.match(src, /ciclo: "registrado"/);
  assert.match(src, /cuerpo\.marketing === true/);
});

import { PLANES, PRECIO_PRO, PRECIO_PROMAX, PRECIO_BASICA_DEFAULT, REGLAS, esPlanId, descuentoLanzamiento, lanzamientoVigente, precioBasicaHoy, promocionVigente } from "@/lib/asistente/planes";
test("planes: Básica $140 de lanzamiento, Pro y Pro Max con soporte 24/7 y configuración con el equipo", () => {
  assert.equal(PRECIO_BASICA_DEFAULT, 280);
  // Promociones (hora de México): lanzamiento hasta el 14-dic, Navidad y Año Nuevo hasta el 6-ene-2027.
  const antes = Date.parse("2026-12-14T23:00:00-06:00"), despues = Date.parse("2027-01-07T00:00:01-06:00");
  assert.equal(promocionVigente(antes)?.id, "lanzamiento");
  assert.equal(promocionVigente(Date.parse("2026-12-20T12:00:00-06:00"))?.id, "navidad");
  assert.equal(promocionVigente(Date.parse("2027-01-01T12:00:00-06:00"))?.id, "ano-nuevo");
  assert.equal(promocionVigente(despues), null);
  assert.equal(lanzamientoVigente(antes), true);
  assert.equal(lanzamientoVigente(despues), false);
  assert.equal(precioBasicaHoy(280, antes), 140);
  assert.equal(precioBasicaHoy(280, despues), 280);
  assert.equal(precioBasicaHoy(100, antes), 100); // nunca más caro que el normal
  assert.equal(descuentoLanzamiento("basica", 140, antes), 50);
  assert.equal(descuentoLanzamiento("pro", PRECIO_PRO, antes), 45);
  assert.equal(descuentoLanzamiento("promax", PRECIO_PROMAX, antes), 50);
  assert.equal(descuentoLanzamiento("pro", PRECIO_PRO, despues), 0);
  assert.equal(PRECIO_PRO, 1500);
  assert.equal(PRECIO_PROMAX, 2500);
  assert.ok(REGLAS.some((r) => r.includes("lo conservas mientras sigas activo")));
  assert.ok(PRECIO_PRO > PRECIO_BASICA_DEFAULT && PRECIO_PROMAX > PRECIO_PRO);
  assert.deepEqual(PLANES.map((p) => p.id), ["basica", "pro", "promax"]);
  for (const p of PLANES.filter((x) => x.id !== "basica")) { assert.match(p.soporte, /24\/7/); assert.ok(p.conEquipo); }
  assert.ok(PLANES.find((p) => p.id === "basica")?.conEquipo === false);
  assert.ok(REGLAS.some((r) => /5 días/.test(r)));
  assert.ok(esPlanId("pro") && !esPlanId("gratis"));
});

import { parseFechaRecordatorio, formatearFechaMX, ahoraMXTexto } from "@/lib/asistente/core";
// 2026-12-10 (jueves) 22:00 en México = 2026-12-11T04:00Z
const AHORA = new Date("2026-12-11T04:00:00Z");
test("recordatorios: la fecha en hora de México se convierte a UTC y se valida", () => {
  assert.equal(parseFechaRecordatorio("2026-12-12T09:00", AHORA)?.toISOString(), "2026-12-12T15:00:00.000Z");
  assert.equal(parseFechaRecordatorio("2026-12-12", AHORA)?.toISOString(), "2026-12-12T15:00:00.000Z"); // sin hora = 9:00
  assert.equal(parseFechaRecordatorio("2026-12-10T21:00", AHORA), null); // ya pasó
  assert.equal(parseFechaRecordatorio("2026-02-31T09:00", AHORA), null); // día inexistente
  assert.equal(parseFechaRecordatorio("2028-01-01T09:00", AHORA), null); // más de un año
  assert.equal(parseFechaRecordatorio("mañana", AHORA), null);
  assert.equal(parseFechaRecordatorio(undefined, AHORA), null);
});
test("recordatorios: texto en hora de México", () => {
  assert.equal(formatearFechaMX(new Date("2026-12-12T15:00:00Z")), "sábado 12 de dic, 9:00 a. m.");
  assert.match(ahoraMXTexto(AHORA), /^jueves 2026-12-10, 22:00 \(hora de México\)$/);
});
test("recordatorios: el agente real y la demo web (todos los giros) los ofrecen", () => {
  const agente = readFileSync("lib/asistente/agente.ts", "utf8");
  const demo = readFileSync("lib/asistente/demo.ts", "utf8");
  // El agente real arma sus herramientas por módulos: en todos los planes los recordatorios vienen encendidos.
  assert.match(agente, /const activos = modulosActivos\(espacio\.plan, espacio\.modulos\)/);
  assert.match(agente, /tools: herramientasPara\(activos,/);
  assert.match(demo, /tools: \[\.\.\.TOOLS, \.\.\.TOOLS_RECORDATORIOS\]/);
});

test("recordatorios: encendidos por defecto en todos los planes", async () => {
  const { herramientasPara } = await import("@/lib/asistente/administrador");
  const { modulosActivos } = await import("@/lib/asistente/modulos");
  for (const plan of ["basica", "pro", "promax"] as const) {
    assert.ok(herramientasPara(modulosActivos(plan, {}), false).some((t) => t.name === "recordar"), plan);
  }
});

test("el mensaje de error de Mercado Pago no lleva correos ni números", async () => {
  const { limpiarMensajeMp } = await import("@/lib/asistente/suscripcion");
  const m = limpiarMensajeMp("Invalid payer_email ana.lopez@gmail.com for user 1234567890  x");
  assert.doesNotMatch(m, /@|1234567890/);
  assert.match(m, /Invalid payer_email <correo> for user <n> x/);
});
