import "server-only";
import { createHash } from "node:crypto";
import { empujar, type Aparato } from "@/lib/push/web-push";
import { LISTA_PUESTOS, type Puesto } from "./futbol";
import { UNA_VEZ, busca, type Busca } from "./insistir";
import type { Junta } from "./junta";
import { EN_FRENTE, type Linea } from "./linea";
import type { Semana } from "./semana";
import { base, conSemana } from "./semana-store";
import { leerTodo } from "@/lib/supabase/paginar";

/**
 * Avisos de la academia con la página cerrada (0112). Las reglas viven en insistir.ts; aquí se decide a quién le falta, se aparta
 * cada aviso para que salga una sola vez y se manda cifrado a sus aparatos. Nunca escribe en consola a quién se buscó ni para qué.
 */
/** Aparatos por persona y avisos por vuelta: con más, la pantalla se vuelve ruido. */
const MAX = { aparatos: 4, vuelta: 3 };
type Fila = Aparato & { id: number; puesto: Puesto };
const falla = (error: { code?: string } | null, que: string) => { if (error) throw new Error(error.code || que); };
const urge = (x: Busca) => x.clase === "llamada" || x.clase === "fuera" || x.clase === "sala";
/** Lo que recibe el aparato. `g` junta los del mismo asunto en un solo aviso; `v` es la hora en que deja de servir. */
const paquete = (codigo: string, x: Busca) => ({ t: x.titulo, c: x.texto, k: x.clase, g: `${codigo}:${x.clase}`, u: `/academia/semana/${codigo}`, v: x.vence });

async function mandar(aparatos: Fila[], codigo: string, x: Busca): Promise<number> {
  // El tema hace que, si el celular estuvo apagado, solo le llegue el último de su clase.
  const r = await Promise.all(aparatos.map((a) => empujar(a, paquete(codigo, x), { segundos: Math.min(4 * 3600, (x.vence - Date.now()) / 1000), urge: urge(x), tema: createHash("sha256").update(`${codigo}:${x.clase}`).digest("base64url").slice(0, 24) })));
  const muertos = aparatos.filter((_, i) => r[i] === "muerto").map((a) => a.id);
  if (muertos.length) await base().from("academia_aparatos").delete().in("id", muertos);
  return r.filter((y) => y === "ok").length;
}
/** Aparta los avisos que nadie ha mandado: dos peticiones a la vez nunca mandan el mismo. */
async function apartar(codigo: string, p: Puesto, dia: number, x: Busca[]): Promise<Busca[]> {
  if (!x.length) return [];
  const { data, error } = await base().from("academia_avisos").upsert(x.map((y) => ({ codigo, puesto: p, clave: y.clave, clase: y.clase, dia })), { onConflict: "codigo,puesto,clave", ignoreDuplicates: true }).select("clave");
  falla(error, "apartar"); const mias = new Set((data ?? []).map((y) => y.clave as string)); return x.filter((y) => mias.has(y.clave));
}
async function partida(codigo: string): Promise<{ e: Semana; linea: Linea | null; juntas: Junta[] } | null> {
  const [s, j] = await Promise.all([conSemana(codigo), base().from("academia_juntas").select("id, estado").eq("codigo", codigo)]); falla(j.error, "juntas");
  const salas = (j.data ?? []) as { id: string; estado: unknown }[];
  return s && { e: s.e, linea: (salas.find((x) => x.id === "linea")?.estado as Linea | undefined) ?? null, juntas: salas.filter((x) => x.id !== "linea").map((x) => x.estado as Junta) };
}

/** Revisa una partida y le avisa a quien haga falta. Se puede llamar las veces que sea: lo ya mandado no se repite. */
export async function repartir(codigo: string): Promise<number> {
  const { data, error } = await base().from("academia_aparatos").select("id, puesto, endpoint, p256dh, auth").eq("codigo", codigo); falla(error, "aparatos");
  const filas = (data ?? []) as Fila[]; if (!filas.length) return 0;
  const x = await partida(codigo); if (!x) return 0;
  const ahora = Date.now();
  const van = await Promise.all(LISTA_PUESTOS.map(async (p) => {
    const suyos = filas.filter((a) => a.puesto === p); if (!suyos.length) return 0;
    const hay = busca(x.e, x, p, ahora);
    // Con la página enfrente ya lo está viendo. Lo que sigue pendiente se le recuerda si se va sin resolverlo.
    if (ahora - (x.linea?.ve?.[p] ?? 0) < EN_FRENTE) { await apartar(codigo, p, x.e.dia, hay.filter((y) => UNA_VEZ.includes(y.clase))); return 0; }
    // Don Rubén espera su turno: si ya le escribió alguien del equipo, pregunta en la siguiente vuelta.
    const nuevos = await apartar(codigo, p, x.e.dia, hay.filter((y) => y.clase !== "jefe")), listos = nuevos.length ? nuevos.slice(0, MAX.vuelta) : await apartar(codigo, p, x.e.dia, hay.filter((y) => y.clase === "jefe"));
    const n = await Promise.all(listos.map(async (y) => { const a = await mandar(suyos, codigo, y); if (a) await base().from("academia_avisos").update({ aparatos: a }).eq("codigo", codigo).eq("puesto", p).eq("clave", y.clave); return a; }));
    return n.reduce((s, y) => s + y, 0);
  }));
  return van.reduce((s, y) => s + y, 0);
}
/** Para llamarla después de contestar: nunca lanza. */
export const avisa = (codigo: string) => repartir(codigo).then(() => undefined, (err) => { console.error("[academia] avisos", err instanceof Error ? err.message.slice(0, 40) : "error"); });
/** Desde una pregunta que se repite cada segundo: a lo más una vez por rato y partida. */
const ultima = new Map<string, number>();
export async function avisaCadaRato(codigo: string, rato = 10_000): Promise<void> {
  const ahora = Date.now(); if (ahora - (ultima.get(codigo) ?? 0) < rato) return;
  if (ultima.size > 500) ultima.clear(); ultima.set(codigo, ahora); await avisa(codigo);
}

