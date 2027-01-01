import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { quienEs, huella } from "@/lib/academia/semana-store";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { abrirDia, actuar, alCorriente, alertar, cerrarDia, cerrarPorJunta, citados, entrar, liberar, llegoAJunta, mandarEscrito, marcarSala, nuevaSemana, opcionesPing, pidePermiso, puedeJunta, solo, vista, vistaGuia, type Accion, type Lugar, type Semana } from "@/lib/academia/semana";
import type { Resultado } from "@/lib/academia/junta";
import { CLUB } from "@/lib/academia/club";
import { QUIEN_VE } from "@/lib/academia/niveles";
import { ACUERDOS, DIAS, TITULARES, TURNOS } from "@/lib/academia/semana-historia";

const T0 = Date.UTC(2027, 0, 11, 15); // lunes 9:00 en México
const crear = (ritmo: "real" | "guia" = "guia", semilla = 5, puestos: readonly Puesto[] = LISTA_PUESTOS) => {
  let e = nuevaSemana({ nombre: "Prueba FC", color: "#00f2ff", ritmo, semilla });
  for (const p of puestos) e = entrar(e, p, `A-${p}`, `hash-${p}`).e;
  return e;
};
const ok = (e: Semana, p: Puesto, a: Accion, t = T0) => { const r = actuar(e, p, a, t); assert.equal(r.error, undefined, `${p} ${JSON.stringify(a)}: ${r.error}`); return r.e; };
const falla = (e: Semana, p: Puesto, a: Accion, re: RegExp) => { const r = actuar(e, p, a, T0); assert.match(r.error ?? "", re); return r.e; };
/** Lo que sale de una junta donde estuvieron `gente` y firmaron todos. */
const acta = (e: Semana, id: string, o: number, gente: Puesto[], x: Partial<Resultado> = {}): Resultado => ({ id, dia: e.dia, opcion: o as 0 | 1 | 2, gente, firmaron: gente, lejos: gente.filter((p) => e.jugadores[p]!.lugar === "casa"), ganadas: 5, rondas: 6, cara: gente.slice(0, 1), juntos: 16 * 60_000, ...x });
const junta = (e: Semana, id: string, o: number, gente: Puesto[], x: Partial<Resultado> = {}, t = T0) => { const r = cerrarPorJunta(e, acta(e, id, o, gente, x), t); assert.equal(r.error, undefined, `${id}: ${r.error}`); return r.e; };
type Modo = { tarea: number; acuerdo: Record<string, number>; cumple: boolean[]; lugar: Lugar; contar: boolean; ping: number };
/** Una semana completa jugada por cinco personas que piensan igual. */
function semana(semilla: number, m: Modo): Semana {
  let e = crear("guia", semilla);
  for (let d = 0; d < 5; d++) {
    e = abrirDia(e, T0).e;
    for (const p of LISTA_PUESTOS) e = ok(e, p, { a: "fichar", lugar: vista(e, p).yo.sinCasa ? "oficina" : m.lugar });
    for (const p of LISTA_PUESTOS) {
      const t = TURNOS[p][d].tarea;
      if (t.escribe) e = mandarEscrito(e, p, m.cumple).e;
      else { e = ok(e, p, { a: "tarea", i: m.tarea }); if (e.jugadores[p]!.tarea.estado === "permiso") e = ok(e, p, { a: "permiso", codigo: e.jugadores.finanzas!.firma }); }
      if (e.jugadores[p]!.ping === "espera") e = ok(e, p, { a: "ping", r: opcionesPing(e)[m.ping] });
    }
    for (const a of ACUERDOS.filter((x) => x.dia === e.dia)) { e = junta(e, a.id, m.acuerdo[a.id], a.firman, m.contar ? {} : { cara: [], ganadas: 2 }); assert.ok(e.acuerdos[a.id].cerrado?.decidido, a.id); }
    for (const p of LISTA_PUESTOS) e = ok(e, p, { a: "reporte", contar: m.contar ? e.jugadores[p]!.hechos.map((_, i) => i) : [] });
  }
  return e;
}
const CUIDADA: Modo = { tarea: 0, acuerdo: { "una-cosa": 1, boletos: 1, karla: 0, "no-alcanza": 1, cometa: 1, ramiro: 0 }, cumple: [true, true, true], lugar: "oficina", contar: true, ping: 0 };
const FACIL: Modo = { tarea: 2, acuerdo: { "una-cosa": 0, boletos: 0, karla: 2, "no-alcanza": 2, cometa: 0, ramiro: 2 }, cumple: [], lugar: "casa", contar: false, ping: 0 };

test("historia: cinco días por puesto, opciones que caben en el día y acuerdos con información repartida", () => {
  for (const p of LISTA_PUESTOS) {
    assert.equal(TURNOS[p].length, DIAS.length); assert.equal(TURNOS[p].filter((d) => d.tarea.escribe).length, 1, p);
    for (const [i, d] of TURNOS[p].entries()) {
      const o = d.tarea.opciones; assert.ok(!!o !== !!d.tarea.escribe && d.notas.length, `${p} ${i}`);
      if (!o) continue;
      assert.ok(o.every((x) => x.horas >= 1 && x.horas <= 6)); assert.ok(o[0].horas > o[2].horas, "lo fácil es más rápido");
      assert.ok(!pidePermiso(p, o[1]) && !o[1].delicado, `${p} ${i}: el becario no gasta de más ni hace trampa`);
    }
  }
  for (const a of ACUERDOS) { for (const p of a.firman) assert.ok(a.sabes[p], `${a.id} ${p}`); if (a.forzoso) assert.ok(a.firman.includes(a.forzoso)); }
  assert.deepEqual([...new Set(ACUERDOS.map((a) => a.dia))], [1, 2, 3, 4, 5]);
  const banderas = new Set([...ACUERDOS.flatMap((a) => [...a.opciones, a.nadie].map((o) => o.efecto.bandera)), ...LISTA_PUESTOS.flatMap((p) => TURNOS[p].flatMap((d) => (d.tarea.opciones ?? []).map((o) => o.efecto.bandera)))]);
  for (const t of TITULARES) assert.ok(!t.si || banderas.has(t.si), t.si);
  for (const d of [2, 3, 4, 5]) assert.equal(TITULARES.filter((t) => t.dia === d).at(-1)!.si, "", "siempre hay periódico");
});

