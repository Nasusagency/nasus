import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Movimiento, Producto } from "@/lib/asistente/core";
import { calcularFichas } from "@/lib/asistente/directorio";
import { analizarInventario, calcularMargenes, consumoDiario, filasAvanzadas, formatearMargenes, formatearReorden, limpiarDatosBase, minimoSugerido, porPedir } from "@/lib/asistente/inventario-avanzado";
import { herramientasPara } from "@/lib/asistente/administrador";
import { modulosActivos } from "@/lib/asistente/modulos";
import { validarCambio } from "@/lib/asistente/esquema";

const AHORA = new Date("2026-12-31T18:00:00Z");
const hace = (dias: number) => new Date(AHORA.getTime() - dias * 86_400_000).toISOString();
let n = 0;
const mov = (tipo: "entrada" | "salida", producto_id: string, cantidad: number, dias: number, contraparte: string | null = null, monto: number | null = null, anulado = false): Movimiento => ({
  id: String(++n), producto_id, tipo, cantidad, contraparte, monto, fiado: false, nota: null, registrado_por: null, anulado_at: anulado ? hace(0) : null, created_at: hace(dias),
});
const productos: Producto[] = [
  { id: "a", nombre: "Azúcar", unidad: "kg", stock_minimo: null, costo: 22, precio: 30 },
  { id: "c", nombre: "Café", unidad: "bolsa", stock_minimo: 5, costo: 50, precio: null },
  { id: "s", nombre: "Sal", unidad: "kg", stock_minimo: null },
];
// Azúcar: entraron 100 de Lupe hace 30 días, se venden 3 al día → quedan 10.
const movs: Movimiento[] = [
  mov("entrada", "a", 100, 30, "Abarrotes Lupe", 2200),
  ...Array.from({ length: 30 }, (_, i) => mov("salida", "a", 3, i, "Don Juan", 90)),
  mov("salida", "a", 50, 2, null, null, true),
  mov("entrada", "c", 20, 10, "Café del Valle"),
  mov("salida", "c", 2, 5),
  mov("entrada", "s", 10, 40),
];

describe("Inventario avanzado: reorden", () => {
  test("consumo diario sin anulados ni entradas; sin ventas = 0", () => {
    assert.equal(consumoDiario(movs, "a", AHORA), 3);
    assert.equal(consumoDiario(movs, "s", AHORA), 0);
    // Producto nuevo: divide entre sus días reales (mínimo 7), no entre 30.
    assert.equal(consumoDiario([mov("salida", "x", 14, 1)], "x", AHORA), 2);
  });
  test("mínimo sugerido = consumo × 7 días; el del dueño manda", () => {
    assert.equal(minimoSugerido(3), 21);
    assert.equal(minimoSugerido(0), null);
    const filas = analizarInventario(productos, movs, [], AHORA);
    const a = filas.find((f) => f.producto.id === "a")!;
    assert.equal(a.stock, 10);
    assert.equal(a.minimo, 21);
    assert.ok(a.minimoSugerido);
    assert.equal(a.alcanza, 3);
    assert.equal(a.pedir, 21 + 42 - 10);
    const c = filas.find((f) => f.producto.id === "c")!;
    assert.equal(c.minimo, 5);
    assert.equal(c.pedir, 0);
    assert.equal(filas.find((f) => f.producto.id === "s")!.pedir, 0);
  });
  test("agrupa el pedido por el proveedor que más lo surte", () => {
    const fichas = calcularFichas([], movs, [], productos);
    const filas = analizarInventario(productos, movs, fichas, AHORA);
    assert.equal(porPedir(filas).length, 1);
    const t = formatearReorden(filas);
    assert.match(t, /Pedido para Abarrotes Lupe:/);
    assert.match(t, /Azúcar: pedir 53 kg/);
    assert.match(t, /mínimos los calculé/);
    assert.match(formatearReorden(analizarInventario(productos.filter((p) => p.stock_minimo == null), [], [], AHORA)), /Cuando registres ventas/);
  });
});

describe("Inventario avanzado: margen", () => {
  test("margen, ingreso registrado y ganancia estimada", () => {
    const filas = calcularMargenes(productos, movs, AHORA);
    const a = filas.find((f) => f.producto.id === "a")!;
    assert.equal(a.margen, 0.2667);
    assert.equal(a.vendido, 90);
    assert.equal(a.ingreso, 2700);
    assert.equal(a.utilidad, 2700 - 22 * 90);
    const c = filas.find((f) => f.producto.id === "c")!;
    assert.equal(c.margen, null);
    assert.equal(c.utilidad, null);
  });
  test("textos: sin costos pide el dato; con costos da la ganancia", () => {
    assert.match(formatearMargenes(calcularMargenes([{ id: "a", nombre: "Azúcar", unidad: "kg", stock_minimo: null }], movs, AHORA)), /necesito el costo/);
    const t = formatearMargenes(calcularMargenes(productos, movs, AHORA));
    assert.match(t, /Azúcar: costo \$22\.00 · precio \$30\.00 · margen 27%/);
    assert.match(t, /Café: costo \$50\.00\n  Vendiste 2 bolsa \(sin precio: no calculo su ganancia\)/);
    assert.doesNotMatch(t, /-\$/);
    assert.match(t, /Ganancia estimada/);
  });
  test("datos base: solo números válidos y SKU corto", () => {
    assert.deepEqual(limpiarDatosBase({ costo: 22.555, precio: -1, sku: "  CF 01  ", minimo: 20 }), { costo: 22.56, sku: "CF 01", stock_minimo: 20 });
    assert.deepEqual(limpiarDatosBase({ costo: "22", precio: Infinity }), {});
  });
  test("fila común para tablero, Excel y PDF", () => {
    const f = filasAvanzadas(productos, movs, [], AHORA).find((x) => x.producto === "Azúcar")!;
    assert.equal(f.pedir, 53);
    assert.equal(f.costo, 22);
  });
});

describe("Inventario avanzado: módulo", () => {
  test("solo Pro y Pro Max reciben las herramientas", () => {
    const nombres = (plan: "basica" | "pro" | "promax", pref: unknown = {}) => herramientasPara(modulosActivos(plan, pref), false).map((t) => t.name);
    assert.ok(!nombres("basica").includes("consultar_reorden"));
    assert.ok(nombres("pro").includes("consultar_margen"));
    assert.ok(nombres("promax").includes("datos_base_producto"));
    assert.ok(!nombres("pro", { inventario_avanzado: false }).includes("consultar_reorden"));
  });
  test("un campo propio no puede llamarse costo, precio ni SKU", () => {
    const r = validarCambio({ objetos: [], campos: [] }, { tipo: "crear_campo", objeto: "productos", nombre: "Costo", tipo_campo: "dinero" });
    assert.equal(r.ok, false);
  });
  test("la migración solo agrega columnas con sus guardas", () => {
    const sql = readFileSync("supabase/migrations/0051_asistente_inventario_avanzado.sql", "utf8");
    assert.match(sql, /costo numeric\(14, 2\) check \(costo >= 0\)/);
    assert.doesNotMatch(sql, /drop /i);
  });
});
