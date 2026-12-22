/**
 * Punto de venta del tablero («Caja»), fase 1. Puro: sin red ni base, se prueba sin nada.
 * No tiene catálogo propio: se alimenta de lo que el negocio ya registra (productos, ventas y clientes).
 * - Productos: los más vendidos primero; precio = el del producto (inventario avanzado) o el último al que se vendió.
 * - Clientes: quien ya aparece en ventas o en el directorio, el más reciente primero, con lo que debe.
 * Una venta de caja se guarda como movimientos de salida normales (nota «Caja»), así inventario, cobros,
 * directorio, Excel y automatizaciones la ven igual que una venta por WhatsApp.
 */
import { calcularSaldos, normalizar, type FormaPago, type Movimiento, type Pago, type Producto } from "./core";

export type { FormaPago };
export const FORMAS_PAGO: FormaPago[] = ["efectivo", "transferencia", "tarjeta"];
export const FORMAS_CORTE = ["efectivo", "transferencia", "tarjeta", "mercadopago", "sin_especificar"] as const;
export const NOMBRE_FORMA: Record<FormaPago | "sin_especificar", string> = { efectivo: "Efectivo", transferencia: "Transferencia", tarjeta: "Tarjeta", mercadopago: "Mercado Pago", sin_especificar: "Sin especificar" };
const esFormaPago = (v: unknown): v is FormaPago => v === "efectivo" || v === "transferencia" || v === "tarjeta";

export const NOTA_CAJA = "Caja";
export const MAX_LINEAS = 30;
const DIAS_POPULARES = 60;

export interface ProductoCaja { id: string; nombre: string; unidad: string; precio: number | null; vendidos: number; sku: string | null }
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
    .map((p) => ({ id: p.id, nombre: p.nombre, unidad: p.unidad, precio: p.precio != null && p.precio > 0 ? p.precio : ultimoPrecio.get(p.id) ?? null, vendidos: vendidos.get(p.id) ?? 0, sku: p.sku?.trim() || null }))
    .sort((a, b) => b.vendidos - a.vendidos || a.nombre.localeCompare(b.nombre, "es"));
}

/** Código de barras o SKU → producto (exacto, sin importar mayúsculas ni espacios). */
export const limpiarCodigo = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const c = v.replace(/\s+/g, "").slice(0, 40);
  return /^[\w.\-/]{1,40}$/.test(c) ? c : null;
};
export function buscarPorCodigo<T extends { sku: string | null }>(productos: T[], codigo: string): T | null {
  const c = limpiarCodigo(codigo)?.toLowerCase();
  if (!c) return null;
  return productos.find((p) => p.sku != null && p.sku.replace(/\s+/g, "").toLowerCase() === c) ?? null;
}

/** Folio para mostrar: #00042. */
export const folioTexto = (n: number | null | undefined) => (n ? `#${String(n).padStart(5, "0")}` : null);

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
/** `monto` = importe de la línea ya con el descuento repartido (si no viene, precio × cantidad). */
export interface LineaVenta { productoId: string | null; nombre: string | null; unidad: string; cantidad: number; precio: number | null; monto?: number | null }
/** `formaPago` = cómo entró el dinero (contado o abono). En fiado puro no entra dinero: null. */
export interface Venta { lineas: LineaVenta[]; cliente: string | null; forma: FormaCobro; abono: number | null; formaPago: FormaPago | null }
/** `total` ya trae el descuento; `subtotal` y `descuento` solo existen en ventas de la caja. */
export interface VentaValida extends Venta { total: number; subtotal?: number; descuento?: number }

/**
 * Reparte un descuento (en pesos) entre las líneas con precio, en proporción a su importe.
 * La última línea con precio absorbe el redondeo, así la suma de montos es exactamente subtotal − descuento.
 */
