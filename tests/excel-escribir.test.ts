import assert from "node:assert/strict";
import test from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { columna, escribirXlsx, filasDeObjetos } from "@/lib/excel/escribir";
import { facturasXlsx } from "@/lib/facturas/excel";
import { leerArchivo } from "@/lib/asistente/importar-store";

const leer = (b: Uint8Array) => leerArchivo(b, "xlsx");

test("lo que se escribe se vuelve a leer igual: acentos, símbolos, números y celdas vacías", async () => {
  const hojas = await leer(escribirXlsx([
    { nombre: "Inventario", filas: filasDeObjetos([{ Producto: "Café <molido> & \"fino\" 🫘", Hay: 12.5, Nota: "" }, { Producto: "Azúcar\nmorena", Hay: 0, Extra: "sí" }]) },
    { nombre: "Vacía", filas: [] },
  ]));
  assert.equal(hojas[0].nombre, "Inventario");
  assert.deepEqual(hojas[0].filas[0], ["Producto", "Hay", "Nota", "Extra"]);
  assert.deepEqual(hojas[0].filas[1].slice(0, 2), ["Café <molido> & \"fino\" 🫘", 12.5]);
  assert.deepEqual([hojas[0].filas[2][1], hojas[0].filas[2][3]], [0, "sí"]);
});

test("un texto con forma de fórmula queda como texto", () => {
  const x = strFromU8(unzipSync(escribirXlsx([{ nombre: "A", filas: [["=1+1", "@x"]] }]))["xl/worksheets/sheet1.xml"]);
  assert.doesNotMatch(x, /<f>/);
  assert.match(x, /t="inlineStr"><is><t xml:space="preserve">=1\+1</);
});

test("quita caracteres que dañarían el archivo y no escribe NaN ni infinito", () => {
  const x = strFromU8(unzipSync(escribirXlsx([{ nombre: "A", filas: [["a\u0000b\u000bc\ud83d", NaN, Infinity, 3]] }]))["xl/worksheets/sheet1.xml"]);
  assert.match(x, />abc</);
  assert.doesNotMatch(x, /NaN|Infinity/);
  assert.match(x, /<c r="D1"><v>3<\/v>/);
});

test("nombres de hoja válidos y sin repetir; columnas después de la Z", () => {
  const x = strFromU8(unzipSync(escribirXlsx([{ nombre: "Ventas/2026", filas: [] }, { nombre: "ventas 2026", filas: [] }, { nombre: "x".repeat(50), filas: [] }, { nombre: "??", filas: [] }]))["xl/workbook.xml"]);
  const nombres = [...x.matchAll(/<sheet name="([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(nombres, ["Ventas 2026", "ventas 2026 2", "x".repeat(31), "Hoja 4"]);
  assert.deepEqual([0, 25, 26, 51, 52, 701, 702].map(columna), ["A", "Z", "AA", "AZ", "BA", "ZZ", "AAA"]);
  assert.throws(() => escribirXlsx([]));
});

test("el Excel de facturas trae sus tres hojas y los importes como pesos", async () => {
  const b = facturasXlsx({ tipo: "google", numero_documento: "1", fecha: "2026-12-01", periodo: "dic", rfc_emisor: null, rfc_receptor: null, subtotal: 1000, iva: 160, total: 1160,
    cuentas: [{ nombre: "Cuenta", id_cuenta: "9", subtotal: 1000, total: 1000, campanas: [{ nombre: "Marca", cantidad: 3, unidades: "clics", importe: 1000 }] }] } as unknown as Parameters<typeof facturasXlsx>[0]);
  const hojas = await leer(b);
  assert.deepEqual(hojas.map((h) => h.nombre), ["Resumen", "Detalle de Campañas", "Para Contabilidad"]);
  assert.equal(hojas[2].filas[1][5], 1160);
  assert.match(strFromU8(unzipSync(b)["xl/worksheets/sheet3.xml"]), /<c r="F2" s="1"><v>1160<\/v>/);
});
