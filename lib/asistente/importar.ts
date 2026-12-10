/**
 * Importar Excel o CSV al asistente (puro: sin red ni base). Lo usan el tablero («Subir Excel») y el
 * WhatsApp (mandarle el archivo al asistente). Reconoce las columnas por su nombre con sinónimos, así
 * que sirve un Excel propio del negocio sin acomodarlo; las plantillas solo son la forma más segura.
 *
 * Lo que se importa: productos (con existencia: ajusta el inventario), clientes y proveedores, compras,
 * ventas y pagos. Las celdas se tratan como datos: se recortan, se limpian y nunca se evalúan.
 */
import { canonicoNumero, normalizar } from "./core";
import type { ModuloId } from "./modulos";
import type { TipoContacto } from "./directorio";

export type TipoImport = "productos" | "contactos" | "compras" | "ventas" | "pagos";
type Formato = "texto" | "numero" | "si_no" | "fecha" | "tipo_contacto" | "telefono";
interface Columna { clave: string; titulo: string; sinonimos: string[]; requerida?: boolean; formato: Formato; max?: number }

export const MAX_FILAS = 500;
export const MAX_BYTES = 2 * 1024 * 1024;
export const IMPORTACIONES_DIA = 10;
/** Fechas aceptadas: hasta 3 años atrás y nunca en el futuro (un día de gracia por zona horaria). */
const ANOS_ATRAS = 3;

const C = (clave: string, titulo: string, formato: Formato, sinonimos: string[], extra: Partial<Columna> = {}): Columna => ({ clave, titulo, formato, sinonimos, ...extra });
const PRODUCTO = C("producto", "Producto", "texto", ["producto", "productos", "articulo", "nombre del producto", "descripcion", "concepto", "item", "material", "insumo"], { requerida: true, max: 80 });
const UNIDAD = C("unidad", "Unidad", "texto", ["unidad", "unidad de medida", "um", "u m", "medida", "presentacion"], { max: 20 });
const CANTIDAD = C("cantidad", "Cantidad", "numero", ["cantidad", "cant", "piezas", "pzas", "unidades", "kilos", "kg", "volumen"], { requerida: true });
const MONTO = C("monto", "Monto", "numero", ["monto", "total", "importe", "precio total", "pago", "pagado", "valor", "subtotal"]);
const FECHA = C("fecha", "Fecha", "fecha", ["fecha", "dia", "fecha de compra", "fecha de venta", "fecha de pago"]);
const NOTA = C("nota", "Nota", "texto", ["nota", "notas", "comentario", "comentarios", "observacion", "observaciones"], { max: 200 });

export interface Plantilla {
  id: TipoImport; nombre: string; descripcion: string; columnas: Columna[]; modulo: ModuloId;
  ejemplo: Array<Record<string, string | number>>;
}

