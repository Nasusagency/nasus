import "server-only";

import { createServiceClient } from "@/lib/supabase/service";
import { leerTodo } from "@/lib/supabase/paginar";
import { sincronizarLead, sincronizarPorEspacio } from "./crm";
import {
  normalizar, ALTA_VIGENCIA_MS, ALTA_WEB_VIGENCIA_MS, CONTEXTO_VIGENCIA_MS, PRUEBA_MOVIMIENTOS,
  type EspacioPrueba, type ItemMovimiento, type Plan, type Movimiento, type Pago, type Producto, type Turno,
} from "./core";
import type { Giro } from "./giro";

export type ProveedorPago = "mercadopago" | "paypal" | "stripe";
import type { Contacto, TipoContacto } from "./directorio";

/** Acceso a datos del asistente. Los errores llevan solo un código: nunca datos del cliente. */

export interface Espacio extends EspacioPrueba { id: string; nombre: string; sector: string | null; token: string; plan: Plan; mp_preapproval_id?: string | null; pago_proveedor?: ProveedorPago | null; reactivado_at?: string | null; tablero_clave_hash?: string | null; giro?: Giro | null; modulos?: Record<string, boolean> | null; perfil?: unknown }
export interface Miembro { id: string; espacio_id: string; numero: string; nombre: string | null; rol: "dueno" | "encargado" | "equipo"; contexto: Turno[]; contexto_at: string | null; dia: string | null; llamadas_dia: number }

function db() {
  const client = createServiceClient();
  if (!client) throw new Error("asistente_sin_base");
  return client;
}
function ok<T>(res: { data: T | null; error: unknown }, codigo: string): T {
  if (res.error || res.data == null) throw new Error(codigo);
  return res.data;
}

const COLS_ESPACIO = "id,nombre,sector,estado,plan,prueba_vence_at,limite_movimientos,token,mp_estado,mp_preapproval_id,pago_proveedor,reactivado_at,tablero_clave_hash,giro,modulos,perfil";
const COLS_MIEMBRO = "id,espacio_id,numero,nombre,rol,contexto,contexto_at,dia,llamadas_dia";

export async function getMiembro(numero: string): Promise<Miembro | null> {
  const { data, error } = await db().from("asistente_miembros").select(COLS_MIEMBRO).eq("numero", numero).maybeSingle();
  if (error) throw new Error("asistente_miembro_lectura");
  return (data as Miembro | null) ?? null;
}

export async function getEspacio(id: string): Promise<Espacio> {
  return ok(await db().from("asistente_espacios").select(COLS_ESPACIO).eq("id", id).maybeSingle(), "asistente_espacio_lectura") as Espacio;
}

/** Espacios cuyo token empieza con alguno de estos prefijos (16 hex, de las cookies del tablero). */
export async function espaciosPorPrefijo(prefijos: string[]): Promise<Espacio[]> {
  const validos = prefijos.filter((p) => /^[a-f0-9]{16}$/.test(p)).slice(0, 10);
  if (!validos.length) return [];
  const { data, error } = await db().from("asistente_espacios").select(COLS_ESPACIO).or(validos.map((p) => `token.like.${p}%`).join(",")).limit(20);
  if (error) throw new Error("asistente_espacio_lectura");
  return ((data ?? []) as Espacio[]).filter((e) => validos.includes(e.token.slice(0, 16)));
}

export async function getEspacioPorToken(token: string): Promise<Espacio | null> {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const { data } = await db().from("asistente_espacios").select(COLS_ESPACIO).eq("token", token).maybeSingle();
  return (data as Espacio | null) ?? null;
}

/** Hash de la contraseña del tablero (null la quita). */
export async function setClaveTablero(espacioId: string, hash: string | null): Promise<void> {
  const res = await db().from("asistente_espacios").update({ tablero_clave_hash: hash }).eq("id", espacioId);
  if (res.error) throw new Error("asistente_espacio_escritura");
}

