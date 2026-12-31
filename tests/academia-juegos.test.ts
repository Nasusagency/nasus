import test from "node:test";
import assert from "node:assert/strict";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { JUEGOS, MONEDAS, destaparCaja, solucionesDe, type Comun, type Contexto, type Cuanto, type Fuerte, type Infiltrado, type JuegoId, type Orden, type Retrato, type VistaJuego } from "@/lib/academia/juegos";
import { CLASE, DUELE, HIELO, JUEGO_CLUB, LISTAS, PALABRAS, PROBLEMAS } from "@/lib/academia/juegos-textos";
import { ACUERDOS } from "@/lib/academia/semana-historia";

const azar = (s: number) => () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const grupo = (n: number) => LISTA_PUESTOS.slice(0, n), GRUPOS = [2, 3, 4, 5];
const CTX: Contexto = { semilla: 1, parte: [0, 1], listas: LISTAS, problemas: PROBLEMAS };
/** Arma `n` rondas seguidas como en una junta. */
function rondas<D>(id: JuegoId, g: Puesto[], semilla: number, n: number): D[] { const az = azar(semilla), usadas: number[] = [], out: D[] = []; for (let i = 0; i < n; i++) out.push(JUEGOS[id].nueva(g, i, az, out[i - 1] ?? null, usadas, CTX) as D); return out; }
const ver = <J extends VistaJuego["j"]>(id: J, d: unknown, p: Puesto, g: Puesto[], t = 0, fin = false) => JUEGOS[id].ver(d, p, g, t, fin) as Extract<VistaJuego, { j: J }>;

test("textos: cada acuerdo tiene su juego, a quién le duele y qué clase de secreto trae cada quien", () => {
  assert.equal(new Set(Object.values(JUEGO_CLUB)).size, 6);
  for (const a of ACUERDOS) {
    assert.ok(JUEGOS[JUEGO_CLUB[a.id]], a.id); assert.deepEqual(Object.keys(CLASE[a.id]).sort(), Object.keys(a.sabes).sort(), a.id);
    const d = DUELE[a.id]; assert.equal(new Set(d.quienes).size, 4); for (const p of d.por) { assert.ok(p.a.length && p.a.every((i) => i >= 0 && i < 4)); assert.ok(p.porque.length > 20); }
    // Lo que se destapa ahí no puede contar el secreto de nadie: Cometa lesionado, la nómina incompleta o el favor de Ramiro.
    if (a.id !== "cometa") assert.ok(!/Cometa|tobillo|nómina|recibos|favor/.test(JSON.stringify(d)), a.id);
  }
  assert.ok(HIELO.length >= 18 && new Set(HIELO).size === HIELO.length); assert.ok(HIELO.every((h) => h.startsWith("¿Quién") && h.endsWith("?")));
  const w = PALABRAS.flat(); assert.equal(new Set(w).size, w.length, "ninguna palabra se repite"); for (const l of LISTAS) assert.ok(l.de.length >= 6 && new Set(l.de).size === l.de.length);
  for (const id of Object.keys(JUEGOS) as JuegoId[]) for (const n of GRUPOS) assert.equal(JUEGOS[id].regla(n).length, 3);
});

