import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { armarFacturaVenta, armarGlobalNegocio, ordenNegocio, ventasParaGlobal, type EmisorNegocio, type MovDeMes } from "../lib/asistente/factura-venta";
import { codigoVenta, ventaDeCodigo } from "../lib/asistente/factura-enlace";
import { ticketTexto } from "../lib/asistente/caja";

const emisor: EmisorNegocio = { rfc: "EKU9003173C9", razon_social: "ESCUELA KEMPER URGATE", regimen_fiscal: "601", codigo_postal: "26015", serie: null, iva: 0.16 };
const mov = (o: Partial<MovDeMes>): MovDeMes => ({ venta_id: "a", folio: 1, monto: 116, forma_pago: "efectivo", iva: null, caja: true, ...o });

test("global: solo ventas de caja pagadas y con precio; lo demás se cuenta aparte, nunca se calla", () => {
  const r = ventasParaGlobal([
    mov({}), mov({ monto: 50, iva: 0 }),
    mov({ venta_id: "b", folio: 2, forma_pago: null, monto: 80 }),
    mov({ venta_id: "c", folio: 3, monto: null }),
    mov({ venta_id: null, caja: false, monto: 20 }),
  ], 0.16);
  assert.equal(r.ventas.length, 1);
  assert.deepEqual(r.ventas[0].porTasa, { "0.16": 116, "0": 50 });
  assert.deepEqual(r.fuera, { ventas: 3, monto: 100 });
});

test("global: un concepto por venta y tasa, público en general, total = lo cobrado", () => {
  const g = armarGlobalNegocio([
    { ventaId: "11111111-1111-4111-8111-111111111111", folio: 7, forma: "efectivo", porTasa: { 0.16: 116, 0: 50 } },
    { ventaId: "22222222-2222-4222-8222-222222222222", folio: null, forma: "tarjeta", porTasa: { 0.16: 33.33 } },
  ], "2026-11", emisor, "AST-X");
  assert.equal(g.total, 199.33);
  assert.equal(g.formaPago, "01");
  const c = g.cuerpo as { Items: Array<Record<string, unknown>>; Receiver: Record<string, unknown>; GlobalInformation: Record<string, unknown> };
  assert.equal(c.Items.length, 3);
  assert.equal(c.Receiver.Rfc, "XAXX010101000");
  assert.equal(c.GlobalInformation.Months, "11");
  assert.equal(c.GlobalInformation.Periodicity, "04");
  assert.throws(() => armarGlobalNegocio([], "2026-11", emisor));
});

test("factura: cada producto puede llevar su IVA y su clave del SAT", () => {
  const r = armarFacturaVenta({ emisor, receptor: { rfc: "URE180429TM6", razon_social: "UNIVERSIDAD ROBOTICA ESPAÑOLA", regimen_fiscal: "601", codigo_postal: "86991", uso_cfdi: "G03", correo: null }, formaPago: "efectivo", orden: "AST-1",
    lineas: [{ descripcion: "Huevo", unidad: "kg", cantidad: 1, monto: 50, iva: 0, claveSat: "50131609" }, { descripcion: "Refresco", unidad: "pieza", cantidad: 1, monto: 11.6 }] });
  assert.equal(r.total, 61.6);
  const items = r.cuerpo.Items as Array<Record<string, unknown>>;
  assert.equal(items[0].ProductCode, "50131609");
  assert.equal(items[0].Subtotal, 50);
  assert.equal(items[1].Subtotal, 10);
});

test("enlace del ticket: firmado, no se puede adivinar ni alterar", () => {
  process.env.ADMIN_JWT_SECRET = "prueba";
  const id = "3f2504e0-4f89-41d3-9a0c-0305e82c3301", c = codigoVenta(id) as string;
  assert.match(c, /^[0-9a-f]{52}$/);
  assert.equal(ventaDeCodigo(c), id);
  assert.equal(ventaDeCodigo(c.replace(/^3/, "4")), null);
  assert.equal(ventaDeCodigo(`${c.slice(0, 51)}${c[51] === "0" ? "1" : "0"}`), null);
  assert.equal(ventaDeCodigo(id), null);
  assert.match(ordenNegocio(id), /^AST-[0-9A-F]{16}$/);
});

test("ticket: el enlace de factura solo aparece si el negocio factura", () => {
  const lineas = [{ nombre: "Pan", unidad: "pieza", cantidad: 1, precio: 10 }], v = { total: 10, forma: "contado" as const, abono: null, cliente: null, formaPago: "efectivo" as const };
  assert.ok(!ticketTexto("X", lineas, v, "hoy").includes("factura"));
  assert.ok(ticketTexto("X", lineas, { ...v, enlaceFactura: "https://nasus.mx/f/v/abc" }, "hoy").includes("https://nasus.mx/f/v/abc"));
});

test("lo que manda el cliente no enciende «siempre» ni pisa al negocio, y la global aparta antes de timbrar", () => {
  const e = fs.readFileSync("lib/asistente/factura-enlace.ts", "utf8"), a = fs.readFileSync("lib/asistente/facturas-auto.ts", "utf8");
  assert.match(e, /origen === "cliente"[\s\S]{0,200}ignoreDuplicates: true/);
  const g = a.slice(a.indexOf("export async function globalDeNegocio"));
  assert.ok(g.indexOf("asistente_facturas_ventas") < g.indexOf("await timbrarFila"));
  const sql = fs.readFileSync("supabase/migrations/0094_asistente_facturas_auto.sql", "utf8");
  assert.match(sql, /unique \(espacio_id, venta_id, produccion\)/);
  for (const t of ["asistente_fiscales", "asistente_facturas_ventas"]) assert.match(sql, new RegExp(`alter table public\\.${t} enable row level security`));
});
