import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import type { Movimiento, Pago, Producto } from "@/lib/asistente/core";
import {
  aAutomatizacion, coincideEvento, describir, evaluarCondicion, formatearLista, proximaEjecucion, textoEvento, validarAutomatizacion, MAX_AUTOMATIZACIONES,
  type Automatizacion, type Disparo,
} from "@/lib/asistente/automatizaciones";
import { herramientasPara } from "@/lib/asistente/administrador";
import { modulosActivos } from "@/lib/asistente/modulos";

const base = { no_cabe: null, nombre: "Pedido del lunes", disparo: "horario", frecuencia: "semanal", hora: 9, minuto: 0, dia_semana: 1, dia_mes: null, evento: null, condicion: null, producto: null, contraparte: null, monto_minimo: null, dias: null, accion: "reporte", mensaje: null, reporte: "reorden", a: "dueno" };
const AHORA = new Date("2026-12-07T18:00:00Z"); // lunes 12:00 en CDMX

describe("automatizaciones: salida de la IA", () => {
  test("horario semanal", () => {
    const a = aAutomatizacion(base) as Automatizacion;
    assert.deepEqual(a.disparo, { tipo: "horario", frecuencia: "semanal", hora: 9, minuto: 0, dia_semana: 1 });
    assert.match(describir(a), /Cada lunes a las 9:00, te mando qué pedir/);
  });
  test("no_cabe y basura", () => {
    assert.deepEqual(aAutomatizacion({ ...base, no_cabe: "Escribirle a clientes" }), { noCabe: "Escribirle a clientes" });
    assert.equal(aAutomatizacion({ ...base, hora: 30 }), null);
    assert.equal(aAutomatizacion({ ...base, frecuencia: "semanal", dia_semana: null }), null);
    assert.equal(aAutomatizacion({ ...base, accion: "borrar_todo" }), null);
    assert.equal(aAutomatizacion("x"), null);
  });
  test("evento con filtros y mensaje limpio", () => {
    const a = aAutomatizacion({ ...base, disparo: "evento", evento: "venta", monto_minimo: 5000, accion: "avisar", mensaje: "Venta grande <b>!</b>", a: "todos" }) as Automatizacion;
    assert.deepEqual(a.disparo, { tipo: "evento", evento: "venta", monto_minimo: 5000 });
    assert.deepEqual(a.accion, { tipo: "avisar", mensaje: "Venta grande b!/b", a: "todos" });
  });
  test("valida módulos y tope", () => {
    const a = aAutomatizacion(base) as Automatizacion;
    assert.equal(validarAutomatizacion(a, ["inventario"], 0).ok, false);
    assert.equal(validarAutomatizacion(a, ["inventario", "inventario_avanzado"], 0).ok, true);
    assert.equal(validarAutomatizacion(a, ["inventario", "inventario_avanzado"], MAX_AUTOMATIZACIONES).ok, false);
  });
});

describe("automatizaciones: cuándo corre", () => {
  const h = (d: Partial<Extract<Disparo, { tipo: "horario" }>>): Disparo => ({ tipo: "horario", frecuencia: "diaria", hora: 9, minuto: 0, ...d });
  test("diaria: mañana 9:00 CDMX = 15:00 UTC", () => assert.equal(proximaEjecucion(h({}), AHORA)!.toISOString(), "2026-12-08T15:00:00.000Z"));
  test("diaria más tarde hoy", () => assert.equal(proximaEjecucion(h({ hora: 20, minuto: 30 }), AHORA)!.toISOString(), "2026-12-08T02:30:00.000Z"));
  test("semanal: lunes ya pasó → el siguiente lunes", () => assert.equal(proximaEjecucion(h({ frecuencia: "semanal", dia_semana: 1 }), AHORA)!.toISOString(), "2026-12-14T15:00:00.000Z"));
  test("mensual día 1", () => assert.equal(proximaEjecucion(h({ frecuencia: "mensual", dia_mes: 1 }), AHORA)!.toISOString(), "2027-01-01T15:00:00.000Z"));
  test("condición cada hora y evento nunca", () => {
    assert.equal(proximaEjecucion({ tipo: "condicion", condicion: "stock_bajo" }, AHORA)!.toISOString(), "2026-12-07T19:00:00.000Z");
    assert.equal(proximaEjecucion({ tipo: "evento", evento: "pago" }, AHORA), null);
  });
});

