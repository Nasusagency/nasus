import test from "node:test";
import assert from "node:assert/strict";
import { leerCfdi } from "@/lib/resultados/cfdi-xml";
import { categoriaPorNombre, categoriaValida, servicioDe } from "@/lib/resultados/categorias";
import { baseDe, estadoDe, explicar, ivaDelMes, mesesDelAnio, partidasDe, posibleDoble, vencidosDe, type CobroRes, type Datos, type FacturaRes, type Movimiento } from "@/lib/resultados/calculo";
import { leerCargoStripe, leerPagoMp, leerTransaccionPaypal } from "@/lib/facturacion/cobros-proveedores";
import { normalizarRecibo } from "@/lib/resultados/leer";
import { excelResultados } from "@/lib/resultados/excel";

const U = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const xml = (o: { tipo?: string; total?: string; extra?: string; moneda?: string; timbre?: boolean; imp?: string } = {}) => `\ufeff<?xml version="1.0" encoding="UTF-8"?><cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" Version="4.0" Fecha="2026-12-05T10:00:00" ${o.moneda ?? 'Moneda="MXN"'} SubTotal="1000.00" Total="${o.total ?? "1160.00"}" TipoDeComprobante="${o.tipo ?? "I"}" ${o.extra ?? 'MetodoPago="PUE"'}><cfdi:Emisor Rfc="GOO010101AB1" Nombre="GOOGLE &amp; COMPA&#209;IA" RegimenFiscal="601"/><cfdi:Receptor Rfc="XAMA620210DQ5" Nombre="PRUEBA"/><cfdi:Conceptos><cfdi:Concepto Descripcion="Workspace > Standard" Importe="1000"><cfdi:Impuestos><cfdi:Traslados><cfdi:Traslado Base="1000" Impuesto="002" Importe="160.00"/></cfdi:Traslados></cfdi:Impuestos></cfdi:Concepto></cfdi:Conceptos>${o.imp ?? '<cfdi:Impuestos TotalImpuestosTrasladados="160.00"><cfdi:Traslados><cfdi:Traslado Base="1000" Impuesto="002" TasaOCuota="0.160000" Importe="160.00"/></cfdi:Traslados></cfdi:Impuestos>'}${o.timbre === false ? "" : `<cfdi:Complemento><tfd:TimbreFiscalDigital UUID="${U.toUpperCase()}"/></cfdi:Complemento>`}</cfdi:Comprobante>`;

test("CFDI: montos, IVA una sola vez, folio y textos con entidades", () => {
  const r = leerCfdi(xml());
  assert.ok(r.ok);
  assert.deepEqual([r.cfdi.total, r.cfdi.iva, r.cfdi.retenido, r.cfdi.uuid, r.cfdi.fecha, r.cfdi.aCredito], [1160, 160, 0, U, "2026-12-05", false]);
  assert.equal(r.cfdi.emisor.nombre, "GOOGLE & COMPAÑIA"); assert.equal(r.cfdi.concepto, "Workspace > Standard");
});
test("CFDI: honorarios con retenciones, nota de crédito, dólares y crédito", () => {
  const h = leerCfdi(xml({ total: "953.33", imp: '<cfdi:Impuestos><cfdi:Retenciones><cfdi:Retencion Impuesto="001" Importe="100.00"/><cfdi:Retencion Impuesto="002" Importe="106.67"/></cfdi:Retenciones><cfdi:Traslados><cfdi:Traslado Impuesto="002" Importe="160.00"/></cfdi:Traslados></cfdi:Impuestos>' }));
  assert.ok(h.ok); assert.equal(baseDe({ total: h.cfdi.total, iva: h.cfdi.iva, retenido: h.cfdi.retenido }), 1000);
  const e = leerCfdi(xml({ tipo: "E" })); assert.ok(e.ok); assert.deepEqual([e.cfdi.total, e.cfdi.iva], [-1160, -160]);
  const d = leerCfdi(xml({ moneda: 'Moneda="USD" TipoCambio="18.5"' })); assert.ok(d.ok); assert.deepEqual([d.cfdi.total, d.cfdi.totalOriginal, d.cfdi.moneda], [21460, 1160, "USD"]);
  const c = leerCfdi(xml({ extra: 'MetodoPago="PPD"' })); assert.ok(c.ok && c.cfdi.aCredito);
});
test("CFDI: rechaza lo que no es un gasto o no es confiable", () => {
  const codigo = (t: string) => { const r = leerCfdi(t); return r.ok ? "ok" : r.codigo; };
  assert.deepEqual([codigo(xml({ tipo: "P" })), codigo(xml({ tipo: "N" })), codigo(xml({ tipo: "T" })), codigo(xml({ timbre: false })), codigo(xml({ moneda: 'Moneda="USD"' })), codigo("<html/>"), codigo(`<!DOCTYPE x [<!ENTITY a "b">]>${xml()}`)], ["complemento_pago", "nomina", "traslado", "sin_timbre", "moneda_sin_tc", "no_es_cfdi", "no_es_cfdi"]);
  assert.equal(codigo(`<!-- ${xml()} --><a/>`), "no_es_cfdi");
});

