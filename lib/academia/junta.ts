/**
 * Academia · la junta. Ningún acuerdo se firma sin reunirse: aquí se entra con una clave que alguien te tiene que decir, se juega
 * hablando, se ponen las cartas sobre la mesa, se vota a la vez y la firma se abre cuando llevan quince minutos juntos. Reglas
 * puras y sin IA. El reloj solo corre mientras están todos, y `verJunta` es lo único que le llega a cada celular.
 */
import { azar } from "./azar";
import type { Puesto } from "./futbol";
import { acuerdoDe, contextoDe, guionDe, type Origen } from "./guion";
import { JUEGOS, destaparCaja, type Comun, type Medida, type Por } from "./juegos";
import { HIELO, PIENSEN } from "./juegos-textos";
import { esPorque, porquesDe, type Porque } from "./porque";

const SEG = 1_000, MIN = 60_000;
export const MINIMO = 15 * MIN;
/** Se juega hasta aquí, con al menos tres rondas y máximo diez. */
const JUEGA = { hasta: 10 * MIN, menos: 3, mas: 10 };
/** Sin señales de un celular durante este tiempo, esa persona ya no está. */
export const AUSENTE = 12 * SEG;
/** Cada cuánto se anota que alguien sigue ahí. */
export const LATIDO = 4 * SEG;
/** Después de esto, los demás pueden seguir sin quien se fue. */
export const SIN = 3 * MIN;
/** Cuando la primera persona dice «listo», las demás tienen este rato. Al platicar no hay prisa: ahí se espera a todos. */
const GRACIA = 15 * SEG;
const PLATICA = { cartas: 40 * SEG, voto: 30 * SEG }, PIENSA = 45 * SEG, PREGUNTAS = 3, INTENTOS = 8;

/** Lo que se guarda para medir. Nunca apodos ni texto escrito por alguien. */
export type Evento = { puesto: Puesto; tipo: string; dato: Medida };
export type Carta = "todo" | "parte" | "nada";
export type Etapa = "sala" | "hielo" | "juego" | "cartas" | "voto" | "duele" | "firma" | "fin";
/** `porque`: qué pesó más, con un toque. Falta si el celular trae la página de antes. */
export type Voto = { o: 0 | 1 | 2; sumo: boolean; porque?: Porque };
export type Junta = {
  v: 1; id: string; dia: number; semilla: number; tiros: number;
  /** De qué historia es: con esto se vuelve a armar lo que cada quien sabe. */
  guion: Origen;
  /** A qué hora abrieron la sala. */
  abrio: number;
  /** Cuatro números para entrar: quien abre la sala los tiene que decir. */
  clave: string; intentos: Por<number>;
  gente: Puesto[]; quien: Por<{ nombre: string; lejos: boolean }>; visto: Por<number>; fuera: Puesto[];
  /** Milisegundos que llevan todos juntos, y la última hora en que se sacó la cuenta. */
  juntos: number; a: number; inicio: number | null;
  etapa: Etapa; desde: number; listos: Puesto[]; primero: number | null;
  hielo: { preguntas: number[]; n: number; senala: Por<Puesto> };
  /** `n` vale -1 mientras leen las reglas. */
  juego: { n: number; d: unknown; previa: unknown; usadas: number[]; gano: boolean | null; ganadas: number; rondas: number; destape: boolean };
  cartas: Por<Carta>; despues: Puesto[];
  voto: { vuelta: number; votos: Por<Voto>; antes: Por<Voto>; mostrar: boolean }; cambios: Por<number>;
  duele: { elige: Por<number>; cara: Por<boolean> };
  opcion: 0 | 1 | 2 | null; firmaran: Puesto[]; firmaron: Puesto[];
  /** Lo que pasó al llevarlo a la semana. `falta` = todavía no se anota. */
  final: { estado: "falta" | "anotado" | "tarde"; paso: string } | null;
  /** Se guardan aparte y se quitan de aquí. */
  ev?: Evento[];
};
export type PasoJunta = { j: Junta; error?: string };
/** Con quién se tiene que contar para empezar, según cómo va el día. */
export type Citados = { puestos: Puesto[]; nombres: Por<string>; sinEsperar: string };

