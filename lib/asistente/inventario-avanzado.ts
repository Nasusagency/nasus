/**
 * Inventario avanzado (módulo «inventario_avanzado», Pro y Pro Max). Puro: sin red ni base.
 * - Mínimo sugerido: lo que se vende al día × días que tarda en llegar el surtido. El mínimo que fija el
 *   dueño siempre manda; la IA solo lo propone.
 * - Qué pedir: lo que está en o bajo su mínimo, con la cantidad para cubrir DIAS_COBERTURA, agrupado por
 *   el proveedor que más lo surte (directorio).
 * - Margen: precio vs costo y utilidad estimada de lo vendido en el periodo.
 */
import { calcularStock, fmtCantidad, fmtMonto, normalizar, redondear, type Movimiento, type Producto } from "./core";
import { fichasPorProducto, type Ficha } from "./directorio";

export const DIAS_CONSUMO = 30;
export const DIAS_REPOSICION = 7;
export const DIAS_COBERTURA = 14;

const DIA_MS = 86_400_000;

/** Promedio de salidas por día en la ventana. Si el producto es más nuevo que la ventana, divide entre sus días reales (mínimo 7). */
export function consumoDiario(movs: Movimiento[], productoId: string, ahora: Date = new Date(), dias = DIAS_CONSUMO): number {
  const desde = ahora.getTime() - dias * DIA_MS;
  let total = 0, primero = Infinity;
  for (const m of movs) {
    if (m.anulado_at || m.producto_id !== productoId) continue;
    const t = new Date(m.created_at).getTime();
    if (t < desde || t > ahora.getTime()) continue;
    primero = Math.min(primero, t);
    if (m.tipo === "salida") total += m.cantidad;
  }
  if (!total) return 0;
  const diasReales = Math.min(dias, Math.max(7, Math.ceil((ahora.getTime() - primero) / DIA_MS)));
  return redondear(total / diasReales);
}

export interface FilaReorden {
  producto: Producto;
  stock: number;
  consumoDia: number;
  minimo: number | null;
  minimoSugerido: boolean;
  /** Días que alcanza lo que hay al ritmo actual (null = no se vende). */
  alcanza: number | null;
  pedir: number;
  proveedor: string | null;
}

const entero = (n: number) => Math.ceil(n - 1e-9);

/** Mínimo efectivo: el del dueño o el sugerido por consumo. */
export const minimoSugerido = (consumoDia: number) => (consumoDia > 0 ? entero(consumoDia * DIAS_REPOSICION) : null);

export function analizarInventario(productos: Producto[], movs: Movimiento[], fichas: Ficha[] = [], ahora: Date = new Date()): FilaReorden[] {
  return calcularStock(productos, movs).map(({ producto, stock }) => {
    const consumoDia = consumoDiario(movs, producto.id, ahora);
    const sugerido = minimoSugerido(consumoDia);
    const minimo = producto.stock_minimo ?? sugerido;
    const objetivo = Math.max(minimo ?? 0, entero(consumoDia * DIAS_COBERTURA) + (minimo ?? 0));
    const bajo = minimo != null ? stock <= minimo : stock <= 0;
    return {
      producto, stock, consumoDia, minimo,
      minimoSugerido: producto.stock_minimo == null && sugerido != null,
      alcanza: consumoDia > 0 ? Math.max(0, Math.floor(stock / consumoDia)) : null,
      pedir: bajo ? Math.max(0, entero(objetivo - stock)) : 0,
      proveedor: fichasPorProducto(fichas, producto.nombre, "proveedor").find((x) => normalizar(x.linea.producto) === normalizar(producto.nombre))?.ficha.nombre ?? null,
    };
  });
}

export const porPedir = (filas: FilaReorden[]) => filas.filter((f) => f.pedir > 0).sort((a, b) => (a.alcanza ?? Infinity) - (b.alcanza ?? Infinity));

