import "server-only";
import { cuentaNasus, db, type Db, type Res } from "@/lib/facturacion/store";
import { mesAnterior, mesDe, nombreMes, rangoMes } from "@/lib/facturacion/reglas";
import { selectPreferredMetricRows } from "@/lib/acquisition/campaign-metrics";
import { leerTodo } from "@/lib/supabase/paginar";
import { avisarAdmin } from "@/lib/whatsapp/avisos-admin";
import { categoriaPorNombre, normalizarNombre } from "./categorias";
import { dinero, estadoDe, explicar, partidasDe, posibleDoble, vencidosDe, type AnuncioRes, type CobroRes, type ConsumoRes, type Datos, type FacturaRes, type Fijo, type Movimiento } from "./calculo";
import { proponerCategorias } from "./leer";

/**
 * Persistencia del estado de resultados (tablas `fin_*`, migración 0092) y lectura de lo que ya existe: cobros, facturas,
 * anuncios y consumo de IA. Solo service role, todo filtrado por la cuenta de Nasus. Errores: solo códigos en consola.
 */
const CAMPOS = "id,tipo,estado,origen,fecha,tercero,concepto,categoria,total,iva,retenido,moneda,total_original,a_credito,uuid_sat,recurrente_id,periodo";
const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const aMovimiento = (x: Record<string, unknown>): Movimiento => ({ ...(x as unknown as Movimiento), total: n(x.total), iva: Number(x.iva), retenido: Number(x.retenido), total_original: n(x.total_original) });
const ahora = () => new Date().toISOString();
export const hoyMx = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());

async function base(): Promise<{ s: Db; cuenta: string } | null> {
  const s = db(), cuenta = await cuentaNasus();
  return s && cuenta ? { s, cuenta } : null;
}
type Base = { s: Db; cuenta: string };
const exigir = <T>(r: { data: T; error: unknown }, codigo: string): T => { if (r.error) throw new Error(codigo); return r.data; };

