/**
 * Academia · cuándo se juega. Cada día del juego es una sesión de verdad: a qué hora empieza, cuánto dura, qué días de la semana y
 * cada cuántos. Quien guía lo escoge al crear la partida y lo cambia cuando quiera. Puro y sin secretos: lo usa también el navegador.
 */
import { DIA_MS, MX, medianoche } from "./dias";

const MIN = 60_000;
/** `empieza` y `dura` van en minutos. `dias`: en cuáles se vale jugar (0 = domingo). `cada`: cuántos días de calendario entre una sesión y la siguiente. */
export type Horario = { empieza: number; dura: number; dias: number[]; cada: number };
/** Con qué horario sale cada nivel. De fábrica, una hora y media, de 2:00 a 3:30; el nivel 3 es una vez por semana. */
export const NIVELES = {
  1: { nombre: "Jugar", horario: { empieza: 14 * 60, dura: 90, dias: [1, 2, 3, 4, 5], cada: 1 } },
  2: { nombre: "Aprender haciendo", horario: { empieza: 14 * 60, dura: 90, dias: [1, 2, 3, 4, 5], cada: 1 } },
  3: { nombre: "Profesional", horario: { empieza: 14 * 60, dura: 90, dias: [1, 2, 3, 4, 5], cada: 7 } },
} as const satisfies Record<number, { nombre: string; horario: Readonly<{ empieza: number; dura: number; dias: readonly number[]; cada: number }> }>;
export type NumNivel = keyof typeof NIVELES;
export const horarioDe = (n: NumNivel): Horario => ({ ...NIVELES[n].horario, dias: [...NIVELES[n].horario.dias] });
/** Una junta toma al menos quince minutos: con menos de 45 no cabe el día. Y nadie juega antes de las 7 ni después de las 10 de la noche. */
export const LIMITES = { dura: [45, 15 * 60], abre: 7 * 60, cierra: 22 * 60, cada: 14 } as const;

/** Lo que llega del panel, ya revisado. */
export function leerHorario(x: unknown): { h: Horario; error?: undefined } | { h?: undefined; error: string } {
  const y = (x && typeof x === "object" ? x : {}) as Record<string, unknown>, n = (v: unknown) => (typeof v === "number" && Number.isInteger(v) ? v : NaN);
  const empieza = n(y.empieza), dura = n(y.dura), cada = n(y.cada), dias = Array.isArray(y.dias) ? [0, 1, 2, 3, 4, 5, 6].filter((d) => (y.dias as unknown[]).includes(d)) : [];
  if (!dias.length) return { error: "Escoge al menos un día de la semana." };
  if (!(dura >= LIMITES.dura[0] && dura <= LIMITES.dura[1])) return { error: "Cada sesión dura entre 45 minutos y 15 horas." };
  if (!(empieza >= LIMITES.abre && empieza + dura <= LIMITES.cierra)) return { error: "Las sesiones van de 7 de la mañana a 10 de la noche." };
  if (!(cada >= 1 && cada <= LIMITES.cada)) return { error: "Escoge cada cuántos días se juega." };
  return { h: { empieza, dura, dias, cada } };
}

const diaDe = (t: number) => new Date(t - MX).getUTCDay();
/** El primer día permitido desde `m` (medianoche), a la hora de empezar. */
function cae(h: Horario, m: number): number { while (!h.dias.includes(diaDe(m))) m += DIA_MS; return m + h.empieza * MIN; }
/** La sesión que sigue después de la que se jugó el día de `t`. */
export const siguiente = (h: Horario, t: number) => cae(h, medianoche(t) + h.cada * DIA_MS);
/** En qué días se puede empezar o seguir: los próximos `n` permitidos, incluido hoy si todavía no da la hora. */
export function posibles(h: Horario, ahora: number, n = 30): number[] {
  const o: number[] = []; for (let m = medianoche(ahora); o.length < n; ) { const t = cae(h, m); if (t > ahora) o.push(t); m = medianoche(t) + DIA_MS; } return o;
}
/** Con cuál se empieza si nadie escoge: el próximo lunes, para que los días del juego caigan en los de verdad. */
export const sugerida = (h: Horario, ahora: number) => { const o = posibles(h, ahora); return o.find((t) => diaDe(t) === 1) ?? o[0]; };
/** Las siguientes `n` sesiones, contando desde `primera`. */
export function sesiones(h: Horario, primera: number, n: number): number[] { const o: number[] = []; for (let t = primera; o.length < n; t = siguiente(h, t)) o.push(t); return o; }

const enMx = (t: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", ...o }).format(t);
/** «2:00 p.m.» */
export const hora = (t: number) => enMx(t, { hour: "numeric", minute: "2-digit" });
/** «lunes 4 de enero» */
export const fecha = (t: number) => enMx(t, { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
/** «de 2:00 a 3:30 p.m.» */
export function franja(desde: number, dura: number): string {
  const a = hora(desde), b = hora(desde + dura * MIN), m = a.slice(a.indexOf(" ")); return `de ${b.endsWith(m) ? a.slice(0, -m.length) : a} a ${b}`;
}
/** «hora y media», «2 horas», «45 minutos» */
export function rato(min: number): string {
  const h = Math.floor(min / 60), m = Math.round(min % 60), horas = h === 1 ? "una hora" : `${h} horas`;
  return !h ? `${m} minutos` : !m ? horas : m === 30 ? (h === 1 ? "hora y media" : `${h} horas y media`) : `${horas} y ${m} minutos`;
}
