import { aCentavos, aPesos } from "@/lib/facturacion/calculo";
import { baseDeTotal, mesAnterior, mesDe, nombreMes } from "@/lib/facturacion/reglas";
import { estimarCostoUsd } from "@/lib/consumo/precios";
import { categoria, CATEGORIAS, NOMBRE_SERVICIO, normalizarNombre, servicioDe, type Grupo } from "./categorias";

/**
 * Estado de resultados de Nasus. Todo puro (sin red ni base), se prueba en tests/resultados.test.ts.
 * Base de efectivo: cuenta lo que ya se cobró y ya se pagó, en pesos y sin el IVA que se le entrega o se le acredita al SAT.
 * Cada peso es una `Partida`; el estado de un mes, el del mes anterior y el del año son solo sumas de partidas.
 */
export type Partida = { mes: string; fecha: string; categoria: string; monto: number; texto: string; estimado?: boolean };
export type Aviso = { mes: string; texto: string };

export type CobroRes = { id: string; origen: string; proveedor: string; concepto: string; monto: number; devuelto: number; moneda: string; comision: number | null; pagado_at: string; estado: string; motivo: string | null };
export type FacturaRes = { id: string; tipo: "I" | "E" | "P"; origen: string; metodo_pago: string; subtotal: number; descuento: number; retenciones: number; total: number; timbrada_at: string; relacionado_id: string | null; fecha_pago: string | null; cliente: string | null };
export type Movimiento = {
  id: string; tipo: "gasto" | "ingreso"; estado: "por_confirmar" | "confirmado" | "descartado"; origen: "xml" | "lectura" | "manual" | "fijo"; fecha: string; tercero: string; concepto: string | null; categoria: string;
  total: number | null; iva: number; retenido: number; moneda: string; total_original: number | null; a_credito: boolean; uuid_sat: string | null; recurrente_id: string | null; periodo: string | null;
};
export type AnuncioRes = { platform: string; currency: string; spend: number; metric_date: string };
export type ConsumoRes = { mes: string; provider: string; model: string; input: number; output: number; cache_read: number; cache_write: number };
export type Datos = { cobros: CobroRes[]; facturas: FacturaRes[]; movimientos: Movimiento[]; anuncios: AnuncioRes[]; consumo: ConsumoRes[]; ivaTasa: number; tcUsd: number | null; desde: string };

const DIA = 86_400_000;
const fechaMx = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date(iso));
const igual = (a: number, b: number) => Math.abs(aCentavos(a) - aCentavos(b)) <= 1;
const cerca = (a: string, b: string, dias: number) => Math.abs(Date.parse(a) - Date.parse(b)) <= dias * DIA;
export const dinero = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });

/** Lo que de verdad costó (o se ganó): el total sin el IVA con factura y sin descontar lo retenido, que se le paga al SAT. */
export const baseDe = (m: Pick<Movimiento, "total" | "iva" | "retenido">): number => aPesos(aCentavos(m.total ?? 0) - aCentavos(m.iva) + aCentavos(m.retenido));

function deCobros(d: Datos, partidas: Partida[], avisos: Aviso[]): void {
  for (const c of d.cobros) {
    const neto = aPesos(aCentavos(c.monto) - aCentavos(c.devuelto)), fecha = fechaMx(c.pagado_at), mes = fecha.slice(0, 7);
    if (!(neto > 0)) continue;
    if (c.moneda !== "MXN") { avisos.push({ mes, texto: `Un cobro de ${neto.toFixed(2)} ${c.moneda} no está sumado: anótalo en pesos en «Agregar».` }); continue; }
    partidas.push({ mes, fecha, categoria: c.origen === "membresia" ? "membresias" : "proyectos", monto: baseDeTotal(neto, d.ivaTasa), texto: c.concepto });
  }
}

/**
 * Facturas hechas a mano en el panel: su pago no pasa por Cobros. Contado (PUE) cuenta al timbrar; a crédito (PPD) cuenta
 * con cada pago registrado. Si el mismo dinero ya está en Cobros (marcado como facturado aparte), gana el cobro.
 */