test("nadie ve lo de los demás: la vista de un puesto no trae secretos, firmas ni llaves ajenas", () => {
  let e = crear();
  for (let d = 0; d < 4; d++) {
    e = abrirDia(e, T0).e;
    for (const p of LISTA_PUESTOS) e = ok(e, p, { a: "fichar", lugar: "oficina" });
    for (const p of LISTA_PUESTOS) {
      const s = JSON.stringify(vista(e, p));
      for (const q of LISTA_PUESTOS) {
        assert.ok(!s.includes(`hash-${q}`));
        if (q === p) continue;
        for (const n of TURNOS[q][d].notas) assert.ok(!s.includes(JSON.stringify(n.texto).slice(1, -1)), `${p} ve nota de ${q}`);
        for (const a of ACUERDOS) assert.ok(!s.includes(JSON.stringify(a.sabes[q] ?? "¬").slice(1, -1)), `${p} ve lo que sabe ${q}`);
        assert.ok(!s.includes(`"firma":"${e.jugadores[q]!.firma}"`) && !s.includes(TURNOS[q][d].tarea.asunto), `${p} ve firma o tarea de ${q}`);
      }
      if (p !== "finanzas") assert.equal(vista(e, p).finanzas, null);
      assert.ok(!/bandera|"efecto"|norteMal/.test(s), "no se ve la consecuencia antes de decidir");
    }
    const g = JSON.stringify(vistaGuia(e)); assert.ok(!/hash-|jefe|cierto/.test(g)); for (const p of LISTA_PUESTOS) assert.ok(!g.includes(e.jugadores[p]!.firma));
    e = cerrarDia(e, T0);
  }
});

test("casa u oficina: más horas o los chismes; con mala fama ya no hay casa", () => {
  let e = abrirDia(crear(), T0).e;
  falla(e, "prensa", { a: "tarea", i: 0 }, /dónde trabajas/);
  e = ok(e, "prensa", { a: "fichar", lugar: "casa" }); e = ok(e, "finanzas", { a: "fichar", lugar: "oficina" });
  assert.equal(vista(e, "prensa").yo.horas, 10); assert.equal(vista(e, "finanzas").yo.horas, 8);
  assert.equal(vista(e, "prensa").notas.some((n) => n.oficina), false); assert.equal(vista(e, "finanzas").notas.some((n) => n.oficina), true);
  // Desde casa no hay de frente: ni firmas ni comida, para ninguno de los dos.
  e = ok(e, "deportiva", { a: "fichar", lugar: "oficina" }); e = ok(e, "patrocinios", { a: "fichar", lugar: "casa" });
  falla(e, "deportiva", { a: "comer", con: "prensa", codigo: e.jugadores.prensa!.firma }, /desde casa/); falla(e, "prensa", { a: "comer", con: "deportiva", codigo: e.jugadores.deportiva!.firma }, /trabajas desde casa/);
  falla(e, "deportiva", { a: "comer", con: "operaciones", codigo: e.jugadores.operaciones!.firma }, /no ha llegado/);
  e = abrirDia(crear(), T0).e; e.jugadores.deportiva!.jefe = 20; falla(e, "deportiva", { a: "fichar", lugar: "casa" }, /oficina/);
});

test("gastar fuerte exige a Finanzas: en persona con su firma, o esperar su sí", () => {
  let e = abrirDia(crear(), T0).e;
  for (const p of ["operaciones", "finanzas"] as const) e = ok(e, p, { a: "fichar", lugar: "oficina" });
  e = ok(e, "operaciones", { a: "tarea", i: 0 }); assert.equal(e.caja, 120_000, "todavía no se gasta");
  falla(e, "operaciones", { a: "reporte", contar: [] }, /esperando a Finanzas/);
  assert.deepEqual(vista(e, "finanzas").finanzas!.permisos.map((x) => [x.de, x.monto]), [["operaciones", 12_000]]);
  const mala = falla(e, "operaciones", { a: "permiso", codigo: "0000" }, /no es la firma/); assert.equal(mala.jugadores.operaciones!.intentos, 1);
  const persona = ok(e, "operaciones", { a: "permiso", codigo: e.jugadores.finanzas!.firma }); assert.equal(persona.caja, 108_000); assert.equal(persona.jugadores.operaciones!.tarea.estado, "hecha");
  assert.equal(ok(e, "finanzas", { a: "autorizar", de: "operaciones", si: true }).caja, 108_000);
  const negado = ok(e, "finanzas", { a: "autorizar", de: "operaciones", si: false }); assert.equal(negado.jugadores.operaciones!.tarea.estado, "libre"); assert.equal(negado.caja, 120_000);
  let x = e; for (let i = 0; i < 8; i++) x = actuar(x, "operaciones", { a: "permiso", codigo: "1" }, T0).e;
  falla(x, "operaciones", { a: "permiso", codigo: x.jugadores.finanzas!.firma }, /Demasiados intentos/);
});

