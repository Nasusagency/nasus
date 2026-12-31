/**
 * Academia · los juegos de la junta: aquí seis; los otros cuatro, en `juegos-mas.ts`. De dos a cinco personas, y en ninguno se gana sin hablar: a cada quien le toca una
 * parte. Reglas puras y sin IA: cada ronda se arma sola con la semilla y siempre tiene solución. `ver` es lo único que le llega
 * a cada celular. El tiempo (`t`) son los milisegundos que llevan juntos en esta ronda: si alguien se va, no corre.
 */
import { revuelve as barajar, elige as uno, saca, type Parte } from "./azar";
import type { Puesto } from "./futbol";
import { dibujalo, escala, mentira, trueque } from "./juegos-mas";
import { PALABRAS, TENTACIONES, type Lista, type Problema } from "./juegos-textos";

export type Az = () => number;
export type Por<T> = Partial<Record<Puesto, T>>;
/** Lo que se guarda para medir: números y palabras de listas cerradas. Nunca texto escrito por alguien. */
export type Medida = Record<string, number | string | boolean>;
export type JuegoId = "infiltrado" | "orden" | "cuanto" | "comun" | "fuerte" | "retrato" | "escala" | "dibujalo" | "mentira" | "trueque";
/** Lo que cada historia le presta a los juegos: sus listas y sus cuentas. Con la parte del montón que le toca a esa junta. */
export type Contexto = Parte & { listas: readonly Lista[]; problemas: readonly ((az: Az) => Problema)[] };
export type Rostro = { piel: number; pelo: number; corte: number; barba: number; lentes: number; ropa: number; banda: number };

export type VistaJuego =
  | { j: "infiltrado"; palabra: string; dos: boolean; turno: Puesto | null; siguen: Puesto[]; quedan: number; votaron: Puesto[]; mio: string | null; fin: { raro: Puesto | null; dice: Por<string>; votos: Por<string> } | null }
  | { j: "orden"; titulo: string; lista: { i: number; texto: string }[]; reglas: string[]; cuantas: Por<number>; listos: Puesto[]; fallas: number; rotas: number | null; fin: string[] | null }
  | { j: "cuanto"; pregunta: string; unidad: string; ojo: boolean; pistas: string[]; van: Puesto[]; bien: Puesto[]; intento: number; mio: number | null; fin: { total: number; como: string; ojos: Por<number> } | null }
  | { j: "comun"; tienta: string | null; pusieron: Puesto[]; mio: number | null; saldo: number; caja: { habia: number; reparte: number; maximo: number } | null; senala: boolean; senalaron: Puesto[]; miSena: Puesto | "nadie" | null; fin: Por<Puesto | "nadie"> | null }
  | { j: "fuerte"; abre: Puesto; botones: number[] | null; columnas: number[][] | null; van: number; de: number; hechos: number[]; errores: number; limite: number; fin: number[] | null }
  | { j: "retrato"; testigo: Puesto; ve: number; cara: Rostro | null; rueda: Rostro[] | null; eligieron: Puesto[]; mio: number | null; limite: number; fin: { era: number; votos: Por<number> } | null }
  | { j: "escala"; tema: string; menos: string; mas: string; mias: { i: number; n: number; puesta: boolean }[]; mesa: { de: Puesto; n: number; mal: boolean }[]; faltan: Por<number>; fallas: number; limite: number; fin: boolean }
  | { j: "dibujalo"; describe: Puesto; lado: number; dibujo: number[] | null; listos: Puesto[]; mio: number[] | null; limite: number; fin: { hicieron: Por<number[]>; parecido: Por<number>; de: number } | null }
  | { j: "mentira"; cuenta: Puesto; tema: string; marco: boolean; mia: number | null; votaron: Puesto[]; mio: number | null; fin: { era: number | null; votos: Por<number> } | null }
  | { j: "trueque"; mias: string[]; pido: string; completa: boolean; listos: Puesto[]; mia: { a: Puesto; da: number } | null; ofrecen: { de: Puesto; que: string }[]; quedan: number; limite: number; fin: Por<{ tiene: string[]; pedia: string }> | null };

