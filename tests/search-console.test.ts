import { test } from "node:test";
import assert from "node:assert/strict";
import { diasSc, elegirSitio, estadoPagina, filas, periodos } from "@/lib/google/search-console-core";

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
