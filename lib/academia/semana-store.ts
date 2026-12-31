import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { LISTA_PUESTOS, type Puesto } from "./futbol";
import { leerTodo } from "@/lib/supabase/paginar";
import { alCorriente, type Paso, type Semana } from "./semana";

/** Partidas de «La semana», con sus juntas y decisiones (0110). Nunca escribe en consola lo que pasa en una partida. */
const LETRAS = "abcdefghjkmnpqrstuvwxyz23456789";
export const esCodigo = (v: unknown): v is string => typeof v === "string" && /^[a-z2-9]{7}$/.test(v);
export const huella = (llave: string) => createHash("sha256").update(llave).digest("hex");
export const nuevaLlave = () => randomBytes(24).toString("base64url");
export const galleta = (codigo: string) => `nasus_semana_${codigo}`;
export const base = () => { const c = createServiceClient(); if (!c) throw new Error("sin_base"); return c; };

export async function crearSemana(estado: Semana): Promise<string> {
  const codigo = Array.from({ length: 7 }, () => LETRAS[randomInt(LETRAS.length)]).join("");
  const { error } = await base().from("academia_semanas").insert({ codigo, estado });
  if (error) throw new Error(error.code || "crear");
  return codigo;
}
export async function borrarSemana(codigo: string): Promise<void> {
  const { error } = await base().from("academia_semanas").delete().eq("codigo", codigo);
  if (error) throw new Error(error.code || "borrar");
}
export async function listaSemanas(): Promise<{ codigo: string; estado: Semana }[]> {
  const { data, error } = await base().from("academia_semanas").select("codigo, estado").order("creada_at", { ascending: false }).limit(20);
  if (error) throw new Error(error.code || "lista");
  const ahora = Date.now();
  return (data ?? []).map((x) => ({ codigo: x.codigo as string, estado: alCorriente(x.estado as Semana, ahora) }));
}
async function leer(codigo: string): Promise<{ estado: Semana; version: number } | null> {
  const { data, error } = await base().from("academia_semanas").select("estado, version").eq("codigo", codigo).maybeSingle();
  if (error) throw new Error(error.code || "leer");
  return data as { estado: Semana; version: number } | null;
}
/** Guarda la partida (o una junta) y sus decisiones en un solo paso. Falso = alguien más escribió en medio: hay que volver a leer. */
export async function guardar(codigo: string, version: number, estado: { ev?: unknown[] }, junta: string | null = null): Promise<boolean> {
  const { ev, ...limpio } = estado, { data, error } = await base().rpc("academia_guardar", { p_codigo: codigo, p_version: version, p_estado: limpio, p_junta: junta, p_eventos: ev ?? [] });
  if (error) throw new Error(error.code || "guardar");
  return data === true;
}
export const espera = (i: number) => new Promise((ok) => setTimeout(ok, 15 + Math.random() * 50 * (i + 1)));

/**
 * Lee la partida, la pone al corriente con la hora y le aplica `hacer`. Si alguien más guardó en medio, vuelve a empezar
 * con lo nuevo: dos firmas a la vez nunca se pisan. Regresa null si la partida no existe.
 */
export async function conSemana(codigo: string, hacer?: (e: Semana) => Paso): Promise<Paso | null> {
  for (let i = 0; i < 8; i++) {
    const f = await leer(codigo);
    if (!f) return null;
    const hoy = alCorriente(f.estado, Date.now()), r = hacer ? hacer(hoy) : { e: hoy };
    if (r.e === f.estado) return r;
    if (await guardar(codigo, f.version, r.e)) return r;
    await espera(i);
  }
  throw new Error("ocupada");
}

/** Una junta, o las llamadas de la partida (id `linea`), con lo mínimo de su semana. */
export type Sala<T> = { dia: number; fase: string; llaves: Partial<Record<Puesto, string[]>>; estado: T | null; version: number };
/**
 * Lee una sala, le aplica `hacer` y la guarda con sus decisiones. Dos toques a la vez nunca se pisan: el segundo vuelve a leer.
 * `guardar: false` = no valió la pena escribirlo. Regresa null si no existe la partida y "nadie" si la cookie no es de ahí.
 */
export async function conSala<T extends { ev?: object[] }, R extends { x: T | null; error?: string; guardar?: boolean }>(
  codigo: string, id: string, cookie: string | undefined, hacer: (x: T | null, p: Puesto) => R, diaDe?: (x: T) => number,
): Promise<{ p: Puesto; s: Sala<T>; r: R } | "nadie" | null> {
  for (let i = 0; i < 12; i++) {
    const { data, error } = await base().rpc("academia_sala", { p_codigo: codigo, p_junta: id });
    if (error) throw new Error(error.code || "sala");
    const s = data as Sala<T> | null; if (!s) return null;
    const p = quienCon((q) => s.llaves[q], cookie); if (!p) return "nadie";
    const r = hacer(s.estado, p);
    if (!r.x || r.guardar === false || r.x === s.estado) return { p, s, r };
    if (await guardar(codigo, s.version, { ...r.x, ev: r.x.ev?.map((y) => ({ ...y, dia: diaDe ? diaDe(r.x!) : s.dia })) }, id)) return { p, s, r };
    await espera(i);
  }
  throw new Error("ocupada");
}

/** La última vez que cada quien tuvo la página abierta. */
export async function senales(codigo: string): Promise<Partial<Record<Puesto, number>>> {
  const { data, error } = await base().from("academia_juntas").select("aqui:estado->aqui").eq("codigo", codigo).eq("id", "linea").maybeSingle();
  if (error) throw new Error(error.code || "senales");
  return (data as { aqui?: Partial<Record<Puesto, number>> } | null)?.aqui ?? {};
}

/** Quién es, según la cookie de ese aparato. Se compara contra las huellas guardadas, no contra la llave. */
export function quienCon(huellas: (p: Puesto) => (string | undefined)[] | undefined, cookie: string | undefined): Puesto | null {
  const [p, llave] = (cookie ?? "").split("."), puesto = LISTA_PUESTOS.find((x) => x === p);
  return puesto && llave && huellas(puesto)?.includes(huella(llave)) ? puesto : null;
}
export const quienEs = (e: Semana, cookie: string | undefined) => quienCon((p) => { const j = e.jugadores[p]; return j?.llave ? [j.llave, ...(j.otras ?? [])] : undefined; }, cookie);

export type Decision = { dia: number; junta: string | null; puesto: Puesto; tipo: string; dato: Record<string, number | string | boolean>; creado_at: string };
/** Todas las decisiones de una partida, en orden. */
export async function decisiones(codigo: string): Promise<Decision[]> {
  const { data, error } = await leerTodo<Decision>((de, a) => base().from("academia_eventos").select("dia, junta, puesto, tipo, dato, creado_at").eq("codigo", codigo).order("id").range(de, a));
  if (error) throw new Error((error as { code?: string }).code || "decisiones");
  return data;
}
