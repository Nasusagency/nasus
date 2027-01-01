import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, statSync } from "node:fs";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { COSITAS, PRODUCTOS } from "@/lib/academia/dibujos";
import { GIROS, LUGARES, PROBLEMAS, leerEmpresa, mundoDe, nombreSugerido, type Empresa } from "@/lib/academia/empresa-mundo";
import { ESCENAS, HAY, fotoDe } from "@/lib/academia/fotos";
import { guionDe } from "@/lib/academia/guion";
import type { Negocio } from "@/lib/academia/negocio";
import { COMIDA, HORAS, abrirDia, cerrarDia, marcarSala, otrasSalas, vista, type Semana } from "@/lib/academia/semana";
import { cuadras, tallerDe } from "@/lib/academia/talleres";
import { LISTA_QUES, TANDAS, cachan } from "@/lib/academia/tiki";
import { DE_TODO, MODAS, PARA_SUBIR, RETOS, cuentaDe, sucesosDe } from "@/lib/academia/tiki-textos";
import { EN_CASA, EN_OFICINA } from "@/lib/academia/visitas";
import { T0, basura, bienEscrita, crear as nueva, falla, hasta, llegan, ok } from "./academia-historia";
import { respuestas } from "./academia-robots";

const E = (giro: string, lugar: string, problema = "deuda") => ({ giro, lugar, problema }) as Empresa;
const PROPIAS = [["come", "las", "tostadas"], ["usa", "los", "zapatos de baile"], ["juega", "las", "marionetas"], ["aparato", "los", "relojes"]].map(([familia, art, cosas], i) => ({ giro: "otro", cosas, art, familia, lugar: "otro", donde: i % 2 ? "el norte" : "Tequila", clima: ["normal", "frio", "calor", "lluvia"][i], problema: PROBLEMAS[i].id }) as Empresa);
/** Todos los giros y todos los lugares, cada uno varias veces, y cuatro inventadas por quien guía. */
const MUESTRA = [...GIROS.flatMap((g, i) => [0, 5].map((k) => E(g.id, LUGARES[(i + k) % LUGARES.length].id, PROBLEMAS[(i + k) % PROBLEMAS.length].id))), ...PROPIAS];
const UNA = E("globos", "oslo", "rival"), G = guionDe({ semilla: 5, empresa: UNA }), crear = (empresa: Empresa = UNA) => nueva(empresa), mundo = (n: Negocio) => mundoDe(n as Empresa, nombreSugerido(n as Empresa));

bienEscrita({
  muestra: MUESTRA, una: UNA, correos: 2, textos: 60_000, talleres: ["caja", "calidad", "carga", "facturas", "memoria", "mezcla", "necesita", "ruta", "titular", "video"],
  aparte: (n) => { const x = mundo(n); return { asoman: [...EN_OFICINA.map((f) => f(x)), ...EN_CASA].map((v) => [v.dice, v.sabes ?? "", v.opciones]), sucesos: sucesosDe(x).map((s) => s.video.texto), detodo: DE_TODO.map((f) => f(x).texto), subir: Object.values(PARA_SUBIR).map((f) => f(x)), retos: RETOS }; },
  usa: (n) => sucesosDe(mundo(n)).filter((s) => s.si).map((s) => [s.si!, s.dia, "video"]),
});

test("los videos de Tiki Taka: la cuenta, el dibujo y los comentarios quedan bien con cualquier empresa", () => {
  for (const emp of MUESTRA) { const x = mundo(emp); assert.match(cuentaDe(x.nombre), /^[a-z0-9.]{3,24}$/);
    for (const v of [...sucesosDe(x).map((s) => s.video), ...DE_TODO.map((f) => f(x)), ...Object.values(MODAS).flat()]) { assert.match(v.de, /^[a-z0-9.]{3,24}$/); assert.ok(v.dibujo.startsWith("cara:") || PRODUCTOS[v.dibujo] || COSITAS[v.dibujo], v.dibujo); for (const c of v.coments) assert.match(c, /^[a-z0-9.]{3,24}: \S/); } }
});

