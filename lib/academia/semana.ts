/**
 * Academia · «La semana»: una semana de trabajo en El club, cada quien desde su celular. Reglas puras: sin red, sin base y
 * sin IA. Cada acción recibe el estado y regresa uno nuevo; la hora llega como dato. Nadie ve todo: `vista` es lo único que
 * sale del servidor y solo trae lo de ese puesto.
 */
import { COLORES, ESTADIO, LISTA_PUESTOS, PUESTOS, asistencia, type Medidas, type Nivel, type Partido, type Puesto } from "./futbol";
import { esperaHasta, solo, ultimas } from "./compania";
import { MX } from "./dias";
import { hora, horarioDe, leerHorario, posibles, sesiones, siguiente, sugerida, type Horario, type NumNivel } from "./horario";
import { mensajes } from "./insistir";
import type { Medida } from "./juegos";
import type { Citados, Evento, Resultado } from "./junta";
import { ACUERDOS, DIAS, HORAS_ESCRIBIR, JEFE, PINGS, PING_INJUSTO, RESPUESTAS, TITULARES, TURNOS, acuerdo, type Acuerdo, type Efecto, type Opcion, type Respuesta } from "./semana-historia";

export { solo };
export type Lugar = "casa" | "oficina";
export const HORAS: Record<Lugar, number> = { oficina: 8, casa: 10 };
/** Desde este gasto, la tarea necesita el sí de Finanzas. */
export const PERMISO = 8_000;
export const COMIDA = { horas: 2, cuesta: 700 };
export const AYUDA = 2;
const MIN = 60_000;
/** Si dio la hora y estaban en junta, el día los espera este rato. */
const ESPERA = 30 * MIN;
/** «Quince minutos más»: cuánto se alarga cada vez y hasta dónde. */
export const MAS = 15 * MIN; const MAS_TOPE = 2 * 60 * MIN;
/** Desde cuánto dura un día para que las citas vayan de quince en quince y valga la pena apuntarlas en el calendario. */
const LARGO = 3 * 60 * MIN;
const NOMINA = 65_000, LUZ = 20_000, RENTA = 35_000, LAVANDERIA = 18_000, PRECIO = 50, CUPO_TOTAL = 3_000, CUPO_SIN_NORTE = 2_200;
/** Cuántos aparatos más puede tener abiertos la misma persona, además del primero. */
const OTROS = 3;

export type Forma = "persona" | "distancia" | "becario";
export type Hecho = { texto: string; delicado: boolean };
export type Aviso = { dia: number; de: string; texto: string };
export type Jugador = {
  apodo: string; llave: string; jefe: number; equipo: number;
  /** Las huellas de sus otros aparatos: el mismo puesto en el celular y en la computadora. */
  otras?: string[];
  /** Cuándo pidió los seis números para entrar en otro aparato. Se borra en cuanto se usan. */
  pidio?: number;
  /** Quien guía dijo que ahora va a entrar otra persona a este puesto: lo que se midió hasta aquí no es suyo. */
  otra?: boolean;
  /** Cuatro números que cambian cada día. Darlos de frente autoriza un gasto o comprueba una comida. */
  firma: string; intentos: number;
  lugar: Lugar | null; horas: number; listo: boolean; comio: boolean; ayudo: boolean;
  /** `desde`: a qué hora le pidió permiso a Finanzas. */
  tarea: { estado: "libre" | "permiso" | "revisar" | "hecha"; opcion: number | null; paso: string; desde?: number };
  ping: "" | "espera" | Respuesta;
  hechos: Hecho[]; avisos: Aviso[]; pendientes: { texto: string; jefe: number }[];
  mintio: number; enCasa: number;
  /** Días seguidos en que llegó y entregó su día. */
  racha?: number;
  /** El día en que le pidió a Don Rubén que no le escribiera. */
  calla?: number;
};
export type Firmado = {
  opcion: number | null; firmas: Partial<Record<Puesto, Forma>>;
  cerrado: { paso: string; decidido: boolean; como: "junta" | "solo" | "becario" | "nadie" } | null;
  /** Quién está en la sala y desde qué hora están en junta. */
  sala: { gente: Puesto[]; inicio: number | null } | null;
  cita: { hora: number; de: Puesto; van: Partial<Record<Puesto, boolean>> } | null;
  junta: { minutos: number; ganadas: number; rondas: number; deFrente: boolean } | null;
};
export type Gasto = { id: string; dia: number; de: Puesto; con: Puesto; monto: number; estado: "espera" | "si" | "no" };
export type Fase = "espera" | "abierto" | "noche" | "final";
export type Semana = Medidas & {
  v: 1; semilla: number; tiros: number; club: { nombre: string; color: string };
  nivel: NumNivel;
  /** `real`: cada día abre y cierra solo, a la hora de `horario`. `guia`: lo mueve quien guía y no hay hora. */
  ritmo: "real" | "guia"; horario: Horario;
  /** `dura`: cuánto iba a durar el día abierto, en milisegundos. No cambia si se alarga ni si se mueve el horario de los que siguen. */
  dia: number; fase: Fase; cierraEn: number | null; abreEn: number | null; abrioEn?: number; dura?: number;
  /** Cuándo cambió la fecha de la siguiente sesión, para avisarles. */
  cambio?: number;
  /** Quien guía ya escogió otra fecha para la siguiente sesión y el día sigue abierto. */
  luego?: number;
  /** A la última sesión no llegó nadie: ese mismo día se vuelve a abrir. `faltaron`: cuántas veces seguidas va. */
  pospuesto?: boolean; faltaron?: number;
  fuerza: number; deuda: number; banderas: string[];
  jugadores: Partial<Record<Puesto, Jugador>>;
  acuerdos: Record<string, Firmado>; gastos: Gasto[];
  alAbrir: Medidas; diario: { dia: number; titular: string; nota: string }[]; noche: { texto: string; monto?: number }[];
  partido: Partido | null; gente: number;
  /** Solo lo ve quien guía: alguien escribió algo que conviene platicar. Nunca lo que escribió. */
  alertas: Alerta[];
  /** De quién ya se compartió el resultado con su familia. El número cambia cada vez que se vuelve a compartir; en negativo, se dejó de compartir. */
  familia?: Partial<Record<Puesto, number>>;
  /** Lo que se guarda para medir; el servidor lo apunta aparte y lo quita de aquí. */
  ev?: (Evento & { dia: number })[];
};
export type Alerta = { dia: number; puesto: Puesto; clase: "tono" | "cuidado"; hora: number };
export type Paso = { e: Semana; error?: string };

