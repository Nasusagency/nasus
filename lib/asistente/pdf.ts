import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { calcularSaldos, calcularStock, fmtCantidad, fmtMonto, type Movimiento, type Pago, type Producto } from "./core";
import { camposActivos, mostrarValor, type CampoDef, type EsquemaNegocio } from "./esquema";
import type { FilaDirectorio } from "./directorio";
import { fmtPorcentaje, type FilaAvanzada } from "./inventario-avanzado";
import { DIAS_ANUNCIOS, fmtGasto, type ResumenAnuncios } from "./anuncios";

/**
 * PDF del tablero (inventario, por cobrar y movimientos). Fuentes estándar (Helvetica, WinAnsi): los caracteres
 * fuera de ese juego (emojis, etc.) se quitan para que nunca falle. Sin datos en consola.
 */

const ANCHO = 612, ALTO = 792, MARGEN = 40; // carta
const TINTA = rgb(0.05, 0.05, 0.08), GRIS = rgb(0.45, 0.45, 0.45), DORADO = rgb(0.58, 0.44, 0.18), LINEA = rgb(0.85, 0.85, 0.85);
const MAX_MOVIMIENTOS = 300;
const UTIL = ANCHO - 2 * MARGEN;
/** Columnas propias que caben en carta vertical; las demás siguen en el Excel. */
export const MAX_COLUMNAS_PROPIAS = 4;
const ANCHO_PROPIA = 72;

type Columna = { t: string; w: number; der?: boolean };

/**
 * Hace lugar a los campos propios: las columnas base se encogen en proporción y cada campo propio
 * (hasta MAX_COLUMNAS_PROPIAS) recibe un ancho fijo. Devuelve también cuántos quedaron fuera.
 */
export function columnasConPropias(base: Columna[], propias: CampoDef[]): { columnas: Columna[]; mostradas: CampoDef[]; fuera: number } {
  const mostradas = propias.slice(0, MAX_COLUMNAS_PROPIAS);
  if (!mostradas.length) return { columnas: base, mostradas, fuera: 0 };
  const libre = UTIL - mostradas.length * ANCHO_PROPIA;
  const sumaBase = base.reduce((s, c) => s + c.w, 0);
  const columnas = [
    ...base.map((c) => ({ ...c, w: Math.floor((c.w * libre) / sumaBase) })),
    ...mostradas.map((c) => ({ t: c.nombre, w: ANCHO_PROPIA, der: c.tipo === "numero" || c.tipo === "dinero" })),
  ];
  return { columnas, mostradas, fuera: propias.length - mostradas.length };
}

const celdasPropias = (campos: CampoDef[], extra: Record<string, unknown> | null | undefined) => campos.map((c) => mostrarValor(c, extra?.[c.clave]));

export interface DatosPropios { esquema: EsquemaNegocio; directorio?: FilaDirectorio[]; avanzado?: FilaAvanzada[]; anuncios?: ResumenAnuncios; tablas: Array<{ clave: string; nombre: string; registros: Array<{ datos: Record<string, unknown>; created_at: string }> }> }

/** Deja solo lo que Helvetica estándar puede dibujar (ASCII + Latin-1: acentos, ñ, ¿, ¡). */
export const textoPdf = (v: string | null | undefined) => (v ?? "").replace(/[\r\n\t\u202f\u2009]+/g, " ").replace(/[\u2026]/g, "...").replace(/[^\x20-\x7E\xA0-\xFF]/g, "").replace(/ {2,}/g, " ").trim();

const fechaTabla = (iso: string) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Mexico_City" }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`;
};
const fechaCorta = (iso: string) => new Intl.DateTimeFormat("es-MX", { dateStyle: "short", timeStyle: "short", timeZone: "America/Mexico_City" }).format(new Date(iso));

