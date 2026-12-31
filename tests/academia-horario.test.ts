import test from "node:test";
import assert from "node:assert/strict";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { NIVELES, fecha, franja, hora, horarioDe, leerHorario, posibles, rato, sesiones, siguiente, sugerida, type Horario, type NumNivel } from "@/lib/academia/horario";
import { MAS, abrirDia, actuar, alCorriente, alargar, cerrarDia, entrar, nuevaSemana, ponerHorario, terminarDia, vista, vistaGuia, type Semana } from "@/lib/academia/semana";
import { calendario } from "@/lib/academia/calendario";

const MIN = 60_000, HORA = 60 * MIN, H = horarioDe(1);
/** Lunes 4 de enero de 2027 más `dia`, a esa hora de México. */
const el = (dia: number, h = 14, m = 0) => Date.UTC(2027, 0, 4 + dia, 6 + h, m);
const equipo = (puestos: readonly Puesto[] = LISTA_PUESTOS): Semana => puestos.reduce((e, p) => entrar(e, p, `A-${p}`, `hash-${p}`).e, nuevaSemana({ nombre: "Prueba FC", color: "#00f2ff", semilla: 5 }));
const ficha = (e: Semana, p: Puesto, t: number) => { const r = actuar(e, p, { a: "fichar", lugar: "oficina" }, t); assert.equal(r.error, undefined); return r.e; };
const pon = (e: Semana, x: Parameters<typeof ponerHorario>[1], t: number) => { const r = ponerHorario(e, x, t); assert.equal(r.error, undefined, r.error); return r.e; };

test("de fábrica: hora y media, de 2:00 a 3:30, sin sábados ni domingos; el nivel 3, una vez por semana", () => {
  assert.deepEqual(H, { empieza: 840, dura: 90, dias: [1, 2, 3, 4, 5], cada: 1 }); assert.deepEqual(horarioDe(2), H); assert.equal(horarioDe(3).cada, 7);
  for (const n of [1, 2, 3] as NumNivel[]) assert.deepEqual(leerHorario(horarioDe(n)).h, horarioDe(n), NIVELES[n].nombre);
  horarioDe(1).dias.push(0); assert.deepEqual(horarioDe(1), H, "cambiar una partida no cambia el nivel");
  const e = equipo(); assert.equal(e.nivel, 1); assert.deepEqual(sesiones(H, el(0), 5).map(fecha), ["lunes 4 de enero", "martes 5 de enero", "miércoles 6 de enero", "jueves 7 de enero", "viernes 8 de enero"]);
  assert.equal(franja(el(0), 90), "de 2:00 a 3:30 p.m."); assert.equal(franja(el(0, 11), 90), "de 11:00 a.m. a 12:30 p.m."); assert.deepEqual([45, 60, 90, 120, 150, 75, 840].map(rato), ["45 minutos", "una hora", "hora y media", "2 horas", "2 horas y media", "una hora y 15 minutos", "14 horas"]);
});

test("cada cuántos días: siempre en un día permitido y siempre después", () => {
  const dias = (x: Partial<Horario>, n = 6, d = 0) => sesiones({ ...H, ...x }, el(d), n).map((t) => (t - el(0)) / (24 * HORA));
  assert.deepEqual(dias({}, 7), [0, 1, 2, 3, 4, 7, 8]); assert.deepEqual(dias({ cada: 2 }), [0, 2, 4, 7, 9, 11]); assert.deepEqual(dias({ cada: 3 }), [0, 3, 7, 10, 14, 17]); assert.deepEqual(dias({ cada: 7 }, 3), [0, 7, 14]); assert.deepEqual(dias({ cada: 14 }, 3), [0, 14, 28]);
  assert.deepEqual(dias({ dias: [2, 4] }, 4, 1), [1, 3, 8, 10]); assert.deepEqual(dias({ dias: [6] }, 3, 5), [5, 12, 19]); assert.deepEqual(dias({ dias: [0, 1, 2, 3, 4, 5, 6] }, 8), [0, 1, 2, 3, 4, 5, 6, 7]);
  for (let s = 1; s < 128; s++) for (const cada of [1, 2, 5, 7, 14]) for (const empieza of [420, 840, 1170]) { const h = { empieza, dura: 90, cada, dias: [0, 1, 2, 3, 4, 5, 6].filter((d) => s & (1 << d)) }; let t = posibles(h, el(0), 1)[0]; for (let i = 0; i < 6; i++) { const n = siguiente(h, t); assert.ok(n > t && h.dias.includes(new Date(n - 6 * HORA).getUTCDay()) && (n - 6 * HORA) % (24 * HORA) === empieza * MIN && n - t <= (cada + 6) * 24 * HORA); t = n; } }
  assert.equal(sugerida(H, el(2)), el(7), "en miércoles: el lunes que viene"); assert.equal(sugerida(H, el(0, 13)), el(0), "lunes a la una: hoy mismo"); assert.equal(sugerida(H, el(0, 14)), el(7)); assert.equal(sugerida({ ...H, dias: [2, 4] }, el(2)), el(3), "si no se juega en lunes, el primero que se pueda");
  assert.deepEqual(posibles(H, el(4, 15), 2), [el(7), el(8)]);
});