export const PLANTILLAS: Record<TipoImport, Plantilla> = {
  productos: {
    id: "productos", nombre: "Productos e inventario", modulo: "inventario",
    descripcion: "Tu lista de productos con lo que hay hoy. Si un producto ya existe, se ajusta su existencia y se actualizan sus datos.",
    columnas: [PRODUCTO, UNIDAD,
      C("existencia", "Existencia", "numero", ["existencia", "existencias", "stock", "hay", "inventario", "inventario actual", "en almacen", "disponible", "cantidad actual"]),
      C("minimo", "Mínimo", "numero", ["minimo", "stock minimo", "inventario minimo", "punto de reorden", "reorden"]),
      C("costo", "Costo", "numero", ["costo", "costo unitario", "precio de compra", "compra"]),
      C("precio", "Precio", "numero", ["precio", "precio de venta", "precio unitario", "venta", "pvp"]),
      C("sku", "SKU", "texto", ["sku", "codigo", "clave", "codigo de barras", "id producto"], { max: 40 })],
    ejemplo: [{ Producto: "Azúcar", Unidad: "kg", Existencia: 50, "Mínimo": 20, Costo: 22, Precio: 30, SKU: "AZ-01" }, { Producto: "Refresco 600 ml", Unidad: "pza", Existencia: 48, "Mínimo": 24, Costo: 12, Precio: 18, SKU: "" }],
  },
  contactos: {
    id: "contactos", nombre: "Clientes y proveedores", modulo: "directorio",
    descripcion: "Nombre, teléfono y si es cliente o proveedor. Si ya existe, se completa su ficha.",
    columnas: [
      C("nombre", "Nombre", "texto", ["nombre", "cliente", "proveedor", "razon social", "contacto", "nombre completo", "empresa"], { requerida: true, max: 80 }),
      C("telefono", "Teléfono", "telefono", ["telefono", "tel", "celular", "whatsapp", "movil", "numero"]),
      C("tipo", "Tipo", "tipo_contacto", ["tipo", "es", "categoria", "clasificacion"]),
      NOTA],
    ejemplo: [{ Nombre: "Doña Mary", "Teléfono": "33 1234 5678", Tipo: "Cliente", Nota: "Paga los viernes" }, { Nombre: "Proveedora López", "Teléfono": "", Tipo: "Proveedor", Nota: "" }],
  },
  compras: {
    id: "compras", nombre: "Compras (lo que entró)", modulo: "inventario",
    descripcion: "Lo que te llegó: suma al inventario. La fecha es opcional.",
    columnas: [FECHA, PRODUCTO, CANTIDAD, UNIDAD,
      C("contraparte", "Proveedor", "texto", ["proveedor", "proveedores", "de", "vendedor", "quien surtio"], { max: 80 }), MONTO, NOTA],
    ejemplo: [{ Fecha: "01/12/2026", Producto: "Azúcar", Cantidad: 50, Unidad: "kg", Proveedor: "Proveedora López", Monto: 1100, Nota: "" }],
  },
  ventas: {
    id: "ventas", nombre: "Ventas (lo que salió)", modulo: "inventario",
    descripcion: "Lo que vendiste: resta del inventario. Pon «Sí» en «A deber» si te quedaron a deber.",
    columnas: [FECHA, PRODUCTO, CANTIDAD, UNIDAD,
      C("contraparte", "Cliente", "texto", ["cliente", "clientes", "a quien", "comprador", "para"], { max: 80 }), MONTO,
      C("fiado", "A deber", "si_no", ["a deber", "fiado", "credito", "a credito", "debe", "pendiente de pago", "por cobrar"]), NOTA],
    ejemplo: [{ Fecha: "02/12/2026", Producto: "Refresco 600 ml", Cantidad: 3, Unidad: "pza", Cliente: "Don Juan", Monto: 54, "A deber": "Sí", Nota: "" }],
  },
  pagos: {
    id: "pagos", nombre: "Pagos y abonos", modulo: "cobros",
    descripcion: "Lo que te pagaron: se descuenta de lo que te deben.",
    columnas: [FECHA,
      C("contraparte", "Cliente", "texto", ["cliente", "nombre", "quien pago", "pago de", "deudor"], { requerida: true, max: 80 }),
      { ...MONTO, requerida: true, sinonimos: ["monto", "pago", "abono", "importe", "pagado", "cantidad", "total"] }],
    ejemplo: [{ Fecha: "05/12/2026", Cliente: "Don Juan", Monto: 200 }],
  },
};

export const TIPOS_IMPORT = Object.keys(PLANTILLAS) as TipoImport[];
export const esTipoImport = (v: unknown): v is TipoImport => typeof v === "string" && v in PLANTILLAS;

// ── Celdas ──────────────────────────────────────────────────────────────────

export type Celda = string | number | boolean | Date | null | undefined;

/** Texto de una celda: sin caracteres de control ni invisibles, sin espacios de más, recortado. */
export function textoCelda(v: Celda, max = 200): string {
  if (v == null) return "";
  const s = v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
  return s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Número de una celda: acepta «$1,200.50», «1 200», «12.5 kg». null si no hay número o es negativo. */
export function numeroCelda(v: Celda): number | null {
  if (typeof v === "number") return Number.isFinite(v) && v >= 0 && v <= 1e9 ? v : null;
  const s = textoCelda(v, 40).replace(/[$\s]/g, "").replace(/[a-zA-ZÀ-ÿ.]+$/u, "");
  if (!s) return null;
  // «1.234,50» (coma decimal) o «1,234.50» (coma de miles).
  const limpio = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) ? s.replace(/\./g, "").replace(",", ".") : /^\d+,\d{1,2}$/.test(s) ? s.replace(",", ".") : s.replace(/,/g, "");
  const n = Number(limpio);
  return Number.isFinite(n) && n >= 0 && n <= 1e9 ? n : null;
}

