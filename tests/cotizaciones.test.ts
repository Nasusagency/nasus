import { describe, test } from "node:test";
import assert from "node:assert/strict";

import {
  TERMINOS_DEFAULT, conIva, esPublica, faltantesParaAprobar, mxn, normalizarContenido, precio, totalOpcion, venceEl,
} from "@/lib/cotizaciones/core";
import { ESQUEMA_COTIZACION, SYSTEM_COTIZADOR, mensajeContexto } from "@/lib/cotizaciones/prompt";

const IA = {
  titulo: "Sitio web y visor",
  intro: "Nasus Agency propone dos opciones para Baldo.",
  opciones: [
    { nombre: "Sitio", resumen: "Sitio y visor", incluye: ["Sitio", ""], conceptos: [{ nombre: "Sitio web", precio: 1000 }, { nombre: "Visor", precio: "3,000" }] },
    { nombre: "Con IA", resumen: "Con agentes", incluye: ["Agente"], conceptos: [{ nombre: "Opción A completa", precio: 4000 }, { nombre: "Agentes", precio: 5500 }] },
    { nombre: "C", resumen: "", incluye: [], conceptos: [] },
    { nombre: "D sobra", resumen: "", incluye: [], conceptos: [] },
  ],
  comparativa: [{ concepto: "Sitio", incluidoEn: ["a", "B", "Z"] }, { concepto: "", incluidoEn: ["A"] }],
  notas: ["Costo mensual aparte."],
  avisos: [{ titulo: "Dominio no incluido", texto: "Lo paga el cliente." }, { titulo: "x", texto: "" }],
  recomendacion: { texto: "Empieza con A.", puntos: [{ titulo: "Antes de decidir", texto: "Revisar volumen." }] },
  siguientePaso: "",
  terminos: { pago: ["Todo por adelantado"] },
  demos: [{ titulo: "Visor", url: "https://claude.ai/artifact/x", descripcion: "Gira el mueble" }, { titulo: "malo", url: "javascript:alert(1)", descripcion: "" }],
};

describe("cotizador: normalización", () => {
  const c = normalizarContenido(IA);

  test("máximo 3 opciones con claves A, B, C", () => {
    assert.deepEqual(c.opciones.map(o => o.clave), ["A", "B", "C"]);
  });
  test("precios enteros y textos limpios", () => {
    assert.equal(c.opciones[0].conceptos[1].precio, 3000);
    assert.deepEqual(c.opciones[0].incluye, ["Sitio"]);
    assert.equal(totalOpcion(c.opciones[0]), 4000);
    assert.equal(totalOpcion(c.opciones[1]), 9500);
  });
  test("comparativa solo con claves existentes y filas con texto", () => {
    assert.deepEqual(c.comparativa, [{ concepto: "Sitio", incluidoEn: ["A", "B"] }]);
  });
  test("demos solo https", () => {
    assert.equal(c.demos.length, 1);
    assert.equal(c.demos[0].url, "https://claude.ai/artifact/x");
  });
  test("avisos sin texto se descartan; términos incompletos se completan con los de Baldo", () => {
    assert.equal(c.avisos.length, 1);
    assert.deepEqual(c.terminos.pago, ["Todo por adelantado"]);
    assert.equal(c.terminos.ajustes, TERMINOS_DEFAULT.ajustes);
  });
  test("contenido vacío no lanza y trae términos por defecto", () => {
    const v = normalizarContenido(null);
    assert.equal(v.opciones.length, 0);
    assert.deepEqual(v.terminos, TERMINOS_DEFAULT);
  });
});

describe("cotizador: reglas", () => {
  test("precio nunca negativo ni NaN", () => {
    assert.equal(precio(-5), 0);
    assert.equal(precio("abc"), 0);
    assert.equal(precio("$1,234.6"), 1235);
  });
  test("IVA y formato", () => {
    assert.equal(conIva(4000, 16), 4640);
    assert.equal(mxn(9500), "$9,500");
  });
  test("no se aprueba con conceptos sin precio", () => {
    const c = normalizarContenido(IA);
    assert.ok(faltantesParaAprobar(c).some(f => f.includes("opción C")));
    c.opciones = c.opciones.slice(0, 2);
    assert.deepEqual(faltantesParaAprobar(c), []);
  });
  test("el cliente solo ve aprobadas en adelante", () => {
    assert.equal(esPublica("borrador"), false);
    assert.equal(esPublica("generando"), false);
    assert.equal(esPublica("aprobada"), true);
    assert.equal(esPublica("enviada"), true);
  });
  test("vigencia desde la aprobación", () => {
    const v = venceEl({ aprobada_at: "2026-11-25T12:00:00Z", created_at: "2026-11-01T00:00:00Z", vigencia_dias: 15 });
    assert.equal(v.toISOString().slice(0, 10), "2026-12-10");
  });
});

describe("cotizador: prompt", () => {
  test("el esquema cumple salida estructurada: objetos cerrados con todo requerido", () => {
    const revisar = (s: Record<string, unknown>) => {
      if (s.type === "object") {
        assert.equal(s.additionalProperties, false);
        assert.deepEqual([...(s.required as string[])].sort(), Object.keys(s.properties as object).sort());
        Object.values(s.properties as Record<string, Record<string, unknown>>).forEach(revisar);
      }
      if (s.type === "array") revisar(s.items as Record<string, unknown>);
    };
    revisar(ESQUEMA_COTIZACION as Record<string, unknown>);
  });
  test("la IA no redacta pagos ni términos", () => {
    assert.ok(!("terminos" in (ESQUEMA_COTIZACION.properties as object)));
    assert.match(SYSTEM_COTIZADOR, /No escribas condiciones de pago/);
  });
  test("el contexto va delimitado como datos y el ajuste incluye la indicación", () => {
    const m = mensajeContexto(
      { cliente: "Baldo", lead: { sector: "muebles", numero: "523300000000" }, mensajes: [{ quien: "cliente", texto: "Quiero un sitio", fecha: "2026-11-20 10:00" }], notas: "Llamada: quiere visor 3D" },
      { actual: { titulo: "x" }, instruccion: "Agrega opción C" },
    );
    assert.match(m, /<conversacion_whatsapp>[\s\S]*Cliente: Quiero un sitio[\s\S]*<\/conversacion_whatsapp>/);
    assert.match(m, /<notas_de_nasus>/);
    assert.match(m, /<indicacion>\nAgrega opción C\n<\/indicacion>/);
    assert.ok(!m.includes("523300000000"), "el número no viaja si no está en los campos permitidos");
  });
});
