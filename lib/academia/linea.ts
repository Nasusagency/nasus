/**
 * Academia · las llamadas de una partida. Reglas puras: quién tiene la semana abierta, quién le marca a quién, quién contesta y
 * quién sigue ahí. La voz y el video van directo de un celular a otro (malla.ts): por aquí nunca pasan ni se graban.
 */
import { LISTA_PUESTOS, type Puesto } from "./futbol";
import type { Por } from "./juegos";
import type { Evento } from "./junta";

const SEG = 1_000;
/** Lo que timbra antes de darse por perdida. */
export const TIMBRA = 40 * SEG;
/** Sin señales de un celular durante este rato, esa persona ya no está en la llamada. */
export const SE_CORTO = 20 * SEG;
/** Tiene la semana abierta quien dio señales hace menos de esto. */
export const EN_LINEA = 70 * SEG;
/** Está viendo la página quien la tuvo enfrente hace menos de esto: a esa persona no hace falta avisarle por fuera. */
export const EN_FRENTE = 40 * SEG;
/** Cada cuánto se anota que alguien sigue ahí: seguido si está hablando, poco si solo tiene la página abierta. */
const LATIDO = { llamada: 6 * SEG, abierta: 25 * SEG };
/** Más de esto en diez minutos ya es molestar. */
const INSISTE = { veces: 4, rato: 10 * 60 * SEG };

/** `ms`: el rato que lleva con alguien del otro lado. */
type Dentro = { s: string; visto: number; ms: number };
export type Llamada = {
  id: string;
  /** La junta en la que se están viendo; null si alguien marcó. */
  junta: string | null;
  de: Puesto; desde: number;
  /** Desde qué hora hay al menos dos personas, y hasta dónde ya se sumó el rato de cada quien. */
  hablan: number | null; corte: number;
  gente: Por<Dentro>; timbra: Por<{ de: Puesto; desde: number }>; estuvieron: Puesto[];
};
export type Motivo = "no" | "sola" | "ocupado";
export type Perdida = { de: Puesto; a: Puesto; hora: number; como: Motivo; vista: boolean };
export type Linea = {
  v: 1; n: number;
  /** Cuándo dio señales la semana abierta de cada quien, y cuándo la tuvo enfrente: con la pantalla apagada o en otra pestaña no cuenta. */
  aqui: Por<number>; ve?: Por<number>;
  llamadas: Llamada[]; perdidas: Perdida[]; ev?: Evento[];
};
export type PasoLinea = { l: Linea; error?: string; guardar?: boolean };

export const nuevaLinea = (): Linea => ({ v: 1, n: 0, aqui: {}, llamadas: [], perdidas: [] });
/** Cada celular se pone un nombre al azar al entrar a una llamada: así se distingue de otro de la misma persona. */
export const esSesion = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9]{8,24}$/.test(v);

const suya = (l: Linea, p: Puesto) => l.llamadas.find((x) => x.gente[p]);
const leTimbra = (l: Linea, p: Puesto) => l.llamadas.find((x) => x.timbra[p]);
const cuantos = (x: Llamada) => Object.keys(x.gente).length;
const anota = (l: Linea, puesto: Puesto, tipo: string, dato: Evento["dato"]) => { (l.ev ??= []).push({ puesto, tipo, dato }); };
function perdio(l: Linea, x: Pick<Perdida, "de" | "a" | "como">, ahora: number) {
  l.perdidas.push({ ...x, hora: ahora, vista: false }); if (l.perdidas.length > 40) l.perdidas.shift();
  anota(l, x.a, "no_contesto", { de: x.de, como: x.como });
}
/** Le suma a cada quien el rato en que había con quién hablar. Va antes de que alguien entre o salga. */
function suma(x: Llamada, ahora: number) {
  if (x.hablan !== null) for (const p of LISTA_PUESTOS) { const g = x.gente[p]; if (g) g.ms += Math.max(0, ahora - x.corte); }
  x.corte = ahora;
}
function sale(l: Linea, x: Llamada, p: Puesto, ahora: number) {
  const g = x.gente[p]; if (!g) return;
  suma(x, ahora);
  if (g.ms > 0) anota(l, p, "llamada", { seg: Math.round(g.ms / SEG), personas: x.estuvieron.length, marco: x.de === p, ...(x.junta ? { acuerdo: x.junta } : {}) });
  delete x.gente[p];
  if (cuantos(x) < 2) x.hablan = null;
}
const nueva = (l: Linea, p: Puesto, junta: string | null, ahora: number): Llamada => { const x: Llamada = { id: `l${++l.n}`, junta, de: p, desde: ahora, hablan: null, corte: ahora, gente: {}, timbra: {}, estuvieron: [p] }; l.llamadas.push(x); return x; };
/** Ese celular ya está en la llamada. */
const pone = (x: Llamada, p: Puesto, s: string, ahora: number) => { x.gente[p] = { s, visto: ahora, ms: x.gente[p]?.ms ?? 0 }; };
/** Lo que pasa solo: deja de timbrar, se cae quien perdió la señal y se cierra lo que quedó sin nadie. */
function alDia(l: Linea, ahora: number): boolean {
  let hubo = false;
  for (const x of l.llamadas) {
    for (const p of LISTA_PUESTOS) {
      const t = x.timbra[p], g = x.gente[p];
      if (t && ahora - t.desde >= TIMBRA) { delete x.timbra[p]; perdio(l, { de: t.de, a: p, como: "sola" }, ahora); hubo = true; }
      if (g && ahora - g.visto >= SE_CORTO) { sale(l, x, p, g.visto); hubo = true; }
    }
  }
  // Sola en la línea ya no es una llamada. En una junta sí se espera a los demás con la cámara prendida.
  const viven = l.llamadas.filter((x) => { const n = cuantos(x); return n > 1 || (n === 1 && (x.junta !== null || Object.keys(x.timbra).length > 0)); });
  if (viven.length !== l.llamadas.length) { for (const x of l.llamadas) if (!viven.includes(x)) for (const p of LISTA_PUESTOS) if (x.gente[p]) sale(l, x, p, ahora); l.llamadas = viven; hubo = true; }
  return hubo;
}
const copia = (l: Linea | null): Linea => (l ? structuredClone(l) : nuevaLinea());

