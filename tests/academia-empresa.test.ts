import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, statSync } from "node:fs";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { COSITAS, PRODUCTOS } from "@/lib/academia/dibujos";
import { GIROS, LUGARES, PROBLEMAS, leerEmpresa, mundoDe, nombreSugerido, type Empresa } from "@/lib/academia/empresa-mundo";
import { ESCENAS, HAY, fotoDe } from "@/lib/academia/fotos";
import { contextoDe, guionDe, type Guion } from "@/lib/academia/guion";
import { JUEGOS } from "@/lib/academia/juegos";
import { preguntasDe } from "@/lib/academia/junta";
import { COMIDA, FRASES, HORAS, abrirDia, actuar, cerrarDia, entrar, marcarSala, nuevaSemana, otrasSalas, pidePermiso, vista, vistaGuia, type Accion, type Semana } from "@/lib/academia/semana";
import { HORAS_TALLER, RONDAS, cuadras, tallerDe } from "@/lib/academia/talleres";
import { LISTA_QUES, TANDAS, cachan } from "@/lib/academia/tiki";
import { DE_TODO, MODAS, PARA_SUBIR, RETOS, cuentaDe, sucesosDe } from "@/lib/academia/tiki-textos";
import { EN_CASA, EN_OFICINA } from "@/lib/academia/visitas";
import { azar, frasesDe, malaDe, respuestas } from "./academia-robots";

const T0 = Date.UTC(2027, 0, 11, 20);
const E = (giro: string, lugar: string, problema = "deuda") => ({ giro, lugar, problema }) as Empresa;
const PROPIAS = [["come", "las", "tostadas"], ["usa", "los", "zapatos de baile"], ["juega", "las", "marionetas"], ["aparato", "los", "relojes"]].map(([familia, art, cosas], i) => ({ giro: "otro", cosas, art, familia, lugar: "otro", donde: i % 2 ? "el norte" : "Tequila", clima: ["normal", "frio", "calor", "lluvia"][i], problema: PROBLEMAS[i].id }) as Empresa);
/** Todos los giros y todos los lugares, cada uno varias veces, y cuatro inventadas por quien guía. */
const MUESTRA = [...GIROS.flatMap((g, i) => [0, 5].map((k) => E(g.id, LUGARES[(i + k) % LUGARES.length].id, PROBLEMAS[(i + k) % PROBLEMAS.length].id))), ...PROPIAS];
const UNA = E("globos", "oslo", "rival"), G = guionDe({ semilla: 5, empresa: UNA });
const textos = (x: unknown, d = "", t: [string, string][] = []): [string, string][] => { if (typeof x === "string") t.push([d, x]); else if (Array.isArray(x)) x.forEach((y) => textos(y, d, t)); else if (x && typeof x === "object") for (const [k, y] of Object.entries(x)) if (!["bandera", "id", "juego", "clase", "firman", "forzoso", "si", "t", "dibujo", "mueve", "atras", "buena", "piezas"].includes(k)) textos(y, `${d}.${k}`, t); return t; };
const crear = (empresa = UNA, semilla = 5, puestos: readonly Puesto[] = LISTA_PUESTOS) => { let e = nuevaSemana({ nombre: "", color: "#00f2ff", ritmo: "guia", semilla, empresa }); for (const p of puestos) e = entrar(e, p, `A-${p}`, `hash-${p}`).e; return e; };
const ok = (e: Semana, p: Puesto, a: Accion) => { const r = actuar(e, p, a, T0); assert.equal(r.error, undefined, `${p} ${JSON.stringify(a)}: ${r.error}`); return r.e; };
const falla = (e: Semana, p: Puesto, a: unknown, re: RegExp) => { const r = actuar(e, p, a as Accion, T0); assert.match(r.error ?? "", re, JSON.stringify(a)); return r.e; };
const hasta = (e: Semana, dia: number) => { while (e.dia < dia || e.fase !== "abierto") e = e.fase === "abierto" ? cerrarDia(e, T0) : abrirDia(e, T0).e; return e; };
const llegan = (e: Semana, lugar: "oficina" | "casa" = "oficina") => LISTA_PUESTOS.reduce((x, p) => ok(x, p, { a: "fichar", lugar }), e);

