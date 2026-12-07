import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { manifiestoTablero, nombreCorto } from "../lib/asistente/app";

const TOKEN = "a".repeat(64);

describe("app instalable del tablero", () => {
  test("el manifiesto abre el tablero del espacio y no sale de él", () => {
    const m = manifiestoTablero(TOKEN, "Abarrotes Lupita");
    assert.equal(m.start_url, `/asistente/${TOKEN}`);
    assert.equal(m.scope, `/asistente/${TOKEN}`);
    assert.equal(m.id, `/asistente/${TOKEN}`);
    assert.equal(m.display, "standalone");
    assert.equal(m.name, "Abarrotes Lupita · Nasus Assistant");
    assert.ok(m.icons.some((i) => i.sizes === "192x192") && m.icons.some((i) => i.sizes === "512x512" && i.purpose === "maskable"));
    for (const i of m.icons) assert.ok(existsSync(`public${i.src}`), i.src);
  });
  test("nombre corto bajo el ícono", () => {
    assert.equal(nombreCorto("  Lupita "), "Lupita");
    assert.equal(nombreCorto("Distribuidora del Norte"), "Nasus");
    assert.equal(nombreCorto(""), "Nasus");
  });
  test("el manifiesto valida el token y no se indexa ni se guarda en caché", () => {
    const src = readFileSync("app/asistente/[token]/manifest.webmanifest/route.ts", "utf8");
    assert.match(src, /\/\^\[0-9a-f\]\{64\}\$\/\.test\(token\)/);
    assert.match(src, /"cache-control": "private, no-store"/);
    assert.match(src, /"x-robots-tag": "noindex, nofollow"/);
  });
  test("el service worker no guarda datos del negocio", () => {
    const sw = readFileSync("public/asistente/sw.js", "utf8");
    assert.doesNotMatch(sw, /caches\.|cache\.put|indexedDB/);
  });
});
