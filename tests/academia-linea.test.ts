import test from "node:test";
import assert from "node:assert/strict";
import type { Puesto } from "@/lib/academia/futbol";
import { EN_LINEA, SE_CORTO, TIMBRA, colgar, contestar, marcar, marcarA, mirarLinea, noContesto, verLinea, verse, vistas, type Linea, type PasoLinea } from "@/lib/academia/linea";

const T0 = 1_800_000_000_000, SEG = 1_000, S = (p: Puesto) => `${p.slice(0, 5)}sesion1`;
const bien = (r: PasoLinea): Linea => { assert.equal(r.error, undefined, r.error); return r.l; };
/** Pasa el tiempo con todos los que se dicen dando señales cada cuatro segundos. */
function pasa(l: Linea, de: number, seg: number, vivos: Puesto[]): Linea { for (let t = 4; t <= seg; t += 4) for (const p of vivos) l = mirarLinea(l, p, S(p), de + t * SEG).l; return l; }
const ev = (l: Linea, tipo: string) => (l.ev ?? []).filter((x) => x.tipo === tipo);

test("marcar, contestar y colgar: a cada quien se le cuenta el rato en que había con quién hablar", () => {
  let l = bien(marcar(null, "finanzas", S("finanzas"), "prensa", T0));
  assert.deepEqual(verLinea(l, "prensa", S("prensa"), T0).entra, { id: "l1", de: "finanzas", con: [] });
  assert.deepEqual(verLinea(l, "finanzas", S("finanzas"), T0).llamada, { id: "l1", junta: null, aqui: true, van: null, gente: [], timbra: [{ p: "prensa", enLinea: false }] });
  // Los demás no se enteran de quién habla con quién.
  const otro = verLinea(l, "operaciones", S("operaciones"), T0); assert.equal(otro.llamada, null); assert.equal(otro.entra, null); assert.deepEqual(otro.juntas, []);
  l = pasa(l, T0, 8, ["finanzas", "prensa"]);
  l = bien(contestar(l, "prensa", S("prensa"), "l1", T0 + 8 * SEG));
  assert.deepEqual(verLinea(l, "prensa", S("prensa"), T0 + 8 * SEG).llamada, { id: "l1", junta: null, aqui: true, van: 0, gente: [{ p: "finanzas", s: S("finanzas") }], timbra: [] });
  l = pasa(l, T0 + 8 * SEG, 60, ["finanzas", "prensa"]);
  l = bien(colgar(l, "prensa", S("prensa"), T0 + 68 * SEG));
  assert.equal(l.llamadas.length, 0); assert.equal(verLinea(l, "finanzas", S("finanzas"), T0 + 68 * SEG).llamada, null);
  assert.deepEqual(ev(l, "llamada"), [{ puesto: "prensa", tipo: "llamada", dato: { seg: 60, personas: 2, marco: false } }, { puesto: "finanzas", tipo: "llamada", dato: { seg: 60, personas: 2, marco: true } }]);
});

test("nadie contesta: deja de timbrar sola, queda la llamada perdida y quien marcó se entera", () => {
  let l = bien(marcar(null, "finanzas", S("finanzas"), "prensa", T0));
  l = pasa(l, T0, TIMBRA / SEG, ["finanzas"]); const t = T0 + TIMBRA;
  assert.equal(l.llamadas.length, 0); assert.deepEqual(verLinea(l, "finanzas", S("finanzas"), t).quedo, { a: "prensa", como: "sola", hora: t });
  assert.deepEqual(verLinea(l, "prensa", S("prensa"), t).perdidas, [{ de: "finanzas", hora: t }]); assert.equal(ev(l, "llamada").length, 0);
  l = bien(vistas(l, "prensa")); assert.deepEqual(verLinea(l, "prensa", S("prensa"), t).perdidas, []); assert.equal(vistas(l, "prensa").guardar, false);
  // Dijo que no: se sabe luego luego y no le queda como perdida.
  l = bien(marcar(l, "finanzas", S("finanzas"), "prensa", t)); l = bien(noContesto(l, "prensa", l.llamadas[0].id, t + SEG));
  assert.equal(l.llamadas.length, 0); assert.deepEqual(verLinea(l, "finanzas", S("finanzas"), t + SEG).quedo, { a: "prensa", como: "no", hora: t + SEG }); assert.deepEqual(verLinea(l, "prensa", S("prensa"), t + SEG).perdidas, []);
  assert.match(contestar(l, "prensa", S("prensa"), "l2", t + 2 * SEG).error!, /colgaron/);
  // Con cuatro que no entraron en diez minutos, ya no se le insiste.
  for (let i = 0; i < 2; i++) { l = bien(marcar(l, "finanzas", S("finanzas"), "prensa", t + (3 + i) * SEG)); l = bien(noContesto(l, "prensa", l.llamadas[0].id, t + (3 + i) * SEG)); }
  assert.match(marcar(l, "finanzas", S("finanzas"), "prensa", t + 6 * SEG).error!, /varias veces/); assert.equal(marcar(l, "finanzas", S("finanzas"), "prensa", t + 11 * 60 * SEG).error, undefined);
});

