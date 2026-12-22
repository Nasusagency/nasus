import test from "node:test";
import assert from "node:assert/strict";
import { articuloSlugFromPath } from "@/lib/guia/log";
import { fuenteDe } from "@/lib/audiencia/core";
import { resumirVisitas } from "@/lib/articulos/visitas";

test("solo las rutas de un artículo cuentan como visita de artículo", () => {
  assert.equal(articuloSlugFromPath("/articulos/crm-con-inteligencia-artificial-para-pymes"), "crm-con-inteligencia-artificial-para-pymes");
  assert.equal(articuloSlugFromPath("/articulos/abc/"), "abc");
  assert.equal(articuloSlugFromPath("/articulos"), null);
  assert.equal(articuloSlugFromPath("/articulos/a/b"), null);
  assert.equal(articuloSlugFromPath("/articulos/<script>"), null);
});

test("fuentes legibles", () => {
  assert.equal(fuenteDe(null), "Directo");
  assert.equal(fuenteDe("www.google.com.mx"), "Google");
  assert.equal(fuenteDe("chatgpt.com"), "ChatGPT");
  assert.equal(fuenteDe("nasus.mx"), "Sitio Nasus");
});

test("resumen por artículo: personas, IA y buscadores por separado", () => {
  const r = resumirVisitas([
    { slug: "a", tipo_visitante: "navegador", agente: null, referer_host: "www.google.com", ip_hash: "x" },
    { slug: "a", tipo_visitante: "navegador", agente: null, referer_host: "www.google.com", ip_hash: "x" },
    { slug: "a", tipo_visitante: "navegador", agente: null, referer_host: null, ip_hash: "y" },
    { slug: "a", tipo_visitante: "agente_ia", agente: "ChatGPT-User", referer_host: null, ip_hash: null },
    { slug: "a", tipo_visitante: "agente_ia", agente: "GPTBot", referer_host: null, ip_hash: null },
    { slug: "a", tipo_visitante: "buscador", agente: "Googlebot", referer_host: null, ip_hash: null },
  ]).get("a")!;
  assert.equal(r.personas, 3);
  assert.equal(r.personasUnicas, 2);
  assert.equal(r.agentesUsuario, 1);
  assert.equal(r.rastreadoresIa, 1);
  assert.equal(r.buscadores, 1);
  assert.deepEqual(r.fuentes[0], ["Google", 2]);
});
