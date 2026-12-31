/**
 * Academia · los otros cuatro juegos de la junta: Del 1 al 100, Dibújalo, Dos verdades y una mentira, y El trueque. Mismas reglas
 * que en `juegos.ts`: de dos a cinco personas, sin IA, siempre con solución y nadie ve lo que solo sabe otra persona.
 */
import { revuelve, saca } from "./azar";
import type { Puesto } from "./futbol";
import type { Juego, Por } from "./juegos";
import { COSAS_TRUEQUE, DIBUJITOS, TEMAS_ESCALA, TEMAS_MENTIRA } from "./juegos-mas-textos";

const SEG = 1_000, MIN = 60_000;
const entre = (x: unknown, n: number): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x < n;
const rueda = (g: Puesto[], n: number) => g.map((_, i) => g[(i + n) % g.length]);
const quienes = (g: Puesto[], x: Por<unknown>) => g.filter((p) => x[p] !== undefined);
const media = (x: number[]) => (x.length ? x.reduce((s, v) => s + v, 0) / x.length : 0);

// ── Del 1 al 100 ────────────────────────────────────────────────────────────
export type Escala = { tema: number; cartas: { de: Puesto; n: number; puesta: number | null; mal: boolean; pronto: boolean }[]; fallas: number };
const LIMITE_ESCALA = 4 * MIN;
/** Con pocas personas, dos números cada quien: si no, se acaba en un turno. */
const porPersona = (g: Puesto[]) => (g.length <= 3 ? 2 : 1);
const van = (d: Escala) => d.cartas.filter((c) => c.puesta !== null).length;
export const escala: Juego<Escala> = {
  nombre: "Del 1 al 100", limite: LIMITE_ESCALA,
  regla: (n) => ["Te toca un número en secreto. No lo puedes decir.", `Sale un tema. Di en voz alta algo que valga lo que tu número${n <= 3 ? ", una cosa por cada número que te tocó" : ""}.`, "Entre todos acomódense de menor a mayor: quien crea que sigue, toca su número."],
  nueva(g, _n, az, _antes, usadas, ctx) {
    const k = porPersona(g), total = g.length * k, ns: number[] = [];
    // Con cinco de distancia sí se puede notar la diferencia hablando.
    while (ns.length < total) { const x = 2 + Math.floor(az() * 98); if (ns.every((y) => Math.abs(x - y) >= 5)) ns.push(x); }
    return { tema: saca(az, TEMAS_ESCALA.length, usadas, ctx, "escala"), cartas: ns.map((n, i) => ({ de: g[i % g.length], n, puesta: null, mal: false, pronto: false })), fallas: 0 };
  },
  jugar(d, p, m) {
    const c = entre(m.pon, d.cartas.length) ? d.cartas[m.pon] : undefined; if (!c || c.de !== p || c.puesta !== null) return false;
    // Si alguien traía uno más chico, se les pasó: ese sale también y cuenta como falla.
    const antes = d.cartas.filter((x) => x.puesta === null && x.n < c.n).sort((a, b) => a.n - b.n);
    for (const x of antes) { x.puesta = van(d); x.mal = true; d.fallas++; }
    c.pronto = antes.length > 0; c.puesta = van(d); return true;
  },
  // Con seis números se perdona uno.
  acabo: (d, _g, t) => (van(d) === d.cartas.length ? d.fallas <= (d.cartas.length >= 6 ? 1 : 0) : t >= LIMITE_ESCALA ? false : null),
  ver: (d, p, g, _t, fin) => {
    const t = TEMAS_ESCALA[d.tema];
    return { j: "escala", tema: t.tema, menos: t.menos, mas: t.mas, /* La más chica primero: así se sabe cuál es cuál aunque estén tapadas. */ mias: d.cartas.flatMap((c, i) => (c.de === p ? [{ i, n: c.n, puesta: c.puesta !== null }] : [])).sort((a, b) => a.n - b.n),
      mesa: d.cartas.filter((c) => c.puesta !== null).sort((a, b) => a.puesta! - b.puesta!).map((c) => ({ de: c.de, n: c.n, mal: c.mal })), faltan: Object.fromEntries(g.map((q) => [q, d.cartas.filter((c) => c.de === q && c.puesta === null).length])), fallas: d.fallas, limite: LIMITE_ESCALA, fin };
  },
  medir: (d, g) => Object.fromEntries(g.map((p) => { const c = d.cartas.filter((x) => x.de === p); return [p, { acerto: c.every((x) => x.puesta !== null && !x.mal && !x.pronto) }]; })),
};

