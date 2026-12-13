import test from "node:test";
import assert from "node:assert/strict";
import { regimenCompatible, tipoDeRfc } from "../lib/facturacion/validar";
import { aCentavos, calcularTotales, precioSinIva } from "../lib/facturacion/calculo";
import { aCuerpoFacturama, validarFactura, type FacturaEntrada } from "../lib/facturacion/cfdi";

test("RFC: tipo de persona, fecha real y genéricos", () => {
  assert.equal(tipoDeRfc("EKU9003173C9"), "moral"); // RFC de pruebas del SAT
  assert.equal(tipoDeRfc("XAXX010101000"), "generico");
  assert.equal(tipoDeRfc("ABCD850229XX1"), null); // 29-feb-1985 no existe
  assert.equal(tipoDeRfc("ABCD880229XX1"), "fisica");
  assert.equal(tipoDeRfc("hola"), null);
  assert.equal(regimenCompatible("601", "EKU9003173C9"), true);
  assert.equal(regimenCompatible("612", "EKU9003173C9"), false);
  assert.equal(regimenCompatible("612", "ABCD880229XX1"), true);
});

test("cálculo: centavos enteros y redondeo por concepto", () => {
  assert.equal(aCentavos(0.1 + 0.2), 30);
  assert.equal(aCentavos(1.005), 101);
  const t = calcularTotales([{ cantidad: 1, precioUnitario: 100, objetoImp: "02", traslados: [{ impuesto: "IVA", tasa: 0.16 }] }]);
  assert.equal(t.subtotal, 100); assert.equal(t.trasladado, 16); assert.equal(t.total, 116);
  // 3 conceptos de 0.33: el IVA se redondea por concepto (0.05 c/u = 0.15), no sobre la suma (0.16)
  const u = calcularTotales(Array.from({ length: 3 }, () => ({ cantidad: 1, precioUnitario: 0.33, objetoImp: "02" as const, traslados: [{ impuesto: "IVA" as const, tasa: 0.16 }] })));
  assert.equal(u.trasladado, 0.15);
  assert.equal(u.total, 1.14);
  assert.equal(u.desglose.length, 1); assert.equal(u.desglose[0].base, 0.99);
});

test("cálculo: retenciones, descuento y no objeto de impuesto", () => {
  const t = calcularTotales([{ cantidad: 2, precioUnitario: 1000, descuento: 200, objetoImp: "02", traslados: [{ impuesto: "IVA", tasa: 0.16 }], retenciones: [{ impuesto: "ISR", tasa: 0.1 }, { impuesto: "IVA", tasa: 0.106667 }] }]);
  assert.equal(t.subtotal, 2000); assert.equal(t.descuento, 200);
  assert.equal(t.trasladado, 288); assert.equal(t.retenido, 180 + 192);
  assert.equal(t.total, 1800 + 288 - 372);
  const n = calcularTotales([{ cantidad: 1, precioUnitario: 500, objetoImp: "01", traslados: [{ impuesto: "IVA", tasa: 0.16 }] }]);
  assert.equal(n.trasladado, 0); assert.equal(n.total, 500);
  assert.throws(() => calcularTotales([]), /sin_conceptos/);
  assert.throws(() => calcularTotales([{ cantidad: 1, precioUnitario: 10, descuento: 20, objetoImp: "01" }]), /descuento_invalido/);
});

test("precios del Assistant (con IVA incluido) a precio sin IVA", () => {
  assert.equal(precioSinIva(1500), 1293.1);
  assert.equal(precioSinIva(2500), 2155.17);
  const t = calcularTotales([{ cantidad: 1, precioUnitario: precioSinIva(1500), objetoImp: "02", traslados: [{ impuesto: "IVA", tasa: 0.16 }] }]);
  assert.equal(t.total, 1500); // 1293.10 + 206.90
});

