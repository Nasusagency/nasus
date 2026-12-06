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
    const base = { productos: [], deudas: [{ contraparte: "Don Juan", saldo: 450 }], n: 1 };
    const parcial = aplicarUsos(base, [{ name: "registrar_pago", input: { contraparte: "don juan", monto: 200 } }]);
    assert.equal(parcial.estado.deudas[0].saldo, 250);
    const total = aplicarUsos(parcial.estado, [{ name: "registrar_pago", input: { contraparte: "Don Juan", monto: 250 } }]);
    assert.deepEqual(total.estado.deudas, []);
    assert.match(total.respuesta, /No le queda deuda/);
  });
  test("consultas, respuestas libres y lo que es solo de la versión completa", () => {
    const e = { productos: [{ nombre: "Azúcar", unidad: "kg", stock: 47 }], deudas: [], n: 2 };
    assert.match(aplicarUsos(e, [{ name: "consultar_stock", input: { producto: "azúcar" } }]).respuesta, /Azúcar: 47 kg/);
    assert.match(aplicarUsos(e, [{ name: "consultar_stock", input: { producto: "sal" } }]).respuesta, /No tengo registrado/);
    assert.match(aplicarUsos(e, [{ name: "deshacer_ultimo", input: {} }]).respuesta, /versión completa/);
    assert.equal(aplicarUsos(e, [{ name: "responder", input: { texto: "Hola" } }]).respuesta, "Hola");
  });
  test("tope de productos en la demo", () => {
    const lleno = { productos: Array.from({ length: DEMO_MAX_PRODUCTOS }, (_, i) => ({ nombre: `P${i}`, unidad: "pza", stock: 1 })), deudas: [], n: 0 };
    const r = aplicarUsos(lleno, [{ name: "registrar_movimientos", input: { movimientos: [{ tipo: "entrada", producto: "Nuevo", cantidad: 1 }] } }]);
    assert.equal(r.estado.productos.length, DEMO_MAX_PRODUCTOS);
    assert.match(r.respuesta, /solo caben/);
  });
});

describe("demo web: sanearEstado", () => {
  test("no confía en el estado del navegador", () => {
    const s = sanearEstado({ productos: [{ nombre: "  Sal ", unidad: 5, stock: "x" }, { nombre: "" }, null], deudas: [{ contraparte: "A", saldo: -4 }, { contraparte: "B", saldo: 10 }], n: 1e9 });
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