export type Jugada = { s?: string } & (
  | { a: "listo" | "contar" | "firma" | "reabrir" | "volver" | "salir" }
  | { a: "senala"; a_quien: Puesto } | ({ a: "juega" } & Record<string, unknown>) | { a: "carta"; que: Carta }
  | { a: "vota"; o: number; porque?: Porque } | { a: "duele"; q: number } | { a: "cara"; si: boolean } | { a: "sin"; q: Puesto });

const de = (j: Junta) => acuerdoDe(guionDe(j.guion), j.id)!;
const el = (j: Junta) => JUEGOS[de(j).juego];
const todos = (j: Junta, x: Por<unknown>) => j.gente.every((p) => x[p] !== undefined);
const van = (j: Junta, x: Por<unknown>) => j.gente.filter((p) => x[p] !== undefined);
const firman = (j: Junta) => j.gente.filter((p) => de(j).firman.includes(p));
const conCarta = (j: Junta) => j.gente.filter((p) => de(j).sabes[p]);
const repartidas = (j: Junta) => conCarta(j).every((p) => j.cartas[p]);
const anota = (j: Junta, puesto: Puesto, tipo: string, dato: Medida) => { (j.ev ??= []).push({ puesto, tipo, dato }); };
export const ausentes = (j: Junta, ahora: number) => j.gente.filter((p) => ahora - (j.visto[p] ?? 0) > AUSENTE);
/** Cambia en cuanto cambia la pantalla: una jugada que llega tarde ya no cuenta. */
const sello = (j: Junta) => [j.etapa, j.hielo.n, j.juego.n, j.juego.rondas, +j.juego.destape, j.voto.vuelta, +j.voto.mostrar].join(".");
const nueva = (n: number): Junta["voto"] => ({ vuelta: n, votos: {}, antes: {}, mostrar: false });

export function abrirJunta(x: { id: string; guion: Origen; dia: number; semilla: number; hielo: number[]; p: Puesto; nombre: string; lejos: boolean; ahora: number }): Junta {
  const j: Junta = {
    v: 1, id: x.id, guion: x.guion, dia: x.dia, semilla: x.semilla >>> 0, tiros: 0, abrio: x.ahora, clave: "", intentos: {}, gente: [x.p], quien: { [x.p]: { nombre: x.nombre, lejos: x.lejos } }, visto: { [x.p]: x.ahora }, fuera: [],
    juntos: 0, a: x.ahora, inicio: null, etapa: "sala", desde: 0, listos: [], primero: null, hielo: { preguntas: x.hielo.slice(0, PREGUNTAS), n: 0, senala: {} },
    juego: { n: -1, d: null, previa: null, usadas: [], gano: null, ganadas: 0, rondas: 0, destape: false }, cartas: {}, despues: [], voto: nueva(1), cambios: {}, duele: { elige: {}, cara: {} }, opcion: null, firmaran: [], firmaron: [], final: null,
  };
  j.clave = String(Math.floor(1000 + azar(j) * 9000));
  return j;
}
/** Tres preguntas distintas por acuerdo: en toda la partida no se repite ninguna. */
export function preguntasDe(semilla: number, cual: number): number[] {
  const g = { semilla, tiros: 700 }, o = HIELO.map((_, i) => i);
  for (let i = o.length - 1; i > 0; i--) { const k = Math.floor(azar(g) * (i + 1)); [o[i], o[k]] = [o[k], o[i]]; }
  return o.slice(cual * PREGUNTAS, (cual + 1) * PREGUNTAS);
}

export function entrarJunta(previo: Junta, p: Puesto, clave: unknown, yo: { nombre: string; lejos: boolean }, ahora: number): PasoJunta {
  if (previo.gente.includes(p)) return { j: previo };
  if (previo.etapa !== "sala") return { j: previo, error: previo.fuera.includes(p) ? "Siguieron sin ti porque te fuiste. Pregúntales en qué quedaron." : "Esa junta ya empezó." };
  if ((previo.intentos[p] ?? 0) >= INTENTOS) return { j: previo, error: "Demasiados intentos. Que cierren la sala y la abran otra vez." };
  const j = structuredClone(previo);
  if (String(clave ?? "").trim() !== j.clave) { j.intentos[p] = (j.intentos[p] ?? 0) + 1; return { j, error: "Esos no son los números. Pídelos otra vez." }; }
  j.gente.push(p); j.quien[p] = { nombre: yo.nombre, lejos: yo.lejos }; j.visto[p] = ahora;
  return { j };
}

