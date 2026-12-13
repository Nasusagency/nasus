/**
 * Pedidos de la caja (fase 2b). Puro: sin red ni base.
 * Un pedido aparta productos para un cliente (apartado → listo → entregado, o cancelado). El inventario NO se
 * mueve al apartar: se mueve al entregar, cuando el pedido se vuelve una venta de caja normal con el mismo
 * `venta_id`. El anticipo es un pago del cliente con ese `venta_id` (entra a la caja el día que lo deja); al
 * entregar, la venta se registra a cuenta por el total y el resto (si lo paga) es otro pago, así el saldo cuadra.
 */
import type { FormaPago } from "./core";
import { FORMAS_PAGO, MAX_LINEAS, validarVenta, type LineaVenta, type VentaValida } from "./caja";

export type EstadoPedido = "apartado" | "listo" | "entregado" | "cancelado";
export const ESTADOS_ABIERTOS: EstadoPedido[] = ["apartado", "listo"];
export const NOMBRE_ESTADO: Record<EstadoPedido, string> = { apartado: "Apartado", listo: "Listo", entregado: "Entregado", cancelado: "Cancelado" };
export const MAX_PEDIDOS_ABIERTOS = 200;

/** Línea guardada: siempre con nombre (si el producto se borra, al entregar se busca por nombre). */
export interface LineaPedido { productoId: string | null; nombre: string; unidad: string; cantidad: number; precio: number | null }
export interface Pedido {
  id: string; cliente: string; lineas: LineaPedido[]; total: number; anticipo: number; estado: EstadoPedido;
  entrega_para: string | null; nota: string | null; venta_id: string; origen: "caja" | "whatsapp";
  registrado_por: string | null; created_at: string; entregado_at: string | null;
}
export interface PedidoNuevo { cliente: string; lineas: LineaVenta[]; total: number; anticipo: number; formaPago: FormaPago; entregaPara: string | null; nota: string | null }

const r2 = (n: number) => Math.round(n * 100) / 100;
const texto = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().replace(/\s+/g, " ").slice(0, max) : null);

/** Fecha AAAA-MM-DD válida, de hoy (México) a un año. */
export function fechaEntrega(v: unknown, hoy: string): string | null {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return null;
  const h = new Date(`${hoy}T12:00:00Z`).getTime();
  return d.getTime() >= h && d.getTime() <= h + 366 * 86_400_000 ? v : null;
}

export const hoyMexico = (ahora = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ahora));

/** Valida un pedido nuevo (del tablero o de WhatsApp). Mismas líneas que una venta; cliente obligatorio. */
export function validarPedido(raw: unknown, ahora = Date.now()): { ok: true; pedido: PedidoNuevo } | { ok: false; codigo: string } {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const v = validarVenta({ lineas: o.lineas });
  if (!v.ok) return v;
  const cliente = texto(o.cliente, 80);
  if (!cliente) return { ok: false, codigo: "pedido_sin_cliente" };
  const n = o.anticipo == null || o.anticipo === "" ? 0 : typeof o.anticipo === "number" ? o.anticipo : Number(o.anticipo);
  if (!Number.isFinite(n) || n < 0) return { ok: false, codigo: "anticipo_invalido" };
  const anticipo = r2(n);
  if (anticipo > 0 && anticipo > v.venta.total) return { ok: false, codigo: "anticipo_invalido" };
  let entregaPara: string | null = null;
  if (o.entregaPara != null && o.entregaPara !== "") {
    entregaPara = fechaEntrega(o.entregaPara, hoyMexico(ahora));
    if (!entregaPara) return { ok: false, codigo: "fecha_invalida" };
  }
  const formaPago = FORMAS_PAGO.includes(o.formaPago as FormaPago) ? o.formaPago as FormaPago : "efectivo";
  return { ok: true, pedido: { cliente, lineas: v.venta.lineas, total: v.venta.total, anticipo, formaPago, entregaPara, nota: texto(o.nota, 300) } };
}

/** ¿Se puede pasar de un estado a otro? Entregado y cancelado son finales. */
export function puedeCambiar(de: EstadoPedido, a: EstadoPedido): boolean {
  if (de === "apartado") return a === "listo" || a === "entregado" || a === "cancelado";
  if (de === "listo") return a === "entregado" || a === "cancelado" || a === "apartado";
  return false;
}

export const restaPedido = (p: Pick<Pedido, "total" | "anticipo">) => r2(Math.max(0, p.total - p.anticipo));

