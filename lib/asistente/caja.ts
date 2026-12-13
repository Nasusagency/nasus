/**
 * Punto de venta del tablero («Caja»), fase 1. Puro: sin red ni base, se prueba sin nada.
 * No tiene catálogo propio: se alimenta de lo que el negocio ya registra (productos, ventas y clientes).
 * - Productos: los más vendidos primero; precio = el del producto (inventario avanzado) o el último al que se vendió.
 * - Clientes: quien ya aparece en ventas o en el directorio, el más reciente primero, con lo que debe.
 * Una venta de caja se guarda como movimientos de salida normales (nota «Caja»), así inventario, cobros,
 * directorio, Excel y automatizaciones la ven igual que una venta por WhatsApp.
 */
import { calcularSaldos, normalizar, type Movimiento, type Pago, type Producto } from "./core";

export const NOTA_CAJA = "Caja";
export const MAX_LINEAS = 30;
const DIAS_POPULARES = 60;

export interface ProductoCaja { id: string; nombre: string; unidad: string; precio: number | null; vendidos: number }
export interface ClienteCaja { nombre: string; telefono: string | null; debe: number; ultima: string | null }

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Productos para la caja: más vendidos (60 días) primero y precio sugerido. */
export function catalogoCaja(productos: Producto[], movs: Movimiento[], ahora = Date.now()): ProductoCaja[] {
  const desde = ahora - DIAS_POPULARES * 86_400_000;
  const vendidos = new Map<string, number>();
  const ultimoPrecio = new Map<string, number>();
  // listarMovimientos llega del más reciente al más viejo: el primer precio visto es el último.
  for (const m of movs) {
    if (m.anulado_at || m.tipo !== "salida") continue;
    if (Date.parse(m.created_at) >= desde) vendidos.set(m.producto_id, (vendidos.get(m.producto_id) ?? 0) + 1);
    if (!ultimoPrecio.has(m.producto_id) && m.monto != null && m.monto > 0 && m.cantidad > 0) ultimoPrecio.set(m.producto_id, r2(m.monto / m.cantidad));
  }
  return productos
    .map((p) => ({ id: p.id, nombre: p.nombre, unidad: p.unidad, precio: p.precio != null && p.precio > 0 ? p.precio : ultimoPrecio.get(p.id) ?? null, vendidos: vendidos.get(p.id) ?? 0 }))
    .sort((a, b) => b.vendidos - a.vendidos || a.nombre.localeCompare(b.nombre, "es"));
}

/** Clientes conocidos: de las ventas y del directorio (con teléfono si lo tiene), el más reciente primero. */
export function clientesCaja(movs: Movimiento[], pagos: Pago[], contactos: Array<{ nombre: string; telefono: string | null }> = []): ClienteCaja[] {
  const mapa = new Map<string, ClienteCaja>();
  for (const m of movs) {
    if (m.anulado_at || m.tipo !== "salida" || !m.contraparte) continue;
    const k = normalizar(m.contraparte);
    if (!k) continue;
    const c = mapa.get(k);
    if (!c) mapa.set(k, { nombre: m.contraparte, telefono: null, debe: 0, ultima: m.created_at });
    else if (!c.ultima || m.created_at > c.ultima) c.ultima = m.created_at;
  }
  for (const c of contactos) {
    const k = normalizar(c.nombre);
    if (!k) continue;
    const x = mapa.get(k);
    if (x) x.telefono = x.telefono ?? c.telefono;
    else mapa.set(k, { nombre: c.nombre, telefono: c.telefono, debe: 0, ultima: null });
  }
  for (const s of calcularSaldos(movs, pagos)) {
    const x = mapa.get(normalizar(s.contraparte));
    if (x) x.debe = r2(s.saldo);
  }
  return [...mapa.values()].sort((a, b) => (b.ultima ?? "").localeCompare(a.ultima ?? "") || a.nombre.localeCompare(b.nombre, "es"));
}

export type FormaCobro = "contado" | "fiado" | "abono";
export interface LineaVenta { productoId: string | null; nombre: string | null; unidad: string; cantidad: number; precio: number | null }
export interface Venta { lineas: LineaVenta[]; cliente: string | null; forma: FormaCobro; abono: number | null }
export interface VentaValida extends Venta { total: number }

const texto = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().replace(/\s+/g, " ").slice(0, max) : null);
const numero = (v: unknown, max: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 && n <= max ? n : null;
};