test("nadie firma sin junta: se aplica lo que decidieron ahí, una sola vez y solo ese día", () => {
  let e = abrirDia(crear(), T0).e; const tres: Puesto[] = ["deportiva", "patrocinios", "finanzas"];
  assert.match(puedeJunta(e, "deportiva", "una-cosa"), /dónde trabajas/);
  for (const p of tres) e = ok(e, p, { a: "fichar", lugar: "oficina" });
  assert.equal(puedeJunta(e, "deportiva", "una-cosa"), ""); assert.match(puedeJunta(e, "deportiva", "ramiro"), /ya se cerró/);
  falla(e, "deportiva", { a: "decidir", id: "una-cosa", i: 0 }, /Nadie decide solo/); falla(e, "deportiva", { a: "firmar", id: "una-cosa" } as unknown as Accion, /No se entendió/);
  const r = acta(e, "una-cosa", 1, tres), f = cerrarPorJunta(e, r, T0).e;
  assert.equal(f.acuerdos["una-cosa"].cerrado?.decidido, true); assert.equal(f.caja, 98_000); assert.ok(f.banderas.includes("lona")); assert.deepEqual(f.acuerdos["una-cosa"].firmas, { deportiva: "persona", patrocinios: "persona", finanzas: "persona" });
  assert.equal(cerrarPorJunta(f, r, T0).e, f, "llevarla dos veces no cobra dos veces"); assert.match(puedeJunta(f, "deportiva", "una-cosa"), /ya se cerró/);
  assert.match(cerrarPorJunta(cerrarDia(e, T0), r, T0).error!, /cerró antes/); const martes = abrirDia(cerrarDia(e, T0), T0).e; assert.match(cerrarPorJunta(martes, r, T0).error!, /cerró antes/); assert.equal(martes.caja, cerrarPorJunta(martes, r, T0).e.caja);
});

test("verse de frente une al equipo; desde casa cuesta horas; quien no llegó firma por medio del becario", () => {
  const dia = (casa: Puesto[], gente: Puesto[], x: Partial<Resultado> = {}) => { let e = abrirDia(crear(), T0).e; for (const p of ["deportiva", "patrocinios", "finanzas"] as const) e = ok(e, p, { a: "fichar", lugar: casa.includes(p) ? "casa" : "oficina" }); return junta(e, "una-cosa", 0, gente, x); };
  const tres: Puesto[] = ["deportiva", "patrocinios", "finanzas"], frente = dia([], tres), lejos = dia(tres, tres), uno = dia(["finanzas"], tres), falto = dia([], ["deportiva", "patrocinios"]);
  assert.equal(frente.animo, lejos.animo + 2); assert.equal(frente.jugadores.patrocinios!.equipo, 50 + 2 + 4); assert.equal(lejos.jugadores.patrocinios!.equipo, 50 - 3); assert.equal(frente.acuerdos["una-cosa"].junta!.deFrente, true); assert.equal(lejos.acuerdos["una-cosa"].junta!.deFrente, false);
  assert.equal(frente.jugadores.finanzas!.horas, 8); assert.equal(uno.jugadores.finanzas!.horas, 9); assert.equal(uno.jugadores.finanzas!.equipo, 47, "desde casa no se gana lo de verse"); assert.deepEqual(uno.acuerdos["una-cosa"].firmas, { deportiva: "persona", patrocinios: "persona", finanzas: "distancia" });
  assert.equal(falto.acuerdos["una-cosa"].firmas.finanzas, "becario"); assert.equal(falto.animo, frente.animo - 1); assert.equal(falto.jugadores.finanzas!.hechos.length, 0); assert.equal(frente.jugadores.finanzas!.hechos.length, 1);
  // Jugar bien y dar la cara también cuentan; que nadie quiera darla, se siente.
  assert.equal(dia([], tres, { ganadas: 1 }).animo, frente.animo - 1); const nadie = dia([], tres, { cara: [] }); assert.equal(nadie.animo, frente.animo - 1); assert.equal(nadie.confianza, frente.confianza - 1); assert.equal(dia([], tres, { cara: tres }).jugadores.finanzas!.equipo, 58);
});

test("quien invita a alguien que no firma: esa persona cuenta para verse, pero no firma", () => {
  let e = abrirDia(cerrarDia(abrirDia(crear(), T0).e, T0), T0).e; for (const p of ["patrocinios", "prensa"] as const) e = ok(e, p, { a: "fichar", lugar: "oficina" });
  const f = junta(e, "boletos", 1, ["patrocinios", "prensa"]); assert.deepEqual(f.acuerdos.boletos.firmas, { patrocinios: "persona", operaciones: "becario" }); assert.equal(f.jugadores.prensa!.hechos.length, 0); assert.equal(f.jugadores.prensa!.equipo, e.jugadores.prensa!.equipo + 4);
});

