import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { JUEGOS, type Contexto, type JuegoId, type VistaJuego } from "@/lib/academia/juegos";
import { LADO, dibujito, parecido, type Dibujalo, type Escala, type Mentira, type Trueque } from "@/lib/academia/juegos-mas";
import { COSAS_TRUEQUE, DIBUJITOS, TEMAS_ESCALA, TEMAS_MENTIRA } from "@/lib/academia/juegos-mas-textos";
import { azar, trueca } from "./academia-robots";

const grupo = (n: number) => LISTA_PUESTOS.slice(0, n), GRUPOS = [2, 3, 4, 5];
const CTX: Contexto = { semilla: 1, parte: [0, 1], listas: [], problemas: [] };
const una = <D>(id: JuegoId, g: Puesto[], semilla: number, ronda = 0, usadas: number[] = [], ctx = CTX) => JUEGOS[id].nueva(g, ronda, azar(semilla), null, usadas, ctx) as D;
const ver = <J extends VistaJuego["j"]>(id: J, d: unknown, p: Puesto, g: Puesto[], fin = false) => JUEGOS[id].ver(d, p, g, 0, fin) as Extract<VistaJuego, { j: J }>;
const juega = (id: JuegoId, d: unknown, p: Puesto, m: Record<string, unknown>, g: Puesto[]) => JUEGOS[id].jugar(d, p, m, g, 0);

