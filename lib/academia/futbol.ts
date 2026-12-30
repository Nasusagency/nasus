/**
 * Academia · «El club»: reglas del juego, puras (sin red, sin base, sin IA). Un equipo de chavos dirige un club inventado
 * que va en último lugar durante seis jornadas. La portada es el futbol; adentro hay una empresa: proveedores, nómina,
 * inventario, facturas y correos. El dinero, los marcadores y las consecuencias los calcula el código, nunca la IA.
 */
import { CORREOS, RANURAS, type Correo, type Efecto } from "./futbol-historia";

export const PUESTOS = {
  deportiva: { nombre: "Dirección deportiva", hace: "Jugadores y cancha" },
  finanzas: { nombre: "Finanzas", hace: "El dinero" },
  patrocinios: { nombre: "Patrocinios", hace: "Vender y negociar" },
  prensa: { nombre: "Prensa", hace: "Lo que dice el club" },
  operaciones: { nombre: "Operaciones", hace: "Camiones, uniformes, estadio" },
} as const;
export type Puesto = keyof typeof PUESTOS;
export const LISTA_PUESTOS = Object.keys(PUESTOS) as Puesto[];

export const COLORES = ["#00f2ff", "#c4a882", "#f2545b", "#7bd88f", "#a78bfa", "#ff9f43"] as const;
export const JORNADAS = 6;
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

export type Fase = "correos" | "previa" | "partido" | "corte" | "final";
export type Nivel = "bien" | "regular" | "mal";
export type Gol = { minuto: number; nuestro: boolean };
export type Partido = { rival: string; casa: boolean; nuestros: number; suyos: number; goles: Gol[] };
export type Renglon = [string, number];
export type Corte = { renglones: Renglon[]; antes: number; despues: number; gente: number | null; prestado: number };
export type Medidas = { caja: number; aficion: number; animo: number; confianza: number };
export type Anotacion = { jornada: number; id: string; asunto: string; puesto: Puesto; eligio: string; paso: string; oficio: string; delta: Medidas };
/** Correo que escribe la persona invitada o la crisis que lanza quien guía. */
export type CorreoExtra = Pick<Correo, "id" | "de" | "asunto" | "cuerpo" | "para">;

export type Estado = Medidas & {
  v: 1; semilla: number; tiros: number;
  club: { nombre: string; color: string };
  gente: Record<Puesto, string>;
  jornada: number; fase: Fase;
  /** Se suman a la fuerza del equipo. `fuerzaHoy` solo dura un partido. */
  fuerza: number; fuerzaHoy: number;
  nomina: number; ingreso: number; viaje: number; deuda: number; prestamo: number;
  banderas: string[]; pendientes: string[]; extras: CorreoExtra[];
  liga: { nombre: string; puntos: number; dif: number }[];
  partido: Partido | null; corte: Corte | null; bitacora: Anotacion[];
};

export const pesos = (n: number) => `${n < 0 ? "−" : ""}$${Math.abs(Math.round(n)).toLocaleString("es-MX")}`;
const tope = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const limpio = (s: unknown, max: number) => String(s ?? "").replace(/[\p{C}<>]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);

