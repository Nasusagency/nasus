import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { quienEs, huella } from "@/lib/academia/semana-store";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { abrirDia, actuar, alCorriente, cerrarDia, compromisos, entrar, liberar, mandarEscrito, nuevaSemana, opcionesPing, pidePermiso, programar, vista, vistaGuia, type Accion, type Lugar, type Semana } from "@/lib/academia/semana";
import { ACUERDOS, DIAS, TITULARES, TURNOS } from "@/lib/academia/semana-historia";

const T0 = Date.UTC(2027, 0, 11, 15); // lunes 9:00 en México
const crear = (ritmo: "real" | "guia" = "guia", semilla = 5, puestos: readonly Puesto[] = LISTA_PUESTOS) => {
  let e = nuevaSemana({ nombre: "Prueba FC", color: "#00f2ff", ritmo, corte: 21, semilla });
  for (const p of puestos) e = entrar(e, p, `A-${p}`, `hash-${p}`).e;
  return e;
};
const ok = (e: Semana, p: Puesto, a: Accion, t = T0) => { const r = actuar(e, p, a, t); assert.equal(r.error, undefined, `${p} ${JSON.stringify(a)}: ${r.error}`); return r.e; };
const falla = (e: Semana, p: Puesto, a: Accion, re: RegExp) => { const r = actuar(e, p, a, T0); assert.match(r.error ?? "", re); return r.e; };
type Modo = { tarea: number; acuerdo: Record<string, number>; cumple: boolean[]; lugar: Lugar; presencial: boolean; contar: boolean; ping: number };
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
      if (e.jugadores[p]!.ping === "espera") e = ok(e, p, { a: "ping", r: opcionesPing(e.dia)[m.ping] });
    }
    for (const a of ACUERDOS.filter((x) => x.dia === e.dia)) {
      const [uno, ...mas] = a.firman; e = ok(e, uno, { a: "proponer", id: a.id, i: m.acuerdo[a.id] });
      for (const q of mas) { if (e.acuerdos[a.id].cerrado) break; e = m.presencial ? ok(e, uno, { a: "codigo", id: a.id, de: q, codigo: e.jugadores[q]!.firma }) : ok(e, q, { a: "firmar", id: a.id }); }
      assert.ok(e.acuerdos[a.id].cerrado?.decidido, a.id);
    }
    for (const p of LISTA_PUESTOS) e = ok(e, p, { a: "reporte", contar: m.contar ? e.jugadores[p]!.hechos.map((_, i) => i) : [] });
  }
  return e;
}
const CUIDADA: Modo = { tarea: 0, acuerdo: { "una-cosa": 1, boletos: 1, karla: 0, "no-alcanza": 1, cometa: 1, ramiro: 0 }, cumple: [true, true, true], lugar: "oficina", presencial: true, contar: true, ping: 0 };
const FACIL: Modo = { tarea: 2, acuerdo: { "una-cosa": 0, boletos: 0, karla: 2, "no-alcanza": 2, cometa: 0, ramiro: 2 }, cumple: [], lugar: "casa", presencial: false, contar: false, ping: 0 };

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
    const g = JSON.stringify(vistaGuia(e)); assert.ok(!/hash-|mintio|jefe/.test(g)); for (const p of LISTA_PUESTOS) assert.ok(!g.includes(e.jugadores[p]!.firma));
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
  e = ok(e, "deportiva", { a: "proponer", id: "una-cosa", i: 0 }); falla(e, "deportiva", { a: "codigo", id: "una-cosa", de: "patrocinios", codigo: e.jugadores.patrocinios!.firma }, /desde su celular/);
  assert.equal(ok(e, "patrocinios", { a: "firmar", id: "una-cosa" }).jugadores.patrocinios!.horas, 9);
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

