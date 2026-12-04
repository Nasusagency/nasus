import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { contextoInteracciones, convieneResumir, normalizarResumen, validarInteraccion } from "@/lib/crm/interacciones-core";
import { mensajeContexto } from "@/lib/cotizaciones/prompt";

const AHORA = new Date("2026-12-04T18:00:00Z");

describe("validarInteraccion", () => {
  test("una llamada realizada necesita notas", () => {
    const r = validarInteraccion({ tipo: "llamada", resultado: "realizada", notas: "" }, AHORA);
    assert.equal(r.ok, false);
  });
  test("una llamada sin contestar se guarda sin notas", () => {
    const r = validarInteraccion({ tipo: "llamada", resultado: "no_contesto", notas: "", duracion_min: "" }, AHORA);
    assert.ok(r.ok && r.datos.resultado === "no_contesto" && r.datos.duracion_min === null);
  });
  test("una reunión siempre es realizada y rechaza fechas futuras", () => {
    const ok = validarInteraccion({ tipo: "reunion", resultado: "buzon", notas: "Hablamos del agente", medio: "meet" }, AHORA);
    assert.ok(ok.ok && ok.datos.resultado === "realizada" && ok.datos.medio === "meet");
    const fut = validarInteraccion({ tipo: "reunion", notas: "x x x", ocurrio_at: "2026-12-06T00:00:00Z" }, AHORA);
    assert.equal(fut.ok, false);
  });
  test("tipos, medios y duraciones inválidas", () => {
    assert.equal(validarInteraccion({ tipo: "visita" }, AHORA).ok, false);
    assert.equal(validarInteraccion({ tipo: "llamada", resultado: "no_contesto", duracion_min: 900 }, AHORA).ok, false);
    const r = validarInteraccion({ tipo: "llamada", resultado: "no_contesto", medio: "fax" }, AHORA);
    assert.ok(r.ok && r.datos.medio === null);
  });
});

describe("resumen", () => {
  test("solo resume si hubo conversación con sustancia", () => {
    assert.equal(convieneResumir({ resultado: "realizada", notas: "corta" }), false);
    assert.equal(convieneResumir({ resultado: "buzon", notas: "x".repeat(100) }), false);
    assert.equal(convieneResumir({ resultado: "realizada", notas: "x".repeat(100) }), true);
  });
  test("normaliza la salida de la IA", () => {
    const r = normalizarResumen({ resumen: " Quiere bot ", acuerdos: ["Enviar demo", "", 3], siguiente_paso: null });
    assert.deepEqual(r, { resumen: "Quiere bot", acuerdos: ["Enviar demo"], siguiente_paso: "" });
  });
});

describe("contexto para cotizador y agente", () => {
  const lista = [
    { tipo: "reunion" as const, resultado: "realizada" as const, ocurrio_at: "2026-12-03T17:00:00Z", resumen: "Quieren agente con agenda.", notas: "largo", acuerdos: ["Enviar demo"], siguiente_paso: "Cotizar" },
    { tipo: "llamada" as const, resultado: "no_contesto" as const, ocurrio_at: "2026-12-02T17:00:00Z", resumen: null, notas: "", acuerdos: [], siguiente_paso: null },
  ];
  test("omite llamadas sin contestar y usa el resumen", () => {
    const t = contextoInteracciones(lista);
    assert.match(t, /\[Reunión 2026-12-03\]\nQuieren agente con agenda\.\nAcuerdos: Enviar demo\nSiguiente paso: Cotizar/);
    assert.doesNotMatch(t, /Llamada/);
  });
  test("el cotizador lo recibe delimitado como datos", () => {
    const m = mensajeContexto({ cliente: "X", interacciones: contextoInteracciones(lista) });
    assert.match(m, /<llamadas_y_reuniones>[\s\S]*<\/llamadas_y_reuniones>/);
  });
});

describe("cableado", () => {
  test("las rutas exigen sesión de admin", () => {
    for (const f of ["app/api/admin/leads/[id]/interacciones/route.ts", "app/api/admin/interacciones/[id]/route.ts", "app/api/admin/interacciones/[id]/resumir/route.ts"]) {
      assert.match(readFileSync(f, "utf8"), /isAdminRequest\(req\)/, f);
    }
  });
  test("el cron de avisos procesa seguimientos y el módulo no loguea notas", () => {
    assert.match(readFileSync("app/api/internal/whatsapp/avisos/route.ts", "utf8"), /procesarSeguimientos/);
    const src = readFileSync("lib/crm/interacciones.ts", "utf8");
    for (const l of src.split("\n").filter(x => x.includes("console."))) assert.doesNotMatch(l, /notas|resumen\b|siguiente_paso/, l.trim());
  });
});