test("El infiltrado: nadie ve la palabra de otro, hablan en orden y se escapa si no lo señala la mayoría", () => {
  for (const n of GRUPOS) for (let s = 1; s <= 150; s++) {
    const g = grupo(n), [d] = rondas<Infiltrado>("infiltrado", g, s * 31, 1), pal = Object.fromEntries(g.map((p) => [p, ver("infiltrado", d, p, g).palabra])), dos = new Set(Object.values(pal));
    assert.equal(dos.size, d.raro ? 2 : 1); if (n > 2) assert.ok(d.raro);
    for (const p of g) { const v = JSON.stringify(ver("infiltrado", d, p, g)); assert.ok(!/raro|"dice"/.test(v)); for (const x of dos) if (x !== pal[p]) assert.ok(!v.includes(`"${x}"`)); }
    const J = JUEGOS.infiltrado; assert.equal(J.jugar(d, g[1], { pista: true }, g, 0), false, "no es su turno"); assert.equal(J.jugar(d, g[0], { voto: g[1] }, g, 0), false, "todavía hablan");
    let k = 0; while (ver("infiltrado", d, g[0], g).turno) { assert.ok(J.jugar(d, ver("infiltrado", d, g[0], g).turno!, { pista: true }, g, 0)); assert.ok(++k < 20); }
    assert.equal(k, n === 2 ? 6 : n * 2);
    if (n === 2) { for (const p of g) assert.ok(J.jugar(d, p, { voto: s % 2 ? (d.raro ? "distinta" : "igual") : "igual" }, g, 0)); assert.equal(J.acabo(d, g, 0), s % 2 ? true : !d.raro); continue; }
    assert.equal(J.jugar(d, g[0], { voto: g[0] }, g, 0), false); assert.equal(J.jugar(d, g[0], { voto: "__proto__" }, g, 0), false);
    const otro = g.find((p) => p !== d.raro)!; for (const p of g) { assert.equal(J.acabo(d, g, 0), null); assert.ok(J.jugar(d, p, { voto: p === d.raro ? otro : s % 2 ? d.raro! : p === otro ? d.raro! : otro }, g, 0)); }
    assert.equal(J.acabo(d, g, 0), s % 2 === 1); assert.equal(ver("infiltrado", d, otro, g, 0, true).fin!.raro, d.raro);
    assert.equal(Object.values(J.medir(d, g)).filter((m) => m!.raro).length, 1);
  }
});

test("El orden: siempre hay una sola respuesta, y sin las reglas de cualquiera de ellos no se puede saber", () => {
  const cuantas: number[] = []; let lista = 0;
  for (const n of GRUPOS) for (let s = 1; s <= 25; s++) for (const d of rondas<Orden>("orden", grupo(n), s * 97, 4)) {
    const g = grupo(n), k = d.piezas.length, r = d.reglas.map((x) => x.r); cuantas.push(r.length); lista++;
    const sol = solucionesDe(r, k); assert.equal(sol.length, 1); assert.deepEqual(sol[0].map((_, l) => sol[0].indexOf(l)), d.bien);
    for (const p of g) { assert.ok(d.reglas.some((x) => x.de === p), `${p} sin reglas con ${n}`); assert.ok(solucionesDe(d.reglas.filter((x) => x.de !== p).map((x) => x.r), k).length > 1, "todos hacen falta"); }
    assert.notDeepEqual(d.mesa, d.bien);
    const v = ver("orden", d, g[0], g); assert.equal(v.reglas.length, v.cuantas[g[0]]); assert.equal(v.fin, null); assert.ok(!/undefined/.test(JSON.stringify(v)));
    const J = JUEGOS.orden; for (const mal of [[0, 0], [0, k], [-1, 1], ["0", 1], [0.5, 1], [], null]) assert.equal(J.jugar(d, g[0], { cambia: mal }, g, 0), false);
    // Tres intentos mal y se pierde; bien y se gana. Mover algo borra los «Así va».
    const e = structuredClone(d); for (const p of g) J.jugar(e, p, { asi: true }, g, 0); assert.equal(e.fallas, 1); assert.ok(e.rotas! > 0); J.jugar(e, g[0], { asi: true }, g, 0); J.jugar(e, g[1], { cambia: [0, 1] }, g, 0); assert.deepEqual(e.listos, []);
    for (let i = 0; i < 2; i++) for (const p of g) J.jugar(e, p, { asi: true }, g, 0); if (!e.resuelto) assert.equal(J.acabo(e, g, 0), false);
    for (let l = 0; l < k; l++) if (d.mesa[l] !== d.bien[l]) assert.ok(J.jugar(d, g[l % n], { cambia: [l, d.mesa.indexOf(d.bien[l])] }, g, 0));
    for (const p of g) J.jugar(d, p, { asi: true }, g, 0); assert.equal(J.acabo(d, g, 0), true);
    assert.equal(Object.values(J.medir(d, g)).reduce((a, m) => a + (m!.movio as number), 0) > 0, true);
  }
  assert.ok(Math.max(...cuantas) <= 10, `a nadie le tocan demasiadas: ${Math.max(...cuantas)}`); assert.equal(lista, 400);
});