test("categorías: la suscripción personal no es la API, y la luz no es una comisión", () => {
  assert.equal(categoriaPorNombre("Anthropic, PBC", "Claude Pro subscription"), "herramientas"); assert.equal(categoriaPorNombre("Anthropic, PBC", "API credits"), "ia");
  assert.equal(categoriaPorNombre("Claude (suscripción)"), "herramientas"); assert.equal(categoriaPorNombre("Meta One"), "herramientas"); assert.equal(categoriaPorNombre("WoopSocial"), "herramientas");
  assert.equal(categoriaPorNombre("Google Operaciones de México", "Google Ads diciembre"), "publicidad"); assert.equal(categoriaPorNombre("Google Workspace (2 correos)"), "herramientas");
  assert.equal(categoriaPorNombre("COMISION FEDERAL DE ELECTRICIDAD"), "oficina"); assert.equal(categoriaPorNombre("Meta Platforms Ireland Limited"), "publicidad"); assert.equal(categoriaPorNombre("Ferretería López"), null); assert.equal(categoriaPorNombre("Imprenta Sol", "Tarjetas"), null); assert.equal(categoriaPorNombre("Izzi Telecom"), "oficina"); assert.equal(servicioDe("publicidad", "Metálicos del Norte"), null);
  assert.equal(servicioDe("herramientas", "Claude (suscripción)"), null); assert.equal(servicioDe("ia", "Anthropic PBC"), "ia:anthropic"); assert.equal(servicioDe("herramientas", "Google Workspace"), null);
  assert.ok(categoriaValida("ia", "gasto") && !categoriaValida("ia", "ingreso") && !categoriaValida("membresias", "gasto") && !categoriaValida("x", "gasto"));
});

const cobro = (o: Partial<CobroRes>): CobroRes => ({ id: "c", origen: "membresia", proveedor: "stripe", concepto: "Plan", monto: 1160, devuelto: 0, moneda: "MXN", comision: null, pagado_at: "2026-12-10T18:00:00Z", estado: "facturado", motivo: null, ...o });
const mov = (o: Partial<Movimiento>): Movimiento => ({ id: Math.random().toString(), tipo: "gasto", estado: "confirmado", origen: "manual", fecha: "2026-12-05", tercero: "X", concepto: null, categoria: "herramientas", total: 100, iva: 0, retenido: 0, moneda: "MXN", total_original: null, a_credito: false, uuid_sat: null, recurrente_id: null, periodo: null, ...o });
const fac = (o: Partial<FacturaRes>): FacturaRes => ({ id: "f", tipo: "I", origen: "manual", metodo_pago: "PUE", subtotal: 1000, descuento: 0, retenciones: 0, total: 1160, timbrada_at: "2026-12-08T18:00:00Z", relacionado_id: null, fecha_pago: null, cliente: "ACME", ...o });
const datos = (o: Partial<Datos>): Datos => ({ cobros: [], facturas: [], movimientos: [], anuncios: [], consumo: [], ivaTasa: 0.16, tcUsd: null, desde: "2026-01", ...o });
const mes = (d: Datos, m = "2026-12") => estadoDe(partidasDe(d).partidas, [m]);

