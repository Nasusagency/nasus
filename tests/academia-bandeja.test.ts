import assert from "node:assert/strict";
import { test } from "node:test";
import { asuntoRevuelto, llegan, mueve, vencidos, verPendientes, type Asunto, type Lleva, type Mueve } from "@/lib/academia/bandeja";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { guionDe } from "@/lib/academia/guion";
import { medir } from "@/lib/academia/medir";
import type { Negocio } from "@/lib/academia/negocio";
import { abrirDia, actuar, cerrarDia, vista, type Semana } from "@/lib/academia/semana";
import { T0, crear, falla, hasta, llegan as fichan, ok } from "./academia-historia";

// ── Las reglas, con tres pendientes de mentira ───────────────────────────────
const s = (texto: string, horas = 1) => ({ texto, horas, efecto: { confianza: 1 }, paso: `Pasó: ${texto}` });
const pide = (id: string, mas: Partial<Asunto> = {}): Asunto => ({ id, p: "finanzas", dia: 2, vence: 4, de: "Un cliente", asunto: `Lo de ${id}`, dice: "¿Me ayuda?", opciones: [s("sirve"), s("medias"), s("sale mal", 2)], sirve: 0, tarde: { efecto: { confianza: -3 }, paso: "Se pasó" }, ...mas });
const LISTA = [pide("olvido", { falta: { pregunta: "¿De cuánto?", dice: "De doce." } }), pide("sabe-otro", { toca: { p: "prensa", de: "Meche", sabe: "Son doce." } }), pide("completo", { vence: 15, dia: 13 })], DIAS = 15;
type Mesa = { dia: number; asuntos?: Record<string, Lleva>; jugadores: Partial<Record<Puesto, { apodo: string; lugar: string | null; horas: number }>> };
const mesa = (dia: number, puestos: readonly Puesto[] = LISTA_PUESTOS): Mesa => { const e: Mesa = { dia, jugadores: Object.fromEntries(puestos.map((p) => [p, { apodo: `A-${p}`, lugar: "oficina", horas: 8 }])) }; llegan(e, LISTA); return e; };
const haz = (e: Mesa, p: Puesto, x: Mueve) => { const r = mueve(e, LISTA, DIAS, p, x); assert.ok(!("error" in r), "error" in r ? r.error : ""); return r; };
const no = (e: Mesa, p: Puesto, x: Mueve, re: RegExp) => { const antes = JSON.stringify(e), r = mueve(e, LISTA, DIAS, p, x); assert.match("error" in r ? r.error : "", re, JSON.stringify(x)); assert.equal(JSON.stringify(e), antes, "con un error no cambia nada"); };
const ve = (e: Mesa, p: Puesto) => verPendientes(e, LISTA, DIAS, p, (q) => `A-${q}`);

test("llega el día que toca, una sola vez, y solo a un puesto que alguien ocupa", () => {
  const e = mesa(2); assert.deepEqual(Object.keys(e.asuntos!), ["olvido", "sabe-otro"]); e.asuntos!.olvido.mas = true; llegan(e, LISTA); assert.equal(e.asuntos!.olvido.mas, true, "llamarla otra vez no lo empieza de nuevo");
  assert.equal(mesa(2, ["prensa", "deportiva"]).asuntos, undefined); assert.equal(mesa(1).asuntos, undefined);
  // Si nadie ocupa el puesto que lo sabía, lo averigua el becario: nadie se queda sin poder saberlo.
  const sin = mesa(2, ["finanzas", "deportiva"]); assert.equal(sin.asuntos!["sabe-otro"].sabe, "becario"); assert.deepEqual(ve(sin, "finanzas")[1].sabes, { quien: "El becario", de: "Meche", dice: "Son doce." });
});

test("preguntar no cuesta horas, se contesta al otro día y se puede una vez", () => {
  const e = mesa(2), r = haz(e, "finanzas", { id: "olvido", hace: "preguntar" }); assert.equal(r.horas, undefined); assert.deepEqual(r.anota, [["finanzas", { cual: "olvido", hizo: "pregunto" }]]);
  assert.deepEqual(ve(e, "finanzas")[0].pregunta, { dice: "¿De cuánto?", contesta: null }, "hoy todavía no contesta"); no(e, "finanzas", { id: "olvido", hace: "preguntar" }, /Ya le preguntaste/);
  haz(e, "finanzas", { id: "sabe-otro", hace: "preguntar" }); e.dia = 3; const [a, b] = ve(e, "finanzas"); assert.equal(a.pregunta!.contesta, "De doce."); assert.match(b.pregunta!.contesta!, /Alguien de ustedes/, "dice por dónde buscar, sin decir quién");
  const c = mesa(13); haz(c, "finanzas", { id: "completo", hace: "preguntar" }); c.dia = 14; assert.match(ve(c, "finanzas")[0].pregunta!.contesta!, /eso es todo/);
});