export function repartirDescuento(lineas: Array<{ precio: number | null; cantidad: number }>, descuento: number): Array<number | null> {
  const importes = lineas.map((l) => (l.precio == null ? null : r2(l.precio * l.cantidad)));
  const subtotal = r2(importes.reduce<number>((s, x) => s + (x ?? 0), 0));
  if (!descuento || subtotal <= 0) return importes;
  const ultima = importes.map((x, i) => (x != null && x > 0 ? i : -1)).filter((i) => i >= 0).pop() ?? -1;
  let usado = 0;
  return importes.map((x, i) => {
    if (x == null || x <= 0) return x;
    if (i === ultima) return r2(x - r2(descuento - usado));
    const d = r2((descuento * x) / subtotal);
    usado = r2(usado + d);
    return r2(x - d);
  });
}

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
  const subtotal = r2(lineas.reduce((s, l) => s + r2((l.precio ?? 0) * l.cantidad), 0));
  // Descuento a toda la venta: en pesos o en porcentaje. Se reparte entre las líneas (el inventario no cambia).
  let descuento = 0;
  const d = (o.descuento && typeof o.descuento === "object" ? o.descuento : null) as Record<string, unknown> | null;
  if (d && d.valor != null && d.valor !== "" && d.valor !== 0) {
    const valor = numero(d.valor, 1e9);
    if (!valor || subtotal <= 0) return { ok: false, codigo: "descuento_invalido" };
    descuento = d.tipo === "porcentaje" ? (valor < 100 ? r2((subtotal * valor) / 100) : NaN) : r2(valor);
    if (!(descuento > 0 && descuento < subtotal)) return { ok: false, codigo: "descuento_invalido" };
    const montos = repartirDescuento(lineas, descuento);
    lineas.forEach((l, i) => { l.monto = montos[i]; });
  }
  const total = r2(subtotal - descuento);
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
  const formaPago = forma === "fiado" ? null : esFormaPago(o.formaPago) ? o.formaPago : "efectivo";
  return { ok: true, venta: { lineas, cliente, forma, abono, total, formaPago, subtotal, descuento } };
}

/** Cobro de una deuda desde la caja (sin productos): cliente, monto y forma de pago. */
export function validarPagoCaja(raw: unknown): { ok: true; pago: { cliente: string; monto: number; formaPago: FormaPago } } | { ok: false; codigo: string } {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const cliente = texto(o.cliente, 80);
  if (!cliente) return { ok: false, codigo: "pago_sin_cliente" };
  const monto = numero(o.monto, 1e9);
  if (!monto) return { ok: false, codigo: "pago_invalido" };
  return { ok: true, pago: { cliente, monto: r2(monto), formaPago: esFormaPago(o.formaPago) ? o.formaPago : "efectivo" } };
}

/** Inicio del día de hoy en México (UTC-6, sin horario de verano desde 2022). */
export function inicioDiaMexico(ahora = Date.now()): Date {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ahora));
  return new Date(`${f}T00:00:00-06:00`);
}

export interface TicketCorte { ventaId: string; folio: number | null; hora: string; total: number; cobrado: number; anticipoPrevio: number; forma: FormaCobro | "pago" | "anticipo"; formaPago: FormaPago | null; cliente: string | null; lineas: number; registradoPor: string | null }
export interface Corte {
  tickets: TicketCorte[];
  /** Lo que se vendió en caja (incluye lo fiado). */
  vendido: number;
  /** Dinero que entró por la caja (ventas pagadas, abonos y deudas cobradas), por forma de pago. */
  entro: Record<FormaPago | "sin_especificar", number>;
  entroTotal: number;
  fiado: number;
  /** Lo registrado hoy fuera de la caja (WhatsApp, chat): solo informativo. */
  fuera: { ventas: number; pagos: number };
}

/**
 * Corte de caja: agrupa por venta lo de hoy. Solo cuenta lo que no está anulado y es posterior a `desde`.
 * Ventas de caja = salidas con nota «Caja» (las viejas sin `venta_id` se agrupan por su propio id).
 * Pagos de caja = los que traen `forma_pago`; el resto de pagos y ventas del día va en «fuera».
 */