/** Prende los avisos en un aparato y le manda uno de prueba. Lo que ya estaba pasando no se le suelta de golpe. */
export async function prender(codigo: string, p: Puesto, a: Aparato, prueba: boolean): Promise<boolean> {
  const db = base(), { error } = await db.from("academia_aparatos").upsert({ codigo, puesto: p, ...a }, { onConflict: "codigo,endpoint" }); falla(error, "prender");
  const { data, error: e2 } = await db.from("academia_aparatos").select("id").eq("codigo", codigo).eq("puesto", p).order("id", { ascending: false }); falla(e2, "prender");
  const sobran = (data ?? []).slice(MAX.aparatos).map((x) => x.id as number); if (sobran.length) await db.from("academia_aparatos").delete().in("id", sobran);
  if (!prueba) return true;
  const x = await partida(codigo); if (x) await apartar(codigo, p, x.e.dia, busca(x.e, x, p, Date.now()));
  return (await empujar(a, { t: "Don Rubén", c: "Así te voy a buscar. Con cariño, pero mucho.", k: "jefe", g: `${codigo}:jefe`, u: `/academia/semana/${codigo}`, v: Date.now() + 600_000 }, { segundos: 600, urge: true })) === "ok";
}
export async function apagar(codigo: string, endpoint: string): Promise<void> { falla((await base().from("academia_aparatos").delete().eq("codigo", codigo).eq("endpoint", endpoint)).error, "apagar"); }
/** El puesto cambió de manos o se cerraron sus otros aparatos: a los de antes ya no les llega nada. */
export async function olvidar(codigo: string, p: Puesto): Promise<void> { falla((await base().from("academia_aparatos").delete().eq("codigo", codigo).eq("puesto", p)).error, "olvidar"); }
/** Volvió a la página: se anota la hora en cada aviso que le salió. Nunca lanza: es solo para medir. */
export async function volvio(codigo: string, p: Puesto): Promise<void> {
  const { error } = await base().from("academia_avisos").update({ volvio_at: new Date().toISOString() }).eq("codigo", codigo).eq("puesto", p).gt("aparatos", 0).is("volvio_at", null);
  if (error) console.error("[academia] volvio", error.code);
}

/** Vuelta del reloj (cada cinco minutos): abre y cierra los días que ya tocan y avisa. Regresa conteos, nada más. */
export async function vuelta(hasta = Date.now() + 45_000): Promise<{ partidas: number; avisos: number; fallas: number }> {
  const { data, error } = await base().rpc("academia_por_avisar"); falla(error, "vuelta");
  const codigos = ((data ?? []) as string[]), r = { partidas: 0, avisos: 0, fallas: 0 };
  for (let i = 0; i < codigos.length && Date.now() < hasta; i += 6) for (const x of await Promise.allSettled(codigos.slice(i, i + 6).map(repartir))) { r.partidas++; if (x.status === "fulfilled") r.avisos += x.value; else r.fallas++; }
  return r;
}

export type AvisoDado = { puesto: Puesto; clase: string; dia: number; aparatos: number; creado_at: string; volvio_at: string | null };
/** Los avisos que salieron en una partida, para medir cuánto tarda cada quien en contestar. */
export async function avisosDados(codigo: string): Promise<AvisoDado[]> {
  const { data, error } = await leerTodo<AvisoDado>((de, a) => base().from("academia_avisos").select("puesto, clase, dia, aparatos, creado_at, volvio_at").eq("codigo", codigo).gt("aparatos", 0).order("creado_at").order("puesto").order("clave").range(de, a)); falla(error as { code?: string } | null, "avisos");
  return data;
}
/** Quién tiene avisos prendidos en cada partida: lo ve quien guía. */
export async function conAvisos(codigos: string[]): Promise<Record<string, Puesto[]>> {
  if (!codigos.length) return {};
  const { data, error } = await base().from("academia_aparatos").select("codigo, puesto").in("codigo", codigos).limit(1000); falla(error, "con_avisos");
  const o: Record<string, Puesto[]> = {}; for (const x of (data ?? []) as { codigo: string; puesto: Puesto }[]) if (!(o[x.codigo] ??= []).includes(x.puesto)) o[x.codigo].push(x.puesto);
  return o;
}