test("el día que vence ya no da tiempo de preguntar, salvo que se pidan más días; y se dan una vez", () => {
  const e = mesa(2); e.dia = 4; assert.equal(ve(e, "finanzas")[0].puede.preguntar, true, "todavía puede pedir más días y preguntar"); haz(e, "finanzas", { id: "olvido", hace: "mas" }); assert.equal(e.asuntos!.olvido.vence, 6); no(e, "finanzas", { id: "olvido", hace: "mas" }, /Ya te dio más tiempo/);
  e.dia = 6; assert.deepEqual(ve(e, "finanzas").find((x) => x.id === "olvido")!.puede, { preguntar: false, mas: false, pasar: false, regresar: false }); no(e, "finanzas", { id: "olvido", hace: "preguntar" }, /Vence hoy/);
  // Nunca queda para después del último día.
  const c = mesa(13); no(c, "finanzas", { id: "completo", hace: "mas" }, /Ya no quedan más días/);
});

test("pasarlo, regresarlo con lo que se sabe y pedirlo de vuelta", () => {
  const e = mesa(2), id = "sabe-otro"; no(e, "finanzas", { id, hace: "pasar", a_quien: "finanzas" }, /Elige a quién/); no(e, "finanzas", { id, hace: "pasar", a_quien: "__proto__" }, /Elige a quién/); no(e, "prensa", { id, hace: "pasar", a_quien: "deportiva" }, /ya no es tuyo/); no(e, "finanzas", { id, hace: "regresar" }, /es tuyo/); no(e, "finanzas", { id, hace: "tomar" }, /no se puede pedir/);
  const r = haz(e, "finanzas", { id, hace: "pasar", a_quien: "prensa" }); assert.equal(r.avisa![0], "prensa"); assert.ok(!/doce|Meche/.test(JSON.stringify(r)), "el aviso no cuenta nada");
  assert.deepEqual([ve(e, "finanzas").find((x) => x.id === id)!.con, ve(e, "prensa")[0].te, ve(e, "prensa")[0].sabes?.quien], ["A-prensa", "A-finanzas", ""]); assert.equal(ve(e, "finanzas").find((x) => x.id === id)!.opciones.length, 0, "mientras, lo decide la otra persona");
  const b = haz(e, "prensa", { id, hace: "regresar" }); assert.deepEqual(b.anota, [["prensa", { cual: id, hizo: "regreso", sabia: true }]]); assert.deepEqual(ve(e, "finanzas").find((x) => x.id === id)!.sabes, { quien: "A-prensa", de: "Meche", dice: "Son doce." }); assert.deepEqual(ve(e, "prensa"), []);
  // A quien no sabe se le puede pasar igual: lo regresa y dice que de eso no sabe nada.
  haz(e, "finanzas", { id: "olvido", hace: "pasar", a_quien: "deportiva" }); const c = haz(e, "deportiva", { id: "olvido", hace: "regresar" }); assert.match(c.avisa![1], /no sé nada/); assert.equal(c.anota[0][1].sabia, false);
  haz(e, "finanzas", { id: "olvido", hace: "pasar", a_quien: "deportiva" }); haz(e, "finanzas", { id: "olvido", hace: "tomar" }); assert.equal(e.asuntos!.olvido.de, "finanzas"); assert.equal(e.asuntos!.olvido.antes, undefined); e.dia = 4; no(e, "finanzas", { id: "olvido", hace: "pasar", a_quien: "deportiva" }, /Vence hoy/);
  assert.match((mueve(mesa(2, ["finanzas", "prensa"]), LISTA, DIAS, "finanzas", { id, hace: "pasar", a_quien: "deportiva" }) as { error: string }).error, /Elige a quién/, "a un puesto vacío no");
});

