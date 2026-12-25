import assert from "node:assert/strict";
import { test } from "node:test";
import { enHorario, estatusTras, telefonoLlamable, topeDia } from "@/lib/prospectos/llamadas-core";
import { PLANTILLA_LLAMADA, aQuien, textoLlamada } from "@/lib/prospectos/seguimiento-core";
import { validarPlantilla } from "@/lib/whatsapp/templates";
import { SALUDO, diceQueEsIa } from "@/lib/telefono/llamada-ia-core";

test("solo números de México, sin 800 ni 900", () => {
  assert.equal(telefonoLlamable("3312345678"), "+523312345678");
  for (const v of [null, "", "800 123 4567", "9001234567", "+15551234567", "12345678901", "0312345678"]) assert.equal(telefonoLlamable(v), null, String(v));
});

test("horario: hora de la empresa, sin fines de semana ni feriados", () => {
  const lunes = (utc: string) => new Date(`2026-12-28T${utc}:00Z`);
  assert.ok(enHorario("Jalisco", lunes("15:00")), "9:00 en CDMX");
  assert.ok(!enHorario("Jalisco", lunes("14:59")));
  assert.ok(!enHorario("Jalisco", new Date("2026-12-29T00:00:00Z")), "18:00 en CDMX");
  assert.ok(!enHorario("Baja California", lunes("15:00")), "7:00 en Tijuana");
  assert.ok(enHorario("Quintana Roo", lunes("14:00")) && !enHorario("Sonora", lunes("15:00")));
  assert.ok(!enHorario(null, new Date("2026-12-25T18:00:00Z")), "Navidad");
  assert.ok(!enHorario(null, new Date("2026-12-26T18:00:00Z")), "sábado");
});

test("tope del día", () => assert.deepEqual([topeDia(""), topeDia("0"), topeDia("5"), topeDia("9999"), topeDia("x"), topeDia("-1")], [20, 0, 5, 100, 20, 20]));

test("cómo queda la empresa", () => {
  const r = (interes: "si" | "no" | "dudas" | "sin_respuesta", no_llamar = false) => ({ interes, contacto: null, no_llamar, resumen: "x" });
  assert.equal(estatusTras("termino", 40, r("si")), "respondio");
  assert.equal(estatusTras("colgo", 40, r("dudas")), "contactado");
  assert.equal(estatusTras("colgo", 9, null), "contactado");
  assert.equal(estatusTras("termino", 40, r("si", true)), "descartado");
  assert.equal(estatusTras("termino", 40, r("no")), "descartado");
  for (const f of ["buzon", "conmutador", "falla"] as const) assert.equal(estatusTras(f, 5, r("sin_respuesta")), null);
  assert.equal(estatusTras("no_contesto", 0, null), null);
});

test("el saludo a una empresa tiene que decir que es IA", () => {
  assert.ok(diceQueEsIa(SALUDO) && diceQueEsIa("Hola, soy una IA de Nasus"));
  assert.ok(!diceQueEsIa("Hola, soy María de Nasus, ¿cómo están?"));
});

test("el WhatsApp tras la llamada es una plantilla válida y saluda bien", () => {
  assert.deepEqual(validarPlantilla(PLANTILLA_LLAMADA), []);
  assert.equal(aQuien("Ana", "Obras X"), "Ana");
  assert.equal(aQuien(" ", "Obras\n*X*, S.A."), "Obras X , S.A.");
  assert.match(textoLlamada("Ana"), /^Hola, Ana\. .*aceptaste/);
  assert.match(textoLlamada("Ana"), /inteligencia artificial[\s\S]*BAJA/);
});