export function formatearReorden(filas: FilaReorden[]): string {
  const lista = porPedir(filas);
  if (!lista.length) {
    const sinDatos = filas.every((f) => f.consumoDia === 0);
    return sinDatos ? "✅ No hay nada por pedir. Cuando registres ventas calculo cuánto se mueve cada producto y te aviso qué pedir." : "✅ Todo está arriba de su mínimo. No hay nada por pedir.";
  }
  const grupos = new Map<string, FilaReorden[]>();
  for (const f of lista) {
    const k = f.proveedor ?? "";
    grupos.set(k, [...(grupos.get(k) ?? []), f]);
  }
  const bloques = [...grupos.entries()].sort(([a], [b]) => (a ? 0 : 1) - (b ? 0 : 1)).map(([prov, fs]) => {
    const lineas = fs.map((f) => `• ${f.producto.nombre}: pedir ${fmtCantidad(f.pedir)} ${f.producto.unidad} (hay ${fmtCantidad(f.stock)}${f.alcanza != null ? `, alcanza ~${f.alcanza} ${f.alcanza === 1 ? "día" : "días"}` : ""})`);
    return `${prov ? `🚚 Pedido para ${prov}:` : "🛒 Sin proveedor registrado:"}\n${lineas.join("\n")}`;
  });
  const sugeridos = lista.some((f) => f.minimoSugerido);
  return `📦 Por pedir (para ${DIAS_COBERTURA} días):\n\n${bloques.join("\n\n")}${sugeridos ? `\n\nLos mínimos los calculé con lo que vendes al día y ${DIAS_REPOSICION} días de surtido. Si quieres otro, dime «el mínimo de azúcar es 20».` : ""}`;
}

export interface FilaMargen {
  producto: Producto;
  margen: number | null;
  vendido: number;
  ingreso: number;
  costoVendido: number | null;
  utilidad: number | null;
  /** Alguna venta sin monto y el producto sin precio. */
  sinPrecio: boolean;
}

/** Margen por producto en los últimos `dias`. El ingreso usa el monto registrado; si no hay, precio × cantidad. */
export function calcularMargenes(productos: Producto[], movs: Movimiento[], ahora: Date = new Date(), dias = DIAS_CONSUMO): FilaMargen[] {
  const desde = ahora.getTime() - dias * DIA_MS;
  return productos.map((p) => {
    let vendido = 0, ingreso = 0, sinPrecio = false;
    for (const m of movs) {
      if (m.anulado_at || m.producto_id !== p.id || m.tipo !== "salida") continue;
      const t = new Date(m.created_at).getTime();
      if (t < desde || t > ahora.getTime()) continue;
      vendido += m.cantidad;
      if (m.monto != null) ingreso += m.monto;
      else if (p.precio != null) ingreso += p.precio * m.cantidad;
      else sinPrecio = true;
    }
    const margen = p.precio && p.costo != null ? redondear((p.precio - p.costo) / p.precio, 4) : null;
    const costoVendido = p.costo != null ? redondear(p.costo * vendido, 2) : null;
    // Si alguna venta no trae monto ni hay precio, el ingreso está incompleto: no se inventa la ganancia.
    return { producto: p, margen, vendido: redondear(vendido), ingreso: redondear(ingreso, 2), costoVendido, utilidad: costoVendido != null && !sinPrecio ? redondear(ingreso - costoVendido, 2) : null, sinPrecio };
  }).sort((a, b) => (b.utilidad ?? -Infinity) - (a.utilidad ?? -Infinity) || a.producto.nombre.localeCompare(b.producto.nombre, "es"));
}

export const fmtPorcentaje = (n: number | null) => (n == null ? "" : `${Math.round(n * 100)}%`);