export function siNoCelda(v: Celda): boolean {
  if (typeof v === "boolean") return v;
  const s = normalizar(textoCelda(v, 20));
  return ["si", "s", "x", "1", "true", "verdadero", "fiado", "credito", "debe", "pendiente"].includes(s);
}

export function tipoContactoCelda(v: Celda): TipoContacto | undefined {
  const s = normalizar(textoCelda(v, 30));
  if (!s) return undefined;
  const cliente = /client|comprador/.test(s), proveedor = /proveed|surt|vendedor/.test(s);
  if (/ambo|los dos/.test(s) || (cliente && proveedor)) return "ambos";
  return cliente ? "cliente" : proveedor ? "proveedor" : undefined;
}

/** Fecha de una celda (Date de Excel, «dd/mm/aaaa», «aaaa-mm-dd» o número de serie de Excel). null si no se entiende o está fuera de rango. */
export function fechaCelda(v: Celda, ahora = Date.now()): Date | null {
  let d: Date | null = null;
  if (v instanceof Date) d = v;
  else if (typeof v === "number" && v > 20000 && v < 80000) d = new Date(Math.round((v - 25569) * 86_400_000) + 12 * 3_600_000);
  else {
    const s = textoCelda(v, 20);
    let m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(s);
    if (m) {
      const a = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
      d = new Date(Date.UTC(a, Number(m[2]) - 1, Number(m[1]), 18));
      if (d.getUTCDate() !== Number(m[1])) d = null;
    } else if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) {
      d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 18));
    }
  }
  if (!d || Number.isNaN(d.getTime())) return null;
  if (d.getTime() > ahora + 86_400_000 || d.getTime() < ahora - ANOS_ATRAS * 366 * 86_400_000) return null;
  return d;
}

// ── Columnas ────────────────────────────────────────────────────────────────

/** Qué columna del archivo corresponde a cada campo. Exacto primero; luego «contiene» (p. ej. «Precio de venta ($)»). */
export function mapearColumnas(encabezados: Celda[], tipo: TipoImport): { indices: Record<string, number>; faltan: string[] } {
  const enc = encabezados.map((e) => normalizar(textoCelda(e, 60)));
  const usados = new Set<number>();
  const indices: Record<string, number> = {};
  const cols = PLANTILLAS[tipo].columnas;
  for (const pasada of ["exacto", "contiene"] as const) {
    for (const c of cols) {
      if (c.clave in indices) continue;
      const opciones = [normalizar(c.titulo), ...c.sinonimos.map(normalizar)];
      const i = enc.findIndex((e, j) => !usados.has(j) && !!e && (pasada === "exacto" ? opciones.includes(e) : opciones.some((o) => o.length >= 4 && (e.startsWith(`${o} `) || e.endsWith(` ${o}`)))));
      if (i >= 0) { indices[c.clave] = i; usados.add(i); }
    }
  }
  return { indices, faltan: cols.filter((c) => c.requerida && !(c.clave in indices)).map((c) => c.titulo) };
}

/** Fila de encabezados: la primera (de las 10 primeras) con más celdas de texto. */
export function filaEncabezados(filas: Celda[][]): number {
  let mejor = 0, puntos = -1;
  filas.slice(0, 10).forEach((f, i) => {
    const p = f.filter((c) => typeof c === "string" && /[a-zA-ZÀ-ÿ]/.test(c)).length;
    if (p > puntos) { puntos = p; mejor = i; }
  });
  return mejor;
}

/**
 * Adivina qué es el archivo por sus encabezados (para cuando llega por WhatsApp sin decir qué es).
 * Gana el tipo con todas sus columnas obligatorias y más columnas reconocidas; las palabras «proveedor»,
 * «cliente», «a deber» o «existencia» desempatan entre compras, ventas y productos.
 */