/** Lunes 11 de enero de 2027, a esa hora de México. Con el horario de fábrica se juega de 2:00 a 3:30. */
const lunesA = (h: number, m = 0, dia = 0) => Date.UTC(2027, 0, 11 + dia, 6 + h, m);
test("a quién se espera: a quien tiene celular; pasado un tercio del día, a quien llegó y sigue ahí; y solo decide quien de verdad no tiene con quién", () => {
  const dos = lunesA(14), media = lunesA(14, 30); let e = abrirDia(crear("real"), dos).e; assert.equal(e.cierraEn, lunesA(15, 30));
  assert.deepEqual(citados(e, "una-cosa", dos).puestos, ["deportiva", "patrocinios", "finanzas"]); assert.match(citados(e, "una-cosa", media - 1).sinEsperar, /desde las 2:30 p\.m\./); assert.equal(citados(e, "una-cosa", media - 1).puestos.length, 3);
  assert.deepEqual(citados(liberar(e, "finanzas"), "una-cosa", dos).puestos, ["deportiva", "patrocinios"]); assert.deepEqual(citados(e, "una-cosa", media).puestos, []); assert.equal(citados(e, "una-cosa", media).sinEsperar, "");
  e = ok(e, "deportiva", { a: "fichar", lugar: "oficina" }, dos); assert.equal(solo(e, "deportiva", dos), false); assert.equal(vista(e, "deportiva", dos).acuerdos[0].solo, false);
  assert.equal(solo(e, "deportiva", media), true, "son las 2:30 y nadie más llegó"); assert.equal(vista(e, "deportiva", media).acuerdos[0].solo, true); assert.equal(solo(ok(e, "prensa", { a: "fichar", lugar: "casa" }, dos), "deportiva", media), false);
  // Alguien que firma sí llegó: aunque ya sea tarde no empiezan a sus espaldas, salvo que lleve diez minutos sin aparecer.
  const f = ok(e, "finanzas", { a: "fichar", lugar: "oficina" }, dos), t = media + 5 * 60_000; assert.deepEqual(citados(f, "una-cosa", t, { deportiva: t, finanzas: t - 60_000 }).puestos, ["deportiva", "finanzas"]); assert.match(citados(f, "una-cosa", t, { deportiva: t, finanzas: t - 60_000 }).sinEsperar, /ya se fue/);
  assert.deepEqual(citados(f, "una-cosa", t, { deportiva: t, finanzas: t - 11 * 60_000 }).puestos, ["deportiva"]);
  const s = ok(e, "deportiva", { a: "decidir", id: "una-cosa", i: 1 }, media); assert.equal(s.acuerdos["una-cosa"].cerrado?.como, "solo"); assert.deepEqual(s.acuerdos["una-cosa"].firmas, { deportiva: "persona", patrocinios: "becario", finanzas: "becario" });
  // Con quien guía moviendo los días no hay hora: esa persona libera el lugar de quien no vino.
  let g = abrirDia(crear("guia", 5, ["deportiva", "prensa"]), T0).e; g = ok(g, "deportiva", { a: "fichar", lugar: "oficina" }); assert.equal(solo(g, "deportiva", T0 + 9e7), false); assert.match(citados(g, "una-cosa", T0).sinEsperar, /quien guía/); assert.equal(solo(liberar(g, "prensa"), "deportiva", T0), true);
  // Quien juega sin compañía puede decidir aunque ya haya entregado su día.
  let u = abrirDia(crear("guia", 5, ["deportiva"]), T0).e; u = ok(u, "deportiva", { a: "fichar", lugar: "casa" }); u = ok(u, "deportiva", { a: "tarea", i: 1 }); u = ok(u, "deportiva", { a: "reporte", contar: [0] }); assert.equal(u.fase, "abierto"); assert.equal(ok(u, "deportiva", { a: "decidir", id: "una-cosa", i: 1 }).fase, "noche");
});

test("la cita: alguien pone hora, los demás dicen si van y se sabe qué tan puntual llegó cada quien", () => {
  const dos = lunesA(14), cita = lunesA(14, 40); let e = abrirDia(crear("real"), dos).e; for (const p of ["deportiva", "finanzas"] as const) e = ok(e, p, { a: "fichar", lugar: "oficina" }, dos);
  for (const hora of [lunesA(13), cita + 1, cita + 60_000, e.cierraEn!, "5" as unknown as number]) assert.match(actuar(e, "deportiva", { a: "citar", id: "una-cosa", hora }, dos).error!, /ya no se puede/);
  assert.match(actuar(abrirDia(crear(), T0).e, "deportiva", { a: "citar", id: "una-cosa", hora: T0 }, T0).error!, /dónde trabajas/);
  e = ok(e, "deportiva", { a: "citar", id: "una-cosa", hora: cita }, dos); let v = vista(e, "finanzas", dos).acuerdos[0].cita!; assert.deepEqual([v.hora, v.de, v.mia, v.van], [cita, "A-deportiva", null, ["A-deportiva"]]);
  e = ok(e, "finanzas", { a: "cita", id: "una-cosa", va: true }, dos); v = vista(e, "deportiva", dos).acuerdos[0].cita!; assert.deepEqual(v.van, ["A-deportiva", "A-finanzas"]);
  const n = e.ev!.length, x = llegoAJunta(e, "finanzas", "una-cosa", cita + 7 * 60_000); assert.deepEqual(x.ev!.slice(n), [{ dia: 1, puesto: "finanzas", tipo: "puntual", dato: { acuerdo: "una-cosa", tarde: 7 } }]); assert.equal(llegoAJunta(e, "prensa", "una-cosa", cita), e, "a quien no dijo que iba no se le mide");
  // En hora y media las citas van de diez en diez y no hace falta apuntarlas; en un día largo, sí.
  assert.deepEqual(vista(e, "prensa", dos).citas, { cada: 10, apunta: false }); const l = crear("real"); l.horario = { ...l.horario, empieza: 420, dura: 840 }; assert.deepEqual(vista(abrirDia(l, lunesA(7)).e, "prensa", lunesA(7)).citas, { cada: 15, apunta: true });
});

