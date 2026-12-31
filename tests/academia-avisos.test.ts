import test from "node:test";
import assert from "node:assert/strict";
import { LISTA_PUESTOS, PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { CLASES, busca, falta, mensajes, reloj, type Busca } from "@/lib/academia/insistir";
import * as TEXTOS from "@/lib/academia/insistir-textos";
import { calendario } from "@/lib/academia/calendario";
import { abrirDia, actuar, alCorriente, cerrarDia, entrar, liberar, marcarSala, nuevaSemana, soloEste, pideNumeros, sumarAparato, vista, type Accion, type Semana } from "@/lib/academia/semana";
import { ACUERDOS, TITULARES, TURNOS } from "@/lib/academia/semana-historia";
import { huella, quienEs } from "@/lib/academia/semana-store";
import { AUSENTE, SIN, abrirJunta, type Junta } from "@/lib/academia/junta";
import { EN_FRENTE, TIMBRA, marcar, mirarLinea, nuevaLinea, seFue, type Linea } from "@/lib/academia/linea";
import { deQuien, pedirClave } from "@/lib/academia/aparatos";

process.env.ADMIN_JWT_SECRET = "pruebapruebapruebapruebaprueba12";
const MIN = 60_000, HORA = 60 * MIN, NOMBRES: Record<Puesto, string> = { deportiva: "Ana", finanzas: "Beto", patrocinios: "Caro", prensa: "Dani", operaciones: "Eli" };
/** Lunes 11 de enero de 2027 a esa hora de México. */
const hora = (h: number, m = 0, dia = 0) => Date.UTC(2027, 0, 11 + dia, 6 + h, m);
const crear = (ritmo: "real" | "guia" = "real", x: { corte?: number; semilla?: number; puestos?: readonly Puesto[]; abre?: number } = {}): Semana => {
  let e = nuevaSemana({ nombre: "Prueba FC", color: "#00f2ff", ritmo, corte: x.corte ?? 21, semilla: x.semilla ?? 5 });
  for (const p of x.puestos ?? LISTA_PUESTOS) e = entrar(e, p, NOMBRES[p], `hash-${p}`).e;
  return abrirDia(e, x.abre ?? hora(7)).e;
};
const ok = (e: Semana, p: Puesto, a: Accion, t: number) => { const r = actuar(e, p, a, t); assert.equal(r.error, undefined, r.error); return r.e; };
const van = (e: Semana, p: Puesto, t: number, x: { linea?: Linea | null; juntas?: Junta[] } = {}) => busca(e, { linea: x.linea ?? null, juntas: x.juntas ?? [] }, p, t);
const visto = (p: Puesto, t: number): Linea => ({ ...nuevaLinea(), ve: { [p]: t } });
const de = (x: Busca[], c: string) => x.filter((y) => y.clase === c);
/** Las claves de Don Rubén que saldrían en un día si la persona nunca vuelve y el reloj pasa cada cinco minutos. */
function enElDia(e: Semana, p: Puesto, dia = 0, linea: Linea | null = null) { const o = new Map<string, { t: number; x: Busca }>(); for (let m = 0; m < 24 * 60; m += 5) { const t = hora(0, m, dia); for (const x of de(van(e, p, t, { linea }), "jefe")) if (!o.has(x.clave)) o.set(x.clave, { t, x }); } return [...o.values()]; }

test("Don Rubén insiste cinco veces al día, a sus horas, y siempre dice algo distinto", () => {
  const e = crear(), hoy = enElDia(e, "prensa");
  assert.deepEqual(hoy.map((y) => reloj(y.t)), ["10:00 a.m.", "1:00 p.m.", "4:00 p.m.", "7:00 p.m.", "8:30 p.m."]);
  assert.equal(new Set(hoy.map((y) => y.x.texto)).size, 5); assert.ok(hoy.every((y) => y.x.titulo === "Don Rubén"));
  assert.match(hoy[3].x.texto, /9:00 p\.m\..*te falta llegar/); assert.match(hoy[4].x.texto, /Te falta llegar/);
  // Con otro horario se acomoda: nunca antes de las ocho ni después de las nueve, aunque el día cierre a las once de la noche.
  assert.deepEqual(enElDia(crear("real", { corte: 23 }), "prensa").map((y) => reloj(y.t)), ["10:00 a.m.", "1:00 p.m.", "4:00 p.m.", "8:30 p.m."]);
  assert.deepEqual(enElDia(crear("real", { corte: 14 }), "prensa").map((y) => reloj(y.t)), ["10:00 a.m.", "12:00 p.m.", "1:30 p.m."]);
  // Si empiezan a media tarde no se le juntan las de la mañana.
  assert.deepEqual(enElDia(crear("real", { abre: hora(15) }), "prensa").map((y) => reloj(y.t)), ["4:00 p.m.", "7:00 p.m.", "8:30 p.m."]);
  // Si empezaron de noche, el día siguiente es el que cuenta.
  assert.deepEqual(enElDia(crear("real", { abre: hora(22) }), "prensa"), []); assert.equal(enElDia(crear("real", { abre: hora(22) }), "prensa", 1).length, 5);
});

test("en toda la semana no se le repite un mensaje a la misma persona", () => {
  for (const semilla of [1, 7, 99]) for (const p of LISTA_PUESTOS) {
    let e = crear("real", { semilla }); const todos: string[] = [];
    for (let d = 0; d < 5; d++) { assert.equal(e.dia, d + 1); todos.push(...enElDia(e, p, d).map((y) => y.x.texto)); if (d < 4) e = alCorriente(e, hora(7, 0, d + 1)); }
    assert.equal(todos.length, 25); assert.ok(new Set(todos).size >= 22, `${p} ${semilla}: ${new Set(todos).size}`);
  }
});

test("deja en paz a quien está adentro, a quien ya terminó y a quien se lo pide", () => {
  let e = crear(); const t = hora(13, 2);
  assert.equal(de(van(e, "prensa", t, { linea: visto("prensa", t - 20 * MIN) }), "jefe").length, 0, "acaba de estar aquí"); assert.equal(de(van(e, "prensa", t, { linea: visto("prensa", t - 61 * MIN) }), "jefe").length, 1);
  // Ya casi cierra: con diez minutos fuera basta.
  assert.equal(de(van(e, "prensa", hora(20, 32), { linea: visto("prensa", hora(20, 15)) }), "jefe").length, 1);
  e = ok(e, "prensa", { a: "calla", si: true }, t); assert.equal(de(van(e, "prensa", t), "jefe").length, 0); assert.equal(vista(e, "prensa", t).yo.calla, true);
  assert.equal(e.jugadores.prensa!.jefe, crear().jugadores.prensa!.jefe, "no le cuesta nada pedirlo");
  // Pero si alguien del equipo la necesita, sí le llega, y mañana Don Rubén regresa.
  assert.equal(de(van(e, "prensa", t, { linea: marcar(null, "finanzas", "sesion1", "prensa", t).l }), "llamada").length, 1);
  const m = alCorriente(e, hora(7, 0, 1)); assert.equal(vista(m, "prensa", hora(13, 0, 1)).yo.calla, false); assert.equal(de(van(m, "prensa", hora(13, 2, 1)), "jefe").length, 1);
  e = ok(ok(m, "prensa", { a: "fichar", lugar: "oficina" }, hora(9, 0, 1)), "prensa", { a: "calla", si: false }, hora(9, 0, 1));
  assert.deepEqual(falta(e, "prensa", hora(9, 0, 1))!.que, "tarea");
});

test("pregunta por lo que de verdad falta", () => {
  let e = crear(); const t = hora(13, 1), p = "deportiva" as Puesto; for (const q of LISTA_PUESTOS) e = ok(e, q, { a: "fichar", lugar: "oficina" }, hora(9));
  const dice = (que: readonly string[], x: Semana) => { const y = de(van(x, p, t), "jefe")[0].texto; assert.ok(que.some((s) => new RegExp(`^${s.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\w+\}/g, ".+")}$`).test(y)), y); return y; };
  dice(TEXTOS.TAREA, e);
  const cara = TURNOS[p][0].tarea.opciones!.findIndex((o) => (o.efecto.caja ?? 0) <= -8_000);
  if (cara >= 0) { const f = ok(e, p, { a: "tarea", i: cara }, t); assert.equal(falta(f, p, t)!.que, "permiso"); assert.match(dice(TEXTOS.PERMISO, f), /Beto|autoriza/); }
  e = ok(e, p, { a: "tarea", i: TURNOS[p][0].tarea.opciones!.findIndex((o) => (o.efecto.caja ?? 0) > -8_000) }, t); assert.equal(falta(e, p, t)!.que, "junta"); dice(TEXTOS.JUNTA, e);
  assert.deepEqual(falta(e, p, t)!.junta!.con, ["Beto", "Caro"]);
  const listo = ok(e, p, { a: "reporte", contar: [] }, t); assert.deepEqual(falta(listo, p, t)!.todo, ["la junta por «Solo alcanza para una cosa»"]);
  const firmado = structuredClone(e); firmado.acuerdos["una-cosa"].cerrado = { decidido: true, paso: "", como: "junta" } as never; assert.equal(falta(firmado, p, t)!.que, "reporte"); dice(TEXTOS.REPORTE, firmado);
  const fin = ok(firmado, p, { a: "reporte", contar: [] }, t); assert.equal(falta(fin, p, t), null); assert.equal(de(van(fin, p, t), "jefe").length, 0);
  // Quien juega sin compañía no recibe «ve con nadie».
  const uno = ok(crear("real", { puestos: ["deportiva"] }), p, { a: "fichar", lugar: "oficina" }, hora(9)), u = ok(uno, p, { a: "tarea", i: 2 }, t); if (u.jugadores[p]!.tarea.estado === "hecha") dice(TEXTOS.SOLO, u);
});

test("si quien guía mueve los días, pregunta según el rato que llevas fuera y a lo más tres veces", () => {
  const e = crear("guia", { abre: hora(17) }), k = enElDia(e, "prensa"); assert.deepEqual(k.map((y) => reloj(y.t)), ["5:10 p.m.", "5:30 p.m.", "6:30 p.m."]);
  assert.equal(new Set(k.map((y) => y.x.clave)).size, 3); assert.equal(de(van(e, "prensa", hora(17, 5)), "jefe").length, 0);
});

test("el mensaje de la mañana trae el titular de todos y no le llega a quien ya llegó", () => {
  let e = crear(); assert.deepEqual(van(e, "prensa", hora(7, 30)), [], "antes de las ocho no");
  const [x] = van(e, "prensa", hora(8, 1)); assert.deepEqual([x.clase, x.clave, x.titulo, x.texto], ["dia", "dia:1", "Lunes en Prueba FC", e.diario.find((d) => d.dia === 1)?.titular ?? "Ya abrió la oficina. Te están esperando."]);
  assert.equal(de(van(e, "prensa", hora(11)), "dia").length, 0, "a media mañana ya no es noticia");
  e = ok(e, "prensa", { a: "fichar", lugar: "casa" }, hora(8)); assert.equal(de(van(e, "prensa", hora(8, 1)), "dia").length, 0);
  for (let d = 0; d < 5; d++) e = cerrarDia(d ? abrirDia(e, hora(7, 0, d)).e : e, hora(21, 0, d)); assert.equal(e.fase, "final"); assert.deepEqual(van(e, "prensa", hora(21, 5, 4)).map((y) => y.clave), ["dia:final"]);
});

test("una llamada, una sala con gente y una junta detenida salen antes que todo", () => {
  const e = crear(), t = hora(13, 2), l = marcar(null, "finanzas", "sesion1", "prensa", t).l;
  assert.deepEqual(van(e, "prensa", t, { linea: l }).map((y) => y.clase), ["llamada", "jefe"]); const [ll] = van(e, "prensa", t, { linea: l }); assert.equal(ll.titulo, "Beto te está llamando"); assert.equal(ll.vence, t + TIMBRA); assert.equal(de(van(e, "prensa", t + TIMBRA, { linea: l }), "llamada").length, 0);
  assert.equal(de(van(e, "operaciones", t, { linea: l }), "llamada").length, 0, "a los demás no se les cuenta");
  const s = (x: Partial<Junta>): Junta => ({ ...abrirJunta({ id: "una-cosa", dia: 1, semilla: 3, hielo: [0, 1, 2], p: "finanzas", nombre: "Beto", lejos: false, ahora: t }), ...x });
  const abierta = s({ gente: ["finanzas"], visto: { finanzas: t } }); assert.equal(abierta.abrio, t);
  assert.match(de(van(e, "deportiva", t + MIN, { juntas: [abierta] }), "sala")[0].titulo, /^Beto te espera en la sala$/); assert.equal(de(van(e, "prensa", t + MIN, { juntas: [abierta] }), "sala").length, 0, "a quien no firma no se le busca"); assert.equal(de(van(e, "finanzas", t + MIN, { juntas: [abierta] }), "sala").length, 0);
  const tarde = van(e, "deportiva", t + 6 * MIN, { juntas: [{ ...abierta, visto: { finanzas: t + 6 * MIN } }] }); assert.match(de(tarde, "sala")[0].titulo, /^Beto lleva 6 minutos esperándote$/); assert.equal(de(tarde, "sala").length, 1);
  assert.equal(de(van(e, "deportiva", t + SIN + MIN, { juntas: [abierta] }), "sala").length, 0, "si ya se fue, nadie espera");
  // A media junta se le apagó la pantalla a Ana: el reloj se detuvo.
  const en = s({ etapa: "juego", inicio: t, gente: ["finanzas", "deportiva", "patrocinios"], visto: { finanzas: t + MIN, patrocinios: t + MIN, deportiva: t + MIN - AUSENTE - 1 } });
  const f = de(van(e, "deportiva", t + MIN, { juntas: [en] }), "fuera"); assert.equal(f.length, 1); assert.match(f[0].texto, /Beto y Caro te esperan/); assert.equal(de(van(e, "finanzas", t + MIN, { juntas: [en] }), "fuera").length, 0);
  // De madrugada no se le marca a nadie.
  assert.deepEqual(van(e, "prensa", hora(23, 30), { linea: marcar(null, "finanzas", "sesion1", "prensa", hora(23, 30)).l, juntas: [en] }), []);
});

test("Finanzas se entera de que le piden dinero, y otra vez a la media hora", () => {
  let e = crear(); for (const q of LISTA_PUESTOS) e = ok(e, q, { a: "fichar", lugar: "oficina" }, hora(9));
  const q = LISTA_PUESTOS.find((k) => k !== "finanzas" && TURNOS[k][0].tarea.opciones?.some((o) => (o.efecto.caja ?? 0) <= -8_000))!, i = TURNOS[q][0].tarea.opciones!.findIndex((o) => (o.efecto.caja ?? 0) <= -8_000), t = hora(11);
  e = ok(e, q, { a: "tarea", i }, t); const a = de(van(e, "finanzas", t + MIN), "permiso"); assert.equal(a.length, 1); assert.equal(a[0].titulo, `${NOMBRES[q]} necesita tu sí`); assert.match(a[0].texto, /\$\d+,\d{3}/);
  const b = de(van(e, "finanzas", t + 31 * MIN), "permiso"); assert.equal(b.length, 1); assert.notEqual(b[0].clave, a[0].clave); assert.equal(de(van(e, "prensa", t + MIN), "permiso").length, 0);
  // Dijo que sí: a quien preguntó le llega la respuesta.
  e = ok(e, "finanzas", { a: "autorizar", de: q, si: true }, t + 40 * MIN); assert.equal(de(van(e, "finanzas", t + 41 * MIN), "permiso").length, 0);
  const r = de(van(e, q, t + 41 * MIN), "recado"); assert.equal(r.length, 1); assert.equal(r[0].titulo, "Beto");
});

test("una cita se avisa al proponerla, diez minutos antes y si dio la hora y no hay nadie", () => {
  let e = crear(); for (const q of ["deportiva", "finanzas", "patrocinios"] as const) e = ok(e, q, { a: "fichar", lugar: "oficina" }, hora(9));
  const t = hora(17); e = ok(e, "deportiva", { a: "citar", id: "una-cosa", hora: t }, hora(10));
  assert.deepEqual(de(van(e, "finanzas", hora(10, 5)), "cita").map((x) => [x.titulo, x.texto]), [["Ana quiere verte a las 5:00 p.m.", "Es por «Solo alcanza para una cosa». Di si llegas."]]); assert.equal(de(van(e, "deportiva", hora(10, 5)), "cita").length, 0, "a quien la puso no");
  e = ok(e, "finanzas", { a: "cita", id: "una-cosa", va: true }, hora(11)); e = ok(e, "patrocinios", { a: "cita", id: "una-cosa", va: false }, hora(11));
  assert.equal(de(van(e, "finanzas", hora(12)), "cita").length, 0); const antes = de(van(e, "finanzas", hora(16, 50)), "cita"); assert.deepEqual(antes.map((x) => x.texto), ["«Solo alcanza para una cosa» con Ana. Vete acercando."]);
  assert.equal(de(van(e, "patrocinios", hora(16, 50)), "cita").length, 0, "dijo que no puede");
  assert.match(de(van(e, "deportiva", hora(17, 3)), "cita")[0].titulo, /sala está vacía/); assert.equal(de(van(marcarSala(e, "una-cosa", { gente: ["deportiva"], inicio: null }), "deportiva", hora(17, 3)), "cita").length, 0); assert.equal(de(van(e, "deportiva", hora(17, 25)), "cita").length, 0);
});

test("los avisos no cuentan secretos, no regañan de más y caben en la pantalla bloqueada", () => {
  const secretos = [...LISTA_PUESTOS.flatMap((p) => TURNOS[p].flatMap((d) => [...d.notas.map((n) => n.texto), d.tarea.cuerpo])), ...ACUERDOS.flatMap((a) => Object.values(a.sabes ?? {}).filter(Boolean) as string[])];
  assert.ok(secretos.length > 40);
  for (const semilla of [2, 8]) for (const ritmo of ["real", "guia"] as const) for (let d = 0; d < 5; d++) {
    let e = crear(ritmo, { semilla }); for (let k = 0; k < d; k++) e = abrirDia(cerrarDia(e, hora(21, 0, k)), hora(7, 0, k + 1)).e;
    for (const llegan of [false, true]) { if (llegan) for (const p of LISTA_PUESTOS) e = ok(e, p, { a: "fichar", lugar: "oficina" }, hora(9, 0, d)); for (const p of LISTA_PUESTOS) for (let h = 8; h < 21; h++) for (const x of van(e, p, hora(h, 31, d))) {
      assert.ok(x.titulo.length <= 60 && x.texto.length <= 170, `${x.titulo} | ${x.texto}`); assert.match(x.clave, /^[a-z0-9:-]{3,80}$/); assert.ok(CLASES.includes(x.clase)); assert.doesNotMatch(`${x.titulo} ${x.texto}`, /\{|undefined|NaN/);
      for (const s of secretos) assert.ok(!x.texto.includes(s) && !s.split(/(?<=[.?!])\s+/).some((y) => y.length > 25 && x.texto.includes(y)), `${x.clave}: ${x.texto}`);
    } }
  }
  const todos = Object.values(TEXTOS).flat() as string[]; assert.ok(todos.length >= 55); assert.equal(new Set(todos).size, todos.length);
  // Insiste y exagera sobre sí mismo. No insulta, no amenaza y no se mete con la casa, el cuerpo ni la vida de nadie.
  for (const x of todos) { assert.ok(x.length <= 120, x); assert.doesNotMatch(x, /\b(tonto|tonta|inútil|floj[oa]|idiota|menso|mensa|fracas\w*|despid\w*|corro|castig\w*|papá|papás|tu mamá|tu casa|tu familia|te odi\w*|vergüenza|gord[oa]|última oportunidad)\b/i); assert.doesNotMatch(x, /\b(cansado|listo|solo|contento|enojado) (estás|eres)|¿estás (cansado|listo|enojado)/i); }
  assert.ok(TITULARES);
});

test("al llegar encuentra lo que le escribieron, sin prender avisos", () => {
  const e = crear(); assert.deepEqual(mensajes(e, "prensa", hora(9)), []); const m = vista(e, "prensa", hora(17)).buscado; assert.deepEqual(m.map((x) => reloj(x.hora)), ["10:00 a.m.", "1:00 p.m.", "4:00 p.m."]);
  assert.deepEqual(m.map((x) => x.texto), enElDia(e, "prensa").slice(0, 3).map((y) => y.x.texto), "los mismos que le llegaron al celular");
  assert.deepEqual(vista(ok(e, "prensa", { a: "fichar", lugar: "oficina" }, hora(17)), "prensa", hora(17)).buscado, []); assert.deepEqual(vista(crear("guia"), "prensa", hora(17)).buscado, []);
});

test("la racha sube si llega y entrega, y se rompe si no", () => {
  let e = crear(); e = ok(ok(e, "prensa", { a: "fichar", lugar: "oficina" }, hora(9)), "prensa", { a: "reporte", contar: [] }, hora(10)); e = ok(e, "finanzas", { a: "fichar", lugar: "oficina" }, hora(9));
  e = cerrarDia(e, hora(21)); assert.equal(vista(e, "prensa", hora(22)).yo.racha, 1); assert.equal(vista(e, "finanzas", hora(22)).yo.racha, 0); assert.equal(vista(e, "operaciones", hora(22)).yo.racha, 0);
  e = abrirDia(e, hora(7, 0, 1)).e; e = ok(ok(e, "prensa", { a: "fichar", lugar: "oficina" }, hora(9, 0, 1)), "prensa", { a: "reporte", contar: [] }, hora(10, 0, 1)); e = abrirDia(cerrarDia(e, hora(21, 0, 1)), hora(7, 0, 2)).e;
  assert.equal(vista(e, "prensa", hora(8, 0, 2)).yo.racha, 2); assert.match(de(van(e, "prensa", hora(10, 1, 2)), "jefe")[0].texto, /^(Llevas )?2 días/); e = cerrarDia(e, hora(21, 0, 2)); assert.equal(vista(e, "prensa", hora(22, 0, 2)).yo.racha, 0);
});

test("saber si tiene la página enfrente: al apagar la pantalla deja de contar", () => {
  const t = hora(12); let l = mirarLinea(null, "prensa", "sesion1", t, true).l; assert.equal(l.ve!.prensa, t); assert.equal(mirarLinea(l, "prensa", "sesion1", t + 4_000, true).guardar, false, "no se escribe en cada vuelta");
  l = seFue(l, "prensa", t + 5_000).l; assert.ok(t + 5_000 - l.ve!.prensa! >= EN_FRENTE); assert.equal(seFue(l, "prensa", t + 6_000).guardar, false); assert.equal(l.aqui.prensa, t, "sigue en línea: la página está abierta atrás");
  l = mirarLinea(l, "prensa", "sesion1", t + 30_000, false).l; assert.ok(t + 30_000 - l.ve!.prensa! >= EN_FRENTE); l = mirarLinea(l, "prensa", "sesion1", t + 34_000, true).l; assert.equal(l.ve!.prensa, t + 34_000);
});

test("el mismo puesto en varios aparatos, con seis números que cambian", () => {
  let e = crear(); const t = hora(12, 0) + 5_000, nadie = pedirClave("abcdefg", e, "prensa").clave; assert.equal(deQuien("abcdefg", e, nadie, t), null, "si nadie los pidió, no existen");
  e = pideNumeros(e, "prensa", t); const { clave, vence } = pedirClave("abcdefg", e, "prensa"); assert.match(clave, /^\d{6}$/); assert.equal(vence - t, 4 * MIN);
  assert.equal(pideNumeros(e, "prensa", t + MIN), e, "si los pide otra vez luego luego, son los mismos"); assert.notEqual(pedirClave("abcdefg", pideNumeros(e, "prensa", t + 3 * MIN), "prensa").clave, clave); assert.equal(deQuien("abcdefg", pideNumeros(e, "prensa", t + 3 * MIN), clave, t + 3 * MIN), null, "y los de antes ya no");
  assert.equal(deQuien("abcdefg", e, clave, t), "prensa"); assert.equal(deQuien("abcdefg", e, `${clave.slice(0, 3)} ${clave.slice(3)}`, vence - 1), "prensa"); assert.equal(deQuien("abcdefg", e, clave, vence), null); assert.equal(deQuien("otrapar", e, clave, t), null);
  for (const x of ["", "12345", null, {}, "abcdef", `${clave}1`]) assert.equal(deQuien("abcdefg", e, x, t), null);
  const usada = sumarAparato(e, "prensa", huella("compu")); assert.equal(deQuien("abcdefg", usada, clave, t), null, "sirven una vez"); assert.equal(deQuien("abcdefg", pideNumeros(usada, "prensa", t + 1), clave, t + 1), null);
  e = usada; assert.equal(quienEs(e, "prensa.compu"), "prensa"); assert.equal(quienEs(e, "finanzas.compu"), null); assert.equal(vista(e, "prensa", t).yo.aparatos, 2);
  for (let i = 0; i < 4; i++) e = sumarAparato(e, "prensa", huella(`otro${i}`)); assert.equal(vista(e, "prensa", t).yo.aparatos, 4); assert.equal(quienEs(e, "prensa.compu"), null, "se quedan los últimos");
  assert.ok(!JSON.stringify(vista(e, "prensa", t)).includes(huella("otro3")), "las huellas no salen del servidor");
  const u = soloEste(e, "prensa", huella("otro3")); assert.equal(quienEs(u, "prensa.otro3"), "prensa"); assert.equal(quienEs(u, "prensa.otro2"), null); assert.equal(vista(u, "prensa", t).yo.aparatos, 1);
  const f = liberar(e, "prensa"); assert.equal(quienEs(f, "prensa.otro3"), null); assert.equal(deQuien("abcdefg", f, clave, t), null); assert.equal(sumarAparato(f, "prensa", huella("x")), f); assert.deepEqual(van(f, "prensa", hora(13, 1)), [], "a un puesto sin nadie no se le busca");
  assert.equal(quienEs(entrar(f, "prensa", "Nueva", huella("nueva")).e, "prensa.otro3"), null, "quien llega nuevo no hereda los aparatos de antes");
});

test("la cita se puede guardar en el calendario", () => {
  const c = calendario({ id: "abc-una-cosa-1", titulo: "Junta: Solo alcanza, para una; cosa", donde: "Prueba FC", desde: hora(17), enlace: "https://nasus.mx/academia/semana/abcdefg", ahora: hora(10) });
  assert.match(c, /DTSTART:20270111T230000Z\r\n/); assert.match(c, /DTEND:20270111T233000Z\r\n/); assert.match(c, /SUMMARY:Junta: Solo alcanza\\, para una\\; cosa\r\n/); assert.match(c, /TRIGGER:-PT10M\r\n/); assert.ok(c.endsWith("END:VCALENDAR\r\n"));
  for (const r of c.split("\r\n")) assert.ok(Buffer.byteLength(r) <= 75, r); assert.ok(PUESTOS.prensa && HORA);
});