export function detectarTipo(encabezados: Celda[], permitidos: TipoImport[] = TIPOS_IMPORT): TipoImport | null {
  const enc = encabezados.map((e) => normalizar(textoCelda(e, 60))).join(" | ");
  let mejor: TipoImport | null = null, puntos = 0;
  for (const tipo of permitidos) {
    const { indices, faltan } = mapearColumnas(encabezados, tipo);
    if (faltan.length) continue;
    let p = Object.keys(indices).length;
    if (tipo === "compras" && /proveed/.test(enc)) p += 3;
    if (tipo === "ventas" && /client|a deber|fiado|credito/.test(enc)) p += 3;
    if (tipo === "productos" && /existenc|stock|inventario|minimo|precio de venta/.test(enc)) p += 3;
    if (tipo === "contactos" && /telefono|celular|whatsapp/.test(enc) && !/cantidad/.test(enc)) p += 3;
    if (tipo === "pagos" && /abono|pago/.test(enc) && !/producto|cantidad/.test(enc)) p += 3;
    if (p > puntos) { puntos = p; mejor = tipo; }
  }
  return mejor;
}

// ── Filas ───────────────────────────────────────────────────────────────────

export interface FilaImport {
  fila: number;
  producto?: string; unidad?: string; existencia?: number | null; minimo?: number | null; costo?: number | null; precio?: number | null; sku?: string;
  nombre?: string; telefono?: string; tipo?: TipoContacto; nota?: string;
  fecha?: Date | null; cantidad?: number; contraparte?: string; monto?: number | null; fiado?: boolean;
}
export interface ErrorFila { fila: number; motivo: string }

/** Convierte las filas del archivo en filas válidas y anota por qué se saltó cada una (número de fila como en Excel). */
export function prepararFilas(tipo: TipoImport, filas: Celda[][], indices: Record<string, number>, inicio: number, ahora = Date.now()): { filas: FilaImport[]; errores: ErrorFila[]; vacias: number } {
  const salida: FilaImport[] = [], errores: ErrorFila[] = [];
  let vacias = 0;
  const cel = (f: Celda[], clave: string) => (clave in indices ? f[indices[clave]] : undefined);
  const txt = (f: Celda[], clave: string, max: number) => textoCelda(cel(f, clave), max);
  const columnas = PLANTILLAS[tipo].columnas;
  filas.forEach((f, i) => {
    const fila = inicio + i + 1;
    if (!f.some((c) => textoCelda(c, 5))) { vacias++; return; }
    const r: FilaImport = { fila };
    for (const c of columnas) {
      if (!(c.clave in indices)) continue;
      const v = cel(f, c.clave);
      const vacio = !textoCelda(v, 5);
      switch (c.formato) {
        case "texto": (r as unknown as Record<string, unknown>)[c.clave] = txt(f, c.clave, c.max ?? 200) || undefined; break;
        case "numero": {
          const n = vacio ? null : numeroCelda(v);
          if (!vacio && n === null) { errores.push({ fila, motivo: `«${c.titulo}» no es un número` }); return; }
          (r as unknown as Record<string, unknown>)[c.clave] = n;
          break;
        }
        case "si_no": r.fiado = siNoCelda(v); break;
        case "tipo_contacto": r.tipo = tipoContactoCelda(v); break;
        case "telefono": {
          const t = vacio ? "" : canonicoNumero(textoCelda(v, 30));
          if (!vacio && !t) { errores.push({ fila, motivo: "el teléfono no parece un celular de 10 dígitos" }); return; }
          r.telefono = t || undefined;
          break;
        }
        case "fecha": {
          const d = vacio ? null : fechaCelda(v, ahora);
          if (!vacio && !d) { errores.push({ fila, motivo: "fecha no válida (usa dd/mm/aaaa, no futura ni de hace más de 3 años)" }); return; }
          r.fecha = d;
          break;
        }
      }
    }
    if (tipo === "contactos" ? !r.nombre : tipo === "pagos" ? !r.contraparte : !r.producto) { errores.push({ fila, motivo: "falta el nombre" }); return; }
    if ((tipo === "compras" || tipo === "ventas") && !(r.cantidad && r.cantidad > 0)) { errores.push({ fila, motivo: "falta la cantidad" }); return; }
    if (tipo === "pagos" && !(r.monto && r.monto > 0)) { errores.push({ fila, motivo: "falta el monto" }); return; }
    if (tipo === "ventas" && r.fiado && !r.contraparte) { errores.push({ fila, motivo: "«A deber» necesita el nombre del cliente" }); return; }
    if (tipo === "ventas" && r.fiado && !r.monto) { errores.push({ fila, motivo: "«A deber» necesita el monto" }); return; }
    salida.push(r);
  });
  return { filas: salida, errores, vacias };
}