test("si dio la hora y siguen en junta, el día los espera un rato; si la dejaron abierta, no se queda abierto para siempre", () => {
  const dos = lunesA(14); let e = abrirDia(crear("real"), dos).e; for (const p of ["deportiva", "patrocinios", "finanzas"] as const) e = ok(e, p, { a: "fichar", lugar: "oficina" }, dos);
  const c = e.cierraEn!, dentro = marcarSala(e, "una-cosa", { gente: ["deportiva", "patrocinios"], inicio: c - 600_000 }); assert.equal(marcarSala(dentro, "una-cosa", { gente: ["deportiva", "patrocinios"], inicio: c - 600_000 }), dentro);
  assert.equal(alCorriente(e, c + 1).fase, "noche"); assert.equal(alCorriente(marcarSala(e, "una-cosa", { gente: ["deportiva"], inicio: null }), c + 1).fase, "noche", "abrir la sala no basta"); assert.equal(alCorriente(dentro, c + 29 * 60_000).fase, "abierto");
  const f = junta(alCorriente(dentro, c + 5 * 60_000), "una-cosa", 1, ["deportiva", "patrocinios"], {}, c + 5 * 60_000); assert.equal(alCorriente(f, c + 6 * 60_000).fase, "noche"); assert.equal(alCorriente(f, c + 6 * 60_000).acuerdos["una-cosa"].cerrado?.decidido, true);
  const tarde = alCorriente(dentro, c + 31 * 60_000); assert.equal(tarde.fase, "noche"); assert.equal(tarde.abreEn, lunesA(14, 0, 1)); assert.equal(tarde.acuerdos["una-cosa"].cerrado?.decidido, false);
});

test("lo que se avisa a quien guía no aparece en el juego, y a quien guía le llega sin lo que se escribió", () => {
  let e = abrirDia(crear(), T0).e; e = ok(e, "prensa", { a: "fichar", lugar: "oficina" }); e = alertar(e, "prensa", "cuidado", T0); e = marcarSala(e, "una-cosa", { gente: ["deportiva"], inicio: null });
  for (const p of LISTA_PUESTOS) { const s = JSON.stringify(vista(e, p, T0)); assert.ok(!/alerta|cuidado|"ev"/.test(s), p); }
  assert.deepEqual(vistaGuia(e).alertas, [{ nombre: "A-prensa", dia: 1, clase: "cuidado", hora: T0 }]); assert.ok(!("ev" in vistaGuia(e)));
  for (let i = 0; i < 100; i++) e = alertar(e, "prensa", "tono", T0 + i); assert.equal(e.alertas.length, 2, "uno por motivo: insistir no llena el panel");
});

test("cada decisión deja un dato: números y palabras de una lista, nunca un apodo ni algo escrito", () => {
  const e = semana(77, CUIDADA), por = (p: Puesto) => new Set(e.ev!.filter((x) => x.puesto === p).map((x) => x.tipo));
  for (const p of LISTA_PUESTOS) for (const t of ["llegada", "tarea", "correo", "jefe", "reporte", "dia"]) assert.ok(por(p).has(t), `${p} sin ${t}`);
  assert.ok(por("finanzas").has("autoriza")); assert.equal(e.ev!.filter((x) => x.tipo === "dia").length, 25); assert.ok(e.ev!.every((x) => x.dia >= 1 && x.dia <= 5));
  for (const x of e.ev!) { assert.match(x.tipo, /^[a-z_]{2,24}$/); for (const [k, v] of Object.entries(x.dato)) { assert.match(k, /^[a-z_]{1,20}$/); assert.ok(typeof v !== "string" || /^[a-z_-]{2,16}$/.test(v), `${x.tipo} ${k}: ${v}`); } }
});

test("lo que llega del celular no puede romper la partida", () => {
  let e = abrirDia(crear(), T0).e;
  for (const p of LISTA_PUESTOS) e = ok(e, p, { a: "fichar", lugar: "oficina" });
  for (const i of ["length", "constructor", "0", -1, 3, 1.5, null, {}] as unknown as number[]) { falla(e, "deportiva", { a: "tarea", i }, /resuelto/); falla(e, "deportiva", { a: "decidir", id: "una-cosa", i }, /cerró/); }
  for (const id of ["__proto__", "constructor", "nada"]) { falla(e, "deportiva", { a: "decidir", id, i: 0 }, /cerró/); falla(e, "deportiva", { a: "citar", id, hora: T0 }, /cerró/); assert.equal(actuar(e, "deportiva", { a: "cita", id, va: true }, T0).e, e); }
  falla(e, "deportiva", { a: "otra" } as unknown as Accion, /No se entendió/); falla(e, "deportiva", { a: "comer", con: "__proto__" as Puesto, codigo: "1" }, /Elige/);
  // Pedir y negar mil veces no hace crecer la partida.
  for (let i = 0; i < 200; i++) { e = ok(e, "operaciones", { a: "tarea", i: 0 }); e = ok(e, "finanzas", { a: "autorizar", de: "operaciones", si: false }); }
  assert.ok(e.jugadores.operaciones!.avisos.length <= 40);
});

test("quien no llegó ve en la noche qué hizo el becario, pero no lo que se dijo sin él", () => {
  let e = abrirDia(crear(), T0).e; e = ok(e, "finanzas", { a: "fichar", lugar: "oficina" }); assert.equal(vista(e, "prensa").tarea, null);
  const v = vista(cerrarDia(e, T0), "prensa"); assert.match(v.tarea!.paso, /No llegaste; lo cubrió el becario/); assert.equal(v.notas.length, 0); assert.ok(v.acuerdos.every((a) => a.sabes === null));
});

