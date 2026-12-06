import "server-only";

import { createServiceClient } from "@/lib/supabase/service";
import {
  normalizar, ALTA_VIGENCIA_MS, ALTA_WEB_VIGENCIA_MS, CONTEXTO_VIGENCIA_MS, PRUEBA_MOVIMIENTOS,
  type EspacioPrueba, type ItemMovimiento, type Plan, type Movimiento, type Pago, type Producto, type Turno,
} from "./core";

/** Acceso a datos del asistente. Los errores llevan solo un código: nunca datos del cliente. */

export interface Espacio extends EspacioPrueba { id: string; nombre: string; sector: string | null; token: string; plan: Plan }
export interface Miembro { id: string; espacio_id: string; numero: string; nombre: string | null; rol: "dueno" | "equipo"; contexto: Turno[]; contexto_at: string | null; dia: string | null; llamadas_dia: number }

function db() {
  const client = createServiceClient();
  if (!client) throw new Error("asistente_sin_base");
  return client;
}
function ok<T>(res: { data: T | null; error: unknown }, codigo: string): T {
  if (res.error || res.data == null) throw new Error(codigo);
  return res.data;
}

const COLS_ESPACIO = "id,nombre,sector,estado,plan,prueba_vence_at,limite_movimientos,token";
const COLS_MIEMBRO = "id,espacio_id,numero,nombre,rol,contexto,contexto_at,dia,llamadas_dia";

export async function getMiembro(numero: string): Promise<Miembro | null> {
  const { data, error } = await db().from("asistente_miembros").select(COLS_MIEMBRO).eq("numero", numero).maybeSingle();
  if (error) throw new Error("asistente_miembro_lectura");
  return (data as Miembro | null) ?? null;
}

export async function getEspacio(id: string): Promise<Espacio> {
  return ok(await db().from("asistente_espacios").select(COLS_ESPACIO).eq("id", id).maybeSingle(), "asistente_espacio_lectura") as Espacio;
}

export async function getEspacioPorToken(token: string): Promise<Espacio | null> {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const { data } = await db().from("asistente_espacios").select(COLS_ESPACIO).eq("token", token).maybeSingle();
  return (data as Espacio | null) ?? null;
}

export async function marcarVencido(espacioId: string): Promise<void> {
  await db().from("asistente_espacios").update({ estado: "vencido" }).eq("id", espacioId).eq("estado", "prueba");
}

// ── Alta conversacional ─────────────────────────────────────────────────────

export interface Alta { numero: string; paso: 1 | 2; nombre: string | null; sector: string | null; updated_at: string; acepto_privacidad_at: string | null }

export async function getAlta(numero: string): Promise<Alta | null> {
  const { data } = await db().from("asistente_altas").select("numero,paso,nombre,sector,updated_at,acepto_privacidad_at").eq("numero", numero).maybeSingle();
  const alta = data as Alta | null;
  if (!alta) return null;
  const vigencia = alta.acepto_privacidad_at ? ALTA_WEB_VIGENCIA_MS : ALTA_VIGENCIA_MS;
  if (Date.now() - new Date(alta.updated_at).getTime() > vigencia) { await borrarAlta(numero); return null; }
  return alta;
}
export async function iniciarAlta(numero: string, origen: "whatsapp" | "web" = "whatsapp"): Promise<void> {
  const ahora = new Date().toISOString();
  const res = await db().from("asistente_altas").upsert(
    { numero, paso: 1, nombre: null, sector: null, updated_at: ahora, origen, acepto_privacidad_at: origen === "web" ? ahora : null },
    { onConflict: "numero" },
  );
  if (res.error) throw new Error("asistente_alta_escritura");
}
export async function avanzarAlta(numero: string, nombre: string, sector: string): Promise<void> {
  const res = await db().from("asistente_altas").update({ paso: 2, nombre, sector, updated_at: new Date().toISOString() }).eq("numero", numero);
  if (res.error) throw new Error("asistente_alta_escritura");
}
export async function borrarAlta(numero: string): Promise<void> {
  await db().from("asistente_altas").delete().eq("numero", numero);
}