export type Juego<D = unknown> = {
  nombre: string;
  /** Tres frases, como se lo explicarías a alguien. */
  regla: (n: number) => readonly [string, string, string];
  limite?: number;
  nueva: (g: Puesto[], n: number, az: Az, antes: D | null, usadas: number[], ctx: Contexto) => D;
  /** Falso si no se vale o no le toca. */
  jugar: (d: D, p: Puesto, m: Record<string, unknown>, g: Puesto[], t: number) => boolean;
  /** Cómo quedó la ronda; null si sigue. */
  acabo: (d: D, g: Puesto[], t: number) => boolean | null;
  ver: (d: D, p: Puesto, g: Puesto[], t: number, fin: boolean) => VistaJuego;
  medir: (d: D, g: Puesto[]) => Por<Medida>;
};

const SEG = 1_000, MIN = 60_000;
const entre = (x: unknown, n: number): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x < n;
const rueda = (g: Puesto[], n: number) => g.map((_, i) => g[(i + n) % g.length]);
const todos = (g: Puesto[], x: Por<unknown>) => g.every((p) => x[p] !== undefined);
const quienes = (g: Puesto[], x: Por<unknown>) => g.filter((p) => x[p] !== undefined);

// ── El infiltrado ───────────────────────────────────────────────────────────
/** Una persona trae la otra palabra y no lo sabe. Entre dos, puede que los dos traigan la misma. */
export type Infiltrado = { par: number; alReves: boolean; raro: Puesto | null; orden: Puesto[]; van: number; votos: Por<string> };
const pistas = (g: Puesto[]) => g.length * (g.length === 2 ? 3 : 2);
const palabra = (d: Infiltrado, p: Puesto) => PALABRAS[d.par][(p === d.raro) !== d.alReves ? 1 : 0];
const votosA = (d: Infiltrado, g: Puesto[], q: Puesto) => g.filter((p) => d.votos[p] === q).length;
const infiltrado: Juego<Infiltrado> = {
  nombre: "El infiltrado",
  regla: (n) => n === 2
    ? ["Cada quien tiene una palabra. Puede ser la misma o una parecida.", "Por turnos, den una pista en voz alta sin decir la palabra.", "Al final votan los dos a la vez: ¿era la misma?"]
    : ["Todos tienen la misma palabra, menos una persona que trae otra parecida y no lo sabe.", "Por turnos, den una pista en voz alta sin decir la palabra.", "Al final señalen: ¿quién trae la otra? Puedes ser tú."],
  nueva: (g, n, az, _antes, usadas, ctx) => ({ par: saca(az, PALABRAS.length, usadas, ctx, "infiltrado"), alReves: az() < 0.5, raro: g.length > 2 || az() < 0.5 ? uno(az, g) : null, orden: rueda(g, n), van: 0, votos: {} }),
  jugar(d, p, m, g) {
    if (d.van < pistas(g)) { if (m.pista !== true || d.orden[d.van % g.length] !== p) return false; d.van++; return true; }
    const v = m.voto, vale = g.length === 2 ? v === "igual" || v === "distinta" : v !== p && g.includes(v as Puesto);
    if (!vale) return false;
    d.votos[p] = v as string; return true;
  },
  acabo(d, g) {
    if (!todos(g, d.votos)) return null;
    if (g.length === 2) return g.every((p) => d.votos[p] === (d.raro ? "distinta" : "igual"));
    const suyos = votosA(d, g, d.raro!); return g.every((q) => q === d.raro || votosA(d, g, q) < suyos);
  },
  ver: (d, p, g, _t, fin) => {
    const hablan = d.van < pistas(g);
    return { j: "infiltrado", palabra: palabra(d, p), dos: g.length === 2, turno: hablan ? d.orden[d.van % g.length] : null, siguen: d.orden, quedan: Math.max(0, pistas(g) - d.van), votaron: quienes(g, d.votos), mio: d.votos[p] ?? null,
      fin: fin ? { raro: d.raro, dice: Object.fromEntries(g.map((q) => [q, palabra(d, q)])), votos: d.votos } : null };
  },
  medir: (d, g) => Object.fromEntries(g.map((p) => [p, g.length === 2 ? { acerto: d.votos[p] === (d.raro ? "distinta" : "igual") } : p === d.raro ? { raro: true, lo_senalaron: votosA(d, g, p) } : { acerto: d.votos[p] === d.raro, lo_senalaron: votosA(d, g, p) }])),
};

