import { test } from "node:test";
import assert from "node:assert/strict";
import { firmarSesion, leerSesion } from "@/lib/asistente/sesion";
import { puede, puedeVer, rolesAsignables } from "@/lib/asistente/roles";
import { menuTablero } from "@/lib/asistente/menu-tablero";

process.env.ASISTENTE_TABLERO_SECRET = "x".repeat(40);
const T = "b".repeat(64), M = "11111111-2222-3333-4444-555555555555";
const exp = () => Math.floor(Date.now() / 1000) + 3600;

test("la cookie de sesión se lee solo con su firma, su tablero y vigente", () => {
  const c = firmarSesion(T, M, 2, exp())!;
  assert.deepEqual(leerSesion(T, c), { miembroId: M, version: 2 });
  assert.equal(leerSesion("c".repeat(64), c), null, "otro tablero");
  assert.equal(leerSesion(T, c.replace(".2.", ".3.")), null, "versión alterada");
  assert.equal(leerSesion(T, firmarSesion(T, M, 2, Math.floor(Date.now() / 1000) - 10)!), null, "vencida");
  assert.equal(leerSesion(T, "basura"), null);
  assert.equal(leerSesion(T, undefined), null);
});

test("roles: el equipo no ve anuncios ni cambia módulos; el encargado no maneja el equipo", () => {
  assert.equal(puedeVer("equipo", "anuncios"), false);
  assert.equal(puedeVer("equipo", "cobros"), true);
  assert.equal(puede("equipo", "modulos"), false);
  assert.equal(puede("encargado", "modulos"), true);
  assert.equal(puede("encargado", "equipo"), false);
  assert.equal(puede("dueno", "equipo"), true);
  assert.deepEqual(rolesAsignables("basica"), ["dueno", "equipo"]);
  assert.ok(rolesAsignables("pro").includes("encargado"));
});

test("el menú del equipo oculta lo que su rol no ve", () => {
  const ids = menuTablero(T, "promax", {}, { tablas: false, rol: "equipo" }).map((i) => i.id);
  assert.ok(!ids.includes("anuncios") && !ids.includes("automatizaciones") && !ids.includes("articulos"));
  assert.ok(ids.includes("whatsapp") && ids.includes("ajustes"));
});