test("¿Cuánto es?: la cuenta sale cerrada, a todos les llega algo y nadie ve el dato de otro", () => {
  for (const [i, f] of PROBLEMAS.entries()) for (let s = 1; s <= 60; s++) { const q = f(azar(s * 7 + i)); assert.ok(Number.isInteger(q.total) && q.total > 0, `${i} ${q.total}`); assert.ok(!q.sirven.some((t) => new RegExp(`(?<![\\d,.])${q.total.toLocaleString("es-MX")}(?![\\d]|,\\d)`).test(t)), `${i}: un dato ya dice ${q.total}`); assert.ok(q.sirven.length + q.sobran.length >= 5 && q.sirven.length >= 3); assert.ok(!/undefined|NaN|Infinity/.test(JSON.stringify(q))); assert.ok(!/\d\.\d/.test(q.como), q.como); }
  for (const n of GRUPOS) for (let s = 1; s <= 40; s++) for (const d of rondas<Cuanto>("cuanto", grupo(n), s * 13, 3)) {
    const g = grupo(n), J = JUEGOS.cuanto, todas = g.flatMap((p) => d.pistas[p]!); for (const p of g) assert.ok(d.pistas[p]!.length >= 1 && d.pistas[p]!.length <= 3, `${n}: ${d.pistas[p]!.length}`);
    for (const x of d.q.sirven) assert.equal(todas.filter((y) => y === x).length, 1);
    assert.deepEqual(ver("cuanto", d, g[0], g).pistas, [], "primero a ojo"); assert.equal(J.jugar(d, g[0], { numero: "5" }, g, 0), false); assert.equal(J.jugar(d, g[0], { numero: NaN }, g, 0), false);
    for (const p of g) assert.ok(J.jugar(d, p, { numero: d.q.total * 3 }, g, 0));
    for (const p of g) { const v = JSON.stringify(ver("cuanto", d, p, g)); for (const q of g) if (q !== p) for (const x of d.pistas[q]!) assert.ok(!v.includes(x)); assert.ok(!v.includes(d.q.como)); }
    // Uno se equivoca: los demás ya quedaron y solo él corrige.
    for (const p of g) assert.ok(J.jugar(d, p, { numero: p === g[0] ? d.q.total * 2 : d.q.total }, g, 0)); assert.equal(J.acabo(d, g, 0), null); assert.equal(J.jugar(d, g[1], { numero: 1 }, g, 0), false);
    assert.ok(J.jugar(d, g[0], { numero: d.q.total }, g, 0)); assert.equal(J.acabo(d, g, 0), true); const m = J.medir(d, g); assert.equal(m[g[0]]!.a_la_primera, false); assert.equal(m[g[1]]!.a_la_primera, true); assert.equal(m[g[0]]!.ojo_falla, 200);
  }
});

test("La caja común: poner conviene a todos, no poner le conviene a uno, y nada se destapa antes de tiempo", () => {
  for (const n of GRUPOS) {
    const g = grupo(n), J = JUEGOS.comun, juega = (d: Comun, pone: (p: Puesto) => number) => { for (const p of g) assert.ok(J.jugar(d, p, { pone: pone(p) }, g, 0)); return d; };
    const [a, b, c] = [1, 2, 3].map(() => rondas<Comun>("comun", g, 5, 1)[0]); juega(a, () => 10); juega(b, () => 0); juega(c, (p) => (p === g[0] ? 0 : 10));
    assert.ok(a.saldo[g[0]]! > b.saldo[g[0]]!, "si todos ponen, todos ganan más"); assert.ok(c.saldo[g[0]]! > a.saldo[g[0]]!, "quien no pone gana más que los demás"); assert.ok(c.saldo[g[1]]! < a.saldo[g[1]]!);
    assert.equal(J.acabo(a, g, 0), true); if (n > 2) { assert.equal(J.acabo(b, g, 0), null, "falta señalar"); for (const p of g) assert.ok(J.jugar(b, p, { senala: "nadie" }, g, 0)); } assert.equal(J.acabo(b, g, 0), false);
    let tentados = 0; for (let s = 1; s <= 60; s++) { const r = rondas<Comun>("comun", g, s * 11, 6); assert.equal(r[0].tienta, null, "la primera ronda es limpia"); for (const [i, d] of r.entries()) if (d.tienta) { tentados++; assert.notEqual(d.tienta, r[i - 1].tienta);
      for (const p of g) assert.equal(!!ver("comun", d, p, g).tienta, p === d.tienta, "solo lo ve a quien le ofrecen"); } }
    assert.ok(tentados > 150);
    const [x, y] = rondas<Comun>("comun", g, 77, 2); void y; juega(x, (p) => (p === g[0] ? 0 : 10)); const v = JSON.stringify(ver("comun", x, g[1], g, 0, true)); assert.ok(!/"puso"/.test(v)); assert.equal(J.jugar(x, g[0], { pone: 10 }, g, 0), false, "ya puso");
    assert.equal(J.jugar(rondas<Comun>("comun", g, 5, 1)[0], g[0], { pone: 7 }, g, 0), false);
    const fin = destaparCaja(x, g); assert.equal(fin.rondas.at(-1)!.puso[g[0]], 0); assert.equal(fin.rondas.at(-1)!.puso[g[1]], MONEDAS);
  }
  // El saldo pasa de una ronda a otra y con la tentación se cobra el extra.
  const g = grupo(3), az = azar(9), J = JUEGOS.comun; let d = J.nueva(g, 0, az, null, [], CTX) as Comun; for (const p of g) J.jugar(d, p, { pone: 10 }, g, 0); assert.equal(d.saldo[g[0]], 20);
  d = { ...(J.nueva(g, 1, az, d, [], CTX) as Comun), tienta: g[0] }; for (const p of g) J.jugar(d, p, { pone: p === g[0] ? 0 : 10 }, g, 0); assert.equal(d.saldo[g[0]], 20 + 10 + 13 + 8); assert.equal(d.saldo[g[1]], 20 + 13); assert.equal(J.medir(d, g)[g[0]]!.tentado, true);
});

