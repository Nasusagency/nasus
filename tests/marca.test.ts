import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const TEXTO = /\.(tsx?|md|txt|json|webmanifest)$/;
/** Versión archivada del estudio: no se edita. */
const ARCHIVADA = join("laberinto-de-nasus", "v0-2");

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return archivos(p);
    return TEXTO.test(n) ? [p] : [];
  });
}

test("la marca es «Nasus»: no regresan «Nasus Agency», «Nasus MX» ni el ®", () => {
  const malos = ["app", "lib", "public", "content"].flatMap(archivos)
    .filter((p) => !p.includes(ARCHIVADA))
    .filter((p) => /nasus®|nasus®? agency|nasus mx\b/i.test(readFileSync(p, "utf8")));
  assert.deepEqual(malos, []);
});