export type Lectura = { datos: Datos; fijos: Fijo[]; tcUsd: number | null; rfcListo: boolean };
/** Todo lo necesario para ver `mes`, el anterior y lo que va del año. */
export async function leerResultados(mes: string): Promise<Lectura | null> {
  const b = await base();
  if (!b) return null;
  const { s, cuenta } = b, enero = `${mes.slice(0, 4)}-01`, desdeMes = mesAnterior(mes) < enero ? mesAnterior(mes) : enero;
  const desde = rangoMes(desdeMes).desde, hasta = rangoMes(mes).hasta, unAnioAntes = `${Number(desdeMes.slice(0, 4)) - 1}${desdeMes.slice(4)}-01`;
  const [aj, emisor, cob, com, mov, anu, con, fij, iva] = await Promise.all([
    s.from("fin_ajustes").select("tc_usd").eq("cuenta_id", cuenta).maybeSingle(),
    s.from("fact_emisores").select("id").eq("cuenta_id", cuenta).limit(1).maybeSingle(),
    leerTodo<Record<string, unknown>>((x, y) => s.from("fact_cobros").select("id,origen,proveedor,concepto,monto,devuelto,moneda,comision,pagado_at,estado,motivo").eq("cuenta_id", cuenta).gte("pagado_at", desde).lt("pagado_at", hasta).order("pagado_at").order("id").range(x, y)),
    leerTodo<Record<string, unknown>>((x, y) => s.from("fact_comprobantes").select("id,tipo,origen,metodo_pago,subtotal,descuento,retenciones,total,timbrada_at,relacionado_id,receptor,conceptos").eq("cuenta_id", cuenta).eq("produccion", true).in("estado", ["timbrada", "cancelando"]).in("origen", ["manual", "complemento", "nota_credito"]).gte("timbrada_at", desde).lt("timbrada_at", hasta).order("timbrada_at").order("id").range(x, y)),
    // Un año más atrás: basta para saber desde cuándo hay recibos reales de cada proveedor.
    leerTodo<Record<string, unknown>>((x, y) => s.from("fin_movimientos").select(CAMPOS).eq("cuenta_id", cuenta).gte("fecha", unAnioAntes).order("fecha", { ascending: false }).order("id").range(x, y)),
    leerTodo<Record<string, unknown>>((x, y) => s.from("acquisition_campaign_metrics").select("id,platform,campaign,metric_date,spend,currency,source_type").gte("metric_date", `${desdeMes}-01`).lt("metric_date", hasta.slice(0, 10)).order("metric_date").order("id").range(x, y)),
    s.rpc("fin_consumo_ia", { p_desde: desde, p_hasta: hasta }),
    s.from("fin_recurrentes").select("id,proveedor,categoria,total,dia,desde,hasta").eq("cuenta_id", cuenta).order("proveedor").limit(200),
    s.from("fact_cuentas").select("iva_tasa").eq("id", cuenta).maybeSingle(),
  ]);
  const facturas = exigir(com, "resultados_facturas"), ids = new Set(facturas.map((f) => f.id));
  const faltan = [...new Set(facturas.map((f) => f.relacionado_id as string | null).filter((x): x is string => !!x && !ids.has(x)))];
  for (let i = 0; i < faltan.length; i += 200) facturas.push(...(exigir(await s.from("fact_comprobantes").select("id,tipo,origen,metodo_pago,subtotal,descuento,retenciones,total,timbrada_at,relacionado_id,receptor,conceptos").eq("cuenta_id", cuenta).in("id", faltan.slice(i, i + 200)), "resultados_originales") ?? []) as unknown as Record<string, unknown>[]);
  const tcUsd = n(exigir(aj, "resultados_ajustes")?.tc_usd);
  const anuncios = selectPreferredMetricRows(exigir(anu, "resultados_anuncios") as never[]) as unknown as Record<string, unknown>[];
  return {
    tcUsd, rfcListo: !!emisor.data,
    fijos: ((exigir(fij, "resultados_fijos") ?? []) as unknown as Fijo[]).map((f) => ({ ...f, total: Number(f.total) })),
    datos: {
      desde: desdeMes, tcUsd, ivaTasa: Number(iva.data?.iva_tasa ?? 0.16),
      cobros: exigir(cob, "resultados_cobros").map((c) => ({ ...(c as unknown as CobroRes), monto: Number(c.monto), devuelto: Number(c.devuelto), comision: n(c.comision) })),
      facturas: facturas.map((f): FacturaRes => ({
        id: f.id as string, tipo: f.tipo as FacturaRes["tipo"], origen: f.origen as string, metodo_pago: f.metodo_pago as string, subtotal: Number(f.subtotal), descuento: Number(f.descuento), retenciones: Number(f.retenciones), total: Number(f.total),
        timbrada_at: f.timbrada_at as string, relacionado_id: f.relacionado_id as string | null, cliente: (f.receptor as { Name?: string } | null)?.Name ?? null,
        fecha_pago: f.tipo === "P" ? /^\d{4}-\d{2}-\d{2}/.exec((f.conceptos as Array<{ Payments?: Array<{ Date?: string }> }> | null)?.[0]?.Payments?.[0]?.Date ?? "")?.[0] ?? null : null,
      })),
      movimientos: exigir(mov, "resultados_movimientos").map(aMovimiento),
      anuncios: anuncios.filter((a) => a.spend !== null).map((a): AnuncioRes => ({ platform: a.platform as string, currency: a.currency as string, spend: Number(a.spend), metric_date: a.metric_date as string })),
      consumo: ((exigir(con, "resultados_consumo") ?? []) as Array<Record<string, unknown>>).map((c): ConsumoRes => ({ mes: c.mes as string, provider: c.provider as string, model: c.model as string, input: Number(c.input), output: Number(c.output), cache_read: Number(c.cache_read), cache_write: Number(c.cache_write) })),
    },
  };
}

// ── Escribir ─────────────────────────────────────────────────────────────────

export type Nuevo = Pick<Movimiento, "tipo" | "origen" | "fecha" | "tercero" | "concepto" | "total" | "iva" | "retenido" | "moneda" | "total_original" | "a_credito" | "uuid_sat"> & { rfc: string | null; categoria: string | null; estado?: "confirmado" };
export type Anotado = "nuevo" | "repetido" | "ya_en_facturacion";

