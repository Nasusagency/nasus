import assert from "node:assert/strict";
import { test } from "node:test";
import { leerCargoStripe, leerPagoMp, leerTransaccionPaypal } from "../lib/facturacion/cobros-proveedores";
import { aCuerpoFacturama } from "../lib/facturacion/cfdi";
import { faltantes } from "../lib/facturacion/motor";
import {
  baseDeTotal, buscarTimbrada, cercaDelCierre, complementoDePago, decidirCobro, entraEnGlobal, facturaDeCobro, facturaGlobal, formaPagoSat, leerCancelacion, mesAnterior, mesDe, notaDeCredito, rangoMes, yaFacturadoAMano,
  type Ajustes, type Cobro, type ItemGuardado,
} from "../lib/facturacion/reglas";
import { totalesDelMes } from "../lib/facturacion/reporte";
import { usoCompatible, usoSugerido } from "../lib/facturacion/validar";

// RFC inventados: ninguno es de una persona real.
const emisor = { rfc: "XAMA620210DQ5", razon_social: "EMISOR DE PRUEBA", regimen_fiscal: "626", codigo_postal: "44100", serie: "A" };
const fisica = { rfc: "GOMA800101AB1", razon_social: "ANA GOMEZ", regimen_fiscal: "612", codigo_postal: "44100", uso_cfdi: "G03" };
const moral = { rfc: "ABC010101AB1", razon_social: "ABC", regimen_fiscal: "601", codigo_postal: "44100", uso_cfdi: "G03" };
const aj: Ajustes = { auto: true, clave_membresia: "81112500", clave_servicios: null, clave_unidad: "E48", iva_tasa: 0.16, retencion: "revisar" };
const ahora = new Date("2026-12-20T18:00:00Z");
const cobro = (x: Partial<Cobro> = {}): Cobro => ({ id: "3f2a1b4c-0000-4000-8000-000000000001", origen: "membresia", concepto: "Membresía", monto: 1500, moneda: "MXN", forma_pago: "04", pagado_at: "2026-12-10T18:00:00Z", devuelto: 0, acreditado: 0, estado: "pendiente", motivo: null, comprobante_id: null, cliente_id: null, espacio_id: null, contact_id: null, ...x });

test("meses en hora de México", () => {
  assert.equal(mesDe("2027-01-01T05:59:00Z"), "2026-12");
  assert.equal(mesDe("2027-01-01T06:00:00Z"), "2027-01");
  assert.equal(mesAnterior("2027-01"), "2026-12");
  assert.deepEqual(rangoMes("2026-12"), { desde: "2026-12-01T06:00:00.000Z", hasta: "2027-01-01T06:00:00.000Z" });
  assert.equal(cercaDelCierre(new Date("2026-12-29T18:00:00Z")), true);
  assert.equal(cercaDelCierre(ahora), false);
});

test("qué hacer con cada cobro", () => {
  const d = (c: Partial<Cobro>, cli: typeof fisica | null = fisica, a = aj, t = ahora) => { const r = decidirCobro(cobro(c), cli, emisor, a, t); return "motivo" in r ? r.motivo : r.accion; };
  assert.equal(d({}), "facturar");
  assert.equal(d({}, null), "esperar");
  assert.equal(d({ devuelto: 1500 }), "devuelto");
  assert.equal(d({ devuelto: 100 }), "devolucion_parcial");
  assert.equal(d({ moneda: "USD" }), "otra_moneda");
  assert.equal(d({}, moral), "retencion");
  assert.equal(d({}, moral, { ...aj, retencion: "sin" }), "facturar");
  assert.equal(d({}, { ...fisica, rfc: "XEXX010101000" }), "extranjero");
  assert.equal(d({}, fisica, { ...aj, clave_membresia: null }), "falta_clave");
  assert.equal(d({ pagado_at: "2026-11-10T18:00:00Z" }), "mes_cerrado");
  // Pagado el 31 y facturado el 1: dentro de las 72 h.
  assert.equal(d({ pagado_at: "2026-11-30T18:00:00Z" }, fisica, aj, new Date("2026-12-01T18:00:00Z")), "facturar");
});