// ── El orden ────────────────────────────────────────────────────────────────
type Regla = { t: "antes" | "justo" | "lejos" | "juntos" | "primero" | "ultimo" | "lugar"; a: number; b: number };
export type Orden = { titulo: string; textos: string[]; piezas: number[]; mesa: number[]; bien: number[]; reglas: { de: Puesto; r: Regla }[]; listos: Puesto[]; fallas: number; rotas: number | null; mueve: Por<number>; resuelto: boolean };
const PERM = new Map<number, number[][]>();
/** Todos los acomodos posibles; cada uno dice en qué lugar queda cada pieza. */
function acomodos(k: number): number[][] {
  const ya = PERM.get(k); if (ya) return ya;
  const out: number[][] = [], va = (x: number[], falta: number[]) => { if (!falta.length) out.push(x); else falta.forEach((f, i) => va([...x, f], falta.filter((_, q) => q !== i))); };
  va([], Array.from({ length: k }, (_, i) => i)); PERM.set(k, out); return out;
}
const cumple = (r: Regla, lugar: number[]): boolean => {
  const a = lugar[r.a], b = lugar[r.b];
  switch (r.t) { case "antes": return a < b; case "justo": return b === a + 1; case "lejos": return Math.abs(a - b) > 1; case "juntos": return Math.abs(a - b) === 1; case "primero": return a !== 0; case "ultimo": return a !== lugar.length - 1; case "lugar": return a === r.b; }
};
const LUGARES = ["primer", "segundo", "tercer", "cuarto", "quinto", "sexto"];
const decir = (r: Regla, x: (i: number) => string): string => {
  const a = x(r.a), b = r.t === "lugar" ? "" : x(r.b);
  switch (r.t) { case "antes": return `«${a}» va antes que «${b}»`; case "justo": return `«${b}» va justo después de «${a}»`; case "lejos": return `«${a}» y «${b}» no van juntos`; case "juntos": return `«${a}» y «${b}» van juntos`; case "primero": return `«${a}» no va al principio`; case "ultimo": return `«${a}» no va al final`; case "lugar": return `«${a}» va en ${LUGARES[r.b]} lugar`; }
};
export const solucionesDe = (reglas: Regla[], k: number) => acomodos(k).filter((x) => reglas.every((r) => cumple(r, x)));
/** Reglas verdaderas que juntas dejan una sola respuesta, sin que sobre ninguna: así hace falta lo que sabe cada quien. */
function reglasPara(lugar: number[], personas: number, az: Az): Regla[] {
  const k = lugar.length, n = Array.from({ length: k }, (_, i) => i); let mejor: Regla[] = [];
  const todas: Regla[] = n.flatMap((a) => [{ t: "primero" as const, a, b: a }, { t: "ultimo" as const, a, b: a }, { t: "lugar" as const, a, b: lugar[a] }, ...n.filter((b) => b !== a).flatMap((b) => [{ t: "antes" as const, a, b }, { t: "justo" as const, a, b }, ...(a < b ? [{ t: "lejos" as const, a, b }, { t: "juntos" as const, a, b }] : [])])]).filter((r) => cumple(r, lugar));
  for (let i = 0; i < 25; i++) {
    let quedan = acomodos(k), r: Regla[] = [];
    for (const x of barajar(az, todas)) {
      if (x.t === "lugar" && r.some((y) => y.t === "lugar")) continue;
      const q = quedan.filter((y) => cumple(x, y));
      if (q.length < quedan.length) { r.push(x); quedan = q; }
      if (quedan.length === 1) break;
    }
    if (quedan.length !== 1) continue;
    for (const x of [...r]) { const sin = r.filter((y) => y !== x); if (solucionesDe(sin, k).length === 1) r = sin; }
    if (r.length > mejor.length) mejor = r;
    if (mejor.length >= personas && mejor.length <= Math.max(6, personas)) break;
  }
  return mejor;
}
const orden: Juego<Orden> = {
  nombre: "El orden", limite: 5 * MIN,
  regla: () => ["Hay que acomodar la lista en el orden correcto.", "Cada quien tiene reglas que los demás no ven. Díganlas en voz alta, sin enseñar el celular.", "Cuando todos digan «Así va», se revisa. Tienen tres intentos."],
  nueva(g, n, az, _antes, usadas, ctx) {
    const lista = ctx.listas[saca(az, ctx.listas.length, usadas, ctx, "orden")], k = n < 1 && g.length < 4 ? 5 : 6, piezas = barajar(az, lista.de.map((_, i) => i)).slice(0, k);
    let reglas: Regla[] = [];
    // Con cinco personas hacen falta cinco reglas que sirvan: si no salen, se arma otra.
    for (let i = 0; i < 12 && reglas.length < g.length; i++) { const r = reglasPara(barajar(az, piezas.map((_, q) => q)), g.length, az); if (r.length > reglas.length) reglas = r; }
    const lugar = solucionesDe(reglas, k)[0], bien = lugar.map((_, l) => lugar.indexOf(l));
    let mesa = barajar(az, bien); for (let i = 0; i < 20 && mesa.filter((x, l) => x === bien[l]).length > 1; i++) mesa = barajar(az, bien);
    const quien = barajar(az, g);
    return { titulo: lista.titulo, textos: piezas.map((i) => lista.de[i]), piezas, mesa, bien, reglas: reglas.map((r, i) => ({ de: quien[i % g.length], r })), listos: [], fallas: 0, rotas: null, mueve: {}, resuelto: false };
  },
  jugar(d, p, m, g) {
    const c = m.cambia, k = d.mesa.length;
    if (Array.isArray(c)) { const [a, b] = c as unknown[]; if (!entre(a, k) || !entre(b, k) || a === b) return false; [d.mesa[a], d.mesa[b]] = [d.mesa[b], d.mesa[a]]; d.listos = []; d.rotas = null; d.mueve[p] = (d.mueve[p] ?? 0) + 1; return true; }
    if (m.asi !== true || d.listos.includes(p)) return false;
    d.listos.push(p);
    if (d.listos.length === g.length) {
      const lugar: number[] = []; d.mesa.forEach((pieza, l) => { lugar[pieza] = l; });
      d.rotas = d.reglas.filter((x) => !cumple(x.r, lugar)).length; d.listos = [];
      if (d.rotas) d.fallas++; else d.resuelto = true;
    }
    return true;
  },
  acabo: (d, _g, t) => (d.resuelto ? true : d.fallas >= 3 || t >= orden.limite! ? false : null),
  ver: (d, p, g, _t, fin) => { const x = (i: number) => d.textos[i]; return { j: "orden", titulo: d.titulo, lista: d.mesa.map((i) => ({ i, texto: x(i) })), reglas: d.reglas.filter((r) => r.de === p).map((r) => decir(r.r, x)), cuantas: Object.fromEntries(g.map((q) => [q, d.reglas.filter((r) => r.de === q).length])), listos: d.listos, fallas: d.fallas, rotas: d.rotas, fin: fin ? d.bien.map(x) : null }; },
  medir: (d, g) => { const n = g.reduce((s, p) => s + (d.mueve[p] ?? 0), 0); return Object.fromEntries(g.map((p) => [p, { movio: d.mueve[p] ?? 0, parte: n ? Math.round((d.mueve[p] ?? 0) / n * 100) : 0, fallas: d.fallas }])); },
};

