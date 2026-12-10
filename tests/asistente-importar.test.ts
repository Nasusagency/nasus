import { test } from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import {
  PLANTILLAS, TIPOS_IMPORT, detectarTipo, esDeshacerImportacion, fechaCelda, filaEncabezados, formatoArchivo, leerCsv,
  mapearColumnas, numeroCelda, prepararFilas, siNoCelda, textoCelda, textoResumen, tipoContactoCelda,
} from "@/lib/asistente/importar";
import { analizar, ErrorImport, leerArchivo } from "@/lib/asistente/importar-store";

const AHORA = Date.UTC(2026, 11, 10, 18);

test("celdas: texto limpio, números con formato mexicano, sí/no y tipo de contacto", () => {
  assert.equal(textoCelda("  Azúcar​  estándar\n"), "Azúcar estándar");
  assert.equal(textoCelda("x".repeat(300), 10).length, 10);
  assert.equal(numeroCelda("$1,200.50"), 1200.5);
  assert.equal(numeroCelda("12,5"), 12.5);
  assert.equal(numeroCelda(" 30 kg"), 30);
  assert.equal(numeroCelda("hola"), null);
  assert.equal(siNoCelda("Sí"), true);
  assert.equal(siNoCelda("no"), false);
  assert.equal(tipoContactoCelda("Proveedor"), "proveedor");
  assert.equal(tipoContactoCelda("cliente"), "cliente");
});

test("fechas: dd/mm/aaaa, ISO y serial de Excel; nunca futuras ni muy viejas", () => {
  assert.equal(fechaCelda("05/12/2026", AHORA)?.toISOString().slice(0, 10), "2026-12-05");
  assert.equal(fechaCelda("2026-11-30", AHORA)?.toISOString().slice(0, 10), "2026-11-30");
  assert.ok(fechaCelda(46000, AHORA));
  assert.equal(fechaCelda("01/01/2030", AHORA), null);
  assert.equal(fechaCelda("01/01/2010", AHORA), null);
  assert.equal(fechaCelda("31/02/2026", AHORA), null);
});

test("reconoce columnas por sinónimos y detecta el tipo", () => {
  const enc = ["Artículo", "Existencias", "Precio de venta", "Código"];
  const { indices, faltan } = mapearColumnas(enc, "productos");
  assert.deepEqual(faltan, []);
  assert.equal(indices.producto, 0);
  assert.equal(indices.existencia, 1);
  assert.equal(indices.precio, 2);
  assert.equal(detectarTipo(enc), "productos");
  assert.equal(detectarTipo(["Fecha", "Cliente", "Abono"]), "pagos");
  assert.equal(detectarTipo(["Nombre", "Teléfono", "Tipo"]), "contactos");
  assert.equal(detectarTipo(["Fecha", "Producto", "Cantidad", "Proveedor"]), "compras");
  assert.equal(detectarTipo(["Fecha", "Producto", "Cantidad", "Cliente", "Fiado"]), "ventas");
  assert.equal(detectarTipo(["Nombre", "Teléfono"], ["productos"]), null);
});

test("encuentra la fila de títulos aunque haya renglones arriba", () => {
  const filas = [["Mi tiendita"], [], ["Producto", "Unidad", "Existencia"], ["Azúcar", "kg", 10]];
  assert.equal(filaEncabezados(filas), 2);
});

test("prepara filas: valida obligatorios y anota la fila como en Excel", () => {
  const filas = [
    ["01/12/2026", "Refresco", 3, "pza", "Don Juan", 54, "Sí"],
    ["", "Azúcar", "", "kg", "", "", ""],
    ["", "Pan", 2, "pza", "", "", "Sí"],
    [null, null, null],
    ["", "Leche", "dos", "l", "", "", ""],
  ];
  const { indices } = mapearColumnas(["Fecha", "Producto", "Cantidad", "Unidad", "Cliente", "Monto", "A deber"], "ventas");
  const r = prepararFilas("ventas", filas, indices, 1, AHORA);
  assert.equal(r.filas.length, 1);
  assert.equal(r.filas[0].fiado, true);
  assert.equal(r.filas[0].contraparte, "Don Juan");
  assert.equal(r.vacias, 1);
  assert.deepEqual(r.errores.map((e) => e.fila), [3, 4, 6]);
});

test("CSV con punto y coma y comillas", () => {
  const filas = leerCsv('﻿Producto;Existencia\n"Azúcar; morena";10\nSal;5\n');
  assert.deepEqual(filas[1], ["Azúcar; morena", "10"]);
  assert.deepEqual(filas[2], ["Sal", "5"]);
});

