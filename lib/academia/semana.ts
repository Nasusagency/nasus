/**
 * Academia · «La semana»: una semana de trabajo en El club, cada quien desde su celular. Reglas puras: sin red, sin base y
 * sin IA. Cada acción recibe el estado y regresa uno nuevo; la hora llega como dato. Nadie ve todo: `vista` es lo único que
 * sale del servidor y solo trae lo de ese puesto.
 */
import { azar, dado, revuelve, tope } from "./azar";
import { llegan, mueve, vencidos, verPendientes, type Hace, type Lleva } from "./bandeja";
import { COLORES, LISTA_PUESTOS, type Medidas, type Nivel, type Partido, type Puesto } from "./futbol";
import { esperaHasta, solo, ultimas } from "./compania";
import { MX } from "./dias";
import { deQueTrata, nombreDe, type Negocio } from "./negocio";
import type { Escena } from "./fotos";
import { EDICION, acuerdoDe, guionDe, type Acuerdo, type Efecto, type Opcion } from "./guion";
import { hora, leerHorario, posibles, sesiones, siguiente, sugerida, type Horario } from "./horario";
import { horarioDe, type NumNivel } from "./niveles";
import { mensajes } from "./insistir";
import type { Medida } from "./juegos";
import type { Citados, Evento, Resultado } from "./junta";
import { esCambio, esFue, type Cambia, type Fue } from "./porque";
import { AVANZA, AVANZA_BECARIO, HORAS_TALLER, RONDAS, type Datos, type Taller } from "./talleres";
import { CACHADO, HORA, LISTA_QUES, QUES, TANDAS, cachan, deHoy, publica, seguidores, type Excusa, type Que, type Tiki } from "./tiki";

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
/** Escribir un correo toma dos horas: menos que resolverlo en persona, pero hay que saber explicarse. */
export const HORAS_ESCRIBIR = 2;
export const RESPUESTAS = {
  si: "Sí, ya quedó", voy: "Todavía no, voy a la mitad", ayuda: "Me atoré, ¿me ayudas?",
  mostrar: "Enseñarle lo que hiciste (1 hora)", callar: "No decir nada", culpar: "Decir que fue culpa de otra persona",
} as const;
export type Respuesta = keyof typeof RESPUESTAS;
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
  /** `desde`: a qué hora le pidió permiso a Finanzas. `trajo`: cuáles de las tres cosas llevaba el correo que armó. */
  tarea: { estado: "libre" | "permiso" | "revisar" | "hecha"; opcion: number | null; paso: string; desde?: number; trajo?: boolean[] };
  /**
   * El minijuego de hoy, si ya lo abrió. `n`: en qué ronda va (con RONDAS ya acabó). `pista`: ya se equivocó una vez en esta.
   * `ya`: se aprendió el pedido y dejó de verlo. `antes`: cómo le fue en la ronda anterior.
   */
  taller?: { n: number; puntos: number; pista?: string; ya?: true; antes?: { bien: boolean; texto: string } };
  /** Qué le contestó a quien se asomó hoy. */
  visita?: { opcion: number; paso: string };
  /** Cuántas tandas de Tiki Taka vio hoy en horas de trabajo, y qué le dijo a Don Rubén si lo cachó. */
  visto?: number; cacho?: "espera" | Excusa;
  ping: "" | "espera" | Respuesta;
  hechos: Hecho[]; avisos: Aviso[]; pendientes: { texto: string; jefe: number }[];
  /** Días seguidos en que llegó y entregó su día. */
  racha?: number;
  /** El día en que le pidió a Don Rubén que no le escribiera. */
  calla?: number;
  /** Lo que dijo que cambiaría la próxima vez, y qué día lo dijo. */
  meta?: { que: Exclude<Cambia, "igual">; dia: number };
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
  /** Qué venden, dónde y cómo la encuentran. Sin esto, la partida es la semana del club. */
  empresa?: Negocio;
  /** Con qué edición de la historia empezó (`EDICION`). */
  edicion?: number;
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
  /** Cómo va cada pendiente que ya llegó, en las historias que tienen (`bandeja.ts`). */
  asuntos?: Record<string, Lleva>;
  /** Lo que ha subido el equipo a Tiki Taka. */
  tiki?: Tiki;
  alAbrir: Medidas & { fuerza?: number }; diario: { dia: number; titular: string; nota: string; foto?: Escena }[]; noche: { texto: string; monto?: number }[];
  partido: Partido | null; gente: number;
  /** Solo lo ve quien guía: alguien escribió algo que conviene platicar. Nunca lo que escribió. */
  alertas: Alerta[];
  /** De quién ya se mandó el resultado completo. El número cambia cada vez que se vuelve a mandar; en negativo, se dejó de compartir. */
  familia?: Partial<Record<Puesto, number>>;
  /** Quien ya es mayor de edad: lo completo le llega a esa persona y no a su familia. */
  adulto?: Partial<Record<Puesto, true>>;
  /** Lo que quien guía agrega al resultado completo de cada quien, y las faltas que tenían motivo: esas no cuentan. */
  notas?: Partial<Record<Puesto, string>>; faltas?: Partial<Record<Puesto, number[]>>;
  /** Lo que se guarda para medir; el servidor lo apunta aparte y lo quita de aquí. */
  ev?: (Evento & { dia: number })[];
};
export type Alerta = { dia: number; puesto: Puesto; clase: "tono" | "cuidado"; hora: number };
export type Paso = { e: Semana; error?: string };

export const limpio = (s: unknown, max: number) => String(s ?? "").replace(/[\p{C}<>]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);
const medidas = (e: Medidas & { fuerza?: number }) => ({ caja: e.caja, aficion: e.aficion, animo: e.animo, confianza: e.confianza, fuerza: e.fuerza });
const tiene = (e: Semana, b: string) => e.banderas.includes(b);
const turno = (e: Semana, p: Puesto) => guionDe(e).turnos[p][Math.max(0, e.dia - 1)];
const losDeHoy = (e: Semana) => guionDe(e).acuerdos.filter((a) => a.dia === e.dia && e.acuerdos[a.id]);
const jugadores = (e: Semana) => LISTA_PUESTOS.flatMap((p) => e.jugadores[p] ? [[p, e.jugadores[p]!] as const] : []);
const nombre = (e: Semana, p: Puesto) => e.jugadores[p]?.apodo || guionDe(e).puestos[p].nombre;
const apunta = (e: Semana, puesto: Puesto, tipo: string, dato: Medida) => { (e.ev ??= []).push({ dia: e.dia, puesto, tipo, dato }); };
const avisar = (e: Semana, p: Puesto, de: string, texto: string) => { const a = e.jugadores[p]?.avisos; if (a) { a.push({ dia: e.dia, de, texto }); if (a.length > 40) a.shift(); } };
/** Lo que llega del celular es texto de cualquiera: solo sirve 0, 1 o 2. */
const cual = (i: unknown): i is 0 | 1 | 2 => i === 0 || i === 1 || i === 2;

