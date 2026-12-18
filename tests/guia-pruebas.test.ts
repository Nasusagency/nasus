import { test } from "node:test";
import assert from "node:assert/strict";
import { MARGEN_MS, puedeSerDe, pruebaDeVisita, separarPruebas, validarNueva, validarResultado, ventana } from "../lib/guia/pruebas";

const ini = "2026-12-18T18:00:00.000Z";
const p = { id: 1, inicio: ini, fin: "2026-12-18T18:05:00.000Z" };
const en = (min: number) => new Date(Date.parse(ini) + min * 60_000).toISOString();

test("visita de agente dentro de la ventana (con margen) es de la prueba", () => {
  assert.equal(pruebaDeVisita({ ts: en(3), tipo_visitante: "agente_ia" }, [p]), 1);
  assert.equal(pruebaDeVisita({ ts: en(6.5), tipo_visitante: "desconocido" }, [p]), 1);
  assert.equal(pruebaDeVisita({ ts: en(8), tipo_visitante: "agente_ia" }, [p]), null);
  assert.equal(pruebaDeVisita({ ts: en(-1), tipo_visitante: "agente_ia" }, [p]), null);
});

test("los navegadores comunes nunca se excluyen", () => {
  assert.equal(pruebaDeVisita({ ts: en(1), tipo_visitante: "navegador" }, [p]), null);
});

test("prueba abierta: ventana hasta ahora, nunca más de 30 min", () => {
  const abierta = { inicio: ini, fin: null };
  assert.equal(ventana(abierta, Date.parse(en(10)))[1], Date.parse(en(10)) + MARGEN_MS);
  assert.equal(ventana(abierta, Date.parse(en(300)))[1], Date.parse(en(30)) + MARGEN_MS);
});

test("separarPruebas reparte orgánicas y de prueba", () => {
  const rows = [{ ts: en(1), tipo_visitante: "agente_ia" }, { ts: en(1), tipo_visitante: "navegador" }, { ts: en(60), tipo_visitante: "agente_ia" }];
  const { organicas, dePrueba } = separarPruebas(rows, [p]);
  assert.equal(organicas.length, 2);
  assert.deepEqual(dePrueba.map((r) => r.prueba), [1]);
});

test("validación", () => {
  assert.deepEqual(validarNueva({ asistente: "chatgpt", intencion: "precio", guion: "  hola   mundo " }), { ok: true, asistente: "chatgpt", intencion: "precio", guion: "hola mundo" });
  assert.equal(validarNueva({ asistente: "bard", intencion: "precio", guion: "x" }).ok, false);
  assert.equal(validarNueva({ asistente: "claude", intencion: "precio", guion: "x".repeat(501) }).ok, false);
  assert.equal(validarResultado("visito"), "visito");
  assert.equal(validarResultado(""), null);
  assert.equal(validarResultado("otro"), undefined);
});

test("un robot de otra empresa no se liga a la prueba", () => {
  const gemini = { ...p, asistente: "gemini" as const };
  assert.equal(pruebaDeVisita({ ts: en(1), tipo_visitante: "agente_ia", agente: "OAI-SearchBot" }, [gemini]), null);
  assert.equal(pruebaDeVisita({ ts: en(1), tipo_visitante: "buscador", agente: "Googlebot" }, [gemini]), 1);
  assert.equal(pruebaDeVisita({ ts: en(1), tipo_visitante: "desconocido", agente: null }, [gemini]), 1);
  assert.equal(puedeSerDe("ChatGPT-User", "chatgpt"), true);
  assert.equal(puedeSerDe("AhrefsBot", "claude"), false);
  assert.equal(puedeSerDe("ClaudeBot", "otro"), true);
});

test("índice: solo páginas públicas fuera de la guía, nunca tableros ni formularios", async () => {
  const { esPublicaIndice } = await import("../lib/guia/log");
  for (const r of ["/asistente", "/asistente/planes", "/asistente/manual", "/privacidad", "/articulos/hola-mundo", "/investigacion/laberinto-de-nasus/v0-2"]) assert.equal(esPublicaIndice(r), true, r);
  for (const r of ["/asistente/" + "a".repeat(64), "/f/abc", "/admin", "/api/contact", "/n/vista/1", "/asistente/registro"]) assert.equal(esPublicaIndice(r), false, r);
});
