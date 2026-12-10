import "server-only";
/**
 * Importar Excel o CSV: lectura segura del archivo y escritura en la base. La lógica pura (columnas,
 * validación de filas, resumen) vive en `importar.ts`.
 *
 * Cada importación es una fila de `asistente_importaciones` y todo lo que crea lleva su `importacion_id`:
 * así se deshace completa («DESHACER IMPORTACIÓN» o el botón del tablero) y no cuenta para el tope de
 * movimientos de la prueba (es la historia del negocio, no uso del asistente).
 */
import { unzipSync } from "fflate";
import readXlsxFile from "read-excel-file/node";
import { createServiceClient } from "@/lib/supabase/service";
import { calcularStock, normalizar, PRODUCTOS_POR_PLAN, type Producto } from "./core";
import { MAX_CONTACTOS } from "./directorio";
import { moduloActivo } from "./modulos";
import type { Espacio } from "./store";
import * as store from "./store";
import {
  detectarTipo, filaEncabezados, IMPORTACIONES_DIA, leerCsv, mapearColumnas, MAX_FILAS, PLANTILLAS, prepararFilas, TIPOS_IMPORT,
  type Celda, type ErrorFila, type FilaImport, type Resumen, type TipoImport,
} from "./importar";

function db() {
  const client = createServiceClient();
  if (!client) throw new Error("asistente_sin_base");
  return client;
}
/** Un .xlsx de 2 MB puede inflarse mucho: se revisa el tamaño descomprimido antes de leerlo. */
const MAX_DESCOMPRIMIDO = 30 * 1024 * 1024;

export type OrigenImport = "tablero" | "whatsapp" | "soporte";
export interface Hoja { nombre: string; filas: Celda[][] }

export class ErrorImport extends Error {
  constructor(public codigo: string, public mensaje: string) { super(codigo); }
}

/** Lee todas las hojas de un .xlsx (desde bytes, nunca desde una ruta) o el CSV. */
export async function leerArchivo(bytes: Uint8Array, formato: "xlsx" | "csv"): Promise<Hoja[]> {
  if (formato === "csv") {
    const texto = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    return [{ nombre: "CSV", filas: leerCsv(texto) }];
  }
  let total = 0;
  try {
    unzipSync(bytes, { filter(f) { total += f.originalSize; return false; } });
  } catch {
    throw new ErrorImport("archivo_danado", "No pude abrir el archivo. ¿Es un Excel (.xlsx)? Si es .xls viejo, guárdalo como .xlsx o CSV.");
  }
  if (total > MAX_DESCOMPRIMIDO) throw new ErrorImport("archivo_grande", "El Excel es demasiado grande. Mándame solo la hoja con los datos (hasta 500 filas).");
  try {
    const hojas = await readXlsxFile(Buffer.from(bytes));
    return hojas.map((h) => ({ nombre: String(h.sheet).slice(0, 60), filas: h.data.slice(0, MAX_FILAS + 20) as Celda[][] }));
  } catch {
    throw new ErrorImport("archivo_danado", "No pude leer el Excel. Prueba guardarlo de nuevo como .xlsx o como CSV.");
  }
}

/** Tipos que este espacio puede importar según sus módulos encendidos. */
export function tiposPermitidos(espacio: Pick<Espacio, "plan" | "modulos">): TipoImport[] {
  return TIPOS_IMPORT.filter((t) => moduloActivo(espacio.plan, espacio.modulos, PLANTILLAS[t].modulo));
}

export interface Analisis { tipo: TipoImport; hoja: string; filas: FilaImport[]; errores: ErrorFila[]; total: number }