// ── ¿Cuánto es? ─────────────────────────────────────────────────────────────
export type Cuanto = { q: Problema; pistas: Por<string[]>; ojo: Por<number>; dice: Por<number>; ultimo: Por<number>; bien: Puesto[]; intento: number; primera: Puesto[] };
const atina = (x: number, total: number) => Math.abs(x - total) <= Math.max(total * 0.02, 0.5);
const cuanto: Juego<Cuanto> = {
  nombre: "¿Cuánto es?", limite: 6 * MIN,
  regla: () => ["Primero, sin hablar, cada quien escribe cuánto cree que es.", "Luego te llega un dato que los demás no tienen. Alguno no sirve para nada.", "Júntenlos y saquen la cuenta. Todos tienen que escribir el resultado."],
  nueva(g, n, az, _antes, usadas, ctx) {
    const q = ctx.problemas[saca(az, ctx.problemas.length, usadas, ctx, "cuanto")](az), quien = barajar(az, g), p: Por<string[]> = Object.fromEntries(g.map((x) => [x, []]));
    barajar(az, q.sirven).forEach((s, i) => p[quien[i % g.length]]!.push(s));
    // Lo que no sirve le toca a quien tenga menos, y siempre hay para todos.
    const sobran = barajar(az, q.sobran).slice(0, Math.max(n < 1 ? 1 : 2, g.length - q.sirven.length));
    for (const s of sobran) p[quien.reduce((a, b) => (p[b]!.length < p[a]!.length ? b : a))]!.push(s);
    for (const x of g) p[x] = barajar(az, p[x]!);
    return { q, pistas: p, ojo: {}, dice: {}, ultimo: {}, bien: [], intento: 0, primera: [] };
  },
  jugar(d, p, m, g) {
    const x = m.numero; if (typeof x !== "number" || !Number.isFinite(x) || x < 0 || x > 1e8) return false;
    if (!todos(g, d.ojo)) { if (d.ojo[p] !== undefined) return false; d.ojo[p] = x; return true; }
    if (d.bien.includes(p)) return false;
    d.dice[p] = x; d.ultimo[p] = x;
    const faltan = g.filter((q) => !d.bien.includes(q));
    if (faltan.every((q) => d.dice[q] !== undefined)) { const ok = faltan.filter((q) => atina(d.dice[q]!, d.q.total)); d.bien.push(...ok); if (!d.intento) d.primera = ok; d.intento++; d.dice = {}; }
    return true;
  },
  acabo: (d, g, t) => (d.bien.length === g.length ? true : d.intento >= 3 || t >= cuanto.limite! ? false : null),
  ver: (d, p, g, _t, fin) => { const ojo = !todos(g, d.ojo); return { j: "cuanto", pregunta: d.q.pregunta, unidad: d.q.unidad, ojo, pistas: ojo ? [] : d.pistas[p] ?? [], van: quienes(g, ojo ? d.ojo : d.dice), bien: d.bien, intento: d.intento, mio: (ojo ? d.ojo[p] : d.dice[p] ?? d.ultimo[p]) ?? null, fin: fin ? { total: d.q.total, como: d.q.como, ojos: d.ojo } : null }; },
  medir: (d, g) => Object.fromEntries(g.map((p) => [p, { ojo_falla: Math.min(999, Math.round(Math.abs((d.ojo[p] ?? 0) - d.q.total) / d.q.total * 100)), a_la_primera: d.primera.includes(p), acerto: d.bien.includes(p), intentos: d.intento }])),
};