test("el jefe solo ve lo que le dicen: lo callado sale después y mentir se descubre", () => {
  let e = abrirDia(crear("guia", 5, ["prensa", "finanzas"]), T0).e;
  for (const p of ["prensa", "finanzas"] as const) e = ok(e, p, { a: "fichar", lugar: "oficina" });
  e = ok(e, "prensa", { a: "comer", con: "finanzas", codigo: e.jugadores.finanzas!.firma });
  assert.equal(vista(e, "prensa").ping?.opciones.length, 3, "aparece cuando ya gastaste dos horas en otra cosa");
  e = ok(e, "prensa", { a: "ping", r: "si" }); const antes = e.jugadores.prensa!.jefe;
  e = ok(e, "prensa", { a: "reporte", contar: [] }); e = ok(e, "finanzas", { a: "tarea", i: 2 });
  e = ok(e, "finanzas", { a: "reporte", contar: [] });
  const falto = (x: Semana, p: Puesto) => x.ev!.filter((y) => y.puesto === p && y.tipo === "jefe" && !y.dato.cierto).length;
  e = cerrarDia(e, T0); assert.equal(falto(e, "prensa"), 1);
  // Decir «ya quedó» cuando sí quedó no es mentir; decirlo antes de tiempo sí, aunque luego se termine.
  let h = abrirDia(crear("guia", 5, ["prensa", "finanzas"]), T0).e; for (const p of ["prensa", "finanzas"] as const) h = ok(h, p, { a: "fichar", lugar: "oficina" });
  h = ok(h, "finanzas", { a: "tarea", i: 0 }); h = ok(h, "finanzas", { a: "ping", r: "si" }); assert.equal(falto(h, "finanzas"), 0);
  h = ok(h, "prensa", { a: "comer", con: "finanzas", codigo: h.jugadores.finanzas!.firma }); h = ok(h, "prensa", { a: "ping", r: "si" }); h = ok(h, "prensa", { a: "tarea", i: 0 });
  h = cerrarDia(h, T0); assert.equal(falto(h, "prensa"), 1); assert.equal(h.jugadores.prensa!.pendientes.filter((x) => /Fui a ver/.test(x.texto)).length, 0);
  const f = e.jugadores.finanzas!.jefe; e = abrirDia(e, T0).e;
  assert.ok(e.jugadores.prensa!.jefe < antes); assert.equal(e.jugadores.finanzas!.jefe, f - 11);
  assert.match(vista(e, "finanzas").yo.avisos.map((a) => a.texto).join(), /Me enteré por otro lado/);
});

test("la comida: pide la firma de quien va, deja recibo y Finanzas decide si la paga el club", () => {
  let e = abrirDia(crear(), T0).e;
  for (const p of ["patrocinios", "deportiva", "finanzas"] as const) e = ok(e, p, { a: "fichar", lugar: "oficina" });
  e = ok(e, "patrocinios", { a: "comer", con: "deportiva", codigo: e.jugadores.deportiva!.firma });
  assert.match(vista(e, "patrocinios").yo.avisos[0].texto, /Solo alcanza para una cosa/); assert.equal(e.jugadores.patrocinios!.horas, 6);
  const g = vista(e, "finanzas").finanzas!.gastos; assert.equal(g.length, 1);
  assert.equal(ok(e, "finanzas", { a: "gasto", id: g[0].id, si: true }).caja, 119_300); assert.equal(ok(e, "finanzas", { a: "gasto", id: g[0].id, si: false }).caja, 120_000);
});

test("se puede jugar con menos de cinco y cambiar de celular sin perder lo que llevaba", () => {
  let e = abrirDia(crear("guia", 9, ["deportiva", "finanzas", "prensa"]), T0).e;
  for (const p of ["deportiva", "finanzas", "prensa"] as const) e = ok(e, p, { a: "fichar", lugar: "oficina" });
  const animo = e.animo; e = junta(e, "una-cosa", 2, ["deportiva", "finanzas"], { cara: ["finanzas"] }); assert.ok(e.acuerdos["una-cosa"].cerrado?.decidido); assert.equal(e.acuerdos["una-cosa"].firmas.patrocinios, "becario"); assert.ok(e.animo >= animo, "un puesto vacío no baja el ánimo");
  assert.match(entrar(e, "prensa", "Otra", "x").error!, /ya lo tomó/);
  e = ok(e, "prensa", { a: "tarea", i: 0 }); const r = entrar(liberar(e, "prensa"), "prensa", "Pau", "nueva").e;
  assert.equal(r.jugadores.prensa!.apodo, "Pau"); assert.equal(r.jugadores.prensa!.tarea.estado, "hecha");
  assert.equal(entrar(e, "operaciones", "<b>", "x").e.jugadores.operaciones!.apodo, "b", "alguien puede llegar a media semana");
});

test("con una, dos o tres personas nada se atora: lo de los puestos vacíos lo resuelve el becario y nadie paga por no decidirlo", () => {
  const L = [...LISTA_PUESTOS], grupos = [...L.map((a) => [a]), ...L.flatMap((a, i) => L.slice(i + 1).flatMap((b, k) => [[a, b], ...L.slice(i + k + 2).map((c) => [a, b, c])]))];
  assert.equal(grupos.length, 25); let solos = 0;
  for (const g of grupos) {
    let e = crear("guia", 9, g);
    for (let d = 0; d < 5; d++) {
      e = abrirDia(e, T0).e; const hoy = e.dia; for (const p of g) e = ok(e, p, { a: "fichar", lugar: "oficina" });
      for (const p of g) if (TURNOS[p][d].tarea.escribe) e = mandarEscrito(e, p, [true, true, true]).e; else e = ok(e, p, { a: "tarea", i: 1 });
      for (const a of vista(e, g[0]).acuerdos) {
        const mios = a.firman.map((f) => f.puesto).filter((q) => g.includes(q)); assert.ok(mios.length, `${g} ve «${a.asunto}» y nadie puede tomarlo`);
        if (g.length === 1) { assert.equal(vista(e, g[0], T0).acuerdos.find((x) => x.id === a.id)!.solo, true); e = ok(e, g[0], { a: "decidir", id: a.id, i: 1 }); }
        else e = junta(e, a.id, 1, [...mios, ...g.filter((q) => !mios.includes(q))].slice(0, Math.max(2, mios.length)));
      }
      assert.ok(vistaGuia(e).acuerdos.every((a) => a.cerrado)); for (const p of g) e = ok(e, p, { a: "reporte", contar: [0] });
      assert.notEqual(e.fase, "abierto", `${g} día ${hoy}: no cerró solo`);
      for (const a of vista(e, g[0]).acuerdos) { assert.ok(a.cerrado?.decidido, a.id); if (!a.firman.some((f) => g.includes(f.puesto))) { solos++; assert.match(a.cerrado.paso, /^Lo resolvió el becario\. /); } }
    }
    const f = vista(e, g[0]).final!; assert.equal(f.decididos, f.total, `${g}`); assert.ok(f.total >= 1 && (g.length < 3 || f.total >= 5), `${g} ${f.total}`); assert.ok(f.acuerdos.every((a) => a.eligio !== "Nadie decidió"));
  }
  assert.ok(solos > 10);
  let e = abrirDia(crear("guia", 9, ["patrocinios"]), T0).e; e = cerrarDia(ok(e, "patrocinios", { a: "fichar", lugar: "casa" }), T0); assert.equal(e.acuerdos["una-cosa"].cerrado?.decidido, false, "si alguien podía decidirlo y no lo hizo, sí se cobra");
});

