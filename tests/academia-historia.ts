/**
 * Las reglas que pasa lo escrito en cualquier historia de tres semanas, con todo lo que se puede vender y en todos los lugares: que los
 * textos queden bien armados, que nadie tenga dos juntas el mismo día, que todo se pueda resolver y que nada raro tumbe la partida.
 * Cada historia las corre en su archivo. Las de una partida completa están en `academia-tres-semanas.ts`.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { contextoDe, guionDe, type Guion } from "@/lib/academia/guion";
import { JUEGOS } from "@/lib/academia/juegos";
import { preguntasDe } from "@/lib/academia/junta";
import { nombreDe, type Negocio } from "@/lib/academia/negocio";
import { FRASES, abrirDia, actuar, cerrarDia, entrar, nuevaSemana, pidePermiso, vista, vistaGuia, type Accion, type Semana } from "@/lib/academia/semana";
import { HORAS_TALLER, RONDAS } from "@/lib/academia/talleres";
import { azar, frasesDe, malaDe, respuestas } from "./academia-robots";

/** Lo que cambia de una historia a otra. */
export type Escrita = {
  /** Con todo lo que se vende y en todos los lugares, y unas escritas a mano por quien guía. */
  muestra: readonly Negocio[];
  /** Una cualquiera, para lo que no depende de qué vende. */
  una: Negocio;
  /** Cuántos mensajes con frases le tocan a cada puesto. */
  correos: number;
  talleres: readonly string[];
  /** Lo que también se lee y no viene en el guion. */
  aparte?: (n: Negocio) => unknown;
  /** Lo que también sale solo si antes se decidió algo: qué, qué día y dónde. */
  usa?: (n: Negocio) => [si: string, dia: number, donde: string][];
  /** Cuántos textos hay por lo menos entre todas. */
  textos: number;
};

export const T0 = Date.UTC(2027, 0, 11, 20);
export const textos = (x: unknown, d = "", t: [string, string][] = []): [string, string][] => { if (typeof x === "string") t.push([d, x]); else if (Array.isArray(x)) x.forEach((y) => textos(y, d, t)); else if (x && typeof x === "object") for (const [k, y] of Object.entries(x)) if (!["bandera", "id", "juego", "clase", "firman", "forzoso", "si", "t", "dibujo", "mueve", "atras", "buena", "piezas", "p"].includes(k)) textos(y, `${d}.${k}`, t); return t; };
export const crear = (empresa: Negocio | undefined, semilla = 5, puestos: readonly Puesto[] = LISTA_PUESTOS) => { let e = nuevaSemana({ nombre: empresa ? "" : "Prueba FC", color: "#00f2ff", ritmo: "guia", semilla, empresa }); for (const p of puestos) e = entrar(e, p, `A-${p}`, `hash-${p}`).e; return e; };
export const ok = (e: Semana, p: Puesto, a: Accion) => { const r = actuar(e, p, a, T0); assert.equal(r.error, undefined, `${p} ${JSON.stringify(a)}: ${r.error}`); return r.e; };
export const falla = (e: Semana, p: Puesto, a: unknown, re: RegExp) => { const r = actuar(e, p, a as Accion, T0); assert.match(r.error ?? "", re, JSON.stringify(a)); return r.e; };
export const hasta = (e: Semana, dia: number) => { while (e.dia < dia || e.fase !== "abierto") e = e.fase === "abierto" ? cerrarDia(e, T0) : abrirDia(e, T0).e; return e; };
export const llegan = (e: Semana, lugar: "oficina" | "casa" = "oficina") => (Object.keys(e.jugadores) as Puesto[]).reduce((x, p) => ok(x, p, { a: "fichar", lugar }), e);