/** Valida lo que manda el navegador. Error = código para mostrar con `MENSAJES_CAJA`. */
export function validarVenta(raw: unknown): { ok: true; venta: VentaValida } | { ok: false; codigo: string } {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (!Array.isArray(o.lineas) || !o.lineas.length) return { ok: false, codigo: "sin_productos" };
  if (o.lineas.length > MAX_LINEAS) return { ok: false, codigo: "demasiadas_lineas" };
  const lineas: LineaVenta[] = [];
  for (const l of o.lineas) {
    const x = (l && typeof l === "object" ? l : {}) as Record<string, unknown>;
    const productoId = typeof x.productoId === "string" && /^[0-9a-f-]{36}$/i.test(x.productoId) ? x.productoId : null;
    const nombre = productoId ? null : texto(x.nombre, 80);
    const cantidad = numero(x.cantidad, 1e6);
    const precio = x.precio == null || x.precio === "" ? null : numero(x.precio, 1e7);
    if ((!productoId && !nombre) || !cantidad) return { ok: false, codigo: "linea_invalida" };
    if (x.precio != null && x.precio !== "" && precio == null) return { ok: false, codigo: "precio_invalido" };
    lineas.push({ productoId, nombre, unidad: texto(x.unidad, 20) ?? "pza", cantidad: Math.round(cantidad * 1000) / 1000, precio: precio == null ? null : r2(precio) });
  }
  const total = r2(lineas.reduce((s, l) => s + (l.precio ?? 0) * l.cantidad, 0));
  const forma: FormaCobro = o.forma === "fiado" || o.forma === "abono" ? o.forma : "contado";
  const cliente = texto(o.cliente, 80);
  let abono: number | null = null;
  if (forma !== "contado") {
    if (!cliente) return { ok: false, codigo: "fiado_sin_cliente" };
    if (total <= 0) return { ok: false, codigo: "fiado_sin_precio" };
    if (forma === "abono") {
      abono = numero(o.abono, 1e9);
      if (!abono || abono >= total) return { ok: false, codigo: "abono_invalido" };
      abono = r2(abono);
    }
  }
  return { ok: true, venta: { lineas, cliente, forma, abono, total } };
}

export const MENSAJES_CAJA: Record<string, string> = {
  sin_productos: "Agrega al menos un producto.", demasiadas_lineas: `Hasta ${MAX_LINEAS} productos por venta.`,
  linea_invalida: "Revisa las cantidades.", precio_invalido: "Revisa los precios.",
  fiado_sin_cliente: "Para fiar, escribe a quién.", fiado_sin_precio: "Para fiar, pon el precio de lo que se lleva.",
  abono_invalido: "El abono debe ser mayor a 0 y menor al total.", producto_no_encontrado: "Uno de los productos ya no existe. Recarga la página.",
  tope_productos: "Tu plan ya llegó a su máximo de productos distintos.", bloqueado: "Tu prueba terminó o llegó a su límite de movimientos.",
  cupo: "No alcanzan los movimientos que te quedan en la prueba para esta venta.",
};

const pesos = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
const cant = (n: number) => Number.isInteger(n) ? String(n) : String(n).replace(/(\.\d*?)0+$/, "$1");

/** Ticket en texto (para copiar o mandar por WhatsApp al cliente). Nombres ya resueltos. */
export function ticketTexto(negocio: string, lineas: Array<{ nombre: string; unidad: string; cantidad: number; precio: number | null }>, v: { total: number; forma: FormaCobro; abono: number | null; cliente: string | null; debeAhora?: number | null }, fecha: string): string {
  const filas = lineas.map((l) => `• ${cant(l.cantidad)} ${l.unidad} ${l.nombre}${l.precio != null ? ` — ${pesos(r2(l.precio * l.cantidad))}` : ""}`);
  const pie = v.forma === "contado" ? "Pagado" : v.forma === "abono" ? `Abonó ${pesos(v.abono ?? 0)} · queda ${pesos(r2(v.total - (v.abono ?? 0)))}` : "A cuenta";
  return [`🧾 ${negocio}`, fecha, v.cliente ? `Cliente: ${v.cliente}` : null, "", ...filas, "", `Total: ${pesos(v.total)}`, pie,
    v.debeAhora != null && v.debeAhora > 0 ? `Saldo total pendiente: ${pesos(v.debeAhora)}` : null, "", "¡Gracias por tu compra!"]
    .filter((x) => x !== null).join("\n");
}
