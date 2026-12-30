import "server-only";
import { randomInt } from "node:crypto";
import type { Puesto } from "./futbol";
import { SIN, abrirJunta, anotar, entrarJunta, empezar, jugar, mirar, preguntasDe, resultado, verJunta, type Junta, type Jugada, type VistaJunta } from "./junta";
import { base, conSemana, espera, guardar, quienCon, quienEs } from "./semana-store";
import { cerrarPorJunta, citados, llegoAJunta, marcarSala, puedeJunta, type Semana } from "./semana";
import { ACUERDOS } from "./semana-historia";

/** Las juntas de cada partida (`academia_juntas`, 0110). Nunca escribe en consola lo que pasa en una junta. */
type Sala = { dia: number; fase: string; llaves: Partial<Record<Puesto, string>>; estado: Junta | null; version: number };
export type RespuestaJunta =
  | { dentro: true; junta: VistaJunta; error?: string }
  /** Alguien ya abrió la sala, o todavía nadie. */
  | { dentro: false; puerta: { gente: string[]; empezo: boolean } | null; cerrado?: boolean; error?: string };
type Hecho = { j: Junta | null; error?: string; guardar?: boolean };

async function leer(codigo: string, id: string): Promise<Sala | null> {
  const { data, error } = await base().rpc("academia_sala", { p_codigo: codigo, p_junta: id });
  if (error) throw new Error(error.code || "sala");
  return data as Sala | null;
}
/** Lee la junta, le aplica `hacer` y la guarda con sus decisiones. Dos toques a la vez nunca se pisan: el segundo vuelve a leer. */
async function conJunta(codigo: string, id: string, cookie: string | undefined, hacer: (j: Junta | null, p: Puesto) => Hecho): Promise<{ p: Puesto; s: Sala; r: Hecho } | "nadie" | null> {
  for (let i = 0; i < 12; i++) {
    const s = await leer(codigo, id); if (!s) return null;
    const p = quienCon((q) => s.llaves[q], cookie); if (!p) return "nadie";
    const r = hacer(s.estado, p);
    if (!r.j || r.guardar === false || r.j === s.estado) return { p, s, r };
    if (await guardar(codigo, s.version, { ...r.j, ev: r.j.ev?.map((x) => ({ ...x, dia: r.j!.dia })) }, id)) return { p, s, r };
    await espera(i);
  }
  throw new Error("ocupada");
}
const cual = (id: string) => ACUERDOS.findIndex((a) => a.id === id);
const marca = (codigo: string, id: string, j: Junta | null) => conSemana(codigo, (e) => ({ e: marcarSala(e, id, j?.gente.length ? { gente: j.gente, inicio: j.inicio } : null) }));
/** Nadie dentro, o todos se fueron sin empezar: se puede abrir otra. */
const sola = (j: Junta | null, ahora: number) => !j || !j.gente.length || (j.etapa === "sala" && j.gente.every((p) => ahora - (j.visto[p] ?? 0) > SIN));

/** Firmaron: se lleva a la semana y se anota aquí. Si algo se cortó a la mitad, la siguiente visita lo termina. */
async function llevar(codigo: string, id: string, cookie: string | undefined, j: Junta): Promise<Junta> {
  if (j.etapa !== "fin" || j.final?.estado !== "falta") return j;
  const s = await conSemana(codigo, (e) => cerrarPorJunta(e, resultado(j), Date.now())); if (!s) return j;
  const final = s.error ? { estado: "tarde" as const, paso: s.error } : { estado: "anotado" as const, paso: s.e.acuerdos[id].cerrado!.paso };
  const x = await conJunta(codigo, id, cookie, (k) => k?.final?.estado === "falta" ? { j: anotar(k, final) } : { j: k, guardar: false });
  return x && x !== "nadie" && x.r.j ? x.r.j : anotar(j, final);
}
async function responder(codigo: string, id: string, cookie: string | undefined, x: { p: Puesto; s: Sala; r: Hecho }, ahora: number, e?: Semana): Promise<RespuestaJunta> {
  const { p, s, r } = x, error = r.error ? { error: r.error } : {};
  let j = r.j;
  if (!j || !j.gente.includes(p)) return { dentro: false, puerta: j && !sola(j, ahora) ? { gente: j.gente.map((q) => j!.quien[q]!.nombre), empezo: j.etapa !== "sala" } : null, ...error };
  if (j.etapa === "fin") j = await llevar(codigo, id, cookie, j);
  // Quien guía cerró el día, o ya pasó la hora: aquí ya no se puede hacer nada.
  else if (s.fase !== "abierto" || s.dia !== j.dia) return { dentro: false, puerta: null, cerrado: true, error: "El día ya cerró." };
  if (j.etapa !== "sala") return { dentro: true, junta: verJunta(j, p, ahora, null), ...error };
  const hoy = e ?? (await conSemana(codigo))?.e; if (!hoy) return { dentro: false, puerta: null, cerrado: true, error: "Esa partida ya no existe." };
  const no = puedeJunta(hoy, p, id); if (no) return { dentro: false, puerta: null, cerrado: true, error: no };
  return { dentro: true, junta: verJunta(j, p, ahora, citados(hoy, id, ahora)), ...error };
}