export function corteDeCaja(movs: Movimiento[], pagos: Pago[], desde: Date, pedidosInfo: { pedidos?: Set<string>; pagadoAntes?: Map<string, number> } = {}): Corte {
  const t0 = desde.getTime();
  const vivo = (x: { anulado_at: string | null; created_at: string }) => !x.anulado_at && new Date(x.created_at).getTime() >= t0;
  const entro: Corte["entro"] = { efectivo: 0, transferencia: 0, tarjeta: 0, mercadopago: 0, sin_especificar: 0 };
  const tickets = new Map<string, TicketCorte>();
  let vendido = 0, fiado = 0;
  const fuera = { ventas: 0, pagos: 0 };

  for (const m of movs) {
    if (!vivo(m) || m.tipo !== "salida") continue;
    if (m.nota !== NOTA_CAJA) { fuera.ventas += m.monto ?? 0; continue; }
    const id = m.venta_id ?? m.id;
    const t = tickets.get(id) ?? { ventaId: id, folio: m.folio ?? null, hora: m.created_at, total: 0, cobrado: 0, anticipoPrevio: 0, forma: m.fiado ? "fiado" : "contado", formaPago: m.forma_pago ?? null, cliente: m.contraparte, lineas: 0, registradoPor: m.registrado_por };
    const monto = m.monto ?? 0;
    t.total += monto; t.lineas += 1; vendido += monto;
    if (m.fiado) fiado += monto;
    else { t.cobrado += monto; entro[m.forma_pago ?? "sin_especificar"] += monto; }
    if (m.created_at < t.hora) t.hora = m.created_at;
    if (!t.folio && m.folio) t.folio = m.folio;
    tickets.set(id, t);
  }
  for (const p of pagos) {
    if (!vivo(p)) continue;
    if (!p.forma_pago) { fuera.pagos += p.monto; continue; }
    entro[p.forma_pago] += p.monto;
    const venta = p.venta_id ? tickets.get(p.venta_id) : undefined;
    if (venta) { venta.cobrado += p.monto; venta.forma = "abono"; venta.formaPago = p.forma_pago; fiado -= p.monto; continue; }
    const id = p.venta_id ?? p.id;
    tickets.set(id, { ventaId: id, folio: p.folio ?? null, hora: p.created_at, total: p.monto, cobrado: p.monto, anticipoPrevio: 0, forma: p.venta_id && pedidosInfo.pedidos?.has(p.venta_id) ? "anticipo" : "pago", formaPago: p.forma_pago, cliente: p.contraparte, lineas: 0, registradoPor: p.registrado_por ?? null });
  }
  // Pedido entregado hoy: lo que dejó de anticipo otro día ya no es deuda.
  for (const t of tickets.values()) {
    const antes = pedidosInfo.pagadoAntes?.get(t.ventaId) ?? 0;
    if (antes > 0 && t.lineas > 0) { t.anticipoPrevio = antes; fiado -= antes; }
  }
  const lista = [...tickets.values()].map((t) => ({ ...t, total: r2(t.total), cobrado: r2(t.cobrado), anticipoPrevio: r2(t.anticipoPrevio) })).sort((a, b) => b.hora.localeCompare(a.hora));
  for (const k of Object.keys(entro) as Array<keyof Corte["entro"]>) entro[k] = r2(entro[k]);
  return { tickets: lista, vendido: r2(vendido), entro, entroTotal: r2(entro.efectivo + entro.transferencia + entro.tarjeta + entro.mercadopago + entro.sin_especificar), fiado: r2(Math.max(0, fiado)), fuera: { ventas: r2(fuera.ventas), pagos: r2(fuera.pagos) } };
}

/**
 * ¿Este pago de Mercado Pago paga este cobro? Aprobado, en pesos, de la cuenta conectada del negocio,
 * con nuestra referencia y por al menos el monto (centavo de tolerancia).
 */
export function pagoCubreCobro(pago: { status: string; monto: number; moneda: string; referencia: string | null; cobrador: string | null }, cobro: { id: string; monto: number }, mpUserId: string): boolean {
  return pago.status === "approved" && pago.moneda === "MXN" && pago.referencia === cobro.id && pago.cobrador === mpUserId && pago.monto + 0.01 >= cobro.monto;
}