/** Elige la hoja y el tipo (o usa el que pidió la persona), reconoce columnas y valida filas. */
export function analizar(hojas: Hoja[], permitidos: TipoImport[], forzado?: TipoImport | null): Analisis {
  if (!permitidos.length) throw new ErrorImport("sin_modulo", "Tu plan no tiene módulos para importar.");
  let mejor: { hoja: Hoja; inicio: number; tipo: TipoImport } | null = null;
  for (const hoja of hojas) {
    if (!hoja.filas.length) continue;
    const inicio = filaEncabezados(hoja.filas);
    const encabezados = hoja.filas[inicio] ?? [];
    const tipo = forzado ?? detectarTipo(encabezados, permitidos);
    if (!tipo) continue;
    if (!mapearColumnas(encabezados, tipo).faltan.length) { mejor = { hoja, inicio, tipo }; break; }
    if (!mejor) mejor = { hoja, inicio, tipo };
  }
  if (!mejor) throw new ErrorImport("sin_columnas", "No reconocí las columnas. Usa títulos como Producto, Cantidad, Cliente o Monto en la primera fila (o descarga la plantilla).");
  if (!permitidos.includes(mejor.tipo)) throw new ErrorImport("sin_modulo", `Para importar ${PLANTILLAS[mejor.tipo].nombre.toLowerCase()} necesitas ese módulo encendido en tu plan.`);
  const { indices, faltan } = mapearColumnas(mejor.hoja.filas[mejor.inicio] ?? [], mejor.tipo);
  if (faltan.length) throw new ErrorImport("faltan_columnas", `Para ${PLANTILLAS[mejor.tipo].nombre.toLowerCase()} me falta la columna ${faltan.map((f) => `«${f}»`).join(" y ")}.`);
  const datos = mejor.hoja.filas.slice(mejor.inicio + 1);
  if (datos.length > MAX_FILAS) throw new ErrorImport("muchas_filas", `Son más de ${MAX_FILAS} filas. Divide el archivo en partes de ${MAX_FILAS}.`);
  const r = prepararFilas(mejor.tipo, datos, indices, mejor.inicio + 1);
  if (!r.filas.length) throw new ErrorImport("sin_filas", r.errores.length ? `Ninguna fila sirvió (fila ${r.errores[0].fila}: ${r.errores[0].motivo}).` : "El archivo no trae filas con datos.");
  return { tipo: mejor.tipo, hoja: mejor.hoja.nombre, filas: r.filas, errores: r.errores, total: datos.length - r.vacias };
}

// ── Escritura ────────────────────────────────────────────────────────────────

const pos = (n: number | null | undefined) => (n != null && n >= 0 ? n : undefined);
/** La fecha del Excel llega a medianoche: se guarda a mediodía de México para no cambiar de día. */
const fechaISO = (d: Date | null | undefined) => (d ? new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 18)).toISOString() : undefined);

async function enLotes<T>(items: T[], n: number, fn: (lote: T[]) => Promise<void>) {
  for (let i = 0; i < items.length; i += n) await fn(items.slice(i, i + n));
}

/** Productos por nombre normalizado; crea los que falten (respetando el tope del plan). */
async function asegurarProductos(espacio: Espacio, nombres: Array<{ nombre: string; unidad?: string }>) {
  const existentes = await store.listarProductos(espacio.id);
  const mapa = new Map<string, Producto>(existentes.map((p) => [normalizar(p.nombre), p]));
  const nuevos = new Map<string, { nombre: string; unidad: string }>();
  for (const n of nombres) {
    const k = normalizar(n.nombre);
    if (k && !mapa.has(k) && !nuevos.has(k)) nuevos.set(k, { nombre: n.nombre.slice(0, 80), unidad: (n.unidad || "pza").slice(0, 20) });
  }
  const libres = Math.max(0, PRODUCTOS_POR_PLAN[espacio.plan] - existentes.length);
  const aCrear = [...nuevos.entries()].slice(0, libres);
  const sinLugar = nuevos.size - aCrear.length;
  await enLotes(aCrear, 200, async (lote) => {
    const { data, error } = await db().from("asistente_productos")
      .upsert(lote.map(([k, v]) => ({ espacio_id: espacio.id, nombre: v.nombre, nombre_norm: k, unidad: v.unidad })), { onConflict: "espacio_id,nombre_norm", ignoreDuplicates: true })
      .select("id,nombre,unidad,stock_minimo,extra,costo,precio,sku");
    if (error) throw new Error("asistente_import_productos");
    for (const p of (data ?? []) as Producto[]) mapa.set(normalizar(p.nombre), { ...p, stock_minimo: p.stock_minimo == null ? null : Number(p.stock_minimo) });
  });
  return { mapa, creados: aCrear.length, sinLugar };
}