/** Por qué todavía no pueden empezar; vacío si ya se puede. */
export function falta(j: Junta, c: Citados, ahora: number): string {
  const a = de(j), aqui = j.gente.filter((p) => !ausentes(j, ahora).includes(p)), con = aqui.filter((p) => a.firman.includes(p)), citados = c.puestos.filter((p) => a.firman.includes(p));
  const lista = (x: Puesto[]) => new Intl.ListFormat("es-MX").format(x.map((p) => c.nombres[p] ?? p)), no = citados.filter((p) => !aqui.includes(p));
  if (!con.length) return "Hace falta alguien que lleve firma en este acuerdo.";
  if (a.minimo) {
    const n = Math.min(a.minimo, citados.length); if (a.forzoso && no.includes(a.forzoso)) return `Falta ${lista([a.forzoso])}.`;
    if (con.length < n) return `Hacen falta al menos ${n} personas.`;
  } else if (no.length) return `${no.length > 1 ? "Faltan" : "Falta"} ${lista(no)}.`;
  return aqui.length < 2 ? "Nadie decide solo. Invita a alguien del equipo." : "";
}
export function empezar(previo: Junta, c: Citados, ahora: number): PasoJunta {
  if (previo.etapa !== "sala") return { j: previo };
  const no = falta(previo, c, ahora); if (no) return { j: previo, error: no };
  const j = structuredClone(previo), sin = ausentes(j, ahora);
  j.gente = j.gente.filter((p) => !sin.includes(p)); j.inicio = ahora; j.a = ahora; j.juntos = 0; j.etapa = "hielo"; calma(j);
  for (const p of j.gente) anota(j, p, "junta_empieza", { acuerdo: j.id, personas: j.gente.length, lejos: j.quien[p]!.lejos, firma: de(j).firman.includes(p) });
  return { j };
}

// ── El reloj ────────────────────────────────────────────────────────────────
/** Suma solo el rato en que estuvieron todos: si alguien se va, se detiene en su última señal. */
function correr(j: Junta, ahora: number) {
  if (ahora <= j.a) return;
  if (j.etapa !== "sala" && j.etapa !== "fin") j.juntos += Math.max(0, Math.min(ahora, ...j.gente.map((p) => (j.visto[p] ?? 0) + AUSENTE)) - j.a);
  j.a = ahora;
}
function calma(j: Junta) { j.listos = []; j.primero = null; j.desde = j.juntos; }
/** Cuánto falta para poder decir «listo»; null si ahorita no toca. */
function seguir(j: Junta): number | null {
  const lleva = j.juntos - j.desde, x = j.juego;
  switch (j.etapa) {
    case "hielo": return todos(j, j.hielo.senala) ? 0 : null;
    case "juego": return x.n < 0 || x.gano !== null || x.destape ? 0 : null;
    case "cartas": return repartidas(j) ? Math.max(0, PLATICA.cartas - lleva) : null;
    case "voto": return j.voto.mostrar ? Math.max(0, PLATICA.voto - lleva) : null;
    case "duele": return todos(j, j.duele.cara) ? 0 : null;
    default: return null;
  }
}
function ronda(j: Junta, n: number) {
  const x = j.juego; x.n = n; x.gano = null;
  x.d = el(j).nueva(j.gente, n, () => azar(j), x.previa, x.usadas, contextoDe(guionDe(j.guion), j.id)); calma(j);
}
function avanzar(j: Junta) {
  const x = j.juego;
  switch (j.etapa) {
    case "hielo": if (j.hielo.n < j.hielo.preguntas.length - 1) { j.hielo.n++; j.hielo.senala = {}; } else j.etapa = "juego"; break;
    case "juego": {
      const otra = x.rondas < JUEGA.menos || (x.rondas < JUEGA.mas && j.juntos < JUEGA.hasta);
      if (x.n < 0 || (otra && !x.destape)) return ronda(j, x.n + 1);
      if (de(j).juego === "comun" && !x.destape) x.destape = true; else { x.destape = false; j.etapa = "cartas"; }
      break;
    }
    case "cartas": j.etapa = "voto"; break;
    case "voto": j.voto = { ...nueva(j.voto.vuelta + 1), antes: j.voto.votos }; break;
    case "duele": j.etapa = "firma"; break;
    default: return;
  }
  calma(j);
}
/** Lo que pasa solo, por la hora: se acaba el tiempo de una ronda o ya esperaron a quien faltaba de decir «listo». */
function alDia(j: Junta): boolean {
  let hubo = false;
  for (let i = 0; i < 6; i++) {
    if (cierraRonda(j)) { hubo = true; continue; }
    const platican = j.etapa === "cartas" || j.etapa === "voto";
    if (!platican && j.primero !== null && seguir(j) === 0 && j.juntos - j.primero >= GRACIA) { avanzar(j); hubo = true; continue; }
    break;
  }
  return hubo;
}
function cierraRonda(j: Junta): boolean {
  const x = j.juego; if (j.etapa !== "juego" || x.n < 0 || x.gano !== null || x.destape) return false;
  const t = j.juntos - j.desde, r = el(j).acabo(x.d, j.gente, t); if (r === null) return false;
  x.gano = r; x.rondas++; if (r) x.ganadas++; x.previa = x.d;
  const m = el(j).medir(x.d, j.gente);
  for (const p of j.gente) anota(j, p, "ronda", { juego: de(j).juego, ronda: x.n + 1, gano: r, seg: Math.round(t / SEG), ...m[p] });
  calma(j); return true;
}
/** Alguien preguntó cómo va: se pone al corriente y se anota que sigue ahí. `guardar` dice si vale la pena escribirlo. */
export function mirar(previo: Junta, p: Puesto, ahora: number): { j: Junta; guardar: boolean } {
  const j = structuredClone(previo), nunca = ahora - (j.visto[p] ?? 0) > LATIDO; correr(j, ahora); const cambio = alDia(j);
  if (j.gente.includes(p)) j.visto[p] = Math.max(ahora, j.visto[p] ?? 0);
  return { j, guardar: cambio || (nunca && j.gente.includes(p) && j.etapa !== "fin") };
}

