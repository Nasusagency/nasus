/**
 * Academia · «El club»: reglas del juego, puras (sin red, sin base, sin IA). Un equipo de chavos dirige un club inventado
 * que va en último lugar durante seis jornadas. La portada es el futbol; adentro hay una empresa: proveedores, nómina,
 * inventario, facturas y correos. El dinero, los marcadores y las consecuencias los calcula el código, nunca la IA.
 */
import { azar, tope, type Dado } from "./azar";
import { CORREOS, RANURAS, type EfectoClub } from "./futbol-historia";
import { TANDAS, cuenta, mesa, type Base, type Renglon, type Sorpresa } from "./mesa";
import { pesos } from "./puestos";

export * from "./puestos";
export { nivelDe, oficios } from "./mesa";
export type { Anotacion, Corte, CorreoExtra, Fase, Medidas, Nivel, Renglon } from "./mesa";
export const JORNADAS = TANDAS;
export const CUPO = 3000;
export const ESTADIO = 8000;
export const BOLETOS = [
  { precio: 40, nombre: "Barato", factor: 1.25, aficion: 4 },
  { precio: 80, nombre: "Normal", factor: 1, aficion: 0 },
  { precio: 120, nombre: "Caro", factor: 0.62, aficion: -5 },
] as const;
export const TACTICAS = {
  defensiva: { nombre: "Defender", dice: "Pocos goles de los dos lados", factor: 0.72 },
  equilibrada: { nombre: "Equilibrada", dice: "Sin arriesgar de más", factor: 1 },
  ofensiva: { nombre: "Al ataque", dice: "Muchos goles, para bien o para mal", factor: 1.3 },
} as const;
export type Tactica = keyof typeof TACTICAS;

/** Todos inventados: nunca equipos, jugadores ni marcas reales. */
export const CALENDARIO = [
  { rival: "Real Mezquite", nivel: 46, casa: true },
  { rival: "Deportivo Volcán", nivel: 51, casa: false },
  { rival: "Faro FC", nivel: 49, casa: true },
  { rival: "Club Relámpago", nivel: 55, casa: false },
  { rival: "Atlético Barranca", nivel: 53, casa: true },
  { rival: "Unión Cantera", nivel: 50, casa: true },
] as const;
const LIGA_INICIAL: [string, number][] = [["Club Relámpago", 17], ["Atlético Barranca", 15], ["Deportivo Volcán", 13], ["Unión Cantera", 11], ["Faro FC", 10], ["Real Mezquite", 8], ["Sporting Nopal", 8]];
export const NUESTRO = "nosotros";

export type Gol = { minuto: number; nuestro: boolean };
export type Partido = { rival: string; casa: boolean; nuestros: number; suyos: number; goles: Gol[] };
export type Estado = Base & {
  /** Lo que cuesta cada viaje. */
  viaje: number;
  liga: { nombre: string; puntos: number; dif: number }[];
  partido: Partido | null;
};

function poisson(e: Dado, media: number): number {
  const l = Math.exp(-media);
  let k = 0, p = azar(e);
  while (p > l && k < 7) { k++; p *= azar(e); }
  return k;
}

export const SORPRESAS = [
  { id: "lluvia", nombre: "Tormenta en el estadio", paso: "Se inundó la cancha y hubo que rentar bombas de agua.", efecto: { caja: -9_000, animo: -2 } },
  { id: "donativo", nombre: "Aparece un socio viejo", paso: "Un socio de hace 30 años donó dinero «para que no se muera el club».", efecto: { caja: 15_000, aficion: 3 } },
  { id: "robo", nombre: "Se perdieron los balones", paso: "Nadie anotó quién tenía la llave de la bodega. Hay que comprar balones nuevos.", efecto: { caja: -6_000, confianza: -3 } },
] as const satisfies readonly Sorpresa[];