test("lo que llega del panel se revisa: ni de madrugada, ni sesiones donde no cabe una junta, ni valores raros", () => {
  for (const [x, re] of [[{ dias: [] }, /día de la semana/], [{ dias: ["1", 9, null] }, /día de la semana/], [{ dura: 30 }, /45 minutos/], [{ dura: 90.5 }, /45 minutos/], [{ empieza: 360 }, /7 de la mañana/], [{ empieza: 1300 }, /10 de la noche/], [{ empieza: "840" }, /7 de la mañana/], [{ cada: 0 }, /cada cuántos/], [{ cada: 15 }, /cada cuántos/], [{ dura: Infinity }, /45 minutos/]] as const) assert.match(leerHorario({ ...H, ...x }).error ?? "", re, JSON.stringify(x));
  for (const x of [null, "x", 5, [], {}]) assert.ok(leerHorario(x).error); assert.deepEqual(leerHorario({ ...H, dias: [5, 1, 1, "3", 3], otra: 1 }).h, { ...H, dias: [1, 3, 5] }); assert.equal(leerHorario({ ...H, empieza: 420, dura: 900 }).error, undefined);
});

test("la semana corre sola: cinco sesiones, cierra a su hora y descansa sábado y domingo", () => {
  let e = pon(equipo(), {}, el(-3)); assert.equal(e.abreEn, el(0)); assert.equal(e.fase, "espera"); assert.deepEqual(vista(e, "prensa", el(-3)).faltan, sesiones(H, el(0), 5)); assert.equal(vistaGuia(e).faltan.length, 5);
  assert.equal(alCorriente(e, el(0) - 1), e);
  for (let d = 0; d < 5; d++) { const t = el(d); e = alCorriente(e, t); assert.equal(e.fase, "abierto"); assert.equal(e.dia, d + 1); assert.equal(e.cierraEn, el(d, 15, 30)); assert.equal(vistaGuia(e).sigue, d < 4 ? el(d + 1) : null); e = ficha(e, "prensa", t + MIN); assert.equal(alCorriente(e, t + 89 * MIN), e); e = alCorriente(e, t + 90 * MIN); if (d < 4) { assert.equal(e.fase, "noche"); assert.equal(e.abreEn, el(d + 1)); assert.equal(vista(e, "prensa").faltan.length, 4 - d); } }
  assert.equal(e.fase, "final"); assert.equal(e.abreEn, null); assert.match(ponerHorario(e, {}, el(5)).error!, /ya terminó/);
  // Empezó en jueves: el viernes sigue y luego hasta el lunes.
  let j = alCorriente(pon(equipo(), { cuando: el(3) }, el(2)), el(3)); j = alCorriente(ficha(j, "prensa", el(3)), el(3, 16)); assert.equal(j.abreEn, el(4)); j = alCorriente(ficha(alCorriente(j, el(4)), "prensa", el(4)), el(4, 16)); assert.equal(j.abreEn, el(7));
  // Terminaron antes, o quien guía la abrió más tarde: la siguiente sigue en su lugar.
  assert.equal(cerrarDia(ficha(abrirDia(equipo(), el(0, 14)).e, "prensa", el(0)), el(0, 14, 50)).abreEn, el(1)); const tarde = abrirDia(equipo(), el(0, 18)).e; assert.equal(tarde.cierraEn, el(0, 19, 30), "nadie estrena un día más corto"); assert.equal(terminarDia(ficha(tarde, "prensa", el(0, 18)), el(0, 19, 30)).abreEn, el(1));
});