test("resolverlo cuesta horas y anota si se consiguió lo que faltaba, nunca si se acertó por suerte", () => {
  const busco = (antes: (e: Mesa) => void, p: Puesto = "finanzas", id = "olvido", i = 0) => { const e = mesa(2); antes(e); const r = haz(e, p, { id, hace: "resolver", i }); return [r.anota[0][1].busco, r.anota.length, r.anota[1]?.[0]]; };
  assert.deepEqual(busco(() => {}), [false, 1, undefined], "contestó sin preguntar, aunque le atinó"); assert.deepEqual(busco((e) => { haz(e, "finanzas", { id: "olvido", hace: "preguntar" }); }), [false, 1, undefined], "preguntó y no esperó la respuesta");
  assert.deepEqual(busco((e) => { haz(e, "finanzas", { id: "olvido", hace: "preguntar" }); e.dia = 3; }, "finanzas", "olvido", 2), [true, 1, undefined], "preguntó, y de todos modos escogió otra cosa");
  assert.deepEqual(busco((e) => { haz(e, "finanzas", { id: "sabe-otro", hace: "pasar", a_quien: "prensa" }); }, "prensa", "sabe-otro"), [undefined, 2, "finanzas"], "lo resolvió quien sabía: a quien se lo pasó le cuenta haberlo buscado");
  const sin = mesa(2, ["finanzas"]); assert.equal(haz(sin, "finanzas", { id: "sabe-otro", hace: "resolver", i: 1 }).anota[0][1].busco, undefined, "si lo averiguó el becario, no dice nada de nadie");
  const e = mesa(2), r = haz(e, "finanzas", { id: "olvido", hace: "resolver", i: 2 }); assert.deepEqual([r.horas, r.hecho, r.anota[0][1].sirve], [2, "Pendiente: Lo de olvido", false]); no(e, "finanzas", { id: "olvido", hace: "resolver", i: 0 }, /ya se cerró/); assert.deepEqual(ve(e, "finanzas")[0].fin, { texto: "sale mal", paso: "Pasó: sale mal" });
  e.dia = 3; assert.ok(!ve(e, "finanzas").some((x) => x.id === "olvido"), "al otro día ya no estorba"); e.jugadores.finanzas!.horas = 0; no(e, "finanzas", { id: "sabe-otro", hace: "resolver", i: 0 }, /te quedan 0/); for (const i of [3, -1, "0", null, 0.5, [0]]) no(mesa(2), "finanzas", { id: "olvido", hace: "resolver", i }, /Escoge una/);
});

test("si se pasa la fecha le cuenta a quien lo traía: ni a quien se lo soltaron ese día ni a quien no vino", () => {
  const vence = (antes: (e: Mesa) => void) => { const e = mesa(2); delete e.asuntos!.olvido; antes(e); e.dia = 4; const v = vencidos(e, LISTA); assert.deepEqual(vencidos(e, LISTA), [], "una sola vez"); return [v.length, v[0]?.de]; };
  assert.deepEqual(vence(() => {}), [1, "finanzas"]); assert.deepEqual(vence((e) => { haz(e, "finanzas", { id: "sabe-otro", hace: "pasar", a_quien: "prensa" }); }), [1, "prensa"]); assert.deepEqual(vence((e) => { e.jugadores.finanzas!.lugar = null; }), [0, undefined]);
  assert.deepEqual(vence((e) => { haz(e, "finanzas", { id: "sabe-otro", hace: "pasar", a_quien: "prensa" }); e.dia = 4; haz(e, "prensa", { id: "sabe-otro", hace: "regresar" }); }), [1, "prensa"], "regresarlo el mismo día que vence no se lo echa a la otra persona");
  const e = mesa(2); assert.deepEqual(vencidos(e, LISTA), [], "todavía no vence");
});

test("en la pantalla nunca se sabe que falta algo, ni quién lo tiene, ni cuál sirve", () => {
  const v = JSON.stringify(ve(mesa(2), "finanzas")); assert.ok(!/doce|Meche|¿De cuánto|prensa|Pasó|Se pasó|"sirve"|"falta"|"toca"/.test(v.replaceAll('"texto":"sirve"', "")), v); assert.deepEqual(ve(mesa(2), "deportiva"), []);
  const van = [0, 0, 0]; for (let semilla = 1; semilla <= 300; semilla++) { const a = asuntoRevuelto(semilla, LISTA[0]); van[a.sirve]++; assert.equal(a.opciones[a.sirve].texto, "sirve"); } assert.ok(van.every((n) => n > 70), String(van));
});

// ── Con la partida de verdad ─────────────────────────────────────────────────
const UNA = { tipo: "distribuidora", giro: "medicinas", lugar: "guadalajara", problema: "desorden" } as Negocio, G = guionDe({ semilla: 5, empresa: UNA });
const suyo = (a: (x: Asunto) => boolean) => G.bandeja!.find(a)!;