/** Alguien preguntó cómo va: se anota que tiene la semana abierta y, si está hablando desde ese celular, que sigue ahí. */
export function mirarLinea(previo: Linea | null, p: Puesto, s: string, ahora: number, enfrente = false): PasoLinea {
  const l = copia(previo), x = suya(l, p), g = x?.gente[p]; let vale = false;
  if (ahora - (l.aqui[p] ?? 0) >= LATIDO.abierta) { l.aqui[p] = ahora; vale = true; }
  if (enfrente && ahora - (l.ve?.[p] ?? 0) >= LATIDO.abierta) { l.ve = { ...l.ve, [p]: ahora }; vale = true; }
  if (g && g.s === s) { vale ||= ahora - g.visto >= LATIDO.llamada; g.visto = Math.max(g.visto, ahora); }
  return { l, guardar: alDia(l, ahora) || vale };
}

/** Apagó la pantalla o se fue a otra cosa: desde este momento hay que avisarle. */
export function seFue(previo: Linea | null, p: Puesto, ahora: number): PasoLinea {
  const l = copia(previo), antes = l.ve?.[p] ?? 0; if (!antes || ahora - antes > EN_FRENTE) return { l, guardar: false };
  l.ve = { ...l.ve, [p]: ahora - EN_FRENTE }; return { l };
}
/** Le marca a alguien. Si ya está en una llamada, lo suma a la que tiene. `ocupado` dice por qué no se le puede interrumpir. */
export function marcar(previo: Linea | null, p: Puesto, s: string, a: Puesto, ahora: number, ocupado = ""): PasoLinea {
  const l = copia(previo); alDia(l, ahora); l.aqui[p] = ahora;
  if (a === p || !LISTA_PUESTOS.includes(a)) return { l, error: "Elige a quién le marcas." };
  if (l.perdidas.filter((x) => x.de === p && x.a === a && ahora - x.hora < INSISTE.rato).length >= INSISTE.veces) return { l, error: "Ya le marcaste varias veces. Espera un rato o búscale de frente." };
  let x = suya(l, p);
  if (x?.gente[a]) return { l };
  if (ocupado || suya(l, a) || leTimbra(l, a)) { if (leTimbra(l, a) === x && x) return { l }; perdio(l, { de: p, a, como: "ocupado" }, ahora); return { l, error: ocupado || "Está en otra llamada. Le va a aparecer que le marcaste." }; }
  x ??= nueva(l, p, null, ahora); pone(x, p, s, ahora); x.timbra[a] = { de: p, desde: ahora };
  return { l };
}
/** Le marca a varias personas a la vez. Solo es error si no le timbró a nadie. */
export function marcarA(previo: Linea | null, p: Puesto, s: string, a: { p: Puesto; ocupado: string }[], ahora: number): PasoLinea {
  let l = copia(previo), error = "", alguien = false;
  for (const q of a) { const r = marcar(l, p, s, q.p, ahora, q.ocupado); l = r.l; if (r.error) error ||= r.error; else alguien = true; }
  return alguien ? { l } : { l, error: error || "Elige a quién le marcas." };
}
function entra(l: Linea, x: Llamada, p: Puesto, s: string, ahora: number) {
  for (const y of l.llamadas) if (y !== x && y.gente[p]) sale(l, y, p, ahora);
  delete x.timbra[p]; if (!x.estuvieron.includes(p)) x.estuvieron.push(p);
  suma(x, ahora); pone(x, p, s, ahora); if (cuantos(x) > 1) x.hablan ??= ahora;
  for (const y of l.perdidas) if (y.a === p && x.gente[y.de]) y.vista = true;
  alDia(l, ahora);
}
/** Contesta, o regresa a una llamada en la que ya estaba (se recargó la página o se fue la señal). */
export function contestar(previo: Linea | null, p: Puesto, s: string, id: unknown, ahora: number): PasoLinea {
  const l = copia(previo); alDia(l, ahora); l.aqui[p] = ahora;
  const x = l.llamadas.find((y) => y.id === id);
  if (!x || !(x.timbra[p] || x.gente[p] || x.estuvieron.includes(p))) return { l, error: "Ya colgaron." };
  entra(l, x, p, s, ahora); return { l };
}
/** Se une a la videollamada de su junta, o la empieza. Si ya venía hablando con alguien, esa llamada pasa a ser la de la junta. */
export function verse(previo: Linea | null, p: Puesto, s: string, junta: string, ahora: number): PasoLinea {
  const l = copia(previo); alDia(l, ahora); l.aqui[p] = ahora;
  let x = l.llamadas.find((y) => y.junta === junta);
  if (!x) { const y = suya(l, p); if (y && y.gente[p]!.s === s) { y.junta = junta; x = y; } }
  entra(l, x ?? nueva(l, p, junta, ahora), p, s, ahora); return { l };
}
export function noContesto(previo: Linea | null, p: Puesto, id: unknown, ahora: number): PasoLinea {
  const l = copia(previo), x = l.llamadas.find((y) => y.id === id), t = x?.timbra[p];
  if (!x || !t) return { l, guardar: alDia(l, ahora) };
  delete x.timbra[p]; perdio(l, { de: t.de, a: p, como: "no" }, ahora); l.perdidas.at(-1)!.vista = true; alDia(l, ahora);
  return { l };
}
/** Cuelga. Solo desde el celular que está hablando: cerrar otra pestaña no corta la llamada. */
export function colgar(previo: Linea | null, p: Puesto, s: string, ahora: number): PasoLinea {
  const l = copia(previo), x = suya(l, p);
  if (!x || x.gente[p]!.s !== s) return { l, guardar: false };
  for (const q of LISTA_PUESTOS) if (x.timbra[q]?.de === p) { delete x.timbra[q]; perdio(l, { de: p, a: q, como: "sola" }, ahora); }
  sale(l, x, p, ahora); alDia(l, ahora);
  return { l };
}
export function vistas(previo: Linea | null, p: Puesto): PasoLinea {
  const l = copia(previo); let hubo = false;
  for (const x of l.perdidas) if (x.a === p && !x.vista) { x.vista = true; hubo = true; }
  return { l, guardar: hubo };
}