test("equilibrio: la semana cuidada queda mejor en todo; la fácil se cobra al final; y ninguna es gratis", () => {
  const N = 120, media = (m: Modo) => { let g = 0; let c = 0, a = 0, d = 0, an = 0, j = 0; for (let i = 1; i <= N; i++) { const e = semana(i * 7919, m); assert.equal(e.fase, "final"); if (e.partido!.nuestros > e.partido!.suyos) g++; c += e.confianza; a += e.aficion; an += e.animo; d += e.caja - e.deuda; j += e.jugadores.prensa!.jefe; } return { gana: g / N, confianza: c / N, aficion: a / N, animo: an / N, dinero: d / N, jefe: j / N }; };
  const bien = media(CUIDADA), mal = media(FACIL);
  if (process.env.VER) console.log("equilibrio", bien, mal);
  for (const k of ["gana", "confianza", "aficion", "animo", "dinero", "jefe"] as const) assert.ok(bien[k] > mal[k], `${k}: ${bien[k]} / ${mal[k]}`);
  assert.ok(bien.gana > 0.5 && bien.gana < 0.85, `gana ${bien.gana}`); assert.ok(mal.gana < bien.gana - 0.25, `mal ${mal.gana}`); assert.ok(bien.dinero < 160_000);
  const e = semana(3, CUIDADA); assert.deepEqual(e, semana(3, CUIDADA)); assert.equal(vista(e, "prensa").final!.decididos, 6); assert.doesNotMatch(JSON.stringify(vista(e, "prensa").final), /"(jefe|cierto|avisos|hechos)"/, "al equipo no se le enseña qué le dijo cada quien a Don Rubén");
});

test("no decidir el lunes no es el truco: Doña Mercedes paga lo que se le cumplió y nunca más de lo que ofreció", () => {
  const paga = (...banderas: string[]) => { const e = { ...abrirDia(crear(), T0).e, dia: 4, banderas }, n = cerrarDia({ ...e, acuerdos: {} }, T0).noche.find((x) => /Mercedes/.test(x.texto))!; return [n.monto ?? 0, n.texto] as const; };
  const bien = ["visita", "mercedesTranquila", "cuentasClaras"], LONA = 22_000;
  assert.equal(paga("lona", "boletos200", ...bien)[0], 30_000); assert.equal(paga("lona", "boletos80", ...bien)[0], 30_000);
  for (const b of [["boletos80"], ["boletos200"], []]) { assert.ok(paga("lona", ...b, ...bien)[0] - LONA > paga(...b, ...bien)[0] || !b.length, `${b}`); assert.ok(paga("lona", ...b)[0] > paga(...b)[0]); }
  assert.match(paga("boletos80", ...bien)[1], /La lona no la vio/); assert.match(paga("boletos200", "mercedesMolesta")[1], /Me prometieron una lona/); assert.deepEqual(paga(...bien), [0, "Doña Mercedes no pagó: «No me cumplieron nada»"]);
  const neto = (i: number) => { let s = 0; for (let k = 1; k <= 30; k++) { const e = semana(k * 7919, { ...CUIDADA, acuerdo: { ...CUIDADA.acuerdo, "una-cosa": i } }); s += e.caja - e.deuda; } return s; };
  assert.ok(neto(1) > neto(2), "guardar el dinero no deja más que cumplir");
});

test("Finanzas es el único que ve lo que ya está comprometido, y el lunes casi no hay libre", () => {
  const e = abrirDia(crear(), T0).e; assert.equal(e.caja - CLUB.compromisos(e).reduce((s, [, n]) => s + n, 0), 2_000);
});