/**
 * La venta que se registra al entregar. `pagoResto` = el cliente pagó lo que faltaba al recibir.
 * Con anticipo, la venta va a cuenta por el total (el anticipo ya está como pago) y el resto se registra como abono.
 */
export function ventaDeEntrega(p: Pick<Pedido, "cliente" | "lineas" | "total" | "anticipo">, pagoResto: boolean, formaPago: FormaPago, idsVigentes: Set<string>): VentaValida {
  const lineas: LineaVenta[] = p.lineas.slice(0, MAX_LINEAS).map((l) => (l.productoId && idsVigentes.has(l.productoId)
    ? { productoId: l.productoId, nombre: null, unidad: l.unidad, cantidad: l.cantidad, precio: l.precio }
    : { productoId: null, nombre: l.nombre, unidad: l.unidad, cantidad: l.cantidad, precio: l.precio }));
  const resta = restaPedido(p);
  const base = { lineas, cliente: p.cliente, total: p.total };
  if (p.total <= 0) return { ...base, forma: "contado", abono: null, formaPago: pagoResto ? formaPago : null };
  if (p.anticipo > 0) return pagoResto && resta > 0 ? { ...base, forma: "abono", abono: resta, formaPago } : { ...base, forma: "fiado", abono: null, formaPago: null };
  return pagoResto ? { ...base, forma: "contado", abono: null, formaPago } : { ...base, forma: "fiado", abono: null, formaPago: null };
}

export const MENSAJES_PEDIDO: Record<string, string> = {
  pedido_sin_cliente: "Para apartar, escribe para quién es.", anticipo_invalido: "El anticipo no puede ser mayor al total.",
  fecha_invalida: "La fecha de entrega debe ser de hoy en adelante.", demasiados_pedidos: `Tienes ${MAX_PEDIDOS_ABIERTOS} pedidos abiertos. Entrega o cancela algunos.`,
  pedido_no_encontrado: "Ese pedido ya no está.", cambio_invalido: "Ese pedido ya cambió de estado. Recarga la página.",
  sin_permiso_cancelar: "Solo el dueño, el encargado o quien lo apartó puede cancelarlo.",
};

const pesos = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
const cant = (n: number) => Number.isInteger(n) ? String(n) : String(n).replace(/(\.\d*?)0+$/, "$1");
const fechaCorta = (f: string) => new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${f}T12:00:00Z`));

export const resumenLineas = (ls: LineaPedido[]) => ls.map((l) => `${cant(l.cantidad)} ${l.unidad} ${l.nombre}`).join(", ");

/** Lista para WhatsApp: abiertos, con número para cambiarlos («el 2 ya está listo»). */
export function formatearPedidos(pedidos: Pedido[], filtro?: string): string {
  if (!pedidos.length) return filtro ? `No hay pedidos abiertos de «${filtro}».` : "No tienes pedidos abiertos. Para apartar uno: «apártale a Doña Mary 3 pasteles para el sábado, dejó $200».";
  const filas = pedidos.slice(0, 20).map((p, i) => {
    const resta = restaPedido(p);
    return `${i + 1}. ${p.cliente} — ${resumenLineas(p.lineas)}${p.total > 0 ? ` · ${pesos(p.total)}` : ""}${p.anticipo > 0 ? ` (dejó ${pesos(p.anticipo)}, resta ${pesos(resta)})` : ""}${p.entrega_para ? ` · para ${fechaCorta(p.entrega_para)}` : ""} · ${NOMBRE_ESTADO[p.estado]}`;
  });
  return [`📦 Pedidos abiertos (${pedidos.length}):`, ...filas, "", "Dime «el 1 ya está listo», «entregué el de Doña Mary, pagó» o «cancela el 2»."].join("\n");
}

/** Ordena abiertos: primero los que tienen fecha (la más próxima), luego por antigüedad. */
export function ordenarPedidos(ps: Pedido[]): Pedido[] {
  return [...ps].sort((a, b) => (a.entrega_para ?? "9999").localeCompare(b.entrega_para ?? "9999") || a.created_at.localeCompare(b.created_at));
}

/** Busca un pedido abierto por su número en la lista (1-based, mismo orden que `formatearPedidos`) o por cliente. */
export function elegirPedido(abiertos: Pedido[], cual: string): Pedido | null | "varios" {
  const lista = ordenarPedidos(abiertos);
  const n = Number(cual.trim());
  if (Number.isInteger(n) && n >= 1) return lista[n - 1] ?? null;
  const q = cual.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  if (!q) return null;
  const hits = lista.filter((p) => p.cliente.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().includes(q));
  return hits.length === 1 ? hits[0] : hits.length ? "varios" : null;
}
