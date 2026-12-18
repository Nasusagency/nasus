import test from "node:test";
import assert from "node:assert/strict";
import { buscarGuia, limpiarConsulta, MAX_CONSULTA } from "@/lib/guia/busqueda";
import { GUIA_NODES } from "@/lib/guia/routes";
import { GUIA_CONTENT } from "@/lib/guia/content";

test("limpiarConsulta tacha correos, teléfonos y enlaces y recorta a 200", () => {
  assert.equal(limpiarConsulta("escríbeme a juan.perez@gmail.com"), "escríbeme a [correo]");
  assert.equal(limpiarConsulta("mi cel es 33 1234 5678 llámame"), "mi cel es [número] llámame");
  assert.equal(limpiarConsulta("+52 (33) 2962-1602"), "[número]");
  assert.equal(limpiarConsulta("mira https://ejemplo.com/x?y=1 ahí"), "mira [enlace] ahí");
  assert.equal(limpiarConsulta("precio para 2026 y 500 mensajes"), "precio para 2026 y 500 mensajes");
  assert.equal(limpiarConsulta("   "), null);
  assert.equal(limpiarConsulta(null), null);
  assert.equal(limpiarConsulta("a".repeat(500))!.length, MAX_CONSULTA);
  assert.equal(limpiarConsulta("hola‮mundo​"), "hola mundo");
});

test("buscarGuia encuentra la página que responde la pregunta", () => {
  assert.equal(buscarGuia("¿Cuánto cuesta un agente de WhatsApp?")[0]?.slug, "preguntas-frecuentes/cuanto-cuesta-un-agente-de-whatsapp");
  assert.equal(buscarGuia("inventario para mi tienda de abarrotes")[0]?.slug, "nasus-assistant/para-tiendas-y-abarrotes");
  assert.equal(buscarGuia("¿Cuánto cuesta un asistente de WhatsApp para el inventario de mi tienda?")[0]?.slug, "nasus-assistant/cuanto-cuesta-un-asistente-de-whatsapp-para-inventario");
  assert.equal(buscarGuia("IA para universidades")[0]?.slug, "preguntas-frecuentes/ia-para-escuelas-y-universidades");
  assert.deepEqual(buscarGuia("de la que"), []);
  assert.ok(buscarGuia("x".repeat(200)).length === 0);
});

test("toda página de la guía tiene texto", () => {
  for (const n of GUIA_NODES) assert.ok(GUIA_CONTENT[n.slug]?.blocks.length || n.slug === "documentos" || n.slug === "automatizacion" || n.slug === "casos", `sin contenido: ${n.slug}`);
});