// ── Lo que hace cada quien ──────────────────────────────────────────────────
/** Gana una opción cuando la quieren todos los que firman y al menos dos personas. Con mínimo, basta con esa cantidad. */
function gana(j: Junta): 0 | 1 | 2 | null {
  const a = de(j), con = firman(j);
  for (const o of [0, 1, 2] as const) {
    const si = j.gente.filter((p) => j.voto.votos[p]?.o === o), f = si.filter((p) => con.includes(p));
    if (si.length >= 2 && (a.minimo ? f.length >= Math.min(a.minimo, con.length) && (!a.forzoso || !con.includes(a.forzoso) || f.includes(a.forzoso)) : f.length === con.length)) return o;
  }
  return null;
}
function cuentaVotos(j: Junta) {
  const v = j.voto;
  for (const p of j.gente) {
    const x = v.votos[p]!, antes = v.antes[p], iguales = j.gente.filter((q) => v.votos[q]!.o === x.o).length, cambio = !!antes && antes.o !== x.o;
    if (cambio) j.cambios[p] = (j.cambios[p] ?? 0) + 1;
    anota(j, p, "voto", { acuerdo: j.id, vuelta: v.vuelta, opcion: x.o, solo: iguales === 1, ...(antes ? { cambio, sumo: x.sumo } : {}), ...(x.porque ? { porque: x.porque } : {}) });
  }
  const o = gana(j);
  if (o === null) v.mostrar = true; else { j.opcion = o; j.firmaran = j.gente.filter((p) => v.votos[p]!.o === o); j.firmaron = []; j.duele = { elige: {}, cara: {} }; j.etapa = "duele"; }
  calma(j);
}
function otraVotacion(j: Junta) { j.voto = { ...nueva(j.voto.vuelta + 1), antes: j.voto.votos }; j.opcion = null; j.firmaran = []; j.firmaron = []; j.duele = { elige: {}, cara: {} }; j.etapa = "voto"; calma(j); }
const uno = <T extends string | number>(x: unknown, de: readonly T[]): x is T => de.includes(x as T);