const avisoTope = (sinLugar: number, plan: Espacio["plan"]) =>
  sinLugar ? `No agregué ${sinLugar} ${sinLugar === 1 ? "producto" : "productos"}: tu plan llega a ${PRODUCTOS_POR_PLAN[plan]}.` : undefined;

/** Importaciones de las últimas 24 h, para el tope diario. */
async function importacionesHoy(espacioId: string): Promise<number> {
  const desde = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { count, error } = await db().from("asistente_importaciones").select("id", { count: "exact", head: true }).eq("espacio_id", espacioId).gte("created_at", desde);
  if (error) throw new Error("asistente_import_lectura");
  return count ?? 0;
}

export interface ResultadoImport extends Resumen { id: string }

export async function importar(espacio: Espacio, a: Analisis, opciones: { origen: OrigenImport; numero: string | null }): Promise<ResultadoImport> {
  if ((await importacionesHoy(espacio.id)) >= IMPORTACIONES_DIA) throw new ErrorImport("tope_dia", `Ya van ${IMPORTACIONES_DIA} importaciones hoy. Intenta mañana o junta todo en un solo archivo.`);
  const numero = opciones.numero && /^\d{10,15}$/.test(opciones.numero) ? opciones.numero : null;
  const alta = await db().from("asistente_importaciones")
    .insert({ espacio_id: espacio.id, tipo: a.tipo, origen: opciones.origen, filas: a.total })
    .select("id").single();
  if (alta.error || !alta.data) throw new Error("asistente_import_alta");
  const id = (alta.data as { id: string }).id;
  const r: ResultadoImport = { id, tipo: a.tipo, creados: 0, actualizados: 0, movimientos: 0, errores: a.errores };

  try {
    if (a.tipo === "productos") await importarProductos(espacio, a.filas, id, numero, r);
    else if (a.tipo === "contactos") await importarContactos(espacio, a.filas, r);
    else if (a.tipo === "pagos") await importarPagos(espacio, a.filas, id, numero, r);
    else await importarMovimientos(espacio, a.tipo, a.filas, id, numero, r);
  } finally {
    await db().from("asistente_importaciones")
      .update({ creados: r.creados, actualizados: r.actualizados, movimientos: r.movimientos, errores: r.errores.length })
      .eq("id", id).eq("espacio_id", espacio.id);
  }
  return r;
}

/** Última fila por nombre: si el Excel repite un producto, manda la de abajo. */
function unicas(filas: FilaImport[], clave: (f: FilaImport) => string | undefined): FilaImport[] {
  const m = new Map<string, FilaImport>();
  for (const f of filas) { const k = normalizar(clave(f) ?? ""); if (k) m.set(k, f); }
  return [...m.values()];
}