/** Lo que ve cada quien. Las demás llamadas de la partida no se cuentan: quién habla con quién es parte del juego. */
export function verLinea(l: Linea, p: Puesto, s: string, ahora: number) {
  const x = suya(l, p), t = leTimbra(l, p), enLinea = (q: Puesto) => ahora - (l.aqui[q] ?? 0) < EN_LINEA, de = (y: Llamada, menos: Puesto | null) => LISTA_PUESTOS.filter((q) => q !== menos && y.gente[q]);
  const ultima = l.perdidas.findLast((y) => y.de === p);
  return {
    enLinea: LISTA_PUESTOS.filter((q) => q !== p && enLinea(q)),
    llamada: x ? { id: x.id, junta: x.junta, aqui: x.gente[p]!.s === s, van: x.hablan === null ? null : Math.max(0, ahora - x.hablan), gente: de(x, p).map((q) => ({ p: q, s: x.gente[q]!.s })), timbra: LISTA_PUESTOS.filter((q) => x.timbra[q]).map((q) => ({ p: q, enLinea: enLinea(q) })) } : null,
    entra: t ? { id: t.id, de: t.timbra[p]!.de, con: de(t, p).filter((q) => q !== t.timbra[p]!.de) } : null,
    /** La videollamada de una junta: la ven quienes están en esa sala. */
    juntas: l.llamadas.filter((y) => y.junta).map((y) => ({ junta: y.junta!, gente: de(y, null) })),
    /** Quién le marcó y no lo encontró: de cada quien, solo la última vez. */
    perdidas: LISTA_PUESTOS.flatMap((q) => { const y = l.perdidas.findLast((z) => z.de === q && z.a === p && !z.vista); return y ? [{ de: q, hora: y.hora }] : []; }),
    /** En qué quedó la última persona a la que le marcó, mientras es noticia. */
    quedo: ultima && ahora - ultima.hora < 12 * SEG ? { a: ultima.a, como: ultima.como, hora: ultima.hora } : null,
  };
}
export type VistaLinea = ReturnType<typeof verLinea>;