export async function marcarVencido(espacioId: string): Promise<void> {
  const res = await db().from("asistente_espacios").update({ estado: "vencido" }).eq("id", espacioId).eq("estado", "prueba").select("id");
  if ((res.data ?? []).length) await sincronizarPorEspacio(espacioId, "cancelado");
}

// ── Alta conversacional ─────────────────────────────────────────────────────

export interface Alta { numero: string; paso: 1 | 2; nombre: string | null; sector: string | null; updated_at: string; acepto_privacidad_at: string | null; atribucion: Record<string, string> | null; pago_ref: string | null; mp_preapproval_id: string | null; pago_proveedor?: ProveedorPago | null; mp_estado: EspacioPrueba["mp_estado"]; plan: Plan | null; giro: Giro | null; correo: string | null }

export async function getAlta(numero: string): Promise<Alta | null> {
  const { data } = await db().from("asistente_altas").select("numero,paso,nombre,sector,updated_at,acepto_privacidad_at,atribucion,pago_ref,mp_preapproval_id,pago_proveedor,mp_estado,plan,giro,correo").eq("numero", numero).maybeSingle();
  const alta = data as Alta | null;
  if (!alta) return null;
  const vigencia = alta.acepto_privacidad_at ? ALTA_WEB_VIGENCIA_MS : ALTA_VIGENCIA_MS;
  if (Date.now() - new Date(alta.updated_at).getTime() > vigencia) { await borrarAlta(numero); return null; }
  return alta;
}
export async function iniciarAlta(numero: string, origen: "whatsapp" | "web" = "whatsapp", atribucion: Record<string, string> | null = null, extra: { giro?: Giro | null; correo?: string | null } = {}): Promise<void> {
  const ahora = new Date().toISOString();
  const res = await db().from("asistente_altas").upsert(
    { numero, paso: 1, nombre: null, sector: null, updated_at: ahora, origen, acepto_privacidad_at: origen === "web" ? ahora : null, atribucion, pago_ref: null, mp_preapproval_id: null, mp_estado: null,
      giro: extra.giro ?? null, correo: extra.correo ?? null, correo_recordatorio_at: null },
    { onConflict: "numero" },
  );
  if (res.error) throw new Error("asistente_alta_escritura");
}
export async function avanzarAlta(numero: string, nombre: string, sector: string): Promise<void> {
  const res = await db().from("asistente_altas").update({ paso: 2, nombre, sector, updated_at: new Date().toISOString() }).eq("numero", numero);
  if (res.error) throw new Error("asistente_alta_escritura");
}
/** Ya escribió por WhatsApp: el correo del registro web ya no hace falta y se borra. */
export async function olvidarCorreoAlta(numero: string): Promise<void> {
  await db().from("asistente_altas").update({ correo: null }).eq("numero", numero).not("correo", "is", null);
}
export async function borrarAlta(numero: string): Promise<void> {
  await db().from("asistente_altas").delete().eq("numero", numero);
}

export async function crearEspacio(input: { nombre: string; sector: string | null; queRegistrar: string | null; numero: string; alta?: Alta | null; giro?: Giro | null; plan?: Plan }): Promise<Espacio> {
  const alta = input.alta ?? null;
  const espacio = ok(
    await db().from("asistente_espacios").insert({ nombre: input.nombre.slice(0, 120), sector: input.sector?.slice(0, 200) ?? null, que_registrar: input.queRegistrar?.slice(0, 500) ?? null, limite_movimientos: PRUEBA_MOVIMIENTOS, plan: alta?.plan ?? input.plan ?? "basica", giro: input.giro ?? alta?.giro ?? null,
      registro_origen: alta?.acepto_privacidad_at ? "web" : "whatsapp", atribucion: alta?.atribucion ?? null, pago_ref: alta?.pago_ref ?? null, mp_preapproval_id: alta?.mp_preapproval_id ?? null, pago_proveedor: alta?.pago_proveedor ?? "mercadopago", mp_estado: alta?.mp_estado ?? null }).select(COLS_ESPACIO).single(),
    "asistente_espacio_escritura",
  ) as Espacio;
  const miembro = await db().from("asistente_miembros").insert({ espacio_id: espacio.id, numero: input.numero, rol: "dueno" });
  if (miembro.error) {
    await db().from("asistente_espacios").delete().eq("id", espacio.id);
    throw new Error("asistente_miembro_escritura");
  }
  await sincronizarLead({
    numero: input.numero, ciclo: "prueba", origen: alta?.acepto_privacidad_at ? "assistant_web" : "assistant_whatsapp",
    empresa: espacio.nombre, espacioId: espacio.id, plan: espacio.plan, atribucion: alta?.atribucion ?? null,
  });
  return espacio;
}