test("ocupado: no se le interrumpe, pero le aparece que le marcaron", () => {
  let l = bien(marcar(null, "finanzas", S("finanzas"), "prensa", T0)); l = bien(contestar(l, "prensa", S("prensa"), "l1", T0));
  const r = marcar(l, "operaciones", S("operaciones"), "prensa", T0 + SEG); assert.match(r.error!, /otra llamada/); assert.equal(r.l.llamadas.length, 1); assert.equal(verLinea(r.l, "prensa", S("prensa"), T0 + SEG).perdidas[0].de, "operaciones");
  assert.match(marcar(l, "operaciones", S("operaciones"), "deportiva", T0, "Está en junta.").error!, /junta/);
  assert.match(marcar(l, "finanzas", S("finanzas"), "finanzas", T0).error!, /Elige/); assert.match(marcar(l, "finanzas", S("finanzas"), "nadie" as Puesto, T0).error!, /Elige/);
});

test("se suman más personas a la misma llamada, y si alguien pierde la señal los demás siguen", () => {
  let l = bien(marcar(null, "deportiva", S("deportiva"), "finanzas", T0)); l = bien(contestar(l, "finanzas", S("finanzas"), "l1", T0));
  l = bien(marcar(l, "finanzas", S("finanzas"), "prensa", T0 + SEG)); assert.equal(l.llamadas.length, 1); assert.deepEqual(verLinea(l, "prensa", S("prensa"), T0 + SEG).entra, { id: "l1", de: "finanzas", con: ["deportiva"] });
  l = bien(contestar(l, "prensa", S("prensa"), "l1", T0 + 2 * SEG)); assert.equal(verLinea(l, "deportiva", S("deportiva"), T0 + 2 * SEG).llamada!.gente.length, 2);
  // Prensa se queda sin internet.
  l = pasa(l, T0 + 2 * SEG, SE_CORTO / SEG + 4, ["deportiva", "finanzas"]); const t = T0 + 2 * SEG + SE_CORTO + 4 * SEG;
  assert.deepEqual(verLinea(l, "deportiva", S("deportiva"), t).llamada!.gente.map((g) => g.p), ["finanzas"]);
  // Regresa sola a la misma llamada, aunque sea con otra pestaña.
  l = bien(contestar(l, "prensa", "otrasesion1", "l1", t)); assert.equal(verLinea(l, "deportiva", S("deportiva"), t).llamada!.gente.find((g) => g.p === "prensa")!.s, "otrasesion1");
  assert.equal(verLinea(l, "prensa", S("prensa"), t).llamada!.aqui, false); assert.equal(colgar(l, "prensa", S("prensa"), t).guardar, false);
  // Quien nunca estuvo no se puede meter.
  assert.match(contestar(l, "operaciones", S("operaciones"), "l1", t).error!, /colgaron/);
});

test("llamar a todos: le timbra a quien se pueda, y solo es error si no le timbró a nadie", () => {
  let l = bien(marcar(null, "prensa", S("prensa"), "operaciones", T0)); l = bien(contestar(l, "operaciones", S("operaciones"), "l1", T0));
  const a = (...p: Puesto[]) => p.map((q) => ({ p: q, ocupado: q === "patrocinios" ? "Está en junta." : "" })), r = marcarA(l, "deportiva", S("deportiva"), a("finanzas", "patrocinios", "prensa"), T0 + SEG);
  assert.equal(r.error, undefined); assert.deepEqual(verLinea(r.l, "deportiva", S("deportiva"), T0 + SEG).llamada!.timbra.map((x) => x.p), ["finanzas"]);
  // A quien no se le pudo interrumpir le aparece que le marcaron.
  for (const p of ["patrocinios", "prensa"] as const) assert.equal(verLinea(r.l, p, S(p), T0 + SEG).perdidas[0].de, "deportiva");
  const nadie = marcarA(l, "deportiva", S("deportiva"), a("patrocinios", "prensa"), T0 + SEG); assert.match(nadie.error!, /junta/); assert.equal(verLinea(nadie.l, "deportiva", S("deportiva"), T0 + SEG).llamada, null);
  assert.match(marcarA(l, "deportiva", S("deportiva"), [], T0).error!, /Elige/);
});