/** Número entre 0 y 1 que depende solo de la semilla y de cuántos se han pedido: la misma partida se puede repetir. */
function azar(e: Estado): number {
  let t = (e.semilla + 0x6d2b79f5 * ++e.tiros) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function poisson(e: Estado, media: number): number {
  const l = Math.exp(-media);
  let k = 0, p = azar(e);
  while (p > l && k < 7) { k++; p *= azar(e); }
  return k;
}

export function nuevaPartida(p: { nombre: string; color: string; gente?: Partial<Record<Puesto, string>>; semilla: number }): Estado {
  const e: Estado = {
    v: 1, semilla: p.semilla >>> 0, tiros: 0,
    club: { nombre: limpio(p.nombre, 24) || "Barrio Norte FC", color: (COLORES as readonly string[]).includes(p.color) ? p.color : COLORES[0] },
    gente: Object.fromEntries(LISTA_PUESTOS.map((k) => [k, limpio(p.gente?.[k], 16)])) as Record<Puesto, string>,
    jornada: 1, fase: "correos", caja: 120_000, aficion: 45, animo: 45, confianza: 50, fuerza: 0, fuerzaHoy: 0,
    nomina: 65_000, ingreso: 0, viaje: 14_000, deuda: 0, prestamo: 0, banderas: [], pendientes: [], extras: [],
    liga: [...LIGA_INICIAL.map(([nombre, puntos]) => ({ nombre, puntos, dif: 0 })), { nombre: NUESTRO, puntos: 6, dif: 0 }],
    partido: null, corte: null, bitacora: [],
  };
  e.pendientes = correosDe(e);
  return e;
}

/** De cada ranura de la jornada sale el primer correo que aplica según lo que decidieron antes. */
export function correosDe(e: Estado): string[] {
  return (RANURAS[e.jornada - 1] ?? []).map((ids) => ids.find((id) => CORREOS[id].si?.(e.banderas) ?? true)!).filter(Boolean);
}
export const correo = (id: string): Correo | null => Object.hasOwn(CORREOS, id) ? CORREOS[id] : null;

function aplicar(e: Estado, x: Efecto) {
  e.caja += x.caja ?? 0;
  e.aficion = tope(e.aficion + (x.aficion ?? 0));
  e.animo = tope(e.animo + (x.animo ?? 0));
  e.confianza = tope(e.confianza + (x.confianza ?? 0));
  e.fuerza += x.fuerza ?? 0;
  e.fuerzaHoy += x.fuerzaHoy ?? 0;
  e.nomina += x.nomina ?? 0;
  e.ingreso += x.ingreso ?? 0;
  e.prestamo += x.prestamo ?? 0;
  if (x.viaje !== undefined) e.viaje = x.viaje;
  if (x.bandera && !e.banderas.includes(x.bandera)) e.banderas.push(x.bandera);
}
const medidas = (e: Medidas): Medidas => ({ caja: e.caja, aficion: e.aficion, animo: e.animo, confianza: e.confianza });
const resta = (a: Medidas, b: Medidas): Medidas => ({ caja: a.caja - b.caja, aficion: a.aficion - b.aficion, animo: a.animo - b.animo, confianza: a.confianza - b.confianza });

function cerrar(previo: Estado, c: { id: string; asunto: string; para: Puesto; oficio: string }, efecto: Efecto, eligio: string, paso: string): Estado {
  const e = structuredClone(previo);
  aplicar(e, efecto);
  e.pendientes = e.pendientes.filter((x) => x !== c.id);
  e.extras = e.extras.filter((x) => x.id !== c.id);
  e.bitacora.push({ jornada: e.jornada, id: c.id, asunto: c.asunto, puesto: c.para, eligio, paso, oficio: c.oficio, delta: resta(medidas(e), medidas(previo)) });
  return e;
}

/** Correos en los que se elige. Devuelve el mismo estado si no toca. */
export function elegir(e: Estado, id: string, i: number): Estado {
  const c = correo(id), o = c?.opciones?.[i];
  if (!c || !o || e.fase !== "correos" || !e.pendientes.includes(id)) return e;
  const r = o.hace(e);
  return cerrar(e, c, r.efecto, o.texto, r.paso);
}
/** Cuántas de las tres cosas trae el correo que escribieron. */
export const nivelDe = (cumple: boolean[]): Nivel => { const n = cumple.filter(Boolean).length; return n >= 3 ? "bien" : n === 2 ? "regular" : "mal"; };
/** Correos que se contestan escribiendo: el nivel lo da la IA o la propia mesa, y el efecto siempre sale de aquí. */
export function contestar(e: Estado, id: string, nivel: Nivel): Estado {
  const c = correo(id);
  if (!c?.escribe || e.fase !== "correos" || !e.pendientes.includes(id)) return e;
  const r = c.escribe.niveles[nivel];
  return cerrar(e, c, r.efecto, "Escribieron su respuesta", r.paso);
}

const SI_CONVENCE: Record<Nivel, [Efecto, string]> = {
  bien: [{ confianza: 8, aficion: 3 }, "Convencieron a la persona invitada."],
  regular: [{ confianza: 2 }, "La persona invitada quedó con dudas."],
  mal: [{ confianza: -5 }, "La persona invitada no quedó convencida."],
};
/** Hasta dos por jornada, para que la sesión no se atore. */
export function agregarExtra(previo: Estado, x: { de: unknown; asunto: unknown; cuerpo: unknown; para: unknown }): Estado {
  const de = limpio(x.de, 40), asunto = limpio(x.asunto, 70), cuerpo = limpio(x.cuerpo, 600);
  if (previo.fase !== "correos" || previo.extras.length >= 2 || !asunto || !cuerpo) return previo;
  const e = structuredClone(previo);
  e.extras.push({ id: `extra-${e.jornada}-${e.bitacora.length}-${e.extras.length}`, de: de || "Una persona invitada", asunto, cuerpo, para: LISTA_PUESTOS.includes(x.para as Puesto) ? x.para as Puesto : "prensa" });
  return e;
}
export function cerrarExtra(e: Estado, id: string, nivel: Nivel): Estado {
  const c = e.extras.find((x) => x.id === id);
  return c ? cerrar(e, { ...c, oficio: "Atender a un cliente" }, ...([SI_CONVENCE[nivel][0], "Le contestaron en persona", SI_CONVENCE[nivel][1]] as const)) : e;
}

export const SORPRESAS = [
  { id: "lluvia", nombre: "Tormenta en el estadio", paso: "Se inundó la cancha y hubo que rentar bombas de agua.", efecto: { caja: -9_000, animo: -2 } },
  { id: "donativo", nombre: "Aparece un socio viejo", paso: "Un socio de hace 30 años donó dinero «para que no se muera el club».", efecto: { caja: 15_000, aficion: 3 } },
  { id: "robo", nombre: "Se perdieron los balones", paso: "Nadie anotó quién tenía la llave de la bodega. Hay que comprar balones nuevos.", efecto: { caja: -6_000, confianza: -3 } },
] as const satisfies readonly { id: string; nombre: string; paso: string; efecto: Efecto }[];
/** Cada sorpresa sale una sola vez por partida. */
export function lanzarSorpresa(e: Estado, id: string): Estado {
  const s = SORPRESAS.find((x) => x.id === id);
  if (!s || e.fase !== "correos" || e.bitacora.some((b) => b.id === s.id)) return e;
  return cerrar(e, { id: s.id, asunto: s.nombre, para: "operaciones", oficio: "Resolver imprevistos" }, s.efecto, "Sorpresa de quien guía", s.paso);
}

export function aPrevia(previo: Estado): Estado {
  if (previo.fase !== "correos" || previo.pendientes.length || previo.extras.length) return previo;
  return { ...structuredClone(previo), fase: "previa" };
}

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
  const antes = e.caja;
  let despues = antes + r.reduce((s, [, n]) => s + n, 0), prestado = 0;
  // Si no alcanza, el banco cubre lo que falta y cobra 10%.
  if (despues < 0) { prestado = -despues; e.deuda += Math.round(prestado * 1.1); e.confianza = tope(e.confianza - 8); despues = 0; }
  e.corte = { renglones: r, antes, despues, gente, prestado };
  e.caja = despues;
  if (cal.casa) e.aficion = tope(e.aficion + b.aficion);
  const dif = nuestros - suyos;
  e.animo = tope(e.animo + (dif > 0 ? 7 : dif === 0 ? 1 : -5));
  e.aficion = tope(e.aficion + (dif > 0 ? 5 : dif === 0 ? 0 : -3));
  e.fuerzaHoy = 0;
  e.fase = "partido";
  return e;
}
export const verCorte = (e: Estado): Estado => e.fase === "partido" ? { ...e, fase: "corte" } : e;
export function siguiente(previo: Estado): Estado {
  if (previo.fase !== "corte") return previo;
  const e = structuredClone(previo);
  if (e.jornada >= JORNADAS) { e.fase = "final"; return e; }
  e.jornada++; e.fase = "correos"; e.partido = null; e.corte = null;
  e.pendientes = correosDe(e);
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
/** Lo que hicieron, con el nombre que tiene en un trabajo. */
export const oficios = (e: Estado) => [...new Set(e.bitacora.map((b) => b.oficio))];

/** Partida guardada en el navegador: si no cuadra, se empieza de nuevo. */
export function leerPartida(s: string | null): Estado | null {
  if (!s) return null;
  try {
    const e = JSON.parse(s) as Estado;
    const ok = e?.v === 1 && Number.isInteger(e.jornada) && e.jornada >= 1 && e.jornada <= JORNADAS && ["correos", "previa", "partido", "corte", "final"].includes(e.fase)
      && [e.caja, e.aficion, e.animo, e.confianza].every(Number.isFinite) && Array.isArray(e.pendientes) && e.pendientes.every((id) => correo(id)) && Array.isArray(e.extras) && Array.isArray(e.bitacora) && e.liga?.length === 8 && !!e.club?.nombre;
    return ok ? e : null;
  } catch { return null; }
}