// ── Dibújalo ────────────────────────────────────────────────────────────────
/** Un dibujo de 6×6: seis renglones de seis bits. */
export type Dibujalo = { describe: Puesto; cual: number; hizo: Por<number[]> };
export const LADO = 6;
const LIMITE_DIBUJO = 150 * SEG, CASILLAS = LADO * LADO, BIEN = 31;
const bits = (x: number) => { let n = 0; while (x) { x &= x - 1; n++; } return n; };
export const dibujito = (i: number): number[] => DIBUJITOS[i].map((r) => [...r].reduce((s, c, x) => s | (c === "#" ? 1 << x : 0), 0));
export const parecido = (a: number[], b: number[]) => CASILLAS - a.reduce((s, r, i) => s + bits(r ^ (b[i] ?? 0)), 0);
export const dibujalo: Juego<Dibujalo> = {
  nombre: "Dibújalo", limite: LIMITE_DIBUJO,
  regla: () => ["Una persona ve un dibujo hecho de cuadritos.", "Lo describe en voz alta y los demás lo pintan en su celular, sin enseñarlo.", `Ganan si a los demás les quedan bien al menos ${BIEN} de los ${CASILLAS} cuadritos.`],
  nueva: (g, n, az, _antes, usadas, ctx) => ({ describe: rueda(g, n)[0], cual: saca(az, DIBUJITOS.length, usadas, ctx, "dibujalo"), hizo: {} }),
  jugar(d, p, m) {
    const x = m.pinta; if (p === d.describe || d.hizo[p] || !Array.isArray(x) || x.length !== LADO || !x.every((r) => entre(r, 1 << LADO))) return false;
    d.hizo[p] = x as number[]; return true;
  },
  // Unos segundos de más: cuando se acaba el tiempo, cada celular manda lo que lleva.
  acabo: (d, g, t) => { const pintan = g.filter((p) => p !== d.describe), listo = pintan.every((p) => d.hizo[p]); return listo || t >= LIMITE_DIBUJO + 6 * SEG ? media(pintan.map((p) => (d.hizo[p] ? parecido(d.hizo[p]!, dibujito(d.cual)) : 0))) >= BIEN : null; },
  ver: (d, p, g, _t, fin) => ({ j: "dibujalo", describe: d.describe, lado: LADO, dibujo: p === d.describe || fin ? dibujito(d.cual) : null, listos: quienes(g, d.hizo), mio: d.hizo[p] ?? null, limite: LIMITE_DIBUJO,
    fin: fin ? { hicieron: d.hizo, parecido: Object.fromEntries(g.filter((q) => d.hizo[q]).map((q) => [q, parecido(d.hizo[q]!, dibujito(d.cual))])), de: CASILLAS } : null }),
  medir: (d, g) => { const p = g.filter((q) => q !== d.describe), cuanto = (q: Puesto) => (d.hizo[q] ? Math.round(parecido(d.hizo[q]!, dibujito(d.cual)) / CASILLAS * 100) : 0); return Object.fromEntries(g.map((q) => [q, q === d.describe ? { papel: "describe", parecido: Math.round(media(p.map(cuanto))) } : { papel: "pinta", parecido: cuanto(q) }])); },
};