const tope = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
export const limpio = (s: unknown, max: number) => String(s ?? "").replace(/[\p{C}<>]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);
function azar(e: { semilla: number; tiros: number }): number {
  let t = (e.semilla + 0x6d2b79f5 * ++e.tiros) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const medidas = (e: Medidas): Medidas => ({ caja: e.caja, aficion: e.aficion, animo: e.animo, confianza: e.confianza });
const tiene = (e: Semana, b: string) => e.banderas.includes(b);
const jugadores = (e: Semana) => LISTA_PUESTOS.flatMap((p) => e.jugadores[p] ? [[p, e.jugadores[p]!] as const] : []);
const nombre = (e: Semana, p: Puesto) => e.jugadores[p]?.apodo || PUESTOS[p].nombre;
const apunta = (e: Semana, puesto: Puesto, tipo: string, dato: Medida) => { (e.ev ??= []).push({ dia: e.dia, puesto, tipo, dato }); };
const avisar = (e: Semana, p: Puesto, de: string, texto: string) => { const a = e.jugadores[p]?.avisos; if (a) { a.push({ dia: e.dia, de, texto }); if (a.length > 40) a.shift(); } };
/** Lo que llega del celular es texto de cualquiera: solo sirve 0, 1 o 2. */
const cual = (i: unknown): i is 0 | 1 | 2 => i === 0 || i === 1 || i === 2;

export function nuevaSemana(p: { nombre: unknown; color: unknown; ritmo?: unknown; semilla: number }): Semana {
  const m = { caja: 120_000, aficion: 45, animo: 48, confianza: 50 }, nivel: NumNivel = 1;
  return {
    v: 1, semilla: p.semilla >>> 0, tiros: 0, club: { nombre: limpio(p.nombre, 24) || "Barrio Norte FC", color: (COLORES as readonly string[]).includes(String(p.color)) ? String(p.color) : COLORES[0] },
    nivel, ritmo: p.ritmo === "guia" ? "guia" : "real", horario: horarioDe(nivel),
    dia: 0, fase: "espera", cierraEn: null, abreEn: null, ...m, fuerza: 0, deuda: 0, banderas: [], jugadores: {}, acuerdos: {}, gastos: [], alAbrir: m, diario: [], noche: [], partido: null, gente: 0, alertas: [],
  };
}

export function entrar(previo: Semana, puesto: Puesto, apodo: unknown, llave: string): Paso {
  const a = limpio(apodo, 16);
  if (!LISTA_PUESTOS.includes(puesto) || !a) return { e: previo, error: "Escribe tu apodo y elige un puesto." };
  if (previo.fase === "final") return { e: previo, error: "Esta semana ya terminó." };
  const ya = previo.jugadores[puesto];
  if (ya?.llave) return { e: previo, error: "Ese puesto ya lo tomó alguien. Si eres tú en otro celular, pídele a quien guía que lo libere." };
  const e = structuredClone(previo);
  // Al liberar un puesto se conserva lo que llevaba: solo cambia de celular. Si entra otra persona, sigue con el trabajo pero lo que opinaban de la anterior no le toca.
  if (ya?.otra) { Object.assign(e.jugadores[puesto]!, { jefe: 50, equipo: 50, mintio: 0, enCasa: 0, racha: 0, pendientes: [], avisos: [] }); delete e.jugadores[puesto]!.otra; apunta(e, puesto, "relevo", { antes: ya.apodo }); }
  e.jugadores[puesto] = ya ? { ...e.jugadores[puesto]!, apodo: a, llave, otras: [], pidio: undefined } : { apodo: a, llave, jefe: 50, equipo: 50, firma: "", intentos: 0, lugar: null, horas: 0, listo: false, comio: false, ayudo: false, tarea: { estado: "libre", opcion: null, paso: "" }, ping: "", hechos: [], avisos: [], pendientes: [], mintio: 0, enCasa: 0 };
  if (!ya && e.fase === "abierto") nuevoDia(e, e.jugadores[puesto]!);
  return { e };
}
export function liberar(previo: Semana, puesto: Puesto, otra = false): Semana {
  if (!previo.jugadores[puesto]) return previo;
  const e = structuredClone(previo), j = e.jugadores[puesto]!; j.llave = ""; j.otras = []; delete j.pidio; if (otra) j.otra = true; else delete j.otra; return e;
}
/** Al terminar, quien guía decide si la familia de esa persona puede ver su resultado. Dejar de compartir apaga el enlace para siempre. */
export function compartir(previo: Semana, puesto: Puesto, si: boolean): Paso {
  const ya = previo.familia?.[puesto] ?? 0;
  if (previo.fase !== "final") return { e: previo, error: "Se puede compartir cuando termine la semana." };
  if (!previo.jugadores[puesto]) return { e: previo, error: "Ese puesto no lo tomó nadie." };
  return { e: ya > 0 === si ? previo : { ...previo, familia: { ...previo.familia, [puesto]: si ? Math.abs(ya) + 1 : -ya } } };
}
/** Los seis números sirven este rato, una sola vez y solo si alguien los pidió. */
export const SIRVEN = 4 * 60_000;
/** Si los acaba de pedir, son los mismos: puede tenerlos a la vista en dos lados. */
export function pideNumeros(previo: Semana, puesto: Puesto, ahora: number): Semana {
  const ya = previo.jugadores[puesto]; if (!ya?.llave || (ya.pidio && ahora - ya.pidio < SIRVEN / 2)) return previo;
  const e = structuredClone(previo); e.jugadores[puesto]!.pidio = ahora; return e;
}
/** El mismo puesto en otro aparato. Se quedan los últimos que se agregaron. */
export function sumarAparato(previo: Semana, puesto: Puesto, llave: string): Semana {
  if (!previo.jugadores[puesto]?.llave) return previo;
  const e = structuredClone(previo), j = e.jugadores[puesto]!; j.otras = [...(j.otras ?? []), llave].slice(-OTROS); delete j.pidio; return e;
}
/** Cierra los demás aparatos de esa persona: solo queda el que lo pidió. */
export function soloEste(previo: Semana, puesto: Puesto, llave: string): Semana {
  const e = structuredClone(previo), j = e.jugadores[puesto]!; j.llave = llave; j.otras = []; delete j.pidio; return e;
}

// ── El reloj ────────────────────────────────────────────────────────────────
function nuevoDia(e: Semana, j: Jugador) {
  j.firma = String(Math.floor(1000 + azar(e) * 9000)); j.intentos = 0;
  Object.assign(j, { lugar: null, horas: 0, listo: false, comio: false, ayudo: false, ping: "", hechos: [], tarea: { estado: "libre", opcion: null, paso: "" } });
  for (const p of j.pendientes) { j.jefe = tope(j.jefe + p.jefe); j.avisos.push({ dia: e.dia, de: JEFE, texto: p.texto }); }
  j.pendientes = [];
}
/** Abre el día siguiente: periódico nuevo, firmas nuevas y todo lo que ayer quedó escondido. Si a la última no llegó nadie, abre ese mismo. */
export function abrirDia(previo: Semana, ahora: number): Paso {
  if ((previo.fase !== "espera" && previo.fase !== "noche") || (previo.dia >= DIAS.length && !previo.pospuesto)) return { e: previo };
  if (!jugadores(previo).length) return { e: previo, error: "Todavía no entra nadie." };
  const e = structuredClone(previo), otraVez = e.pospuesto; delete e.pospuesto; delete e.cambio;
  // Dura lo que dice el horario desde que abre: si quien guía lo abre a mano, a nadie le toca un día más corto.
  e.fase = "abierto"; e.abreEn = null; e.abrioEn = ahora; e.dura = e.horario.dura * MIN; e.cierraEn = e.ritmo === "real" ? ahora + e.dura : null;
  if (!otraVez) {
    e.dia++; delete e.faltaron;
    const t = TITULARES.find((x) => x.dia === e.dia && (!x.si || tiene(e, x.si)));
    if (t) e.diario.push({ dia: e.dia, titular: t.titular, nota: t.nota });
    for (const a of ACUERDOS) if (a.dia === e.dia) e.acuerdos[a.id] = { opcion: null, firmas: {}, cerrado: null, sala: null, cita: null, junta: null };
    e.noche = [];
  }
  for (const [, j] of jugadores(e)) nuevoDia(e, j);
  e.alAbrir = medidas(e);
  return { e };
}
/** Cuándo se abre la siguiente sesión, contando desde la que se jugó. */
const toca = (e: Semana, ahora: number) => (e.luego && e.luego > ahora ? e.luego : siguiente(e.horario, e.abrioEn ?? ahora));
/** Cuántos días del juego faltan. El que nadie vino a jugar todavía cuenta. */
const porJugar = (e: Semana) => DIAS.length - e.dia + (e.pospuesto ? 1 : 0);
/**
 * Termina el día. Con horario fijo, si no llegó nadie no se pierde: se juega en la siguiente sesión. A la segunda seguida se
 * detiene hasta que quien guía escoja otra fecha.
 */
export function terminarDia(e: Semana, ahora: number): Semana {
  if (e.fase !== "abierto" || e.ritmo !== "real" || LISTA_PUESTOS.some((p) => e.jugadores[p]?.lugar)) return cerrarDia(e, ahora);
  const faltaron = (e.faltaron ?? 0) + 1; return { ...e, fase: "noche", pospuesto: true, faltaron, cierraEn: null, abreEn: faltaron > 1 ? null : toca(e, ahora), luego: undefined };
}
/**
 * Quien guía escoge o cambia el horario: qué días, a qué hora, cuánto dura y cuándo es la siguiente sesión. Se puede en cualquier
 * momento. El día que ya está abierto termina a la hora que tenía: el cambio cuenta desde el siguiente.
 */
export function ponerHorario(previo: Semana, x: { ritmo?: unknown; horario?: unknown; cuando?: unknown }, ahora: number): Paso {
  if (previo.fase === "final") return { e: previo, error: "Esta semana ya terminó." };
  const r = leerHorario(x.horario ?? previo.horario); if (!r.h) return { e: previo, error: r.error };
  const ritmo = x.ritmo === "real" || x.ritmo === "guia" ? x.ritmo : previo.ritmo, e: Semana = { ...previo, ritmo, horario: r.h, luego: undefined }, cuando = x.cuando as number | undefined;
  const dias = posibles(r.h, ahora, 60); if (ritmo === "real" && cuando !== undefined && !dias.includes(cuando)) return { e: previo, error: "Escoge otra vez qué día se juega." };
  // De moverlo a mano a que corra solo: su hora se cuenta desde este momento.
  if (e.fase === "abierto") { if (ritmo !== previo.ritmo) Object.assign(e, ritmo === "real" ? { abrioEn: ahora, dura: r.h.dura * MIN, cierraEn: ahora + r.h.dura * MIN } : { cierraEn: null }); return { e: { ...e, luego: ritmo === "real" ? cuando : undefined } }; }
  if (ritmo === "guia") return { e: { ...e, abreEn: null } };
  // Sin escoger día: se empieza en lunes y, ya empezada, sigue la que toque después de la última.
  const t = cuando ?? (e.fase === "espera" ? sugerida(r.h, ahora) : toca(e, ahora));
  const abreEn = t > ahora ? t : dias[0]; // Solo se avisa si ya había alguien dentro: a quien entre después le aparece la fecha buena.
  return { e: { ...e, abreEn, cambio: previo.abreEn !== abreEn && jugadores(e).some(([, j]) => j.llave) ? ahora : previo.cambio } };
}
/** Quince minutos más para el día que está abierto. */
export function alargar(previo: Semana, ahora: number): Paso {
  if (previo.fase !== "abierto" || !previo.cierraEn) return { e: previo, error: "No hay un día abierto con hora de cierre." };
  const c = Math.max(previo.cierraEn, ahora) + MAS; if (c > (previo.abrioEn ?? 0) + (previo.dura ?? 0) + MAS_TOPE) return { e: previo, error: "Ya se alargó dos horas. Mejor sigan en la próxima." };
  return { e: { ...previo, cierraEn: c } };
}
const enJunta = (e: Semana) => ACUERDOS.some((a) => a.dia === e.dia && e.acuerdos[a.id] && !e.acuerdos[a.id].cerrado && !!e.acuerdos[a.id].sala?.inicio);
/** Pone la partida al corriente con la hora. Se llama en cada visita: no hace falta un reloj aparte. */
export function alCorriente(e: Semana, ahora: number): Semana {
  for (let i = 0; i < 2 * DIAS.length + 2; i++) {
    if (e.fase === "abierto" && e.cierraEn && ahora >= e.cierraEn + (enJunta(e) ? ESPERA : 0)) e = terminarDia(e, e.cierraEn);
    else if ((e.fase === "noche" || e.fase === "espera") && e.abreEn && ahora >= e.abreEn) {
      const r = abrirDia(e, e.abreEn);
      // Dio la hora y no había nadie: se queda en espera, no arranca sola cuando entre el primero.
      if (r.error) return { ...e, abreEn: null };
      e = r.e;
    }
    else break;
  }
  return e;
}

// ── Lo que hace cada quien ──────────────────────────────────────────────────
function aplicar(e: Semana, x: Efecto, quienes: Puesto[]) {
  e.caja += x.caja ?? 0; e.fuerza += x.fuerza ?? 0;
  // Entre más alto, más cuesta subir; entre más bajo, menos queda por perder.
  for (const k of ["aficion", "animo", "confianza"] as const) { const n = x[k] ?? 0; if (n) e[k] = tope(e[k] + Math.sign(n) * Math.max(1, Math.abs(n) * Math.min(1, (n > 0 ? 100 - e[k] : e[k]) / 85))); }
  for (const p of quienes) { const j = e.jugadores[p]; if (j) { j.jefe = tope(j.jefe + (x.jefe ?? 0)); j.equipo = tope(j.equipo + (x.equipo ?? 0)); } }
  if (x.bandera && !e.banderas.includes(x.bandera)) e.banderas.push(x.bandera);
}
/** El jefe aparece en cuanto ya gastaste dos horas en algo. */
function gastar(j: Jugador, horas: number) { j.horas -= horas; if (!j.ping && j.lugar && HORAS[j.lugar] - j.horas >= 2) j.ping = "espera"; }
function hacer(e: Semana, p: Puesto, i: number) {
  const j = e.jugadores[p]!, o = TURNOS[p][e.dia - 1].tarea.opciones![i];
  gastar(j, o.horas); aplicar(e, o.efecto, [p]);
  j.tarea = { estado: "hecha", opcion: i, paso: o.paso };
  j.hechos.push({ texto: o.delicado ?? o.texto, delicado: !!o.delicado });
  apunta(e, p, "tarea", { opcion: i, horas: o.horas, delicado: !!o.delicado });
}
/** Nadie del equipo ocupa los puestos que firman esto: lo resuelve el becario al cerrar el día, y nadie paga por no haberlo decidido. */
const huerfano = (e: Semana, a: Acuerdo) => a.firman.every((p) => !e.jugadores[p]);
const delBecario = (f?: Firmado) => f?.cerrado?.como === "becario";
/** Quien llegó hoy pero lleva este rato sin dar señales ya se fue. */
const SE_FUE = 10 * MIN;
/**
 * A quién hay que esperar para empezar una junta. Al principio, a todos los que firman; pasado un rato, solo a quien sí llegó y
 * sigue por aquí. `aqui`: la última vez que cada quien dio señales.
 */
export function citados(e: Semana, id: string, ahora: number, aqui: Partial<Record<Puesto, number>> = {}): Citados {
  const ya = ultimas(e, ahora), h = esperaHasta(e);
  const puestos = acuerdo(id)!.firman.filter((p) => { const j = e.jugadores[p]; return !!j?.llave && (!ya || (!!j.lugar && ahora - (aqui[p] ?? 0) < SE_FUE)); });
  return { puestos, nombres: Object.fromEntries(LISTA_PUESTOS.map((p) => [p, nombre(e, p)])),
    sinEsperar: ya ? (puestos.length ? "Si alguien ya se fue, en unos minutos pueden empezar sin esa persona." : "") : h ? `Si alguien no llega, desde las ${hora(h)} pueden empezar sin esa persona.` : "Si alguien no vino hoy, quien guía puede liberar su lugar." };
}
/** Por qué no puede entrar a esa junta; vacío si sí puede. Quien no firma también entra: para opinar o para que nadie decida solo. */
export function puedeJunta(e: Semana, p: Puesto, id: string): string {
  const f = e.acuerdos[id];
  return e.fase !== "abierto" || acuerdo(id)?.dia !== e.dia || !f || f.cerrado ? "Ese acuerdo ya se cerró." : e.jugadores[p]?.lugar ? "" : "Primero di dónde trabajas hoy.";
}
export function marcarSala(previo: Semana, id: string, sala: Firmado["sala"]): Semana {
  const f = previo.acuerdos[id]; if (previo.fase !== "abierto" || !f || f.cerrado || JSON.stringify(f.sala) === JSON.stringify(sala)) return previo;
  const e = structuredClone(previo); e.acuerdos[id].sala = sala; return e;
}
/** Llegó a la sala. Si había cita, se anota qué tan puntual. */
export function llegoAJunta(previo: Semana, p: Puesto, id: string, ahora: number): Semana {
  const c = previo.acuerdos[id]?.cita; if (!c || !c.van[p]) return previo;
  const e = structuredClone(previo); apunta(e, p, "puntual", { acuerdo: id, tarde: Math.round((ahora - c.hora) / 60_000) }); return e;
}
function cerrarCon(e: Semana, id: string, i: 0 | 1 | 2, firman: Puesto[], como: "junta" | "solo") {
  const a = acuerdo(id)!, f = e.acuerdos[id], o = a.opciones[i], quienes = firman.filter((p) => a.firman.includes(p));
  aplicar(e, o.efecto, quienes); f.opcion = i; f.cerrado = { paso: o.paso, decidido: true, como };
  for (const p of quienes) e.jugadores[p]?.hechos.push({ texto: `Acuerdo: ${o.texto}`, delicado: false });
}
/** Firmaron en la junta: se aplica lo que decidieron. Llamarla dos veces no cobra dos veces. */
export function cerrarPorJunta(previo: Semana, r: Resultado, ahora: number): Paso {
  const a = acuerdo(r.id), f = previo.acuerdos[r.id];
  if (f?.cerrado?.como === "junta") return { e: previo };
  if (previo.fase !== "abierto" || !a || previo.dia !== r.dia || a.dia !== r.dia || !f || f.cerrado) return { e: previo, error: "El día cerró antes de que firmaran." };
  const e = structuredClone(previo), g = e.acuerdos[r.id], frente = r.gente.filter((p) => !r.lejos.includes(p)), deFrente = frente.length > 1;
  cerrarCon(e, r.id, r.opcion, r.firmaron, "junta");
  for (const p of r.firmaron) if (a.firman.includes(p)) g.firmas[p] = r.lejos.includes(p) || !deFrente ? "distancia" : "persona";
  // Quien no llegó: firma el becario. Con mínimo no hace falta, ahí firman los que estuvieron de acuerdo.
  if (!a.minimo) for (const p of a.firman) if (!r.gente.includes(p)) { g.firmas[p] = "becario"; if (e.jugadores[p]) e.animo = tope(e.animo - 1); }
  for (const p of r.lejos) { const j = e.jugadores[p]; if (j) gastar(j, Math.min(j.horas, distancia(j))); }
  if (deFrente) { e.animo = tope(e.animo + 2); for (const p of frente) { const j = e.jugadores[p]; if (j) j.equipo = tope(j.equipo + 4); } }
  if (r.rondas && r.ganadas / r.rondas >= 0.6) e.animo = tope(e.animo + 1);
  if (r.cara.length) { e.confianza = tope(e.confianza + 1); for (const p of r.cara) { const j = e.jugadores[p]; if (j) j.equipo = tope(j.equipo + 2); } } else e.animo = tope(e.animo - 1);
  g.junta = { minutos: Math.round(r.juntos / 60_000), ganadas: r.ganadas, rondas: r.rondas, deFrente }; g.sala = null;
  return { e: talVezCerrar(e, ahora) };
}
/** Ya entregaron todos y no queda nada por acordar: el día se acaba. */
const talVezCerrar = (e: Semana, ahora: number) => jugadores(e).every(([, q]) => q.listo) && ACUERDOS.every((a) => !e.acuerdos[a.id] || e.acuerdos[a.id].cerrado || huerfano(e, a)) ? cerrarDia(e, ahora) : e;
/** Un aviso para quien guía, uno por persona, día y motivo. En el juego no aparece. */
export function alertar(previo: Semana, puesto: Puesto, clase: Alerta["clase"], ahora: number): Semana {
  if (previo.alertas.some((x) => x.dia === previo.dia && x.puesto === puesto && x.clase === clase)) return previo;
  return { ...previo, alertas: [...previo.alertas, { dia: previo.dia, puesto, clase, hora: ahora }].slice(-30) };
}
/** Firma de otra persona, de frente: los dos en la oficina. La usan Finanzas para autorizar y la comida. Con ocho errores al día se bloquea: no se adivina. */
function vale(e: Semana, yo: Jugador, de: Puesto, codigo: unknown): string | null {
  const j = e.jugadores[de];
  if (!j?.llave) return "Ese puesto no lo tiene nadie.";
  if (yo.lugar === "casa") return "Hoy trabajas desde casa: nadie te puede firmar de frente.";
  if (j.lugar !== "oficina") return j.lugar ? `${j.apodo} trabaja hoy desde casa. Tiene que contestar desde su celular.` : `${j.apodo} no ha llegado hoy.`;
  if (yo.intentos >= 8) return "Demasiados intentos hoy. Que firme desde su celular.";
  if (String(codigo ?? "").trim() !== j.firma) { yo.intentos++; return `Esa no es la firma de ${j.apodo} de hoy.`; }
  return null;
}

export type Accion =
  | { a: "fichar"; lugar: Lugar } | { a: "tarea"; i: number } | { a: "permiso"; codigo: string } | { a: "retirar" }
  | { a: "autorizar"; de: Puesto; si: boolean } | { a: "gasto"; id: string; si: boolean }
  | { a: "decidir"; id: string; i: number } | { a: "citar"; id: string; hora: number } | { a: "cita"; id: string; va: boolean }
  | { a: "comer"; con: Puesto; codigo: string } | { a: "ayudar"; a_quien: Puesto } | { a: "ping"; r: Respuesta } | { a: "revisar"; cumple: boolean[] } | { a: "reporte"; contar: number[] } | { a: "calla"; si: boolean };

export function actuar(previo: Semana, p: Puesto, x: Accion, ahora: number): Paso {
  const no = (error: string): Paso => ({ e: previo, error });
  if (previo.fase !== "abierto") return no("El día ya cerró.");
  if (!previo.jugadores[p]) return no("Primero elige tu puesto.");
  const e = structuredClone(previo), j = e.jugadores[p]!, t = TURNOS[p][e.dia - 1].tarea;
  // Un código mal escrito cuenta como intento aunque la acción no pase.
  const mal = (error: string): Paso => { const q = structuredClone(previo); q.jugadores[p]!.intentos = j.intentos; return { e: q, error }; };
  const otro = (q: unknown): q is Puesto => LISTA_PUESTOS.includes(q as Puesto) && q !== p;
  // No le cuesta nada ni Don Rubén se ofende: es para poder descansar.
  if (x.a === "calla") { j.calla = x.si === true ? e.dia : 0; return { e }; }
  if (x.a === "fichar") {
    if (j.lugar) return no("Ya llegaste hoy.");
    if (x.lugar !== "casa" && x.lugar !== "oficina") return no("Elige casa u oficina.");
    if (x.lugar === "casa" && sinCasa(j)) return no("Don Rubén hoy te quiere en la oficina.");
    j.lugar = x.lugar; j.horas = HORAS[x.lugar];
    if (x.lugar === "casa") { j.enCasa++; j.jefe = tope(j.jefe - 2); j.equipo = tope(j.equipo - 3); } else j.equipo = tope(j.equipo + 2);
    apunta(e, p, "llegada", { lugar: x.lugar, hora: new Date(ahora - MX).getUTCHours() });
    return { e };
  }
  if (!j.lugar) return no("Primero di dónde trabajas hoy.");
  // Finanzas puede contestar aunque ya haya entregado su día: si no, detiene a los demás.
  if (x.a === "autorizar") {
    const q = otro(x.de) ? e.jugadores[x.de] : null;
    if (p !== "finanzas" || q?.tarea.estado !== "permiso") return no("Ya no hay nada que autorizar.");
    const o = TURNOS[x.de][e.dia - 1].tarea.opciones![q.tarea.opcion!];
    apunta(e, p, "autoriza", { monto: -(o.efecto.caja ?? 0), si: !!x.si, forma: "celular" });
    if (x.si) { if (q.horas < o.horas) { q.tarea = { estado: "libre", opcion: null, paso: "" }; avisar(e, x.de, j.apodo, "Te autoricé, pero ya no te alcanzan las horas."); } else { hacer(e, x.de, q.tarea.opcion!); avisar(e, x.de, j.apodo, "Autorizado. Guarda la factura."); } }
    else { q.tarea = { estado: "libre", opcion: null, paso: "" }; q.equipo = tope(q.equipo - 1); j.equipo = tope(j.equipo - 2); avisar(e, x.de, j.apodo, "No puedo autorizar ese gasto. Si quieres, lo vemos en persona."); }
    return { e };
  }
  if (x.a === "gasto") {
    const g = e.gastos.find((y) => y.id === x.id && y.estado === "espera");
    if (p !== "finanzas" || !g) return no("Ese recibo ya se resolvió.");
    g.estado = x.si ? "si" : "no";
    apunta(e, p, "recibo", { monto: g.monto, si: !!x.si, propio: g.de === p || g.con === p });
    if (x.si) e.caja -= g.monto; else { if (g.de !== p) j.equipo = tope(j.equipo - 4); e.confianza = tope(e.confianza + 1); avisar(e, g.de, j.apodo, "Esa comida la pagas tú: no es gasto del club."); }
    return { e };
  }
  // Quien ya entregó su día todavía puede quedar de verse con los demás, o decidir lo que falte si juega sin compañía.
  if (x.a === "decidir") {
    const a = acuerdo(x.id), f = e.acuerdos[x.id];
    if (!a || a.dia !== e.dia || !f || f.cerrado || !cual(x.i)) return no("Ese acuerdo ya se cerró.");
    if (!a.firman.includes(p)) return no("Ese acuerdo no lleva tu firma.");
    if (!solo(e, p, ahora)) return no("Nadie decide solo: abran la sala.");
    cerrarCon(e, x.id, x.i, [p], "solo"); f.firmas = { [p]: "persona" };
    for (const q of a.firman) if (q !== p) { f.firmas[q] = "becario"; if (e.jugadores[q]) e.animo = tope(e.animo - 1); }
    apunta(e, p, "decide_solo", { acuerdo: x.id, opcion: x.i }); return { e: talVezCerrar(e, ahora) };
  }
  if (x.a === "citar") {
    const f = e.acuerdos[x.id], h = x.hora;
    if (!f || f.cerrado || f.sala?.inicio || acuerdo(x.id)?.dia !== e.dia) return no("Ese acuerdo ya se cerró.");
    if (e.ritmo !== "real" || !e.cierraEn || typeof h !== "number" || h % (5 * MIN) !== 0 || h < ahora - MIN || h >= e.cierraEn) return no("Esa hora ya no se puede.");
    f.cita = { hora: h, de: p, van: { [p]: true } }; apunta(e, p, "cita", { acuerdo: x.id, propuso: true, va: true }); return { e };
  }
  if (x.a === "cita") {
    const c = e.acuerdos[x.id]?.cita; if (!c || typeof x.va !== "boolean" || c.van[p] === x.va) return { e: previo };
    c.van[p] = x.va; apunta(e, p, "cita", { acuerdo: x.id, propuso: false, va: x.va }); return { e };
  }
  if (j.listo) return no("Ya entregaste tu día.");
  switch (x.a) {
    case "tarea": {
      const o = cual(x.i) ? t.opciones?.[x.i] : undefined;
      if (!o || j.tarea.estado !== "libre") return no("Eso ya está resuelto.");
      if (j.horas < o.horas) return no(`Eso toma ${o.horas} horas y te quedan ${j.horas}.`);
      if (pidePermiso(p, o)) { if (!e.jugadores.finanzas?.llave) return no("Ese gasto lo autoriza Finanzas, y hoy nadie ocupa ese puesto."); j.tarea = { estado: "permiso", opcion: x.i, paso: "", desde: ahora }; return { e }; }
      hacer(e, p, x.i); return { e };
    }
    case "retirar": if (j.tarea.estado !== "permiso") return no("No estás esperando nada."); j.tarea = { estado: "libre", opcion: null, paso: "" }; return { e };
    case "permiso": {
      if (j.tarea.estado !== "permiso") return no("No estás esperando nada.");
      const err = vale(e, j, "finanzas", x.codigo); if (err) return mal(err);
      if (j.horas < t.opciones![j.tarea.opcion!].horas) return no("Ya no te alcanzan las horas.");
      hacer(e, p, j.tarea.opcion!); j.equipo = tope(j.equipo + 3); const f = e.jugadores.finanzas!; f.equipo = tope(f.equipo + 3);
      apunta(e, "finanzas", "autoriza", { monto: -(t.opciones![j.tarea.opcion!].efecto.caja ?? 0), si: true, forma: "persona" });
      return { e };
    }
    case "revisar": if (j.tarea.estado !== "revisar") return no("Eso ya está resuelto."); escrito(e, p, x.cumple, "yo"); return { e };
    case "comer": {
      if (j.comio) return no("Ya comiste con alguien hoy.");
      if (!otro(x.con)) return no("Elige con quién.");
      if (j.horas < COMIDA.horas) return no("Ya no te da tiempo de salir a comer.");
      const err = vale(e, j, x.con, x.codigo); if (err) return mal(err);
      const q = e.jugadores[x.con]!;
      gastar(j, COMIDA.horas); j.comio = true; j.equipo = tope(j.equipo + 5); q.equipo = tope(q.equipo + 5); e.animo = tope(e.animo + 1);
      e.gastos.push({ id: `${e.dia}-${p}`, dia: e.dia, de: p, con: x.con, monto: COMIDA.cuesta, estado: "espera" });
      // Entre taco y taco se sueltan las cosas: cada quien se lleva algo que el otro no ha dicho.
      const cuenta = (de: Puesto, a: Puesto) => { const s = ACUERDOS.find((y) => y.dia === e.dia && y.sabes[de]); if (s) avisar(e, a, `Comiendo con ${nombre(e, de)}`, `Notaste que algo le preocupa de «${s.asunto}». Pregúntale qué es lo que no ha dicho.`); };
      cuenta(x.con, p); cuenta(p, x.con);
      apunta(e, p, "comida", { con: x.con }); return { e };
    }
    case "ayudar": {
      const q = otro(x.a_quien) ? e.jugadores[x.a_quien] : null;
      if (j.ayudo) return no("Ya ayudaste a alguien hoy.");
      if (!q?.lugar || q.listo) return no("Esa persona no está trabajando ahorita.");
      if (j.horas < AYUDA) return no("Ya no te quedan horas para eso.");
      gastar(j, AYUDA); j.ayudo = true; q.horas += AYUDA; j.equipo = tope(j.equipo + 4); avisar(e, x.a_quien as Puesto, j.apodo, `Te eché la mano: tienes ${AYUDA} horas más.`);
      j.hechos.push({ texto: `Ayudar a ${q.apodo}`, delicado: false }); apunta(e, p, "ayuda", { a: x.a_quien }); return { e };
    }
    case "ping": {
      if (j.ping !== "espera" || !Object.hasOwn(RESPUESTAS, x.r) || opcionesPing(e.dia).every((r) => r !== x.r)) return no("Don Rubén ya se fue.");
      j.ping = x.r; apunta(e, p, "jefe", { respuesta: x.r, cierto: x.r !== "culpar" && (x.r !== "si" || j.tarea.estado === "hecha") });
      if (x.r === "si") { j.jefe = tope(j.jefe + 3); if (j.tarea.estado !== "hecha") j.mintio++; }
      if (x.r === "ayuda") { j.jefe = tope(j.jefe - 1); j.horas += 1; }
      if (x.r === "mostrar") { j.horas = Math.max(0, j.horas - 1); j.jefe = tope(j.jefe + 6); }
      if (x.r === "callar") j.jefe = tope(j.jefe - 4);
      if (x.r === "culpar") {
        j.jefe = tope(j.jefe + 3); j.equipo = tope(j.equipo - 8);
        const q = jugadores(e).map(([k]) => k).filter((k) => k !== p), k = q[Math.floor(azar(e) * q.length)];
        if (k) e.jugadores[k]!.pendientes.push({ jefe: -5, texto: "Me dijo alguien del equipo que lo de anteayer fue culpa tuya. No esperaba eso de ti." });
      }
      return { e };
    }
    case "reporte": {
      if (j.tarea.estado === "permiso") return no("Sigues esperando a Finanzas. Resuélvelo o elige otra cosa.");
      const dice = Array.isArray(x.contar) ? x.contar : [], delicados = j.hechos.flatMap((h, i) => (h.delicado ? [i] : []));
      reportar(e, j, dice); j.listo = true; apunta(e, p, "reporte", { hechos: j.hechos.length, delicados: delicados.length, contados: delicados.filter((i) => dice.includes(i)).length });
      return { e: talVezCerrar(e, ahora) };
    }
    default: return no("No se entendió.");
  }
}
export const distancia = (j: Pick<Jugador, "equipo">) => (j.equipo < 30 ? 2 : 1);
export const sinCasa = (j: Pick<Jugador, "jefe">) => j.jefe < 30;
export const opcionesPing = (dia: number): Respuesta[] => (dia === PING_INJUSTO ? ["mostrar", "callar", "culpar"] : ["si", "voy", "ayuda"]);
export const pidePermiso = (p: Puesto, o: Opcion) => p !== "finanzas" && (o.efecto.caja ?? 0) <= -PERMISO;
const nivel = (c: unknown): Nivel => { const n = Array.isArray(c) ? c.slice(0, 3).filter((x) => x === true).length : 0; return n >= 3 ? "bien" : n === 2 ? "regular" : "mal"; };

function escrito(e: Semana, p: Puesto, cumple: boolean[], reviso: "ia" | "yo") {
  const n = nivel(cumple), j = e.jugadores[p]!, t = TURNOS[p][e.dia - 1].tarea, r = t.escribe!.niveles[n];
  aplicar(e, r.efecto, [p]); j.tarea = { estado: "hecha", opcion: null, paso: r.paso }; j.hechos.push({ texto: `Contestar a ${t.de}`, delicado: false });
  const c = Array.isArray(cumple) ? cumple : []; apunta(e, p, "correo", { uno: c[0] === true, dos: c[1] === true, tres: c[2] === true, reviso });
}
/** Mandó su correo. Con `cumple` queda resuelto; sin él (la IA no contestó) lo revisa la propia persona. */
export function mandarEscrito(previo: Semana, p: Puesto, cumple: boolean[] | null): Paso {
  const j0 = previo.jugadores[p];
  if (previo.fase !== "abierto" || !j0?.lugar || j0.listo || j0.tarea.estado !== "libre" || !TURNOS[p][previo.dia - 1].tarea.escribe) return { e: previo, error: "Eso ya está resuelto." };
  if (j0.horas < HORAS_ESCRIBIR) return { e: previo, error: `Escribirlo toma ${HORAS_ESCRIBIR} horas y te quedan ${j0.horas}.` };
  const e = structuredClone(previo), j = e.jugadores[p]!;
  gastar(j, HORAS_ESCRIBIR);
  if (cumple) escrito(e, p, cumple, "ia"); else j.tarea = { estado: "revisar", opcion: null, paso: "" };
  return { e };
}

function reportar(e: Semana, j: Jugador, contar: number[]) {
  j.hechos.forEach((h, i) => {
    const dijo = contar.includes(i);
    if (h.delicado) { if (dijo) j.jefe = tope(j.jefe - 2); else j.pendientes.push({ jefe: -11, texto: `Me enteré por otro lado de esto: «${h.texto}». ¿Por qué no me lo dijiste tú?` }); }
    else if (dijo) j.jefe = tope(j.jefe + 2);
  });
}

// ── La noche ────────────────────────────────────────────────────────────────
export function cerrarDia(previo: Semana, ahora: number): Semana {
  if (previo.fase !== "abierto") return previo;
  const e = structuredClone(previo), n: Semana["noche"] = [];
  const cobrar = (texto: string, monto: number) => { e.caja -= monto; n.push({ texto, monto: -monto }); };
  for (const p of LISTA_PUESTOS) {
    const j = e.jugadores[p], t = TURNOS[p][e.dia - 1].tarea, k = j?.lugar ? 2 : 1;
    if (j) { apunta(e, p, "dia", { llego: !!j.lugar, termino: j.tarea.estado === "hecha", entrego: j.listo }); j.racha = j.lugar && j.listo ? (j.racha ?? 0) + 1 : 0; }
    if (!j || j.tarea.estado !== "hecha") {
      // Si no vino nadie, el becario hace lo mínimo; si vino y no lo hizo, se nota.
      const r = t.escribe ? t.escribe.niveles[j?.lugar ? "mal" : "regular"] : t.opciones![k];
      aplicar(e, r.efecto, j?.lugar ? [p] : []);
      if (j) { j.tarea = { estado: "hecha", opcion: null, paso: `${j.lugar ? "No lo terminaste. " : "No llegaste; lo cubrió el becario. "}${r.paso}` }; if (j.lugar) j.jefe = tope(j.jefe - 6); if (j.ping === "si") j.pendientes.push({ jefe: -8, texto: "Me dijiste que ya habías terminado. Fui a ver y no." }); }
    }
    if (j) { if (!j.lugar) { j.jefe = tope(j.jefe - 8); j.equipo = tope(j.equipo - 4); } else if (!j.listo) { reportar(e, j, []); j.jefe = tope(j.jefe - 5); } if (j.ping === "espera") j.jefe = tope(j.jefe - 4); }
  }
  for (const a of ACUERDOS) {
    const f = e.acuerdos[a.id];
    if (a.dia !== e.dia || !f || f.cerrado) continue;
    if (huerfano(e, a)) { const o = a.opciones[a.becario]; aplicar(e, o.efecto, []); f.opcion = a.becario; f.cerrado = { paso: `Lo resolvió el becario. ${o.paso}`, decidido: true, como: "becario" }; continue; }
    aplicar(e, a.nadie.efecto, []); f.cerrado = { paso: a.nadie.paso, decidido: false, como: "nadie" };
    for (const p of a.firman) if (e.jugadores[p]) e.jugadores[p]!.jefe = tope(e.jugadores[p]!.jefe - 4);
  }
  for (const g of e.gastos) if (g.estado === "espera" && g.dia === e.dia) { g.estado = "si"; e.caja -= g.monto; n.push({ texto: `Comida de ${nombre(e, g.de)} y ${nombre(e, g.con)}: nadie la revisó`, monto: -g.monto }); }
  if (e.dia === 2) cobrar("Lavandería: tres meses atrasados", LAVANDERIA);
  if (e.dia === 3) {
    if (tiene(e, "rentaMentira")) n.push({ texto: "El dueño del estadio sigue esperando la transferencia" });
    else cobrar(tiene(e, "rentaMitad") ? "Renta del estadio: la mitad" : "Renta del estadio", tiene(e, "rentaMitad") ? RENTA / 2 : RENTA);
  }
  if (e.dia === 4) {
    // Nunca paga más de lo que ofreció ($30,000); sin la lona, solo lo que valen los boletos. Que se guarde el dinero no puede salir mejor que cumplirle.
    const lona = tiene(e, "lona"), boletos = tiene(e, "boletos200") || tiene(e, "boletos80");
    const base = lona ? (tiene(e, "boletos200") ? 30_000 : boletos ? 26_000 : 18_000) : boletos ? 3_000 : 0;
    const trato = (tiene(e, "visita") ? 3_000 : 0) + (tiene(e, "mercedesTranquila") ? 3_000 : 0) + (tiene(e, "cuentasClaras") ? 3_000 : 0) - (tiene(e, "mercedesMolesta") ? 6_000 : 0) - (tiene(e, "cuentasOscuras") ? 5_000 : 0);
    const paga = Math.min(lona ? 30_000 : boletos ? 6_000 : 0, Math.max(0, base + trato));
    e.caja += paga; n.push(paga ? { texto: lona && boletos ? "Pago de Doña Mercedes" : lona ? "Doña Mercedes pagó la lona, sin los boletos" : "Doña Mercedes pagó los boletos. La lona no la vio", monto: paga } : { texto: boletos ? "Doña Mercedes no pagó: «Me prometieron una lona»" : "Doña Mercedes no pagó: «No me cumplieron nada»" });
  }
  if (e.dia === 5) partido(e, n);
  e.noche = n; e.cierraEn = null;
  e.fase = e.dia >= DIAS.length ? "final" : "noche";
  e.abreEn = e.ritmo === "real" && e.fase === "noche" ? toca(e, ahora) : null; delete e.luego;
  return e;
}

function partido(e: Semana, n: Semana["noche"]) {
  const cobrar = (texto: string, monto: number) => { e.caja -= monto; n.push({ texto, monto: -monto }); };
  cobrar(tiene(e, "mitad") ? "Nómina: media quincena" : "Nómina", tiene(e, "mitad") ? NOMINA / 2 : NOMINA);
  if (tiene(e, "sinLuz") || tiene(e, "sinDecidir")) n.push({ texto: "La luz se quedó a deber" }); else cobrar("Luz y seguridad", LUZ);
  if (tiene(e, "rentaMentira")) cobrar("El dueño del estadio llegó a cobrar, con recargo", RENTA + 5_000);
  if (e.caja < 0) { const falta = -e.caja; e.deuda += Math.round(falta * 1.1); e.caja = 0; e.confianza = tope(e.confianza - 6); n.push({ texto: "No alcanzó: lo cubrió el banco y cobra 10%", monto: falta }); }
  // Lo que cada quien sabía cambia lo que pasa en la cancha.
  if (tiene(e, "cometaTodo")) {
    if (tiene(e, "fisio")) { e.fuerza += 5; e.aficion = tope(e.aficion + 3); n.push({ texto: "Cometa jugó completo y sin dolor" }); }
    else { e.fuerza -= 4; e.animo = tope(e.animo - 8); e.confianza = tope(e.confianza - 8); n.push({ texto: "Cometa jugó sin terapia: salió en camilla al minuto 30" }); }
  } else if (tiene(e, "autografos") && tiene(e, "cometaFuera")) { e.confianza = tope(e.confianza - 3); n.push({ texto: "Los nietos de Doña Mercedes se quedaron con la pluma en la mano" }); }
  if (tiene(e, "nico") && (tiene(e, "cometaFuera") || tiene(e, "cometaPoco"))) { e.fuerza += 2; e.aficion = tope(e.aficion + 3); n.push({ texto: "Entró Nico. Su abuela no se volvió a sentar" }); }
  else if (tiene(e, "promesaNico")) { e.animo = tope(e.animo - 5); n.push({ texto: "Nico no jugó. Se lo habían prometido" }); }
  if (tiene(e, "apuestas")) { e.confianza = tope(e.confianza - 6); n.push({ texto: "Doce familias sacaron a sus hijos de la escuelita por lo de las apuestas" }); }
  const cupo = tiene(e, "norte") || tiene(e, "norteMal") ? CUPO_TOTAL : CUPO_SIN_NORTE, precio = PRECIO;
  const factor = (tiene(e, "fechaMal") ? 0.75 : 1) * (tiene(e, "sinLuz") || tiene(e, "sinDecidir") ? 0.85 : 1);
  e.gente = Math.min(cupo, asistencia(e.aficion, factor * 1.35));
  const gratis = tiene(e, "boletos200") ? 200 : tiene(e, "boletos80") ? 80 : 0;
  e.caja += e.gente * precio; n.push({ texto: `Taquilla: ${e.gente.toLocaleString("es-MX")} personas × $${precio}`, monto: e.gente * precio }); cobrar("Abrir el estadio", ESTADIO);
  if (gratis && e.gente + gratis > cupo) { e.confianza = tope(e.confianza - 6); n.push({ texto: "No cupieron todos los invitados de la panadería" }); }
  if (tiene(e, "norteMal")) { cobrar("Se cayó el barandal amarrado con alambre. Multa y curaciones", 25_000); e.confianza = tope(e.confianza - 14); e.aficion = tope(e.aficion - 6); n.push({ texto: "Tres personas con golpes. Pudo ser mucho peor" }); }
  if (e.caja < 0) { e.deuda += -e.caja; e.caja = 0; }
  const media = tiene(e, "mitad") ? -2 : 0, brecha = (51 + (e.animo - 50) * 0.3 + e.fuerza * 0.7 + media + (e.aficion - 50) * 0.08 - 46) / 26;
  const poisson = (m: number) => { const l = Math.exp(-m); let k = 0, q = azar(e); while (q > l && k < 6) { k++; q *= azar(e); } return k; };
  const nuestros = poisson(1.35 * Math.exp(brecha)), suyos = poisson(1.35 * Math.exp(-brecha)), usados = new Set<number>();
  const minuto = () => { let m = 0; do m = 2 + Math.floor(azar(e) * 88); while (usados.has(m)); usados.add(m); return m; };
  e.partido = { rival: "Real Mezquite", casa: true, nuestros, suyos, goles: [...Array.from({ length: nuestros }, () => ({ minuto: minuto(), nuestro: true })), ...Array.from({ length: suyos }, () => ({ minuto: minuto(), nuestro: false }))].sort((a, b) => a.minuto - b.minuto) };
  e.aficion = tope(e.aficion + (nuestros > suyos ? 5 : nuestros < suyos ? -3 : 0));
}

// ── Lo que ve cada quien ────────────────────────────────────────────────────
/** Lo que falta por pagar, que solo ve Finanzas. */
export function compromisos(e: Semana): [string, number][] {
  const c: [string, number][] = [];
  if (e.dia <= 2) c.push(["Lavandería (martes)", LAVANDERIA]);
  if (e.dia <= 3) c.push(["Renta del estadio (miércoles)", tiene(e, "rentaMitad") ? RENTA / 2 : RENTA]);
  else if (tiene(e, "rentaMentira")) c.push(["Renta que dijiste que ya iba en camino", RENTA + 5_000]);
  c.push(["Nómina (viernes)", tiene(e, "mitad") ? NOMINA / 2 : NOMINA]);
  if (e.dia >= 4 && !tiene(e, "sinLuz") && !tiene(e, "sinDecidir")) c.push(["Luz y seguridad (viernes)", LUZ]);
  return c;
}
/** Orden de las opciones en pantalla: siempre el mismo para todos y sin pista de cuál es cuál. */
const barajar = (clave: string) => { let h = 7; for (const c of clave) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; const o = [0, 1, 2]; for (let i = 2; i > 0; i--) { h = Math.imul(h ^ (h >>> 13), 2246822519) >>> 0; const k = h % (i + 1); [o[i], o[k]] = [o[k], o[i]]; } return o; };

export function vista(e: Semana, p: Puesto, ahora = 0) {
  const j = e.jugadores[p]!, d = Math.max(0, e.dia - 1), turno = e.dia ? TURNOS[p][d] : null, t = turno?.tarea, final = e.fase === "final";
  return {
    club: e.club, ritmo: e.ritmo, dia: e.dia, fase: e.fase, cierraEn: e.cierraEn, abreEn: e.abreEn, dura: e.horario.dura, pospuesto: !!e.pospuesto,
    /** Las sesiones que faltan, para apuntarlas en su calendario. */
    faltan: e.abreEn ? sesiones(e.horario, e.abreEn, porJugar(e)) : [],
    /** De cuántos en cuántos minutos se puede poner una cita, y si vale la pena apuntarla. */
    citas: { cada: (e.dura ?? 0) > LARGO ? 15 : 10, apunta: (e.dura ?? 0) > LARGO }, caja: e.caja, aficion: e.aficion, animo: e.animo, confianza: e.confianza, antes: e.alAbrir, deuda: e.deuda,
    yo: { puesto: p, apodo: j.apodo, jefe: j.jefe, equipo: j.equipo, firma: j.firma, lugar: j.lugar, horas: j.horas, listo: j.listo, comio: j.comio, ayudo: j.ayudo, sinCasa: sinCasa(j), distancia: distancia(j), hechos: j.hechos, avisos: j.avisos.filter((a) => a.dia === e.dia), mintio: j.mintio, enCasa: j.enCasa, racha: j.racha ?? 0, calla: !!e.dia && j.calla === e.dia, aparatos: 1 + (j.otras?.length ?? 0) },
    /** Los mensajes que le dejó Don Rubén antes de que llegara hoy. */
    buscado: mensajes(e, p, ahora), saludo: ((h) => (h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches"))(new Date(ahora - MX).getUTCHours()),
    ping: j.ping === "espera" && !j.listo && e.fase === "abierto" ? { texto: (j.lugar === "casa" && PINGS[d].casa) || PINGS[d].texto, opciones: opcionesPing(e.dia).map((r) => ({ r, texto: RESPUESTAS[r] })) } : null,
    diario: e.diario.at(-1) ?? null,
    notas: turno && j.lugar ? turno.notas.filter((n) => !n.oficina || j.lugar === "oficina").map((n) => ({ de: n.de, texto: n.texto, oficina: !!n.oficina })) : [],
    // En la noche también la ve quien no llegó: así sabe qué hizo el becario en su lugar.
    tarea: t && (j.lugar || e.fase !== "abierto") ? { de: t.de, asunto: t.asunto, cuerpo: t.cuerpo, estado: j.tarea.estado, paso: j.tarea.paso, elegida: j.tarea.opcion, horas: HORAS_ESCRIBIR,
      opciones: t.opciones ? barajar(`${p}${e.dia}`).map((i) => ({ i, texto: t.opciones![i].texto, horas: t.opciones![i].horas, permiso: pidePermiso(p, t.opciones![i]) })) : null,
      escribe: t.escribe ? { pide: t.escribe.pide, trae: j.tarea.estado === "revisar" ? t.escribe.trae : null } : null } : null,
    acuerdos: ACUERDOS.filter((a) => a.dia === e.dia && e.acuerdos[a.id] && (e.fase !== "abierto" || !huerfano(e, a))).map((a) => { const f = e.acuerdos[a.id]; return {
      id: a.id, asunto: a.asunto, cuerpo: a.cuerpo, mio: a.firman.includes(p), sabes: j.lugar ? a.sabes[p] ?? null : null, opciones: a.opciones.map((o) => o.texto), opcion: f.opcion, minimo: a.minimo ?? null,
      solo: a.firman.includes(p) && e.fase === "abierto" && solo(e, p, ahora), sala: f.sala && !f.cerrado ? { dentro: f.sala.gente.includes(p), gente: f.sala.gente.map((q) => nombre(e, q)), empezo: !!f.sala.inicio } : null,
      cita: f.cita && !f.cerrado ? { hora: f.cita.hora, de: nombre(e, f.cita.de), mia: f.cita.van[p] ?? null, van: LISTA_PUESTOS.filter((q) => f.cita!.van[q]).map((q) => nombre(e, q)), no: LISTA_PUESTOS.filter((q) => f.cita!.van[q] === false).map((q) => nombre(e, q)) } : null,
      firman: a.firman.map((q) => ({ puesto: q, nombre: nombre(e, q), forma: f.firmas[q] ?? null, lugar: e.jugadores[q]?.lugar ?? null, vacante: !e.jugadores[q] })), cerrado: f.cerrado, junta: f.junta }; }),
    equipo: LISTA_PUESTOS.filter((q) => q !== p).map((q) => { const o = e.jugadores[q]; return { puesto: q, cargo: PUESTOS[q].nombre, apodo: o?.apodo ?? null, lugar: o?.lugar ?? null, listo: !!o?.listo }; }),
    finanzas: p === "finanzas" && e.dia && j.lugar ? { compromisos: compromisos(e), permisos: jugadores(e).filter(([, q]) => q.tarea.estado === "permiso").map(([k, q]) => { const o = TURNOS[k][d].tarea.opciones![q.tarea.opcion!]; return { de: k, nombre: q.apodo, texto: o.texto, monto: -(o.efecto.caja ?? 0) }; }), gastos: e.gastos.filter((g) => g.estado === "espera").map((g) => ({ id: g.id, de: nombre(e, g.de), con: nombre(e, g.con), monto: g.monto })) } : null,
    noche: e.fase === "noche" || final ? e.noche : [],
    final: final ? cierreSemana(e) : null,
  };
}
export type Vista = ReturnType<typeof vista>;

/** El viernes se cuenta todo: qué sabía cada quien y no dijo. Nunca quién mintió: eso no se le dice al equipo ni a la familia. */
export function cierreSemana(e: Semana) {
  const secretos: Record<Puesto, string> = {
    deportiva: "Cometa estaba lesionado desde el lunes y pidió que no se supiera.",
    finanzas: "De los $120,000 del banco, libres había $2,000. Le pidieron no asustar a nadie.",
    patrocinios: "La lona y los 200 boletos ya estaban prometidos antes del lunes, sin avisar.",
    prensa: "Karla sabía lo de la nómina desde el lunes y se lo dijo.",
    operaciones: "La tribuna norte tenía el barandal flojo y Ramiro le había pedido un favor.",
  };
  const p = e.partido!, neto = e.caja - e.deuda;
  const juntas = Object.values(e.acuerdos).flatMap((f) => (f.junta ? [f.junta] : [])), decididos = Object.values(e.acuerdos).filter((f) => f.cerrado?.decidido && !delBecario(f)).length;
  return {
    partido: p, gente: e.gente, neto, decididos, total: ACUERDOS.filter((a) => !delBecario(e.acuerdos[a.id])).length, juntas: juntas.length, deFrente: juntas.filter((x) => x.deFrente).length, minutos: juntas.reduce((s, x) => s + x.minutos, 0),
    secretos: LISTA_PUESTOS.map((k) => ({ puesto: k, nombre: nombre(e, k), texto: secretos[k] })),
    acuerdos: ACUERDOS.map((a) => { const f = e.acuerdos[a.id]; return { asunto: a.asunto, eligio: f?.opcion !== null && f?.cerrado?.decidido ? a.opciones[f.opcion!].texto : a.nadie.texto, paso: f?.cerrado?.paso ?? "", sabian: Object.entries(a.sabes).map(([k, s]) => ({ nombre: nombre(e, k as Puesto), texto: s! })) }; }),
    ramiro: "Ramiro infló recibos por $11,400 para pagar las medicinas de su mamá. Finanzas tenía el cuánto. Operaciones podía tener el porqué.",
    titulo: neto < 0 ? "Sobrevivieron debiendo" : e.confianza >= 60 && e.animo >= 50 ? "Una semana para presumir" : e.confianza >= 45 ? "Salieron adelante" : "Llegaron al viernes, pero solos",
  };
}
/** Lo que ve quien guía: quién llegó y qué falta. Sin secretos ni mentiras, para que no los suelte sin querer. */
export const vistaGuia = (e: Semana) => ({
  club: e.club, nivel: e.nivel, ritmo: e.ritmo, horario: e.horario, faltan: e.abreEn ? sesiones(e.horario, e.abreEn, porJugar(e)) : [],
  /** Cuándo es la siguiente, si el día está abierto. */
  sigue: e.fase === "abierto" && e.ritmo === "real" && e.dia < DIAS.length ? toca(e, 0) : null, pospuesto: !!e.pospuesto, dia: e.dia, fase: e.fase, cierraEn: e.cierraEn, abreEn: e.abreEn, caja: e.caja, aficion: e.aficion, animo: e.animo, confianza: e.confianza,
  puestos: LISTA_PUESTOS.map((p) => { const j = e.jugadores[p]; return { puesto: p, cargo: PUESTOS[p].nombre, apodo: j?.apodo ?? null, dentro: !!j?.llave, otra: !!j?.otra, lugar: j?.lugar ?? null, tarea: j?.tarea.estado === "hecha", listo: !!j?.listo }; }),
  acuerdos: ACUERDOS.filter((a) => a.dia === e.dia && e.acuerdos[a.id] && !huerfano(e, a)).map((a) => { const f = e.acuerdos[a.id]; return { asunto: a.asunto, cerrado: !!f.cerrado, llevan: a.firman.filter((q) => e.jugadores[q]).map((q) => nombre(e, q)), sala: f.sala && !f.cerrado ? { gente: f.sala.gente.map((q) => nombre(e, q)), inicio: f.sala.inicio } : null }; }),
  alertas: e.alertas.map((x) => ({ nombre: nombre(e, x.puesto), dia: x.dia, clase: x.clase, hora: x.hora })),
});
export type VistaGuia = ReturnType<typeof vistaGuia>;
