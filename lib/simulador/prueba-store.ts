import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { leerTodo } from "@/lib/supabase/paginar";
import { estimarCostoUsd } from "@/lib/consumo/precios";
import datos from "./datos/pares-titulares.json";
import { Gasto, enParalelo, pedirJson } from "./motor";
import {
  ESQUEMA_JUEZ, ESQUEMA_LECTOR, LECTORES, PARES_POR_PASO, PROMPT_JUEZ_EN, PROMPT_LECTOR_EN, conIguales, evaluar, leerJuez, leerLector, mensajeJuezEn, mensajeLector, probPanel, promediarOrdenes,
  type Fila, type Par, type ResultadoPrueba,
} from "./prueba";

/** Corre la prueba de acierto por pasos cortos (el panel los va pidiendo). Solo cuentas y probabilidades: sin PII. */
export const PARES: Par[] = conIguales((datos as { pares: Array<Omit<Par, "gana" | "grupo"> & { gana: string; grupo: string }> }).pares as Par[]);
const MODELO_FUERTE = "claude-sonnet-5-6";

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("simulador_sin_base");
  return c;
}
export interface Prueba { id: string; estado: "corriendo" | "terminada"; resultado: ResultadoPrueba | null; usd: number; created_at: string; terminada_at: string | null }
const COLS = "id,estado,resultado,usd,created_at,terminada_at";

export async function ultimaPrueba(): Promise<{ prueba: Prueba; hechos: number } | null> {
  const { data, error } = await db().from("simulador_pruebas").select(COLS).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error("simulador_lectura");
  if (!data) return null;
  const { count } = await db().from("simulador_prueba_filas").select("par", { count: "exact", head: true }).eq("prueba_id", data.id);
  return { prueba: data as unknown as Prueba, hechos: count ?? 0 };
}

export async function iniciarPrueba(): Promise<string | null> {
  const abierta = await ultimaPrueba();
  if (abierta?.prueba.estado === "corriendo") return abierta.prueba.id;
  const { data, error } = await db().from("simulador_pruebas").insert({}).select("id").single();
  return error ? null : data.id;
}

async function correrPar(par: Par, gasto: Gasto): Promise<Pick<Fila, "simple" | "fuerte" | "panel">> {
  const juez = async (x: string, y: string, fuerte: boolean) => {
    const j = await pedirJson({ system: PROMPT_JUEZ_EN, user: mensajeJuezEn(x, y), schema: ESQUEMA_JUEZ, gasto, ...(fuerte ? { modelo: MODELO_FUERTE, fuerte: true, max: 2000 } : { max: 60 }) });
    return j ? leerJuez(j) : null;
  };
  let a = 0, b = 0, leidos = 0;
  const [s1, s2, f1, f2] = await Promise.all([
    juez(par.a, par.b, false), juez(par.b, par.a, false), juez(par.a, par.b, true), juez(par.b, par.a, true),
    enParalelo(Array.from({ length: LECTORES }, (_, i) => i), async (i) => {
      const j = await pedirJson({ system: PROMPT_LECTOR_EN, user: mensajeLector(i, par.a, par.b), schema: ESQUEMA_LECTOR, gasto, max: 120 });
      const v = j ? leerLector(j, i) : null;
      if (v) leidos++;
      if (v === "a") a++; else if (v === "b") b++;
    }, 6),
  ]);
  return { simple: promediarOrdenes(s1, s2), fuerte: promediarOrdenes(f1, f2), panel: leidos >= LECTORES / 2 ? probPanel(a, b) : null };
}

export type Paso = { hechos: number; total: number; terminada: boolean } | { error: "ocupada" | "ia" | "base" };

/** Un paso: los siguientes 5 pares. Una sola corrida a la vez, aunque el panel esté abierto en dos lados. */
export async function pasoPrueba(id: string): Promise<Paso> {
  const ahora = new Date();
  const tomada = await db().from("simulador_pruebas").update({ ocupada_hasta: new Date(ahora.getTime() + 150_000).toISOString() })
    .eq("id", id).eq("estado", "corriendo").or(`ocupada_hasta.is.null,ocupada_hasta.lt.${ahora.toISOString()}`).select("id,usd");
  if (tomada.error) return { error: "base" };
  if (!tomada.data?.length) return { error: "ocupada" };
  const gasto = new Gasto();
  let usd = Number(tomada.data[0].usd) || 0;
  try {
    const leer = () => leerTodo<{ par: string; simple: number | null; fuerte: number | null; panel: number | null }>((x, y) => db().from("simulador_prueba_filas").select("par,simple,fuerte,panel").eq("prueba_id", id).order("par").range(x, y));
    const { data: filas, error } = await leer();
    if (error) return { error: "base" };
    const hechos = new Set((filas ?? []).map((f) => f.par));
    const siguientes = PARES.filter((p) => !hechos.has(p.id)).slice(0, PARES_POR_PASO);
    const nuevas = await Promise.all(siguientes.map(async (p) => ({ prueba_id: id, par: p.id, ...(await correrPar(p, gasto)) })));
    usd += gasto.lista().reduce((s, u) => s + (estimarCostoUsd(u.model, u) ?? 0), 0);
    // Incompletos no se guardan: el siguiente paso los reintenta. Al final se aceptan, para que un par que la IA siempre
    // rechaza no deje la prueba dando vueltas.
    const alFinal = PARES.length - hechos.size <= 2 * PARES_POR_PASO;
    const buenas = nuevas.filter((f) => (f.simple !== null && f.panel !== null) || (alFinal && (f.simple !== null || f.panel !== null || f.fuerte !== null)));
    if (siguientes.length && !buenas.length) return { error: "ia" };
    if (buenas.length) {
      const { error: e } = await db().from("simulador_prueba_filas").upsert(buenas, { onConflict: "prueba_id,par" });
      if (e) return { error: "base" };
    }
    const total = hechos.size + buenas.length;
    if (total < PARES.length) return { hechos: total, total: PARES.length, terminada: false };
    const porId = new Map(PARES.map((p) => [p.id, p]));
    const completas: Fila[] = [...(filas ?? []), ...buenas].flatMap((f) => { const p = porId.get(f.par); return p ? [{ par: f.par, grupo: p.grupo, gana: p.gana, simple: f.simple, fuerte: f.fuerte, panel: f.panel }] : []; });
    await db().from("simulador_pruebas").update({ estado: "terminada", resultado: evaluar(completas), terminada_at: new Date().toISOString() }).eq("id", id);
    return { hechos: total, total, terminada: true };
  } finally {
    gasto.registrar("simulador_prueba");
    await db().from("simulador_pruebas").update({ ocupada_hasta: null, usd: Math.round(usd * 10_000) / 10_000 }).eq("id", id);
  }
}