test("el celular no lleva los secretos en su código, y la entrada es por cookie de ese puesto", () => {
  const c = readFileSync("app/academia/semana/[codigo]/Semana.tsx", "utf8");
  for (const l of c.split("\n").filter((x) => x.startsWith("import"))) assert.ok(!/semana-historia/.test(l) && (!/academia\/semana"/.test(l) || l.startsWith("import type")), l);
  const e = crear(); e.jugadores.prensa!.llave = huella("abc");
  assert.equal(quienEs(e, "prensa.abc"), "prensa"); for (const x of [undefined, "", "prensa.", "prensa.x", "finanzas.abc", "__proto__.abc", `prensa.${huella("abc")}`]) assert.equal(quienEs(e, x), null);
  assert.equal(quienEs(liberar(e, "prensa"), "prensa."), null, "un puesto liberado no se abre con la llave vacía");
});

test("las pantallas de la junta no cargan respuestas, y en el juego no aparece que alguien se enteró: se dice una vez, al entrar", () => {
  const [semana, ...junta] = ["Semana.tsx", "Junta.tsx", "Juegos.tsx"].map((f) => readFileSync(`app/academia/semana/[codigo]/${f}`, "utf8"));
  for (const c of [semana, ...junta]) for (const l of c.split("\n").filter((x) => x.startsWith("import"))) { assert.ok(!/semana-historia|juegos-textos|\/medir|correo-ia/.test(l), l); if (/academia\/(semana|junta|juegos|junta-store)"/.test(l)) assert.ok(l.startsWith("import type"), l); }
  const pausa = /const PAUSA = \{[\s\S]*?\n\};/.exec(semana)![0]; assert.match(pausa, /800 911 2000/); assert.ok(!/guía|avis|tutor|papá|mamá/i.test(pausa));
  assert.equal(semana.match(/QUIEN_VE\.map/g)?.length, 1); assert.equal(QUIEN_VE.filter(([, que]) => /algo que preocupe/.test(que)).length, 1); assert.ok(!/preocupe/.test(semana + junta.join("")));
  assert.match(readFileSync("app/api/academia/semana/datos/route.ts", "utf8"), /if \(!\(await isAdminRequest\(req\)\)\) return new Response\("Not found", \{ status: 404 \}\)/);
});

/** Todo lo que baja un navegador al abrir esa pantalla: sigue cada import hasta el final. Los de tipos no cuentan, desaparecen al construir. */
function carga(f: string, ya = new Set<string>()): Set<string> {
  if (ya.has(f)) return ya; ya.add(f); const c = readFileSync(f, "utf8");
  for (const [, a, b] of c.matchAll(/^(?:import|export)\s+(?!type\b)(?:[^;"]*?from\s+)?"([^"]+)"|\bimport\("([^"]+)"\)/gm)) {
    const de = a ?? b, base = de.startsWith("@/") ? de.slice(2) : de.startsWith(".") ? join(dirname(f), de) : null, real = base && [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find((x) => existsSync(x) && statSync(x).isFile());
    if (real) carga(real, ya);
  }
  return ya;
}

test("ninguna pantalla baja la historia, las respuestas ni las reglas: ni directo ni por medio de otro archivo", () => {
  const tsx = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? tsx(`${d}/${x.name}`) : x.name.endsWith(".tsx") ? [`${d}/${x.name}`] : [])), pantallas = tsx("app/academia").filter((f) => !f.startsWith("app/academia/futbol/") && readFileSync(f, "utf8").includes('"use client"'));
  assert.ok(pantallas.length >= 14, String(pantallas.length)); const libres = ["azar", "calendario", "dias", "dibujos", "fotos", "horario", "malla", "niveles", "porque", "puestos", "telefono"];
  for (const f of pantallas) {
    const de = [...carga(f)].filter((x) => x.startsWith("lib/academia/")).map((x) => x.slice(13, -3)), extra = de.filter((x) => !libres.includes(x));
    // El panel de quien guía arma la empresa ahí mismo: solo carga los giros y los lugares, sin nada de lo que va a pasar.
    assert.deepEqual(extra.filter((x) => !(["empresa-mundo", "distribuidora-mundo", "negocio"].includes(x) && !f.includes("[codigo]"))), [], f);
  }
  assert.ok([...carga("app/api/academia/semana/route.ts")].some((x) => /empresa-acuerdos/.test(x)), "la prueba sí sabe seguir los imports");
});

test("privado: quien guía entra con sesión de admin, nada se indexa y en la academia no cargan píxeles", () => {
  const guia = readFileSync("app/api/academia/semana/route.ts", "utf8");
  assert.equal(guia.match(/isAdminRequest\(req\)\)\) return nada\(\)/g)?.length, 2);
  for (const p of ["app/academia/page.tsx", "app/academia/semana/page.tsx", "app/academia/futbol/page.tsx"]) assert.match(readFileSync(p, "utf8"), /notFound\(\)[\s\S]*/);
  assert.match(readFileSync("app/academia/semana/[codigo]/page.tsx", "utf8"), /index: false/);
  const l = readFileSync("app/layout.tsx", "utf8"), dentro = l.slice(l.indexOf("<SinMenores>"), l.indexOf("</SinMenores>"));
  for (const s of ["googletagmanager", "meta-pixel", "tiktok-pixel", "clarity"]) assert.ok(dentro.includes(s) && !l.replace(dentro, "").includes(`id="${s}`), s);
  const sql = readFileSync("supabase/migrations/0110_academia_semana.sql", "utf8"); assert.match(sql, /enable row level security/); assert.ok(!/create policy/.test(sql));
  assert.match(sql, /cron\.schedule\('academia-semanas-borrar'[\s\S]*interval '45 days'/, "se borra sola aunque nadie abra el panel");
  const cel = readFileSync("app/api/academia/semana/[codigo]/route.ts", "utf8");
  assert.equal(cel.match(/if \(!p && !\(await cabe\(req\)\)\) return muchos\(\);\n\s+if \(!r\) return noHay\(\);/g)?.length, 2, "una cookie inventada no evita el límite de quien adivina códigos");
  assert.match(cel, /httpOnly: true[^}]+path: "\/api\/academia\/semana"/);
  const sala = readFileSync("app/api/academia/semana/[codigo]/junta/route.ts", "utf8"); assert.match(sala, /if \(!mismoOrigen\(req\)\)/); assert.equal(sala.match(/return await contestar\(req,/g)?.length, 2, "la sala también cuenta a quien adivina códigos");
  for (const t of ["academia_semanas", "academia_juntas", "academia_eventos"]) assert.match(sql, new RegExp(`alter table public\\.${t} enable row level security`)); assert.equal(sql.match(/on delete cascade/g)?.length, 2, "al borrar la partida se van sus juntas y decisiones");
  for (const f of ["academia_guardar", "academia_sala"]) assert.match(sql, new RegExp(`revoke all on function public\\.${f}\\([^)]*\\) from public, anon, authenticated`));
});