test("si a una sesión no llega nadie, ese día se juega en la siguiente; a la segunda se detiene y nadie pierde nada", () => {
  const e = alCorriente(pon(equipo(), {}, el(-3)), el(0)), lunes = e.diario.length, a = alCorriente(e, el(0, 15, 31)); assert.deepEqual([a.fase, a.dia, a.pospuesto, a.abreEn, a.ev], ["noche", 1, true, el(1), undefined]);
  for (const k of ["caja", "aficion", "animo", "confianza"] as const) assert.equal(a[k], e[k]); assert.equal(vista(a, "prensa").pospuesto, true); assert.equal(vista(a, "prensa").faltan.length, 5); assert.equal(vistaGuia(a).pospuesto, true);
  // Alguien entra al equipo mientras tanto, y el martes se juega el día que faltaba.
  const b = alCorriente(a, el(1, 14, 1)); assert.deepEqual([b.fase, b.dia, b.pospuesto, b.cierraEn], ["abierto", 1, undefined, el(1, 15, 30)]); assert.equal(b.diario.length, lunes, "el mismo periódico, una vez"); assert.ok(LISTA_PUESTOS.every((p) => /^\d{4}$/.test(b.jugadores[p]!.firma)));
  const s = alCorriente(pon(equipo(["prensa"]), {}, el(-3)), el(0, 16)), n = alCorriente(entrar(s, "finanzas", "Nueva", "x").e, el(1)); assert.match(n.jugadores.finanzas!.firma, /^\d{4}$/, "quien entró entre las dos también tiene su firma del día");
  const c = alCorriente(ficha(b, "prensa", el(1, 14, 5)), el(1, 15, 31)); assert.deepEqual([c.fase, c.dia, c.pospuesto, c.abreEn], ["noche", 1, undefined, el(2)]); const d = alCorriente(c, el(2)); assert.equal(d.dia, 2); assert.equal(d.faltaron, undefined);
  // Nadie volvió a abrir la página en un mes: se detiene en la segunda y espera a quien guía.
  const x = alCorriente(e, el(40)); assert.deepEqual([x.fase, x.dia, x.pospuesto, x.abreEn, x.faltaron], ["noche", 1, true, null, 2]); assert.equal(alCorriente(x, el(50)), x); const y = pon(x, {}, el(40, 9)); assert.equal(y.abreEn, el(42), "sábado 13: sigue el lunes"); assert.equal(alCorriente(y, el(42)).fase, "abierto");
  // El último día también, y si lo mueve quien guía el día se cierra cuando lo cierra.
  let v = equipo(); for (let k = 0; k < 4; k++) v = cerrarDia(ficha(abrirDia(v, el(k)).e, "prensa", el(k)), el(k, 15)); v = alCorriente(alCorriente(v, el(4)), el(4, 16)); assert.deepEqual([v.fase, v.dia, v.pospuesto, v.abreEn], ["noche", 5, true, el(7)]); assert.equal(alCorriente(v, el(7)).fase, "abierto"); assert.equal(vista(v, "prensa").faltan.length, 1);
  const g = pon(equipo(), { ritmo: "guia" }, el(0)); assert.equal(terminarDia(abrirDia(g, el(0)).e, el(0, 15)).pospuesto, undefined);
});

test("quien guía cambia el horario cuando quiera: cuenta desde la siguiente y el día abierto no se mueve", () => {
  const nuevo: Horario = { empieza: 17 * 60, dura: 60, dias: [2, 4], cada: 1 };
  const e = pon(equipo(), { horario: nuevo }, el(0, 9)); assert.equal(e.abreEn, el(1, 17), "el primer martes"); assert.equal(alCorriente(e, el(1, 17)).cierraEn, el(1, 18));
  let a = ficha(alCorriente(pon(equipo(), {}, el(-1)), el(0)), "prensa", el(0)); a = pon(a, { horario: nuevo }, el(0, 14, 30)); assert.equal(a.cierraEn, el(0, 15, 30)); assert.equal(vistaGuia(a).sigue, el(1, 17)); a = alCorriente(a, el(0, 15, 30)); assert.equal(a.abreEn, el(1, 17));
  // Mañana es día feriado: escoge el miércoles, con el día abierto o ya de noche.
  const f = pon(ficha(alCorriente(pon(equipo(), {}, el(-1)), el(0)), "prensa", el(0)), { cuando: el(2) }, el(0, 15)); assert.equal(vistaGuia(f).sigue, el(2)); const n = alCorriente(f, el(0, 15, 30)); assert.equal(n.abreEn, el(2)); assert.equal(n.luego, undefined); assert.equal(alCorriente(ficha(alCorriente(n, el(2)), "prensa", el(2)), el(2, 16)).abreEn, el(3), "después sigue como siempre");
  assert.equal(pon(alCorriente(ficha(alCorriente(pon(equipo(), {}, el(-1)), el(0)), "prensa", el(0)), el(0, 16)), { cuando: el(3) }, el(0, 20)).abreEn, el(3));
  for (const cuando of [el(5), el(0) - 1, el(1, 14, 1), el(-1), "x", NaN]) assert.match(ponerHorario(e, { horario: H, cuando }, el(0, 9)).error!, /Escoge otra vez/, String(cuando)); assert.match(ponerHorario(e, { horario: { ...H, dias: [] } }, el(0)).error!, /día de la semana/); assert.equal(ponerHorario(e, { horario: { ...H, dias: [] } }, el(0)).e, e);
  // De moverla a mano a que corra sola, y al revés.
  const g = abrirDia(pon(equipo(), { ritmo: "guia" }, el(0)), el(0, 10)).e; assert.equal(g.cierraEn, null); assert.equal(vistaGuia(g).sigue, null); const r = pon(g, { ritmo: "real" }, el(0, 12)); assert.equal(r.cierraEn, el(0, 13, 30)); assert.equal(pon(r, { ritmo: "guia" }, el(0, 12, 5)).cierraEn, null); assert.equal(pon(e, { ritmo: "guia" }, el(0)).abreEn, null);
});