const BASE: FacturaEntrada = {
  emisor: { rfc: "EKU9003173C9", razonSocial: "ESCUELA KEMPER URGATE", regimenFiscal: "601", codigoPostal: "78116" },
  receptor: { rfc: "URE180429TM6", razonSocial: "UNIVERSIDAD ROBOTICA ESPAÑOLA", regimenFiscal: "601", codigoPostal: "65000", usoCfdi: "G03" },
  conceptos: [{ claveProdServ: "81112500", claveUnidad: "E48", unidad: "Servicio", descripcion: "Suscripción mensual Nasus Assistant Pro", cantidad: 1, precioUnitario: 1293.1, objetoImp: "02", traslados: [{ impuesto: "IVA", tasa: 0.16 }] }],
  formaPago: "04", metodoPago: "PUE",
};

test("factura válida produce el cuerpo de Facturama con totales", () => {
  assert.deepEqual(validarFactura(BASE), []);
  const { cuerpo, totales } = aCuerpoFacturama(BASE);
  assert.equal(totales.total, 1500);
  assert.equal(cuerpo.CfdiType, "I"); assert.equal(cuerpo.ExpeditionPlace, "78116");
  const items = cuerpo.Items as Record<string, unknown>[];
  assert.equal(items[0].Total, 1500);
  assert.equal((items[0].Taxes as { Total: number }[])[0].Total, 206.9);
  assert.equal("Discount" in items[0], false); // sin undefined en el JSON
  assert.equal((cuerpo.Receiver as { TaxZipCode: string }).TaxZipCode, "65000");
});

test("factura inválida no se arma", () => {
  assert.equal(validarFactura({ ...BASE, metodoPago: "PPD", formaPago: "03" })[0].codigo, "ppd_requiere_99");
  assert.equal(validarFactura({ ...BASE, metodoPago: "PUE", formaPago: "99" })[0].codigo, "pue_no_admite_99");
  assert.equal(validarFactura({ ...BASE, emisor: { ...BASE.emisor, rfc: "XAXX010101000" } })[0].codigo, "rfc_invalido");
  assert.equal(validarFactura({ ...BASE, receptor: { ...BASE.receptor, usoCfdi: "ZZZ" } })[0].codigo, "uso_invalido");
  assert.throws(() => aCuerpoFacturama({ ...BASE, conceptos: [] }), /factura_invalida:sin_conceptos/);
  assert.throws(() => aCuerpoFacturama({ ...BASE, conceptos: [{ ...BASE.conceptos[0], claveProdServ: "12" }] }), /clave_invalida/);
});

import { aplicaRetencionResico, armarFactura, limpiarCliente, limpiarEmisor, limpiarProducto } from "../lib/facturacion/armar";

const EMISOR_RESICO = { rfc: "ABCD880229XX1", razon_social: "PERSONA DE PRUEBA", regimen_fiscal: "626", codigo_postal: "44100", serie: "A" };
const CLIENTE_MORAL = { rfc: "EKU9003173C9", razon_social: "ESCUELA KEMPER URGATE", regimen_fiscal: "601", codigo_postal: "78116", uso_cfdi: "G03" };
const PRODUCTO = { id: "p1", descripcion: "Desarrollo de software", clave_prod_serv: "81112500", clave_unidad: "E48", precio_sin_iva: 10000, objeto_imp: "02", iva_tasa: 0.16 };

test("armar: RESICO persona física a persona moral retiene 1.25 % de ISR", () => {
  assert.equal(aplicaRetencionResico(EMISOR_RESICO, CLIENTE_MORAL), true);
  assert.equal(aplicaRetencionResico(EMISOR_RESICO, { rfc: "ABCD880229XX1" }), false);
  const f = armarFactura({ emisor: EMISOR_RESICO, cliente: CLIENTE_MORAL, productos: [PRODUCTO], lineas: [{ productoId: "p1", cantidad: 1 }], formaPago: "03", metodoPago: "PUE" });
  assert.deepEqual(validarFactura(f), []);
  const { totales } = aCuerpoFacturama(f);
  assert.equal(totales.trasladado, 1600); assert.equal(totales.retenido, 125); assert.equal(totales.total, 11475);
  const sin = armarFactura({ emisor: EMISOR_RESICO, cliente: CLIENTE_MORAL, productos: [PRODUCTO], lineas: [{ productoId: "p1", cantidad: 1 }], formaPago: "03", metodoPago: "PUE", retenerIsr: false });
  assert.equal(aCuerpoFacturama(sin).totales.total, 11600);
  assert.throws(() => armarFactura({ emisor: EMISOR_RESICO, cliente: CLIENTE_MORAL, productos: [PRODUCTO], lineas: [{ productoId: "otro", cantidad: 1 }], formaPago: "03", metodoPago: "PUE" }), /producto_no_encontrado/);
});