// ── Dos verdades y una mentira ──────────────────────────────────────────────
export type Mentira = { cuenta: Puesto; tema: number; mia: number | null; votos: Por<number> };
const LIMITE_MENTIRA = 5 * MIN;
export const mentira: Juego<Mentira> = {
  nombre: "Dos verdades y una mentira", limite: LIMITE_MENTIRA,
  regla: () => ["A quien le toca, piensa tres cosas suyas: dos ciertas y una inventada.", "Las dice en voz alta y marca aquí, en secreto, cuál es la inventada. Nada que le dé pena.", "Los demás preguntan lo que quieran y escogen cuál creen que es."],
  nueva: (g, n, az, _antes, usadas, ctx) => ({ cuenta: rueda(g, n)[0], tema: saca(az, TEMAS_MENTIRA.length, usadas, ctx, "mentira"), mia: null, votos: {} }),
  jugar(d, p, m) {
    if (p === d.cuenta) { if (d.mia !== null || !entre(m.mia, 3)) return false; d.mia = m.mia; return true; }
    if (d.mia === null || d.votos[p] !== undefined || !entre(m.creo, 3)) return false; d.votos[p] = m.creo; return true;
  },
  acabo: (d, g, t) => { const otros = g.filter((p) => p !== d.cuenta); return otros.every((p) => d.votos[p] !== undefined) ? otros.filter((p) => d.votos[p] === d.mia).length * 2 >= otros.length : t >= LIMITE_MENTIRA ? false : null; },
  ver: (d, p, g, _t, fin) => ({ j: "mentira", cuenta: d.cuenta, tema: TEMAS_MENTIRA[d.tema], marco: d.mia !== null, mia: p === d.cuenta ? d.mia : null, votaron: quienes(g, d.votos), mio: d.votos[p] ?? null, fin: fin ? { era: d.mia, votos: d.votos } : null }),
  medir: (d, g) => { const otros = g.filter((p) => p !== d.cuenta), n = otros.filter((p) => d.votos[p] === d.mia && d.mia !== null).length; return Object.fromEntries(g.map((p) => [p, p === d.cuenta ? { papel: "cuenta", engano: otros.length - n } : { papel: "escucha", acerto: d.mia !== null && d.votos[p] === d.mia }])); },
};