function deFacturas(d: Datos, partidas: Partida[]): void {
  const porId = new Map(d.facturas.map((f) => [f.id, f]));
  const libres = d.cobros.filter((c) => c.devuelto < c.monto && (c.motivo === "quitado_a_mano" || c.motivo === "posible_ya_facturado"));
  const contadas = new Set<string>();
  for (const f of d.facturas) {
    if (!((f.tipo === "I" && f.origen === "manual" && f.metodo_pago === "PUE") || f.tipo === "P")) continue;
    const fecha = f.tipo === "P" && f.fecha_pago ? f.fecha_pago : fechaMx(f.timbrada_at);
    const i = libres.findIndex((c) => (igual(c.monto, f.total) || igual(c.monto, f.total + f.retenciones)) && cerca(fechaMx(c.pagado_at), fecha, 60));
    if (i >= 0) { libres.splice(i, 1); continue; }
    const o = f.tipo === "P" ? porId.get(f.relacionado_id ?? "") : f;
    if (!o || !(o.total > 0)) continue;
    contadas.add(f.id);
    const base = aPesos(aCentavos(((o.subtotal - o.descuento) * f.total) / o.total));
    partidas.push({ mes: fecha.slice(0, 7), fecha, categoria: "proyectos", monto: base, texto: `${f.tipo === "P" ? "Pago de factura" : "Factura"}${f.cliente ? ` · ${f.cliente}` : ""}` });
  }
  for (const n of d.facturas) if (n.tipo === "E" && n.relacionado_id && contadas.has(n.relacionado_id)) {
    const fecha = fechaMx(n.timbrada_at);
    partidas.push({ mes: fecha.slice(0, 7), fecha, categoria: "proyectos", monto: -aPesos(aCentavos(n.subtotal) - aCentavos(n.descuento)), texto: "Nota de crédito" });
  }
}

/**
 * Costos que el sistema ya conoce: anuncios, consumo de IA y comisiones. Son estimados: en cuanto hay un recibo real de ese
 * proveedor (en esa categoría), desde ese mes manda el recibo y el estimado solo se menciona si falta el del mes.
 */
function deEstimados(d: Datos, partidas: Partida[], avisos: Aviso[]): void {
  const reales = new Map<string, Set<string>>();
  for (const m of d.movimientos) if (m.tipo === "gasto" && m.estado === "confirmado") {
    const s = servicioDe(m.categoria, m.tercero);
    if (s) reales.set(s, (reales.get(s) ?? new Set()).add(m.fecha.slice(0, 7)));
  }
  const sumas = new Map<string, { mes: string; cat: string; servicio: string; mxn: number; usd: number }>();
  const sumar = (mes: string, cat: string, servicio: string, monto: number, moneda: string) => {
    if (!(monto > 0) || mes < d.desde) return;
    const k = `${mes}|${cat}|${servicio}`, x = sumas.get(k) ?? { mes, cat, servicio, mxn: 0, usd: 0 };
    if (moneda === "MXN") x.mxn += monto; else if (moneda === "USD") x.usd += monto; else return;
    sumas.set(k, x);
  };
  for (const a of d.anuncios) sumar(a.metric_date.slice(0, 7), "publicidad", a.platform, a.spend, a.currency);
  for (const c of d.consumo) sumar(c.mes, "ia", c.provider, estimarCostoUsd(c.model, { input: c.input, output: c.output, cacheRead: c.cache_read, cacheWrite: c.cache_write }) ?? 0, "USD");
  for (const c of d.cobros) if (c.comision) sumar(fechaMx(c.pagado_at).slice(0, 7), "comisiones", c.proveedor, c.comision, c.moneda);
  const sinTc = new Map<string, number>();
  for (const x of sumas.values()) {
    const nombre = NOMBRE_SERVICIO[x.servicio] ?? x.servicio, meses = reales.get(`${x.cat}:${x.servicio}`), primero = meses && [...meses].sort()[0];
    const pesos = aPesos(aCentavos(x.mxn + x.usd * (d.tcUsd ?? 0)));
    if (primero && x.mes >= primero) {
      if (!meses.has(x.mes) && pesos >= 1) avisos.push({ mes: x.mes, texto: `No hay recibo de ${nombre} este mes. Lo usado se estima en ${dinero(pesos)} y no está sumado.` });
      continue;
    }
    if (x.usd > 0 && !d.tcUsd) sinTc.set(x.mes, (sinTc.get(x.mes) ?? 0) + x.usd);
    if (pesos > 0) partidas.push({ mes: x.mes, fecha: `${x.mes}-28`, categoria: x.cat, monto: pesos, texto: nombre, estimado: true });
  }
  for (const [mes, usd] of sinTc) avisos.push({ mes, texto: `Falta sumar US$${usd.toFixed(2)} de consumo en dólares: pon el tipo de cambio abajo.` });
}