export async function crearEspacio(input: { nombre: string; sector: string | null; queRegistrar: string | null; numero: string }): Promise<Espacio> {
  const espacio = ok(
    await db().from("asistente_espacios").insert({ nombre: input.nombre.slice(0, 120), sector: input.sector?.slice(0, 200) ?? null, que_registrar: input.queRegistrar?.slice(0, 500) ?? null, limite_movimientos: PRUEBA_MOVIMIENTOS }).select(COLS_ESPACIO).single(),
    "asistente_espacio_escritura",
  ) as Espacio;
  const miembro = await db().from("asistente_miembros").insert({ espacio_id: espacio.id, numero: input.numero, rol: "dueno" });
  if (miembro.error) {
    await db().from("asistente_espacios").delete().eq("id", espacio.id);
    throw new Error("asistente_miembro_escritura");
  }
  return espacio;
}

export async function agregarMiembro(espacioId: string, numero: string, nombre: string | null): Promise<"ok" | "existe"> {
  const { error } = await db().from("asistente_miembros").insert({ espacio_id: espacioId, numero, nombre: nombre?.slice(0, 80) ?? null, rol: "equipo" });
  if (!error) return "ok";
  if ((error as { code?: string }).code === "23505") return "existe";
  throw new Error("asistente_miembro_escritura");
}
export async function contarMiembros(espacioId: string): Promise<number> {
  const { count } = await db().from("asistente_miembros").select("id", { count: "exact", head: true }).eq("espacio_id", espacioId);
  return count ?? 0;
}

// ── Contexto corto de la charla y tope diario de llamadas a la IA ───────────

export async function guardarContexto(miembroId: string, turnos: Turno[]): Promise<void> {
  await db().from("asistente_miembros").update({ contexto: turnos, contexto_at: new Date().toISOString() }).eq("id", miembroId);
}
export function contextoVigente(m: Miembro, ahora = Date.now()): Turno[] {
  if (!m.contexto_at || ahora - new Date(m.contexto_at).getTime() > CONTEXTO_VIGENCIA_MS) return [];
  return Array.isArray(m.contexto) ? m.contexto : [];
}
/** Suma una llamada del día; devuelve cuántas lleva ya (con la actual). */
export async function contarLlamadaDia(m: Miembro, hoy: string): Promise<number> {
  const n = m.dia === hoy ? m.llamadas_dia + 1 : 1;
  await db().from("asistente_miembros").update({ dia: hoy, llamadas_dia: n }).eq("id", m.id);
  return n;
}

// ── Productos, movimientos, pagos ───────────────────────────────────────────

export async function listarProductos(espacioId: string): Promise<Producto[]> {
  const { data, error } = await db().from("asistente_productos").select("id,nombre,unidad,stock_minimo").eq("espacio_id", espacioId).order("nombre").limit(500);
  if (error) throw new Error("asistente_productos_lectura");
  return ((data ?? []) as Array<Omit<Producto, "stock_minimo"> & { stock_minimo: number | string | null }>).map((p) => ({ ...p, stock_minimo: p.stock_minimo == null ? null : Number(p.stock_minimo) }));
}

/** Busca por nombre normalizado y, si no existe, lo crea. */
export async function productoPorNombre(espacioId: string, nombre: string, unidad: string): Promise<Producto> {
  const norm = normalizar(nombre);
  const existente = await db().from("asistente_productos").select("id,nombre,unidad,stock_minimo").eq("espacio_id", espacioId).eq("nombre_norm", norm).maybeSingle();
  if (existente.data) return { ...(existente.data as Producto), stock_minimo: existente.data.stock_minimo == null ? null : Number(existente.data.stock_minimo) };
  const creado = await db().from("asistente_productos").insert({ espacio_id: espacioId, nombre: nombre.slice(0, 80), nombre_norm: norm, unidad: unidad.slice(0, 20) }).select("id,nombre,unidad,stock_minimo").single();
  if (creado.error || !creado.data) {
    // Carrera: otro mensaje lo creó entre la lectura y la escritura.
    const otra = await db().from("asistente_productos").select("id,nombre,unidad,stock_minimo").eq("espacio_id", espacioId).eq("nombre_norm", norm).maybeSingle();
    if (otra.data) return { ...(otra.data as Producto), stock_minimo: otra.data.stock_minimo == null ? null : Number(otra.data.stock_minimo) };
    throw new Error("asistente_producto_escritura");
  }
  return { ...(creado.data as Producto), stock_minimo: null };
}