/** RFC del emisor guardado en Facturación: dice si una factura es un gasto (nos la hicieron) o un ingreso (la hicimos). */
export async function rfcPropio(): Promise<string | null> {
  const b = await base();
  if (!b) return null;
  return ((await b.s.from("fact_emisores").select("rfc").eq("cuenta_id", b.cuenta).order("created_at").limit(1).maybeSingle()).data?.rfc as string | undefined)?.toUpperCase() ?? null;
}
export async function tipoDeCambio(): Promise<number | null> {
  const b = await base();
  return b ? n((await b.s.from("fin_ajustes").select("tc_usd").eq("cuenta_id", b.cuenta).maybeSingle()).data?.tc_usd) : null;
}

/** Categoría de cada uno: la que la persona ya le dio a ese proveedor, luego las reglas y, al final, la IA. */
async function categorizar(b: Base, lista: Nuevo[]): Promise<string[]> {
  const { data } = await b.s.from("fin_movimientos").select("tipo,tercero,rfc,categoria,updated_at").eq("cuenta_id", b.cuenta).eq("estado", "confirmado").order("updated_at", { ascending: false }).limit(1000);
  const memoria = new Map<string, string>();
  for (const m of data ?? []) for (const k of [m.rfc && `${m.tipo}|${m.rfc}`, `${m.tipo}|${normalizarNombre(m.tercero as string)}`]) if (k && !memoria.has(k)) memoria.set(k, m.categoria as string);
  const out = lista.map((m) => (m.rfc ? memoria.get(`${m.tipo}|${m.rfc}`) : undefined) ?? memoria.get(`${m.tipo}|${normalizarNombre(m.tercero)}`) ?? m.categoria
    ?? (m.tipo === "ingreso" ? (/membres[ií]a|nasus assistant/i.test(m.concepto ?? "") ? "membresias" : "proyectos") : categoriaPorNombre(m.tercero, m.concepto ?? "")));
  const dudas = out.flatMap((c, i) => (c ? [] : [i]));
  if (dudas.length) { const p = await proponerCategorias(dudas.map((i) => lista[i])); dudas.forEach((i, k) => { out[i] = p[k]; }); }
  return out as string[];
}

/** Anota movimientos sin duplicar por folio fiscal. Uno descartado que se vuelve a subir regresa a «por confirmar». */
export async function anotar(lista: Nuevo[]): Promise<Anotado[] | null> {
  const b = await base();
  if (!b || !lista.length) return b ? [] : null;
  const uuids = lista.map((m) => m.uuid_sat).filter((x): x is string => !!x), propias = new Set<string>();
  for (let i = 0; i < uuids.length; i += 100) for (const f of exigir(await b.s.from("fact_comprobantes").select("uuid_sat").eq("cuenta_id", b.cuenta).in("uuid_sat", uuids.slice(i, i + 100).flatMap((u) => [u, u.toUpperCase()])), "resultados_uuid") ?? []) propias.add(String(f.uuid_sat).toLowerCase());
  const cat = await categorizar(b, lista), out: Anotado[] = [];
  for (const [i, m] of lista.entries()) {
    if (m.uuid_sat && propias.has(m.uuid_sat)) { out.push("ya_en_facturacion"); continue; }
    const { error } = await b.s.from("fin_movimientos").insert({ ...m, estado: m.estado ?? "por_confirmar", categoria: cat[i], cuenta_id: b.cuenta });
    if (error && error.code !== "23505") throw new Error("resultados_escritura");
    if (error) {
      const { data } = await b.s.from("fin_movimientos").update({ estado: "por_confirmar", updated_at: ahora() }).eq("cuenta_id", b.cuenta).eq("uuid_sat", m.uuid_sat!).eq("estado", "descartado").select("id");
      out.push(data?.length ? "nuevo" : "repetido");
    } else out.push("nuevo");
  }
  return out;
}