export const MENSAJES_CAJA: Record<string, string> = {
  venta_facturada: "Esa venta tiene factura. Cancela primero la factura (botón «Factura»).",
  sin_productos: "Agrega al menos un producto.", demasiadas_lineas: `Hasta ${MAX_LINEAS} productos por venta.`,
  linea_invalida: "Revisa las cantidades.", precio_invalido: "Revisa los precios.",
  fiado_sin_cliente: "Para fiar, escribe a quién.", fiado_sin_precio: "Para fiar, pon el precio de lo que se lleva.",
  abono_invalido: "El abono debe ser mayor a 0 y menor al total.", producto_no_encontrado: "Uno de los productos ya no existe. Recarga la página.",
  tope_productos: "Tu plan ya llegó a su máximo de productos distintos.", bloqueado: "Tu prueba terminó o llegó a su límite de movimientos.",
  cupo: "No alcanzan los movimientos que te quedan en la prueba para esta venta.",
  descuento_invalido: "El descuento debe ser mayor a 0 y menor al total (en %, menor a 100).",
  codigo_invalido: "Ese código no se puede usar: solo letras, números, guion, punto o diagonal, hasta 40.",
  codigo_repetido: "Ese código ya está ligado a otro producto.", sin_permiso_codigo: "Solo el dueño o el encargado liga códigos a productos.",
  mp_no_conectado: "Conecta tu cuenta de Mercado Pago en «Tus cuentas» para cobrar con enlace.", mp_solo_contado: "El enlace de Mercado Pago es para cobrar todo: quita fiado o abono.",
  mp_sin_precio: "Para cobrar con enlace, todos los productos necesitan precio.", mp_demasiados: "Tienes muchos enlaces sin pagar. Cancela los que ya no sirven.",
  mp_fallo: "Mercado Pago no respondió. Intenta de nuevo o cobra de otra forma.", mp_sin_permiso: "Mercado Pago rechazó el permiso. Vuelve a conectar tu cuenta en «Tus cuentas».",
  cobro_no_encontrado: "Ese cobro ya no está.", sin_permiso_mp: "Solo el dueño conecta o desconecta Mercado Pago.",
  pago_sin_cliente: "Escribe quién paga.", pago_invalido: "Escribe cuánto pagó.",
  venta_no_encontrada: "Esa venta ya no está o no es de hoy.", es_anticipo: "Es el anticipo de un pedido: para quitarlo, cancela el pedido en «Pedidos».", sin_permiso: "Solo el dueño, el encargado o quien la cobró puede cancelar esta venta.",
};

const pesos = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
const cant = (n: number) => Number.isInteger(n) ? String(n) : String(n).replace(/(\.\d*?)0+$/, "$1");

/** Ticket en texto (para copiar o mandar por WhatsApp al cliente). Nombres ya resueltos. */
export function ticketTexto(negocio: string, lineas: Array<{ nombre: string; unidad: string; cantidad: number; precio: number | null }>, v: { total: number; forma: FormaCobro; abono: number | null; cliente: string | null; debeAhora?: number | null; formaPago?: FormaPago | null; folio?: number | null; descuento?: number | null; enlaceFactura?: string | null }, fecha: string): string {
  const filas = lineas.map((l) => `• ${cant(l.cantidad)} ${l.unidad} ${l.nombre}${l.precio != null ? ` — ${pesos(r2(l.precio * l.cantidad))}` : ""}`);
  const con = v.formaPago ? ` (${NOMBRE_FORMA[v.formaPago].toLowerCase()})` : "";
  const pie = v.forma === "contado" ? `Pagado${con}` : v.forma === "abono" ? `Abonó ${pesos(v.abono ?? 0)}${con} · queda ${pesos(r2(v.total - (v.abono ?? 0)))}` : "A cuenta";
  const folio = folioTexto(v.folio);
  const desc = v.descuento && v.descuento > 0 ? [`Subtotal: ${pesos(r2(v.total + v.descuento))}`, `Descuento: −${pesos(v.descuento)}`] : [];
  return [`🧾 ${negocio}`, folio ? `Folio ${folio}` : null, fecha, v.cliente ? `Cliente: ${v.cliente}` : null, "", ...filas, "", ...desc, `Total: ${pesos(v.total)}`, pie,
    v.debeAhora != null && v.debeAhora > 0 ? `Saldo total pendiente: ${pesos(v.debeAhora)}` : null, v.enlaceFactura ? `\n¿Necesitas factura? Pídela este mes aquí: ${v.enlaceFactura}` : null, "", "¡Gracias por tu compra!"]
    .filter((x) => x !== null).join("\n");
}
