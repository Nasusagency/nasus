import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { codigoNuevo, limpiarPublico, type Entrada, type Interpretacion } from "./core";
import type { Resultado } from "./motor";
import type { Lanzamiento, ResultadoLanzamiento } from "@/lib/asistente/lanzamiento";
import type { ResultadoClientes } from "@/lib/asistente/opinion-simulador";

/** Simulaciones guardadas (migración 0100). Las de la página pública que nadie ligó a un negocio se borran a los 30 días. */
const DIAS_SUELTAS = 30;
function db() {
  const c = createServiceClient();
  if (!c) throw new Error("simulador_sin_base");
  return c;
}

export interface Simulacion { id: string; codigo: string; entrada: { a: Entrada; b: Entrada | null }; resultado: Resultado; real: string | null; created_at: string }
const COLS = "id,codigo,entrada,resultado,real,created_at";

/** Guarda y devuelve su código; null si no se pudo (la persona ve su resultado igual). */
export async function guardarSimulacion(p: { origen: "publico" | "tablero"; espacioId?: string; a: Entrada; b: Entrada | null; resultado: Resultado }): Promise<string | null> {
  try {
    for (let i = 0; i < 3; i++) {
      const codigo = codigoNuevo(crypto.getRandomValues(new Uint8Array(8)));
      const { error } = await db().from("simulaciones").insert({ codigo, origen: p.origen, espacio_id: p.espacioId ?? null, entrada: { a: p.a, b: p.b }, resultado: p.resultado });
      if (!error) return codigo;
      if (error.code !== "23505") { console.error("[simulador] guardar", error.code); return null; }
    }
  } catch { console.error("[simulador] guardar"); }
  return null;
}

export async function borrarSueltas(): Promise<void> {
  const antes = new Date(Date.now() - DIAS_SUELTAS * 86_400_000).toISOString();
  await db().from("simulaciones").delete().is("espacio_id", null).lt("created_at", antes);
}

/** La simulación pública con ese código, si nadie la ha ligado a un negocio. */
export async function simulacionSuelta(codigo: string): Promise<Simulacion | null> {
  const { data } = await db().from("simulaciones").select(COLS).eq("codigo", codigo).is("espacio_id", null).maybeSingle();
  return (data as Simulacion | null) ?? null;
}

/** La simulación de la página con ese código, esté ligada o no (para mandar su estudio). */
export async function simulacionPublica(codigo: string): Promise<Simulacion | null> {
  const { data } = await db().from("simulaciones").select(COLS).eq("codigo", codigo).eq("origen", "publico").maybeSingle();
  return (data as Simulacion | null) ?? null;
}

/**
 * El público con el que ya se simuló esta misma idea: al cambiar solo el precio debe opinar exactamente la misma gente.
 * null si el código no es de quien pregunta o si cambió algo más que el precio.
 */
export async function publicoPrevio(codigo: unknown, entrada: Entrada, espacioId: string | null): Promise<Interpretacion | null> {
  if (typeof codigo !== "string" || !/^[A-Z2-9]{8}$/.test(codigo)) return null;
  try {
    const q = db().from("simulaciones").select(COLS).eq("codigo", codigo).in("origen", ["publico", "tablero"]);
    const { data } = await (espacioId ? q.eq("espacio_id", espacioId) : q.is("espacio_id", null)).maybeSingle();
    const s = data as Simulacion | null, a = s?.entrada.a;
    if (!s || s.entrada.b || !a || a.producto !== entrada.producto || a.detalle !== entrada.detalle || a.para !== entrada.para) return null;
    const { nombre, categoria, publico, quienes, hoy, esCita, accion, precioEscrito } = s.resultado;
    return { valida: true, nombre, categoria, publico: limpiarPublico(publico), quienes: quienes ?? "", hoy, esCita, accion: accion ?? "compra", precioEscrito: precioEscrito ?? "", otraCosa: "" };
  } catch { return null; }
}