export async function verSala(codigo: string, id: string, cookie: string | undefined): Promise<RespuestaJunta | "nadie" | null> {
  const ahora = Date.now(), x = await conJunta(codigo, id, cookie, (j, p) => j?.gente.includes(p) ? mirar(j, p, ahora) : { j, guardar: false });
  return !x || x === "nadie" ? x : responder(codigo, id, cookie, x, ahora);
}
export async function hacerEnSala(codigo: string, id: string, cookie: string | undefined, b: Record<string, unknown> & { a: string }): Promise<RespuestaJunta | "nadie" | null> {
  const ahora = Date.now();
  if (b.a === "abrir" || b.a === "entrar" || b.a === "empezar") {
    const s = await conSemana(codigo); if (!s) return null;
    const p = quienEs(s.e, cookie); if (!p) return "nadie";
    const no = puedeJunta(s.e, p, id); if (no) return { dentro: false, puerta: null, cerrado: true, error: no };
    const yo = { nombre: s.e.jugadores[p]!.apodo, lejos: s.e.jugadores[p]!.lugar === "casa" }; let llego = false;
    const x = await conJunta(codigo, id, cookie, (j) => {
      llego = false;
      if (b.a === "empezar") { if (!j?.gente.includes(p)) return { j, guardar: false }; const v = mirar(j, p, ahora).j; return empezar(v, citados(s.e, id, ahora), ahora); }
      if (j?.gente.includes(p)) return mirar(j, p, ahora);
      if (b.a === "abrir") {
        if (j && !sola(j, ahora)) return { j, guardar: false, error: `${j.quien[j.gente[0]]!.nombre} ya abrió la sala. Pídele los cuatro números.` };
        llego = true; return { j: abrirJunta({ id, dia: s.e.dia, semilla: randomInt(2 ** 32), hielo: preguntasDe(s.e.semilla, cual(id)), p, ...yo, ahora }) };
      }
      if (!j || sola(j, ahora)) return { j, guardar: false, error: "Esa sala ya se cerró. Ábrela tú." };
      const v = entrarJunta(j, p, b.clave, yo, ahora); llego = !v.error; return v;
    });
    if (!x || x === "nadie") return x;
    const j = x.r.j; let e = s.e;
    if (j && (llego || (b.a === "empezar" && !x.r.error))) { await marca(codigo, id, j); if (llego) e = (await conSemana(codigo, (y) => ({ e: llegoAJunta(y, p, id, ahora) })))?.e ?? e; }
    return responder(codigo, id, cookie, x, ahora, e);
  }
  const x = await conJunta(codigo, id, cookie, (j, p) => j?.gente.includes(p) ? jugar(j, p, b as unknown as Jugada, ahora) : { j, guardar: false });
  if (!x || x === "nadie") return x;
  if (!x.r.error && (b.a === "salir" || b.a === "volver" || b.a === "sin")) await marca(codigo, id, x.r.j);
  return responder(codigo, id, cookie, x, ahora);
}
