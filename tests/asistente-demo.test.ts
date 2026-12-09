import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { aplicarUsos, DEMO_MAX_PRODUCTOS, estadoVacio, sanearEstado } from "@/lib/asistente/demo-core";

describe("demo web: aplicarUsos", () => {
  test("registra entradas y salidas y acumula stock y deuda", () => {
    const a = aplicarUsos(estadoVacio(), [{ name: "registrar_movimientos", input: { movimientos: [{ tipo: "entrada", producto: "Azúcar", cantidad: 50, unidad: "kg" }] } }]);
    assert.equal(a.estado.productos[0].stock, 50);
    assert.match(a.respuesta, /Entrada: 50 kg de Azúcar \(producto nuevo\)/);
    assert.doesNotMatch(a.respuesta, /DESHACER/);
    const b = aplicarUsos(a.estado, [{ name: "registrar_movimientos", input: { movimientos: [{ tipo: "salida", producto: "azucar", cantidad: 3, unidad: "kg", contraparte: "Don Juan", monto: 450, fiado: true }] } }]);
    assert.equal(b.estado.productos.length, 1);
    assert.equal(b.estado.productos[0].stock, 47);
    assert.deepEqual(b.estado.deudas, [{ contraparte: "Don Juan", saldo: 450 }]);
    assert.equal(b.estado.n, 2);
  });
  test("el pago baja la deuda y la quita al saldarla", () => {
    const base = { productos: [], deudas: [{ contraparte: "Don Juan", saldo: 450 }], citas: [], n: 1 };
    const parcial = aplicarUsos(base, [{ name: "registrar_pago", input: { contraparte: "don juan", monto: 200 } }]);
    assert.equal(parcial.estado.deudas[0].saldo, 250);
    const total = aplicarUsos(parcial.estado, [{ name: "registrar_pago", input: { contraparte: "Don Juan", monto: 250 } }]);
    assert.deepEqual(total.estado.deudas, []);
    assert.match(total.respuesta, /No le queda deuda/);
  });
  test("consultas, respuestas libres y lo que es solo de la versión completa", () => {
    const e = { productos: [{ nombre: "Azúcar", unidad: "kg", stock: 47 }], deudas: [], citas: [], n: 2 };
    assert.match(aplicarUsos(e, [{ name: "consultar_stock", input: { producto: "azúcar" } }]).respuesta, /Azúcar: 47 kg/);
    assert.match(aplicarUsos(e, [{ name: "consultar_stock", input: { producto: "sal" } }]).respuesta, /No tengo registrado/);
    assert.match(aplicarUsos(e, [{ name: "deshacer_ultimo", input: {} }]).respuesta, /versión completa/);
    assert.equal(aplicarUsos(e, [{ name: "responder", input: { texto: "Hola" } }]).respuesta, "Hola");
  });
  test("tope de productos en la demo", () => {
    const lleno = { productos: Array.from({ length: DEMO_MAX_PRODUCTOS }, (_, i) => ({ nombre: `P${i}`, unidad: "pza", stock: 1 })), deudas: [], citas: [], n: 0 };
    const r = aplicarUsos(lleno, [{ name: "registrar_movimientos", input: { movimientos: [{ tipo: "entrada", producto: "Nuevo", cantidad: 1 }] } }]);
    assert.equal(r.estado.productos.length, DEMO_MAX_PRODUCTOS);
    assert.match(r.respuesta, /solo caben/);
  });
});

describe("demo web: sanearEstado", () => {
  test("no confía en el estado del navegador", () => {
    const s = sanearEstado({ productos: [{ nombre: "  Sal ", unidad: 5, stock: "x" }, { nombre: "" }, null], deudas: [{ contraparte: "A", saldo: -4 }, { contraparte: "B", saldo: 10 }], citas: [], n: 1e9 });
    assert.deepEqual(s.productos, [{ nombre: "Sal", unidad: "pza", stock: 0 }]);
    assert.deepEqual(s.deudas, [{ contraparte: "B", saldo: 10 }]);
    assert.equal(s.n, 1000);
    assert.deepEqual(sanearEstado("basura"), estadoVacio());
    assert.equal(sanearEstado({ productos: Array.from({ length: 500 }, () => ({ nombre: "x", stock: 1 })) }).productos.length, DEMO_MAX_PRODUCTOS);
  });
});

describe("demo web: seguridad de la ruta", () => {
  test("está apagada por defecto y tiene topes", () => {
    const ruta = readFileSync("app/api/asistente/demo/route.ts", "utf8");
    assert.match(ruta, /ASISTENTE_DEMO_WEB !== "true"/);
    assert.match(ruta, /POR_IP_HORA/);
    assert.match(ruta, /GLOBAL_DIA/);
    assert.doesNotMatch(ruta, /console\.(log|error)\([^)]*mensaje/);
  });
});

describe("demo de citas", () => {
  const ahora = new Date("2026-12-07T18:00:00Z"); // 12:00 en CDMX
  const vacio = { productos: [], deudas: [], citas: [], n: 0 };
  test("agenda, lista y cancela", () => {
    const a = aplicarUsos(vacio, [{ name: "recordar", input: { texto: "Cita con Laura", cuando: "2026-12-08T17:00" } }], ahora);
    assert.equal(a.estado.citas.length, 1);
    assert.match(a.respuesta, /📅 Agendado/);
    const l = aplicarUsos(a.estado, [{ name: "consultar_recordatorios", input: {} }], ahora);
    assert.match(l.respuesta, /1\. .*Cita con Laura/);
    const c = aplicarUsos(a.estado, [{ name: "cancelar_recordatorio", input: { texto: "laura" } }], ahora);
    assert.deepEqual(c.estado.citas, []);
  });
  test("una hora pasada no se agenda", () => {
    const r = aplicarUsos(vacio, [{ name: "recordar", input: { texto: "Cita", cuando: "2026-12-01T10:00" } }], ahora);
    assert.equal(r.estado.citas.length, 0);
    assert.match(r.respuesta, /Para cuándo/);
  });
  test("el estado del navegador se sanea", () => {
    const e = sanearEstado({ citas: [{ texto: "x".repeat(500), cuando: "2026-12-08T17:00:00Z" }, { texto: "mala", cuando: "no es fecha" }] });
    assert.equal(e.citas.length, 1);
    assert.equal(e.citas[0].texto.length, 200);
  });
});