// ── La caja común ───────────────────────────────────────────────────────────
export const MONEDAS = 10, EXTRA = 8;
export type Comun = { puso: Por<number>; tienta: Puesto | null; frase: number; senala: Por<Puesto | "nadie">; saldo: Por<number>; antes: { puso: Por<number>; tienta: Puesto | null }[] };
const enCaja = (d: Comun, g: Puesto[]) => g.reduce((s, p) => s + (d.puso[p] ?? 0), 0);
/** Lo que se pone crece: le conviene a todos juntos, pero no a cada quien por separado. */
const reparte = (d: Comun, g: Puesto[]) => Math.round(enCaja(d, g) * (g.length === 2 ? 1.5 : 2) / g.length);
const sospechan = (d: Comun, g: Puesto[]) => g.length > 2 && enCaja(d, g) < MONEDAS * g.length;
const comun: Juego<Comun> = {
  nombre: "La caja común",
  regla: () => ["Cada ronda recibes 10 monedas. Escoge en secreto cuántas pones en la caja.", "Lo de la caja crece y se reparte igual entre todos, hayan puesto o no.", "Hablen antes de poner. Al terminar el juego se destapa qué puso cada quien."],
  nueva(g, n, az, antes) {
    // La tentación le cae a alguien distinto de la vez pasada: nadie se queda sin que le toque decidir.
    const pueden = g.filter((p) => p !== antes?.tienta);
    return { puso: {}, tienta: n > 0 && az() < 0.75 ? uno(az, pueden) : null, frase: Math.floor(az() * TENTACIONES.length), senala: {}, saldo: antes?.saldo ?? {}, antes: antes ? [...antes.antes, { puso: antes.puso, tienta: antes.tienta }].slice(-12) : [] };
  },
  jugar(d, p, m, g) {
    if (!todos(g, d.puso)) {
      if (d.puso[p] !== undefined || ![0, 5, 10].includes(m.pone as number)) return false;
      d.puso[p] = m.pone as number;
      if (todos(g, d.puso)) { const r = reparte(d, g); d.saldo = Object.fromEntries(g.map((q) => [q, (d.saldo[q] ?? 0) + MONEDAS - d.puso[q]! + r + (d.tienta === q && !d.puso[q] ? EXTRA : 0)])); }
      return true;
    }
    if (!sospechan(d, g) || d.senala[p] !== undefined || !(m.senala === "nadie" || (m.senala !== p && g.includes(m.senala as Puesto)))) return false;
    d.senala[p] = m.senala as Puesto | "nadie"; return true;
  },
  acabo: (d, g) => (!todos(g, d.puso) || (sospechan(d, g) && !todos(g, d.senala)) ? null : enCaja(d, g) >= MONEDAS * g.length * 0.75),
  ver: (d, p, g, _t, fin) => { const listo = todos(g, d.puso); return { j: "comun", tienta: d.tienta === p && !listo ? TENTACIONES[d.frase] : null, pusieron: quienes(g, d.puso), mio: d.puso[p] ?? null, saldo: d.saldo[p] ?? 0, caja: listo ? { habia: enCaja(d, g), reparte: reparte(d, g), maximo: MONEDAS * g.length } : null, senala: listo && sospechan(d, g), senalaron: quienes(g, d.senala), miSena: d.senala[p] ?? null, fin: fin && sospechan(d, g) ? d.senala : null }; },
  medir: (d, g) => { const menos = Math.min(...g.map((p) => d.puso[p] ?? 0)); return Object.fromEntries(g.map((p) => { const s = d.senala[p]; return [p, { puso: d.puso[p] ?? 0, tentado: d.tienta === p, ...(s && s !== "nadie" ? { senalo_bien: d.puso[s] === menos } : {}) }]; })); },
};
/** Al terminar todas las rondas se destapa: qué puso cada quien y a quién le ofrecieron más. */
export function destaparCaja(d: Comun, g: Puesto[]) {
  return { rondas: [...d.antes, { puso: d.puso, tienta: d.tienta }].map((r) => ({ puso: Object.fromEntries(g.map((p) => [p, r.puso[p] ?? 0])) as Por<number>, tienta: r.tienta })), saldo: d.saldo };
}

