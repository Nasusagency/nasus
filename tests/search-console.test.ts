import { test } from "node:test";
import assert from "node:assert/strict";
import { diasSc, elegirSitio, enPalabras, estadoPagina, filas, juntarPaginas, lugar, periodos, porVistas, tramo } from "@/lib/google/search-console-core";

test("propiedad: la de dominio gana y la no verificada no cuenta", () => {
  assert.equal(elegirSitio([{ siteUrl: "https://nasus.mx/" }, { siteUrl: "sc-domain:nasus.mx" }], "nasus.mx"), "sc-domain:nasus.mx");
  assert.equal(elegirSitio([{ siteUrl: "sc-domain:nasus.mx", permissionLevel: "siteUnverifiedUser" }, { siteUrl: "https://nasus.mx/" }], "nasus.mx"), "https://nasus.mx/");
  assert.equal(elegirSitio([{ siteUrl: "sc-domain:otro.mx" }], "nasus.mx"), null);
});

test("el periodo termina antier y el anterior no se encima", () => {
  const p = periodos(7, Date.parse("2026-12-26T12:00:00Z"));
  assert.deepEqual(p.actual, ["2026-12-18", "2026-12-24"]);
  assert.deepEqual(p.anterior, ["2026-12-11", "2026-12-17"]);
  assert.equal(diasSc("90"), 90);
  assert.equal(diasSc("500"), 28);
});

test("filas y estado de una página", () => {
  assert.deepEqual(filas([{ keys: ["nasus"], clicks: 2, impressions: 10, position: 3.456 }]), [{ clave: "nasus", clics: 2, impresiones: 10, posicion: 3.5 }]);
  assert.equal(estadoPagina("u", { verdict: "PASS", coverageState: "Enviada e indexada" }).indexada, true);
  assert.equal(estadoPagina("u", { verdict: "NEUTRAL" }).indexada, false);
  assert.equal(estadoPagina("u", null).indexada, null);
});

test("la posición se dice en páginas de Google", () => {
  assert.deepEqual([1, 10.4, 10.6, 20, 68.5].map((p) => lugar(p)?.pagina), [1, 1, 2, 2, 7]);
  assert.equal(lugar(13)?.nivel, "cerca");
  assert.equal(lugar(0), null);
});

test("la misma página con ?ref=, www o http es una sola y la posición se pondera", () => {
  const f = (clave: string, clics: number, impresiones: number, posicion: number) => ({ clave, clics, impresiones, posicion });
  assert.deepEqual(juntarPaginas([f("https://nasus.mx/", 1, 9, 10), f("http://www.nasus.mx/", 0, 1, 20), f("https://nasus.mx/a?ref=b", 1, 2, 1), f("https://nasus.mx/a", 1, 6, 5)]),
    [f("/", 1, 10, 11), f("/a", 2, 8, 4)]);
  assert.deepEqual(porVistas([f("x", 0, 1, 2), f("y", 0, 7, 71)]).map((x) => x.clave), ["y", "x"]);
});

test("en pocas palabras: aparta a quien ya escribió el nombre", () => {
  const f = (clave: string, posicion: number) => ({ clave, clics: 0, impresiones: 1, posicion });
  const t = enPalabras({ clics: 5, impresiones: 437, posicion: 13 }, { clics: 0, impresiones: 5, posicion: 47 }, [f("nasus", 3), f("crm ia", 70), f("crm inteligencia artificial", 11), f("servicio al cliente", 2)]);
  assert.match(t[0], /437 veces.*5 clics.*5 veces y 0 clics/);
  assert.match(t[1], /De 3 búsquedas.*1 te enseña en la primera página y 1 en la segunda/);
  assert.equal(enPalabras({ clics: 0, impresiones: 0, posicion: 0 }, { clics: 0, impresiones: 0, posicion: 0 }, []).length, 1);
});

test("revisión por tramos y enlace solo de Google", () => {
  assert.deepEqual(tramo([1, 2, 3, 4, 5], 0, 2), { parte: [1, 2], siguiente: 2 });
  assert.deepEqual(tramo([1, 2, 3, 4, 5], 4, 2), { parte: [5], siguiente: null });
  assert.deepEqual(tramo([1, 2], "x", 2), { parte: [1, 2], siguiente: null });
  assert.equal(estadoPagina("u", { verdict: "PASS" }, "https://otro.com/x").enlace, null);
  assert.equal(estadoPagina("u", { verdict: "PASS" }, "https://search.google.com/search-console/inspect?x").enlace, "https://search.google.com/search-console/inspect?x");
});