export async function renombrarEspacio(espacioId: string, nombre: string): Promise<void> {
  ok(await db().from("asistente_espacios").update({ nombre: nombre.slice(0, 120) }).eq("id", espacioId), "asistente_espacio_escritura");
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

const COLS_PRODUCTO = "id,nombre,unidad,stock_minimo,extra,costo,precio,sku";
type Num = number | string | null;
type FilaProducto = Omit<Producto, "stock_minimo" | "costo" | "precio"> & { stock_minimo: Num; costo?: Num; precio?: Num };
// numeric de Postgres llega como texto: se convierte aquí una sola vez.
const aNum = (v: Num | undefined) => (v == null ? null : Number(v));
const aProducto = (p: FilaProducto): Producto => ({ ...p, stock_minimo: aNum(p.stock_minimo), costo: aNum(p.costo), precio: aNum(p.precio), sku: p.sku ?? null });

export async function listarProductos(espacioId: string): Promise<Producto[]> {
  const { data, error } = await db().from("asistente_productos").select(COLS_PRODUCTO).eq("espacio_id", espacioId).order("nombre").limit(1000);
  if (error) throw new Error("asistente_productos_lectura");
  return ((data ?? []) as FilaProducto[]).map(aProducto);
}

/** Busca por nombre normalizado y, si no existe, lo crea. */
export async function productoPorNombre(espacioId: string, nombre: string, unidad: string): Promise<Producto> {
  const norm = normalizar(nombre);
  const existente = await db().from("asistente_productos").select(COLS_PRODUCTO).eq("espacio_id", espacioId).eq("nombre_norm", norm).maybeSingle();
  if (existente.data) return aProducto(existente.data as FilaProducto);
  const creado = await db().from("asistente_productos").insert({ espacio_id: espacioId, nombre: nombre.slice(0, 80), nombre_norm: norm, unidad: unidad.slice(0, 20) }).select(COLS_PRODUCTO).single();
  if (creado.error || !creado.data) {
    // Carrera: otro mensaje lo creó entre la lectura y la escritura.
    const otra = await db().from("asistente_productos").select(COLS_PRODUCTO).eq("espacio_id", espacioId).eq("nombre_norm", norm).maybeSingle();
    if (otra.data) return aProducto(otra.data as FilaProducto);
    throw new Error("asistente_producto_escritura");
  }
  return aProducto(creado.data as FilaProducto);
}

/** Columnas de la caja: forma de pago y la venta a la que pertenece la línea (para el corte). */
export interface ColumnasCaja { forma_pago?: import("./core").FormaPago | null; venta_id?: string | null; folio?: number | null }

export async function insertarMovimiento(espacioId: string, productoId: string, item: ItemMovimiento, numero: string, extra: Record<string, unknown> = {}, caja: ColumnasCaja = {}): Promise<void> {
  const res = await db().from("asistente_movimientos").insert({
    espacio_id: espacioId, producto_id: productoId, tipo: item.tipo, cantidad: item.cantidad,
    contraparte: item.contraparte, monto: item.monto, fiado: item.fiado, nota: item.nota, registrado_por: numero, extra, ...caja,
  });
  if (res.error) throw new Error("asistente_movimiento_escritura");
}

export async function insertarPago(espacioId: string, contraparte: string, monto: number, numero: string, caja: ColumnasCaja = {}): Promise<void> {
  const res = await db().from("asistente_pagos").insert({ espacio_id: espacioId, contraparte: contraparte.slice(0, 80), monto, registrado_por: numero, ...caja });
  if (res.error) throw new Error("asistente_pago_escritura");
}

/** Movimientos que cuentan para el tope de la prueba: los importados de Excel no cuentan. */
export async function contarMovimientos(espacioId: string): Promise<number> {
  const { count, error } = await db().from("asistente_movimientos").select("id", { count: "exact", head: true }).eq("espacio_id", espacioId).is("anulado_at", null).is("importacion_id", null);
  if (error) throw new Error("asistente_movimientos_lectura");
  return count ?? 0;
}

const num = (v: unknown) => Number(v);

export async function listarMovimientos(espacioId: string, opciones: { desde?: Date; hasta?: Date; limite?: number } = {}): Promise<Movimiento[]> {
  const { data, error } = await leerTodo((a, b) => {
    let q = db().from("asistente_movimientos").select("id,producto_id,tipo,cantidad,contraparte,monto,fiado,nota,registrado_por,anulado_at,created_at,extra,forma_pago,venta_id,folio").eq("espacio_id", espacioId).order("created_at", { ascending: false }).order("id", { ascending: false });
    if (opciones.desde) q = q.gte("created_at", opciones.desde.toISOString());
    if (opciones.hasta) q = q.lt("created_at", opciones.hasta.toISOString());
    return q.range(a, b);
  }, opciones.limite ?? 50_000);
  if (error) throw new Error("asistente_movimientos_lectura");
  return ((data ?? []) as Array<Record<string, unknown>>).map((m) => ({ ...(m as unknown as Movimiento), cantidad: num(m.cantidad), monto: m.monto == null ? null : num(m.monto) }));
}

export async function listarPagos(espacioId: string, opciones: { desde?: Date; hasta?: Date } = {}): Promise<Pago[]> {
  const { data, error } = await leerTodo((a, b) => {
    let q = db().from("asistente_pagos").select("id,contraparte,monto,registrado_por,anulado_at,created_at,forma_pago,venta_id,folio").eq("espacio_id", espacioId).order("created_at", { ascending: false }).order("id", { ascending: false });
    if (opciones.desde) q = q.gte("created_at", opciones.desde.toISOString());
    if (opciones.hasta) q = q.lt("created_at", opciones.hasta.toISOString());
    return q.range(a, b);
  }, 50_000);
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

// ── Suscripción (Mercado Pago, PayPal o Stripe) ─────────────────────────────

/** Stripe cambia el id al pagar (sesión `cs_…` → suscripción `sub_…`): se actualiza por referencia. */
export async function cambiarIdSuscripcion(pagoRef: string, id: string): Promise<void> {
  for (const t of ["asistente_espacios", "asistente_altas"] as const) {
    const res = await db().from(t).update({ mp_preapproval_id: id }).eq("pago_ref", pagoRef).eq("pago_proveedor", "stripe");
    if (res.error) throw new Error("asistente_pago_escritura");
  }
}

export async function guardarPagoAlta(numero: string, pagoRef: string, preapprovalId: string, proveedor: ProveedorPago = "mercadopago"): Promise<void> {
  const res = await db().from("asistente_altas").update({ pago_ref: pagoRef, mp_preapproval_id: preapprovalId, mp_estado: "pending", pago_proveedor: proveedor }).eq("numero", numero);
  if (res.error) throw new Error("asistente_alta_escritura");
}

export async function guardarPagoEspacio(espacioId: string, pagoRef: string, preapprovalId: string, proveedor: ProveedorPago = "mercadopago"): Promise<void> {
  const res = await db().from("asistente_espacios").update({ pago_ref: pagoRef, mp_preapproval_id: preapprovalId, mp_estado: "pending", pago_proveedor: proveedor }).eq("id", espacioId);
  if (res.error) throw new Error("asistente_espacio_escritura");
}

/** Estado de la suscripción según Mercado Pago, aplicado a la alta o al espacio que lleve esa referencia. */
export async function aplicarEstadoSuscripcion(pagoRef: string, estado: NonNullable<EspacioPrueba["mp_estado"]>): Promise<"espacio" | "alta" | "ninguno"> {
  // Primera vez que el proveedor la confirma (transición atómica: dos webhooks seguidos no agradecen dos veces).
  let nuevaId: string | null = null;
  if (estado === "authorized") {
    const t = await db().from("asistente_espacios").update({ mp_estado: "authorized" }).eq("pago_ref", pagoRef).or("mp_estado.is.null,mp_estado.neq.authorized").select("id");
    nuevaId = ((t.data ?? []) as Array<{ id: string }>)[0]?.id ?? null;
  }
  const e = await db().from("asistente_espacios").update({ mp_estado: estado }).eq("pago_ref", pagoRef).select("id,estado,prueba_vence_at");
  const filas = (e.data ?? []) as Array<{ id: string; estado: string; prueba_vence_at: string }>;
  if (filas.length) {
    const f = filas[0];
    if (estado === "authorized" && (f.estado === "vencido" || (f.estado === "prueba" && new Date(f.prueba_vence_at).getTime() <= Date.now()))) await activarEspacio(f.id, null);
    if ((estado === "cancelled" || estado === "paused") && f.estado === "activo") await db().from("asistente_espacios").update({ estado: "vencido" }).eq("id", f.id);
    if (estado === "cancelled" || estado === "paused") await sincronizarPorEspacio(f.id, "cancelado");
    if (nuevaId) await (await import("./gracias")).agradecerSuscripcion(nuevaId);
    return "espacio";
  }
  const a = await db().from("asistente_altas").update({ mp_estado: estado }).eq("pago_ref", pagoRef).select("numero");
  return (a.data ?? []).length ? "alta" : "ninguno";
}

export async function activarEspacio(id: string, plan: Plan | null): Promise<void> {
  const res = await db().from("asistente_espacios").update({ estado: "activo", activado_at: new Date().toISOString(), ...(plan ? { plan } : {}) }).eq("id", id);
  if (res.error) throw new Error("asistente_espacio_escritura");
  await sincronizarPorEspacio(id, "cliente");
}
/** Cambia el plan sin tocar el estado (una prueba sigue en prueba). */
export async function cambiarPlan(id: string, plan: Plan): Promise<void> {
  const res = await db().from("asistente_espacios").update({ plan }).eq("id", id);
  if (res.error) throw new Error("asistente_espacio_escritura");
}

export interface MiembroLista { id: string; numero: string; nombre: string | null; rol: "dueno" | "encargado" | "equipo" }
export async function listarMiembros(espacioId: string): Promise<MiembroLista[]> {
  const { data, error } = await db().from("asistente_miembros").select("id,numero,nombre,rol").eq("espacio_id", espacioId).order("rol").limit(100);
  if (error) throw new Error("asistente_miembros_lectura");
  return (data ?? []) as MiembroLista[];
}

/** ¿El negocio tiene tablas propias (Pro)? Para mostrar «Mis tablas» en el menú. */
export async function hayTablas(espacioId: string): Promise<boolean> {
  const { count } = await db().from("asistente_objetos").select("id", { count: "exact", head: true }).eq("espacio_id", espacioId).is("archivado_at", null);
  return (count ?? 0) > 0;
}

export async function extenderPrueba(id: string, dias: number): Promise<void> {
  const { data } = await db().from("asistente_espacios").select("prueba_vence_at").eq("id", id).single();
  const base = Math.max(Date.now(), new Date((data as { prueba_vence_at: string } | null)?.prueba_vence_at ?? Date.now()).getTime());
  const res = await db().from("asistente_espacios").update({ estado: "prueba", prueba_vence_at: new Date(base + dias * 86_400_000).toISOString(), aviso_dia4_at: null }).eq("id", id);
  if (res.error) throw new Error("asistente_espacio_escritura");
  await sincronizarPorEspacio(id, "prueba");
}
export async function reiniciarPasoAlta(numero: string, giro?: Giro | null): Promise<void> {
  const res = await db().from("asistente_altas").update({ paso: 1, nombre: null, sector: null, updated_at: new Date().toISOString(), ...(giro ? { giro } : {}) }).eq("numero", numero);
  if (res.error) throw new Error("asistente_alta_escritura");
}
export async function setMpEstadoEspacio(id: string, estado: NonNullable<EspacioPrueba["mp_estado"]>): Promise<void> {
  await db().from("asistente_espacios").update({ mp_estado: estado }).eq("id", id);
  if (estado === "cancelled" || estado === "paused") await sincronizarPorEspacio(id, "cancelado");
}

/** Reactivación única de la prueba (5 días y 50 movimientos más que los ya usados). */
export async function reactivarEspacio(id: string): Promise<boolean> {
  const { data } = await db().from("asistente_espacios").select("reactivado_at,estado").eq("id", id).single();
  const e = data as { reactivado_at: string | null; estado: string } | null;
  if (!e || e.reactivado_at || e.estado === "activo") return false;
  const usados = await contarMovimientos(id);
  const res = await db().from("asistente_espacios").update({
    estado: "prueba", prueba_vence_at: new Date(Date.now() + 5 * 86_400_000).toISOString(), limite_movimientos: usados + PRUEBA_MOVIMIENTOS,
    reactivado_at: new Date().toISOString(), aviso_dia4_at: null,
  }).eq("id", id);
  if (res.error) throw new Error("asistente_espacio_escritura");
  await sincronizarPorEspacio(id, "prueba");
  return true;
}
export async function guardarPlanAlta(numero: string, plan: Plan): Promise<void> {
  await db().from("asistente_altas").update({ plan }).eq("numero", numero);
}

// ── Recordatorios ───────────────────────────────────────────────────────────

export interface Recordatorio { id: string; numero: string; texto: string; vence_at: string }

export async function listarRecordatorios(espacioId: string): Promise<Recordatorio[]> {
  const { data } = await db().from("asistente_recordatorios").select("id,numero,texto,vence_at").eq("espacio_id", espacioId).is("enviado_at", null).is("cancelado_at", null).order("vence_at", { ascending: true }).limit(50);
  return (data ?? []) as Recordatorio[];
}
export async function crearRecordatorio(espacioId: string, numero: string, texto: string, venceAt: Date): Promise<void> {
  const res = await db().from("asistente_recordatorios").insert({ espacio_id: espacioId, numero, texto: texto.slice(0, 200), vence_at: venceAt.toISOString() });
  if (res.error) throw new Error("asistente_recordatorio_escritura");
}
export async function cancelarRecordatorio(id: string): Promise<void> {
  await db().from("asistente_recordatorios").update({ cancelado_at: new Date().toISOString() }).eq("id", id).is("enviado_at", null);
}

// ── Datos propios del negocio (campos y tablas personalizadas) ──────────────

/** Une campos propios a un producto (los valores ya vienen validados). */
export async function guardarExtraProducto(espacioId: string, producto: Producto, extra: Record<string, unknown>): Promise<void> {
  const res = await db().from("asistente_productos").update({ extra: { ...(producto.extra ?? {}), ...extra } }).eq("espacio_id", espacioId).eq("id", producto.id);
  if (res.error) throw new Error("asistente_producto_escritura");
}

export interface Registro { id: string; datos: Record<string, unknown>; created_at: string }

export async function objetoIdPorClave(espacioId: string, clave: string): Promise<string | null> {
  const { data, error } = await db().from("asistente_objetos").select("id").eq("espacio_id", espacioId).eq("clave", clave).is("archivado_at", null).maybeSingle();
  if (error) throw new Error("asistente_objetos_lectura");
  return data?.id ?? null;
}

export async function insertarRegistro(espacioId: string, objetoId: string, datos: Record<string, unknown>, numero: string | null): Promise<void> {
  const res = await db().from("asistente_registros").insert({ espacio_id: espacioId, objeto_id: objetoId, datos, registrado_por: numero });
  if (res.error) throw new Error("asistente_registro_escritura");
}

export async function listarRegistros(espacioId: string, objetoId: string, limite = 200): Promise<Registro[]> {
  const { data, error } = await db().from("asistente_registros").select("id,datos,created_at").eq("espacio_id", espacioId).eq("objeto_id", objetoId)
    .is("anulado_at", null).order("created_at", { ascending: false }).limit(limite);
  if (error) throw new Error("asistente_registros_lectura");
  return (data ?? []) as Registro[];
}

/** Todas las tablas propias activas con sus registros (para tablero y Excel). */
export async function listarObjetosConRegistros(espacioId: string, limite = 200): Promise<Array<{ id: string; clave: string; nombre: string; registros: Registro[] }>> {
  const { data, error } = await db().from("asistente_objetos").select("id,clave,nombre").eq("espacio_id", espacioId).is("archivado_at", null).order("created_at");
  if (error) throw new Error("asistente_objetos_lectura");
  return Promise.all((data ?? []).map(async (o) => ({ ...o, registros: await listarRegistros(espacioId, o.id, limite) })));
}

// ── Directorio (módulo «directorio») ─────────────────────────────────────────

export async function listarContactos(espacioId: string): Promise<Contacto[]> {
  const { data, error } = await db().from("asistente_contactos").select("id,nombre,clave,tipo,telefono,nota").eq("espacio_id", espacioId).is("archivado_at", null).order("nombre").limit(1000);
  if (error) throw new Error("asistente_contactos_lectura");
  return (data ?? []) as Contacto[];
}

/** Crea o completa la ficha. Solo cambia los campos que vienen (undefined = no tocar). */
export async function guardarContacto(espacioId: string, nombre: string, datos: { tipo?: TipoContacto; telefono?: string; nota?: string }): Promise<"creado" | "actualizado"> {
  const clave = normalizar(nombre).slice(0, 80);
  if (!clave) throw new Error("asistente_contacto_nombre");
  const previo = await db().from("asistente_contactos").select("id").eq("espacio_id", espacioId).eq("clave", clave).maybeSingle();
  if (previo.error) throw new Error("asistente_contacto_lectura");
  const cambios = { ...datos, updated_at: new Date().toISOString(), archivado_at: null };
  if (previo.data) {
    const res = await db().from("asistente_contactos").update(cambios).eq("id", (previo.data as { id: string }).id).eq("espacio_id", espacioId);
    if (res.error) throw new Error("asistente_contacto_guardar");
    return "actualizado";
  }
  const res = await db().from("asistente_contactos").insert({ espacio_id: espacioId, nombre: nombre.slice(0, 80), clave, ...cambios });
  if (res.error) throw new Error("asistente_contacto_guardar");
  return "creado";
}

// ── Inventario avanzado ──────────────────────────────────────────────────────

/** Siguiente folio de caja del negocio (atómico). null si falla: la venta entra sin folio antes que no entrar. */
export async function siguienteFolio(espacioId: string): Promise<number | null> {
  const r = await db().rpc("asistente_caja_siguiente_folio", { p_espacio: espacioId });
  return r.error || typeof r.data !== "number" ? null : r.data;
}

/** Costo, precio, SKU y mínimo de un producto. Solo cambia lo que viene. */
export async function guardarDatosBaseProducto(espacioId: string, productoId: string, datos: { costo?: number; precio?: number; sku?: string; stock_minimo?: number }): Promise<void> {
  const res = await db().from("asistente_productos").update(datos).eq("id", productoId).eq("espacio_id", espacioId);
  if (res.error) throw new Error("asistente_producto_datos_base");
}
