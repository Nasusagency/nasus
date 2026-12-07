import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Movimiento, Pago, Producto } from "@/lib/asistente/core";
import { buscarFichas, calcularFichas, fichasPorProducto, filasDirectorio, formatearDirectorio, formatearFicha, limpiarNota, type Contacto } from "@/lib/asistente/directorio";
import { herramientasPara } from "@/lib/asistente/administrador";
import { modulosActivos } from "@/lib/asistente/modulos";

const productos: Producto[] = [{ id: "a", nombre: "Azúcar", unidad: "kg", stock_minimo: null }, { id: "c", nombre: "Café", unidad: "bolsa", stock_minimo: null }];
let n = 0;
const mov = (tipo: "entrada" | "salida", producto_id: string, cantidad: number, contraparte: string | null, monto: number | null = null, fiado = false, dia = 1, anulado = false): Movimiento => ({
  id: String(++n), producto_id, tipo, cantidad, contraparte, monto, fiado, nota: null, registrado_por: null, anulado_at: anulado ? "2026-12-01T00:00:00Z" : null, created_at: `2026-12-0${dia}T18:00:00Z`,
});
const movs = [
  mov("entrada", "a", 100, "Abarrotes Lupe", 2000, false, 1),
  mov("salida", "a", 5, "Don Juan", 150, true, 2),
  mov("salida", "a", 3, "don juán", 90, false, 3),
  mov("salida", "c", 2, "Don Juan", 200, false, 4),
  mov("salida", "c", 9, "Fantasma", 900, false, 5, true),
  mov("salida", "c", 1, null, 100, false, 5),
];
const pagos: Pago[] = [{ id: "p", contraparte: "Don Juan", monto: 50, anulado_at: null, created_at: "2026-12-05T18:00:00Z" }];
const contactos: Contacto[] = [{ id: "x", nombre: "Don Juan", clave: "don juan", tipo: null, telefono: "523312345678", nota: "Paga los viernes" }, { id: "y", nombre: "Doña Rosa", clave: "dona rosa", tipo: "cliente", telefono: null, nota: null }];

describe("Directorio: fichas", () => {
  const fichas = calcularFichas(contactos, movs, pagos, productos);
  test("se llena solo con las contrapartes; ignora anulados y movimientos sin nombre", () => {
    assert.deepEqual(fichas.map((f) => f.nombre).sort(), ["Abarrotes Lupe", "Don Juan", "Doña Rosa"]);
  });
  test("une variantes del nombre y calcula lo que compra, total, deuda y última vez", () => {
    const j = fichas.find((f) => f.nombre === "Don Juan")!;
    assert.equal(j.tipo, "cliente");
    assert.equal(j.ventas, 3);
    assert.equal(j.totalVentas, 440);
    assert.equal(j.debe, 100);
    assert.equal(j.ultima, "2026-12-05T18:00:00Z");
    assert.equal(j.productosVenta[0].producto, "Azúcar");
    assert.equal(j.productosVenta[0].cantidad, 8);
    assert.equal(j.telefono, "523312345678");
  });
  test("una entrada lo vuelve proveedor; el tipo que dijo el dueño manda", () => {
    assert.equal(fichas.find((f) => f.nombre === "Abarrotes Lupe")!.tipo, "proveedor");
    assert.equal(fichas.find((f) => f.nombre === "Doña Rosa")!.tipo, "cliente");
    const ambos = calcularFichas([], [mov("entrada", "a", 1, "Pepe"), mov("salida", "a", 1, "Pepe")], [], productos);
    assert.equal(ambos[0].tipo, "ambos");
  });
  test("buscar y por producto", () => {
    assert.equal(buscarFichas(fichas, "juan")[0].nombre, "Don Juan");
    assert.equal(buscarFichas(fichas, "").length, 0);
    assert.equal(fichasPorProducto(fichas, "azucar", "proveedor")[0].ficha.nombre, "Abarrotes Lupe");
    assert.equal(fichasPorProducto(fichas, "cafe", "cliente")[0].ficha.nombre, "Don Juan");
  });
  test("textos y filas", () => {
    const t = formatearFicha(fichas.find((f) => f.nombre === "Don Juan")!);
    assert.match(t, /📞 3312345678/);
    assert.match(t, /Te debe \$100/);
    assert.match(t, /Paga los viernes/);
    assert.match(formatearDirectorio(fichas, "proveedor"), /Abarrotes Lupe/);
    assert.doesNotMatch(formatearDirectorio(fichas, "proveedor"), /Don Juan/);
    assert.match(formatearDirectorio([], "cliente"), /se agregan solos/i);
    assert.equal(filasDirectorio(fichas).find((f) => f.nombre === "Don Juan")!.telefono, "3312345678");
    assert.equal(limpiarNota("  a\n b  "), "a b");
    assert.equal(limpiarNota("   "), null);
  });
});

describe("Directorio: módulo", () => {
  test("solo Pro y Pro Max reciben las herramientas", () => {
    const nombres = (plan: "basica" | "pro" | "promax", pref: unknown = {}) => herramientasPara(modulosActivos(plan, pref), false).map((t) => t.name);
    assert.ok(!nombres("basica").includes("consultar_contacto"));
    assert.ok(nombres("pro").includes("consultar_contacto"));
    assert.ok(nombres("promax").includes("guardar_contacto"));
    assert.ok(!nombres("pro", { directorio: false }).includes("consultar_contacto"));
  });
  test("la tabla nace con RLS y sin acceso público", () => {
    const sql = readFileSync("supabase/migrations/0050_asistente_directorio.sql", "utf8");
    assert.match(sql, /enable row level security/);
    assert.match(sql, /revoke all on table public\.asistente_contactos from anon, authenticated/);
  });
});
