import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { componentesMeta, PLANTILLA_AVISO, validarPlantilla, variables } from "@/lib/whatsapp/templates";

describe("plantillas de WhatsApp", () => {
  test("la plantilla de avisos es válida y coincide con los 3 parámetros que se envían", () => {
    assert.deepEqual(validarPlantilla(PLANTILLA_AVISO), []);
    assert.deepEqual(variables(PLANTILLA_AVISO.body), [1, 2, 3]);
  });

  test("rechaza nombres, variables desordenadas, ejemplos faltantes y variable al final", () => {
    const base = { name: "ok_1", category: "UTILITY" as const, language: "es_MX", body: "Hola {{1}}, gracias.", bodyExamples: ["Ana"] };
    assert.deepEqual(validarPlantilla(base), []);
    assert.ok(validarPlantilla({ ...base, name: "Con Espacios" }).length);
    assert.ok(validarPlantilla({ ...base, body: "Hola {{2}}, gracias." }).length);
    assert.ok(validarPlantilla({ ...base, bodyExamples: [] }).length);
    assert.ok(validarPlantilla({ ...base, body: "Gracias {{1}}" }).length);
    assert.ok(validarPlantilla({ ...base, quickReplies: ["a", "b", "c", "d"] }).length);
    assert.ok(validarPlantilla({ ...base, urlButton: { text: "Ver", url: "http://x.mx" } }).length);
  });

  test("arma los componentes que espera Meta", () => {
    const c = componentesMeta({ name: "x", category: "MARKETING", language: "es_MX", header: "Hola {{1}}", headerExample: "Ana", body: "Tu {{1}} está listo.", bodyExamples: ["pedido"], footer: "Nasus", quickReplies: ["Sí"], urlButton: { text: "Ver", url: "https://nasus.mx" } });
    assert.deepEqual(c.map(x => x.type), ["HEADER", "BODY", "FOOTER", "BUTTONS"]);
    assert.deepEqual((c[1] as { example: { body_text: string[][] } }).example.body_text, [["pedido"]]);
  });
});