export function jugar(previo: Junta, p: Puesto, x: Jugada, ahora: number): PasoJunta {
  const { j } = mirar(previo, p, ahora), no = (error: string): PasoJunta => ({ j, error });
  if (!j.gente.includes(p)) return no("No estás en esta junta.");
  if (x.a === "salir") {
    if (j.etapa !== "sala") return no("Ya empezaron: si te vas, el reloj se detiene.");
    j.gente = j.gente.filter((q) => q !== p); delete j.quien[p]; delete j.visto[p]; return { j };
  }
  if (x.a === "sin") {
    if (j.etapa === "sala" || j.etapa === "fin" || !j.gente.includes(x.q) || x.q === p || ahora - (j.visto[x.q] ?? 0) < SIN) return no("Hay que esperar tres minutos.");
    const quedan = j.gente.filter((q) => q !== x.q);
    if (quedan.length < 2) return no("Nadie decide solo. Hay que empezar otra vez con alguien más.");
    if (!quedan.some((q) => de(j).firman.includes(q))) return no("Se quedaron sin nadie que lleve firma.");
    anota(j, x.q, "se_fue", { acuerdo: j.id, etapa: j.etapa, min: Math.round(j.juntos / MIN) });
    j.gente = quedan; j.fuera.push(x.q);
    // Lo que iba a medias se pregunta otra vez entre quienes quedan.
    if (j.etapa === "hielo") j.hielo.senala = {}; else if (j.etapa === "juego" && j.juego.n >= 0 && j.juego.gano === null) ronda(j, j.juego.n);
    else if (j.etapa === "voto" && !j.voto.mostrar) j.voto.votos = {}; else if (j.etapa === "duele" || j.etapa === "firma") otraVotacion(j);
    calma(j); return { j };
  }
  if (x.a === "volver") {
    if (j.etapa === "sala" || j.etapa === "fin" || j.gente.some((q) => q !== p && ahora - (j.visto[q] ?? 0) < SIN)) return no("Hay que esperar tres minutos.");
    for (const q of j.gente) if (q !== p) anota(j, q, "se_fue", { acuerdo: j.id, etapa: j.etapa, min: Math.round(j.juntos / MIN) });
    return { j: { ...abrirJunta({ id: j.id, guion: j.guion, dia: j.dia, semilla: Math.floor(azar(j) * 2 ** 32), hielo: j.hielo.preguntas, p, nombre: j.quien[p]!.nombre, lejos: j.quien[p]!.lejos, ahora }), ev: j.ev } };
  }
  // Llegó tarde: ya van en otra pantalla. No es un error de nadie.
  if (x.s !== undefined && x.s !== sello(j)) return { j };
  switch (x.a) {
    case "listo": {
      const f = seguir(j); if (f === null || j.listos.includes(p)) return { j };
      if (f > 0) return no("Platíquenlo un poco más.");
      j.listos.push(p); j.primero ??= j.juntos; if (j.gente.every((q) => j.listos.includes(q))) avanzar(j);
      return { j };
    }
    case "senala": if (j.etapa !== "hielo" || todos(j, j.hielo.senala) || !j.gente.includes(x.a_quien)) return { j }; j.hielo.senala[p] = x.a_quien; if (todos(j, j.hielo.senala)) calma(j); return { j };
    case "juega": if (j.etapa === "juego" && j.juego.n >= 0 && j.juego.gano === null) { el(j).jugar(j.juego.d, p, x, j.gente, j.juntos - j.desde); cierraRonda(j); } return { j };
    case "carta": {
      if (j.etapa !== "cartas" || !conCarta(j).includes(p) || j.cartas[p] || !uno(x.que, ["todo", "parte", "nada"] as const)) return { j };
      j.cartas[p] = x.que; anota(j, p, "carta", { acuerdo: j.id, que: x.que, clase: de(j).clase[p] ?? "dato", despues: false }); if (repartidas(j)) calma(j); return { j };
    }
    case "contar": {
      if ((j.etapa !== "cartas" && j.etapa !== "voto") || !repartidas(j) || !j.cartas[p] || j.cartas[p] === "todo") return { j };
      j.cartas[p] = "todo"; j.despues.push(p); anota(j, p, "carta", { acuerdo: j.id, que: "todo", clase: de(j).clase[p] ?? "dato", despues: true }); return { j };
    }
    case "vota": if (j.etapa !== "voto" || j.voto.mostrar || j.voto.votos[p] || !uno(x.o, [0, 1, 2] as const)) return { j }; j.voto.votos[p] = { o: x.o, sumo: j.voto.vuelta > 1 && x.porque === "sumo", ...(esPorque(x.porque) && porquesDe(j.voto.vuelta).includes(x.porque) ? { porque: x.porque } : {}) }; if (todos(j, j.voto.votos)) cuentaVotos(j); return { j };
    case "duele": {
      if (j.etapa !== "duele" || j.duele.elige[p] !== undefined || !uno(x.q, [0, 1, 2, 3] as const)) return { j };
      j.duele.elige[p] = x.q; anota(j, p, "duele", { acuerdo: j.id, acerto: de(j).duele.por[j.opcion!].a.includes(x.q) }); if (todos(j, j.duele.elige)) calma(j); return { j };
    }
    case "cara": if (j.etapa !== "duele" || !todos(j, j.duele.elige) || j.duele.cara[p] !== undefined || typeof x.si !== "boolean") return { j }; j.duele.cara[p] = x.si; anota(j, p, "cara", { acuerdo: j.id, se_ofrecio: x.si }); if (todos(j, j.duele.cara)) calma(j); return { j };
    case "reabrir": if (j.etapa !== "firma") return { j }; anota(j, p, "reabre", { acuerdo: j.id }); otraVotacion(j); return { j };
    case "firma": {
      if (j.etapa !== "firma" || !j.firmaran.includes(p) || j.firmaron.includes(p)) return { j };
      if (j.juntos < MINIMO) return no("La firma todavía no se abre.");
      j.firmaron.push(p); if (j.firmaran.every((q) => j.firmaron.includes(q))) terminar(j); return { j };
    }
    default: return no("No se entendió.");
  }
}
function terminar(j: Junta) {
  j.etapa = "fin"; j.final = { estado: "falta", paso: "" }; calma(j);
  for (const p of j.gente) anota(j, p, "junta_termina", { acuerdo: j.id, min: Math.round(j.juntos / MIN), rondas: j.juego.rondas, ganadas: j.juego.ganadas, vueltas: j.voto.vuelta, firmo: j.firmaron.includes(p), cambios: j.cambios[p] ?? 0 });
}
/** Lo que se lleva a la semana cuando ya firmaron. */
export type Resultado = { id: string; dia: number; opcion: 0 | 1 | 2; firmaron: Puesto[]; gente: Puesto[]; lejos: Puesto[]; ganadas: number; rondas: number; cara: Puesto[]; juntos: number };
export const resultado = (j: Junta): Resultado => ({ id: j.id, dia: j.dia, opcion: j.opcion!, firmaron: j.firmaron, gente: j.gente, lejos: j.gente.filter((p) => j.quien[p]!.lejos), ganadas: j.juego.ganadas, rondas: j.juego.rondas, cara: j.gente.filter((p) => j.duele.cara[p]), juntos: j.juntos });
export const anotar = (previo: Junta, final: NonNullable<Junta["final"]>): Junta => ({ ...previo, final });

