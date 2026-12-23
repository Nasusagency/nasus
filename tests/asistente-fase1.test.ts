import test from "node:test";
import assert from "node:assert/strict";
import { modulosActivos, cambiarModulo, incluido, moduloActivo } from "@/lib/asistente/modulos";
import { presupuestoMxn, estadoPresupuesto, permitido, MENSAJES_DIA_ESPACIO } from "@/lib/asistente/presupuesto";
import { claveDe, validarCambio, inverso, validarValor, MAX_OBJETOS, type EsquemaNegocio } from "@/lib/asistente/esquema";

test("módulos: cada plan trae los suyos y una preferencia no enciende lo que el plan no incluye", () => {
  assert.deepEqual(modulosActivos("basica", {}), ["caja", "inventario", "cobros", "recordatorios", "simulador"]);
  assert.ok(modulosActivos("pro", null).includes("whatsapp_propio"));
  assert.ok(!modulosActivos("pro", {}).includes("anuncios"));
  assert.ok(modulosActivos("promax", {}).includes("seo"));
  assert.ok(!moduloActivo("basica", { anuncios: true }, "anuncios"));
  assert.ok(!moduloActivo("pro", { directorio: false }, "directorio"));
  assert.ok(incluido("promax", "inventario"));
});

test("módulos: apagar y volver a encender; no se puede encender lo que no incluye el plan", () => {
  const off = cambiarModulo("pro", {}, "directorio", false);
  assert.deepEqual(off, { directorio: false });
  assert.deepEqual(cambiarModulo("pro", off, "directorio", true), {});
  assert.throws(() => cambiarModulo("basica", {}, "seo", true), /modulo_no_incluido/);
});

test("presupuesto: 20 % del precio, ahorro al 80 %, tope y guarda diaria", () => {
  assert.equal(presupuestoMxn("pro"), 300);
  assert.equal(presupuestoMxn("promax"), 500);
  assert.equal(estadoPresupuesto("pro", 100), "normal");
  assert.equal(estadoPresupuesto("pro", 250), "ahorro");
  assert.equal(estadoPresupuesto("pro", 300), "tope");
  assert.ok(permitido("pro", 250, 10, "esencial"));
  assert.ok(!permitido("pro", 250, 10, "accesorio"));
  assert.ok(!permitido("pro", 300, 10, "esencial"));
  assert.ok(!permitido("pro", 0, MENSAJES_DIA_ESPACIO, "esencial"));
});

const vacio: EsquemaNegocio = { objetos: [], campos: [] };

test("esquema: clave estable desde el nombre", () => {
  assert.equal(claveDe("Código de cliente"), "codigo_de_cliente");
  assert.equal(claveDe("  ¿Raza?  "), "raza");
  assert.equal(claveDe("2do teléfono"), "c_2do_telefono");
});

test("esquema: agregar campo a movimientos, con confirmación legible y deshacer", () => {
  const r = validarCambio(vacio, { tipo: "crear_campo", objeto: "movimientos", nombre: "Código de cliente", tipo_campo: "texto" });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.match(r.resumen, /Agregar «Código de cliente» \(texto\) a Movimientos/);
  assert.deepEqual(inverso(r.cambio), { tipo: "archivar_campo", objeto: "movimientos", clave: "codigo_de_cliente" });
});

test("esquema: no pisa columnas reales ni repite campos", () => {
  const r1 = validarCambio(vacio, { tipo: "crear_campo", objeto: "movimientos", nombre: "Monto", tipo_campo: "dinero" });
  assert.equal(r1.ok, false);
  const e: EsquemaNegocio = { objetos: [], campos: [{ objeto: "productos", clave: "sku", nombre: "SKU", tipo: "texto", opciones: [], archivado: false }] };
  const r2 = validarCambio(e, { tipo: "crear_campo", objeto: "productos", nombre: "sku", tipo_campo: "texto" });
  assert.equal(r2.ok, false);
  const r3 = validarCambio(vacio, { tipo: "crear_campo", objeto: "o:mascotas", nombre: "Raza", tipo_campo: "texto" });
  assert.equal(r3.ok, false, "la tabla no existe");
});

