import { test } from "node:test";
import assert from "node:assert/strict";
import { elegirPedido, fechaEntrega, formatearPedidos, puedeCambiar, restaPedido, validarPedido, ventaDeEntrega, type Pedido } from "@/lib/asistente/pedidos";
import { corteDeCaja } from "@/lib/asistente/caja";
import type { Movimiento, Pago } from "@/lib/asistente/core";

const ahora = Date.parse("2026-12-13T18:00:00Z"); // 13-dic 12:00 en México
const ped = (o: Partial<Pedido>): Pedido => ({ id: "p", cliente: "Doña Mary", lineas: [{ productoId: "a", nombre: "Pastel", unidad: "pza", cantidad: 3, precio: 100 }], total: 300, anticipo: 0, estado: "apartado", entrega_para: null, nota: null, venta_id: "v", origen: "caja", registrado_por: null, created_at: "2026-12-13T10:00:00Z", entregado_at: null, ...o });

test("validarPedido: cliente obligatorio, anticipo ≤ total, fecha de hoy en adelante", () => {
  const lineas = [{ nombre: "Pastel", cantidad: 3, precio: 100 }];
  assert.deepEqual(validarPedido({ lineas }, ahora), { ok: false, codigo: "pedido_sin_cliente" });
  assert.deepEqual(validarPedido({ lineas, cliente: "Ana", anticipo: 400 }, ahora), { ok: false, codigo: "anticipo_invalido" });
  assert.deepEqual(validarPedido({ lineas, cliente: "Ana", entregaPara: "2026-12-12" }, ahora), { ok: false, codigo: "fecha_invalida" });
  assert.deepEqual(validarPedido({ lineas: [], cliente: "Ana" }, ahora), { ok: false, codigo: "sin_productos" });
  const v = validarPedido({ lineas, cliente: "Ana", anticipo: "150", entregaPara: "2026-12-13", formaPago: "transferencia" }, ahora);
  assert.ok(v.ok);
  assert.equal(v.pedido.total, 300);
  assert.equal(v.pedido.anticipo, 150);
  assert.equal(v.pedido.entregaPara, "2026-12-13");
  assert.equal(v.pedido.formaPago, "transferencia");
});

test("fechaEntrega rechaza fechas inexistentes y a más de un año", () => {
  assert.equal(fechaEntrega("2026-02-30", "2026-01-01"), null);
  assert.equal(fechaEntrega("2028-01-01", "2026-12-13"), null);
  assert.equal(fechaEntrega("2027-01-05", "2026-12-13"), "2027-01-05");
});

test("estados: entregado y cancelado son finales", () => {
  assert.ok(puedeCambiar("apartado", "listo"));
  assert.ok(puedeCambiar("listo", "entregado"));
  assert.ok(!puedeCambiar("entregado", "cancelado"));
  assert.ok(!puedeCambiar("cancelado", "listo"));
});

test("venta de entrega: sin anticipo, con anticipo y pagó, con anticipo a deber, producto borrado", () => {
  const ids = new Set(["a"]);
  assert.deepEqual([ventaDeEntrega(ped({}), true, "tarjeta", ids)].map((v) => [v.forma, v.abono, v.formaPago]), [["contado", null, "tarjeta"]]);
  assert.deepEqual([ventaDeEntrega(ped({}), false, "tarjeta", ids)].map((v) => [v.forma, v.formaPago]), [["fiado", null]]);
  const conAnt = ventaDeEntrega(ped({ anticipo: 100 }), true, "efectivo", ids);
  assert.deepEqual([conAnt.forma, conAnt.abono, conAnt.total], ["abono", 200, 300]);
  assert.equal(ventaDeEntrega(ped({ anticipo: 300 }), true, "efectivo", ids).forma, "fiado"); // ya pagado: la deuda la cubre el anticipo
  const borrado = ventaDeEntrega(ped({}), true, "efectivo", new Set());
  assert.deepEqual([borrado.lineas[0].productoId, borrado.lineas[0].nombre], [null, "Pastel"]);
  assert.equal(restaPedido(ped({ anticipo: 120 })), 180);
});

test("elegirPedido por número (orden por fecha) o por cliente", () => {
  const a = ped({ id: "1", cliente: "Don Juan", entrega_para: "2026-12-20" });
  const b = ped({ id: "2", cliente: "Doña Mary", entrega_para: "2026-12-14" });
  const c = ped({ id: "3", cliente: "Doña María" });
  assert.equal((elegirPedido([a, b, c], "1") as Pedido).id, "2");
  assert.equal((elegirPedido([a, b, c], "juan") as Pedido).id, "1");
  assert.equal(elegirPedido([a, b, c], "doña"), "varios");
  assert.equal(elegirPedido([a, b, c], "9"), null);
  assert.match(formatearPedidos([b]), /Doña Mary — 3 pza Pastel · \$300\.00/);
});

test("corte: anticipo de hoy aparte y pedido entregado hoy con anticipo de otro día no cuenta como deuda", () => {
  const hoy = "2026-12-13T15:00:00Z";
  const desde = new Date("2026-12-13T06:00:00Z");
  const mov = (o: Partial<Movimiento>): Movimiento => ({ id: Math.random().toString(), producto_id: "a", tipo: "salida", cantidad: 1, contraparte: "Ana", monto: 300, fiado: true, nota: "Caja", registrado_por: null, anulado_at: null, created_at: hoy, venta_id: "ent", ...o });
  const pagos: Pago[] = [
    { id: "a1", contraparte: "Luis", monto: 50, anulado_at: null, created_at: hoy, forma_pago: "efectivo", venta_id: "nuevo" },
    { id: "a2", contraparte: "Ana", monto: 200, anulado_at: null, created_at: hoy, forma_pago: "tarjeta", venta_id: "ent" },
  ];
  const c = corteDeCaja([mov({})], pagos, desde, { pedidos: new Set(["nuevo", "ent"]), pagadoAntes: new Map([["ent", 100]]) });
  assert.equal(c.fiado, 0);
  assert.equal(c.entroTotal, 250);
  assert.equal(c.tickets.find((t) => t.ventaId === "nuevo")?.forma, "anticipo");
  const ent = c.tickets.find((t) => t.ventaId === "ent")!;
  assert.deepEqual([ent.forma, ent.cobrado, ent.anticipoPrevio], ["abono", 200, 100]);
});