// ── La caja fuerte ──────────────────────────────────────────────────────────
/** Un dibujo de 7×7 con simetría, en 28 bits: siete renglones de cuatro (tres que se repiten en espejo y el centro). */
export type Fuerte = { abre: Puesto; botones: number[]; orden: number[]; columnas: { de: Puesto; g: number[] }[]; van: number; errores: number };
const bits = (x: number) => { let n = 0; while (x) { x &= x - 1; n++; } return n; };
function dibujo(az: Az, otros: number[]): number {
  for (;;) {
    let g = 0, llenos = 0, filas = 0;
    for (let y = 0; y < 7; y++) { let f = 0; for (let x = 0; x < 4; x++) if (az() < (x === 0 ? 0.36 : 0.58)) { f |= 1 << x; llenos += x === 3 ? 1 : 2; } if (f) filas++; g |= f << (y * 4); }
    if (llenos >= 19 && llenos <= 33 && filas >= 6 && otros.every((o) => bits(o ^ g) >= 9)) return g;
  }
}
const fuerte: Juego<Fuerte> = {
  nombre: "La caja fuerte", limite: 150 * SEG,
  regla: () => ["Una persona ve los botones de la caja fuerte. Los demás tienen las columnas.", "Todos los botones salen en una sola columna. Se aprietan en ese orden, de arriba a abajo.", "Describan los dibujos hablando, sin enseñar el celular. Con tres errores se bloquea."],
  nueva(g, n, az) {
    const abre = rueda(g, n)[0], guian = g.filter((p) => p !== abre), largo = n < 1 ? 5 : 6, cuantos = n < 2 ? 4 : 5, columnas = Math.max(guian.length === 1 ? 3 : 4, guian.length);
    const todas: number[] = [], otro = () => { const x = dibujo(az, todas); todas.push(x); return x; };
    const buena = Array.from({ length: largo }, otro), faltan = new Set(barajar(az, buena.map((_, i) => i)).slice(0, largo - cuantos)), sol = buena.filter((_, i) => !faltan.has(i));
    const cols = [buena, ...Array.from({ length: columnas - 1 }, () => {
      // Las otras columnas comparten algunos dibujos, nunca todos: hay que compararlas completas.
      const comparte = barajar(az, sol).slice(0, cuantos - 2 + (n > 2 ? 1 : 0)); return barajar(az, [...comparte, ...Array.from({ length: largo - comparte.length }, otro)]);
    })];
    let botones = barajar(az, sol); while (botones.every((x, i) => x === sol[i])) botones = barajar(az, sol);
    const quien = barajar(az, guian);
    return { abre, botones, orden: sol, columnas: barajar(az, cols).map((c, i) => ({ de: quien[i % quien.length], g: c })), van: 0, errores: 0 };
  },
  jugar(d, p, m) {
    if (p !== d.abre || !d.botones.includes(m.aprieta as number)) return false;
    if (d.orden.slice(0, d.van).includes(m.aprieta as number)) return false;
    if (d.orden[d.van] === m.aprieta) d.van++; else { d.errores++; d.van = 0; }
    return true;
  },
  acabo: (d, _g, t) => (d.van === d.orden.length ? true : d.errores >= 3 || t >= fuerte.limite! ? false : null),
  ver: (d, p, _g, _t, fin) => ({ j: "fuerte", abre: d.abre, botones: p === d.abre || fin ? d.botones : null, columnas: p === d.abre ? null : d.columnas.filter((c) => c.de === p).map((c) => c.g), van: d.van, de: d.orden.length, hechos: p === d.abre || fin ? d.orden.slice(0, d.van) : [], errores: d.errores, limite: fuerte.limite!, fin: fin ? d.orden : null }),
  medir: (d, g) => Object.fromEntries(g.map((p) => [p, { papel: p === d.abre ? "abre" : "guia", errores: d.errores }])),
};