export function formatearMargenes(filas: FilaMargen[], filtro?: string): string {
  const conDatos = filas.filter((f) => f.producto.costo != null || f.producto.precio != null || f.vendido > 0);
  if (!conDatos.some((f) => f.producto.costo != null)) return "Para calcular tu margen necesito el costo de tus productos. Dime, por ejemplo: «el azúcar me cuesta $22 el kg y la vendo a $30».";
  const lineas = conDatos.slice(0, 15).map((f) => {
    const partes = [
      f.producto.costo != null ? `costo ${fmtMonto(f.producto.costo)}` : "sin costo",
      f.producto.precio != null ? `precio ${fmtMonto(f.producto.precio)}` : null,
      f.margen != null ? `margen ${fmtPorcentaje(f.margen)}` : null,
    ].filter(Boolean).join(" · ");
    const ventas = f.vendido <= 0 ? "" : f.sinPrecio
      ? `\n  Vendiste ${fmtCantidad(f.vendido)} ${f.producto.unidad} (sin precio: no calculo su ganancia)`
      : `\n  Vendiste ${fmtCantidad(f.vendido)} ${f.producto.unidad} · ${fmtMonto(f.ingreso)}${f.utilidad != null ? ` · ganancia ~${fmtMonto(f.utilidad)}` : ""}`;
    return `• ${f.producto.nombre}: ${partes}${ventas}`;
  });
  const total = conDatos.reduce((s, f) => s + (f.utilidad ?? 0), 0);
  const sinCosto = conDatos.filter((f) => f.vendido > 0 && f.utilidad == null).length;
  return `💹 Margen${filtro ? ` de ${filtro}` : ""} (últimos ${DIAS_CONSUMO} días):\n${lineas.join("\n")}${!filtro && total ? `\n\nGanancia estimada: ${fmtMonto(redondear(total, 2))}` : ""}${sinCosto ? `\n(${sinCosto} ${sinCosto === 1 ? "producto vendido no tiene" : "productos vendidos no tienen"} costo o precio: no entran en la ganancia.)` : ""}`;
}

/** Valida los datos base que dicta el dueño. Devuelve solo lo que vino bien. */
export function limpiarDatosBase(raw: Record<string, unknown>): { costo?: number; precio?: number; sku?: string; stock_minimo?: number } {
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 1e9 ? redondear(v, 2) : undefined);
  const out: { costo?: number; precio?: number; sku?: string; stock_minimo?: number } = {};
  const costo = num(raw.costo), precio = num(raw.precio);
  const minimo = typeof raw.minimo === "number" && Number.isFinite(raw.minimo) && raw.minimo >= 0 && raw.minimo < 1e9 ? redondear(raw.minimo) : undefined;
  if (costo !== undefined) out.costo = costo;
  if (precio !== undefined) out.precio = precio;
  if (minimo !== undefined) out.stock_minimo = minimo;
  if (typeof raw.sku === "string") { const s = raw.sku.replace(/\s+/g, " ").trim().slice(0, 40); if (s) out.sku = s; }
  return out;
}

/** Fila común para tablero, Excel y PDF. */
export interface FilaAvanzada {
  producto: string; unidad: string; sku: string; costo: number | null; precio: number | null; margen: number | null;
  vendido: number; utilidad: number | null; consumoDia: number; minimo: number | null; minimoSugerido: boolean;
  alcanza: number | null; pedir: number; proveedor: string;
}
export function filasAvanzadas(productos: Producto[], movs: Movimiento[], fichas: Ficha[] = [], ahora: Date = new Date()): FilaAvanzada[] {
  const margenes = new Map(calcularMargenes(productos, movs, ahora).map((m) => [m.producto.id, m]));
  return analizarInventario(productos, movs, fichas, ahora).map((r) => {
    const m = margenes.get(r.producto.id);
    return {
      producto: r.producto.nombre, unidad: r.producto.unidad, sku: r.producto.sku ?? "",
      costo: r.producto.costo ?? null, precio: r.producto.precio ?? null, margen: m?.margen ?? null,
      vendido: m?.vendido ?? 0, utilidad: m?.utilidad ?? null,
      consumoDia: r.consumoDia, minimo: r.minimo, minimoSugerido: r.minimoSugerido, alcanza: r.alcanza, pedir: r.pedir, proveedor: r.proveedor ?? "",
    };
  });
}