/** Lo que es igual en todos los juegos de mesa vive en `mesa.ts`; aquí, la cancha, la liga y la taquilla. */
export const CLUB = mesa<Estado, EfectoClub>({
  correos: CORREOS, ranuras: RANURAS, sorpresas: SORPRESAS, nombre: "Barrio Norte FC",
  empieza: () => ({
    caja: 120_000, aficion: 45, animo: 45, confianza: 50, nomina: 65_000, ingreso: 0, viaje: 14_000,
    liga: [...LIGA_INICIAL.map(([nombre, puntos]) => ({ nombre, puntos, dif: 0 })), { nombre: NUESTRO, puntos: 6, dif: 0 }], partido: null,
  }),
  aplica: (e, x) => { if (x.viaje !== undefined) e.viaje = x.viaje; },
  limpia: (e) => { e.partido = null; },
  sano: (e) => e.liga?.length === 8 && (e.fase !== "partido" && e.fase !== "corte" || !!e.partido),
});
export const { correo, correosDe, elegir, contestar, agregarExtra, cerrarExtra, lanzarSorpresa, aPrevia, verCorte, siguiente, nueva: nuevaPartida, leer: leerPartida } = CLUB;

/** Gente que llega al estadio: depende de la afición y del precio, y nunca pasa del cupo. El último partido jala más. */
export const asistencia = (aficion: number, factor: number, ultimo = false) => Math.min(CUPO, Math.round((CUPO * aficion / 100) * factor * (ultimo ? 1.3 : 0.75) / 10) * 10);

export function jugar(previo: Estado, p: { boleto: number; tactica: Tactica }): Estado {
  if (previo.fase !== "previa") return previo;
  const e = structuredClone(previo), cal = CALENDARIO[e.jornada - 1], t = TACTICAS[p.tactica] ?? TACTICAS.equilibrada;
  const b = BOLETOS.find((x) => x.precio === p.boleto) ?? BOLETOS[1];
  const mia = 49 + (e.animo - 50) * 0.3 + e.fuerza + e.fuerzaHoy + (cal.casa ? 4 + (e.aficion - 50) * 0.08 : -2);
  const brecha = (mia - cal.nivel) / 26;
  const nuestros = poisson(e, 1.3 * Math.exp(brecha) * t.factor), suyos = poisson(e, 1.3 * Math.exp(-brecha) * t.factor);
  const usados = new Set<number>();
  const minuto = () => { let m = 0; do m = 2 + Math.floor(azar(e) * 88); while (usados.has(m)); usados.add(m); return m; };
  const goles = [...Array.from({ length: nuestros }, () => ({ minuto: minuto(), nuestro: true })), ...Array.from({ length: suyos }, () => ({ minuto: minuto(), nuestro: false }))].sort((x, y) => x.minuto - y.minuto);
  e.partido = { rival: cal.rival, casa: cal.casa, nuestros, suyos, goles };

  // La liga: nuestro partido y tres más.
  const anotar = (nombre: string, a: number, c: number) => { const q = e.liga.find((x) => x.nombre === nombre); if (q) { q.puntos += a > c ? 3 : a === c ? 1 : 0; q.dif += a - c; } };
  anotar(NUESTRO, nuestros, suyos); anotar(cal.rival, suyos, nuestros);
  const otros = e.liga.map((x) => x.nombre).filter((x) => x !== NUESTRO && x !== cal.rival);
  for (let i = otros.length - 1; i > 0; i--) { const j = Math.floor(azar(e) * (i + 1)); [otros[i], otros[j]] = [otros[j], otros[i]]; }
  for (let i = 0; i + 1 < otros.length; i += 2) { const g1 = poisson(e, 1.2), g2 = poisson(e, 1.2); anotar(otros[i], g1, g2); anotar(otros[i + 1], g2, g1); }

  // El corte: cada peso con su nombre.
  const gano = nuestros > suyos, r: Renglon[] = [];
  const gente = cal.casa ? asistencia(e.aficion, b.factor, e.jornada === JORNADAS) : null;
  if (gente !== null) r.push([`Taquilla: ${gente.toLocaleString("es-MX")} personas × ${pesos(b.precio)}`, gente * b.precio]);
  if (e.ingreso) r.push(["Patrocinios", e.ingreso]);
  r.push(["Nómina: jugadores y personal", -e.nomina]);
  r.push(cal.casa ? ["Abrir el estadio: luz, limpieza y seguridad", -ESTADIO] : ["Camión para viajar", -e.viaje]);
  if (e.banderas.includes("abonos") && e.jornada <= 3 && e.jornada > 1) r.push(["Abono a la lavandería", -6_000]);
  if (e.banderas.includes("bono") && gano) r.push(["Bono por ganar", -5_000]);
  if (e.jornada === JORNADAS && gente !== null && e.banderas.includes("reparto")) r.push(["Reparto de taquilla al equipo (10%)", -Math.round(gente * b.precio * 0.1)]);
  if (e.jornada === JORNADAS && e.banderas.includes("premio") && gano) r.push(["Premio por ganar el último partido", -30_000]);
  if (e.jornada === JORNADAS && e.prestamo) r.push(["Pagarle al banco el préstamo y sus intereses", -e.prestamo]);
  // Si no alcanza, el banco cubre lo que falta y cobra 10%.
  cuenta(e, r, gente, (falta) => { e.deuda += Math.round(falta * 1.1); e.confianza = tope(e.confianza - 8); });
  if (cal.casa) e.aficion = tope(e.aficion + b.aficion);
  const dif = nuestros - suyos;
  e.animo = tope(e.animo + (dif > 0 ? 7 : dif === 0 ? 1 : -5));
  e.aficion = tope(e.aficion + (dif > 0 ? 5 : dif === 0 ? 0 : -3));
  e.fuerzaHoy = 0;
  e.fase = "partido";
  return e;
}
export const tabla = (e: Estado) => [...e.liga].sort((a, b) => b.puntos - a.puntos || b.dif - a.dif || (a.nombre === NUESTRO ? -1 : 1));
export const lugar = (e: Estado) => tabla(e).findIndex((x) => x.nombre === NUESTRO) + 1;
/** Los dos últimos bajan de división. */
export const salvados = (e: Estado) => lugar(e) <= 6;