async function importarProductos(espacio: Espacio, filas: FilaImport[], id: string, numero: string | null, r: ResultadoImport) {
  const lista = unicas(filas, (f) => f.producto);
  const previos = new Set((await store.listarProductos(espacio.id)).map((p) => normalizar(p.nombre)));
  const { mapa, creados, sinLugar } = await asegurarProductos(espacio, lista.map((f) => ({ nombre: f.producto!, unidad: f.unidad })));
  r.creados = creados;
  r.omitidos = avisoTope(sinLugar, espacio.plan);

  // Datos del producto (unidad, mínimo, costo, precio, SKU): solo lo que trae el Excel.
  const cambios: Array<{ p: Producto; datos: Record<string, unknown> }> = [];
  for (const f of lista) {
    const p = mapa.get(normalizar(f.producto!));
    if (!p) continue;
    const datos: Record<string, unknown> = {};
    if (f.unidad && f.unidad !== p.unidad) datos.unidad = f.unidad.slice(0, 20);
    if (pos(f.minimo) !== undefined) datos.stock_minimo = f.minimo;
    if (pos(f.costo) !== undefined) datos.costo = f.costo;
    if (pos(f.precio) !== undefined) datos.precio = f.precio;
    if (f.sku) datos.sku = f.sku.slice(0, 40);
    if (Object.keys(datos).length) cambios.push({ p, datos });
  }
  await enLotes(cambios, 20, async (lote) => {
    await Promise.all(lote.map(({ p, datos }) => db().from("asistente_productos").update(datos).eq("id", p.id).eq("espacio_id", espacio.id)));
  });
  r.actualizados = lista.filter((f) => previos.has(normalizar(f.producto!))).length;

  // Existencia: un ajuste (entrada o salida) por la diferencia con lo que hay hoy.
  const conExistencia = lista.filter((f) => pos(f.existencia) !== undefined);
  if (!conExistencia.length) return;
  const stock = new Map(calcularStock(await store.listarProductos(espacio.id), await store.listarMovimientos(espacio.id)).map((s) => [s.producto.id, s.stock]));
  const ajustes = conExistencia.flatMap((f) => {
    const p = mapa.get(normalizar(f.producto!));
    if (!p) return [];
    const delta = Math.round(((f.existencia as number) - (stock.get(p.id) ?? 0)) * 1000) / 1000;
    if (!delta) return [];
    return [{ espacio_id: espacio.id, producto_id: p.id, tipo: delta > 0 ? "entrada" : "salida", cantidad: Math.abs(delta), fiado: false, nota: "Ajuste por Excel", registrado_por: numero, importacion_id: id }];
  });
  await enLotes(ajustes, 200, async (lote) => {
    const res = await db().from("asistente_movimientos").insert(lote);
    if (res.error) throw new Error("asistente_import_movimientos");
  });
  r.movimientos = ajustes.length;
}

async function importarMovimientos(espacio: Espacio, tipo: "compras" | "ventas", filas: FilaImport[], id: string, numero: string | null, r: ResultadoImport) {
  const { mapa, creados, sinLugar } = await asegurarProductos(espacio, filas.map((f) => ({ nombre: f.producto!, unidad: f.unidad })));
  r.creados = creados;
  r.omitidos = avisoTope(sinLugar, espacio.plan);
  const filasMov = filas.flatMap((f) => {
    const p = mapa.get(normalizar(f.producto!));
    if (!p) return [];
    return [{
      espacio_id: espacio.id, producto_id: p.id, tipo: tipo === "compras" ? "entrada" : "salida", cantidad: f.cantidad!,
      contraparte: f.contraparte?.slice(0, 80) || null, monto: pos(f.monto) ?? null, fiado: tipo === "ventas" && !!f.fiado,
      nota: f.nota?.slice(0, 200) || null, registrado_por: numero, importacion_id: id,
      ...(fechaISO(f.fecha) ? { created_at: fechaISO(f.fecha) } : {}),
    }];
  });
  await enLotes(filasMov, 200, async (lote) => {
    const res = await db().from("asistente_movimientos").insert(lote);
    if (res.error) throw new Error("asistente_import_movimientos");
  });
  r.movimientos = filasMov.length;
}

async function importarPagos(espacio: Espacio, filas: FilaImport[], id: string, numero: string | null, r: ResultadoImport) {
  const lote = filas.map((f) => ({
    espacio_id: espacio.id, contraparte: f.contraparte!.slice(0, 80), monto: f.monto!, registrado_por: numero, importacion_id: id,
    ...(fechaISO(f.fecha) ? { created_at: fechaISO(f.fecha) } : {}),
  }));
  await enLotes(lote, 200, async (l) => {
    const res = await db().from("asistente_pagos").insert(l);
    if (res.error) throw new Error("asistente_import_pagos");
  });
  r.movimientos = lote.length;
}