export async function generarPdfTablero(nombre: string, productos: Producto[], movs: Movimiento[], pagos: Pago[], ahora: Date = new Date(), propios?: DatosPropios): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(textoPdf(`Inventario ${nombre}`));
  doc.setProducer("Nasus Assistant");
  const normal = await doc.embedFont(StandardFonts.Helvetica);
  const negrita = await doc.embedFont(StandardFonts.HelveticaBold);
  let page: PDFPage = doc.addPage([ANCHO, ALTO]);
  let y = ALTO - MARGEN;

  const recortar = (t: string, font: PDFFont, size: number, max: number) => {
    let s = textoPdf(t);
    if (font.widthOfTextAtSize(s, size) <= max) return s;
    while (s && font.widthOfTextAtSize(`${s}...`, size) > max) s = s.slice(0, -1);
    return `${s}...`;
  };
  const nuevaPagina = () => { page = doc.addPage([ANCHO, ALTO]); y = ALTO - MARGEN; };
  const espacio = (alto: number) => { if (y - alto < MARGEN) nuevaPagina(); };
  const escribir = (t: string, x: number, size = 9, font = normal, color = TINTA, max = ANCHO - MARGEN - x) =>
    page.drawText(recortar(t, font, size, max), { x, y, size, font, color });

  // Encabezado
  escribir("NASUS ASSISTANT", MARGEN, 8, negrita, DORADO);
  y -= 22;
  escribir(nombre || "Mi negocio", MARGEN, 18, negrita);
  y -= 16;
  escribir(`Generado el ${fechaCorta(ahora.toISOString())} (hora de México)`, MARGEN, 9, normal, GRIS);
  y -= 26;

  const tabla = (titulo: string, columnas: Array<{ t: string; w: number; der?: boolean }>, filas: string[][], vacio: string) => {
    espacio(50);
    escribir(titulo, MARGEN, 12, negrita);
    y -= 18;
    const cabecera = () => {
      let x = MARGEN;
      for (const c of columnas) { const tx = recortar(c.t, negrita, 8, c.w - 6); page.drawText(tx, { x: c.der ? x + c.w - 6 - negrita.widthOfTextAtSize(tx, 8) : x, y, size: 8, font: negrita, color: GRIS }); x += c.w; }
      y -= 5;
      page.drawLine({ start: { x: MARGEN, y }, end: { x: ANCHO - MARGEN, y }, thickness: 0.6, color: LINEA });
      y -= 12;
    };
    cabecera();
    if (!filas.length) { escribir(vacio, MARGEN, 9, normal, GRIS); y -= 14; }
    for (const fila of filas) {
      if (y - 14 < MARGEN) { nuevaPagina(); cabecera(); }
      let x = MARGEN;
      fila.forEach((celda, i) => {
        const c = columnas[i];
        const tx = recortar(celda, normal, 9, c.w - 6);
        page.drawText(tx, { x: c.der ? x + c.w - 6 - normal.widthOfTextAtSize(tx, 9) : x, y, size: 9, font: normal, color: TINTA });
        x += c.w;
      });
      y -= 14;
    }
    y -= 14;
  };

  const nombreProd = new Map(productos.map((p) => [p.id, p]));
  const campos = propios?.esquema.campos ?? [];
  const notaFuera = (n: number) => (n > 0 ? ` (+${n} ${n === 1 ? "campo" : "campos"} en el Excel)` : "");
  const inv = columnasConPropias([{ t: "Producto", w: 260 }, { t: "Hay", w: 90, der: true }, { t: "Unidad", w: 90 }, { t: "Estado", w: 92 }], camposActivos(campos, "productos"));
  tabla(`Inventario${notaFuera(inv.fuera)}`, inv.columnas,
    calcularStock(productos, movs).map((f) => [f.producto.nombre, fmtCantidad(f.stock), f.producto.unidad, f.bajo ? "Bajo" : "OK", ...celdasPropias(inv.mostradas, f.producto.extra)]),
    "Todavía no hay productos.");

  const saldos = calcularSaldos(movs, pagos);
  const total = saldos.reduce((s, x) => s + x.saldo, 0);
  tabla("Por cobrar", [{ t: "Cliente", w: 350 }, { t: "Debe", w: 182, der: true }],
    [...saldos.map((s) => [s.contraparte, fmtMonto(s.saldo)]), ...(saldos.length ? [["Total", fmtMonto(total)]] : [])],
    "Nadie te debe nada.");

  const vivos = movs.filter((m) => !m.anulado_at).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const mov = columnasConPropias([{ t: "Fecha", w: 82 }, { t: "Tipo", w: 50 }, { t: "Producto", w: 140 }, { t: "Cantidad", w: 70, der: true }, { t: "Con", w: 110 }, { t: "Monto", w: 80, der: true }], camposActivos(campos, "movimientos"));
  tabla(`${vivos.length > MAX_MOVIMIENTOS ? `Movimientos (últimos ${MAX_MOVIMIENTOS}; todos están en el Excel)` : "Movimientos"}${notaFuera(mov.fuera)}`,
    mov.columnas,
    vivos.slice(0, MAX_MOVIMIENTOS).map((m) => {
      const p = nombreProd.get(m.producto_id);
      return [fechaTabla(m.created_at), m.tipo === "entrada" ? "Entrada" : "Salida", p?.nombre ?? "", `${fmtCantidad(m.cantidad)} ${p?.unidad ?? ""}`, m.contraparte ?? "", m.monto != null ? `${fmtMonto(m.monto)}${m.fiado ? " (a deber)" : ""}` : "", ...celdasPropias(mov.mostradas, m.extra)];
    }),
    "Sin movimientos todavía.");

  const pagosVivos = pagos.filter((p) => !p.anulado_at).sort((a, b) => b.created_at.localeCompare(a.created_at));
  if (pagosVivos.length) {
    tabla("Pagos recibidos", [{ t: "Fecha", w: 120 }, { t: "Cliente", w: 260 }, { t: "Monto", w: 152, der: true }],
      pagosVivos.slice(0, MAX_MOVIMIENTOS).map((p) => [fechaTabla(p.created_at), p.contraparte, fmtMonto(p.monto)]), "");
  }

  if (propios?.avanzado) {
    const a = propios.avanzado;
    tabla("Reorden y márgenes (últimos 30 días; * mínimo sugerido)",
      [{ t: "Producto", w: 112 }, { t: "Costo", w: 52, der: true }, { t: "Precio", w: 52, der: true }, { t: "Margen", w: 44, der: true }, { t: "Ganancia", w: 60, der: true }, { t: "Mínimo", w: 46, der: true }, { t: "Alcanza", w: 44, der: true }, { t: "Pedir", w: 54, der: true }, { t: "Proveedor", w: 68 }],
      a.slice(0, MAX_MOVIMIENTOS).map((f) => [f.producto, f.costo != null ? fmtMonto(f.costo) : "", f.precio != null ? fmtMonto(f.precio) : "", fmtPorcentaje(f.margen), f.utilidad != null && f.vendido ? fmtMonto(f.utilidad) : "", f.minimo != null ? `${fmtCantidad(f.minimo)}${f.minimoSugerido ? "*" : ""}` : "", f.alcanza != null ? `${f.alcanza} d` : "", f.pedir ? `${fmtCantidad(f.pedir)} ${f.unidad}` : "", f.proveedor]),
      "Aún no hay productos.");
  }

  if (propios?.anuncios) {
    const c = propios.anuncios.campanas;
    if (propios.anuncios.conResultados) tabla(`Anuncios (últimos ${DIAS_ANUNCIOS} días)`,
      [{ t: "Campaña", w: 160 }, { t: "Dónde", w: 46 }, { t: "Gasto", w: 70, der: true }, { t: "Clics", w: 56, der: true }, { t: "Por clic", w: 64, der: true }, { t: "Resultados", w: 66, der: true }, { t: "Costo c/u", w: 70, der: true }],
      c.slice(0, MAX_MOVIMIENTOS).map((x) => [x.campana, x.plataforma === "meta" ? "Meta" : "Google", fmtGasto(x.gasto, x.moneda), x.clics.toLocaleString("es-MX"), x.cpc != null ? fmtGasto(x.cpc, x.moneda) : "-", (x.resultados + x.conversaciones).toLocaleString("es-MX"), x.costoResultado != null ? fmtGasto(x.costoResultado, x.moneda) : "-"]),
      "");
    else tabla(`Anuncios (últimos ${DIAS_ANUNCIOS} días)`,
      [{ t: "Campaña", w: 190 }, { t: "Dónde", w: 54 }, { t: "Gasto", w: 80, der: true }, { t: "Impresiones", w: 74, der: true }, { t: "Clics", w: 60, der: true }, { t: "Por clic", w: 74, der: true }],
      c.slice(0, MAX_MOVIMIENTOS).map((x) => [x.campana, x.plataforma === "meta" ? "Meta" : "Google", fmtGasto(x.gasto, x.moneda), x.impresiones.toLocaleString("es-MX"), x.clics.toLocaleString("es-MX"), x.cpc != null ? fmtGasto(x.cpc, x.moneda) : "-"]),
      "Aún no hay datos de anuncios.");
  }

  if (propios?.directorio) {
    const d = propios.directorio;
    tabla(d.length > MAX_MOVIMIENTOS ? `Clientes y proveedores (${MAX_MOVIMIENTOS} de ${d.length}; todos en el Excel)` : "Clientes y proveedores",
      [{ t: "Nombre", w: 120 }, { t: "Tipo", w: 70 }, { t: "Teléfono", w: 70 }, { t: "Productos", w: 104 }, { t: "Vendido", w: 60, der: true }, { t: "Debe", w: 54, der: true }, { t: "Última", w: 54 }],
      d.slice(0, MAX_MOVIMIENTOS).map((f) => [f.nombre, f.tipo, f.telefono, f.productos, f.vendido ? fmtMonto(f.vendido) : "", f.debe > 0 ? fmtMonto(f.debe) : "", f.ultima ? fechaCorta(f.ultima).split(",")[0] : ""]),
      "Se agregan solos cuando registras con quién fue.");
  }

  // Tablas propias del negocio: fecha + hasta 6 campos repartidos en el ancho de la hoja.
  for (const t of propios?.tablas ?? []) {
    const todos = camposActivos(campos, `o:${t.clave}`);
    const cols = todos.slice(0, 6);
    const w = cols.length ? Math.floor((UTIL - 82) / cols.length) : UTIL - 82;
    const fuera = todos.length - cols.length;
    tabla(`${t.nombre}${t.registros.length > MAX_MOVIMIENTOS ? ` (últimos ${MAX_MOVIMIENTOS})` : ""}${notaFuera(fuera)}`,
      [{ t: "Fecha", w: 82 }, ...cols.map((c) => ({ t: c.nombre, w, der: c.tipo === "numero" || c.tipo === "dinero" }))],
      t.registros.slice(0, MAX_MOVIMIENTOS).map((r) => [fechaTabla(r.created_at), ...celdasPropias(cols, r.datos)]),
      "Sin registros todavía.");
  }

  const paginas = doc.getPages();
  paginas.forEach((pg, i) => pg.drawText(`${i + 1} / ${paginas.length}`, { x: ANCHO - MARGEN - 30, y: 20, size: 8, font: normal, color: GRIS }));
  return doc.save();
}