test("esquema: crear tabla con campos; lista con opciones; límite de tablas", () => {
  const r = validarCambio(vacio, {
    tipo: "crear_objeto", nombre: "Mascotas",
    campos: [{ nombre: "Nombre", tipo_campo: "texto" }, { nombre: "Especie", tipo_campo: "opcion", opciones: ["Perro", "Gato", "perro"] }],
  });
  assert.ok(r.ok);
  if (r.ok && r.cambio.tipo === "crear_objeto") {
    assert.equal(r.cambio.objeto.clave, "mascotas");
    assert.deepEqual(r.cambio.campos[1].opciones, ["Perro", "Gato"]);
  }
  const malaLista = validarCambio(vacio, { tipo: "crear_objeto", nombre: "X", campos: [{ nombre: "Tipo", tipo_campo: "opcion", opciones: ["solo una"] }] });
  assert.equal(malaLista.ok, false);
  const lleno: EsquemaNegocio = { objetos: Array.from({ length: MAX_OBJETOS }, (_, i) => ({ clave: `t${i}`, nombre: `T${i}`, archivado: false })), campos: [] };
  assert.equal(validarCambio(lleno, { tipo: "crear_objeto", nombre: "Otra" }).ok, false);
});

test("esquema: renombrar conserva la clave y se deshace con el nombre anterior", () => {
  const e: EsquemaNegocio = { objetos: [], campos: [{ objeto: "productos", clave: "sku", nombre: "SKU", tipo: "texto", opciones: [], archivado: false }] };
  const r = validarCambio(e, { tipo: "renombrar_campo", objeto: "productos", clave: "sku", nombre: "Código" });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.deepEqual(inverso(r.cambio), { tipo: "renombrar_campo", objeto: "productos", clave: "sku", nombre: "SKU", anterior: "Código" });
});

test("esquema: valores por tipo", () => {
  assert.deepEqual(validarValor({ tipo: "dinero", opciones: [] }, "$1,250.505"), { ok: true, valor: 1250.51 });
  assert.deepEqual(validarValor({ tipo: "fecha", opciones: [] }, "2026-02-30"), { ok: false });
  assert.deepEqual(validarValor({ tipo: "si_no", opciones: [] }, "Sí"), { ok: true, valor: true });
  assert.deepEqual(validarValor({ tipo: "opcion", opciones: ["Perro", "Gato"] }, "gato"), { ok: true, valor: "Gato" });
  assert.deepEqual(validarValor({ tipo: "opcion", opciones: ["Perro"] }, "Loro"), { ok: false });
  assert.deepEqual(validarValor({ tipo: "telefono", opciones: [] }, "33 1234 5678"), { ok: true, valor: "523312345678" });
  assert.deepEqual(validarValor({ tipo: "texto", opciones: [] }, ""), { ok: true, valor: null });
});

import { aCambio, esConfirmacion, esDeshacerCambio, herramientasPara, textoPersonalizacion } from "@/lib/asistente/administrador";

test("administrador: herramientas según módulos y rol", () => {
  const nombres = (t: { name: string }[]) => t.map((x) => x.name);
  const dueno = nombres(herramientasPara(["inventario", "cobros", "recordatorios"], true));
  assert.ok(dueno.includes("personalizar") && dueno.includes("registrar_pago") && dueno.includes("recordar"));
  const empleado = nombres(herramientasPara(["inventario", "cobros", "recordatorios"], false));
  assert.ok(!empleado.includes("personalizar") && !empleado.includes("solicitar_desarrollo"));
  const sinRecordatorios = nombres(herramientasPara(["inventario", "cobros"], false));
  assert.ok(!sinRecordatorios.includes("recordar") && sinRecordatorios.includes("responder"));
});

test("administrador: confirmaciones y deshacer cambio", () => {
  assert.equal(esConfirmacion("Sí"), "si");
  assert.equal(esConfirmacion("dale!"), "si");
  assert.equal(esConfirmacion("NO"), "no");
  assert.equal(esConfirmacion("sí, pásalo"), null, "no confunde con otra respuesta");
  assert.equal(esConfirmacion("entraron 5 cajas"), null);
  assert.ok(esDeshacerCambio("DESHACER CAMBIO"));
  assert.ok(!esDeshacerCambio("deshacer"));
});