/** Contactos: crea o completa la ficha (no se deshace: son datos de contacto, no movimientos). */
async function importarContactos(espacio: Espacio, filas: FilaImport[], r: ResultadoImport) {
  const lista = unicas(filas, (f) => f.nombre);
  const previos = new Set((await store.listarContactos(espacio.id)).map((c) => c.clave));
  let libres = Math.max(0, MAX_CONTACTOS - previos.size);
  let sinLugar = 0;
  await enLotes(lista, 10, async (lote) => {
    await Promise.all(lote.map(async (f) => {
      const existe = previos.has(normalizar(f.nombre!).slice(0, 80));
      if (!existe) { if (libres <= 0) { sinLugar++; return; } libres--; }
      const datos: { tipo?: typeof f.tipo; telefono?: string; nota?: string } = {};
      if (f.tipo) datos.tipo = f.tipo;
      if (f.telefono) datos.telefono = f.telefono;
      if (f.nota) datos.nota = f.nota.slice(0, 300);
      const res = await store.guardarContacto(espacio.id, f.nombre!, datos);
      if (res === "creado") r.creados++; else r.actualizados++;
    }));
  });
  if (sinLugar) r.omitidos = `No agregué ${sinLugar} contactos: el directorio llega a ${MAX_CONTACTOS}.`;
}

// ── Deshacer e historial ─────────────────────────────────────────────────────

export interface Importacion {
  id: string; tipo: TipoImport; origen: OrigenImport; filas: number; creados: number; actualizados: number;
  movimientos: number; errores: number; deshecha_at: string | null; created_at: string;
}

export async function listarImportaciones(espacioId: string, limite = 20): Promise<Importacion[]> {
  const { data, error } = await db().from("asistente_importaciones")
    .select("id,tipo,origen,filas,creados,actualizados,movimientos,errores,deshecha_at,created_at")
    .eq("espacio_id", espacioId).order("created_at", { ascending: false }).limit(limite);
  if (error) throw new Error("asistente_import_lectura");
  return (data ?? []) as Importacion[];
}

/**
 * Anula todo lo que registró una importación (la última sin deshacer si no se dice cuál).
 * Los productos y contactos creados se quedan: sin movimientos no estorban y pueden tener otros datos.
 */
export async function deshacerImportacion(espacioId: string, id?: string): Promise<{ tipo: TipoImport; anulados: number } | null> {
  let q = db().from("asistente_importaciones").select("id,tipo").eq("espacio_id", espacioId).is("deshecha_at", null);
  q = id ? q.eq("id", id) : q.gte("created_at", new Date(Date.now() - 7 * 86_400_000).toISOString());
  const { data, error } = await q.order("created_at", { ascending: false }).limit(1);
  if (error) throw new Error("asistente_import_lectura");
  const imp = (data?.[0] ?? null) as { id: string; tipo: TipoImport } | null;
  if (!imp) return null;
  const ahora = new Date().toISOString();
  const [m, p] = await Promise.all([
    db().from("asistente_movimientos").update({ anulado_at: ahora }, { count: "exact" }).eq("espacio_id", espacioId).eq("importacion_id", imp.id).is("anulado_at", null),
    db().from("asistente_pagos").update({ anulado_at: ahora }, { count: "exact" }).eq("espacio_id", espacioId).eq("importacion_id", imp.id).is("anulado_at", null),
  ]);
  if (m.error || p.error) throw new Error("asistente_import_deshacer");
  await db().from("asistente_importaciones").update({ deshecha_at: ahora }).eq("id", imp.id).eq("espacio_id", espacioId);
  return { tipo: imp.tipo, anulados: (m.count ?? 0) + (p.count ?? 0) };
}