async function leerUno(b: Base, id: string): Promise<Movimiento | null> {
  const { data } = await b.s.from("fin_movimientos").select(CAMPOS).eq("cuenta_id", b.cuenta).eq("id", id).maybeSingle();
  return data ? aMovimiento(data as unknown as Record<string, unknown>) : null;
}
const envolver = async <T>(f: (b: Base) => Promise<Res<T>>): Promise<Res<T>> => {
  const b = await base().catch(() => null);
  if (!b) return { ok: false, codigo: "sin_base" };
  try { return await f(b); } catch (e) { console.error(`[resultados] ${e instanceof Error && /^resultados_\w+$/.test(e.message) ? e.message : "error"}`); return { ok: false, codigo: "error_guardar" }; }
};
const bien = { ok: true as const, data: null };

export type Manual = { tipo: "gasto" | "ingreso"; fecha: string; tercero: string; concepto: string | null; categoria: string; total: number; iva: number };
export const agregarMovimiento = (v: Manual & { intento: string }) => envolver<null>(async ({ s, cuenta }) => {
  const { error } = await s.from("fin_movimientos").insert({ ...v, cuenta_id: cuenta, estado: "confirmado", origen: "manual" });
  return error && error.code !== "23505" ? { ok: false, codigo: "error_guardar" } : bien;
});

/** Confirmar o corregir. En un XML los montos son los de la factura: solo cambian fecha de pago, concepto y categoría. */
export const guardarMovimiento = (id: string, v: Omit<Manual, "tipo">) => envolver<null>(async (b) => {
  const m = await leerUno(b, id);
  if (!m) return { ok: false, codigo: "no_encontrado" };
  const comun = { fecha: v.fecha, concepto: v.concepto, categoria: v.categoria, estado: "confirmado", updated_at: ahora() };
  const { error } = await b.s.from("fin_movimientos").update(m.origen === "xml" ? comun : { ...comun, tercero: v.tercero, total: v.total, iva: v.iva }).eq("id", id).eq("cuenta_id", b.cuenta);
  return error ? { ok: false, codigo: "error_guardar" } : bien;
});
/** Confirma de una vez los que no tienen nada por aclarar: con total, de contado y sin parecido con otro. */
export const confirmarListos = () => envolver<{ confirmados: number }>(async (b) => {
  const { data, error } = await leerTodo<Record<string, unknown>>((x, y) => b.s.from("fin_movimientos").select(CAMPOS).eq("cuenta_id", b.cuenta).neq("estado", "descartado").order("fecha").order("id").range(x, y));
  const cob = await leerTodo<Record<string, unknown>>((x, y) => b.s.from("fact_cobros").select("id,origen,proveedor,concepto,monto,devuelto,moneda,comision,pagado_at,estado,motivo").eq("cuenta_id", b.cuenta).order("id").range(x, y));
  if (error || cob.error) return { ok: false, codigo: "error_guardar" };
  const todos = data.map(aMovimiento), cobros = cob.data.map((c) => ({ ...(c as unknown as CobroRes), monto: Number(c.monto), devuelto: Number(c.devuelto), comision: null }));
  const ids = todos.filter((m) => listo(m, todos, cobros)).map((m) => m.id);
  for (let i = 0; i < ids.length; i += 100) exigir(await b.s.from("fin_movimientos").update({ estado: "confirmado", updated_at: ahora() }).eq("cuenta_id", b.cuenta).eq("estado", "por_confirmar").in("id", ids.slice(i, i + 100)), "resultados_escritura");
  return { ok: true, data: { confirmados: ids.length } };
});
export const listo = (m: Movimiento, todos: Movimiento[], cobros: CobroRes[]): boolean => m.estado === "por_confirmar" && m.origen === "xml" && !!m.total && !m.a_credito && !posibleDoble(m, todos, cobros);

