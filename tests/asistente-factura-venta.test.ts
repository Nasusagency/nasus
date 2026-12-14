import { test } from "node:test";
import assert from "node:assert/strict";
import { armarFacturaVenta, claveUnidad, formaSat, limpiarAjustes, limpiarClaveFacturama, limpiarUsuarioFacturama, mensajeFactura, perfilDeFacturama, revisarVenta, validarReceptor, type EmisorNegocio } from "../lib/asistente/factura-venta";

const emisor: EmisorNegocio = { rfc: "EKU9003173C9", razon_social: "ESCUELA KEMPER URGATE", regimen_fiscal: "601", codigo_postal: "26015", serie: "C", iva: 0.16 };
const receptor = { rfc: "URE180429TM6", razon_social: "UNIVERSIDAD ROBOTICA ESPAÑOLA", regimen_fiscal: "601", codigo_postal: "86991", uso_cfdi: "G03", correo: null };

test("factura de venta: precios con IVA incluido → sin IVA por concepto, total igual a la venta", () => {
  const r = armarFacturaVenta({ emisor, receptor, formaPago: "efectivo", lineas: [
    { descripcion: "Coca 600", unidad: "pieza", cantidad: 3, monto: 54 },
    { descripcion: "Queso", unidad: "kg", cantidad: 0.5, monto: 116 },
  ] });
  assert.equal(r.totalVenta, 170);
  assert.equal(r.total, 170);
  assert.equal(r.retencion, false);
  const items = r.cuerpo.Items as Array<Record<string, unknown>>;
  assert.equal(items[0].ProductCode, "01010101");
  assert.equal(items[0].UnitCode, "H87");
  assert.equal(items[1].UnitCode, "KGM");
  assert.equal(items[0].Subtotal, 46.55);
  assert.equal(r.cuerpo.PaymentForm, "01");
  assert.equal(r.cuerpo.PaymentMethod, "PUE");
  assert.equal(r.cuerpo.Serie, "C");
  assert.equal((r.cuerpo.Receiver as Record<string, unknown>).Rfc, "URE180429TM6");
});

test("factura de venta: RESICO persona física a persona moral retiene ISR", () => {
  const r = armarFacturaVenta({ emisor: { ...emisor, rfc: "XOJI740919U48", regimen_fiscal: "626" }, receptor, formaPago: "tarjeta", tarjeta: "credito", lineas: [{ descripcion: "Servicio", unidad: "servicio", cantidad: 1, monto: 116 }] });
  assert.equal(r.retencion, true);
  assert.equal(r.total, 114.75); // 100 + 16 − 1.25
  assert.equal(r.cuerpo.PaymentForm, "04");
  assert.equal((r.cuerpo.Items as Array<Record<string, unknown>>)[0].UnitCode, "E48");
});

test("factura de venta: sin precio o vacía no se arma", () => {
  assert.throws(() => armarFacturaVenta({ emisor, receptor, formaPago: "efectivo", lineas: [{ descripcion: "X", unidad: "pz", cantidad: 1, monto: null }] }), /venta_sin_precio/);
  assert.throws(() => armarFacturaVenta({ emisor, receptor, formaPago: "efectivo", lineas: [] }), /sin_conceptos/);
});

test("formas de pago del SAT y unidades", () => {
  assert.equal(formaSat("efectivo"), "01");
  assert.equal(formaSat("transferencia"), "03");
  assert.equal(formaSat("tarjeta"), "28");
  assert.equal(formaSat("tarjeta", "credito"), "04");
  assert.equal(formaSat("mercadopago"), "31");
  assert.equal(claveUnidad("Litros").clave, "LTR");
  assert.equal(claveUnidad("bolsa").clave, "H87");
});

test("revisarVenta: pagada, una forma, del mes y con precio", () => {
  const ahora = new Date("2026-12-14T18:00:00Z");
  const m = (x: Partial<{ forma_pago: "efectivo" | "tarjeta" | null; created_at: string; monto: number | null }>) => ({ forma_pago: "efectivo" as const, created_at: "2026-12-10T18:00:00Z", monto: 10, ...x });
  assert.deepEqual(revisarVenta([m({}), m({})], ahora), { ok: true, formaPago: "efectivo" });
  assert.deepEqual(revisarVenta([], ahora), { ok: false, codigo: "venta_no_encontrada" });
  assert.deepEqual(revisarVenta([m({ forma_pago: null })], ahora), { ok: false, codigo: "venta_no_pagada" });
  assert.deepEqual(revisarVenta([m({}), m({ forma_pago: "tarjeta" })], ahora), { ok: false, codigo: "venta_formas_mixtas" });
  assert.deepEqual(revisarVenta([m({ created_at: "2026-11-30T18:00:00Z" })], ahora), { ok: false, codigo: "fuera_de_mes" });
  // 1 de diciembre a las 00:30 de México sigue siendo diciembre aunque en UTC sea 06:30.
  assert.equal(revisarVenta([m({ created_at: "2026-12-01T06:30:00Z" })], ahora).ok, true);
  assert.deepEqual(revisarVenta([m({ monto: null })], ahora), { ok: false, codigo: "venta_sin_precio" });
});

test("validarReceptor y ajustes", () => {
  assert.equal(validarReceptor({ ...receptor, rfc: "ure180429tm6" }).ok, true);
  assert.deepEqual(validarReceptor({ ...receptor, rfc: "XAXX010101000", regimen_fiscal: "616" }), { ok: false, codigo: "rfc_generico" });
  assert.deepEqual(validarReceptor({ ...receptor, codigo_postal: "123" }), { ok: false, codigo: "cp_invalido" });
  assert.deepEqual(limpiarAjustes({ serie: "a1", iva: "0.08" }), { ok: true, serie: "A1", iva: 0.08 });
  assert.deepEqual(limpiarAjustes({ iva: 0.1 }), { ok: false, codigo: "tasa_invalida" });
  assert.equal(limpiarUsuarioFacturama("mi usuario"), null);
  assert.equal(limpiarUsuarioFacturama("negocio_1"), "negocio_1");
  assert.equal(limpiarClaveFacturama("abc"), null);
  assert.match(mensajeFactura("facturama_400"), /Facturama/);
});

test("perfilDeFacturama lee el perfil a la defensiva", () => {
  assert.deepEqual(perfilDeFacturama({ Rfc: "eku9003173c9", TaxName: "Escuela Kemper Urgate", FiscalRegime: "601 - General de Ley Personas Morales", TaxAddress: { ZipCode: "26015" } }),
    { rfc: "EKU9003173C9", razon_social: "ESCUELA KEMPER URGATE", regimen_fiscal: "601", codigo_postal: "26015" });
  assert.equal(perfilDeFacturama({ Rfc: "EKU9003173C9", TaxName: "X", FiscalRegime: "601" }), null);
  assert.equal(perfilDeFacturama(null), null);
});