describe("automatizaciones: eventos y condiciones", () => {
  test("coincide evento con filtros", () => {
    const d: Disparo = { tipo: "evento", evento: "venta", monto_minimo: 1000, producto: "azúcar" };
    assert.ok(coincideEvento(d, { evento: "venta", producto: "Azucar", monto: 1500, cantidad: 10, unidad: "kg" }));
    assert.ok(!coincideEvento(d, { evento: "venta", producto: "Azucar", monto: 500 }));
    assert.ok(!coincideEvento(d, { evento: "entrada", producto: "Azucar", monto: 1500 }));
    assert.match(textoEvento({ evento: "venta", producto: "Azúcar", cantidad: 10, unidad: "kg", contraparte: "Don Juan", monto: 1500 }), /Venta: 10 kg de Azúcar a Don Juan por \$1,500/);
  });
  const prod: Producto = { id: "p1", nombre: "Azúcar", unidad: "kg", stock_minimo: 10 } as Producto;
  const mov = (p: Partial<Movimiento>): Movimiento => ({ id: Math.random().toString(), producto_id: "p1", tipo: "entrada", cantidad: 5, contraparte: null, monto: null, fiado: false, nota: null, registrado_por: null, anulado_at: null, created_at: "2026-12-01T12:00:00Z", ...p });
  test("stock bajo avisa una vez hasta que se recupera", () => {
    const d: Disparo = { tipo: "condicion", condicion: "stock_bajo" };
    const r1 = evaluarCondicion(d, { productos: [prod], movs: [mov({})], pagos: [] }, [], AHORA);
    assert.deepEqual(r1.claves, ["p1"]);
    assert.match(r1.texto!, /Azúcar: quedan 5 kg/);
    assert.equal(evaluarCondicion(d, { productos: [prod], movs: [mov({})], pagos: [] }, r1.claves, AHORA).texto, null);
    assert.deepEqual(evaluarCondicion(d, { productos: [prod], movs: [mov({ cantidad: 50 })], pagos: [] }, r1.claves, AHORA).claves, []);
  });
  test("deuda vieja y sin ventas", () => {
    const fiado = mov({ tipo: "salida", cantidad: 1, fiado: true, contraparte: "Don Juan", monto: 300, created_at: "2026-11-01T12:00:00Z" });
    const deuda = evaluarCondicion({ tipo: "condicion", condicion: "deuda_vieja", dias: 15 }, { productos: [prod], movs: [mov({ cantidad: 50 }), fiado], pagos: [] }, [], AHORA);
    assert.match(deuda.texto!, /Don Juan: \$300/);
    const pagado: Pago = { id: "x", contraparte: "Don Juan", monto: 300, anulado_at: null, created_at: "2026-12-05T12:00:00Z" };
    assert.equal(evaluarCondicion({ tipo: "condicion", condicion: "deuda_vieja", dias: 15 }, { productos: [prod], movs: [fiado], pagos: [pagado] }, [], AHORA).texto, null);
    assert.match(evaluarCondicion({ tipo: "condicion", condicion: "sin_ventas", dias: 3 }, { productos: [prod], movs: [fiado], pagos: [] }, [], AHORA).texto!, /3 días/);
  });
  test("lista vacía orienta", () => assert.match(formatearLista([]), /mándame/));
});

describe("automatizaciones: permisos y seguridad", () => {
  test("solo el dueño en Pro Max", () => {
    const n = (plan: "pro" | "promax", dueno: boolean) => herramientasPara(modulosActivos(plan, null), dueno).map((t) => t.name);
    assert.ok(!n("pro", true).includes("automatizar"));
    assert.ok(!n("promax", false).includes("automatizar"));
    assert.ok(n("promax", true).includes("automatizar") && n("promax", true).includes("cambiar_automatizacion"));
  });
  test("ruta interna sin token = 404; la IA no ejecuta; sin PII en consola", () => {
    assert.match(fs.readFileSync("app/api/internal/asistente/automatizaciones/route.ts", "utf8"), /status: 404/);
    const st = fs.readFileSync("lib/asistente/automatizaciones-store.ts", "utf8");
    assert.equal((st.match(/messages\.create/g) ?? []).length, 1); // solo diseñar
    for (const l of st.split("\n").filter((x) => x.includes("console."))) assert.doesNotMatch(l, /numero|texto|nombre|mensaje/);
    assert.match(fs.readFileSync("supabase/migrations/0054_asistente_automatizaciones.sql", "utf8"), /enable row level security/);
  });
});