export const descartarMovimiento = (id: string) => envolver<null>(async ({ s, cuenta }) => {
  const { data } = await s.from("fin_movimientos").update({ estado: "descartado", updated_at: ahora() }).eq("cuenta_id", cuenta).eq("id", id).select("id");
  return data?.length ? bien : { ok: false, codigo: "no_encontrado" };
});
/** Son el mismo gasto: se queda el que tiene comprobante (o el que no es el fijo) y el otro se descarta. */
export const juntarMovimientos = (id: string, con: string) => envolver<null>(async (b) => {
  const [m, o] = await Promise.all([leerUno(b, id), leerUno(b, con)]);
  if (!m || !o || m.id === o.id || m.tipo !== o.tipo || m.total === null) return { ok: false, codigo: "no_encontrado" };
  const peso = (x: Movimiento) => (x.uuid_sat ? 4 : 0) + (x.origen !== "fijo" ? 2 : 0) + (x.estado === "confirmado" ? 1 : 0);
  const [queda, sale] = peso(m) >= peso(o) ? [m, o] : [o, m];
  exigir(await b.s.from("fin_movimientos").update({ estado: "descartado", updated_at: ahora() }).eq("id", sale.id).eq("cuenta_id", b.cuenta), "resultados_escritura");
  // Con el gasto fijo se conoce el día en que de verdad se pagó y la categoría que eligió la persona.
  exigir(await b.s.from("fin_movimientos").update({ estado: "confirmado", ...(sale.origen === "fijo" ? { categoria: sale.categoria, ...(queda.a_credito ? { fecha: sale.fecha } : {}) } : {}), updated_at: ahora() }).eq("id", queda.id).eq("cuenta_id", b.cuenta), "resultados_escritura");
  return bien;
});

// ── Gastos fijos ─────────────────────────────────────────────────────────────

export type FijoNuevo = { proveedor: string; categoria: string; total: number; dia: number; desde: string };
export const agregarFijo = (v: FijoNuevo & { intento: string }) => envolver<null>(async (b) => {
  const { error } = await b.s.from("fin_recurrentes").insert({ ...v, cuenta_id: b.cuenta });
  if (error && error.code !== "23505") return { ok: false, codigo: "error_guardar" };
  await anotarFijos(b);
  return bien;
});
/** Cambia lo que se anotará de aquí en adelante; los meses ya anotados no se mueven. */
export const editarFijo = (id: string, v: Omit<FijoNuevo, "desde">) => envolver<null>(async ({ s, cuenta }) => {
  const { data } = await s.from("fin_recurrentes").update(v).eq("cuenta_id", cuenta).eq("id", id).select("id");
  return data?.length ? bien : { ok: false, codigo: "no_encontrado" };
});
export const terminarFijo = (id: string) => envolver<null>(async ({ s, cuenta }) => {
  const mes = mesDe(new Date());
  const { data: ya } = await s.from("fin_movimientos").select("id").eq("cuenta_id", cuenta).eq("recurrente_id", id).eq("periodo", mes).maybeSingle();
  const { data } = await s.from("fin_recurrentes").update({ hasta: ya ? mes : mesAnterior(mes) }).eq("cuenta_id", cuenta).eq("id", id).select("id");
  return data?.length ? bien : { ok: false, codigo: "no_encontrado" };
});
/** Anota los gastos fijos cuyo día ya llegó. Repetible: hay uno por mes. Si ya está el recibo real, espera a una persona. */
async function anotarFijos(b: Base): Promise<number> {
  const fijos = (exigir(await b.s.from("fin_recurrentes").select("id,proveedor,categoria,total,dia,desde,hasta").eq("cuenta_id", b.cuenta).limit(200), "resultados_fijos") ?? []) as unknown as Fijo[];
  if (!fijos.length) return 0;
  const { data, error } = await leerTodo<Record<string, unknown>>((x, y) => b.s.from("fin_movimientos").select(CAMPOS).eq("cuenta_id", b.cuenta).order("fecha").order("id").range(x, y));
  if (error) throw new Error("resultados_movimientos");
  const todos = data.map(aMovimiento);
  let nuevos = 0;
  for (const f of fijos) for (const v of vencidosDe(f, new Date())) {
    if (todos.some((m) => m.recurrente_id === f.id && m.periodo === v.periodo)) continue;
    const m: Movimiento = { id: "", tipo: "gasto", estado: "confirmado", origen: "fijo", fecha: v.fecha, tercero: f.proveedor, concepto: null, categoria: f.categoria, total: Number(f.total), iva: 0, retenido: 0, moneda: "MXN", total_original: null, a_credito: false, uuid_sat: null, recurrente_id: f.id, periodo: v.periodo };
    const { id: _, ...fila } = m; void _;
    const ins = await b.s.from("fin_movimientos").insert({ ...fila, estado: posibleDoble(m, todos, []) ? "por_confirmar" : "confirmado", cuenta_id: b.cuenta });
    if (ins.error && ins.error.code !== "23505") throw new Error("resultados_escritura");
    if (!ins.error) nuevos++;
  }
  return nuevos;
}