const MALO: [RegExp, string][] = [[/undefined|NaN|\[object|\bnull\b|\$\{|\}/, "hueco"], [/ {2}/, "doble espacio"], [/\.\.(?!\.)/, "dos puntos seguidos"], [/ [,.;:!?](?!\.)/, "espacio antes de signo"], [/(?<!\p{L})(de|a) el(?!\p{L})/u, "del o al"],
  [/(?<!\p{L})(los los|las las|un una|una un|los las|las los|el la|la el|un las|un los|una las|una los)(?!\p{L})/iu, "artículos"], [/\$-/, "negativo"], [/¿[^?]*$|^[^¿]*\?|¡[^!]*$|^[^¡]*!/, "signos sin pareja"]];

export function bienEscrita(h: Escrita) {
  const G = guionDe({ semilla: 5, empresa: h.una }), pocas = [h.una, ...h.muestra.filter((_, i) => i % 7 === 3)];

  test("los textos quedan bien armados con todo lo que se vende y en todos los lugares", () => {
    let n = 0; for (const empresa of h.muestra) {
      const g = guionDe({ semilla: 5, empresa }), e = nuevaSemana({ nombre: "", color: "", semilla: 1, empresa }), az = azar(n + 1);
      const t = textos({ turnos: g.turnos, acuerdos: g.acuerdos, titulares: g.titulares, listas: g.listas, pings: g.pings, problemas: g.problemas.map((p) => p(az)), cierre: g.cierre({ ...e, dia: 15 }), cuenta: [g.cuenta, g.termina, g.ultimo, g.diario], bandeja: g.bandeja ?? [],
        visitas: LISTA_PUESTOS.flatMap((p) => [0, 4, 9].map((d) => { const v = g.visita!(p, d + 1, d === 4); return [v.dice, v.sabes ?? "", v.opciones]; })), aparte: h.aparte?.(empresa) ?? [],
        talleres: LISTA_PUESTOS.flatMap((p) => [1, 2, 3].map((d) => { const w = g.taller!(p, d), q = w.ronda(0); return [w.nombre, w.hace, w.paso(0), w.paso(1), q.porque]; })) });
      n += t.length; for (const [d, s] of t) for (const [r, que] of MALO) assert.ok(!r.test(s) || (que === "signos sin pareja" && /«|»|…/.test(s)), `${que} en ${JSON.stringify(empresa)}${d}: ${s}`);
      assert.ok(nombreDe(empresa).length <= 24);
    }
    assert.ok(n > h.textos, `${n} textos`);
  });

  test("quince días por puesto: opciones que caben, mensajes que se pueden armar y una salida que el becario puede tomar", () => {
    assert.equal(G.dias, 15); assert.equal(G.pings.length, 15);
    for (const p of LISTA_PUESTOS) {
      assert.equal(G.turnos[p].length, 15); let correos = 0;
      for (const [i, d] of G.turnos[p].entries()) {
        const { opciones: o, arma, escribe } = d.tarea; assert.equal([o, arma, escribe].filter(Boolean).length, 1, `${p} ${i}`); assert.ok(d.notas.length, `${p} ${i} tiene algo privado`);
        if (o) { assert.ok(o.every((x) => x.horas >= 1 && x.horas <= 6), `${p} ${i}`); const [nadie, floja] = d.tarea.sin!; assert.ok(!pidePermiso(p, o[nadie]) && !o[nadie].delicado, `${p} ${i}: el becario no gasta de más ni hace trampa`); assert.notEqual(nadie, floja); }
        if (arma) { correos++; assert.equal(new Set(arma.frases.map(([t]) => t)).size, arma.frases.length); for (const q of [0, 1, 2]) assert.equal(arma.frases.filter(([, y]) => y === q).length, 1, `${p} ${i}`); assert.ok(arma.frases.filter(([, y]) => y === "mal").length >= 1 && arma.frases.length <= 8); }
      }
      assert.equal(correos, h.correos, p); assert.equal(G.turnos[p].filter((d) => d.tarea.escribe).length, 0, "una empresa no gasta IA");
    }
  });

  test("veintisiete acuerdos: cada quien sabe una parte, tienen su juego y ninguna decisión cuenta un secreto", () => {
    assert.equal(G.acuerdos.length, 27); assert.equal(new Set(G.acuerdos.map((a) => a.id)).size, 27); const cuantos = Object.fromEntries(LISTA_PUESTOS.map((p) => [p, 0]));
    for (let d = 1; d <= 15; d++) { const hoy = G.acuerdos.filter((a) => a.dia === d); assert.ok(hoy.length >= 1 && hoy.length <= 2, `día ${d}`); const f = hoy.flatMap((a) => a.firman); assert.equal(new Set(f).size, f.length, `día ${d}: nadie tiene dos juntas`); }
    for (const a of G.acuerdos) {
      assert.match(a.id, /^[a-z-]{3,20}$/); assert.notEqual(a.id, "linea"); assert.ok(a.firman.length >= 2 && JUEGOS[a.juego], a.id); if (a.minimo) assert.ok(a.firman.length === 5 && a.minimo === 3 && (!a.forzoso || a.firman.includes(a.forzoso)));
      for (const p of a.firman) { cuantos[p]++; assert.ok(a.sabes[p] && a.cuenta[p] && a.clase[p], `${a.id} ${p}`); } assert.deepEqual(Object.keys(a.clase).sort(), Object.keys(a.sabes).sort(), a.id);
      assert.equal(new Set(a.duele.quienes).size, 4, a.id); for (const p of a.duele.por) assert.ok(p.a.length && p.a.every((i) => i >= 0 && i < 4) && p.porque.length > 20, a.id); for (const p of a.firman) assert.ok(!JSON.stringify(a.duele).includes(a.sabes[p]!), a.id);
    }
    assert.ok(Object.values(cuantos).every((n) => n >= 12), JSON.stringify(cuantos)); assert.equal(new Set(G.acuerdos.map((a) => a.juego)).size, 10, "salen los diez juegos");
    const calientan = G.acuerdos.flatMap((a, i) => preguntasDe(5, i)); assert.equal(calientan.length, 81); assert.equal(new Set(calientan).size, 81, "en tres semanas no se repite ninguna pregunta");
    // Cada quien juega los diez, nunca el mismo dos días seguidos, y ¿Cuánto es? en dos días o más: con uno solo no se podría decir nada de sus números.
    for (const p of LISTA_PUESTOS) { const suyos = G.acuerdos.filter((a) => a.firman.includes(p)).sort((a, b) => a.dia - b.dia); assert.equal(new Set(suyos.map((a) => a.juego)).size, 10, p); assert.ok(suyos.every((a, i) => a.juego !== suyos[i + 1]?.juego), p); assert.ok(suyos.filter((a) => a.juego === "cuanto").length >= 2, p); }
    // Si un juego sale en varias juntas, a cada una le toca su parte del montón.
    for (const j of new Set(G.acuerdos.map((a) => a.juego))) { const partes = G.acuerdos.filter((a) => a.juego === j).map((a) => contextoDe(G, a.id).parte); assert.deepEqual(partes, partes.map((_, i) => [i, partes.length])); }
  });

  test("los problemas de ¿Cuánto es? salen cerrados, cada quien tiene un dato y ninguno trae la respuesta", () => {
    for (const empresa of pocas) { const { problemas } = guionDe({ semilla: 9, empresa }); assert.equal(problemas.length, 24); const preguntas = new Set<string>();
      for (const [i, f] of problemas.entries()) for (let s = 1; s <= 40; s++) { const q = f(azar(s * 7 + i)), n = q.total.toLocaleString("es-MX"), suelta = new RegExp(`(?<![\\d,.])${n.replace(".", "\\.")}(?![\\d]|[,.]\\d)`);
        if (s === 1) preguntas.add(q.pregunta); assert.ok(Number.isInteger(q.total) && q.total > 0, `${i}: ${q.total}`); assert.ok(q.sirven.length >= 2 && q.sobran.length >= 2 && q.sirven.length + q.sobran.length >= 5, `${i}`);
        const dato = q.sirven.find((t) => suelta.test(t)); assert.ok(!dato, `${i}: «${dato}» ya dice ${n}`); for (const t of [q.pregunta, q.como, ...q.sirven, ...q.sobran]) assert.ok(!/undefined|NaN|\d\.\d/.test(t), t); }
      assert.equal(preguntas.size, 24); }
  });

  test("lo que pasa después tiene de dónde salir: cada consecuencia viene de algo que se pudo decidir antes", () => {
    for (const empresa of pocas) {
      const g: Guion = guionDe({ semilla: 9, empresa }), cuando = new Map<string, number>(), pon = (b: string | undefined, d: number) => { if (b) cuando.set(b, Math.min(cuando.get(b) ?? 99, d)); };
      for (const a of g.acuerdos) for (const o of [...a.opciones, a.nadie]) pon(o.efecto.bandera, a.dia);
      for (const t of Object.values(g.turnos)) t.forEach((d, i) => { for (const o of d.tarea.opciones ?? Object.values(d.tarea.arma!.niveles)) pon(o.efecto.bandera, i + 1); });
      const usa: [string, number, string][] = [...g.titulares.filter((t) => t.si).map((t) => [t.si, t.dia, "titular"] as [string, number, string]), ...LISTA_PUESTOS.flatMap((p) => g.turnos[p].flatMap((d, i) => d.notas.filter((n) => n.si).map((n) => [n.si!, i + 1, `nota ${p}`] as [string, number, string]))), ...(h.usa?.(empresa) ?? [])];
      assert.ok(usa.length > 25, String(usa.length)); for (const [b, d, q] of usa) assert.ok((cuando.get(b) ?? 99) < d, `${q} del día ${d} usa «${b}», que se decide el ${cuando.get(b)}`);
      for (let d = 2; d <= 15; d++) assert.equal(g.titulares.filter((t) => t.dia === d).at(-1)!.si, "", `el día ${d} siempre hay qué leer`);
    }
  });

  test("nadie ve lo de los demás, ni lo que va a pasar: tres semanas en cada puesto", () => {
    let e = crear(h.una);
    for (let d = 0; d < 15; d++) {
      e = llegan(abrirDia(e, T0).e);
      for (const p of LISTA_PUESTOS) {
        const v = vista(e, p, T0), s = JSON.stringify(v), dentro = (x: string) => s.includes(JSON.stringify(x).slice(1, -1));
        for (const q of LISTA_PUESTOS) {
          assert.ok(!s.includes(`hash-${q}`)); if (q === p) continue;
          for (const n of G.turnos[q][d].notas) assert.ok(!dentro(n.texto), `${p} ve nota de ${q}: ${n.texto}`); assert.ok(!dentro(G.turnos[q][d].tarea.cuerpo) && !s.includes(`"firma":"${e.jugadores[q]!.firma}"`), `${p} ve la tarea o la firma de ${q}`);
          for (const a of G.acuerdos) assert.ok(!dentro(a.sabes[q] ?? "¬"), `${p} ve lo que sabe ${q} de ${a.id}`);
        }
        for (const a of G.acuerdos) if (a.dia === d + 1) for (const o of a.opciones) assert.ok(!dentro(o.paso), `${a.id}: qué pasa si…`); for (const o of G.turnos[p][d].tarea.opciones ?? []) assert.ok(!dentro(o.paso));
        for (const a of G.bandeja ?? []) for (const o of a.opciones) assert.ok(!dentro(o.paso), `${a.id}: qué pasa si…`);
        assert.ok(!/bandera|"efecto"|"paja"|"mal"|"exagerado"|"soso"|"claro"|"moda"|"sirve"/.test(s), "no se ve la consecuencia antes de decidir"); assert.equal(v.finanzas !== null, p === "finanzas"); if (p !== "finanzas") assert.ok(!/"debe"|"deuda"/.test(s));
        const k = Object.keys(e.jugadores).filter((q) => q !== p).map((q) => e.jugadores[q as Puesto]!.jefe); assert.ok(k.length === 4 && !/"jefe":\d/.test(s.replace(JSON.stringify(v.yo), "")), "lo que piensa el jefe es de cada quien");
      }
      const g = JSON.stringify(vistaGuia(e)); assert.ok(!/hash-|cierto|"jefe"/.test(g)); e = cerrarDia(e, T0);
    }
    assert.equal(e.fase, "final");
  });

  test("talleres: todos tienen solución, un toque raro no cuenta y nadie manda la respuesta al celular", () => {
    const cuenta: Record<string, number> = {}; let n = 0;
    for (const [s, empresa] of h.muestra.entries()) { const g = guionDe({ semilla: s * 977 + 5, empresa }); for (const p of LISTA_PUESTOS) for (let d = 1; d <= 15; d += 1 + (s % 3)) { const w = g.taller!(p, d); for (let r = 0; r < RONDAS; r++) {
      const q = w.ronda(r); n++; cuenta[w.id] = (cuenta[w.id] ?? 0) + 1; let sirve = false; for (const y of respuestas(q.datos)) if (q.revisa(y)?.bien) { sirve = true; break; }
      assert.ok(sirve, `${w.id} sin solución: ${JSON.stringify(q.datos).slice(0, 200)}`); assert.ok(q.porque.length > 10); const m = q.revisa(malaDe(q.datos)); assert.ok(m, `${w.id}: se entiende aunque esté mal`); if (!m.bien) assert.ok(m.pista.length > 10);
      for (const raro of [undefined, null, "0", {}, [NaN], [1e9], [-1], ["a"], { length: 3 }, -1, 1.5, 99]) assert.ok(!q.revisa(raro)?.bien, `${w.id} acepta ${JSON.stringify(raro)}`);
    } } }
    assert.deepEqual(Object.keys(cuenta).sort(), [...h.talleres].sort()); assert.ok(n > h.muestra.length * 100, String(n));
  });

  test("el taller en el día: cuesta horas, a la primera falla se da una pista y a la segunda se explica y se sigue", () => {
    for (const p of LISTA_PUESTOS) for (const dia of [1, 2]) {
      let e = llegan(hasta(crear(h.una), dia)); const w = G.taller!(p, dia), v = () => vista(e, p, T0).taller!; assert.equal(v().van, null); falla(e, p, { a: "taller", r: 0 }, /Primero ábrelo/);
      const horas = e.jugadores[p]!.horas; e = ok(e, p, { a: "taller", abre: true }); assert.equal(e.jugadores[p]!.horas, horas - HORAS_TALLER); assert.equal(v().van, 0);
      for (let r = 0; r < RONDAS; r++) {
        const q = w.ronda(r); if (q.datos.t === "memoria") { falla(e, p, { a: "taller", r: [0, 0, 0] }, /Primero apréndete/); assert.ok(v().datos!.t === "memoria" && (v().datos as { dice: string | null }).dice); e = ok(e, p, { a: "taller", ya: true }); assert.equal((v().datos as { dice: string | null }).dice, null, "ya no se ve el pedido"); }
        falla(e, p, { a: "taller", r: "?" }, /Falta algo/); assert.ok(!JSON.stringify(v().datos).includes(q.porque)); const bien = [...respuestas(q.datos)].find((y) => q.revisa(y)?.bien), mal = [malaDe(q.datos), ...respuestas(q.datos)].find((y) => q.revisa(y)?.bien === false);
        if (r === 0 && mal !== undefined) { e = ok(e, p, { a: "taller", r: mal }); assert.equal(v().van, 0); assert.ok(v().pista); if (q.datos.t === "memoria") e = ok(e, p, { a: "taller", ya: true }); e = ok(e, p, { a: "taller", r: mal }); assert.equal(v().antes!.bien, false); assert.equal(v().antes!.texto, q.porque); }
        else e = ok(e, p, { a: "taller", r: bien }); if (r < 2) assert.equal(v().van, r + 1);
      }
      assert.equal(v().van, 3); assert.ok(v().paso); falla(e, p, { a: "taller", abre: true }, /Ya terminaste/); assert.ok(e.jugadores[p]!.taller!.puntos <= 3);
    }
  });

  test("los mensajes que se arman: hacen falta las tres cosas, y una frase mala los echa a perder", () => {
    for (const p of LISTA_PUESTOS) for (const [i, d] of G.turnos[p].entries()) { const w = d.tarea.arma; if (!w) continue;
      const e = llegan(hasta(crear(h.una), i + 1)), manda = (f: number[]) => ok(e, p, { a: "arma", frases: f }).jugadores[p]!, mal = w.frases.findIndex(([, y]) => y === "mal"), tres = frasesDe(w, [true, true, true]);
      assert.equal(manda(tres).tarea.paso, w.niveles.bien.paso, `${p} ${i + 1}`); assert.equal(manda([...tres, mal]).tarea.paso === w.niveles.bien.paso, false); assert.equal(manda(frasesDe(w, [false, false, false])).tarea.paso, w.niveles.mal.paso);
      const v = JSON.stringify(vista(e, p, T0).tarea); assert.ok(v.includes(w.frases[tres[0]][0]) && !v.includes(w.niveles.bien.paso)); assert.match(manda(tres).hechos.at(-1)!.texto, /^Escribirles? (al |a (?!el ))/);
      for (const f of [[], tres.slice(0, FRASES.min - 1), [0, 0, 1], [0, 1, 99], [0, 1, -1], "012", w.frases.map((_, k) => k)]) falla(e, p, { a: "arma", frases: f }, /Escoge de/);
    }
  });

  test("alguien se asoma: una vez al día, cuando ya se hizo algo, y cambia poquito", () => {
    const todas = new Map<string, ReturnType<NonNullable<Guion["visita"]>>>(); for (let semilla = 1; semilla <= 12; semilla++) { const g = guionDe({ semilla, empresa: h.una }); for (const p of LISTA_PUESTOS) for (let d = 1; d <= 15; d++) for (const casa of [true, false]) { const v = g.visita!(p, d, casa); todas.set(v.id, v); } }
    assert.ok(todas.size >= 30, String(todas.size)); for (const v of todas.values()) { assert.ok(v.opciones.length >= 2, v.id); for (const o of v.opciones) { assert.ok(o.horas <= 1 && Math.abs(o.efecto.caja ?? 0) <= 1_500, v.id); for (const k of ["aficion", "animo", "confianza", "jefe", "equipo", "fuerza"] as const) assert.ok(Math.abs(o.efecto[k] ?? 0) <= 5, `${v.id} ${k}`); assert.ok(!o.efecto.bandera); } assert.ok(v.opciones.some((o) => o.horas === 0), `${v.id}: siempre se puede sin gastar horas`); }
    for (const p of LISTA_PUESTOS) assert.equal(new Set(Array.from({ length: 15 }, (_, i) => G.visita!(p, i + 1, false).id)).size, 15, "en la oficina no se repite nadie");
    let e = llegan(hasta(crear(h.una), 2)); const p = "deportiva"; assert.equal(vista(e, p, T0).visita, null); falla(e, p, { a: "visita", i: 0 }, /Ya se fue/);
    e = ok(e, p, { a: "tarea", i: G.turnos[p][1].tarea.sin![0] }); const v = vista(e, p, T0).visita!; assert.ok(v.de && v.opciones.length >= 2 && !JSON.stringify(v).includes(G.visita!(p, 2, false).opciones[0].paso)); assert.equal(vista(e, "prensa", T0).visita, null, "nadie más la ve");
    falla(e, p, { a: "visita", i: 9 }, /Ya se fue/); e = ok(e, p, { a: "visita", i: v.opciones[0].i }); assert.ok(vista(e, p, T0).visita!.paso); falla(e, p, { a: "visita", i: v.opciones[1].i }, /Ya se fue/);
  });

  test("nada de lo que mande un navegador tumba la partida ni la deja a medias", () => {
    const llego = llegan(hasta(crear(h.una), 5)), abrio = LISTA_PUESTOS.reduce((x, p) => ok(x, p, { a: "taller", abre: true }), llego), sigue = llegan(hasta(cerrarDia(llego, T0), 6));
    assert.equal(basura([llego, abrio, sigue]) > 20, !!G.bandeja, "también mueve pendientes");
  });
}

/** Miles de mensajes sin pies ni cabeza, como los podría mandar cualquiera. Dice cuántos movieron un pendiente. */
export function basura(partidas: readonly Semana[]): number {
  const az = azar(9), raro = [undefined, null, true, false, -1, 0, 1, 2, 3, 99, 1e9, 0.5, NaN, "", "0", "finanzas", "prensa", "hacer", "oficina", "voy", "__proto__", "constructor", "x".repeat(5_000), [], [0, 1, 2], [0, 0, 0], [-1], [[0]], {}, { length: 3 }, { a: 1 }], uno = <T,>(x: readonly T[]) => x[Math.floor(az() * x.length)];
  const acciones = ["fichar", "tarea", "permiso", "retirar", "autorizar", "gasto", "decidir", "citar", "cita", "comer", "ayudar", "ping", "ve", "publica", "gusta", "revisar", "arma", "taller", "visita", "reporte", "calla", "asunto", "nada", "__proto__"], campos = ["lugar", "i", "id", "hora", "va", "si", "de", "con", "codigo", "a_quien", "r", "que", "cumple", "frases", "abre", "ya", "contar", "hace"];
  // Con un error solo se puede mover la cuenta de intentos con una firma que no era.
  const sin = (s: Semana) => JSON.stringify(s).replace(/"intentos":\d+/g, ""); let pasaron = 0, pedidos = 0;
  for (const [k, e] of partidas.entries()) { const antes = JSON.stringify(e), ids = Object.keys(e.asuntos ?? { x: 1 }); for (let n = 0; n < 3_000; n++) {
    let p = uno(LISTA_PUESTOS); const x: Record<string, unknown> = { a: acciones[n % acciones.length] }; for (const c of campos) if (az() < 0.6) x[c] = uno(raro);
    if (x.a === "asunto" && az() < 0.8) { const id = uno(ids); Object.assign(x, { id, hace: uno(["resolver", "preguntar", "mas", "pasar", "regresar", "tomar"]) }); if (az() < 0.7) p = e.asuntos?.[id].de ?? p; }
    const r = actuar(e, p, x as Accion, T0), dice = `${k} ${p} ${JSON.stringify(x).slice(0, 300)}`; assert.equal(JSON.stringify(e), antes, `cambió lo que recibió: ${dice}`); if (r.error) { assert.equal(sin(r.e), sin(e), dice); continue; }
    pasaron++; if (x.a === "asunto") pedidos++; for (const y of [r.e.caja, r.e.deuda, r.e.aficion, r.e.animo, r.e.confianza, r.e.fuerza, ...LISTA_PUESTOS.flatMap((q) => { const o = r.e.jugadores[q]!; return [o.horas, o.jefe, o.equipo]; })]) assert.ok(Number.isFinite(y), dice);
    assert.ok(LISTA_PUESTOS.every((q) => r.e.jugadores[q]!.horas >= 0), dice); assert.ok(JSON.stringify(r.e).length < antes.length + 3_000, `guardó de más: ${dice}`); vista(r.e, p, T0);
  } }
  assert.ok(pasaron > 30 * partidas.length, String(pasaron)); return pedidos;
}
