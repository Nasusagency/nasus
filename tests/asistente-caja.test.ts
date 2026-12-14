import { test } from "node:test";
import assert from "node:assert/strict";
import { buscarPorCodigo, pagoCubreCobro, catalogoCaja, clientesCaja, corteDeCaja, folioTexto, inicioDiaMexico, limpiarCodigo, repartirDescuento, ticketTexto, validarPagoCaja, validarVenta } from "@/lib/asistente/caja";
import type { Movimiento, Pago, Producto } from "@/lib/asistente/core";

const prod = (id: string, nombre: string, precio: number | null = null): Producto => ({ id, nombre, unidad: "pza", stock_minimo: null, precio });
let n = 0;
const mov = (o: Partial<Movimiento>): Movimiento => ({ id: `m${n++}`, producto_id: "a", tipo: "salida", cantidad: 1, contraparte: null, monto: null, fiado: false, nota: null, registrado_por: null, anulado_at: null, created_at: "2026-12-10T12:00:00Z", ...o });
const ahora = Date.parse("2026-12-13T12:00:00Z");

test("catálogo: más vendido primero y precio = el del producto o el último de venta", () => {
  const movs = [
    mov({ producto_id: "b", cantidad: 2, monto: 50, created_at: "2026-12-12T12:00:00Z" }), // último: 25 c/u
    mov({ producto_id: "b", cantidad: 1, monto: 20 }),
    mov({ producto_id: "a" }),
    mov({ producto_id: "c", anulado_at: "2026-12-11T00:00:00Z", monto: 99 }),
  ];
  const c = catalogoCaja([prod("a", "Azúcar", 30), prod("b", "Bolillo"), prod("c", "Café")], movs, ahora);
  assert.deepEqual(c.map((p) => [p.nombre, p.precio, p.vendidos]), [["Bolillo", 25, 2], ["Azúcar", 30, 1], ["Café", null, 0]]);
});

test("clientes: de ventas y directorio, con lo que deben, el más reciente primero", () => {
  const movs = [mov({ contraparte: "Doña Mary", monto: 300, fiado: true, created_at: "2026-12-12T00:00:00Z" }), mov({ contraparte: "Don Juan", monto: 50 })];
  const pagos: Pago[] = [{ id: "p", contraparte: "doña mary", monto: 100, anulado_at: null, created_at: "2026-12-12T01:00:00Z" }];
  const c = clientesCaja(movs, pagos, [{ nombre: "Don Juan", telefono: "523312345678" }, { nombre: "Lupita", telefono: null }]);
  assert.deepEqual(c.map((x) => [x.nombre, x.debe, x.telefono]), [["Doña Mary", 200, null], ["Don Juan", 0, "523312345678"], ["Lupita", 0, null]]);
});

test("validarVenta: total, fiado exige cliente y abono menor al total", () => {
  const id = "11111111-1111-1111-1111-111111111111";
  const ok = validarVenta({ lineas: [{ productoId: id, cantidad: 2, precio: 12.5 }, { nombre: "Chicle", cantidad: 1, precio: "" }], forma: "contado" });
  assert.ok(ok.ok && ok.venta.total === 25 && ok.venta.lineas[1].precio === null);
  assert.deepEqual(validarVenta({ lineas: [{ productoId: id, cantidad: 1, precio: 10 }], forma: "fiado" }), { ok: false, codigo: "fiado_sin_cliente" });
  assert.deepEqual(validarVenta({ lineas: [{ productoId: id, cantidad: 1, precio: 10 }], forma: "abono", cliente: "Mary", abono: 10 }), { ok: false, codigo: "abono_invalido" });
  assert.deepEqual(validarVenta({ lineas: [{ productoId: "x", cantidad: 1 }] }), { ok: false, codigo: "linea_invalida" });
  assert.deepEqual(validarVenta({ lineas: [] }), { ok: false, codigo: "sin_productos" });
  const ab = validarVenta({ lineas: [{ productoId: id, cantidad: 1, precio: 100 }], forma: "abono", cliente: "Mary", abono: "40" });
  assert.ok(ab.ok && ab.venta.abono === 40);
});

test("ticket: líneas, total y lo que queda", () => {
  const t = ticketTexto("Abarrotes Lupe", [{ nombre: "Azúcar", unidad: "kg", cantidad: 2, precio: 30 }], { total: 60, forma: "abono", abono: 20, cliente: "Mary", debeAhora: 140 }, "13 dic 2026");
  assert.match(t, /2 kg Azúcar — \$60\.00/);
  assert.match(t, /Abonó \$20\.00 · queda \$40\.00/);
  assert.match(t, /Saldo total pendiente: \$140\.00/);
});