test("textos: hay de sobra para tres semanas sin repetir y nada se parece demasiado", () => {
  for (const l of [TEMAS_ESCALA.map((t) => t.tema), [...TEMAS_MENTIRA], [...COSAS_TRUEQUE], DIBUJITOS.map((d) => d.join())]) assert.equal(new Set(l).size, l.length);
  for (const [n, juntas] of [[TEMAS_ESCALA.length, 3], [TEMAS_MENTIRA.length, 3], [DIBUJITOS.length, 3]]) assert.ok(n >= juntas * 10, `${n} para ${juntas} juntas de hasta diez rondas`);
  const dibujos = readFileSync("app/academia/_ui/Cosita.tsx", "utf8"); for (const c of COSAS_TRUEQUE) assert.match(dibujos, new RegExp(`\\n  ${c}: \\["#[0-9a-f]{6}", "([.#]{8}( |")){8}`), `«${c}» tiene su dibujo`);
  // Nada sobre el cuerpo, el dinero, la familia ni la pareja de alguien.
  assert.ok(!/cuerpo|peso\b|novi|beso|dinero|papás|mamá|papá|casa de/i.test(JSON.stringify([TEMAS_ESCALA, TEMAS_MENTIRA])));
  for (const [i, d] of DIBUJITOS.entries()) {
    assert.ok(d.length === LADO && d.every((r) => /^[.#]{6}$/.test(r)), d.join("/")); const b = dibujito(i), n = d.join("").split("#").length - 1;
    assert.ok(n >= 8 && n <= 28, `${i}: ${n} cuadritos`); assert.ok(parecido(b, Array(LADO).fill(0)) < 31 && parecido(b, Array(LADO).fill(63)) < 31, `${i}: con la hoja en blanco no se gana`);
    for (let k = 0; k < i; k++) assert.ok(parecido(b, dibujito(k)) < 34, `${i} y ${k} casi son iguales`);
  }
});

test("Del 1 al 100: nadie ve el número ajeno, se nota la diferencia hablando y quien se adelanta paga", () => {
  for (const n of GRUPOS) for (let s = 1; s <= 120; s++) {
    const g = grupo(n), d = una<Escala>("escala", g, s * 31), ns = d.cartas.map((c) => c.n).sort((a, b) => a - b);
    assert.equal(ns.length, n <= 3 ? n * 2 : n); assert.ok(ns.every((x, i) => x >= 1 && x <= 100 && (!i || x - ns[i - 1] >= 5)));
    for (const p of g) { const v = ver("escala", d, p, g); assert.deepEqual(v.mias.map((c) => c.n), d.cartas.filter((c) => c.de === p).map((c) => c.n).sort((a, b) => a - b)); assert.equal(v.mesa.length, 0); }
    const orden = d.cartas.map((c, i) => ({ ...c, i })).sort((a, b) => a.n - b.n), ajena = orden.find((c) => c.de !== g[0])!;
    for (const mal of [ajena.i, -1, 99, "0", null, 0.5]) assert.equal(juega("escala", d, g[0], { pon: mal }, g), false);
    if (s % 2) { for (const c of orden) { assert.equal(JUEGOS.escala.acabo(d, g, 0), null); assert.ok(juega("escala", d, c.de, { pon: c.i }, g)); assert.equal(juega("escala", d, c.de, { pon: c.i }, g), false, "ya está en la mesa"); } assert.equal(JUEGOS.escala.acabo(d, g, 0), true); assert.ok(Object.values(JUEGOS.escala.medir(d, g)).every((m) => m!.acerto === true)); }
    else { const u = orden.at(-1)!; assert.ok(juega("escala", d, u.de, { pon: u.i }, g)); assert.equal(d.fallas, orden.length - 1); assert.equal(JUEGOS.escala.acabo(d, g, 0), false, "el más grande primero: todos se quedaron atrás"); assert.equal(JUEGOS.escala.medir(d, g)[u.de]!.acerto, false); }
    assert.equal(ver("escala", d, g[0], g, true).mesa.length, d.cartas.length);
  }
});

test("Dibújalo: solo quien describe ve el dibujo, se gana con unos pocos errores y en blanco no", () => {
  for (const n of GRUPOS) for (let s = 1; s <= 60; s++) {
    const g = grupo(n), d = una<Dibujalo>("dibujalo", g, s * 17, s % 5), b = dibujito(d.cual), pintan = g.filter((p) => p !== d.describe); assert.equal(d.describe, g[(s % 5) % n]);
    for (const p of g) assert.deepEqual(ver("dibujalo", d, p, g).dibujo, p === d.describe ? b : null);
    for (const mal of [null, [], [1, 2, 3], [64, 0, 0, 0, 0, 0], [-1, 0, 0, 0, 0, 0], ["1", 0, 0, 0, 0, 0], "######"]) assert.equal(juega("dibujalo", d, pintan[0], { pinta: mal }, g), false);
    assert.equal(juega("dibujalo", d, d.describe, { pinta: b }, g), false, "quien describe no pinta");
    const errores = [0, 5, 6][s % 3], hizo = b.map((r) => r); for (let k = 0; k < errores; k++) hizo[k] ^= 1;
    for (const p of pintan) { assert.equal(JUEGOS.dibujalo.acabo(d, g, 0), null); assert.ok(juega("dibujalo", d, p, { pinta: hizo }, g)); assert.equal(juega("dibujalo", d, p, { pinta: b }, g), false, "ya lo mandó"); }
    assert.equal(JUEGOS.dibujalo.acabo(d, g, 0), errores <= 5); const m = JUEGOS.dibujalo.medir(d, g); assert.equal(m[d.describe]!.papel, "describe"); assert.equal(m[pintan[0]]!.parecido, Math.round((36 - errores) / 36 * 100));
    assert.equal(Object.keys(ver("dibujalo", d, g[0], g, true).fin!.hicieron).length, n - 1);
  }
  const g = grupo(3), d = una<Dibujalo>("dibujalo", g, 5); assert.equal(JUEGOS.dibujalo.acabo(d, g, 157_000), false, "si se acaba el tiempo sin dibujo, se pierde");
});

test("Dos verdades y una mentira: nadie sabe cuál es hasta que votan todos, y a cada quien le toca contar", () => {
  for (const n of GRUPOS) for (let s = 1; s <= 60; s++) {
    const g = grupo(n), d = una<Mentira>("mentira", g, s * 13, s % 5), otros = g.filter((p) => p !== d.cuenta), era = s % 3; assert.equal(d.cuenta, g[(s % 5) % n]);
    assert.equal(juega("mentira", d, otros[0], { creo: 0 }, g), false, "todavía no cuenta nada"); for (const mal of [3, -1, "1", null]) assert.equal(juega("mentira", d, d.cuenta, { mia: mal }, g), false);
    assert.equal(juega("mentira", d, otros[0], { mia: 1 }, g), false); assert.ok(juega("mentira", d, d.cuenta, { mia: era }, g)); assert.equal(juega("mentira", d, d.cuenta, { mia: (era + 1) % 3 }, g), false, "ya no se cambia");
    for (const p of otros) { const v = ver("mentira", d, p, g); assert.ok(v.marco && v.mia === null && v.fin === null); }
    const atinan = Math.ceil(otros.length / 2) - (s % 2); for (const [i, p] of otros.entries()) { assert.equal(JUEGOS.mentira.acabo(d, g, 0), null); assert.ok(juega("mentira", d, p, { creo: i < atinan ? era : (era + 1) % 3 }, g)); }
    assert.equal(JUEGOS.mentira.acabo(d, g, 0), s % 2 === 0); assert.equal(ver("mentira", d, otros[0], g, true).fin!.era, era); assert.equal(JUEGOS.mentira.medir(d, g)[d.cuenta]!.engano, otros.length - atinan);
  }
});

test("El trueque: siempre se puede, nadie ve lo ajeno y nada se pierde ni se inventa en un cambio", () => {
  for (const n of GRUPOS) for (const ronda of [0, 2, 5]) { let gana = 0; for (let s = 1; s <= 60; s++) {
    const g = grupo(n), az = azar(s * 97 + n), d = una<Trueque>("trueque", g, s * 7 + n, ronda), todo = () => g.flatMap((p) => d.manos[p]!).sort().join(), antes = todo();
    assert.equal(new Set(Object.values(d.pide)).size, n); for (const p of g) { assert.ok(d.manos[p]!.filter((c) => c === d.pide[p]).length <= 1); const v = ver("trueque", d, p, g); assert.deepEqual(v.mias, d.manos[p]!.map((c) => COSAS_TRUEQUE[c])); assert.ok(!/"pide"|"manos"/.test(JSON.stringify(v))); }
    const [a, b] = g; for (const mal of [{ da: 3, a_quien: b }, { da: 0, a_quien: a }, { da: 0, a_quien: "__proto__" }, { da: "0", a_quien: b }, { de: b, toma: 0 }, { de: "nadie" }, { quita: true }, {}]) assert.equal(juega("trueque", d, a, mal, g), false, JSON.stringify(mal));
    let r: boolean | null = null; for (let t = 0; r === null && t < 500; t++) for (const p of g) { const m = trueca(d, p, g, az); if (m) { assert.ok(juega("trueque", d, p, m, g), JSON.stringify(m)); assert.equal(todo(), antes); } r = JUEGOS.trueque.acabo(d, g, 0); if (r !== null) break; }
    assert.ok(d.cambios <= d.max); if (r) { gana++; assert.ok(g.every((p) => JUEGOS.trueque.medir(d, g)[p]!.completo)); }
  } assert.ok(gana >= 57, `${n} personas, ronda ${ronda}: platicando se gana casi siempre (${gana} de 60)`); }
  // Con los cambios contados, uno se acaba si nadie se pone de acuerdo.
  const g = grupo(3), d = una<Trueque>("trueque", g, 3, 4); d.cambios = d.max; assert.equal(JUEGOS.trueque.acabo(d, g, 0), false);
});