/** Pasa una simulación de la página pública al negocio que acaba de empezar su prueba. Una sola vez. */
export async function ligarSimulacion(codigo: string, espacioId: string): Promise<boolean> {
  const { data } = await db().from("simulaciones").update({ espacio_id: espacioId }).eq("codigo", codigo).is("espacio_id", null).select("id");
  return (data ?? []).length > 0;
}

export async function listarSimulaciones(espacioId: string, limite = 20): Promise<Simulacion[]> {
  const { data, error } = await db().from("simulaciones").select(COLS).eq("espacio_id", espacioId).in("origen", ["publico", "tablero"]).order("created_at", { ascending: false }).limit(limite);
  if (error) throw new Error("simulador_lectura");
  return (data ?? []) as Simulacion[];
}

/** Simulación con los propios clientes del negocio (`opinion-simulador.ts`): cuenta para el mismo cupo del mes. */
export interface SimulacionClientes { id: string; entrada: { mensaje: string }; resultado: ResultadoClientes; real: string | null; created_at: string }
export async function guardarSimulacionClientes(espacioId: string, mensaje: string, resultado: ResultadoClientes): Promise<void> {
  const codigo = codigoNuevo(crypto.getRandomValues(new Uint8Array(8)));
  const { error } = await db().from("simulaciones").insert({ codigo, origen: "clientes", espacio_id: espacioId, entrada: { mensaje }, resultado });
  if (error) console.error("[simulador] guardar", error.code);
}
export async function listarSimulacionesClientes(espacioId: string, limite = 10): Promise<SimulacionClientes[]> {
  const { data, error } = await db().from("simulaciones").select("id,entrada,resultado,real,created_at").eq("espacio_id", espacioId).eq("origen", "clientes").order("created_at", { ascending: false }).limit(limite);
  if (error) throw new Error("simulador_lectura");
  return (data ?? []) as SimulacionClientes[];
}

/** Estudio de lanzamiento (`lib/asistente/lanzamiento.ts`): mismo cupo. */
export interface EstudioLanzamiento { id: string; entrada: Lanzamiento; resultado: ResultadoLanzamiento; real: string | null; created_at: string }
export async function guardarLanzamiento(espacioId: string, entrada: Lanzamiento, resultado: ResultadoLanzamiento): Promise<void> {
  const { error } = await db().from("simulaciones").insert({ codigo: codigoNuevo(crypto.getRandomValues(new Uint8Array(8))), origen: "lanzamiento", espacio_id: espacioId, entrada, resultado });
  if (error) console.error("[simulador] guardar", error.code);
}
export async function listarLanzamientos(espacioId: string, limite = 10): Promise<EstudioLanzamiento[]> {
  const { data, error } = await db().from("simulaciones").select("id,entrada,resultado,real,created_at").eq("espacio_id", espacioId).eq("origen", "lanzamiento").order("created_at", { ascending: false }).limit(limite);
  if (error) throw new Error("simulador_lectura");
  return (data ?? []) as EstudioLanzamiento[];
}

/** Cuántas lleva este mes el negocio (las que trajo de la página pública no cuentan). */
export async function simulacionesMes(espacioId: string, ahora = new Date()): Promise<number> {
  const inicio = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), 1, 6)).toISOString();
  const { count, error } = await db().from("simulaciones").select("id", { count: "exact", head: true }).eq("espacio_id", espacioId).in("origen", ["tablero", "clientes", "lanzamiento"]).gte("created_at", inicio);
  if (error) throw new Error("simulador_lectura");
  return count ?? 0;
}

export async function anotarReal(espacioId: string, id: string, real: string | null): Promise<boolean> {
  const { data, error } = await db().from("simulaciones").update({ real, real_at: real ? new Date().toISOString() : null }).eq("espacio_id", espacioId).eq("id", id).select("id");
  return !error && (data ?? []).length > 0;
}