test("forma de pago: efectivo por omisión; en fiado no aplica", () => {
  const l = [{ nombre: "Pan", cantidad: 1, precio: 10 }];
  const a = validarVenta({ lineas: l });
  assert.ok(a.ok && a.venta.formaPago === "efectivo");
  const b = validarVenta({ lineas: l, formaPago: "tarjeta" });
  assert.ok(b.ok && b.venta.formaPago === "tarjeta");
  const c = validarVenta({ lineas: l, forma: "fiado", cliente: "Ana", formaPago: "tarjeta" });
  assert.ok(c.ok && c.venta.formaPago === null);
  const d = validarVenta({ lineas: l, formaPago: "bitcoin" });
  assert.ok(d.ok && d.venta.formaPago === "efectivo");
});

test("cobro de deuda: exige cliente y monto", () => {
  assert.deepEqual(validarPagoCaja({ monto: 10 }), { ok: false, codigo: "pago_sin_cliente" });
  assert.deepEqual(validarPagoCaja({ cliente: "Ana", monto: 0 }), { ok: false, codigo: "pago_invalido" });
  assert.deepEqual(validarPagoCaja({ cliente: "Ana", monto: "120.555", formaPago: "transferencia" }), { ok: true, pago: { cliente: "Ana", monto: 120.56, formaPago: "transferencia" } });
});

test("inicio del día en México", () => {
  // 13-dic 03:00 UTC = 12-dic 21:00 en México
  assert.equal(inicioDiaMexico(Date.parse("2026-12-13T03:00:00Z")).toISOString(), "2026-12-12T06:00:00.000Z");
  assert.equal(inicioDiaMexico(Date.parse("2026-12-13T07:00:00Z")).toISOString(), "2026-12-13T06:00:00.000Z");
});

test("corte: por forma de pago, fiado menos abonos, pagos de deuda y lo de fuera aparte", () => {
  const desde = new Date("2026-12-13T06:00:00Z");
  const hoy = "2026-12-13T15:00:00Z";
  const movs = [
    mov({ nota: "Caja", venta_id: "v1", monto: 30, forma_pago: "efectivo", created_at: hoy }),
    mov({ nota: "Caja", venta_id: "v1", monto: 20, forma_pago: "efectivo", created_at: hoy }),
    mov({ nota: "Caja", venta_id: "v2", monto: 100, forma_pago: "tarjeta", created_at: hoy }),
    mov({ nota: "Caja", venta_id: "v3", monto: 200, fiado: true, contraparte: "Ana", created_at: hoy }),
    mov({ nota: "Caja", venta_id: "v4", monto: 80, fiado: true, contraparte: "Luis", created_at: hoy }),
    mov({ nota: "Caja", venta_id: "v5", monto: 999, forma_pago: "efectivo", created_at: hoy, anulado_at: hoy }),
    mov({ nota: "Caja", venta_id: "v6", monto: 999, forma_pago: "efectivo", created_at: "2026-12-12T15:00:00Z" }),
    mov({ nota: null, monto: 40, created_at: hoy }),
  ];
  const pagos: Pago[] = [
    { id: "p1", contraparte: "Ana", monto: 50, anulado_at: null, created_at: hoy, forma_pago: "transferencia", venta_id: "v3" },
    { id: "p2", contraparte: "Luis", monto: 25, anulado_at: null, created_at: hoy, forma_pago: "efectivo", venta_id: "d1" },
    { id: "p3", contraparte: "Ana", monto: 15, anulado_at: null, created_at: hoy },
  ];
  const c = corteDeCaja(movs, pagos, desde);
  assert.equal(c.vendido, 430);
  assert.deepEqual(c.entro, { efectivo: 75, transferencia: 50, tarjeta: 100, mercadopago: 0, sin_especificar: 0 });
  assert.equal(c.entroTotal, 225);
  assert.equal(c.fiado, 230);
  assert.deepEqual(c.fuera, { ventas: 40, pagos: 15 });
  const v1 = c.tickets.find((t) => t.ventaId === "v1")!;
  assert.deepEqual([v1.total, v1.lineas, v1.forma], [50, 2, "contado"]);
  const v3 = c.tickets.find((t) => t.ventaId === "v3")!;
  assert.deepEqual([v3.forma, v3.cobrado, v3.formaPago], ["abono", 50, "transferencia"]);
  assert.equal(c.tickets.find((t) => t.ventaId === "d1")?.forma, "pago");
  assert.equal(c.tickets.length, 5);
});

test("ticket dice con qué pagó", () => {
  const t = ticketTexto("Tienda", [{ nombre: "Pan", unidad: "pza", cantidad: 1, precio: 10 }], { total: 10, forma: "contado", abono: null, cliente: null, formaPago: "tarjeta" }, "hoy");
  assert.match(t, /Pagado \(tarjeta\)/);
});

test("caja fase 3: descuento repartido entre líneas cuadra al centavo", () => {
  const montos = repartirDescuento([{ precio: 10, cantidad: 3 }, { precio: null, cantidad: 1 }, { precio: 7.5, cantidad: 2 }, { precio: 3.33, cantidad: 1 }], 10);
  assert.equal(montos[1], null);
  const suma = Math.round(montos.reduce<number>((s, x) => s + (x ?? 0), 0) * 100) / 100;
  assert.equal(suma, Math.round((30 + 15 + 3.33 - 10) * 100) / 100);
});