test("La caja fuerte: una sola columna trae todos los botones, y a cada quien le falta la mitad del dato", () => {
  for (const n of GRUPOS) for (let s = 1; s <= 60; s++) for (const [i, d] of rondas<Fuerte>("fuerte", grupo(n), s * 17, 4).entries()) {
    const g = grupo(n), J = JUEGOS.fuerte, buenas = d.columnas.filter((c) => d.botones.every((b) => c.g.includes(b)));
    assert.equal(d.abre, g[i % n], "se turnan"); assert.equal(buenas.length, 1); assert.deepEqual(buenas[0].g.filter((x) => d.botones.includes(x)), d.orden); assert.notDeepEqual(d.botones, d.orden);
    assert.ok(d.columnas.every((c) => c.de !== d.abre && new Set(c.g).size === c.g.length && c.g.length === d.columnas[0].g.length)); for (const p of g) if (p !== d.abre) assert.ok(d.columnas.some((c) => c.de === p));
    const abre = ver("fuerte", d, d.abre, g), otro = ver("fuerte", d, g.find((p) => p !== d.abre)!, g); assert.equal(abre.columnas, null); assert.equal(otro.botones, null); assert.ok(!JSON.stringify([abre, otro]).includes('"orden"')); assert.deepEqual(otro.hechos, []);
    assert.equal(J.jugar(d, g.find((p) => p !== d.abre)!, { aprieta: d.orden[0] }, g, 0), false); assert.equal(J.jugar(d, d.abre, { aprieta: 1 }, g, 0), false);
    const e = structuredClone(d); assert.ok(J.jugar(e, d.abre, { aprieta: d.orden[0] }, g, 0)); assert.equal(J.jugar(e, d.abre, { aprieta: d.orden[0] }, g, 0), false, "ya está prendido"); assert.ok(J.jugar(e, d.abre, { aprieta: d.orden[2] }, g, 0)); assert.equal(e.van, 0, "un error la reinicia"); for (let k = 0; k < 2; k++) J.jugar(e, d.abre, { aprieta: d.orden[1] }, g, 0); assert.equal(J.acabo(e, g, 0), false);
    for (const x of d.orden) assert.ok(J.jugar(d, d.abre, { aprieta: x }, g, 0)); assert.equal(J.acabo(d, g, 0), true); assert.equal(J.acabo(e, g, 1e9), false);
  }
});

