import "server-only";
import { randomInt } from "node:crypto";
import type { Puesto } from "./futbol";
import { ultimas } from "./compania";
import { SIN, abrirJunta, anotar, entrarJunta, empezar, jugar, mirar, preguntasDe, resultado, verJunta, type Junta, type Jugada, type VistaJunta } from "./junta";
import { conSala, conSemana, quienEs, senales, type Sala } from "./semana-store";
import { cerrarPorJunta, citados, llegoAJunta, marcarSala, otrasSalas, puedeJunta, type Semana } from "./semana";
import { guionDe, origenDe } from "./guion";

/** Las juntas de cada partida (`academia_juntas`, 0110). Nunca escribe en consola lo que pasa en una junta. */
export type RespuestaJunta =
  | { dentro: true; junta: VistaJunta; error?: string }
  /** Alguien ya abrió la sala, o todavía nadie. */
  | { dentro: false; puerta: { gente: string[]; empezo: boolean } | null; cerrado?: boolean; error?: string };
type Hecho = { j: Junta | null; error?: string; guardar?: boolean };
type Leida = { p: Puesto; s: Sala<Junta>; r: Hecho };
async function conJunta(codigo: string, id: string, cookie: string | undefined, hacer: (j: Junta | null, p: Puesto) => Hecho): Promise<Leida | "nadie" | null> {
  const x = await conSala<Junta, { x: Junta | null; error?: string; guardar?: boolean }>(codigo, id, cookie, (j, p) => { const { j: k, ...r } = hacer(j, p); return { x: k, ...r }; }, (j) => j.dia);
  if (!x || x === "nadie") return x;
  const { x: j, ...r } = x.r; return { p: x.p, s: x.s, r: { j, ...r } };
}
const cual = (e: Semana, id: string) => guionDe(e).acuerdos.findIndex((a) => a.id === id);
const marca = (codigo: string, id: string, j: Junta | null) => conSemana(codigo, (e) => ({ e: marcarSala(e, id, j?.gente.length ? { gente: j.gente, inicio: j.inicio } : null) }));
/** Nadie dentro, o todos se fueron sin empezar: se puede abrir otra. */
const sola = (j: Junta | null, ahora: number) => !j || !j.gente.length || (j.etapa === "sala" && j.gente.every((p) => ahora - (j.visto[p] ?? 0) > SIN));

/** A quién se espera. Pasado un rato, solo a quien sigue por aquí: ahí hace falta saber cuándo dio señales cada quien. */
const esperados = async (codigo: string, e: Semana, id: string, ahora: number) => citados(e, id, ahora, ultimas(e, ahora) ? await senales(codigo) : {});

/** Firmaron: se lleva a la semana y se anota aquí. Si algo se cortó a la mitad, la siguiente visita lo termina. */
async function llevar(codigo: string, id: string, cookie: string | undefined, j: Junta): Promise<Junta> {
  if (j.etapa !== "fin" || j.final?.estado !== "falta") return j;
  const s = await conSemana(codigo, (e) => cerrarPorJunta(e, resultado(j), Date.now())); if (!s) return j;
  const final = s.error ? { estado: "tarde" as const, paso: s.error } : { estado: "anotado" as const, paso: s.e.acuerdos[id].cerrado!.paso };
  const x = await conJunta(codigo, id, cookie, (k) => k?.final?.estado === "falta" ? { j: anotar(k, final) } : { j: k, guardar: false });
  return x && x !== "nadie" && x.r.j ? x.r.j : anotar(j, final);
}
async function responder(codigo: string, id: string, cookie: string | undefined, x: Leida, ahora: number, e?: Semana): Promise<RespuestaJunta> {
  const { p, s, r } = x, error = r.error ? { error: r.error } : {};
  let j = r.j;
  if (!j || !j.gente.includes(p)) return { dentro: false, puerta: j && !sola(j, ahora) ? { gente: j.gente.map((q) => j!.quien[q]!.nombre), empezo: j.etapa !== "sala" } : null, ...error };
  if (j.etapa === "fin") j = await llevar(codigo, id, cookie, j);
  // Quien guía cerró el día, o ya pasó la hora: aquí ya no se puede hacer nada.
  else if (s.fase !== "abierto" || s.dia !== j.dia) return { dentro: false, puerta: null, cerrado: true, error: "El día ya cerró." };
  if (j.etapa !== "sala") return { dentro: true, junta: verJunta(j, p, ahora, null), ...error };
  const hoy = e ?? (await conSemana(codigo))?.e; if (!hoy) return { dentro: false, puerta: null, cerrado: true, error: "Esa partida ya no existe." };
  const no = puedeJunta(hoy, p, id); if (no) return { dentro: false, puerta: null, cerrado: true, error: no };
  return { dentro: true, junta: verJunta(j, p, ahora, await esperados(codigo, hoy, id, ahora)), ...error };
}