test("formularios: limpian y rechazan datos fiscales inválidos", () => {
  const e = limpiarEmisor({ rfc: " abcd880229xx1 ", razon_social: "persona de prueba", regimen_fiscal: "626", codigo_postal: "44100", serie: "a" });
  assert.ok(e.ok && e.v.rfc === "ABCD880229XX1" && e.v.razon_social === "PERSONA DE PRUEBA" && e.v.serie === "A");
  assert.deepEqual(limpiarEmisor({ rfc: "XAXX010101000", razon_social: "X", regimen_fiscal: "616", codigo_postal: "44100" }), { ok: false, codigo: "rfc_invalido" });
  assert.deepEqual(limpiarEmisor({ rfc: "EKU9003173C9", razon_social: "X", regimen_fiscal: "612", codigo_postal: "44100" }), { ok: false, codigo: "regimen_no_compatible" });
  assert.deepEqual(limpiarCliente({ ...CLIENTE_MORAL, uso_cfdi: "ZZZ" }), { ok: false, codigo: "uso_invalido" });
  assert.deepEqual(limpiarCliente({ ...CLIENTE_MORAL, correo: "no-es-correo" }), { ok: false, codigo: "correo_invalido" });
  const p = limpiarProducto({ descripcion: "Servicio", clave_prod_serv: "81112500", clave_unidad: "e48", precio_sin_iva: "1293.1" });
  assert.ok(p.ok && p.v.clave_unidad === "E48" && p.v.iva_tasa === 0.16 && p.v.precio_sin_iva === 1293.1);
  assert.deepEqual(limpiarProducto({ descripcion: "S", clave_prod_serv: "123", clave_unidad: "E48", precio_sin_iva: 1 }), { ok: false, codigo: "clave_invalida" });
  assert.deepEqual(limpiarProducto({ descripcion: "S", clave_prod_serv: "81112500", clave_unidad: "E48", precio_sin_iva: 1, iva_tasa: 0.2 }), { ok: false, codigo: "tasa_invalida" });
});

test("público en general: exige 616/S01/CP del emisor y agrega GlobalInformation mensual (hora de México)", () => {
  const f: FacturaEntrada = {
    emisor: { rfc: "EKU9003173C9", razonSocial: "ESCUELA KEMPER URGATE", regimenFiscal: "601", codigoPostal: "42501" },
    receptor: { rfc: "XAXX010101000", razonSocial: "PUBLICO EN GENERAL", regimenFiscal: "616", codigoPostal: "42501", usoCfdi: "S01" },
    conceptos: [{ claveProdServ: "81112500", claveUnidad: "E48", descripcion: "Servicio", cantidad: 1, precioUnitario: 100, objetoImp: "02", traslados: [{ impuesto: "IVA", tasa: 0.16 }] }],
    formaPago: "03", metodoPago: "PUE", fecha: new Date("2027-01-01T03:00:00Z"), // 31-dic-2026 en México
  };
  const { cuerpo } = aCuerpoFacturama(f);
  assert.deepEqual(cuerpo.GlobalInformation, { Periodicity: "04", Months: "12", Year: 2026 });
  const mal = validarFactura({ ...f, receptor: { ...f.receptor, codigoPostal: "44100", usoCfdi: "G03" } }).map((e) => e.codigo);
  assert.ok(mal.includes("publico_cp_del_emisor") && mal.includes("publico_requiere_s01"));
  const otro = aCuerpoFacturama({ ...f, receptor: { ...f.receptor, rfc: "XAXX010101000", razonSocial: "JUAN PEREZ" } }).cuerpo;
  assert.equal(otro.GlobalInformation, undefined);
});