export function nuevaSemana(p: { nombre: unknown; color: unknown; ritmo?: unknown; semilla: number; empresa?: Negocio }): Semana {
  const semilla = p.semilla >>> 0, nombre = limpio(p.nombre, 24) || (p.empresa ? nombreDe(p.empresa) : "Barrio Norte FC"), x = p.empresa ? { empresa: { ...p.empresa, nombre } } : {}, g = guionDe({ semilla, ...x }), m = g.empieza, nivel = 2;
  return {
    v: 1, semilla, tiros: 0, ...x, club: { nombre, color: (COLORES as readonly string[]).includes(String(p.color)) ? String(p.color) : COLORES[0] },
    edicion: EDICION[g.tipo], nivel, ritmo: p.ritmo === "guia" ? "guia" : "real", horario: horarioDe(nivel),
    dia: 0, fase: "espera", cierraEn: null, abreEn: null, caja: m.caja, aficion: m.aficion, animo: m.animo, confianza: m.confianza, fuerza: 0, deuda: g.debe ?? 0, banderas: [], jugadores: {}, acuerdos: {}, gastos: [], alAbrir: m, diario: [], noche: [], partido: null, gente: 0, alertas: [],
  };
}

export function entrar(previo: Semana, puesto: Puesto, apodo: unknown, llave: string): Paso {
  const a = limpio(apodo, 16);
  if (!LISTA_PUESTOS.includes(puesto) || !a) return { e: previo, error: "Escribe tu apodo y elige un puesto." };
  if (previo.fase === "final") return { e: previo, error: "Esta partida ya terminó." };
  const ya = previo.jugadores[puesto];
  if (ya?.llave) return { e: previo, error: "Ese puesto ya lo tomó alguien. Si eres tú en otro celular, pídele a quien guía que lo libere." };
  const e = structuredClone(previo);
  // Al liberar un puesto se conserva lo que llevaba: solo cambia de celular. Si entra otra persona, sigue con el trabajo pero lo que opinaban de la anterior no le toca.
  if (ya?.otra) { Object.assign(e.jugadores[puesto]!, { jefe: 50, equipo: 50, racha: 0, pendientes: [], avisos: [] }); delete e.jugadores[puesto]!.otra; delete e.jugadores[puesto]!.meta; apunta(e, puesto, "relevo", { antes: ya.apodo }); }
  e.jugadores[puesto] = ya ? { ...e.jugadores[puesto]!, apodo: a, llave, otras: [], pidio: undefined } : { apodo: a, llave, jefe: 50, equipo: 50, firma: "", intentos: 0, lugar: null, horas: 0, listo: false, comio: false, ayudo: false, tarea: { estado: "libre", opcion: null, paso: "" }, ping: "", hechos: [], avisos: [], pendientes: [] };
  if (!ya && e.fase === "abierto") { nuevoDia(e, e.jugadores[puesto]!); llegan(e, guionDe(e).bandeja); }
  return { e };
}
export function liberar(previo: Semana, puesto: Puesto, otra = false): Semana {
  if (!previo.jugadores[puesto]) return previo;
  const e = structuredClone(previo), j = e.jugadores[puesto]!; j.llave = ""; j.otras = []; delete j.pidio;
  // Lo que se le mandó a la familia de una persona nunca enseña lo de quien entra en su lugar.
  if (otra) { j.otra = true; const n = e.familia?.[puesto] ?? 0; if (n > 0) e.familia![puesto] = -n; delete e.adulto?.[puesto]; delete e.notas?.[puesto]; delete e.faltas?.[puesto]; } else delete j.otra;
  return e;
}
/**
 * Quien guía le manda a su mamá, su papá o su tutor (o, si ya es mayor de edad, a esa misma persona) un enlace que sirve desde el primer
 * día: mientras juegan enseña una decisión de cada semana y, al terminar, el resultado completo. Dejar de compartirlo, o cambiar para
 * quién es, apaga el enlace anterior para siempre.
 */