test("la vuelta más corta también vale al revés, y nadie se asoma dos veces con lo mismo", () => {
  const x = mundoDe(UNA, "X"), dia = G.turnos.operaciones.findIndex((_, i) => tallerDe(x, 3, "operaciones", i + 1).id === "ruta") + 1, q = tallerDe(x, 3, "operaciones", dia).ronda(1); assert.ok(q.datos.t === "ruta");
  const buena = [...respuestas(q.datos)].find((r) => q.revisa(r)?.bien) as number[]; assert.ok(q.revisa([...buena].reverse())!.bien || q.datos.paradas.some((y) => y.primero)); assert.ok(cuadras(q.datos.taller, q.datos.paradas, buena) > 0);
  const todas = [...EN_OFICINA.map((f) => f(x)), ...EN_CASA]; assert.equal(new Set(todas.map((v) => v.id)).size, todas.length); assert.ok(EN_OFICINA.length >= 15);
});

test("lo que escribe quien guía: solo letras y números, y sin eso la empresa no se arma", () => {
  const bien = PROPIAS[0]; assert.ok(leerEmpresa(bien)); assert.ok(leerEmpresa(UNA));
  for (const mal of [null, "globos", {}, { ...UNA, problema: "otro" }, { ...UNA, lugar: "" }, { ...bien, cosas: "" }, { ...bien, cosas: "<b>pan</b>" }, { ...bien, cosas: "${x}" }, { ...bien, donde: "https://x.com" }, { ...bien, familia: "arma" }, { ...bien, clima: "lava" }]) assert.equal(leerEmpresa(mal), null, JSON.stringify(mal));
  assert.equal(leerEmpresa({ ...bien, cosas: "las Tostadas" })!.cosas, "tostadas"); assert.ok(leerEmpresa({ ...bien, cosas: "pan ".repeat(40) })!.cosas!.length <= 24); assert.equal(leerEmpresa({ ...bien, art: "<i>" })!.art, "los");
  assert.equal("nombre" in leerEmpresa({ ...UNA, nombre: "Otro", llave: 1 })!, false, "el nombre lo pone el servidor");
});

test("con dos juntas el mismo día, la suya sale primero y los cuatro números sirven aunque se escriban en la otra", () => {
  let e = llegan(abrirDia(crear(), T0).e); const hoy = G.acuerdos.filter((a) => a.dia === 1); assert.equal(hoy.length, 2);
  for (const p of LISTA_PUESTOS) assert.deepEqual(vista(e, p, T0).acuerdos.map((a) => a.mio), [true, false], p);
  assert.deepEqual(otrasSalas(e, hoy[0].id), [], "todavía nadie abre"); e = marcarSala(e, hoy[1].id, { gente: ["finanzas"], inicio: null });
  assert.deepEqual([otrasSalas(e, hoy[0].id), otrasSalas(e, hoy[1].id)], [[hoy[1].id], []]); assert.deepEqual(otrasSalas(marcarSala(e, hoy[1].id, { gente: ["finanzas"], inicio: T0 }), hoy[0].id), [], "ya empezaron");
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
  let e = llegan(abrirDia(nueva(undefined), T0).e); basura([e]);
  for (const p of LISTA_PUESTOS) { const v = vista(e, p, T0); assert.equal(v.tipo, "club"); assert.equal(v.dias, 5); assert.ok(v.tiki === null && v.taller === null && v.visita === null && v.cuadro === null && v.pendientes === null); for (const a of [{ a: "ve" }, { a: "taller", abre: true }, { a: "publica", que: "hacer", i: 0 }, { a: "visita", i: 0 }, { a: "arma", frases: [0, 1, 2] }, { a: "asunto", id: "tarimas", hace: "mas" }]) falla(e, p, a, /./); }
  const j = e.jugadores.prensa!; j.jefe = 90; j.equipo = 10; e = cerrarDia(e, T0); assert.equal(e.jugadores.prensa!.equipo, 10, "lo que piensan de cada quien no se enfría en el club"); assert.ok(HORAS.casa === 10 && COMIDA.horas === 2);
});