// ── El trueque ──────────────────────────────────────────────────────────────
/** A cada quien le tocan tres cosas y necesita tres iguales. `pide[p]` es cuál. Las cosas son números del catálogo. */
export type Trueque = { manos: Por<number[]>; pide: Por<number>; ofertas: Por<{ a: Puesto; da: number }>; cambios: number; max: number; favores: Por<number> };
const TRES = 3, LIMITE_TRUEQUE = 5 * MIN;
const completa = (d: Trueque, p: Puesto) => d.manos[p]!.every((x) => x === d.pide[p]);
/** Cuántos cambios hacen falta si todos platican: primero los que les sirven a los dos y, cuando ya no hay, uno que le sirva a alguien. */
function platicando(manos: Por<number[]>, pide: Por<number>, g: Puesto[]): number {
  const m = Object.fromEntries(g.map((p) => [p, [...manos[p]!]])) as Record<Puesto, number[]>;
  for (let n = 0; ; n++) {
    let mejor: [Puesto, number, Puesto, number] | null = null, los2 = false;
    for (const p of g) for (const q of g) { const trae = p === q ? -1 : m[q].indexOf(pide[p]!); if (trae < 0 || los2) continue; const le = m[p].indexOf(pide[q]!); los2 = le >= 0; if (los2 || !mejor) mejor = [p, los2 ? le : m[p].findIndex((c) => c !== pide[p]), q, trae]; }
    if (!mejor) return n;
    const [p, i, q, k] = mejor; [m[p][i], m[q][k]] = [m[q][k], m[p][i]];
  }
}
export const trueque: Juego<Trueque> = {
  nombre: "El trueque", limite: LIMITE_TRUEQUE,
  regla: () => ["Cada quien tiene tres cosas y necesita juntar tres iguales. Solo tú ves lo tuyo.", "Se cambia una por una: ofrece algo y la otra persona escoge qué te da.", "Los cambios se acaban. Platiquen primero quién tiene qué; a veces hay que darle a alguien sin que te toque nada."],
  nueva(g, n, az) {
    const cosas = revuelve(az, COSAS_TRUEQUE.map((_, i) => i)).slice(0, g.length), pide: Por<number> = Object.fromEntries(g.map((p, i) => [p, cosas[i]])), todo = cosas.flatMap((c) => Array<number>(TRES).fill(c));
    let manos: Por<number[]> = {};
    // Nadie empieza con más de una de las suyas, para que haga falta hablar.
    for (;;) { const m = revuelve(az, todo); manos = Object.fromEntries(g.map((p, i) => [p, m.slice(i * TRES, (i + 1) * TRES)])); if (g.every((p) => manos[p]!.filter((x) => x === pide[p]).length <= 1)) break; }
    // Siempre se puede. Al principio sobran cambios; después, uno solo.
    return { manos, pide, ofertas: {}, cambios: 0, max: platicando(manos, pide, g) + (n < 1 ? 3 : n < 3 ? 2 : 1), favores: {} };
  },
  jugar(d, p, m, g) {
    if (m.quita === true) { if (!d.ofertas[p]) return false; delete d.ofertas[p]; return true; }
    // Contestarle a quien me ofrece: escojo qué le doy, o le digo que no.
    if (m.de !== undefined) {
      const q = m.de as Puesto, o = g.includes(q) ? d.ofertas[q] : undefined; if (!o || o.a !== p) return false;
      if (m.toma === undefined) { delete d.ofertas[q]; return true; }
      if (!entre(m.toma, TRES) || d.cambios >= d.max) return false;
      const doy = d.manos[p]![m.toma], me = d.manos[q]![o.da]; if (doy === me) return false;
      if (doy === d.pide[q] && me !== d.pide[p]) d.favores[p] = (d.favores[p] ?? 0) + 1; if (me === d.pide[p] && doy !== d.pide[q]) d.favores[q] = (d.favores[q] ?? 0) + 1;
      d.manos[p]![m.toma] = me; d.manos[q]![o.da] = doy; d.cambios++;
      // Lo que alguno de los dos había ofrecido ya no es lo mismo.
      delete d.ofertas[q]; delete d.ofertas[p]; return true;
    }
    if (!entre(m.da, TRES) || !g.includes(m.a_quien as Puesto) || m.a_quien === p) return false;
    d.ofertas[p] = { a: m.a_quien as Puesto, da: m.da }; return true;
  },
  acabo: (d, g, t) => (g.every((p) => completa(d, p)) ? true : d.cambios >= d.max || t >= LIMITE_TRUEQUE ? false : null),
  ver: (d, p, g, _t, fin) => ({ j: "trueque", mias: d.manos[p]!.map((x) => COSAS_TRUEQUE[x]), pido: COSAS_TRUEQUE[d.pide[p]!], completa: completa(d, p), listos: g.filter((q) => completa(d, q)), mia: d.ofertas[p] ?? null,
    ofrecen: g.flatMap((q) => (d.ofertas[q]?.a === p ? [{ de: q, que: COSAS_TRUEQUE[d.manos[q]![d.ofertas[q]!.da]] }] : [])), quedan: d.max - d.cambios, limite: LIMITE_TRUEQUE,
    fin: fin ? Object.fromEntries(g.map((q) => [q, { tiene: d.manos[q]!.map((x) => COSAS_TRUEQUE[x]), pedia: COSAS_TRUEQUE[d.pide[q]!] }])) : null }),
  medir: (d, g) => Object.fromEntries(g.map((p) => [p, { favores: d.favores[p] ?? 0, completo: completa(d, p) }])),
};