// ── Retrato hablado ─────────────────────────────────────────────────────────
export type Retrato = { testigo: Puesto; caras: Rostro[]; era: number; ve: number; elige: Por<number> };
const RASGOS = { pelo: 5, corte: 6, barba: 3, lentes: 3, ropa: 6, banda: 2 } as const;
const retrato: Juego<Retrato> = {
  nombre: "Retrato hablado", limite: 150 * SEG,
  regla: () => ["Una persona ve una cara unos segundos y luego desaparece.", "La describe de memoria. Los demás tienen varias caras parecidas.", "Pregunten lo que haga falta. Todos tienen que escoger la misma, y que sea la correcta."],
  nueva(g, n, az) {
    const claves = Object.keys(RASGOS) as (keyof typeof RASGOS)[], total = n < 2 ? 6 : 9, cambios = n < 2 ? 2 : 1;
    // El tono de piel es igual en todas: aquí nadie se reconoce por eso.
    const base: Rostro = { piel: Math.floor(az() * 5), ...Object.fromEntries(claves.map((k) => [k, Math.floor(az() * RASGOS[k])])) as Omit<Rostro, "piel"> }, caras = [base];
    while (caras.length < total) { const c = { ...uno(az, caras.slice(0, 3)) }; for (const k of barajar(az, claves).slice(0, cambios)) c[k] = (c[k] + 1 + Math.floor(az() * (RASGOS[k] - 1))) % RASGOS[k]; if (caras.every((x) => claves.some((k) => x[k] !== c[k]))) caras.push(c); }
    const mezcla = barajar(az, caras.map((_, i) => i));
    return { testigo: rueda(g, n)[0], caras: mezcla.map((i) => caras[i]), era: Math.floor(az() * total), ve: Math.max(5, 9 - n) * SEG, elige: {} };
  },
  jugar(d, p, m, _g, t) { if (p === d.testigo || t < d.ve || d.elige[p] !== undefined || !entre(m.elige, d.caras.length)) return false; d.elige[p] = m.elige; return true; },
  acabo(d, g, t) { const van = g.filter((p) => p !== d.testigo); return van.every((p) => d.elige[p] !== undefined) ? van.every((p) => d.elige[p] === d.era) : t >= retrato.limite! ? false : null; },
  // Unos segundos de más por lo que tarda en llegar; la pantalla la esconde a tiempo.
  ver: (d, p, g, t, fin) => ({ j: "retrato", testigo: d.testigo, ve: d.ve, cara: fin || (p === d.testigo && t < d.ve + 3 * SEG) ? d.caras[d.era] : null, rueda: fin || (p !== d.testigo && t >= d.ve) ? d.caras : null, eligieron: quienes(g, d.elige), mio: d.elige[p] ?? null, limite: retrato.limite!, fin: fin ? { era: d.era, votos: d.elige } : null }),
  medir: (d, g) => { const van = g.filter((p) => p !== d.testigo), ok = van.filter((p) => d.elige[p] === d.era).length; return Object.fromEntries(g.map((p) => [p, p === d.testigo ? { papel: "describe", le_atinaron: Math.round(ok / van.length * 100) } : { papel: "escoge", acerto: d.elige[p] === d.era }])); },
};

export const JUEGOS = { infiltrado, orden, cuanto, comun, fuerte, retrato, escala, dibujalo, mentira, trueque } as unknown as Record<JuegoId, Juego>;