test("administrador: traduce la salida de Opus y respeta 'no cabe'", () => {
  assert.deepEqual(aCambio({ accion: "cambio", tipo: "crear_campo", objeto: "movimientos", nombre: "Código de cliente", tipo_campo: "texto" }),
    { cambio: { tipo: "crear_campo", objeto: "movimientos", nombre: "Código de cliente", tipo_campo: "texto", opciones: undefined } });
  assert.deepEqual(aCambio({ accion: "cambio", tipo: "archivar_objeto", clave: "o:mascotas" }), { cambio: { tipo: "archivar_objeto", clave: "mascotas" } });
  assert.deepEqual(aCambio({ accion: "no_cabe", motivo: "Conectar con tu sistema de facturas es desarrollo." }), { noCabe: "Conectar con tu sistema de facturas es desarrollo." });
  assert.equal(aCambio({ accion: "borrar_todo" }), null);
  assert.equal(aCambio("texto"), null);
});

test("administrador: lista lo activo y lo propio", () => {
  const t = textoPersonalizacion(["inventario"], { objetos: [{ clave: "mascotas", nombre: "Mascotas", archivado: false }], campos: [{ objeto: "movimientos", clave: "codigo", nombre: "Código", tipo: "texto", opciones: [], archivado: false }] });
  assert.match(t, /Inventario/);
  assert.match(t, /Movimientos: Código/);
  assert.match(t, /Mascotas \(sin campos\)/);
});

import { limpiarExtra, mostrarValor, promptCamposPropios, resumenExtra, buscarObjeto } from "@/lib/asistente/esquema";

const negocio: EsquemaNegocio = {
  objetos: [{ clave: "mascotas", nombre: "Mascotas", archivado: false }, { clave: "viejas", nombre: "Viejas", archivado: true }],
  campos: [
    { objeto: "movimientos", clave: "codigo_de_cliente", nombre: "Código de cliente", tipo: "texto", opciones: [], archivado: false },
    { objeto: "movimientos", clave: "quitado", nombre: "Quitado", tipo: "texto", opciones: [], archivado: true },
    { objeto: "o:mascotas", clave: "nombre", nombre: "Nombre", tipo: "texto", opciones: [], archivado: false },
    { objeto: "o:mascotas", clave: "especie", nombre: "Especie", tipo: "opcion", opciones: ["Perro", "Gato"], archivado: false },
    { objeto: "o:mascotas", clave: "vacunada", nombre: "Vacunada", tipo: "si_no", opciones: [], archivado: false },
  ],
};

test("valores propios: solo campos activos del objeto, por clave o por nombre, y válidos", () => {
  assert.deepEqual(limpiarExtra(negocio.campos, "movimientos", { "Código de cliente": "A12", quitado: "x", inventado: 1 }), { codigo_de_cliente: "A12" });
  assert.deepEqual(limpiarExtra(negocio.campos, "o:mascotas", { nombre: "Firulais", especie: "perro", vacunada: "sí" }), { nombre: "Firulais", especie: "Perro", vacunada: true });
  assert.deepEqual(limpiarExtra(negocio.campos, "o:mascotas", { especie: "Loro" }), {});
  assert.deepEqual(limpiarExtra(negocio.campos, "movimientos", "texto"), {});
});

test("valores propios: se muestran legibles", () => {
  assert.equal(mostrarValor({ tipo: "si_no" }, true), "Sí");
  assert.equal(mostrarValor({ tipo: "dinero" }, 1250.5), "$1,250.50");
  assert.equal(resumenExtra(negocio.campos, "o:mascotas", { nombre: "Firulais", especie: "Perro" }), "Nombre: Firulais · Especie: Perro");
});

test("prompt de campos propios: vacío sin personalización y sin tablas archivadas", () => {
  assert.equal(promptCamposPropios({ objetos: [], campos: [] }), "");
  const p = promptCamposPropios(negocio);
  assert.match(p, /codigo_de_cliente «Código de cliente»/);
  assert.match(p, /mascotas «Mascotas»: nombre/);
  assert.doesNotMatch(p, /Viejas|quitado/);
  assert.equal(buscarObjeto(negocio, "Mascotas")?.clave, "mascotas");
  assert.equal(buscarObjeto(negocio, "viejas"), null);
});

test("herramientas de datos propios solo si existen", () => {
  const n = (d: Parameters<typeof herramientasPara>[2]) => herramientasPara(["inventario"], false, d).map((t) => t.name);
  assert.ok(!n({}).includes("registrar_en_tabla"));
  assert.ok(n({ tablas: true }).includes("consultar_tabla"));
  assert.ok(n({ camposProducto: true }).includes("datos_producto"));
  assert.ok(!herramientasPara(["cobros"], false, { camposProducto: true }).some((t) => t.name === "datos_producto"), "sin inventario no hay datos de producto");
});