test("ingresos sin IVA, netos de devoluciones y en el mes de México", () => {
  const d = datos({ cobros: [cobro({}), cobro({ id: "b", devuelto: 580 }), cobro({ id: "x", devuelto: 1160 }), cobro({ id: "n", pagado_at: "2027-01-01T05:30:00Z", origen: "manual" }), cobro({ id: "u", moneda: "USD" })] });
  assert.deepEqual(mes(d).porCategoria, { membresias: 1500, proyectos: 1000 }); assert.equal(partidasDe(d).avisos.length, 1);
});
test("facturas a mano: cuentan sin repetir el cobro, los pagos parciales por su parte y las notas restan", () => {
  assert.equal(mes(datos({ facturas: [fac({})] })).ingresos, 1000);
  assert.equal(mes(datos({ facturas: [fac({})], cobros: [cobro({ origen: "manual", motivo: "quitado_a_mano", estado: "excluido" })] })).ingresos, 1000);
  assert.equal(mes(datos({ facturas: [fac({})], cobros: [cobro({})] })).ingresos, 2000);
  const ppd = fac({ id: "o", metodo_pago: "PPD", timbrada_at: "2026-10-01T18:00:00Z" });
  assert.equal(mes(datos({ facturas: [ppd] })).ingresos, 0);
  assert.equal(mes(datos({ facturas: [ppd, fac({ id: "p", tipo: "P", origen: "complemento", total: 580, subtotal: 0, relacionado_id: "o", fecha_pago: "2026-12-30", timbrada_at: "2027-01-02T18:00:00Z" })] })).ingresos, 500);
  assert.equal(mes(datos({ facturas: [fac({}), fac({ id: "e", tipo: "E", origen: "nota_credito", relacionado_id: "f", subtotal: 200, total: 232 })] })).ingresos, 800);
});
test("gastos: solo confirmados; con factura sin IVA y sin factura completos", () => {
  const e = mes(datos({ movimientos: [mov({ total: 1160, iva: 160, uuid_sat: U }), mov({ total: 500 }), mov({ estado: "por_confirmar" }), mov({ estado: "descartado" }), mov({ categoria: "inventada", total: 10 }), mov({ tipo: "ingreso", categoria: "proyectos", total: 5800, iva: 800 })] }));
  assert.deepEqual([e.ingresos, e.gastos, e.utilidad, e.margen], [5000, 1510, 3490, 70]); assert.equal(e.porCategoria.otros, 10);
});
test("estimados: se suman hasta que hay recibo real de ese proveedor", () => {
  const base = datos({ tcUsd: 20, anuncios: [{ platform: "google", currency: "MXN", spend: 300, metric_date: "2026-12-01" }, { platform: "meta", currency: "MXN", spend: 200, metric_date: "2026-12-02" }], consumo: [{ mes: "2026-12", provider: "anthropic", model: "claude-haiku-5-5", input: 10_000_000, output: 0, cache_read: 0, cache_write: 0 }], cobros: [cobro({ comision: 50 })] });
  const e = mes(base); assert.deepEqual([e.porCategoria.publicidad, e.porCategoria.ia, e.porCategoria.comisiones, e.estimado], [500, 20, 50, true]);
  assert.equal(mes({ ...base, movimientos: [mov({ categoria: "publicidad", tercero: "Google Operaciones de México", total: 348, iva: 48 })] }).porCategoria.publicidad, 500);
  const viejo = { ...base, movimientos: [mov({ categoria: "publicidad", tercero: "Google", fecha: "2026-11-05", total: 90 })] };
  assert.equal(mes(viejo).porCategoria.publicidad, 200); assert.match(partidasDe(viejo).avisos[0].texto, /No hay recibo de Google Ads/);
  assert.equal(mes({ ...base, movimientos: [mov({ tercero: "Claude (suscripción)", total: 400 })] }).porCategoria.ia, 20);
  const sin = { ...base, tcUsd: null }; assert.equal(mes(sin).porCategoria.ia, undefined); assert.match(partidasDe(sin).avisos[0].texto, /US\$1\.00/);
});
test("lectura en palabras: gana, pierde, vacío y qué cambió", () => {
  const d = datos({ cobros: [cobro({ monto: 11600 }), cobro({ id: "n", monto: 5800, pagado_at: "2026-11-10T18:00:00Z" })], movimientos: [mov({ total: 2000 }), mov({ total: 2000, fecha: "2026-11-05" })] }), p = partidasDe(d).partidas;
  const t = explicar("2026-12", estadoDe(p, ["2026-12"]), estadoDe(p, ["2026-11"]), false).join(" ");
  assert.match(t, /Ganaste \$8,000\.00/); assert.match(t, /te quedan \$80/); assert.match(t, /\$5,000\.00 más que en noviembre\. Lo que más cambió: Membresías de Nasus Assistant \(subió \$5,000\.00\)/);
  const solo = estadoDe(partidasDe(datos({ movimientos: [mov({ total: 900 })] })).partidas, ["2026-12"]), nada = estadoDe([], ["2026-11"]);
  assert.match(explicar("2026-12", solo, nada, true).join(" "), /Vas perdiendo \$900\.00.*necesitas vender \$900\.00/);
  assert.deepEqual(explicar("2026-11", nada, nada, false), ["Todavía no hay movimientos en noviembre 2026."]);
  assert.equal(mesesDelAnio("2026-03").join(), "2026-01,2026-02,2026-03");
  assert.deepEqual(ivaDelMes(d, "2026-12"), { cobrado: 1600, pagado: 0 });
});
test("posibles dobles: recibo real contra gasto fijo, y dos facturas distintas no lo son", () => {
  const f = mov({ id: "fijo", origen: "fijo", tercero: "WoopSocial", total: 350, fecha: "2026-12-01" });
  assert.equal(posibleDoble(mov({ id: "a", tercero: "Woopsocial Inc.", total: 362.4, estado: "por_confirmar", fecha: "2026-12-20" }), [f], [])?.id, "fijo");
  assert.equal(posibleDoble(mov({ id: "a", tercero: "Woopsocial", total: 362.4, fecha: "2026-11-20" }), [f], []), null);
  assert.equal(posibleDoble(mov({ id: "a", uuid_sat: U }), [mov({ id: "b", uuid_sat: U.replace("a", "b") })], []), null);
  assert.match(posibleDoble(mov({ tipo: "ingreso", total: 1160, fecha: "2026-12-12" }), [], [cobro({})])!.texto, /Ya hay un cobro/);
});
test("gastos fijos: solo días que ya llegaron, fin de mes corto y baja", () => {
  const hoy = new Date("2026-03-10T18:00:00Z");
  assert.deepEqual(vencidosDe({ dia: 31, desde: "2026-01", hasta: null }, hoy).map((x) => x.fecha), ["2026-01-31", "2026-02-28"]);
  assert.deepEqual(vencidosDe({ dia: 5, desde: "2026-01", hasta: "2026-02" }, hoy).map((x) => x.periodo), ["2026-01", "2026-02"]);
  assert.deepEqual(vencidosDe({ dia: 5, desde: "2026-03", hasta: "2026-02" }, hoy), []);
});
test("comisiones de cada proveedor", () => {
  assert.equal(leerPagoMp({ id: 1, status: "approved", transaction_amount: 235, date_approved: "2026-12-01T00:00:00Z", fee_details: [{ amount: 9.51, fee_payer: "collector" }, { amount: 5, fee_payer: "payer" }] })?.comision, 9.51);
  assert.equal(leerTransaccionPaypal({ id: "x", status: "COMPLETED", time: "2026-12-01T00:00:00Z", amount_with_breakdown: { gross_amount: { value: "235", currency_code: "MXN" }, fee_amount: { value: "-13.28" } } })?.comision, 13.28);
  assert.equal(leerCargoStripe({ id: "ch", paid: true, status: "succeeded", amount: 23500, currency: "mxn", created: 1, balance_transaction: { fee: 1194, currency: "mxn" } })?.comision, 11.94);
  assert.equal(leerCargoStripe({ id: "ch", paid: true, status: "succeeded", amount: 23500, currency: "mxn", created: 1, balance_transaction: "txn_1" })?.comision, undefined);
});
test("lectura de la IA: se valida todo y sin folio fiscal no hay IVA", () => {
  const r = { es_recibo: true, proveedor: " Oxxo\nGas ", concepto: "Gasolina", fecha: "2026-12-40", moneda: "mxn", total: 500, iva: 60, folio_fiscal: "", categoria: "transporte" };
  assert.deepEqual(normalizarRecibo(r, "2026-12-21"), { proveedor: "Oxxo Gas", concepto: "Gasolina", fecha: null, moneda: "MXN", total: 500, iva: 0, uuid: null, categoria: "transporte" });
  assert.equal(normalizarRecibo({ ...r, folio_fiscal: U }, "2026-12-21")?.iva, 60);
  assert.equal(normalizarRecibo({ ...r, es_recibo: false }, "2026-12-21"), null); assert.equal(normalizarRecibo({ ...r, total: -5 }, "2026-12-21"), null);
  assert.equal(normalizarRecibo({ ...r, categoria: "membresias" }, "2026-12-21")?.categoria, "otros");
});
test("Excel del mes", () => { assert.equal(String.fromCharCode(...excelResultados(datos({ cobros: [cobro({})], movimientos: [mov({})] }), "2026-12", true).slice(0, 2)), "PK"); });