export async function verSala(codigo: string, id: string, cookie: string | undefined): Promise<RespuestaJunta | "nadie" | null> {
  const ahora = Date.now(), x = await conJunta(codigo, id, cookie, (j, p) => j?.gente.includes(p) ? mirar(j, p, ahora) : { j, guardar: false });
  return !x || x === "nadie" ? x : responder(codigo, id, cookie, x, ahora);
}
export async function hacerEnSala(codigo: string, id: string, cookie: string | undefined, b: Record<string, unknown> & { a: string }, busca = true): Promise<RespuestaJunta | "nadie" | null> {
  const ahora = Date.now();
  if (b.a === "abrir" || b.a === "entrar" || b.a === "empezar") {
    const s = await conSemana(codigo); if (!s) return null;
    const p = quienEs(s.e, cookie); if (!p) return "nadie";
    const no = puedeJunta(s.e, p, id); if (no) return { dentro: false, puerta: null, cerrado: true, error: no };
    const yo = { nombre: s.e.jugadores[p]!.apodo, lejos: s.e.jugadores[p]!.lugar === "casa" }; let llego = false;
    const con = b.a === "empezar" ? await esperados(codigo, s.e, id, ahora) : null;
    const x = await conJunta(codigo, id, cookie, (j) => {
      llego = false;
      if (b.a === "empezar") { if (!j?.gente.includes(p)) return { j, guardar: false }; const v = mirar(j, p, ahora).j; return empezar(v, con!, ahora); }
      if (j?.gente.includes(p)) return mirar(j, p, ahora);
      if (b.a === "abrir") {
        if (j && !sola(j, ahora)) return { j, guardar: false, error: `${j.quien[j.gente[0]]!.nombre} ya abrió la sala. Pídele los cuatro números.` };
        llego = true; return { j: abrirJunta({ id, guion: origenDe(s.e), dia: s.e.dia, semilla: randomInt(2 ** 32), hielo: preguntasDe(s.e.semilla, cual(s.e, id)), p, ...yo, ahora }) };
      }
      if (!j || sola(j, ahora)) return { j, guardar: false, error: "Esa sala ya se cerró. Ábrela tú." };
      const v = entrarJunta(j, p, b.clave, yo, ahora); llego = !v.error; return v;
    });
    if (!x || x === "nadie") return x;
    if (b.a === "entrar" && busca && x.r.error) for (const otra of otrasSalas(s.e, id)) { const r = await hacerEnSala(codigo, otra, cookie, b, false); if (r && r !== "nadie" && r.dentro) return r; }
    const j = x.r.j; let e = s.e;
    if (j && (llego || (b.a === "empezar" && !x.r.error))) { await marca(codigo, id, j); if (llego) e = (await conSemana(codigo, (y) => ({ e: llegoAJunta(y, p, id, ahora) })))?.e ?? e; }
    return responder(codigo, id, cookie, x, ahora, e);
  }
  const x = await conJunta(codigo, id, cookie, (j, p) => j?.gente.includes(p) ? jugar(j, p, b as unknown as Jugada, ahora) : { j, guardar: false });
  if (!x || x === "nadie") return x;
  if (!x.r.error && (b.a === "salir" || b.a === "volver" || b.a === "sin")) await marca(codigo, id, x.r.j);
  return responder(codigo, id, cookie, x, ahora);
}