test("la factura de un cobro cuadra con lo cobrado; con retención baja 1.25 %", () => {
  for (const monto of [140, 235, 1500, 2500, 11600]) assert.equal(aCuerpoFacturama(facturaDeCobro(cobro({ monto }), fisica, emisor, aj, false)).totales.total, monto);
  for (let c = 100; c < 3000; c += 7) assert.ok(Math.abs(aCuerpoFacturama(facturaDeCobro(cobro({ monto: c / 10 }), fisica, emisor, aj, false)).totales.total - c / 10) <= 0.0100001);
  const r = aCuerpoFacturama(facturaDeCobro(cobro(), moral, emisor, aj, true)).totales;
  assert.equal(r.retenido, 16.16);
  assert.equal(r.total, 1483.84);
  assert.equal(aCuerpoFacturama(facturaDeCobro(cobro(), fisica, emisor, aj, true)).totales.retenido, 0, "a persona física nunca se retiene");
  assert.equal(baseDeTotal(1500, 0), 1500);
});

test("factura global: un concepto por cobro, público en general y sin colar otros meses", () => {
  const f = aCuerpoFacturama(facturaGlobal([cobro({ monto: 235, forma_pago: "31" }), cobro({ id: "3f2a1b4c-0000-4000-8000-000000000002", monto: 1500 })], "2026-12", emisor, aj));
  const c = f.cuerpo as Record<string, never> & { Items: unknown[]; Receiver: { Rfc: string }; GlobalInformation: { Months: string; Periodicity: string }; PaymentForm: string };
  assert.equal(c.Items.length, 2);
  assert.equal(c.Receiver.Rfc, "XAXX010101000");
  assert.deepEqual([c.GlobalInformation.Months, c.GlobalInformation.Periodicity, c.PaymentForm], ["12", "04", "04"]);
  assert.equal(f.totales.total, 1735);
  assert.equal(entraEnGlobal(cobro(), "2026-12"), true);
  assert.equal(entraEnGlobal(cobro(), "2026-11"), false);
  assert.equal(entraEnGlobal(cobro({ estado: "facturado" }), "2026-12"), false);
  assert.equal(entraEnGlobal(cobro({ estado: "revisar", motivo: "retencion" }), "2026-12"), false);
});

test("nota de crédito y complemento de pago salen de la factura original", () => {
  const items = aCuerpoFacturama(facturaDeCobro(cobro({ monto: 11600 }), fisica, emisor, aj, false)).cuerpo.Items as ItemGuardado[];
  const uuid = "3f2a1b4c-0000-4000-8000-0000000000aa";
  const nota = aCuerpoFacturama(notaDeCredito({ original: { uuid, total: 11600, items }, cliente: fisica, emisor, monto: 5800, formaPago: "03" }));
  assert.equal(nota.cuerpo.CfdiType, "E");
  assert.equal(nota.totales.total, 5800);
  assert.throws(() => notaDeCredito({ original: { uuid, total: 11600, items }, cliente: fisica, emisor, monto: 11601, formaPago: "03" }), /monto_invalido/);
  const p = { fecha: "2026-12-20", formaPago: "03", parcialidad: 2, saldoAnterior: 5800, monto: 1160 };
  const c = complementoDePago({ original: { uuid, serie: "A", folio: "1", total: 11600, items }, cliente: fisica, emisor, pago: p }) as { Complemento: { Payments: Array<{ RelatedDocuments: Array<{ ImpSaldoInsoluto: number; PartialityNumber: number; Taxes: Array<{ Base: number; Total: number }> }> }> } };
  const doc = c.Complemento.Payments[0].RelatedDocuments[0];
  assert.deepEqual([doc.ImpSaldoInsoluto, doc.PartialityNumber, doc.Taxes[0].Base, doc.Taxes[0].Total], [4640, 2, 1000, 160]);
  assert.throws(() => complementoDePago({ original: { uuid, serie: null, folio: null, total: 11600, items }, cliente: fisica, emisor, pago: { ...p, monto: 5801 } }), /pago_mayor_al_saldo/);
});

test("solo cuenta como cancelada si Facturama lo dice con todas sus letras", () => {
  assert.equal(leerCancelacion("canceled"), "cancelada");
  for (const x of ["requested", "", null, undefined, "cancel_requested", "no cancelable", "active"]) assert.equal(leerCancelacion(x), "en_proceso", String(x));
  assert.equal(leerCancelacion("rejected"), "rechazada");
});

test("tras un corte, «no se timbró» solo con una lista vacía", () => {
  assert.equal(buscarTimbrada([], "NAS-1").estado, "no_existe");
  assert.equal(buscarTimbrada(null, "NAS-1").estado, "no_se_sabe");
  assert.equal(buscarTimbrada([{ Id: "a", Uuid: "b", OrderNumber: "NAS-2" }], "NAS-1").estado, "no_se_sabe");
  assert.equal(buscarTimbrada([{ Id: "a", Uuid: "b", OrderNumber: "NAS-1" }], "NAS-1").estado, "timbrada");
});