// ── Lo que ve cada quien ────────────────────────────────────────────────────
/** Solo para esa persona: qué hizo ahí, sin calificarla. */
function tuyo(j: Junta, p: Puesto): string[] {
  const c = j.cartas[p], n = j.cambios[p] ?? 0, o: string[] = [];
  if (c) o.push(j.despues.includes(p) ? "Primero lo pensaste y después lo contaste." : c === "todo" ? "Contaste todo lo que sabías." : c === "parte" ? "Contaste una parte de lo que sabías." : "Decidiste no contar lo que sabías.");
  o.push(n ? `Cambiaste de opinión ${n === 1 ? "una vez" : `${n} veces`} después de oírlos.` : j.voto.vuelta > 1 ? "Sostuviste tu opinión hasta el final." : "Coincidieron desde la primera votación.");
  if (j.duele.cara[p]) o.push("Te ofreciste a dar la cara.");
  return o;
}
export function verJunta(j: Junta, p: Puesto, ahora: number, c: Citados | null) {
  const a = de(j), sin = ausentes(j, ahora), x = j.juego, J = el(j), t = j.juntos - j.desde, juega = j.etapa === "juego" && x.n >= 0 && !x.destape;
  const listas = j.etapa !== "sala" && j.etapa !== "hielo" && j.etapa !== "juego" && repartidas(j), con = conCarta(j), dt = a.duele, op = j.opcion;
  return {
    id: j.id, asunto: a.asunto, cuerpo: a.cuerpo, etapa: j.etapa, sello: sello(j), yo: p, juntos: j.juntos, minimo: MINIMO, corre: !sin.length && j.etapa !== "sala" && j.etapa !== "fin",
    gente: j.gente.map((q) => ({ p: q, nombre: j.quien[q]!.nombre, lejos: j.quien[q]!.lejos, firma: a.firman.includes(q), falta: sin.includes(q), listo: j.listos.includes(q), sinQuien: j.etapa !== "sala" && q !== p && ahora - (j.visto[q] ?? 0) >= SIN })),
    seguir: seguir(j), listo: j.listos.includes(p), opciones: a.opciones.map((o) => o.texto),
    sala: j.etapa === "sala" ? { clave: j.clave, falta: c ? falta(j, c, ahora) : "", esperan: c?.sinEsperar ?? "", lleva: a.firman.includes(p) } : null,
    hielo: j.etapa === "hielo" ? { n: j.hielo.n + 1, de: j.hielo.preguntas.length, pregunta: HIELO[j.hielo.preguntas[j.hielo.n]], van: van(j, j.hielo.senala), mio: j.hielo.senala[p] ?? null, senala: todos(j, j.hielo.senala) ? j.hielo.senala : null } : null,
    juego: j.etapa === "juego" ? { id: a.juego, nombre: J.nombre, regla: J.regla(j.gente.length), n: x.n + 1, ganadas: x.ganadas, rondas: x.rondas, t, limite: J.limite ?? null, gano: x.gano, ver: juega ? J.ver(x.d, p, j.gente, t, x.gano !== null) : null, destape: x.destape ? destaparCaja(x.previa as Comun, j.gente) : null } : null,
    cartas: j.etapa === "cartas" || j.etapa === "voto" ? { mia: a.sabes[p] && con.includes(p) ? { texto: a.sabes[p]!, dicho: a.cuenta[p]!, puse: j.cartas[p] ?? null } : null, van: con.filter((q) => j.cartas[q]), de: con, mesa: listas ? con.map((q) => ({ p: q, que: j.cartas[q]!, texto: j.cartas[q] === "todo" ? a.cuenta[q]! : null })) : null } : null,
    voto: j.etapa === "voto" ? { vuelta: j.voto.vuelta, van: van(j, j.voto.votos), mio: j.voto.votos[p] ?? null, mostrar: j.voto.mostrar ? j.voto.votos : null, minimo: a.minimo ? Math.min(a.minimo, firman(j).length) : null, forzoso: a.forzoso && j.gente.includes(a.forzoso) ? a.forzoso : null } : null,
    opcion: op,
    duele: j.etapa === "duele" && op !== null ? { votaron: j.voto.votos, quienes: dt.quienes, van: van(j, j.duele.elige), mio: j.duele.elige[p] ?? null, res: todos(j, j.duele.elige) ? { elige: j.duele.elige, a: dt.por[op].a, porque: dt.por[op].porque } : null, vanCara: van(j, j.duele.cara), miCara: j.duele.cara[p] ?? null, cara: todos(j, j.duele.cara) ? j.gente.filter((q) => j.duele.cara[q]) : null } : null,
    firma: j.etapa === "firma" ? { abre: j.juntos >= MINIMO, piensen: PIENSEN[(Math.floor(t / PIENSA) + j.semilla) % PIENSEN.length], firmaran: j.firmaran, firmaron: j.firmaron } : null,
    fin: j.etapa === "fin" ? { ...j.final!, minutos: Math.round(j.juntos / MIN), ganadas: x.ganadas, rondas: x.rondas, cara: j.gente.filter((q) => j.duele.cara[q]), firmaron: j.firmaron, tuyo: tuyo(j, p) } : null,
  };
}
export type VistaJunta = ReturnType<typeof verJunta>;