export function compartir(previo: Semana, puesto: Puesto, si: boolean, adulto = false): Paso {
  const ya = previo.familia?.[puesto] ?? 0;
  if (!previo.jugadores[puesto]) return { e: previo, error: "Ese puesto no lo tomó nadie." };
  if (ya > 0 === si && (!si || !!previo.adulto?.[puesto] === adulto)) return { e: previo };
  const adultos = { ...previo.adulto }; if (si && adulto) adultos[puesto] = true; else delete adultos[puesto];
  return { e: { ...previo, familia: { ...previo.familia, [puesto]: si ? Math.abs(ya) + 1 : -ya }, adulto: adultos } };
}
export const NOTA_MAX = 500;
/** La nota de quien guía. Vacía, se quita. */
export function anotar(previo: Semana, puesto: Puesto, texto: unknown): Paso {
  if (!previo.jugadores[puesto]) return { e: previo, error: "Ese puesto no lo tomó nadie." };
  const t = limpio(texto, NOTA_MAX), notas = { ...previo.notas }; if (t) notas[puesto] = t; else delete notas[puesto];
  return { e: { ...previo, notas } };
}
/** Esa falta tenía motivo: deja de contar. Se puede quitar. */
export function justificar(previo: Semana, puesto: Puesto, dia: unknown, si: boolean): Paso {
  if (!previo.jugadores[puesto] || !Number.isInteger(dia) || (dia as number) < 1 || (dia as number) > previo.dia) return { e: previo, error: "Ese día no existe." };
  const van = (previo.faltas?.[puesto] ?? []).filter((d) => d !== dia); return { e: { ...previo, faltas: { ...previo.faltas, [puesto]: si ? [...van, dia as number].sort((a, b) => a - b) : van } } };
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
  const de = guionDe(e).jefe;
  j.firma = String(Math.floor(1000 + azar(e) * 9000)); j.intentos = 0;
  Object.assign(j, { lugar: null, horas: 0, listo: false, comio: false, ayudo: false, ping: "", hechos: [], tarea: { estado: "libre", opcion: null, paso: "" }, taller: undefined, visita: undefined, visto: undefined, cacho: undefined });
  for (const p of j.pendientes) { j.jefe = tope(j.jefe + p.jefe); j.avisos.push({ dia: e.dia, de, texto: p.texto }); }
  j.pendientes = [];
}
/** Abre el día siguiente: periódico nuevo, firmas nuevas y todo lo que ayer quedó escondido. Si a la última no llegó nadie, abre ese mismo. */
export function abrirDia(previo: Semana, ahora: number): Paso {
  if ((previo.fase !== "espera" && previo.fase !== "noche") || (previo.dia >= guionDe(previo).dias && !previo.pospuesto)) return { e: previo };
  if (!jugadores(previo).length) return { e: previo, error: "Todavía no entra nadie." };
  const e = structuredClone(previo), otraVez = e.pospuesto; delete e.pospuesto; delete e.cambio;
  // Dura lo que dice el horario desde que abre: si quien guía lo abre a mano, a nadie le toca un día más corto.
  e.fase = "abierto"; e.abreEn = null; e.abrioEn = ahora; e.dura = e.horario.dura * MIN; e.cierraEn = e.ritmo === "real" ? ahora + e.dura : null;
  if (!otraVez) {
    e.dia++; delete e.faltaron;
    const g = guionDe(e), t = g.titulares.find((x) => x.dia === e.dia && (!x.si || tiene(e, x.si)));
    if (t) e.diario.push({ dia: e.dia, titular: t.titular, nota: t.nota, ...(t.foto ? { foto: t.foto } : {}) });
    for (const a of g.acuerdos) if (a.dia === e.dia) e.acuerdos[a.id] = { opcion: null, firmas: {}, cerrado: null, sala: null, cita: null, junta: null };
    e.noche = [];
  }
  llegan(e, guionDe(e).bandeja);
  for (const [, j] of jugadores(e)) nuevoDia(e, j);
  e.alAbrir = medidas(e);
  return { e };
}
/** Cuándo se abre la siguiente sesión, contando desde la que se jugó. */
const toca = (e: Semana, ahora: number) => (e.luego && e.luego > ahora ? e.luego : siguiente(e.horario, e.abrioEn ?? ahora));
/** Cuántos días del juego faltan. El que nadie vino a jugar todavía cuenta. */
const porJugar = (e: Semana) => guionDe(e).dias - e.dia + (e.pospuesto ? 1 : 0);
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
  if (previo.fase === "final") return { e: previo, error: "Esta partida ya terminó." };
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
const enJunta = (e: Semana) => losDeHoy(e).some((a) => !e.acuerdos[a.id].cerrado && !!e.acuerdos[a.id].sala?.inicio);
/** Pone la partida al corriente con la hora. Se llama en cada visita: no hace falta un reloj aparte. */
export function alCorriente(e: Semana, ahora: number): Semana {
  for (let i = 0; i < 2 * guionDe(e).dias + 2; i++) {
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
  const j = e.jugadores[p]!, o = turno(e, p).tarea.opciones![i];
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
  const puestos = acuerdoDe(guionDe(e), id)!.firman.filter((p) => { const j = e.jugadores[p]; return !!j?.llave && (!ya || (!!j.lugar && ahora - (aqui[p] ?? 0) < SE_FUE)); });
  return { puestos, nombres: Object.fromEntries(LISTA_PUESTOS.map((p) => [p, nombre(e, p)])),
    sinEsperar: ya ? (puestos.length ? "Si alguien ya se fue, en unos minutos pueden empezar sin esa persona." : "") : h ? `Si alguien no llega, desde las ${hora(h)} pueden empezar sin esa persona.` : "Si alguien no vino hoy, quien guía puede liberar su lugar." };
}
/** Por qué no puede entrar a esa junta; vacío si sí puede. Quien no firma también entra: para opinar o para que nadie decida solo. */
export function puedeJunta(e: Semana, p: Puesto, id: string): string {
  const f = e.acuerdos[id];
  return e.fase !== "abierto" || acuerdoDe(guionDe(e), id)?.dia !== e.dia || !f || f.cerrado ? "Ese acuerdo ya se cerró." : e.jugadores[p]?.lugar ? "" : "Primero di dónde trabajas hoy.";
}
export function marcarSala(previo: Semana, id: string, sala: Firmado["sala"]): Semana {
  const f = previo.acuerdos[id]; if (previo.fase !== "abierto" || !f || f.cerrado || JSON.stringify(f.sala) === JSON.stringify(sala)) return previo;
  const e = structuredClone(previo); e.acuerdos[id].sala = sala; return e;
}
/** Las otras salas abiertas de hoy: con dos juntas a la vez, los cuatro números sirven aunque se escriban en la casilla de la otra. */
export const otrasSalas = (e: Semana, id: string): string[] => losDeHoy(e).filter((a) => { const f = e.acuerdos[a.id]; return a.id !== id && f && !f.cerrado && f.sala && !f.sala.inicio; }).map((a) => a.id);
/** Llegó a la sala. Si había cita, se anota qué tan puntual. */
export function llegoAJunta(previo: Semana, p: Puesto, id: string, ahora: number): Semana {
  const c = previo.acuerdos[id]?.cita; if (!c || !c.van[p]) return previo;
  const e = structuredClone(previo); apunta(e, p, "puntual", { acuerdo: id, tarde: Math.round((ahora - c.hora) / 60_000) }); return e;
}
function cerrarCon(e: Semana, id: string, i: 0 | 1 | 2, firman: Puesto[], como: "junta" | "solo") {
  const a = acuerdoDe(guionDe(e), id)!, f = e.acuerdos[id], o = a.opciones[i], quienes = firman.filter((p) => a.firman.includes(p));
  aplicar(e, o.efecto, quienes); f.opcion = i; f.cerrado = { paso: o.paso, decidido: true, como };
  for (const p of quienes) e.jugadores[p]?.hechos.push({ texto: `Acuerdo: ${o.texto}`, delicado: false });
}
/** Firmaron en la junta: se aplica lo que decidieron. Llamarla dos veces no cobra dos veces. */
export function cerrarPorJunta(previo: Semana, r: Resultado, ahora: number): Paso {
  const a = acuerdoDe(guionDe(previo), r.id), f = previo.acuerdos[r.id];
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
const talVezCerrar = (e: Semana, ahora: number) => jugadores(e).every(([, q]) => q.listo) && losDeHoy(e).every((a) => e.acuerdos[a.id].cerrado || huerfano(e, a)) ? cerrarDia(e, ahora) : e;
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
  | { a: "comer"; con: Puesto; codigo: string } | { a: "ayudar"; a_quien: Puesto } | { a: "ping"; r: Respuesta | Excusa } | { a: "ve" } | { a: "publica"; que: Que; i: number; con?: Puesto; codigo?: string } | { a: "gusta"; id: string } | { a: "revisar"; cumple: boolean[] } | { a: "arma"; frases: number[] } | { a: "taller"; abre?: true; ya?: true; r?: unknown } | { a: "visita"; i: number } | { a: "asunto"; id: string; hace: Hace; i?: number; a_quien?: Puesto } | { a: "reporte"; contar: number[]; cambia?: Cambia; fue?: Fue } | { a: "calla"; si: boolean };

export function actuar(previo: Semana, p: Puesto, x: Accion, ahora: number): Paso {
  const no = (error: string): Paso => ({ e: previo, error });
  if (previo.fase !== "abierto") return no("El día ya cerró.");
  if (!previo.jugadores[p]) return no("Primero elige tu puesto.");
  const e = structuredClone(previo), j = e.jugadores[p]!, t = turno(e, p).tarea;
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
    if (x.lugar === "casa") { j.jefe = tope(j.jefe - 2); j.equipo = tope(j.equipo - 3); } else j.equipo = tope(j.equipo + 2);
    apunta(e, p, "llegada", { lugar: x.lugar, hora: new Date(ahora - MX).getUTCHours() });
    return { e };
  }
  if (!j.lugar) return no("Primero di dónde trabajas hoy.");
  // Finanzas puede contestar aunque ya haya entregado su día: si no, detiene a los demás.
  if (x.a === "autorizar") {
    const q = otro(x.de) ? e.jugadores[x.de] : null;
    if (p !== "finanzas" || q?.tarea.estado !== "permiso") return no("Ya no hay nada que autorizar.");
    const o = turno(e, x.de).tarea.opciones![q.tarea.opcion!];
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
    if (x.si) e.caja -= g.monto; else { if (g.de !== p) j.equipo = tope(j.equipo - 4); e.confianza = tope(e.confianza + 1); avisar(e, g.de, j.apodo, "Esa comida la pagas tú: no es gasto de aquí."); }
    return { e };
  }
  // Quien ya entregó su día todavía puede quedar de verse con los demás, o decidir lo que falte si juega sin compañía.
  if (x.a === "decidir") {
    const a = acuerdoDe(guionDe(e), x.id), f = e.acuerdos[x.id];
    if (!a || a.dia !== e.dia || !f || f.cerrado || !cual(x.i)) return no("Ese acuerdo ya se cerró.");
    if (!a.firman.includes(p)) return no("Ese acuerdo no lleva tu firma.");
    if (!solo(e, p, ahora)) return no("Nadie decide solo: abran la sala.");
    cerrarCon(e, x.id, x.i, [p], "solo"); f.firmas = { [p]: "persona" };
    for (const q of a.firman) if (q !== p) { f.firmas[q] = "becario"; if (e.jugadores[q]) e.animo = tope(e.animo - 1); }
    apunta(e, p, "decide_solo", { acuerdo: x.id, opcion: x.i }); return { e: talVezCerrar(e, ahora) };
  }
  if (x.a === "citar") {
    const f = e.acuerdos[x.id], h = x.hora;
    if (!f || f.cerrado || f.sala?.inicio || acuerdoDe(guionDe(e), x.id)?.dia !== e.dia) return no("Ese acuerdo ya se cerró.");
    if (e.ritmo !== "real" || !e.cierraEn || typeof h !== "number" || h % (5 * MIN) !== 0 || h < ahora - MIN || h >= e.cierraEn) return no("Esa hora ya no se puede.");
    f.cita = { hora: h, de: p, van: { [p]: true } }; apunta(e, p, "cita", { acuerdo: x.id, propuso: true, va: true }); return { e };
  }
  if (x.a === "cita") {
    const c = e.acuerdos[x.id]?.cita; if (!c || typeof x.va !== "boolean" || c.van[p] === x.va) return { e: previo };
    c.van[p] = x.va; apunta(e, p, "cita", { acuerdo: x.id, propuso: false, va: x.va }); return { e };
  }
  // Darle un corazón al video de alguien más no cuesta nada.
  if (x.a === "gusta") {
    const y = deHoy(e).find((q) => q.id === x.id && q.de !== p && q.con !== p); if (!y) return no("Ese video ya no está.");
    if (y.gusta.includes(p)) return { e: previo };
    y.gusta.push(p); apunta(e, p, "gusta", { de: y.de }); return { e };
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
    case "arma": {
      const w = t.arma, f = Array.isArray(x.frases) ? x.frases : [];
      if (!w || j.tarea.estado !== "libre") return no("Eso ya está resuelto.");
      if (f.length < FRASES.min || f.length > FRASES.max || new Set(f).size !== f.length || f.some((i) => !Number.isInteger(i) || !w.frases[i])) return no(`Escoge de ${FRASES.min} a ${FRASES.max} frases.`);
      if (j.horas < HORAS_ESCRIBIR) return no(`Escribirlo toma ${HORAS_ESCRIBIR} horas y te quedan ${j.horas}.`);
      gastar(j, HORAS_ESCRIBIR); armado(e, p, f); return { e };
    }
    case "taller": {
      const w = guionDe(e).taller?.(p, e.dia), s = j.taller; if (!w || (s && s.n >= RONDAS)) return no("Ya terminaste por hoy.");
      if (!s) { if (j.horas < HORAS_TALLER) return no(`Eso toma ${HORAS_TALLER} horas y te quedan ${j.horas}.`); if (x.abre !== true) return no("Primero ábrelo."); gastar(j, HORAS_TALLER); j.taller = { n: 0, puntos: 0 }; return { e }; }
      const q = w.ronda(s.n); if (q.datos.t === "memoria" && !s.ya) { if (x.ya !== true) return no("Primero apréndete el pedido."); s.ya = true; delete s.antes; return { e }; }
      const c = q.revisa(x.r), intentos = s.pista === undefined ? 1 : 2; if (!c) return no("Falta algo en tu respuesta.");
      delete s.ya; delete s.antes;
      // La primera vez se le dice en qué fijarse; a la segunda se le explica y sigue.
      if (!c.bien && intentos === 1) { s.pista = c.pista; return { e }; }
      delete s.pista; s.puntos += c.bien ? (intentos === 1 ? 1 : 0.6) : 0; s.antes = { bien: c.bien, texto: q.porque }; s.n++;
      apunta(e, p, "taller", { cual: w.id, ronda: s.n, acerto: c.bien, intentos }); if (s.n >= RONDAS) termina(e, p, w); return { e };
    }
    case "visita": {
      const w = seAsoma(e, p), o = Number.isInteger(x.i) ? w?.opciones[x.i] : undefined; if (!w || !o || j.visita) return no("Ya se fue.");
      if (j.horas < o.horas) return no(`Eso toma ${o.horas === 1 ? "una hora" : `${o.horas} horas`} y te quedan ${j.horas}.`);
      if (o.horas) gastar(j, o.horas); aplicar(e, o.efecto, [p]); j.visita = { opcion: x.i, paso: o.paso }; apunta(e, p, "visita", { cual: w.id, opcion: x.i }); return { e };
    }
    case "asunto": {
      const g = guionDe(e), r = mueve(e, g.bandeja ?? [], g.dias, p, x); if ("error" in r) return no(r.error);
      if (r.horas) gastar(j, r.horas); if (r.efecto) aplicar(e, r.efecto, [p]); if (r.hecho) j.hechos.push({ texto: r.hecho, delicado: false });
      for (const [q, dato] of r.anota) apunta(e, q, "asunto", dato); if (r.avisa) avisar(e, r.avisa[0], j.apodo, r.avisa[1]); return { e };
    }
    case "ve": {
      const n = j.visto ?? 0; if (!guionDe(e).tiki || n >= TANDAS.length) return no("Ya viste todos los de hoy.");
      if (j.horas < HORA) return no("Ya no te quedan horas. Cuando entregues tu día, los ves sin que cuenten.");
      gastar(j, HORA); j.visto = n + 1;
      const c = cachan(e.semilla, p, e.dia, n, j.lugar === "oficina"); if (c) j.cacho = "espera";
      // Lo que Don Rubén no vio le toca contarlo a quien lo hizo. Para Redes es trabajo.
      else if (p !== "prensa") { const h = j.hechos.find((y) => y.texto === VIO[0]); if (h) h.texto = VIO[1]; else j.hechos.push({ texto: VIO[0], delicado: true }); }
      apunta(e, p, "ve", { tanda: n + 1, lugar: j.lugar, cacho: c }); return { e };
    }
    case "publica": {
      const red = guionDe(e).tiki, y = red && LISTA_QUES.includes(x.que) && cual(x.i) ? red.textos(p, e.dia)[x.que][x.i] : undefined; if (!red || !y) return no("Escoge qué vas a subir.");
      if (deHoy(e).some((q) => q.de === p)) return no("Hoy ya subiste uno.");
      if (j.horas < HORA) return no("Eso toma una hora y ya no te queda.");
      if (x.con !== undefined) { if (!otro(x.con)) return no("Elige con quién."); const err = vale(e, j, x.con, x.codigo); if (err) return mal(err); }
      gastar(j, HORA); const q = publica(e, red, { id: `${e.dia}-${p}`, dia: e.dia, de: p, ...(x.con ? { con: x.con } : {}), que: x.que, como: y.como, dice: y.texto });
      if (x.con) { const o = e.jugadores[x.con]!; j.equipo = tope(j.equipo + 2); o.equipo = tope(o.equipo + 2); e.animo = tope(e.animo + 1); }
      // Quien vio los videos y luego subió uno no se estaba distrayendo: estaba viendo qué funciona.
      j.hechos = [...j.hechos.filter((h) => !VIO.includes(h.texto)), { texto: "Subir un video a Tiki Taka", delicado: false }];
      apunta(e, p, "publica", { que: x.que, texto: y.como, moda: x.que === red.moda(e.dia), vio: j.visto ?? 0, con: !!x.con, vistas: q.vistas }); return { e };
    }
    case "comer": {
      if (j.comio) return no("Ya comiste con alguien hoy.");
      if (!otro(x.con)) return no("Elige con quién.");
      if (j.horas < COMIDA.horas) return no("Ya no te da tiempo de salir a comer.");
      const err = vale(e, j, x.con, x.codigo); if (err) return mal(err);
      const q = e.jugadores[x.con]!;
      gastar(j, COMIDA.horas); j.comio = true; j.equipo = tope(j.equipo + 5); q.equipo = tope(q.equipo + 5); e.animo = tope(e.animo + 1);
      e.gastos.push({ id: `${e.dia}-${p}`, dia: e.dia, de: p, con: x.con, monto: COMIDA.cuesta, estado: "espera" });
      // Entre taco y taco se sueltan las cosas: cada quien se lleva algo que el otro no ha dicho.
      const cuenta = (de: Puesto, a: Puesto) => { const s = losDeHoy(e).find((y) => y.sabes[de]); if (s) avisar(e, a, `Comiendo con ${nombre(e, de)}`, `Notaste que algo le preocupa de «${s.asunto}». Pregúntale qué es lo que no ha dicho.`); };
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
      // Lo del celular se contesta aparte, y solo cuando ya no hay otra pregunta en pantalla.
      if (j.ping !== "espera" && j.cacho === "espera" && Object.hasOwn(CACHADO, x.r)) {
        const r = x.r as Excusa, c = CACHADO[r]; j.cacho = r; j.jefe = tope(j.jefe + c.jefe); avisar(e, p, guionDe(e).jefe, c.dice); apunta(e, p, "cacho", { respuesta: r }); return { e };
      }
      if (j.ping !== "espera" || !Object.hasOwn(RESPUESTAS, x.r) || opcionesPing(e).every((r) => r !== x.r)) return no("Don Rubén ya se fue.");
      j.ping = x.r as Respuesta; apunta(e, p, "jefe", { respuesta: x.r, cierto: x.r !== "culpar" && (x.r !== "si" || j.tarea.estado === "hecha") });
      if (x.r === "si") j.jefe = tope(j.jefe + 3);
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
      if (esCambio(x.cambia)) {
        apunta(e, p, "reflexion", { cambia: x.cambia, ...(j.meta && esFue(x.fue) ? { dijo: j.meta.que, fue: x.fue } : {}) });
        if (x.cambia === "igual") delete j.meta; else j.meta = { que: x.cambia, dia: e.dia };
      }
      return { e: talVezCerrar(e, ahora) };
    }
    default: return no("No se entendió.");
  }
}
/** Acabó su minijuego, o se acabó el día a la mitad: cuenta lo que lleva. */
function termina(e: Semana, p: Puesto, w: Taller) { const j = e.jugadores[p]!; aplicar(e, w.gana(j.taller!.puntos / RONDAS), [p]); j.hechos.push({ texto: w.nombre, delicado: false }); }
const VIO = ["Ver Tiki Taka una hora", "Ver Tiki Taka dos horas"];
/** Alguien se asoma en cuanto terminó su pendiente o su minijuego: ni al llegar ni a media cuenta. */
const seAsoma = (e: Semana, p: Puesto) => { const j = e.jugadores[p]!; return j.lugar && (j.tarea.estado === "hecha" || (j.taller?.n ?? 0) >= RONDAS) ? guionDe(e).visita?.(p, e.dia, j.lugar === "casa") ?? null : null; };
export const distancia = (j: Pick<Jugador, "equipo">) => (j.equipo < 30 ? 2 : 1);
export const sinCasa = (j: Pick<Jugador, "jefe">) => j.jefe < 30;
export const opcionesPing = (e: Semana): Respuesta[] => (guionDe(e).pings[Math.max(0, e.dia - 1)].injusto ? ["mostrar", "callar", "culpar"] : ["si", "voy", "ayuda"]);
export const pidePermiso = (p: Puesto, o: Opcion) => p !== "finanzas" && (o.efecto.caja ?? 0) <= -PERMISO;
const nivel = (c: unknown): Nivel => { const n = Array.isArray(c) ? c.slice(0, 3).filter((x) => x === true).length : 0; return n >= 3 ? "bien" : n === 2 ? "regular" : "mal"; };

function escrito(e: Semana, p: Puesto, cumple: boolean[], reviso: "ia" | "yo") {
  const n = nivel(cumple), j = e.jugadores[p]!, t = turno(e, p).tarea, r = t.escribe!.niveles[n];
  aplicar(e, r.efecto, [p]); j.tarea = { estado: "hecha", opcion: null, paso: r.paso }; j.hechos.push({ texto: `Contestar a ${t.de}`, delicado: false });
  const c = Array.isArray(cumple) ? cumple : []; apunta(e, p, "correo", { uno: c[0] === true, dos: c[1] === true, tres: c[2] === true, reviso });
}
/** Cuántas frases lleva un correo armado. */
export const FRASES = { min: 3, max: 5 };
/** Armó su correo con frases ya escritas. Una frase que ofende o esconde baja todo un nivel. */
/** «Escribirle al banco», «Escribirles a nueve clientes», «Escribirle a Don Rubén». */
const escribirle = (de: string) => { const q = de.replace(/^(El|La|Los|Las|Un|Una|Nueve|Treinta) /, (x) => x.toLowerCase()); return `Escribirle${/^(los|las|nueve|treinta) /.test(q) ? "s" : ""} a ${q}`.replace(" a el ", " al "); };
function armado(e: Semana, p: Puesto, frases: number[]) {
  const j = e.jugadores[p]!, t = turno(e, p).tarea, w = t.arma!, tipos = frases.map((i) => w.frases[i][1]), trajo = [0, 1, 2].map((k) => tipos.includes(k as 0 | 1 | 2)), mal = tipos.includes("mal");
  const n = nivel(trajo), r = w.niveles[mal ? (n === "bien" ? "regular" : "mal") : n];
  aplicar(e, r.efecto, [p]); j.tarea = { estado: "hecha", opcion: null, paso: r.paso, trajo }; j.hechos.push({ texto: escribirle(t.de), delicado: false });
  apunta(e, p, "correo", { uno: trajo[0], dos: trajo[1], tres: trajo[2], reviso: "frases", mal, largo: frases.length });
}
/** Mandó su correo. Con `cumple` queda resuelto; sin él (la IA no contestó) lo revisa la propia persona. */
export function mandarEscrito(previo: Semana, p: Puesto, cumple: boolean[] | null): Paso {
  const j0 = previo.jugadores[p];
  if (previo.fase !== "abierto" || !j0?.lugar || j0.listo || j0.tarea.estado !== "libre" || !turno(previo, p).tarea.escribe) return { e: previo, error: "Eso ya está resuelto." };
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
  const e = structuredClone(previo), n: Semana["noche"] = [], g = guionDe(e);
  for (const p of LISTA_PUESTOS) {
    const j = e.jugadores[p], t = turno(e, p).tarea, k = (t.sin ?? [1, 2])[j?.lugar ? 1 : 0];
    if (j) { apunta(e, p, "dia", { llego: !!j.lugar, termino: j.tarea.estado === "hecha", entrego: j.listo }); j.racha = j.lugar && j.listo ? (j.racha ?? 0) + 1 : 0; }
    if (!j || j.tarea.estado !== "hecha") {
      // Si no vino nadie, el becario hace lo mínimo; si vino y no lo hizo, se nota.
      const w = t.escribe ?? t.arma, r = w ? w.niveles[j?.lugar ? "mal" : "regular"] : t.opciones![k];
      aplicar(e, r.efecto, j?.lugar ? [p] : []);
      if (j) { j.tarea = { estado: "hecha", opcion: null, paso: `${j.lugar ? "No lo terminaste. " : "No llegaste; lo cubrió el becario. "}${r.paso}` }; if (j.lugar) j.jefe = tope(j.jefe - 6); if (j.ping === "si") j.pendientes.push({ jefe: -8, texto: "Me dijiste que ya habías terminado. Fui a ver y no." }); }
    }
    const w = g.taller?.(p, e.dia), s = j?.taller;
    if (w && !j?.lugar) e.fuerza += AVANZA_BECARIO; else if (w && s?.n && s.n < RONDAS) termina(e, p, w);
    if (j) { if (!j.lugar) { j.jefe = tope(j.jefe - 8); j.equipo = tope(j.equipo - 4); } else if (!j.listo) { reportar(e, j, []); j.jefe = tope(j.jefe - 5); } if (j.ping === "espera" || j.cacho === "espera") j.jefe = tope(j.jefe - 4); }
  }
  for (const a of losDeHoy(e)) {
    const f = e.acuerdos[a.id];
    if (f.cerrado) continue;
    if (huerfano(e, a)) { const o = a.opciones[a.becario]; aplicar(e, o.efecto, []); f.opcion = a.becario; f.cerrado = { paso: `Lo resolvió el becario. ${o.paso}`, decidido: true, como: "becario" }; continue; }
    aplicar(e, a.nadie.efecto, []); f.cerrado = { paso: a.nadie.paso, decidido: false, como: "nadie" };
    for (const p of a.firman) if (e.jugadores[p]) e.jugadores[p]!.jefe = tope(e.jugadores[p]!.jefe - 4);
  }
  // A lo que venció hoy se le nota en la noche, sin decir de quién era.
  for (const x of vencidos(e, g.bandeja ?? [])) { aplicar(e, x.efecto, []); n.push({ texto: x.paso, ...(x.efecto.caja ? { monto: x.efecto.caja } : {}) }); apunta(e, x.de, "asunto", x.anota); }
  for (const x of e.gastos) if (x.estado === "espera" && x.dia === e.dia) { x.estado = "si"; e.caja -= x.monto; n.push({ texto: `Comida de ${nombre(e, x.de)} y ${nombre(e, x.con)}: nadie la revisó`, monto: -x.monto }); }
  g.noche(e, n);
  e.noche = n; e.cierraEn = null;
  e.fase = e.dia >= g.dias ? "final" : "noche";
  e.abreEn = e.ritmo === "real" && e.fase === "noche" ? toca(e, ahora) : null; delete e.luego;
  return e;
}

// ── Lo que ve cada quien ────────────────────────────────────────────────────
/** Orden de las opciones en pantalla: siempre el mismo para todos y sin pista de cuál es cuál. */
const barajar = (clave: string) => { let h = 7; for (const c of clave) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; const o = [0, 1, 2]; for (let i = 2; i > 0; i--) { h = Math.imul(h ^ (h >>> 13), 2246822519) >>> 0; const k = h % (i + 1); [o[i], o[k]] = [o[k], o[i]]; } return o; };

/** El minijuego como se ve: solo la ronda que toca y nunca la respuesta. */
function verTaller(e: Semana, p: Puesto) {
  const g = guionDe(e), j = e.jugadores[p]!, w = e.dia ? g.taller?.(p, e.dia) : undefined, s = j.taller; if (!w || !j.lugar) return null;
  // El pedido de memoria: primero lo oye y después llena la nota, pero nunca las dos cosas juntas.
  const van = s && s.n < RONDAS ? w.ronda(s.n).datos : null, datos: Datos | null = van?.t === "memoria" ? (s!.ya ? { ...van, dice: null } : { ...van, campos: null }) : van, de = g.pedido?.(e).de ?? 0;
  return {
    nombre: w.nombre, hace: w.hace, horas: HORAS_TALLER, rondas: RONDAS, van: s ? s.n : null, puntos: s?.puntos ?? 0, pista: s?.pista ?? null, antes: s?.antes ?? null, datos,
    /** Cuántas piezas del pedido deja listas: las que puede dejar o, si ya acabó, las que dejó. */
    piezas: Math.round(de * AVANZA * (s && s.n >= RONDAS ? s.puntos / RONDAS : 1) / 100), paso: s && s.n >= RONDAS ? w.paso(s.puntos / RONDAS) : null,
  };
}
function verVisita(e: Semana, p: Puesto) {
  const w = e.dia ? seAsoma(e, p) : null, ya = e.jugadores[p]!.visita; if (!w || (!ya && e.fase !== "abierto")) return null;
  return { de: w.de, dice: w.dice, sabes: w.sabes ?? null, opciones: ya ? [] : revuelve(dado(e.semilla, `visita ${p}${e.dia}`), w.opciones.map((o, i) => ({ i, texto: o.texto, horas: o.horas }))), dijiste: ya ? w.opciones[ya.opcion].texto : null, paso: ya?.paso ?? null };
}

/** Tiki Taka como lo ve cada quien: solo los videos que ya vio, y sin decir cuál texto conviene. */
function verTiki(e: Semana, p: Puesto) {
  const red = guionDe(e).tiki, j = e.jugadores[p]!, abierto = e.fase === "abierto", final = e.fase === "final"; if (!red || !e.dia || (abierto && !j.lugar)) return null;
  const libre = !abierto || j.listo, vio = libre ? TANDAS.length : j.visto ?? 0, trabaja = abierto && !j.listo, subio = deHoy(e).some((x) => x.de === p);
  const suyos = (e.tiki?.posts ?? []).filter((x) => final || x.dia >= e.dia - 1).sort((a, b) => (final ? 0 : b.dia - a.dia) || b.vistas - a.vistas).slice(0, 10);
  return {
    cuenta: red.cuenta, seguidores: seguidores(e), videos: red.videos(e.dia, e.banderas).slice(0, TANDAS.slice(0, vio).reduce((s, n) => s + n, 0)),
    /** Cuántos trae la siguiente tanda; null si ya no hay o si ya no cuesta. */
    siguen: TANDAS[vio] ?? null, horas: HORA, libre, trabajo: p === "prensa",
    suyos: suyos.map((x) => { const { dibujo, mueve, coments } = red.pinta(x); return { id: x.id, dia: x.dia, hoy: x.dia === e.dia, de: nombre(e, x.de), con: x.con ? nombre(e, x.con) : null, mio: x.de === p || x.con === p, que: QUES[x.que], dice: x.dice, dibujo, mueve, vistas: x.vistas, listo: !!x.listo, corazones: x.gusta.length, leDi: x.gusta.includes(p), coments: x.listo ? coments : null }; }),
    subio, arma: trabaja && !subio ? { opciones: LISTA_QUES.map((k) => ({ que: k, nombre: QUES[k], textos: red.textos(p, e.dia)[k].map((t) => t.texto) })), reto: red.reto(p, e.dia) } : null,
  };
}

export function vista(e: Semana, p: Puesto, ahora = 0) {
  const g = guionDe(e), j = e.jugadores[p]!, d = Math.max(0, e.dia - 1), hoy = e.dia ? g.turnos[p][d] : null, t = hoy?.tarea, final = e.fase === "final";
  return {
    club: e.club, tipo: g.tipo, barras: g.barras, dias: g.dias, periodico: g.diario, ultimo: g.ultimo, cuadro: g.cuadro ?? null, cargo: g.puestos[p].nombre, ritmo: e.ritmo, dia: e.dia, fase: e.fase, cierraEn: e.cierraEn, abreEn: e.abreEn, dura: e.horario.dura, pospuesto: !!e.pospuesto,
    /** Las sesiones que faltan, para apuntarlas en su calendario. */
    faltan: e.abreEn ? sesiones(e.horario, e.abreEn, porJugar(e)) : [],
    /** De cuántos en cuántos minutos se puede poner una cita, y si vale la pena apuntarla. */
    citas: { cada: (e.dura ?? 0) > LARGO ? 15 : 10, apunta: (e.dura ?? 0) > LARGO }, caja: e.caja, aficion: e.aficion, animo: e.animo, confianza: e.confianza, antes: e.alAbrir,
    /** Cuánto va del pedido grande y cuánto llevaba cuando abrió el día. */
    pedido: g.pedido ? { ...g.pedido(e), antes: g.pedido({ ...e, fuerza: e.alAbrir.fuerza ?? e.fuerza }).van } : null,
    yo: { puesto: p, apodo: j.apodo, jefe: j.jefe, equipo: j.equipo, firma: j.firma, lugar: j.lugar, horas: j.horas, listo: j.listo, comio: j.comio, ayudo: j.ayudo, sinCasa: sinCasa(j), distancia: distancia(j), hechos: j.hechos, avisos: j.avisos.filter((a) => a.dia === e.dia), racha: j.racha ?? 0, calla: !!e.dia && j.calla === e.dia, aparatos: 1 + (j.otras?.length ?? 0),
      /** Lo que dijo la última vez que cambiaría. */
      meta: j.meta && j.meta.dia < e.dia ? j.meta.que : null },
    /** Los mensajes que le dejó Don Rubén antes de que llegara hoy. */
    buscado: mensajes(e, p, ahora), saludo: ((h) => (h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches"))(new Date(ahora - MX).getUTCHours()),
    ping: j.ping === "espera" && !j.listo && e.fase === "abierto" ? { texto: (j.lugar === "casa" && g.pings[d].casa) || g.pings[d].texto, opciones: opcionesPing(e).map((r): { r: Respuesta | Excusa; texto: string } => ({ r, texto: RESPUESTAS[r] })) }
      : j.cacho === "espera" && g.tiki && !j.listo && e.fase === "abierto" ? { texto: g.tiki.cachado(p, e.dia), opciones: (Object.keys(CACHADO) as Excusa[]).map((r) => ({ r, texto: CACHADO[r].texto })) } : null,
    diario: e.diario.at(-1) ?? null,
    notas: hoy && j.lugar ? hoy.notas.filter((n) => (!n.si || tiene(e, n.si)) && (!n.oficina || j.lugar === "oficina")).map((n) => ({ de: n.de, texto: n.texto, oficina: !!n.oficina })) : [],
    // En la noche también la ve quien no llegó: así sabe qué hizo el becario en su lugar.
    tarea: t && (j.lugar || e.fase !== "abierto") ? { de: t.de, asunto: t.asunto, cuerpo: t.cuerpo, estado: j.tarea.estado, paso: j.tarea.paso, elegida: j.tarea.opcion, horas: HORAS_ESCRIBIR,
      opciones: t.opciones ? barajar(`${p}${e.dia}`).map((i) => ({ i, texto: t.opciones![i].texto, horas: t.opciones![i].horas, permiso: pidePermiso(p, t.opciones![i]) })) : null,
      escribe: t.escribe ? { pide: t.escribe.pide, trae: j.tarea.estado === "revisar" ? t.escribe.trae : null } : null,
      // Las frases van revueltas y sin decir cuál sirve. Lo que hacía falta se ve después de mandarlo.
      arma: t.arma ? { pide: t.arma.pide, ...FRASES, frases: revuelve(dado(e.semilla, `${p}${e.dia}`), t.arma.frases.map((_, i) => i)).map((i) => ({ i, texto: t.arma!.frases[i][0] })), faltaba: j.tarea.trajo ? t.arma.trae.map((texto, i) => ({ texto, si: j.tarea.trajo![i] })) : null } : null } : null,
    taller: verTaller(e, p), visita: verVisita(e, p), tiki: verTiki(e, p),
    // En la noche, solo los que se cerraron hoy.
    pendientes: g.bandeja && e.dia && (e.fase === "noche" || (j.lugar && e.fase === "abierto")) ? verPendientes(e, g.bandeja, g.dias, p, (q) => nombre(e, q)).filter((x) => x.fin || e.fase === "abierto") : null,
    // Con dos juntas el mismo día, la suya va primero.
    acuerdos: losDeHoy(e).filter((a) => e.fase !== "abierto" || !huerfano(e, a)).sort((a, b) => +b.firman.includes(p) - +a.firman.includes(p)).map((a) => { const f = e.acuerdos[a.id]; return {
      id: a.id, asunto: a.asunto, cuerpo: a.cuerpo, mio: a.firman.includes(p), sabes: j.lugar ? a.sabes[p] ?? null : null, opciones: a.opciones.map((o) => o.texto), opcion: f.opcion, minimo: a.minimo ?? null,
      solo: a.firman.includes(p) && e.fase === "abierto" && solo(e, p, ahora), sala: f.sala && !f.cerrado ? { dentro: f.sala.gente.includes(p), gente: f.sala.gente.map((q) => nombre(e, q)), empezo: !!f.sala.inicio } : null,
      cita: f.cita && !f.cerrado ? { hora: f.cita.hora, de: nombre(e, f.cita.de), mia: f.cita.van[p] ?? null, van: LISTA_PUESTOS.filter((q) => f.cita!.van[q]).map((q) => nombre(e, q)), no: LISTA_PUESTOS.filter((q) => f.cita!.van[q] === false).map((q) => nombre(e, q)) } : null,
      firman: a.firman.map((q) => ({ puesto: q, nombre: nombre(e, q), forma: f.firmas[q] ?? null, lugar: e.jugadores[q]?.lugar ?? null, vacante: !e.jugadores[q] })), cerrado: f.cerrado, junta: f.junta }; }),
    equipo: LISTA_PUESTOS.filter((q) => q !== p).map((q) => { const o = e.jugadores[q]; return { puesto: q, cargo: g.puestos[q].nombre, apodo: o?.apodo ?? null, lugar: o?.lugar ?? null, listo: !!o?.listo }; }),
    // Lo que se le debe al banco solo lo ve Finanzas: si no lo dice, nadie más se entera.
    finanzas: p === "finanzas" && e.dia && j.lugar ? { debe: e.deuda, compromisos: g.compromisos(e), permisos: jugadores(e).filter(([, q]) => q.tarea.estado === "permiso").map(([k, q]) => { const o = g.turnos[k][d].tarea.opciones![q.tarea.opcion!]; return { de: k, nombre: q.apodo, texto: o.texto, monto: -(o.efecto.caja ?? 0) }; }), gastos: e.gastos.filter((x) => x.estado === "espera").map((x) => ({ id: x.id, de: nombre(e, x.de), con: nombre(e, x.con), monto: x.monto })) } : null,
    noche: e.fase === "noche" || final ? e.noche : [],
    final: final ? cierreSemana(e) : null,
  };
}
export type Vista = ReturnType<typeof vista>;

const mejorVideo = (e: Semana) => { const x = [...(e.tiki?.posts ?? [])].sort((a, b) => b.vistas - a.vistas); return x[0] ? { videos: x.length, vistas: x.reduce((s, y) => s + y.vistas, 0), seguidores: seguidores(e), dice: x[0].dice, de: [x[0].de, x[0].con].flatMap((q) => (q ? [nombre(e, q)] : [])), mejor: x[0].vistas } : null; };
/** Al terminar se cuenta todo lo que sabía cada puesto. Nunca qué le dijo cada quien a Don Rubén: eso no se le enseña al equipo. */
export function cierreSemana(e: Semana) {
  const g = guionDe(e), c = g.cierre(e), neto = e.caja - e.deuda;
  const juntas = Object.values(e.acuerdos).flatMap((f) => (f.junta ? [f.junta] : [])), decididos = Object.values(e.acuerdos).filter((f) => f.cerrado?.decidido && !delBecario(f)).length;
  return {
    titulo: c.titulo, partido: c.partido, pedido: c.pedido, cuentos: c.cuentos, gente: e.gente, neto, tiki: mejorVideo(e),
    decididos, total: g.acuerdos.filter((a) => !delBecario(e.acuerdos[a.id])).length, juntas: juntas.length, deFrente: juntas.filter((x) => x.deFrente).length, minutos: juntas.reduce((s, x) => s + x.minutos, 0),
    secretos: LISTA_PUESTOS.map((k) => ({ puesto: k, nombre: nombre(e, k), texto: c.secretos[k] })),
    acuerdos: g.acuerdos.map((a) => { const f = e.acuerdos[a.id]; return { dia: a.dia, asunto: a.asunto, eligio: f?.opcion !== null && f?.cerrado?.decidido ? a.opciones[f.opcion!].texto : a.nadie.texto, paso: f?.cerrado?.paso ?? "", sabian: Object.entries(a.sabes).map(([k, s]) => ({ nombre: nombre(e, k as Puesto), texto: s! })) }; }),
  };
}
/** Lo que ve quien guía: quién llegó y qué falta. Sin secretos ni mentiras, para que no los suelte sin querer. */
export const vistaGuia = (e: Semana, g = guionDe(e)) => ({
  club: e.club, tipo: g.tipo, que: e.empresa ? deQueTrata(e.empresa) : "", cuadro: g.cuadro ?? null, pedido: g.pedido?.(e) ?? null, barras: g.barras, dias: g.dias, nivel: e.nivel, edicion: { suya: e.edicion ?? 1, hoy: EDICION[g.tipo] }, ritmo: e.ritmo, horario: e.horario, faltan: e.abreEn ? sesiones(e.horario, e.abreEn, porJugar(e)) : [],
  /** Cuándo es la siguiente, si el día está abierto. */
  sigue: e.fase === "abierto" && e.ritmo === "real" && e.dia < g.dias ? toca(e, 0) : null, pospuesto: !!e.pospuesto, dia: e.dia, fase: e.fase, cierraEn: e.cierraEn, abreEn: e.abreEn, caja: e.caja, aficion: e.aficion, animo: e.animo, confianza: e.confianza,
  puestos: LISTA_PUESTOS.map((p) => { const j = e.jugadores[p]; return { puesto: p, cargo: g.puestos[p].nombre, apodo: j?.apodo ?? null, dentro: !!j?.llave, otra: !!j?.otra, lugar: j?.lugar ?? null, tarea: j?.tarea.estado === "hecha", listo: !!j?.listo }; }),
  acuerdos: losDeHoy(e).filter((a) => !huerfano(e, a)).map((a) => { const f = e.acuerdos[a.id]; return { asunto: a.asunto, cerrado: !!f.cerrado, llevan: a.firman.filter((q) => e.jugadores[q]).map((q) => nombre(e, q)), sala: f.sala && !f.cerrado ? { gente: f.sala.gente.map((q) => nombre(e, q)), inicio: f.sala.inicio } : null }; }),
  alertas: e.alertas.map((x) => ({ nombre: nombre(e, x.puesto), dia: x.dia, clase: x.clase, hora: x.hora })),
});
export type VistaGuia = ReturnType<typeof vistaGuia>;