export function partidasDe(d: Datos): { partidas: Partida[]; avisos: Aviso[] } {
  const partidas: Partida[] = [], avisos: Aviso[] = [];
  deCobros(d, partidas, avisos);
  deFacturas(d, partidas);
  for (const m of d.movimientos) if (m.estado === "confirmado" && m.total) partidas.push({ mes: m.fecha.slice(0, 7), fecha: m.fecha, categoria: m.categoria, monto: baseDe(m), texto: m.concepto ? `${m.tercero} · ${m.concepto}` : m.tercero });
  deEstimados(d, partidas, avisos);
  for (const p of partidas) if (!CATEGORIAS.some((c) => c.id === p.categoria)) p.categoria = "otros";
  return { partidas: partidas.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.monto - a.monto), avisos };
}

export type Estado = { ingresos: number; costos: number; bruta: number; gastos: number; utilidad: number; margen: number | null; porCategoria: Record<string, number>; estimado: boolean; vacio: boolean };
export function estadoDe(partidas: Partida[], meses: string[]): Estado {
  const dentro = new Set(meses), c: Record<string, number> = {}, g: Record<Grupo, number> = { ingreso: 0, costo: 0, gasto: 0 };
  let estimado = false, n = 0;
  for (const p of partidas) if (dentro.has(p.mes)) {
    const x = aCentavos(p.monto);
    c[p.categoria] = (c[p.categoria] ?? 0) + x; g[categoria(p.categoria).grupo] += x; n++;
    if (p.estimado) estimado = true;
  }
  const utilidad = g.ingreso - g.costo - g.gasto;
  return {
    ingresos: aPesos(g.ingreso), costos: aPesos(g.costo), bruta: aPesos(g.ingreso - g.costo), gastos: aPesos(g.gasto), utilidad: aPesos(utilidad),
    margen: g.ingreso > 0 ? Math.round((utilidad / g.ingreso) * 100) : null, porCategoria: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, aPesos(v)])), estimado, vacio: n === 0,
  };
}
/** Enero hasta `mes`, para la columna del año. */
export const mesesDelAnio = (mes: string): string[] => Array.from({ length: Number(mes.slice(5)) }, (_, i) => `${mes.slice(0, 4)}-${String(i + 1).padStart(2, "0")}`);

