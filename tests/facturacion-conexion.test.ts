import test from "node:test";
import assert from "node:assert/strict";
import { revisarConexion } from "../lib/facturacion/conexion";

const emisor = { rfc: "EKU9003173C9", razon_social: "ESCUELA KEMPER URGATE", regimen_fiscal: "601", codigo_postal: "42501" };
const perfil = { Rfc: "eku9003173c9", TaxName: "Escuela Kemper  Urgate", FiscalRegime: "601 - General de Ley Personas Morales" };
const sucursales = [{ Address: { ZipCode: "78000" } }, { Address: { ZipCode: "42501" } }];
const plan = { CurrentFolios: "100", ExpirationDate: "2027-12-22T00:00:00" };
const hoy = new Date("2026-12-22T12:00:00Z");
const malos = (c: Parameters<typeof revisarConexion>[0]) => revisarConexion(c, emisor, hoy).filter((x) => x.estado === "mal").map((x) => x.t);

test("conexión: todo en orden", () => {
  const r = revisarConexion({ perfil, sucursales, plan }, emisor, hoy);
  assert.equal(malos({ perfil, sucursales, plan }).length, 0);
  assert.ok(r.some((x) => /100 folios/.test(x.t)) && r.some((x) => /2027/.test(x.t)));
  assert.equal(r.at(-1)!.estado, "duda"); // el sello solo se comprueba al timbrar
});

test("conexión: avisa de cada cosa que falta, sin mostrar datos fiscales", () => {
  assert.match(malos({ perfil: { ...perfil, Rfc: "XAXX010101000" }, sucursales, plan })[0], /RFC de Facturama no es/);
  assert.match(malos({ perfil: { ...perfil, TaxName: "OTRO" }, sucursales, plan })[0], /nombre/);
  assert.match(malos({ perfil: { ...perfil, FiscalRegime: null }, sucursales, plan })[0], /régimen/);
  assert.match(malos({ perfil, sucursales: [], plan })[0], /Falta dar de alta una sucursal/);
  assert.match(malos({ perfil, sucursales: [{ Address: { ZipCode: "78000" } }], plan })[0], /Ninguna sucursal/);
  assert.match(malos({ perfil, sucursales, plan: { CurrentFolios: 0 } })[0], /folios/);
  assert.match(malos({ perfil, sucursales, plan: { ...plan, ExpirationDate: "2026-01-01" } })[0], /vencido/);
  const texto = JSON.stringify(revisarConexion({ perfil, sucursales, plan }, emisor, hoy));
  assert.ok(!/EKU9003173C9|KEMPER|42501/i.test(texto));
});

test("conexión: respuestas raras no truenan ni se dan por buenas", () => {
  for (const x of [null, "", [], 5, { a: 1 }]) {
    const r = revisarConexion({ perfil: x, sucursales: x, plan: x }, emisor, hoy);
    assert.ok(r.some((y) => y.estado === "mal"));
    assert.ok(!r.some((y) => /vigente|Te quedan/.test(y.t)));
  }
});