test("quince minutos más, hasta dos horas", () => {
  let e = ficha(abrirDia(equipo(), el(0)).e, "prensa", el(0)); assert.equal(alargar(e, el(0, 15)).e.cierraEn, e.cierraEn! + MAS); for (let i = 0; i < 8; i++) { const r = alargar(e, el(0, 15)); assert.equal(r.error, undefined); e = r.e; } assert.equal(e.cierraEn, el(0, 17, 30)); assert.match(alargar(e, el(0, 15)).error!, /dos horas/);
  assert.equal(alCorriente(e, el(0, 17)).fase, "abierto"); assert.equal(alCorriente(e, el(0, 17, 30)).abreEn, el(1)); assert.match(alargar(equipo(), el(0)).error!, /No hay un día abierto/); assert.match(alargar(abrirDia(pon(equipo(), { ritmo: "guia" }, el(0)), el(0)).e, el(0)).error!, /hora de cierre/);
});

test("si nadie había entrado cuando dio la hora, no arranca a medias", () => {
  const e = pon(equipo([]), {}, el(-3)), t = alCorriente(e, el(2)); assert.equal(t.fase, "espera"); assert.equal(t.abreEn, null); const x = entrar(t, "prensa", "Ana", "x").e; assert.equal(alCorriente(x, el(3)).fase, "espera"); assert.equal(vista(x, "prensa").abreEn, null); assert.equal(pon(x, { cuando: el(3) }, el(2)).abreEn, el(3));
});

test("las sesiones se apuntan en el calendario: una sola cita si se repite parejo, varias si no", () => {
  const c = (h: Horario, n = 5, d = 0) => calendario({ id: "abcdefg", titulo: "Prueba FC", donde: "Con tu equipo", cuerpo: "Entra aquí:", horas: sesiones(h, posibles(h, el(d, 7), 1)[0], n), dura: h.dura, antes: 15, enlace: "https://nasus.mx/academia/semana/abcdefg", ahora: el(-1) }), citas = (s: string) => s.split("BEGIN:VEVENT").length - 1;
  const s = c(H); assert.equal(citas(s), 1); assert.match(s, /DTSTART:20270104T200000Z\r\nDTEND:20270104T213000Z\r\nRRULE:FREQ=WEEKLY;COUNT=5;BYDAY=MO,TU,WE,TH,FR\r\n/); assert.match(s, /TRIGGER:-PT15M/);
  assert.match(c({ ...H, cada: 7 }), /BYDAY=MO\r\n/); assert.match(c({ ...H, cada: 2 }), /BYDAY=MO,WE,FR\r\n/); assert.match(c({ ...H, dias: [2, 4] }), /BYDAY=TU,TH\r\n/);
  // A las 7 de la noche ya es otro día en la hora del mundo: los días de la regla se recorren igual.
  assert.match(c({ ...H, empieza: 19 * 60 }), /DTSTART:20270105T010000Z[\s\S]*BYDAY=TU,WE,TH,FR,SA\r\n/);
  const v = c({ ...H, cada: 4 }); assert.equal(citas(v), 5); assert.doesNotMatch(v, /RRULE/); assert.equal(new Set([...v.matchAll(/UID:(.+)/g)].map((m) => m[1])).size, 5); assert.equal(citas(c(H, 1)), 1); assert.doesNotMatch(c(H, 1), /RRULE/); assert.match(c({ ...H, cada: 14 }, 3), /DTSTART:20270118/);
  // Una junta en un día largo: con comas y punto y coma que no se cortan, y renglones de 75 bytes.
  const j = calendario({ id: "abc-una-cosa", titulo: "Junta: Solo alcanza, para una; cosa", donde: "Prueba FC", cuerpo: "Quince minutos juntos y se firma. Entra aquí:", horas: [el(0, 17)], dura: 30, antes: 10, enlace: "https://nasus.mx/academia/semana/abcdefg", ahora: el(0, 10) });
  assert.match(j, /DTSTART:20270104T230000Z\r\nDTEND:20270104T233000Z\r\n/); assert.match(j, /SUMMARY:Junta: Solo alcanza\\, para una\\; cosa\r\n/); assert.match(j, /TRIGGER:-PT10M\r\n/); for (const x of [j, s, v]) { assert.ok(x.endsWith("END:VCALENDAR\r\n")); for (const r of x.split("\r\n")) assert.ok(Buffer.byteLength(r) <= 75, r); } assert.ok(hora(el(0)) === "2:00 p.m.");
});
