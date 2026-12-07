/**
 * Directorio de clientes y proveedores (módulo «directorio», Pro y Pro Max). Puro: sin red ni base.
 * Se llena solo: cada contraparte de un movimiento es un contacto. Una salida la vuelve cliente y una
 * entrada, proveedor. La ficha se calcula de los movimientos y pagos; la tabla asistente_contactos
 * solo agrega teléfono, nota y el tipo que diga el dueño.
 */
import { calcularSaldos, fmtCantidad, fmtFecha, fmtMonto, normalizar, redondear, type Movimiento, type Pago, type Producto } from "./core";

export type TipoContacto = "cliente" | "proveedor" | "ambos";
export interface Contacto { id: string; nombre: string; clave: string; tipo: TipoContacto | null; telefono: string | null; nota: string | null }

export interface LineaProducto { producto: string; unidad: string; cantidad: number; veces: number }
export interface Ficha {
  clave: string;
  nombre: string;
  tipo: TipoContacto | null;
  telefono: string | null;
  nota: string | null;
  /** Salidas hacia el contacto (le vendiste). */
  ventas: number;
  totalVentas: number;
  /** Entradas desde el contacto (te surtió). */
  compras: number;
  totalCompras: number;
  debe: number;
  ultima: string | null;
  /** Lo que más le vendes (cliente) o le compras (proveedor), por número de veces. */
  productosVenta: LineaProducto[];
  productosCompra: LineaProducto[];
}

export const MAX_CONTACTOS = 500;
export const esTipoContacto = (v: unknown): v is TipoContacto => v === "cliente" || v === "proveedor" || v === "ambos";

const combinar = (a: TipoContacto | null, b: TipoContacto | null): TipoContacto | null => (!a ? b : !b || a === b ? a : "ambos");

/** Tipo que se ve: el que dijo el dueño manda; si no, el que sale de los movimientos. */
export const tipoFicha = (f: Pick<Ficha, "ventas" | "compras">, dicho: TipoContacto | null): TipoContacto | null =>
  dicho ?? combinar(f.ventas ? "cliente" : null, f.compras ? "proveedor" : null);

export function calcularFichas(contactos: Contacto[], movs: Movimiento[], pagos: Pago[], productos: Producto[]): Ficha[] {
  const prod = new Map(productos.map((p) => [p.id, p]));
  const fichas = new Map<string, Ficha & { _pv: Map<string, LineaProducto>; _pc: Map<string, LineaProducto>; _tipo: TipoContacto | null }>();
  const obtener = (nombre: string) => {
    const clave = normalizar(nombre);
    if (!clave) return null;
    let f = fichas.get(clave);
    if (!f) {
      f = { clave, nombre: nombre.trim(), tipo: null, telefono: null, nota: null, ventas: 0, totalVentas: 0, compras: 0, totalCompras: 0, debe: 0, ultima: null, productosVenta: [], productosCompra: [], _pv: new Map(), _pc: new Map(), _tipo: null };
      fichas.set(clave, f);
    }
    return f;
  };
  for (const c of contactos) {
    const f = obtener(c.nombre);
    if (!f) continue;
    f.nombre = c.nombre; f._tipo = c.tipo; f.telefono = c.telefono; f.nota = c.nota;
  }
  for (const m of movs) {
    if (m.anulado_at || !m.contraparte) continue;
    const f = obtener(m.contraparte);
    if (!f) continue;
    const p = prod.get(m.producto_id);
    const lineas = m.tipo === "salida" ? f._pv : f._pc;
    if (m.tipo === "salida") { f.ventas++; f.totalVentas += m.monto ?? 0; } else { f.compras++; f.totalCompras += m.monto ?? 0; }
    if (p) {
      const l = lineas.get(p.id) ?? { producto: p.nombre, unidad: p.unidad, cantidad: 0, veces: 0 };
      l.cantidad += m.cantidad; l.veces++;
      lineas.set(p.id, l);
    }
    if (!f.ultima || m.created_at > f.ultima) f.ultima = m.created_at;
  }
  for (const p of pagos) {
    if (p.anulado_at) continue;
    const f = obtener(p.contraparte);
    if (f && (!f.ultima || p.created_at > f.ultima)) f.ultima = p.created_at;
  }
  const saldos = new Map(calcularSaldos(movs, pagos).map((s) => [normalizar(s.contraparte), s.saldo]));
  const ordenar = (m: Map<string, LineaProducto>) => [...m.values()].map((l) => ({ ...l, cantidad: redondear(l.cantidad) })).sort((a, b) => b.veces - a.veces || b.cantidad - a.cantidad);
  return [...fichas.values()]
    .map(({ _pv, _pc, _tipo, ...f }) => ({
      ...f,
      tipo: tipoFicha(f, _tipo),
      totalVentas: redondear(f.totalVentas, 2),
      totalCompras: redondear(f.totalCompras, 2),
      debe: saldos.get(f.clave) ?? 0,
      productosVenta: ordenar(_pv),
      productosCompra: ordenar(_pc),
    }))
    .sort((a, b) => (b.ultima ?? "").localeCompare(a.ultima ?? "") || a.nombre.localeCompare(b.nombre, "es"));
}