test("caja fase 3: validarVenta aplica descuento en pesos y en porcentaje", () => {
  const lineas = [{ nombre: "Pan", cantidad: 2, precio: 50 }, { nombre: "Leche", cantidad: 1, precio: 100 }];
  const p = validarVenta({ lineas, descuento: { tipo: "porcentaje", valor: 10 } });
  assert.ok(p.ok && p.venta.total === 180 && p.venta.subtotal === 200 && p.venta.descuento === 20);
  if (p.ok) assert.deepEqual(p.venta.lineas.map((l) => l.monto), [90, 90]);
  const m = validarVenta({ lineas, descuento: { tipo: "monto", valor: 15 } });
  assert.ok(m.ok && m.venta.total === 185);
  assert.deepEqual(validarVenta({ lineas, descuento: { tipo: "monto", valor: 200 } }), { ok: false, codigo: "descuento_invalido" });
  assert.deepEqual(validarVenta({ lineas, descuento: { tipo: "porcentaje", valor: 100 } }), { ok: false, codigo: "descuento_invalido" });
  const sin = validarVenta({ lineas, descuento: { tipo: "monto", valor: "" } });
  assert.ok(sin.ok && sin.venta.total === 200 && sin.venta.lineas[0].monto === undefined);
  // El abono se compara contra el total con descuento.
  assert.deepEqual(validarVenta({ lineas, cliente: "Ana", forma: "abono", abono: 190, descuento: { tipo: "monto", valor: 20 } }), { ok: false, codigo: "abono_invalido" });
});

test("caja fase 3: código de barras y folio", () => {
  const ps = [{ id: "a", sku: "750 1055 3000 12" }, { id: "b", sku: null }];
  assert.equal(buscarPorCodigo(ps, "7501055300012")?.id, "a");
  assert.equal(buscarPorCodigo(ps, "999"), null);
  assert.equal(limpiarCodigo("ABC-12/3"), "ABC-12/3");
  assert.equal(limpiarCodigo("<script>"), null);
  assert.equal(folioTexto(42), "#00042");
  assert.equal(folioTexto(null), null);
  const t = ticketTexto("Tienda", [{ nombre: "Pan", unidad: "pza", cantidad: 2, precio: 50 }], { total: 90, forma: "contado", abono: null, cliente: null, formaPago: "efectivo", folio: 7, descuento: 10 }, "hoy");
  assert.match(t, /Folio #00007/);
  assert.match(t, /Subtotal: \$100\.00/);
  assert.match(t, /Descuento: −\$10\.00/);
});

test("caja fase 3: el corte lleva el folio de cada venta", () => {
  const hoy = new Date("2026-12-14T06:00:00Z");
  const m = { id: "m1", producto_id: "p", tipo: "salida", cantidad: 1, contraparte: null, monto: 50, fiado: false, nota: "Caja", registrado_por: "521", anulado_at: null, created_at: "2026-12-14T18:00:00Z", forma_pago: "efectivo", venta_id: "v1", folio: 12 } as unknown as Movimiento;
  const c = corteDeCaja([m], [], hoy);
  assert.equal(c.tickets[0].folio, 12);
});

test("caja fase 3b: un pago de Mercado Pago solo cubre su cobro", () => {
  const cobro = { id: "c1", monto: 150 };
  const ok = { status: "approved", monto: 150, moneda: "MXN", referencia: "c1", cobrador: "123" };
  assert.equal(pagoCubreCobro(ok, cobro, "123"), true);
  assert.equal(pagoCubreCobro({ ...ok, status: "pending" }, cobro, "123"), false);
  assert.equal(pagoCubreCobro({ ...ok, referencia: "c2" }, cobro, "123"), false);
  assert.equal(pagoCubreCobro({ ...ok, cobrador: "999" }, cobro, "123"), false, "pago a otra cuenta");
  assert.equal(pagoCubreCobro({ ...ok, monto: 149 }, cobro, "123"), false, "pagó de menos");
  assert.equal(pagoCubreCobro({ ...ok, moneda: "USD" }, cobro, "123"), false);
});

test("caja fase 3b: el corte suma lo cobrado con Mercado Pago aparte", () => {
  const hoy = new Date("2026-12-14T06:00:00Z");
  const m = { id: "m9", producto_id: "p", tipo: "salida", cantidad: 1, contraparte: null, monto: 80, fiado: false, nota: "Caja", registrado_por: "521", anulado_at: null, created_at: "2026-12-14T18:00:00Z", forma_pago: "mercadopago", venta_id: "v9", folio: 3 } as unknown as Movimiento;
  const c = corteDeCaja([m], [], hoy);
  assert.equal(c.entro.mercadopago, 80);
  assert.equal(c.entroTotal, 80);
});