test("en el día: gasta horas, mueve las barras, queda en lo que puede reportar y de noche se sabe qué se pasó", () => {
  const a = suyo((x) => x.p === "finanzas" && !!x.toca), q = a.toca!.p; let e = fichan(hasta(crear(UNA), a.dia)); const v = (p: Puesto, z: Semana = e) => vista(z, p, T0).pendientes!.find((x) => x.id === a.id);
  assert.ok(v("finanzas") && !v(q)); assert.ok(vista(e, q, T0).notas.some((n) => n.texto === a.toca!.sabe), "a quien lo sabe le llega como un mensaje más");
  e = ok(e, "finanzas", { a: "asunto", id: a.id, hace: "pasar", a_quien: q }); assert.ok(e.jugadores[q]!.avisos.at(-1)!.texto.includes(a.asunto)); e = ok(e, q, { a: "asunto", id: a.id, hace: "regresar" }); assert.equal(v("finanzas")!.sabes!.dice, a.toca!.sabe);
  const h = e.jugadores.finanzas!.horas, c = e.caja, b = ok(e, "finanzas", { a: "asunto", id: a.id, hace: "resolver", i: a.sirve }); assert.equal(b.jugadores.finanzas!.horas, h - a.opciones[a.sirve].horas); assert.equal(b.caja, c + (a.opciones[a.sirve].efecto.caja ?? 0)); assert.ok(b.jugadores.finanzas!.hechos.some((x) => x.texto === `Pendiente: ${a.asunto}` && !x.delicado)); assert.equal(v("finanzas", b)!.fin!.paso, a.opciones[a.sirve].paso);
  // Nadie lo contesta: la noche del día que vence lo dice, sin decir de quién era, y solo esa noche.
  let z = e; while (z.dia < a.vence || z.fase === "abierto") { if (z.fase === "abierto") z = cerrarDia(z, T0); else z = fichan(abrirDia(z, T0).e); } assert.ok(z.noche.some((l) => l.texto === a.tarde.paso)); assert.equal(v("finanzas", z)!.fin!.texto, null); const j = JSON.stringify(vista(z, "deportiva", T0)); assert.ok(!j.includes(a.dice));
  z = fichan(abrirDia(z, T0).e); assert.ok(!v("finanzas", z)); falla(z, "finanzas", { a: "asunto", id: a.id, hace: "resolver", i: 0 }, /ya se cerró/);
});

test("con una sola persona nada se atora: lo que sabían los demás se lo averigua el becario", () => {
  let e = fichan(hasta(crear(UNA, 5, ["finanzas"]), 2)); for (let d = 2; d <= 15; d++) { for (const x of vista(e, "finanzas", T0).pendientes ?? []) { if (x.fin) continue; const a = suyo((y) => y.id === x.id); if (a.toca) assert.equal(x.sabes!.quien, "El becario"); const r = actuar(e, "finanzas", { a: "asunto", id: x.id, hace: "resolver", i: a.sirve }, T0); assert.equal(r.error, undefined); e = r.e; } e = cerrarDia(e, T0); if (d < 15) e = fichan(abrirDia(e, T0).e); }
  const suyos = G.bandeja!.filter((a) => a.p === "finanzas"); assert.equal(Object.values(e.asuntos!).filter((x) => x.fin?.opcion != null).length, suyos.length); assert.equal(Object.keys(e.asuntos!).length, suyos.length, "a los puestos vacíos no les llega nada");
});

test("lo que se mide: contestar a tiempo y preguntar antes de decidir, desde la cuarta vez y en dos días", () => {
  const ev = (n: number, dato: Record<string, unknown>) => Array.from({ length: n }, (_, i) => ({ junta: null, dia: 2 + i, puesto: "finanzas" as Puesto, tipo: "asunto", dato: { cual: `x${i}`, ...dato } })) as Parameters<typeof medir>[0];
  const de = (n: number, dato: Record<string, unknown>) => { const m = medir(ev(n, dato), "finanzas"); return [m.seguimiento.valor, m.aclarar.valor]; }, hizo = "resolvio", pidio_tiempo = false;
  assert.deepEqual(de(6, { hizo, sirve: false, busco: true, pidio_tiempo }), [100, 100], "preguntó: cuenta aunque después escogiera otra cosa"); assert.deepEqual(de(6, { hizo, sirve: false, busco: false, pidio_tiempo }), [100, 0]);
  assert.deepEqual(de(6, { hizo, sirve: true, busco: false, pidio_tiempo }), [100, null], "le atinó sin preguntar aquí: a lo mejor lo platicaron, y no se supone nada"); assert.deepEqual(de(6, { hizo, sirve: true, pidio_tiempo }), [100, null], "no faltaba nada");
  assert.deepEqual(de(6, { hizo: "vencio", pidio_tiempo }), [0, null]); assert.deepEqual(de(6, { hizo, sirve: true, busco: true, pidio_tiempo: true }), [90, 100], "avisar que hacen falta más días también es cumplir");
  assert.deepEqual(de(3, { hizo, sirve: true, busco: true, pidio_tiempo }), [null, null], "con tres no se dice nada");
});