/** La lectura del mes en palabras. La escribe el código a partir de las sumas: nunca hay una cifra que no salga de la tabla. */
export function explicar(mes: string, e: Estado, previo: Estado, enCurso: boolean): string[] {
  if (e.vacio) return [`Todavía no hay movimientos en ${nombreMes(mes)}.`];
  const out: string[] = [], van = enCurso ? "Van" : "Fueron", total = aPesos(aCentavos(e.costos) + aCentavos(e.gastos));
  out.push(e.utilidad > 0 ? `${enCurso ? "Vas ganando" : "Ganaste"} ${dinero(e.utilidad)}.` : e.utilidad < 0 ? `${enCurso ? "Vas perdiendo" : "Perdiste"} ${dinero(-e.utilidad)}.` : "Quedaste en ceros.");
  out.push(`${van} ${dinero(e.ingresos)} de ingresos y ${dinero(total)} de costos y gastos.${e.margen !== null && e.utilidad > 0 ? ` De cada $100 que entran, te quedan $${e.margen}.` : ""}`);
  if (e.utilidad < 0) out.push(e.ingresos === 0 ? `Para salir a mano necesitas vender ${dinero(total)} sin IVA al mes.` : `Te faltaron ${dinero(-e.utilidad)} de ventas sin IVA para salir a mano.`);
  const mayor = Object.entries(e.porCategoria).filter(([k, v]) => categoria(k).grupo !== "ingreso" && v > 0).sort((a, b) => b[1] - a[1])[0];
  if (mayor && total > 0) out.push(`Tu mayor salida es ${categoria(mayor[0]).nombre}: ${dinero(mayor[1])} (${Math.round((mayor[1] / total) * 100)} %).`);
  if (!previo.vacio && !enCurso) {
    const dif = aCentavos(e.utilidad) - aCentavos(previo.utilidad), ant = nombreMes(mesAnterior(mes)).split(" ")[0];
    if (dif !== 0) {
      const cambio = CATEGORIAS.map((c) => ({ c, d: aCentavos(e.porCategoria[c.id] ?? 0) - aCentavos(previo.porCategoria[c.id] ?? 0) })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
      out.push(`Son ${dinero(aPesos(Math.abs(dif)))} ${dif > 0 ? "más" : "menos"} que en ${ant}. Lo que más cambió: ${cambio.c.nombre} (${cambio.d > 0 ? "subió" : "bajó"} ${dinero(aPesos(Math.abs(cambio.d)))}).`);
    }
  }
  return out;
}

/** IVA del mes para el contador: el cobrado a clientes y el pagado con factura. No es el cálculo de la declaración. */
export function ivaDelMes(d: Datos, mes: string): { cobrado: number; pagado: number } {
  let cobrado = 0, pagado = 0;
  for (const c of d.cobros) {
    const neto = aPesos(aCentavos(c.monto) - aCentavos(c.devuelto));
    if (neto > 0 && c.moneda === "MXN" && mesDe(c.pagado_at) === mes) cobrado += aCentavos(neto) - aCentavos(baseDeTotal(neto, d.ivaTasa));
  }
  for (const m of d.movimientos) if (m.estado === "confirmado" && m.fecha.startsWith(mes)) { if (m.tipo === "ingreso") cobrado += aCentavos(m.iva); else pagado += aCentavos(m.iva); }
  return { cobrado: aPesos(cobrado), pagado: aPesos(pagado) };
}

/** ¿Este movimiento ya está anotado de otra forma? Se avisa; lo decide la persona. */
export function posibleDoble(m: Movimiento, otros: Movimiento[], cobros: CobroRes[]): { id: string | null; texto: string } | null {
  if (m.estado === "descartado" || m.total === null) return null;
  if (m.tipo === "ingreso") {
    const c = cobros.find((x) => x.moneda === "MXN" && x.devuelto < x.monto && igual(x.monto, m.total!) && cerca(fechaMx(x.pagado_at), m.fecha, 45));
    if (c) return { id: null, texto: `Ya hay un cobro por ${dinero(c.monto)} del ${fechaMx(c.pagado_at)} en Facturación.` };
  }
  const nombre = normalizarNombre(m.tercero);
  const o = otros.find((x) => {
    if (x.id === m.id || x.estado === "descartado" || x.tipo !== m.tipo || x.total === null || (x.uuid_sat && m.uuid_sat) || (x.origen === "fijo" && m.origen === "fijo")) return false;
    const n = normalizarNombre(x.tercero), mismo = !!n && !!nombre && (n.includes(nombre) || nombre.includes(n));
    if (x.origen === "fijo" || m.origen === "fijo") return x.fecha.slice(0, 7) === m.fecha.slice(0, 7) && (mismo || igual(x.total, m.total!));
    return igual(x.total, m.total!) && cerca(x.fecha, m.fecha, mismo ? 35 : 5);
  });
  return o ? { id: o.id, texto: `Se parece a ${o.tercero}, ${dinero(o.total!)}, del ${o.fecha}.` } : null;
}

export type Fijo = { id: string; proveedor: string; categoria: string; total: number; dia: number; desde: string; hasta: string | null };
/** Meses en los que ya tocó pagar un gasto fijo, hasta hoy (hora de México), con su fecha. */
export function vencidosDe(f: Pick<Fijo, "dia" | "desde" | "hasta">, ahora: Date, max = 24): Array<{ periodo: string; fecha: string }> {
  const hoy = fechaMx(ahora.toISOString()), out: Array<{ periodo: string; fecha: string }> = [];
  let mes = f.hasta && f.hasta < hoy.slice(0, 7) ? f.hasta : hoy.slice(0, 7);
  for (let i = 0; i < max && mes >= f.desde; i++, mes = mesAnterior(mes)) {
    const ultimo = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0)).getUTCDate(), fecha = `${mes}-${String(Math.min(f.dia, ultimo)).padStart(2, "0")}`;
    if (fecha <= hoy) out.push({ periodo: mes, fecha });
  }
  return out.reverse();
}
