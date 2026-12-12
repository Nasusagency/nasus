import { test } from "node:test";
import assert from "node:assert/strict";
import { limpiarCuentaAds, transformarCuentasAds, textoEstadoCuenta, TOPES_ANUNCIOS, MAX_CUENTAS_ANUNCIOS, ERRORES_ANUNCIOS } from "../lib/asistente/anuncios-crear";
import { leerEstado, nuevoEstado } from "../lib/asistente/redes-estado";

test("anuncios: limpiar id de cuenta", () => {
  assert.equal(limpiarCuentaAds("act_1234567"), "1234567");
  assert.equal(limpiarCuentaAds(" 1234567 "), "1234567");
  assert.equal(limpiarCuentaAds(1234567), "1234567");
  assert.equal(limpiarCuentaAds("act_12"), null);
  assert.equal(limpiarCuentaAds("act_123;drop"), null);
  assert.equal(limpiarCuentaAds(null), null);
});

test("anuncios: cuentas de Meta limpias, sin repetidas y con tope", () => {
  const data = [
    { id: "act_111111", account_id: "111111", name: " Tienda\u0000 Rosa ", currency: "MXN", timezone_name: "America/Mexico_City", account_status: 1 },
    { id: "act_111111", account_id: "111111", name: "repetida" },
    { id: "act_222222", name: "x".repeat(200), currency: "mxn", account_status: "1" },
    { id: "basura" },
  ];
  const r = transformarCuentasAds(data);
  assert.equal(r.length, 2);
  assert.deepEqual(r[0], { cuentaId: "111111", nombre: "Tienda Rosa", moneda: "MXN", zonaHoraria: "America/Mexico_City", estadoMeta: 1 });
  assert.equal(r[1].cuentaId, "222222");
  assert.equal(r[1].moneda, null, "moneda inválida");
  assert.equal(r[1].estadoMeta, null, "estado no numérico");
  assert.equal(r[1].nombre?.length, 120);
  const muchas = Array.from({ length: 9 }, (_, i) => ({ account_id: String(100000 + i) }));
  assert.equal(transformarCuentasAds(muchas).length, MAX_CUENTAS_ANUNCIOS);
  assert.deepEqual(transformarCuentasAds(undefined), []);
});

test("anuncios: estado de cuenta, topes y errores", () => {
  assert.deepEqual(textoEstadoCuenta(1), { ok: true, txt: "Activa" });
  assert.equal(textoEstadoCuenta(3).ok, false);
  assert.equal(textoEstadoCuenta(null).ok, false);
  assert.equal(TOPES_ANUNCIOS.basica, null);
  assert.equal(TOPES_ANUNCIOS.pro, null);
  assert.deepEqual(TOPES_ANUNCIOS.promax, { diario: 500, porCampana: 5000, dias: 30, activas: 3 });
  for (const k of ["cancelado", "sin_cuentas", "no_incluido", "no_disponible", "sin_permiso", "fallo"]) assert.ok(ERRORES_ANUNCIOS[k]);
});

test("anuncios: el estado OAuth de meta_ads no sirve para otro proveedor", () => {
  const s = "secreto-de-prueba";
  const e = nuevoEstado(s, { espacioId: "00000000-0000-0000-0000-000000000001", miembroId: null, proveedor: "meta_ads" });
  assert.ok(leerEstado(s, e.state, e.cookie, "meta_ads"));
  assert.equal(leerEstado(s, e.state, e.cookie, "meta"), null);
});