/** Cómo quedó el club, en cuatro lecturas: ganar en la cancha es solo una. Nunca hay calificación por persona. */
export function balance(e: Estado): { titulo: string; lecturas: [string, string, boolean][] } {
  const neto = e.caja - e.deuda;
  const lecturas: [string, string, boolean][] = [
    ["En la cancha", salvados(e) ? `Terminaron en ${lugar(e)}.º lugar: se quedan en primera.` : `Terminaron en ${lugar(e)}.º lugar: bajan de división.`, salvados(e)],
    ["El dinero", neto >= 60_000 ? `Dejan ${pesos(neto)} en caja: el club aguanta la siguiente temporada.` : neto >= 0 ? `Dejan ${pesos(neto)}: alcanza, pero justo.` : `Deben ${pesos(-neto)}: alguien va a tener que pagarlo.`, neto >= 0],
    ["La gente", e.aficion >= 55 ? "El barrio volvió al estadio." : e.aficion >= 40 ? "La afición sigue ahí, esperando." : "La tribuna se vació.", e.aficion >= 55],
    ["La palabra del club", e.confianza >= 60 ? "Proveedores, patrocinadores y familias les creen." : e.confianza >= 45 ? "Les creen, con reservas." : "Va a costar que les vuelvan a creer.", e.confianza >= 60],
  ];
  const buenas = lecturas.filter((l) => l[2]).length;
  const titulo = salvados(e) ? (buenas >= 3 ? "Salvaron al club" : "Se salvaron, pero salió caro") : buenas >= 2 ? "Bajaron de pie" : "Una temporada muy dura";
  return { titulo, lecturas };
}
