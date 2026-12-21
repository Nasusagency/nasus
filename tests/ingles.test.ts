import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { WHATSAPP_PHRASES } from "@/lib/acquisition/whatsapp-phrases";
import { esIntencionPrueba, giroDePalabraAlta } from "@/lib/asistente/giro";
import { COMPARATIVA, PLANES, PROMOCIONES, REGLAS } from "@/lib/asistente/planes";
import { FUNCIONES_EN, GRUPOS_EN, PLANES_EN, REGLAS_EN, mxnEn, promocionEn } from "@/lib/asistente/planes-en";
import { buildSystemPrompt } from "@/lib/whatsapp/prompt";
import { isInternalReasoning } from "@/lib/whatsapp/razonamiento";

test("los planes en inglés dicen lo mismo que en español: bloques, puntos y «llega pronto»", () => {
  for (const p of PLANES) {
    const en = PLANES_EN[p.id];
    assert.deepEqual(en.bloques.map((b) => b.items.length), p.bloques.map((b) => b.items.length), p.id);
    assert.equal(en.proximamente.length, p.proximamente.length, p.id);
  }
  // Los topes que se anuncian (personas, productos, publicaciones) son los mismos números.
  const numeros = (t: string) => (t.match(/\d[\d,]*/g) ?? []).sort();
  for (const p of PLANES) assert.deepEqual(numeros([...PLANES_EN[p.id].bloques.flatMap((b) => b.items), ...PLANES_EN[p.id].proximamente, PLANES_EN[p.id].personas].join(" ")), numeros([...p.bloques.flatMap((b) => b.items), ...p.proximamente, p.personas].join(" ")), p.id);
});

test("cada función, grupo y promoción tiene su texto en inglés, sin sobrantes", () => {
  assert.deepEqual(Object.keys(FUNCIONES_EN).sort(), COMPARATIVA.map((f) => f.funcion).sort());
  assert.deepEqual(Object.keys(GRUPOS_EN).sort(), [...new Set(COMPARATIVA.map((f) => f.grupo))].sort());
  for (const p of PROMOCIONES) assert.ok(promocionEn(p.id), p.id);
  // La regla de la moneda va aparte en «Before you start».
  assert.equal(REGLAS_EN.length, REGLAS.length - 1);
  assert.equal(mxnEn(1500), "MX$1,500");
});

test("los botones de /en no abren una prueba en español", () => {
  const en = Object.entries(WHATSAPP_PHRASES).filter(([k]) => k.startsWith("en_"));
  assert.deepEqual(en.map(([k]) => k).sort(), ["en_basica", "en_general", "en_pro", "en_promax"]);
  for (const [k, frase] of en) {
    assert.equal(esIntencionPrueba(frase), false, k);
    assert.equal(giroDePalabraAlta(frase), null, k);
  }
});

test("la página dice que hoy funciona en español y no promete dólares ni proyectos a la medida", () => {
  const src = readFileSync("app/en/page.tsx", "utf8") + readFileSync("lib/asistente/planes-en.ts", "utf8");
  assert.match(src, /Available in Spanish today/);
  assert.match(src, /support are in Spanish/);
  assert.doesNotMatch(src, /USD|dollars|custom (software|development|websites?)/i);
  assert.match(src, /<main lang="en"/);
});

test("el bot de ventas contesta en el idioma de la persona y aclara que el Assistant es en español", () => {
  for (const agente of [true, false]) {
    const p = buildSystemPrompt(null, agente);
    assert.match(p, /idioma/i);
    assert.match(p, /nasus\.mx\/en/);
    assert.match(p, /solo en español/i);
  }
  assert.equal(isInternalReasoning("The user is asking for prices, so I should…"), true);
  assert.equal(isInternalReasoning("I'll update the lead first."), true);
  assert.equal(isInternalReasoning("The assistant works in Spanish today. What kind of business do you run?"), false);
  assert.equal(isInternalReasoning("Let me know what your business does."), false);
});