export async function insertarMovimiento(espacioId: string, productoId: string, item: ItemMovimiento, numero: string): Promise<void> {
  const res = await db().from("asistente_movimientos").insert({
    espacio_id: espacioId, producto_id: productoId, tipo: item.tipo, cantidad: item.cantidad,
    contraparte: item.contraparte, monto: item.monto, fiado: item.fiado, nota: item.nota, registrado_por: numero,
  });
  if (res.error) throw new Error("asistente_movimiento_escritura");
}

export async function insertarPago(espacioId: string, contraparte: string, monto: number, numero: string): Promise<void> {
  const res = await db().from("asistente_pagos").insert({ espacio_id: espacioId, contraparte: contraparte.slice(0, 80), monto, registrado_por: numero });
  if (res.error) throw new Error("asistente_pago_escritura");
}

export async function contarMovimientos(espacioId: string): Promise<number> {
  const { count, error } = await db().from("asistente_movimientos").select("id", { count: "exact", head: true }).eq("espacio_id", espacioId).is("anulado_at", null);
  if (error) throw new Error("asistente_movimientos_lectura");
  return count ?? 0;
}

const num = (v: unknown) => Number(v);

export async function listarMovimientos(espacioId: string, opciones: { desde?: Date; hasta?: Date; limite?: number } = {}): Promise<Movimiento[]> {
  let q = db().from("asistente_movimientos").select("id,producto_id,tipo,cantidad,contraparte,monto,fiado,nota,registrado_por,anulado_at,created_at").eq("espacio_id", espacioId).order("created_at", { ascending: false }).limit(opciones.limite ?? 5000);
  if (opciones.desde) q = q.gte("created_at", opciones.desde.toISOString());
  if (opciones.hasta) q = q.lt("created_at", opciones.hasta.toISOString());
  const { data, error } = await q;
  if (error) throw new Error("asistente_movimientos_lectura");
  return ((data ?? []) as Array<Record<string, unknown>>).map((m) => ({ ...(m as unknown as Movimiento), cantidad: num(m.cantidad), monto: m.monto == null ? null : num(m.monto) }));
}

export async function listarPagos(espacioId: string, opciones: { desde?: Date; hasta?: Date } = {}): Promise<Pago[]> {
  let q = db().from("asistente_pagos").select("id,contraparte,monto,anulado_at,created_at").eq("espacio_id", espacioId).order("created_at", { ascending: false }).limit(5000);
  if (opciones.desde) q = q.gte("created_at", opciones.desde.toISOString());
  if (opciones.hasta) q = q.lt("created_at", opciones.hasta.toISOString());
  const { data, error } = await q;
  if (error) throw new Error("asistente_pagos_lectura");
  return ((data ?? []) as Array<Record<string, unknown>>).map((p) => ({ ...(p as unknown as Pago), monto: num(p.monto) }));
}

/** Anula lo último que registró esta persona (movimiento o pago) en las últimas 24 h. */
export async function anularUltimo(espacioId: string, numero: string): Promise<string | null> {
  const desde = new Date(Date.now() - 86_400_000).toISOString();
  const [mov, pago] = await Promise.all([
    db().from("asistente_movimientos").select("id,created_at,tipo,cantidad,producto_id").eq("espacio_id", espacioId).eq("registrado_por", numero).is("anulado_at", null).gte("created_at", desde).order("created_at", { ascending: false }).limit(1),
    db().from("asistente_pagos").select("id,created_at,contraparte,monto").eq("espacio_id", espacioId).eq("registrado_por", numero).is("anulado_at", null).gte("created_at", desde).order("created_at", { ascending: false }).limit(1),
  ]);
  const m = (mov.data?.[0] ?? null) as { id: string; created_at: string; tipo: string; cantidad: number | string; producto_id: string } | null;
  const p = (pago.data?.[0] ?? null) as { id: string; created_at: string; contraparte: string; monto: number | string } | null;
  const ahora = new Date().toISOString();
  if (m && (!p || m.created_at >= p.created_at)) {
    await db().from("asistente_movimientos").update({ anulado_at: ahora }).eq("id", m.id);
    const prod = await db().from("asistente_productos").select("nombre,unidad").eq("id", m.producto_id).maybeSingle();
    return `Anulé la ${m.tipo} de ${Number(m.cantidad)} ${prod.data?.unidad ?? ""} de ${prod.data?.nombre ?? "producto"}.`;
  }
  if (p) {
    await db().from("asistente_pagos").update({ anulado_at: ahora }).eq("id", p.id);
    return `Anulé el pago de ${p.contraparte} por $${Number(p.monto)}.`;
  }
  return null;
}
