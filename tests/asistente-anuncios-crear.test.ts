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

// ── Fase 2 ──
import { validarCampana, segmentacionMeta, esConfirmacionAnunciar, estadoDesdeMeta, centavos, limpiarUrlAnuncio, esCategoriaEspecial, textoResumenCampana } from "../lib/asistente/anuncios-crear";

const base = { objetivo: "trafico", texto: "Pan recién hecho", url: "https://panaderia.mx", diario: 100, dias: 7, zona: { tipo: "pais" } };

test("validarCampana: acepta lo normal y calcula el total", () => {
  const r = validarCampana(base, "promax", "MXN", 1);
  assert.ok(r.ok);
  if (r.ok) { assert.equal(r.campana.total, 700); assert.equal(r.campana.edadMin, 18); assert.equal(r.campana.genero, "todos"); }
});

test("validarCampana: topes del plan, moneda y cuenta", () => {
  const err = (x: object, plan: "basica" | "pro" | "promax" = "promax", moneda = "MXN", est = 1) => { const r = validarCampana({ ...base, ...x }, plan, moneda, est); return r.ok ? null : r.error; };
  assert.equal(err({}, "pro"), "no_incluido");
  assert.equal(err({}, "promax", "USD"), "moneda");
  assert.equal(err({}, "promax", "MXN", 3), "cuenta_inactiva");
  assert.equal(err({ diario: 501 }), "diario");
  assert.equal(err({ diario: 10 }), "diario");
  assert.equal(err({ diario: 100.5 }), "diario");
  assert.equal(err({ dias: 31 }), "dias");
  assert.equal(err({ dias: 0 }), "dias");
  assert.equal(err({ diario: 400, dias: 20 }), "total");
  assert.equal(err({ url: "" }), "url");
  assert.equal(err({ url: "http://x.mx" }), "url");
  assert.equal(err({ objetivo: "reconocimiento", url: "" }), null);
  assert.equal(err({ texto: "" }), "texto");
  assert.equal(err({ texto: "x".repeat(601) }), "texto");
  assert.equal(err({ titulo: "x".repeat(41) }), "titulo");
  assert.equal(err({ objetivo: "leads" }), "objetivo");
  assert.equal(err({ zona: { tipo: "ciudad", key: "abc", nombre: "X" } }), "zona");
  assert.equal(err({ edadMin: 17 }), "edad");
  assert.equal(err({ edadMin: 40, edadMax: 30 }), "edad");
  assert.equal(err({ texto: "Contratamos cajeros, vacante disponible" }), "categoria_especial");
  assert.equal(err({ texto: "Te damos crédito sin buró" }), "categoria_especial");
});

test("segmentacionMeta: solo zona, edad y género", () => {
  const r = validarCampana({ ...base, zona: { tipo: "ciudad", key: "123", nombre: "Guadalajara", radioKm: 30 }, genero: "mujeres", edadMin: 25, edadMax: 45 }, "promax", "MXN", 1);
  assert.ok(r.ok);
  if (!r.ok) return;
  const t = segmentacionMeta(r.campana) as { geo_locations: { cities: unknown[] }; genders: number[]; age_min: number };
  assert.deepEqual(t.geo_locations.cities, [{ key: "123", radius: 30, distance_unit: "kilometer" }]);
  assert.deepEqual(t.genders, [2]);
  assert.equal(t.age_min, 25);
  assert.ok(!("custom_audiences" in t));
});

test("confirmación, centavos, URL, estados y resumen", () => {
  assert.ok(esConfirmacionAnunciar(" anunciar "));
  assert.ok(!esConfirmacionAnunciar("sí"));
  assert.ok(!esConfirmacionAnunciar("ANUNCIAR YA"));
  assert.equal(centavos(100), 10000);
  assert.equal(limpiarUrlAnuncio("https://user:pw@x.mx"), null);
  assert.equal(limpiarUrlAnuncio("javascript:alert(1)"), null);
  assert.ok(!esCategoriaEspecial("Pan dulce y bolillo"));
  assert.equal(estadoDesdeMeta("DISAPPROVED", "activa", null), "rechazada");
  assert.equal(estadoDesdeMeta("ACTIVE", "activa", new Date(Date.now() - 1000).toISOString()), "terminada");
  assert.equal(estadoDesdeMeta("CAMPAIGN_PAUSED", "activa", null), "pausada");
  assert.equal(estadoDesdeMeta("ACTIVE", "pausada", null), "pausada");
  assert.equal(textoResumenCampana({ diario_mxn: 100, dias: 7 }), "$100 diarios × 7 días = $700 máximo");
});