test("cualquier empresa: los textos quedan bien armados con todos los giros y lugares", () => {
  const malo: [RegExp, string][] = [[/undefined|NaN|\[object|\bnull\b|\$\{|\}/, "hueco"], [/ {2}/, "doble espacio"], [/\.\.(?!\.)/, "dos puntos seguidos"], [/ [,.;:!?](?!\.)/, "espacio antes de signo"], [/(?<!\p{L})(de|a) el(?!\p{L})/u, "del o al"],
    [/(?<!\p{L})(los los|las las|un una|una un|los las|las los|el la|la el|un las|un los|una las|una los)(?!\p{L})/iu, "artículos"], [/\$-/, "negativo"], [/¿[^?]*$|^[^¿]*\?|¡[^!]*$|^[^¡]*!/, "signos sin pareja"]];
  let n = 0; for (const emp of MUESTRA) {
    const g = guionDe({ semilla: 5, empresa: emp }), x = mundoDe(emp, nombreSugerido(emp)), e = nuevaSemana({ nombre: "", color: "", semilla: 1, empresa: emp }), az = azar(n + 1);
    const t = textos({ turnos: g.turnos, acuerdos: g.acuerdos, titulares: g.titulares, listas: g.listas, pings: g.pings, problemas: g.problemas.map((p) => p(az)), cierre: g.cierre({ ...e, dia: 15 }), cuenta: [g.cuenta, g.termina, g.ultimo, g.diario],
      visitas: [...EN_OFICINA.map((f) => f(x)), ...EN_CASA].map((v) => [v.dice, v.sabes ?? "", v.opciones]), sucesos: sucesosDe(x).map((s) => s.video.texto), detodo: DE_TODO.map((f) => f(x).texto), subir: Object.values(PARA_SUBIR).map((f) => f(x)), retos: RETOS,
      talleres: LISTA_PUESTOS.flatMap((p) => [1, 2, 3].map((d) => { const w = tallerDe(x, 7, p, d), q = w.ronda(0); return [w.nombre, w.hace, w.paso(0), w.paso(1), q.porque]; })) });
    n += t.length; for (const [d, s] of t) for (const [r, que] of malo) assert.ok(!r.test(s) || (que === "signos sin pareja" && /«|»|…/.test(s)), `${que} en ${emp.giro}/${emp.lugar}${d}: ${s}`);
    assert.ok(nombreSugerido(emp).length <= 24); for (const v of [...sucesosDe(x).map((s) => s.video), ...DE_TODO.map((f) => f(x)), ...Object.values(MODAS).flat()]) { assert.match(v.de, /^[a-z0-9.]{3,24}$/); assert.ok(v.dibujo.startsWith("cara:") || PRODUCTOS[v.dibujo] || COSITAS[v.dibujo], v.dibujo); for (const c of v.coments) assert.match(c, /^[a-z0-9.]{3,24}: \S/); }
    assert.match(cuentaDe(x.nombre), /^[a-z0-9.]{3,24}$/);
  }
  assert.ok(n > 60_000, `${n} textos`);
});

test("lo que escribe quien guía: solo letras y números, y sin eso la empresa no se arma", () => {
  const bien = PROPIAS[0]; assert.ok(leerEmpresa(bien)); assert.ok(leerEmpresa(UNA));
  for (const mal of [null, "globos", {}, { ...UNA, problema: "otro" }, { ...UNA, lugar: "" }, { ...bien, cosas: "" }, { ...bien, cosas: "<b>pan</b>" }, { ...bien, cosas: "${x}" }, { ...bien, donde: "https://x.com" }, { ...bien, familia: "arma" }, { ...bien, clima: "lava" }]) assert.equal(leerEmpresa(mal), null, JSON.stringify(mal));
  assert.equal(leerEmpresa({ ...bien, cosas: "las Tostadas" })!.cosas, "tostadas"); assert.ok(leerEmpresa({ ...bien, cosas: "pan ".repeat(40) })!.cosas!.length <= 24); assert.equal(leerEmpresa({ ...bien, art: "<i>" })!.art, "los");
  assert.equal("nombre" in leerEmpresa({ ...UNA, nombre: "Otro", llave: 1 })!, false, "el nombre lo pone el servidor");
});

test("quince días por puesto: opciones que caben, un correo por semana y una salida que el becario puede tomar", () => {
  assert.equal(G.dias, 15); assert.equal(G.pings.length, 15);
  for (const p of LISTA_PUESTOS) {
    assert.equal(G.turnos[p].length, 15); let correos = 0;
    for (const [i, d] of G.turnos[p].entries()) {
      const { opciones: o, arma, escribe } = d.tarea; assert.equal([o, arma, escribe].filter(Boolean).length, 1, `${p} ${i}`); assert.ok(d.notas.length, `${p} ${i} tiene algo privado`);
      if (o) { assert.ok(o.every((x) => x.horas >= 1 && x.horas <= 6), `${p} ${i}`); const [nadie, floja] = d.tarea.sin!; assert.ok(!pidePermiso(p, o[nadie]) && !o[nadie].delicado, `${p} ${i}: el becario no gasta de más ni hace trampa`); assert.notEqual(nadie, floja); }
      if (arma) { correos++; assert.equal(new Set(arma.frases.map(([t]) => t)).size, arma.frases.length); for (const q of [0, 1, 2]) assert.equal(arma.frases.filter(([, y]) => y === q).length, 1, `${p} ${i}`); assert.ok(arma.frases.filter(([, y]) => y === "mal").length >= 1 && arma.frases.length <= 8); }
    }
    assert.equal(correos, 2, p); assert.equal(G.turnos[p].filter((d) => d.tarea.escribe).length, 0, "una empresa no gasta IA");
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

test("con dos juntas el mismo día, la suya sale primero y los cuatro números sirven aunque se escriban en la otra", () => {
  let e = llegan(abrirDia(crear(), T0).e); const hoy = G.acuerdos.filter((a) => a.dia === 1); assert.equal(hoy.length, 2);
  for (const p of LISTA_PUESTOS) assert.deepEqual(vista(e, p, T0).acuerdos.map((a) => a.mio), [true, false], p);
  assert.deepEqual(otrasSalas(e, hoy[0].id), [], "todavía nadie abre"); e = marcarSala(e, hoy[1].id, { gente: ["finanzas"], inicio: null });
  assert.deepEqual([otrasSalas(e, hoy[0].id), otrasSalas(e, hoy[1].id)], [[hoy[1].id], []]); assert.deepEqual(otrasSalas(marcarSala(e, hoy[1].id, { gente: ["finanzas"], inicio: T0 }), hoy[0].id), [], "ya empezaron");
});

test("los problemas de ¿Cuánto es? salen cerrados, cada quien tiene un dato y ninguno trae la respuesta", () => {
  for (const emp of [UNA, E("paletas", "luna", "deuda"), ...PROPIAS]) { const { problemas } = guionDe({ semilla: 9, empresa: emp }); assert.equal(problemas.length, 24); const preguntas = new Set<string>();
    for (const [i, f] of problemas.entries()) for (let s = 1; s <= 40; s++) { const q = f(azar(s * 7 + i)), n = q.total.toLocaleString("es-MX"), suelta = new RegExp(`(?<![\\d,.])${n.replace(".", "\\.")}(?![\\d]|[,.]\\d)`);
      if (s === 1) preguntas.add(q.pregunta); assert.ok(Number.isInteger(q.total) && q.total > 0, `${i}: ${q.total}`); assert.ok(q.sirven.length >= 2 && q.sobran.length >= 2 && q.sirven.length + q.sobran.length >= 5, `${i}`);
      const dato = q.sirven.find((t) => suelta.test(t)); assert.ok(!dato, `${i}: «${dato}» ya dice ${n}`); for (const t of [q.pregunta, q.como, ...q.sirven, ...q.sobran]) assert.ok(!/undefined|NaN|\d\.\d/.test(t), t); }
    assert.equal(preguntas.size, 24); }
});

test("lo que pasa después tiene de dónde salir: cada consecuencia viene de algo que se pudo decidir antes", () => {
  for (const emp of [UNA, E("paletas", "luna", "deuda"), E("robots", "osaka", "mala-fama"), ...PROPIAS]) {
    const g: Guion = guionDe({ semilla: 9, empresa: emp }), cuando = new Map<string, number>(), pon = (b: string | undefined, d: number) => { if (b) cuando.set(b, Math.min(cuando.get(b) ?? 99, d)); };
    for (const a of g.acuerdos) for (const o of [...a.opciones, a.nadie]) pon(o.efecto.bandera, a.dia);
    for (const t of Object.values(g.turnos)) t.forEach((d, i) => { for (const o of d.tarea.opciones ?? Object.values(d.tarea.arma!.niveles)) pon(o.efecto.bandera, i + 1); });
    const usa: [string, number, string][] = [...g.titulares.filter((t) => t.si).map((t) => [t.si, t.dia, "titular"] as [string, number, string]), ...LISTA_PUESTOS.flatMap((p) => g.turnos[p].flatMap((d, i) => d.notas.filter((n) => n.si).map((n) => [n.si!, i + 1, `nota ${p}`] as [string, number, string]))), ...sucesosDe(mundoDe(emp, "X")).filter((s) => s.si).map((s) => [s.si!, s.dia, "video"] as [string, number, string])];
    assert.ok(usa.length > 25); for (const [b, d, q] of usa) assert.ok((cuando.get(b) ?? 99) < d, `${q} del día ${d} usa «${b}», que se decide el ${cuando.get(b)}`);
    for (let d = 2; d <= 15; d++) assert.equal(g.titulares.filter((t) => t.dia === d).at(-1)!.si, "", `el día ${d} siempre hay periódico`);
  }
});

test("nadie ve lo de los demás, ni lo que va a pasar: tres semanas en cada puesto", () => {
  let e = crear();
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
      assert.ok(!/bandera|"efecto"|"paja"|"mal"|"exagerado"|"soso"|"claro"|"moda"/.test(s), "no se ve la consecuencia antes de decidir"); assert.equal(v.finanzas !== null, p === "finanzas"); if (p !== "finanzas") assert.ok(!/"debe"|"deuda"/.test(s));
      const k = Object.keys(e.jugadores).filter((q) => q !== p).map((q) => e.jugadores[q as Puesto]!.jefe); assert.ok(k.length === 4 && !/"jefe":\d/.test(s.replace(JSON.stringify(v.yo), "")), "lo que piensa el jefe es de cada quien");
    }
    const g = JSON.stringify(vistaGuia(e)); assert.ok(!/hash-|cierto|"jefe"/.test(g)); e = cerrarDia(e, T0);
  }
  assert.equal(e.fase, "final");
});

test("talleres: todos tienen solución, un toque raro no cuenta y nadie manda la respuesta al celular", () => {
  const cuenta: Record<string, number> = {}; let n = 0;
  for (const [s, emp] of MUESTRA.entries()) { const x = mundoDe(emp, "Prueba"); for (const p of LISTA_PUESTOS) for (let d = 1; d <= 15; d += 1 + (s % 3)) { const w = tallerDe(x, s * 977 + 5, p, d); for (let r = 0; r < RONDAS; r++) {
    const q = w.ronda(r); n++; cuenta[w.id] = (cuenta[w.id] ?? 0) + 1; let sirve = false; for (const y of respuestas(q.datos)) if (q.revisa(y)?.bien) { sirve = true; break; }
    assert.ok(sirve, `${w.id} sin solución: ${JSON.stringify(q.datos).slice(0, 200)}`); assert.ok(q.porque.length > 10); const m = q.revisa(malaDe(q.datos)); assert.ok(m, `${w.id}: se entiende aunque esté mal`); if (!m.bien) assert.ok(m.pista.length > 10);
    for (const raro of [undefined, null, "0", {}, [NaN], [1e9], [-1], ["a"], { length: 3 }, -1, 1.5, 99]) assert.ok(!q.revisa(raro)?.bien, `${w.id} acepta ${JSON.stringify(raro)}`);
  } } }
  assert.deepEqual(Object.keys(cuenta).sort(), ["caja", "calidad", "carga", "escoge", "facturas", "memoria", "mezcla", "ruta", "titular", "video"].map((k) => (k === "escoge" ? "necesita" : k)).sort()); assert.ok(n > 4_000);
  // La vuelta más corta también vale al revés.
  const w = tallerDe(mundoDe(UNA, "X"), 3, "operaciones", G.turnos.operaciones.findIndex((_, i) => tallerDe(mundoDe(UNA, "X"), 3, "operaciones", i + 1).id === "ruta") + 1), q = w.ronda(1); assert.ok(q.datos.t === "ruta");
  const buena = [...respuestas(q.datos)].find((r) => q.revisa(r)?.bien) as number[]; assert.ok(q.revisa([...buena].reverse())!.bien || q.datos.paradas.some((y) => y.primero)); assert.ok(cuadras(q.datos.taller, q.datos.paradas, buena) > 0);
});

test("el taller en el día: cuesta horas, a la primera falla se da una pista y a la segunda se explica y se sigue", () => {
  for (const p of LISTA_PUESTOS) for (const dia of [1, 2]) {
    let e = llegan(hasta(crear(), dia)); const w = G.taller!(p, dia), v = () => vista(e, p, T0).taller!; assert.equal(v().van, null); falla(e, p, { a: "taller", r: 0 }, /Primero ábrelo/);
    const h = e.jugadores[p]!.horas; e = ok(e, p, { a: "taller", abre: true }); assert.equal(e.jugadores[p]!.horas, h - HORAS_TALLER); assert.equal(v().van, 0);
    for (let r = 0; r < RONDAS; r++) {
      const q = w.ronda(r); if (q.datos.t === "memoria") { falla(e, p, { a: "taller", r: [0, 0, 0] }, /Primero apréndete/); assert.ok(v().datos!.t === "memoria" && (v().datos as { dice: string | null }).dice); e = ok(e, p, { a: "taller", ya: true }); assert.equal((v().datos as { dice: string | null }).dice, null, "ya no se ve el pedido"); }
      falla(e, p, { a: "taller", r: "?" }, /Falta algo/); assert.ok(!JSON.stringify(v().datos).includes(q.porque)); const bien = [...respuestas(q.datos)].find((y) => q.revisa(y)?.bien), mal = [malaDe(q.datos), ...respuestas(q.datos)].find((y) => q.revisa(y)?.bien === false);
      if (r === 0 && mal !== undefined) { e = ok(e, p, { a: "taller", r: mal }); assert.equal(v().van, 0); assert.ok(v().pista); if (q.datos.t === "memoria") e = ok(e, p, { a: "taller", ya: true }); e = ok(e, p, { a: "taller", r: mal }); assert.equal(v().antes!.bien, false); assert.equal(v().antes!.texto, q.porque); }
      else e = ok(e, p, { a: "taller", r: bien }); if (r < 2) assert.equal(v().van, r + 1);
    }
    assert.equal(v().van, 3); assert.ok(v().paso); falla(e, p, { a: "taller", abre: true }, /Ya terminaste/); assert.ok(e.jugadores[p]!.taller!.puntos <= 3);
  }
});

test("los correos que se arman: hacen falta las tres cosas, y una frase mala los echa a perder", () => {
  for (const p of LISTA_PUESTOS) for (const [i, d] of G.turnos[p].entries()) { const w = d.tarea.arma; if (!w) continue;
    const e = llegan(hasta(crear(), i + 1)), manda = (f: number[]) => ok(e, p, { a: "arma", frases: f }).jugadores[p]!.tarea.paso, mal = w.frases.findIndex(([, y]) => y === "mal"), tres = frasesDe(w, [true, true, true]);
    assert.equal(manda(tres), w.niveles.bien.paso, `${p} ${i + 1}`); assert.equal(manda([...tres, mal]) === w.niveles.bien.paso, false); assert.equal(manda(frasesDe(w, [false, false, false])), w.niveles.mal.paso);
    const v = JSON.stringify(vista(e, p, T0).tarea); assert.ok(v.includes(w.frases[tres[0]][0]) && !v.includes(w.niveles.bien.paso));
    for (const f of [[], tres.slice(0, FRASES.min - 1), [0, 0, 1], [0, 1, 99], [0, 1, -1], "012", w.frases.map((_, k) => k)]) falla(e, p, { a: "arma", frases: f }, /Escoge de/);
  }
});

test("alguien se asoma: una vez al día, cuando ya se hizo algo, y cambia poquito", () => {
  const x = mundoDe(UNA, "X"), todas = [...EN_OFICINA.map((f) => f(x)), ...EN_CASA]; assert.equal(new Set(todas.map((v) => v.id)).size, todas.length); assert.ok(EN_OFICINA.length >= 15);
  for (const v of todas) { assert.ok(v.opciones.length >= 2, v.id); for (const o of v.opciones) { assert.ok(o.horas <= 1 && Math.abs(o.efecto.caja ?? 0) <= 1_500, v.id); for (const k of ["aficion", "animo", "confianza", "jefe", "equipo", "fuerza"] as const) assert.ok(Math.abs(o.efecto[k] ?? 0) <= 5, `${v.id} ${k}`); assert.ok(!o.efecto.bandera); } assert.ok(v.opciones.some((o) => o.horas === 0), `${v.id}: siempre se puede sin gastar horas`); }
  for (const p of LISTA_PUESTOS) assert.equal(new Set(Array.from({ length: 15 }, (_, i) => G.visita!(p, i + 1, false).id)).size, 15, "en la oficina no se repite nadie");
  let e = llegan(hasta(crear(), 2)); const p = "deportiva"; assert.equal(vista(e, p, T0).visita, null); falla(e, p, { a: "visita", i: 0 }, /Ya se fue/);
  e = ok(e, p, { a: "tarea", i: 1 }); const v = vista(e, p, T0).visita!; assert.ok(v.de && v.opciones.length >= 2 && !JSON.stringify(v).includes(G.visita!(p, 2, false).opciones[0].paso)); assert.equal(vista(e, "prensa", T0).visita, null, "nadie más la ve");
  falla(e, p, { a: "visita", i: 9 }, /Ya se fue/); e = ok(e, p, { a: "visita", i: v.opciones[0].i }); assert.ok(vista(e, p, T0).visita!.paso); falla(e, p, { a: "visita", i: v.opciones[1].i }, /Ya se fue/);
});

test("Tiki Taka: cinco videos distintos cada día, dentro cuestan horas y de noche son gratis", () => {
  for (const emp of [UNA, ...MUESTRA.filter((_, i) => i % 5 === 0)]) { const g = guionDe({ semilla: 5, empresa: emp }), vistos = new Set<string>(); let e = crear(emp);
    for (let d = 1; d <= 15; d++) { e = abrirDia(e, T0).e; const v = g.tiki!.videos(d, e.banderas); assert.equal(v.length, 5, `${emp.giro} día ${d}`); for (const y of v) { const k = y.de + y.texto; assert.ok(!vistos.has(k), `${emp.giro} día ${d}: se repite «${y.texto}»`); vistos.add(k); } e = cerrarDia(e, T0); } }
  let e = llegan(hasta(crear(), 3)); const v = (p: Puesto) => vista(e, p, T0).tiki!; assert.equal(v("deportiva").videos.length, 0); assert.equal(v("deportiva").siguen, 3); assert.equal(v("prensa").trabajo, true);
  const h = e.jugadores.deportiva!.horas; e = ok(e, "deportiva", { a: "ve" }); assert.equal(v("deportiva").videos.length, 3); assert.equal(e.jugadores.deportiva!.horas, h - 1); assert.equal(v("finanzas").videos.length, 0, "cada quien ve lo suyo");
  if (e.jugadores.deportiva!.cacho === "espera") e = ok(e, "deportiva", { a: "ping", r: "perdon" }); e = ok(e, "deportiva", { a: "ve" }); assert.equal(v("deportiva").videos.length, 5); falla(e, "deportiva", { a: "ve" }, /Ya viste todos/);
  // Nunca cachan a Redes ni a quien está en su casa; a los demás, más o menos la mitad de las veces.
  let n = 0; for (let s = 0; s < 400; s++) { assert.ok(!cachan(s, "prensa", 1, 0, true) && !cachan(s, "finanzas", 1, 0, false)); n += +cachan(s, "finanzas", 1, 0, true); } assert.ok(n > 160 && n < 280, String(n));
  // Ver videos y callarlo es algo que Don Rubén no supo; para Redes es parte del trabajo.
  let c = llegan(hasta(crear(), 3), "casa"); c = ok(c, "finanzas", { a: "ve" }); c = ok(c, "prensa", { a: "ve" }); assert.ok(c.jugadores.finanzas!.hechos.some((y) => y.delicado)); assert.ok(!c.jugadores.prensa!.hechos.length);
  e = cerrarDia(e, T0); assert.ok(v("finanzas").libre && v("finanzas").videos.length === 5, "ya en la noche, sin que cuente"); assert.equal(TANDAS.reduce((a, b) => a + b, 0), 5);
});

test("nada de lo que mande un navegador tumba la partida ni la deja a medias", () => {
  const az = azar(9), raro = [undefined, null, true, false, -1, 0, 1, 2, 3, 99, 1e9, 0.5, NaN, "", "0", "finanzas", "prensa", "hacer", "oficina", "voy", "__proto__", "constructor", "x".repeat(5_000), [], [0, 1, 2], [0, 0, 0], [-1], [[0]], {}, { length: 3 }, { a: 1 }];
  const acciones = ["fichar", "tarea", "permiso", "retirar", "autorizar", "gasto", "decidir", "citar", "cita", "comer", "ayudar", "ping", "ve", "publica", "gusta", "revisar", "arma", "taller", "visita", "reporte", "calla", "nada", "__proto__"], campos = ["lugar", "i", "id", "hora", "va", "si", "de", "con", "codigo", "a_quien", "r", "que", "cumple", "frases", "abre", "ya", "contar"];
  const llego = llegan(hasta(crear(), 5)), abrio = LISTA_PUESTOS.reduce((x, p) => ok(x, p, { a: "taller", abre: true }), llego); let club = nuevaSemana({ nombre: "Prueba FC", color: "#00f2ff", ritmo: "guia", semilla: 5 }); for (const p of LISTA_PUESTOS) club = entrar(club, p, p, `h-${p}`).e; club = llegan(abrirDia(club, T0).e);
  // Con un error solo se puede mover la cuenta de intentos con una firma que no era.
  const sin = (s: Semana) => JSON.stringify(s).replace(/"intentos":\d+/g, ""); let pasaron = 0; for (const [k, e] of [llego, abrio, club].entries()) { const antes = JSON.stringify(e); for (let n = 0; n < 3_000; n++) {
    const p = LISTA_PUESTOS[Math.floor(az() * 5)], x: Record<string, unknown> = { a: acciones[n % acciones.length] }; for (const c of campos) if (az() < 0.6) x[c] = raro[Math.floor(az() * raro.length)];
    const r = actuar(e, p, x as Accion, T0), dice = `${k} ${p} ${JSON.stringify(x).slice(0, 300)}`; assert.equal(JSON.stringify(e), antes, `cambió lo que recibió: ${dice}`); if (r.error) { assert.equal(sin(r.e), sin(e), dice); continue; }
    pasaron++; for (const y of [r.e.caja, r.e.deuda, r.e.aficion, r.e.animo, r.e.confianza, r.e.fuerza, ...LISTA_PUESTOS.flatMap((q) => { const o = r.e.jugadores[q]!; return [o.horas, o.jefe, o.equipo]; })]) assert.ok(Number.isFinite(y), dice); assert.ok(LISTA_PUESTOS.every((q) => r.e.jugadores[q]!.horas >= 0), dice); assert.ok(JSON.stringify(r.e).length < antes.length + 3_000, `guardó de más: ${dice}`); vista(r.e, p, T0);
  } }
  assert.ok(pasaron > 100, String(pasaron));
});

test("las fotos del periódico sirven para cualquier empresa y solo salen si ya existen", () => {
  assert.deepEqual([...new Set(G.titulares.map((t) => t.foto))].sort(), Object.keys(ESCENAS).sort(), "cada titular lleva una y ninguna sobra");
  assert.deepEqual([fotoDe("fila", "oslo", []), fotoDe("fila", "luna", ["fila"]), fotoDe(undefined, "oslo", ["fila"]), fotoDe("fila", "oslo", ["fila"])?.src], [null, null, null, "/academia/fotos/fila.jpg"]);
  const dir = "public/academia/fotos", estan = existsSync(dir) ? readdirSync(dir) : []; assert.deepEqual(estan.sort(), HAY.map((x) => `${x}.jpg`).sort()); for (const f of estan) assert.ok(statSync(`${dir}/${f}`).size < 350_000, f);
});

test("Tiki Taka: subir uno entre dos pide la firma de esa persona, uno al día, y prometer de más se cobra", () => {
  let e = llegan(hasta(crear(), 4)); const f = e.jugadores.patrocinios!.firma, y = (p: Puesto) => vista(e, p, T0).tiki!; assert.deepEqual(y("prensa").arma!.opciones.map((o) => o.que), LISTA_QUES); assert.ok(y("prensa").arma!.reto.length > 10);
  falla(e, "prensa", { a: "publica", que: "hacer", i: 7 }, /Escoge qué/); falla(e, "prensa", { a: "publica", que: "__proto__", i: 0 }, /Escoge qué/); falla(e, "prensa", { a: "publica", que: "hacer", i: 0, con: "prensa", codigo: f }, /Elige con quién/); falla(e, "prensa", { a: "publica", que: "hacer", i: 0, con: "patrocinios", codigo: f === "1111" ? "2222" : "1111" }, /./);
  e = ok(e, "prensa", { a: "publica", que: "hacer", i: 0, con: "patrocinios", codigo: f }); falla(e, "prensa", { a: "publica", que: "chiste", i: 0 }, /Hoy ya subiste/); const id = "4-prensa";
  const s = y("finanzas").suyos[0]; assert.equal(s.id, id); assert.equal(s.listo, false); assert.equal(s.coments, null); e = ok(e, "finanzas", { a: "gusta", id }); assert.equal(e.tiki!.posts[0].gusta.length, 1); falla(e, "prensa", { a: "gusta", id }, /./); falla(e, "finanzas", { a: "gusta", id: "4-nadie" }, /./);
  const antes = e.tiki!.posts[0].vistas; e = cerrarDia(e, T0); assert.ok(e.tiki!.posts[0].vistas > antes); assert.ok(e.tiki!.seguidores > 214); assert.equal(y("finanzas").suyos[0].coments!.length, 2); assert.ok(e.noche.some((l) => /Tiki Taka/.test(l.texto)));
  // El mismo día, todos con lo que dice la verdad o todos con lo que promete de más.
  const con = (como: string) => { let z = llegan(hasta(crear(), 4)); for (const p of LISTA_PUESTOS) z = ok(z, p, { a: "publica", que: "oferta", i: G.tiki!.textos(p, 4).oferta.findIndex((o) => o.como === como) }); return cerrarDia(z, T0); }, claro = con("claro"), exagerado = con("exagerado"), soso = con("soso");
  const total = (z: Semana) => z.tiki!.posts.reduce((a, b) => a + b.vistas, 0); assert.ok(total(exagerado) > total(claro) && total(claro) > total(soso)); assert.ok(exagerado.confianza <= claro.confianza - 8, "mentir se ve más y cuesta la confianza");
});

test("el club sigue como estaba: sin talleres, visitas, videos ni correos armados", () => {
  let e = nuevaSemana({ nombre: "Prueba FC", color: "#00f2ff", ritmo: "guia", semilla: 5 }); for (const p of LISTA_PUESTOS) e = entrar(e, p, p, `h-${p}`).e; e = llegan(abrirDia(e, T0).e);
  for (const p of LISTA_PUESTOS) { const v = vista(e, p, T0); assert.equal(v.tipo, "club"); assert.equal(v.dias, 5); assert.ok(v.tiki === null && v.taller === null && v.visita === null && v.cuadro === null); for (const a of [{ a: "ve" }, { a: "taller", abre: true }, { a: "publica", que: "hacer", i: 0 }, { a: "visita", i: 0 }, { a: "arma", frases: [0, 1, 2] }]) falla(e, p, a, /./); }
  const j = e.jugadores.prensa!; j.jefe = 90; j.equipo = 10; e = cerrarDia(e, T0); assert.equal(e.jugadores.prensa!.equipo, 10, "lo que piensan de cada quien no se enfría en el club"); assert.ok(HORAS.casa === 10 && COMIDA.horas === 2);
});