export const guardarTc = (tc: number | null) => envolver<null>(async ({ s, cuenta }) => {
  const { error } = await s.from("fin_ajustes").upsert({ cuenta_id: cuenta, tc_usd: tc, updated_at: ahora() }, { onConflict: "cuenta_id" });
  return error ? { ok: false, codigo: "error_guardar" } : bien;
});

// ── Reloj ────────────────────────────────────────────────────────────────────

/** Cada día: anota los gastos fijos y, desde el día 2, avisa una vez que el estado del mes anterior está listo. */
export async function correrResultados(): Promise<{ fijos: number; aviso: string | null } | null> {
  const b = await base();
  if (!b) return null;
  const fijos = await anotarFijos(b), hoy = hoyMx(), mes = mesAnterior(hoy.slice(0, 7));
  const { data: aj } = await b.s.from("fin_ajustes").select("aviso_mes").eq("cuenta_id", b.cuenta).maybeSingle();
  if (!aj?.aviso_mes) { // recién instalado: lo de antes no se avisa
    await b.s.from("fin_ajustes").upsert({ cuenta_id: b.cuenta, aviso_mes: mes }, { onConflict: "cuenta_id" });
    return { fijos, aviso: null };
  }
  if (Number(hoy.slice(8)) < 2 || aj.aviso_mes >= mes) return { fijos, aviso: null };
  const l = await leerResultados(mes);
  if (!l) return { fijos, aviso: null };
  const { partidas } = partidasDe(l.datos), e = estadoDe(partidas, [mes]), pendientes = l.datos.movimientos.filter((m) => m.estado === "por_confirmar").length;
  const { data: tomado } = await b.s.from("fin_ajustes").update({ aviso_mes: mes, updated_at: ahora() }).eq("cuenta_id", b.cuenta).eq("aviso_mes", aj.aviso_mes).select("cuenta_id");
  if (!tomado?.length || e.vacio) return { fijos, aviso: null };
  const enlace = `https://nasus.mx/admin/resultados?mes=${mes}`, frases = explicar(mes, e, estadoDe(partidas, [mesAnterior(mes)]), false);
  await avisarAdmin(`📊 Tu estado de resultados de ${nombreMes(mes)}:\n${frases.join("\n")}${pendientes ? `\n\nTe faltan ${pendientes} por confirmar.` : ""}\n${enlace}`, { motivo: "Estado de resultados listo", contacto: nombreMes(mes), enlace }).catch(() => undefined);
  return { fijos, aviso: mes };
}

/** Resumen de un mes para Nasus IA (/admin/ia): las mismas cifras de la tabla. */
export async function resumenResultados(mes: string) {
  const l = await leerResultados(mes);
  if (!l) return null;
  const { partidas, avisos } = partidasDe(l.datos), e = estadoDe(partidas, [mes]), previo = estadoDe(partidas, [mesAnterior(mes)]);
  return { mes, lectura: explicar(mes, e, previo, mes === mesDe(new Date())), estado: e, mes_anterior: previo, avisos: avisos.filter((a) => a.mes === mes).map((a) => a.texto), por_confirmar: l.datos.movimientos.filter((m) => m.estado === "por_confirmar").length, gastos_fijos: l.fijos.filter((f) => !f.hasta).map((f) => `${f.proveedor}: ${dinero(f.total)}`) };
}