test("la videollamada de la junta espera a los demás, y la que ya traían se vuelve la de la junta", () => {
  let l = bien(verse(null, "deportiva", S("deportiva"), "karla", T0)); l = pasa(l, T0, 120, ["deportiva"]); assert.equal(l.llamadas.length, 1, "sola en la junta sí se queda");
  assert.deepEqual(verLinea(l, "finanzas", S("finanzas"), T0 + 120 * SEG).juntas, [{ junta: "karla", gente: ["deportiva"] }]);
  l = bien(verse(l, "finanzas", S("finanzas"), "karla", T0 + 120 * SEG)); assert.equal(l.llamadas.length, 1); assert.equal(verLinea(l, "finanzas", S("finanzas"), T0 + 120 * SEG).llamada!.gente[0].p, "deportiva");
  l = bien(colgar(l, "deportiva", S("deportiva"), T0 + 130 * SEG)); assert.equal(l.llamadas.length, 1); l = bien(colgar(l, "finanzas", S("finanzas"), T0 + 131 * SEG)); assert.equal(l.llamadas.length, 0);
  assert.deepEqual(ev(l, "llamada").map((x) => [x.puesto, x.dato.seg, x.dato.acuerdo]), [["deportiva", 10, "karla"], ["finanzas", 10, "karla"]]);
  let m = bien(marcar(null, "prensa", S("prensa"), "finanzas", T0)); m = bien(contestar(m, "finanzas", S("finanzas"), "l1", T0)); m = bien(verse(m, "finanzas", S("finanzas"), "karla", T0 + SEG));
  assert.equal(m.llamadas.length, 1); assert.equal(m.llamadas[0].junta, "karla"); assert.equal(verLinea(m, "prensa", S("prensa"), T0 + SEG).llamada!.gente[0].p, "finanzas");
  // Cambiarse de llamada cierra la otra: nadie habla en dos lados.
  m = bien(marcar(m, "operaciones", S("operaciones"), "deportiva", T0 + SEG)); m = bien(contestar(m, "deportiva", S("deportiva"), "l2", T0 + SEG)); m = bien(verse(m, "deportiva", S("deportiva"), "karla", T0 + 2 * SEG));
  assert.deepEqual(m.llamadas.map((x) => x.id), ["l1"]); assert.equal(Object.keys(m.llamadas[0].gente).length, 3);
});

test("quién tiene la semana abierta, y no se escribe en la base de más", () => {
  let l = mirarLinea(null, "finanzas", S("finanzas"), T0).l; assert.deepEqual(verLinea(l, "prensa", S("prensa"), T0 + SEG).enLinea, ["finanzas"]); assert.deepEqual(verLinea(l, "prensa", S("prensa"), T0 + EN_LINEA).enLinea, []);
  assert.equal(mirarLinea(l, "finanzas", S("finanzas"), T0 + 4 * SEG).guardar, false); assert.equal(mirarLinea(l, "finanzas", S("finanzas"), T0 + 25 * SEG).guardar, true);
  l = bien(marcar(l, "finanzas", S("finanzas"), "prensa", T0)); l = bien(contestar(l, "prensa", S("prensa"), "l1", T0));
  assert.equal(mirarLinea(l, "finanzas", S("finanzas"), T0 + 3 * SEG).guardar, false); assert.equal(mirarLinea(l, "finanzas", S("finanzas"), T0 + 6 * SEG).guardar, true);
  // Nunca se le quedan datos de la red de nadie: solo quién, cuándo y qué tan largo.
  assert.ok(!/sdp|candidate|ice/i.test(JSON.stringify(l)));
});

test("cualquier orden de toques: nadie queda en dos llamadas ni timbrando para siempre", () => {
  let x = 7; const azar = (n: number) => { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return (x >>> 8) % n; }, P = ["deportiva", "finanzas", "patrocinios", "prensa", "operaciones"] as const;
  let l: Linea | null = null, t = T0;
  for (let i = 0; i < 20_000; i++) {
    t += azar(5_000); const p = P[azar(5)], q = P[azar(5)], id = `l${Math.max(1, (l?.n ?? 0) - azar(3))}`, r: PasoLinea = [() => marcar(l, p, S(p), q, t), () => contestar(l, p, S(p), id, t), () => noContesto(l, p, id, t), () => colgar(l, p, S(p), t), () => verse(l, p, S(p), azar(2) ? "karla" : "cometa", t), () => mirarLinea(l, p, S(p), t), () => vistas(l, p)][azar(7)]();
    l = r.l;
    for (const y of P) { assert.ok(l.llamadas.filter((c) => c.gente[y]).length <= 1, "en dos llamadas"); assert.ok(l.llamadas.filter((c) => c.timbra[y]).length <= 1, "dos timbres"); assert.ok(!l.llamadas.some((c) => c.gente[y] && c.timbra[y]), "se marca a sí"); }
    assert.ok(l.perdidas.length <= 40); assert.ok(l.llamadas.filter((c) => c.junta === "karla").length <= 1);
    for (const e of l.ev ?? []) assert.ok(Object.values(e.dato).every((v) => typeof v !== "number" || (Number.isFinite(v) && v >= 0)), JSON.stringify(e));
    delete l.ev;
  }
  for (const p of P) l = mirarLinea(l, p, S(p), t + 120 * SEG).l; assert.deepEqual(l!.llamadas, []);
});
