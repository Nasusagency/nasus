import { test } from "node:test";
import assert from "node:assert/strict";
import { estadoModulo, menuTablero } from "@/lib/asistente/menu-tablero";

const T = "a".repeat(64);
const ids = (items: ReturnType<typeof menuTablero>, bloqueado: boolean) => items.filter((i) => i.bloqueado === bloqueado).map((i) => i.id);

test("Básica: lo suyo activo y lo de Pro/Pro Max con candado", () => {
  const m = menuTablero(T, "basica", {}, { tablas: false });
  assert.deepEqual(ids(m, false), ["inicio", "caja", "inventario", "cobros", "simulador", "recordatorios", "conexiones", "ajustes"]);
  assert.deepEqual(ids(m, true), ["clientes", "opinion", "leads", "correos", "whatsapp", "anuncios", "publicaciones", "articulos", "automatizaciones"]);
  assert.equal(m.find((i) => i.id === "anuncios")?.desde, "promax");
  assert.equal(m.find((i) => i.id === "clientes")?.href, "/asistente/planes");
});

test("Pro Max sin inventario (lo apagó el dueño): no aparece y Ajustes va al final", () => {
  const m = menuTablero(T, "promax", { inventario: false }, { tablas: true });
  assert.ok(!m.some((i) => i.id === "inventario"));
  assert.equal(ids(m, true).length, 0);
  const activos = ids(m, false);
  assert.equal(activos.at(-1), "ajustes");
  assert.ok(activos.includes("tablas") && activos.includes("articulos"));
  assert.equal(m[0].href, `/asistente/${T}`);
  assert.equal(m.find((i) => i.id === "cobros")?.href, `/asistente/${T}/cobros`);
});

test("estadoModulo distingue apagado de no incluido", () => {
  assert.equal(estadoModulo("pro", {}, "seo"), "no_incluido");
  assert.equal(estadoModulo("pro", { directorio: false }, "directorio"), "apagado");
  assert.equal(estadoModulo("basica", { seo: true }, "seo"), "no_incluido");
  assert.equal(estadoModulo("basica", {}, null), "activo");
});
