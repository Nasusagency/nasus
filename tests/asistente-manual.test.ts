import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MANUAL, GRUPOS, ayudaDeSeccion, apartadoPorId } from "@/lib/asistente/manual";
import { SECCIONES } from "@/lib/asistente/menu-tablero";

test("ids únicos y cada apartado en un grupo que existe", () => {
  const ids = MANUAL.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const a of MANUAL) assert.ok(GRUPOS.some((g) => g.id === a.grupo), a.id);
});

test("cada pantalla del tablero tiene su ayuda «Cómo funciona»", () => {
  for (const s of SECCIONES) assert.ok(ayudaDeSeccion(s.id).length > 0, s.id);
  assert.equal(ayudaDeSeccion("conexiones")[0].id, "cuentas");
});

test("sin precios en el manual: viven en planes.ts", () => {
  assert.doesNotMatch(JSON.stringify(MANUAL), /\$\s?\d/);
});

test("vincular cuentas: dice que no hay que programar y que Nasus revisa", () => {
  const a = apartadoPorId("cuentas")!;
  assert.match(a.resumen, /No necesitas programar/);
  assert.match(JSON.stringify(a.bloques), /revisamos/);
});

test("el tablero enlaza al manual y el menú dice «Tus cuentas»", () => {
  assert.match(readFileSync("app/asistente/[token]/_tablero/Ayuda.tsx", "utf8"), /MANUAL_RUTA/);
  assert.equal(SECCIONES.find((s) => s.id === "conexiones")?.nombre, "Tus cuentas");
});