test("un pago que parece de una factura hecha a mano se pregunta", () => {
  const hechas = [{ total: 1481.25, retenciones: 18.75, rfc: moral.rfc }];
  assert.equal(yaFacturadoAMano(cobro({ origen: "pago" }), null, hechas), true);
  assert.equal(yaFacturadoAMano(cobro({ origen: "pago", motivo: "confirmado" }), null, hechas), false);
  assert.equal(yaFacturadoAMano(cobro(), fisica, hechas), false, "una membresía de otro cliente con el mismo precio no cuenta");
  assert.equal(yaFacturadoAMano(cobro(), moral, hechas), true);
});

test("cobros de cada proveedor", () => {
  assert.equal(leerPagoMp({ id: 1, status: "pending", transaction_amount: 10, date_approved: "2026-12-01T00:00:00Z" }), null);
  assert.deepEqual([leerPagoMp({ id: 1234, status: "charged_back", transaction_amount: 235, date_approved: "2026-12-01T00:00:00Z" })?.devuelto], [235]);
  assert.equal(leerCargoStripe({ id: "ch_1", paid: true, status: "succeeded", amount: 23500, created: 1, livemode: false }), null, "un cargo de prueba no es ingreso");
  assert.equal(leerCargoStripe({ id: "ch_1", paid: true, status: "succeeded", amount: 23500, amount_refunded: 500, currency: "mxn", created: 1, livemode: true })?.devuelto, 5);
  const pp = (status: string, value: string) => leerTransaccionPaypal({ id: "T1", status, time: "2026-12-01T00:00:00Z", amount_with_breakdown: { gross_amount: { value, currency_code: "MXN" } } });
  assert.equal(pp("REFUNDED", "-235.00"), null);
  assert.equal(pp("REFUNDED", "235.00")?.devuelto, 235);
  assert.equal(pp("PARTIALLY_REFUNDED", "235.00")?.devueltoIncierto, true);
  assert.deepEqual([formaPagoSat("mercadopago", "credit_card"), formaPagoSat("stripe", "debit"), formaPagoSat("paypal", null), formaPagoSat("mercadopago", "account_money")], ["04", "28", "31", "31"]);
});

test("encender la automática exige todo configurado y producción", () => {
  assert.deepEqual(faltantes({ llaves: false, sandbox: true, emisor: false, aj: { clave_membresia: null } }), ["llaves", "emisor", "clave"]);
  assert.deepEqual(faltantes({ llaves: true, sandbox: true, emisor: true, aj }), ["produccion"]);
  assert.deepEqual(faltantes({ llaves: true, sandbox: false, emisor: true, aj }), []);
});

test("uso del CFDI: 616 y sueldos llevan S01", () => {
  assert.equal(usoCompatible("G03", "616", fisica.rfc), false);
  assert.equal(usoSugerido("616"), "S01");
  assert.equal(usoSugerido("612"), "G03");
});

test("reporte del mes: las notas restan, lo cancelado no cuenta y lo que está en proceso sí", () => {
  const f = (tipo: string, estado: string, subtotal: number) => ({ tipo, estado, subtotal, descuento: 0, iva_trasladado: subtotal * 0.16, retenciones: 0, total: subtotal * 1.16 });
  const t = totalesDelMes([f("I", "timbrada", 1000), f("I", "cancelando", 500), f("I", "cancelada", 9999), f("E", "timbrada", 200), f("P", "timbrada", 0)]);
  assert.deepEqual([t.facturas, t.base, t.baseNeta, t.ivaNeto], [2, 1500, 1300, 208]);
});

test("devolución parcial confirmada: se factura solo lo que quedó, individual o en la global", () => {
  const c = cobro({ devuelto: 340, motivo: "confirmado" });
  assert.equal(decidirCobro(c, fisica, emisor, aj, ahora).accion, "facturar");
  assert.equal(aCuerpoFacturama(facturaDeCobro(c, fisica, emisor, aj, false)).totales.total, 1160);
  assert.equal(entraEnGlobal(c, "2026-12"), true);
  assert.equal(aCuerpoFacturama(facturaGlobal([c], "2026-12", emisor, aj)).totales.total, 1160);
  assert.equal(entraEnGlobal({ ...c, motivo: null }, "2026-12"), false);
});
