/**
 * Academia · lo que comparten las historias de quince días, sea un taller o una distribuidora: cómo se cobra hoy lo que se decidió antes,
 * qué pasa con lo que nadie decidió, cuánto dura el enojo, quién cubre lo que no alcanza y cómo se revuelven las opciones. Puro.
 * Cambiar un número aquí cambia las dos historias: hay que subirles la edición (`EDICION`, en `guion.ts`).
 */
import { dado, revuelve, tope } from "./azar";
import type { Acuerdo, Dia, Efecto, LineaNoche } from "./guion";
import type { Pago } from "./juegos-textos";
import type { Semana } from "./semana";

/** Cuánto se le pasa cada noche a quien pensaba algo de ti. */
const SE_PASA = 0.18;
export const DIAS = 15;
export type Mueve = (texto: string, monto: number) => void;
export const tiene = (e: Semana, b: string) => e.banderas.includes(b);
export const mueveCaja = (e: Semana, n: LineaNoche[]): Mueve => (texto, monto) => { e.caja += monto; n.push({ texto, monto }); };

/** Algo que se decidió antes y hoy se cobra. `si`: hace falta todo eso; `no`: con eso ya no pasa. */
export type Cuenta = { dia: number; si: readonly string[]; no?: readonly string[]; texto: string; x: Pick<Efecto, "caja" | "aficion" | "animo" | "confianza" | "fuerza"> };
export const cuenta = (dia: number, si: string, texto: string, x: Cuenta["x"], no?: string): Cuenta => ({ dia, si: si.split(" "), texto, x, ...(no ? { no: no.split(" ") } : {}) });
export function cobraHoy(e: Semana, n: LineaNoche[], cuentas: readonly Cuenta[], mueve: Mueve) {
  for (const c of cuentas) {
    if (c.dia !== e.dia || !c.si.every((b) => tiene(e, b)) || c.no?.some((b) => tiene(e, b))) continue;
    if (c.x.caja) mueve(c.texto, c.x.caja); else n.push({ texto: c.texto });
    for (const k of ["aficion", "animo", "confianza"] as const) e[k] = tope(e[k] + (c.x[k] ?? 0));
    e.fuerza += c.x.fuerza ?? 0;
  }
  e.fuerza = Math.max(0, Math.min(100, e.fuerza));
}

/** Lo que nadie se juntó a decidir le cuesta a todos: quien iba a hacerlo no sabe qué hacer y espera. */
export function nadieDecidio(e: Semana, n: LineaNoche[], acuerdos: readonly Acuerdo[], quien: string) {
  for (const a of acuerdos) if (a.dia === e.dia && e.acuerdos[a.id]?.cerrado?.como === "nadie") { e.fuerza -= 3; e.confianza = tope(e.confianza - 1); n.push({ texto: `Nadie decidió «${a.asunto}». ${quien} se quedó esperando` }); }
}

/** Lo que avanza solo el pedido en un día: con el ánimo abajo la gente va despacio, y la primera semana casi nada. Lo demás lo ponen los minijuegos de cada quien. */
export const avance = (e: Semana) => (e.dia <= 5 ? 1.2 : 3.3) * (0.6 + e.animo / 125);

/** El entusiasmo y el enojo se van pasando solos. Lo que piensan de ti también: en tres semanas nadie vive de lo que hizo el primer lunes. */
export function seVaPasando(e: Semana) {
  if (e.dia >= DIAS) return;
  e.animo = tope(e.animo + (50 - e.animo) * 0.08);
  for (const j of Object.values(e.jugadores)) { j.jefe = tope(j.jefe + (50 - j.jefe) * SE_PASA); j.equipo = tope(j.equipo + (50 - j.equipo) * SE_PASA); }
}

/** Si no alcanzó, lo cubre el banco y cobra. */
export function cubreElBanco(e: Semana, n: LineaNoche[]) {
  if (e.caja < 0) { const falta = -e.caja; e.deuda += Math.round(falta * (tiene(e, "credito") ? 1.05 : 1.1)); e.caja = 0; e.confianza = tope(e.confianza - 2); n.push({ texto: `No alcanzó: lo cubrió el banco y cobra ${tiene(e, "credito") ? 5 : 10}%`, monto: falta }); }
  e.deuda = Math.round(e.deuda);
}

/**
 * Los textos están escritos en orden: primero lo que cuesta y al final lo fácil. Aquí se revuelven, distinto en cada partida: ni en la
 * pantalla ni en lo que viaja al navegador puede estar siempre en el mismo lugar la opción que conviene, a quién le duele o la frase que sirve.
 */
export const tres = <T,>(x: readonly [T, T, T], o: readonly number[]) => o.map((i) => x[i]) as [T, T, T];
export function acuerdoRevuelto(semilla: number, a: Acuerdo): Acuerdo {
  const az = dado(semilla, `opciones ${a.id}`), o = revuelve(az, [0, 1, 2]), q = revuelve(az, [0, 1, 2, 3]);
  return { ...a, opciones: tres(a.opciones, o), becario: o.indexOf(a.becario) as 0 | 1 | 2, duele: { quienes: q.map((i) => a.duele.quienes[i]) as [string, string, string, string], por: tres(a.duele.por, o).map((p): Pago => ({ ...p, a: p.a.map((i) => q.indexOf(i)) })) as [Pago, Pago, Pago] } };
}
export function diaRevuelto(semilla: number, clave: string, d: Dia): Dia {
  const t = d.tarea, o = revuelve(dado(semilla, `tarea ${clave}`), [0, 1, 2]);
  if (t.opciones) return { ...d, tarea: { ...t, opciones: tres(t.opciones, o), sin: [o.indexOf(1), o.indexOf(2)] } };
  return t.arma ? { ...d, tarea: { ...t, arma: { ...t.arma, frases: revuelve(dado(semilla, `frases ${clave}`), t.arma.frases) } } } : d;
}