test("Retrato hablado: todas las caras son distintas, el tono de piel nunca es la pista y la respuesta no viaja", () => {
  for (const n of GRUPOS) for (let s = 1; s <= 60; s++) for (const [i, d] of rondas<Retrato>("retrato", grupo(n), s * 19, 5).entries()) {
    const g = grupo(n), J = JUEGOS.retrato, otros = g.filter((p) => p !== d.testigo); assert.equal(d.testigo, g[i % n]); assert.equal(new Set(d.caras.map((c) => JSON.stringify(c))).size, d.caras.length); assert.equal(new Set(d.caras.map((c) => c.piel)).size, 1);
    assert.equal(d.caras.length, i < 2 ? 6 : 9);
    const t = ver("retrato", d, d.testigo, g, 0), o = ver("retrato", d, otros[0], g, 0); assert.deepEqual(t.cara, d.caras[d.era]); assert.equal(t.rueda, null); assert.equal(o.cara, null); assert.equal(o.rueda, null, "todavía no ven nada");
    assert.equal(ver("retrato", d, d.testigo, g, d.ve + 3_000).cara, null, "se borra"); const r = ver("retrato", d, otros[0], g, d.ve); assert.equal(r.rueda!.length, d.caras.length); assert.ok(!/"era"/.test(JSON.stringify(r)));
    assert.equal(J.jugar(d, otros[0], { elige: 0 }, g, 0), false, "aún no"); assert.equal(J.jugar(d, d.testigo, { elige: d.era }, g, d.ve), false); assert.equal(J.jugar(d, otros[0], { elige: 9 }, g, d.ve), false);
    for (const p of otros) { assert.equal(J.acabo(d, g, d.ve), null); assert.ok(J.jugar(d, p, { elige: d.era }, g, d.ve)); } assert.equal(J.acabo(d, g, d.ve), true); assert.equal(J.medir(d, g)[d.testigo]!.le_atinaron, 100);
  }
});

test("los diez juegos aguantan cualquier cosa que mande un navegador", () => {
  const az = azar(77), raro = [undefined, null, true, false, -1, 0, 1, 2, 3, 60, 1e9, 0.5, NaN, "", "0", "#ff4d5e", "finanzas", "prensa", "__proto__", "constructor", "x".repeat(4_000), [], [0, 1], [0, 0], [-1], [[0]], {}, { length: 2 }];
  const campos: Record<JuegoId, string[]> = { infiltrado: ["pista", "voto"], orden: ["cambia", "asi"], cuanto: ["numero"], comun: ["pone", "senala"], fuerte: ["aprieta"], retrato: ["elige"], escala: ["pon"], dibujalo: ["pinta"], mentira: ["mia", "creo"], trueque: ["quita", "de", "toma", "da", "a_quien"] }, valieron: Partial<Record<JuegoId, number>> = {};
  for (const id of Object.keys(JUEGOS) as JuegoId[]) for (const n of GRUPOS) {
    const g = grupo(n), J = JUEGOS[id]; for (const d of rondas<Record<string, unknown>>(id, g, n * 13 + id.length, 2)) for (let k = 0; k < 400; k++) {
      const t = 40_000 + k * 100, p = g[Math.floor(az() * n)], m: Record<string, unknown> = {}; for (const c of campos[id]) if (az() < 0.7) m[c] = raro[Math.floor(az() * raro.length)];
      const antes = JSON.stringify(d); let vale = false; assert.doesNotThrow(() => { vale = J.jugar(d, p, m, g, t); }, `${id} ${JSON.stringify(m).slice(0, 200)}`); assert.equal(typeof vale, "boolean"); if (vale) valieron[id] = (valieron[id] ?? 0) + 1; else assert.equal(JSON.stringify(d), antes, `${id}: dijo que no se valía y cambió algo`); assert.ok(JSON.stringify(d).length < antes.length + 400, `${id}: guardó de más`);
      if (J.acabo(d, g, t) !== null) break; for (const q of g) J.ver(d, q, g, t, false);
    }
    const [d] = rondas<Record<string, unknown>>(id, g, n, 1); assert.doesNotThrow(() => { J.acabo(d, g, 1e9); J.medir(d, g); for (const q of g) J.ver(d, q, g, 1e9, true); }, id);
  }
  // Si nada valiera, la prueba no estaría entrando a los juegos.
  for (const id of Object.keys(JUEGOS) as JuegoId[]) if (id !== "fuerte" && id !== "dibujalo") assert.ok((valieron[id] ?? 0) > 3, `${id}: ${valieron[id]}`);
});