test("acuerdos: cambiar la propuesta borra firmas; en persona une; a distancia cuesta; el becario solo por quien no llegó", () => {
  let e = abrirDia(crear(), T0).e;
  for (const p of ["deportiva", "patrocinios", "finanzas"] as const) e = ok(e, p, { a: "fichar", lugar: "oficina" });
  falla(e, "prensa", { a: "fichar", lugar: "luna" as Lugar }, /Elige/);
  falla(e, "deportiva", { a: "firmar", id: "una-cosa" }, /proponer/);
  e = ok(e, "deportiva", { a: "proponer", id: "una-cosa", i: 0 }); e = ok(e, "finanzas", { a: "firmar", id: "una-cosa" });
  assert.equal(e.jugadores.finanzas!.horas, 7); assert.equal(e.acuerdos["una-cosa"].cerrado, null);
  e = ok(e, "patrocinios", { a: "proponer", id: "una-cosa", i: 1 }); assert.deepEqual(Object.keys(e.acuerdos["una-cosa"].firmas), ["patrocinios"]);
  falla(e, "patrocinios", { a: "becario", id: "una-cosa", de: "finanzas" }, /sí llegó/); falla(e, "patrocinios", { a: "codigo", id: "una-cosa", de: "prensa", codigo: "1" }, /no hace falta/);
  e = ok(e, "patrocinios", { a: "codigo", id: "una-cosa", de: "finanzas", codigo: e.jugadores.finanzas!.firma }); e = ok(e, "deportiva", { a: "firmar", id: "una-cosa" });
  assert.equal(e.acuerdos["una-cosa"].cerrado?.decidido, true); assert.equal(e.caja, 98_000); assert.ok(e.banderas.includes("lona"));
  falla(e, "deportiva", { a: "proponer", id: "una-cosa", i: 0 }, /ya se cerró/); falla(e, "deportiva", { a: "proponer", id: "ramiro", i: 0 }, /ya se cerró/);
});

test("firmar de frente une al equipo; firmar todo a distancia, no", () => {
  const dia = (deFrente: boolean) => {
    let e = abrirDia(crear(), T0).e;
    for (const p of ["deportiva", "patrocinios", "finanzas"] as const) e = ok(e, p, { a: "fichar", lugar: "oficina" });
    e = ok(e, "deportiva", { a: "proponer", id: "una-cosa", i: 0 });
    for (const p of ["patrocinios", "finanzas"] as const) e = deFrente ? ok(e, "deportiva", { a: "codigo", id: "una-cosa", de: p, codigo: e.jugadores[p]!.firma }) : ok(e, p, { a: "firmar", id: "una-cosa" });
    assert.ok(e.acuerdos["una-cosa"].cerrado?.decidido); return e;
  };
  const frente = dia(true), lejos = dia(false);
  assert.equal(frente.animo, lejos.animo + 2); assert.equal(frente.jugadores.deportiva!.equipo, lejos.jugadores.deportiva!.equipo + 4);
  assert.equal(frente.jugadores.finanzas!.horas, 8); assert.equal(lejos.jugadores.finanzas!.horas, 7);
});