/** Busca por nombre: exacto primero; si no, el que lo contiene. */
export function buscarFichas(fichas: Ficha[], q: string): Ficha[] {
  const n = normalizar(q);
  if (!n) return [];
  const exacta = fichas.filter((f) => f.clave === n);
  return exacta.length ? exacta : fichas.filter((f) => f.clave.includes(n) || n.includes(f.clave));
}

/** Quién te vende (o a quién le vendes) un producto. */
export function fichasPorProducto(fichas: Ficha[], producto: string, tipo: "cliente" | "proveedor"): Array<{ ficha: Ficha; linea: LineaProducto }> {
  const q = normalizar(producto);
  if (!q) return [];
  const out: Array<{ ficha: Ficha; linea: LineaProducto }> = [];
  for (const f of fichas) {
    const linea = (tipo === "proveedor" ? f.productosCompra : f.productosVenta).find((l) => { const n = normalizar(l.producto); return n.includes(q) || q.includes(n); });
    if (linea) out.push({ ficha: f, linea });
  }
  return out.sort((a, b) => b.linea.veces - a.linea.veces);
}

const ETIQUETA: Record<TipoContacto, string> = { cliente: "Cliente", proveedor: "Proveedor", ambos: "Cliente y proveedor" };
export const etiquetaTipo = (t: TipoContacto | null) => (t ? ETIQUETA[t] : "Contacto");
const lineasProducto = (l: LineaProducto[]) => l.slice(0, 3).map((x) => `${x.producto} (${fmtCantidad(x.cantidad)} ${x.unidad}, ${x.veces} ${x.veces === 1 ? "vez" : "veces"})`).join(", ");
const telefonoLegible = (t: string) => (t.length === 12 && t.startsWith("52") ? t.slice(2) : t);

export function formatearFicha(f: Ficha): string {
  const l = [`👤 ${f.nombre} · ${etiquetaTipo(f.tipo)}`];
  if (f.telefono) l.push(`📞 ${telefonoLegible(f.telefono)}`);
  if (f.ventas) l.push(`Le vendiste ${f.ventas} ${f.ventas === 1 ? "vez" : "veces"}${f.totalVentas ? ` · ${fmtMonto(f.totalVentas)}` : ""}${f.productosVenta.length ? `\nCompra: ${lineasProducto(f.productosVenta)}` : ""}`);
  if (f.compras) l.push(`Te surtió ${f.compras} ${f.compras === 1 ? "vez" : "veces"}${f.totalCompras ? ` · ${fmtMonto(f.totalCompras)}` : ""}${f.productosCompra.length ? `\nTe vende: ${lineasProducto(f.productosCompra)}` : ""}`);
  if (f.debe > 0) l.push(`💰 Te debe ${fmtMonto(f.debe)}`);
  if (f.ultima) l.push(`Última vez: ${fmtFecha(f.ultima)}`);
  if (f.nota) l.push(`📝 ${f.nota}`);
  if (!f.ventas && !f.compras) l.push("Todavía no hay movimientos con este contacto.");
  return l.join("\n");
}

export function formatearDirectorio(fichas: Ficha[], tipo?: "cliente" | "proveedor"): string {
  const lista = tipo ? fichas.filter((f) => f.tipo === tipo || f.tipo === "ambos") : fichas;
  const titulo = tipo === "cliente" ? "Clientes" : tipo === "proveedor" ? "Proveedores" : "Clientes y proveedores";
  if (!lista.length) return `${titulo}: todavía no hay. Se agregan solos cuando registras con quién fue, por ejemplo: «Le vendí 3 cajas a Don Juan».`;
  const filas = lista.slice(0, 15).map((f, i) => `${i + 1}. ${f.nombre}${tipo ? "" : ` (${etiquetaTipo(f.tipo).toLowerCase()})`}${f.debe > 0 ? ` · debe ${fmtMonto(f.debe)}` : ""}${f.ultima ? ` · ${fmtFecha(f.ultima)}` : ""}`);
  return `📇 ${titulo} (${lista.length}):\n${filas.join("\n")}${lista.length > 15 ? `\n…y ${lista.length - 15} más en tu TABLERO.` : ""}`;
}

/** Nota corta sin saltos de línea; vacía = null. */
export const limpiarNota = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 300) || null : null);
/** Nombre de contacto como se guarda (máx. 80); vacío = null. */
export const limpiarNombre = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 80) || null : null);

/** Fila común para tablero, Excel y PDF. */
export interface FilaDirectorio { nombre: string; tipo: string; telefono: string; productos: string; vendido: number; comprado: number; debe: number; ultima: string | null; nota: string }
export function filasDirectorio(fichas: Ficha[]): FilaDirectorio[] {
  return fichas.map((f) => ({
    nombre: f.nombre,
    tipo: etiquetaTipo(f.tipo),
    telefono: f.telefono ? telefonoLegible(f.telefono) : "",
    productos: [...f.productosVenta, ...f.productosCompra].sort((a, b) => b.veces - a.veces).slice(0, 2).map((l) => l.producto).join(", "),
    vendido: f.totalVentas,
    comprado: f.totalCompras,
    debe: f.debe,
    ultima: f.ultima,
    nota: f.nota ?? "",
  }));
}
