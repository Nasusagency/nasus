import { test } from "node:test";
import assert from "node:assert/strict";
import { catalogoCaja, clientesCaja, ticketTexto, validarVenta } from "@/lib/asistente/caja";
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