test("formatos aceptados", () => {
  assert.equal(formatoArchivo("inventario.xlsx", ""), "xlsx");
  assert.equal(formatoArchivo("x", "text/csv"), "csv");
  assert.equal(formatoArchivo("viejo.xls", "application/vnd.ms-excel"), null);
  assert.equal(formatoArchivo("foto.pdf", "application/pdf"), null);
});

test("DESHACER IMPORTACIÓN con o sin acento, y no confunde otros textos", () => {
  assert.ok(esDeshacerImportacion("DESHACER IMPORTACIÓN"));
  assert.ok(esDeshacerImportacion("deshacer la importacion."));
  assert.ok(!esDeshacerImportacion("deshacer"));
  assert.ok(!esDeshacerImportacion("deshacer cambio"));
});

test("resumen corto con filas saltadas", () => {
  const t = textoResumen({ tipo: "productos", creados: 2, actualizados: 1, movimientos: 3, errores: [{ fila: 4, motivo: "falta el nombre" }] });
  assert.match(t, /2 productos nuevos/);
  assert.match(t, /fila 4: falta el nombre/);
});

test("cada plantilla se reconoce a sí misma (sus títulos mapean todas las columnas)", () => {
  for (const tipo of TIPOS_IMPORT) {
    const titulos = PLANTILLAS[tipo].columnas.map((c) => c.titulo);
    const { faltan, indices } = mapearColumnas(titulos, tipo);
    assert.deepEqual(faltan, [], tipo);
    assert.equal(Object.keys(indices).length, titulos.length, tipo);
    assert.equal(detectarTipo(titulos), tipo, tipo);
  }
});

test("lee un .xlsx real desde bytes y lo analiza", async () => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(PLANTILLAS.productos.ejemplo), "Productos");
  const bytes = new Uint8Array(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer);
  const hojas = await leerArchivo(bytes, "xlsx");
  const a = analizar(hojas, TIPOS_IMPORT);
  assert.equal(a.tipo, "productos");
  assert.equal(a.filas.length, 2);
  assert.equal(a.filas[0].existencia, 50);
});

test("rechaza archivos dañados, columnas desconocidas y módulos apagados", async () => {
  await assert.rejects(leerArchivo(new Uint8Array([1, 2, 3]), "xlsx"), ErrorImport);
  assert.throws(() => analizar([{ nombre: "x", filas: [["a", "b"], [1, 2]] }], TIPOS_IMPORT), ErrorImport);
  assert.throws(() => analizar([{ nombre: "x", filas: [["Nombre", "Teléfono"], ["Ana", "3312345678"]] }], ["productos"], "contactos"), ErrorImport);
});

// ── «Tus cuentas»: Hazlo por mí ──
import { limpiarCorreo, limpiarPagina, pedidoNegocio, esServicioId } from "@/lib/asistente/conexiones";

test("Hazlo por mí: opciones válidas y datos limpios", () => {
  assert.equal(pedidoNegocio("whatsapp", "api", null)?.dato, "api");
  assert.equal(pedidoNegocio("whatsapp", "personal", null), null);
  assert.equal(pedidoNegocio("correo", "crear", null)?.dato, null);
  assert.equal(pedidoNegocio("correo", "tengo", "Ventas@MiTienda.mx ")?.dato, "ventas@mitienda.mx");
  assert.equal(pedidoNegocio("correo", "tengo", "no es correo"), null);
  assert.equal(pedidoNegocio("pagina_web", "tengo", "mitienda.com/inicio")?.dato, "https://mitienda.com/inicio");
  assert.equal(pedidoNegocio("llamadas", "activar", null)?.nota.length! > 0, true);
  assert.equal(limpiarPagina("javascript:alert(1)"), null);
  assert.equal(limpiarPagina("https://user:pw@x.com"), null);
  assert.equal(limpiarCorreo("a@b"), null);
  assert.ok(esServicioId("pagina_web"));
  assert.ok(!esServicioId("otro"));
});

import { temaAutomatico, TEMA_AUTO, redactandoAhora } from "@/lib/asistente/articulos";

test("artículo con un clic: tema libre sin repetir y sin marcas", () => {
  const p = temaAutomatico(["Cómo elegir <café>", "Errores comunes"]);
  assert.equal(p.tema, TEMA_AUTO);
  assert.match(p.detalles, /No repitas/);
  assert.ok(!/[<>]/.test(p.detalles));
  assert.ok(redactandoAhora([{ estado: "generando", created_at: new Date(Date.now() - 60_000).toISOString() }]));
  assert.ok(!redactandoAhora([{ estado: "generando", created_at: new Date(Date.now() - 3_600_000).toISOString() }]));
});
