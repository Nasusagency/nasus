import { test } from "node:test";
import assert from "node:assert/strict";
import { esPausarAnuncios, pideAnunciar, respuestaAnuncio, pedidoDesdePie, textoPropuestaAnuncio } from "../lib/asistente/anuncios-crear";

test("anuncios wa: PAUSAR ANUNCIOS y variantes exactas", () => {
  for (const t of ["PAUSAR ANUNCIOS", "pausa mis anuncios", "Apaga todos los anuncios!", "detener anuncios ya", "parar los anuncios"]) assert.equal(esPausarAnuncios(t), true, t);
  for (const t of ["¿cómo van mis anuncios?", "pausar", "anuncios", "no pauses mis anuncios", "pausar anuncios de mi competencia por favor", null]) assert.equal(esPausarAnuncios(t as string), false, String(t));
});

test("anuncios wa: el pie pide anuncio", () => {
  for (const t of ["anúnciala", "Anúncialo $80 al día", "promociónala en Zapopan", "hazle un anuncio", "ponle anuncio"]) assert.equal(pideAnunciar(t), true, t);
  for (const t of ["publícala", "vendí 3 de estas", "anuncio", "", null]) assert.equal(pideAnunciar(t as string), false, String(t));
});

test("anuncios wa: solo ANUNCIAR o DESCARTAR", () => {
  assert.equal(respuestaAnuncio("ANUNCIAR"), "anunciar");
  assert.equal(respuestaAnuncio(" anunciar. "), "anunciar");
  assert.equal(respuestaAnuncio("Descartar"), "descartar");
  assert.equal(respuestaAnuncio("no lo anuncies"), "descartar");
  for (const t of ["sí", "ok", "ya", "anunciar mañana", "publicar", ""]) assert.equal(respuestaAnuncio(t), null, t);
});

test("anuncios wa: lee monto, días, página y zona del pie", () => {
  const a = pedidoDesdePie("Anúnciala, $80 al día por 5 días en Zapopan");
  assert.equal(a.diario, 80); assert.equal(a.dias, 5); assert.equal(a.lugar, "zapopan"); assert.equal(a.url, null);
  const b = pedidoDesdePie("promociónala una semana, 700 en total, mitienda.com.mx/pan");
  assert.equal(b.dias, 7); assert.equal(b.total, 700); assert.equal(b.diario, 100); assert.equal(b.url, "https://mitienda.com.mx/pan");
  const c = pedidoDesdePie("anúnciala en todo México 1,500 pesos totales por 10 dias");
  assert.equal(c.lugar, "todo méxico"); assert.equal(c.total, 1500); assert.equal(c.dias, 10); assert.equal(c.diario, 150);
  const d = pedidoDesdePie("anúnciala en mis redes, pan de muerto recién hecho");
  assert.equal(d.lugar, null); assert.equal(d.diario, null); assert.equal(d.dias, null);
  assert.match(d.idea, /pan de muerto/);
  assert.doesNotMatch(d.idea, /an[uú]nciala/i);
  assert.equal(pedidoDesdePie("anúnciala http://misitio.com").url, "https://misitio.com/"); // se sube a https y la persona lo ve en el resumen
  assert.equal(pedidoDesdePie("anúnciala https://user:pw@x.com").url, null);
  assert.equal(pedidoDesdePie(null).idea, "");
});

test("anuncios wa: el resumen dice el máximo y pide ANUNCIAR", () => {
  const t = textoPropuestaAnuncio({ texto: "Pan recién hecho", titulo: "Panadería", url: null, objetivo: "reconocimiento", zona: "Todo México", diario: 50, dias: 7, cuenta: "Mi cuenta" });
  assert.match(t, /EN PAUSA/);
  assert.match(t, /\$50 diarios × 7 días = \$350 máximo/);
  assert.match(t, /ANUNCIAR/);
  assert.match(t, /DESCARTAR/);
});