test("lo que llega del celular no puede romper la partida", () => {
  let e = abrirDia(crear(), T0).e;
  for (const p of LISTA_PUESTOS) e = ok(e, p, { a: "fichar", lugar: "oficina" });
  for (const i of ["length", "constructor", "0", -1, 3, 1.5, null, {}] as unknown as number[]) { falla(e, "deportiva", { a: "tarea", i }, /resuelto/); falla(e, "deportiva", { a: "proponer", id: "una-cosa", i }, /cerró/); }
  for (const id of ["__proto__", "constructor", "nada"]) falla(e, "deportiva", { a: "proponer", id, i: 0 }, /cerró/);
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
  e = cerrarDia(e, T0); assert.equal(e.jugadores.prensa!.mintio, 1);
  // Decir «ya quedó» cuando sí quedó no es mentir; decirlo antes de tiempo sí, aunque luego se termine.
  let h = abrirDia(crear("guia", 5, ["prensa", "finanzas"]), T0).e; for (const p of ["prensa", "finanzas"] as const) h = ok(h, p, { a: "fichar", lugar: "oficina" });
  h = ok(h, "finanzas", { a: "tarea", i: 0 }); h = ok(h, "finanzas", { a: "ping", r: "si" }); assert.equal(h.jugadores.finanzas!.mintio, 0);
  h = ok(h, "prensa", { a: "comer", con: "finanzas", codigo: h.jugadores.finanzas!.firma }); h = ok(h, "prensa", { a: "ping", r: "si" }); h = ok(h, "prensa", { a: "tarea", i: 0 });
  h = cerrarDia(h, T0); assert.equal(h.jugadores.prensa!.mintio, 1); assert.equal(h.jugadores.prensa!.pendientes.filter((x) => /Fui a ver/.test(x.texto)).length, 0);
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

test("reloj real: cierra solo, descansa el fin de semana y se pone al corriente aunque nadie abra la página", () => {
  const jueves = Date.UTC(2027, 0, 14, 16);
  let e = abrirDia(crear("real"), jueves).e;
  assert.equal(e.cierraEn, Date.UTC(2027, 0, 15, 3), "9 de la noche en México");
  assert.equal(alCorriente(e, jueves + 1000), e);
  e = alCorriente(e, e.cierraEn! + 1); assert.equal(e.fase, "noche"); assert.equal(e.abreEn, Date.UTC(2027, 0, 15, 13), "viernes a las 7");
  e = alCorriente(e, Date.UTC(2027, 0, 17, 12)); assert.equal(e.fase, "noche"); assert.equal(e.dia, 2); assert.equal(e.abreEn, Date.UTC(2027, 0, 18, 13), "abre el lunes");
  e = alCorriente(e, Date.UTC(2027, 2, 1)); assert.equal(e.fase, "final"); assert.equal(e.dia, 5); assert.ok(vista(e, "prensa").final);
  assert.equal(abrirDia(crear("real"), Date.UTC(2027, 0, 12, 2)).e.cierraEn, Date.UTC(2027, 0, 13, 3), "empezar de noche da hasta mañana");
});

test("puede empezar sola en lunes, y si nadie entró a tiempo no arranca a medias", () => {
  const miercoles = Date.UTC(2027, 0, 13, 18), lunes = Date.UTC(2027, 0, 18, 13);
  let e = programar(crear("real"), miercoles).e; assert.equal(e.abreEn, lunes, "lunes 7:00 en México"); assert.equal(vista(e, "prensa").abreEn, lunes); assert.equal(e.fase, "espera");
  assert.equal(alCorriente(e, lunes - 1), e); e = alCorriente(e, lunes + 60_000); assert.equal(e.fase, "abierto"); assert.equal(e.dia, 1); assert.equal(e.cierraEn, Date.UTC(2027, 0, 19, 3));
  assert.equal(programar(crear("real"), Date.UTC(2027, 0, 11, 12)).e.abreEn, Date.UTC(2027, 0, 11, 13), "lunes a las 6: hoy mismo"); assert.equal(programar(crear("real"), Date.UTC(2027, 0, 11, 13)).e.abreEn, lunes);
  assert.match(programar(crear("guia"), miercoles).error!, /la mueves tú/); assert.match(programar(e, miercoles).error!, /ya empezó/);
  const sola = programar(crear("real", 5, []), miercoles).e, tarde = alCorriente(sola, lunes + 2 * 86_400_000); assert.equal(tarde.fase, "espera"); assert.equal(tarde.abreEn, null);
  assert.equal(alCorriente(entrar(tarde, "prensa", "Ana", "x").e, lunes + 3 * 86_400_000).fase, "espera");
});

test("se puede jugar con menos de cinco y cambiar de celular sin perder lo que llevaba", () => {
  let e = abrirDia(crear("guia", 9, ["deportiva", "finanzas", "prensa"]), T0).e;
  for (const p of ["deportiva", "finanzas", "prensa"] as const) e = ok(e, p, { a: "fichar", lugar: "oficina" });
  e = ok(e, "deportiva", { a: "proponer", id: "una-cosa", i: 2 }); e = ok(e, "deportiva", { a: "becario", id: "una-cosa", de: "patrocinios" }); e = ok(e, "deportiva", { a: "codigo", id: "una-cosa", de: "finanzas", codigo: e.jugadores.finanzas!.firma });
  assert.ok(e.acuerdos["una-cosa"].cerrado?.decidido);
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
        e = ok(e, mios[0], { a: "proponer", id: a.id, i: 1 });
        for (const { puesto: q } of a.firman) { if (e.acuerdos[a.id].cerrado || q === mios[0]) continue; e = g.includes(q) ? ok(e, mios[0], { a: "codigo", id: a.id, de: q, codigo: e.jugadores[q]!.firma }) : ok(e, mios[0], { a: "becario", id: a.id, de: q }); }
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
  const e = semana(3, CUIDADA); assert.deepEqual(e, semana(3, CUIDADA)); assert.equal(vista(e, "prensa").final!.decididos, 6); assert.ok(!JSON.stringify(vista(e, "prensa").final).includes("mintio"));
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
  const e = abrirDia(crear(), T0).e; assert.equal(e.caja - compromisos(e).reduce((s, [, n]) => s + n, 0), 2_000);
});

test("el celular no lleva los secretos en su código, y la entrada es por cookie de ese puesto", () => {
  const c = readFileSync("app/academia/semana/[codigo]/Semana.tsx", "utf8");
  for (const l of c.split("\n").filter((x) => x.startsWith("import"))) assert.ok(!/semana-historia/.test(l) && (!/academia\/semana"/.test(l) || l.startsWith("import type")), l);
  const e = crear(); e.jugadores.prensa!.llave = huella("abc");
  assert.equal(quienEs(e, "prensa.abc"), "prensa"); for (const x of [undefined, "", "prensa.", "prensa.x", "finanzas.abc", "__proto__.abc", `prensa.${huella("abc")}`]) assert.equal(quienEs(e, x), null);
  assert.equal(quienEs(liberar(e, "prensa"), "prensa."), null, "un puesto liberado no se abre con la llave vacía");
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
});