/** CSV con coma, punto y coma o tabulador (el que más aparezca en la primera línea), con comillas. */
export function leerCsv(texto: string): string[][] {
  const limpio = texto.replace(/^﻿/, "");
  const primera = limpio.split(/\r?\n/, 1)[0] ?? "";
  const sep = [",", ";", "\t"].sort((a, b) => primera.split(b).length - primera.split(a).length)[0];
  const filas: string[][] = [];
  let fila: string[] = [], campo = "", comillas = false;
  for (let i = 0; i < limpio.length; i++) {
    const ch = limpio[i];
    if (comillas) {
      if (ch === '"' && limpio[i + 1] === '"') { campo += '"'; i++; }
      else if (ch === '"') comillas = false;
      else campo += ch;
    } else if (ch === '"' && !campo) comillas = true;
    else if (ch === sep) { fila.push(campo); campo = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && limpio[i + 1] === "\n") i++;
      fila.push(campo); filas.push(fila); fila = []; campo = "";
      if (filas.length > MAX_FILAS + 20) break;
    } else campo += ch;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  return filas;
}

/** ¿El archivo parece Excel o CSV? Por tipo MIME o por extensión. */
export function formatoArchivo(nombre: string, mime: string): "xlsx" | "csv" | null {
  const n = nombre.toLowerCase(), m = mime.toLowerCase().split(";")[0].trim();
  if (n.endsWith(".xlsx") || m === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") return "xlsx";
  if (n.endsWith(".csv") || m === "text/csv" || m === "application/csv" || (m === "text/plain" && n.endsWith(".txt"))) return "csv";
  return null;
}

export interface Resumen { tipo: TipoImport; creados: number; actualizados: number; movimientos: number; errores: ErrorFila[]; omitidos?: string }

/** Respuesta corta del resultado (WhatsApp y tablero). */
export function textoResumen(r: Resumen): string {
  const p = PLANTILLAS[r.tipo];
  const partes: string[] = [];
  if (r.tipo === "productos") {
    if (r.creados) partes.push(`${r.creados} ${r.creados === 1 ? "producto nuevo" : "productos nuevos"}`);
    if (r.actualizados) partes.push(`${r.actualizados} actualizados`);
    if (r.movimientos) partes.push(`${r.movimientos} ${r.movimientos === 1 ? "ajuste" : "ajustes"} de existencia`);
  } else if (r.tipo === "contactos") {
    if (r.creados) partes.push(`${r.creados} nuevos`);
    if (r.actualizados) partes.push(`${r.actualizados} actualizados`);
  } else {
    partes.push(`${r.movimientos} ${r.movimientos === 1 ? "registro" : "registros"}`);
    if (r.creados) partes.push(`${r.creados} ${r.creados === 1 ? "producto nuevo" : "productos nuevos"}`);
  }
  const lineas = [`✅ Cargué tu Excel de ${p.nombre.toLowerCase()}: ${partes.join(", ") || "sin cambios"}.`];
  if (r.omitidos) lineas.push(r.omitidos);
  if (r.errores.length) {
    const muestra = r.errores.slice(0, 5).map((e) => `fila ${e.fila}: ${e.motivo}`).join("; ");
    lineas.push(`Me salté ${r.errores.length} ${r.errores.length === 1 ? "fila" : "filas"} (${muestra}${r.errores.length > 5 ? "…" : ""}).`);
  }
  return lineas.join("\n");
}

/** «DESHACER IMPORTACIÓN» (con o sin acento). */
export const esDeshacerImportacion = (t: string) => /^\s*deshacer\s+(la\s+)?importaci[oó]n\s*[.!]?\s*$/i.test(t);
