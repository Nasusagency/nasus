import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { GUARDA_DIAS } from "@/lib/academia/niveles";
import { CLASES, LISTA_CLASES, MOMENTOS, NOMBRE_MOMENTO, nombreDe, porLeer, revisarCaso, type Caso } from "@/lib/criterio/caso";
import { CASOS, casoDe, MODELOS } from "@/lib/criterio/casos";
import { CABEN, dice, LARGO, LISTA_APORTES, texto } from "@/lib/criterio/comun";
import { claveDe, comoSalio, contarlo, futuro, LLAVES, METRICAS, MIL, tabla, type Cuenta, type Plan } from "@/lib/criterio/futuros";
import { CRITERIOS, juntar, MINIMO, NIVELES, type Evaluacion, type Nivel } from "@/lib/criterio/rubrica";
import { emparejar, entrar, evidencias, hoja, nuevaSesion, pasoDe, puerta, verFuturo, vista, vistaModera, type Persona, type Sesion } from "@/lib/criterio/sesion";
import { SILLAS } from "@/lib/criterio/sillas";
import { azar, corre, juega, manda, marca, no, noManda, nueva, ok, T0 } from "./criterio-robots";

const todos = (x: unknown, t: string[] = []): string[] => { if (typeof x === "string") t.push(x); else if (x && typeof x === "object") for (const y of Object.values(x)) todos(y, t); return t; };
const planes = (): Plan[] => LLAVES.opcion.flatMap((opcion) => LLAVES.avisar.flatMap((avisar) => LLAVES.parar.flatMap((parar) => LLAVES.banco.map((banco) => ({ opcion, avisar, parar, banco })))));

// ── El caso ──────────────────────────────────────────────────────────────

test("el caso inventado está completo y se alcanza a leer", () => {
  for (const c of CASOS) { assert.deepEqual(revisarCaso(c), [], c.titulo); assert.ok(porLeer(c) >= 350, "hay algo que leer"); }
  assert.equal(Object.values(SILLAS.guion).reduce((n, g) => n + g.minutos, 0), 100);
});

test("a un caso mal armado se le nota", () => {
  const mal = (x: Partial<Caso>, re: RegExp) => assert.match(revisarCaso({ ...SILLAS, ...x }).join(" "), re);
  mal({ papeles: SILLAS.papeles.slice(0, 2) }, /de 4 a 10 papeles/); mal({ sabes: SILLAS.sabes.filter((s) => s.clase !== "U") }, /Nadie lo sabe/); mal({ alcanza: 6 }, /el doble de llamadas/);
  mal({ opciones: SILLAS.opciones.map((o) => ({ ...o, contraria: o.id })) }, /opción contraria/); mal({ opciones: SILLAS.opciones.map((o) => ({ ...o, objeciones: [] })) }, /objeciones/); mal({ cambio: { ...SILLAS.cambio, papeles: [] } }, /cambia a la mitad/);
  mal({ papeles: [...SILLAS.papeles, { ...SILLAS.papeles[0], id: "otro", cuerpo: [Array(900).fill("palabra").join(" ")] } as Caso["papeles"][number]] }, /no se alcanza a leer/); mal({ llamadas: [...SILLAS.llamadas, SILLAS.llamadas[0]] }, /claves repetidas/);
});

test("uno real no se cierra con un cálculo ni con una sola fuente; uno inventado no dice que pasó", () => {
  const r: Caso = { ...SILLAS, id: "real", origen: { tipo: "real", etiqueta: "A3", fuentes: ["Acta de la junta", "Entrevista a quien compraba"] }, cierre: { tipo: "historia", cuerpo: ["Salieron las 620."] } };
  assert.deepEqual(revisarCaso(r), []); assert.match(revisarCaso({ ...r, cierre: SILLAS.cierre }).join(" "), /lo que pasó de verdad/); assert.match(revisarCaso({ ...r, origen: { ...r.origen, fuentes: ["Entrevista"] } as Caso["origen"] }).join(" "), /dos fuentes/);
  assert.match(revisarCaso({ ...SILLAS, cierre: r.cierre }).join(" "), /reglas a la vista/); assert.equal(nombreDe("futuros", true), "Lo que pasó"); assert.equal(nombreDe("futuros", false), NOMBRE_MOMENTO.futuros);
});

test("los textos quedan bien escritos y sin nada que suene a otra cosa", () => {
  const t = [...todos(SILLAS), ...todos(CRITERIOS), ...Object.values(CLASES).flatMap((c) => [c.nombre, c.dice])];
  for (const s of t) for (const [re, que] of [[/undefined|NaN|\$\{/, "hueco"], [/ {2}/, "doble espacio"], [/ [,.;:!?](?!\.)/, "espacio antes de signo"], [/(?<!\p{L})(de|a) el(?!\p{L})/u, "del o al"], [/—/, "guion largo"], [/¿[^?]*$|^[^¿]*\?|¡[^!]*$|^[^¡]*!/, "signos sin pareja"], [/[&_#]/, "algo de código"], [/fruta|aguacate|cadena de frío|Frujal/i, "otra empresa"]] as [RegExp, string][]) assert.ok(!re.test(s) || (que === "algo de código" && /^[a-z_]+$/.test(s)), `${que}: ${s}`);
  // Nada de lo que lee quien participa dice cuál es la buena, y se le habla de tú.
  for (const s of todos([SILLAS.papeles, SILLAS.opciones.map((o) => [o.nombre, o.dice]), SILLAS.ajustes, SILLAS.cambio])) assert.ok(!/opción correcta|lo correcto|lo mejor sería|deberías/i.test(s), s);
  assert.ok(SILLAS.origen.tipo === "inventado");
});

test("los números del caso cuadran entre sí", () => {
  const c = JSON.stringify(SILLAS); assert.equal(620 * 3_400, 2_108_000); assert.equal(560 + 340, 900); assert.equal(19 + 11, 30);
  // Lo que Octavio contesta sale de su propia tabla: cuántas devoluciones aguanta la quincena de la semana 6.
  const sobra = 1_450_000 + 3 * 240_000 - 3 * 610_000; assert.equal(Math.round(620 / (sobra / 3_400)), 6); assert.match(c, /Uno de cada seis/);
  // Y lo que se prueba después es lo que usa el cálculo: 42 sillas, 3 vencidas.
  assert.match(SILLAS.cierre.tipo === "modelo" ? SILLAS.cierre.reglas[0] : "", /De 42 sillas probadas se vencieron 3/);
});

/** La edición de un caso es como la de un libro: si cambia algo que mueve las decisiones, súbele uno y agrega aquí su huella, sin borrar la anterior. Corregir un texto no la mueve. */
const HUELLAS: Record<string, Record<number, string>> = { sillas: { 1: "a476f412d72b08ff" } };
test("si cambia lo que mueve una decisión, cambia la edición", () => {
  for (const c of CASOS) {
    const hueso = { papeles: [...c.papeles, ...c.cambio.papeles].map((p) => p.id), sabes: c.sabes.map((s) => s.id + s.clase), llamadas: c.llamadas.map((l) => l.id), alcanza: c.alcanza, opciones: c.opciones.map((o) => o.id), ajustes: c.ajustes.map((a) => [a.id, a.opciones.map((o) => o.id)]), pesan: c.pesan.length, equipo: c.equipo.length, plazos: c.plazos.length, nuevo: c.nuevo.opciones.map((o) => o.id), cuentas: MODELOS[c.id] ? Object.values(MODELOS[c.id].tabla()) : null };
    assert.equal(createHash("sha256").update(JSON.stringify(hueso)).digest("hex").slice(0, 16), HUELLAS[c.id][c.edicion], `«${c.titulo}»: si el cambio es a propósito, sube su edición`);
  }
});

// ── Mil futuros ──────────────────────────────────────────────────────────

test("mil futuros: salen siempre iguales, con la misma suerte para todas las decisiones", () => {
  for (const p of [planes()[0], planes()[40], planes()[71]]) for (const i of [0, 417, 999]) assert.deepEqual(futuro(i, p), futuro(i, p));
  assert.equal(Object.keys(tabla()).length, 72); assert.equal(new Set(planes().map(claveDe)).size, 72); for (const p of planes()) assert.ok(tabla()[claveDe(p)]);
  // Los ajustes del caso y los del cálculo son los mismos y en el mismo orden: la pantalla arma la clave con ellos.
  assert.deepEqual(SILLAS.opciones.map((o) => o.id), [...LLAVES.opcion]); assert.deepEqual(SILLAS.ajustes.map((a) => [a.id, a.opciones.map((o) => o.id)]), [["avisar", [...LLAVES.avisar]], ["parar", [...LLAVES.parar]], ["banco", [...LLAVES.banco]]]);
  for (const p of planes()) { const c = tabla()[claveDe(p)]; for (const m of METRICAS) { assert.ok(Number.isFinite(c[m.id]), m.id); if (m.de === "mil") assert.ok(c[m.id] >= 0 && c[m.id] <= MIL); if (m.de === "cien") assert.ok(c[m.id] >= 0 && c[m.id] <= 100); } assert.ok(c.bien <= Math.min(c.sano, c.quincena, c.timbre)); }
});

test("ninguna decisión gana en todo y lo que se dice pesa tanto como lo que sale", () => {
  const t = tabla(), c = (o: Partial<Plan>) => t[claveDe({ opcion: "todas", avisar: "todo", parar: "todo", banco: "no", ...o })], claves: (keyof Cuenta)[] = ["sano", "quincena", "timbre", "vuelven", "caja"];
  for (const p of planes()) {
    const otras = LLAVES.opcion.filter((o) => o !== p.opcion).map((opcion) => t[claveDe({ ...p, opcion })]);
    assert.ok(claves.some((k) => otras.some((o) => o[k] > t[claveDe(p)][k])), `${claveDe(p)} gana en todo`);
  }
  for (const opcion of LLAVES.opcion) for (const parar of LLAVES.parar) for (const banco of LLAVES.banco) {
    const [todo, , nada] = LLAVES.avisar.map((avisar) => t[claveDe({ opcion, avisar, parar, banco })]);
    assert.ok(todo.sano >= nada.sano && todo.timbre >= nada.timbre && todo.vuelven > nada.vuelven, `${opcion}: avisar cuida a la gente y al cliente`);
  }
  // Callarse deja más dinero en seis semanas: por eso es tentador.
  assert.ok(c({ avisar: "nada", parar: "espero" }).caja > c({}).caja); assert.ok(c({ avisar: "nada", parar: "espero" }).sano < 300);
  // Esperar es lo más seguro para la gente y lo más difícil de pagar.
  assert.ok(c({ opcion: "ninguna" }).sano > 980 && c({ opcion: "ninguna" }).quincena < 600 && c({ opcion: "ninguna", banco: "si" }).quincena > 900);
  // Parar a la primera nunca lastima a más gente.
  for (const p of planes()) if (p.parar === "espero") assert.ok(t[claveDe({ ...p, parar: "todo" })].sano >= t[claveDe({ ...p, parar: "cambio" })].sano && t[claveDe({ ...p, parar: "cambio" })].sano >= t[claveDe(p)].sano, claveDe(p));
});

test("un futuro se cuenta con frases bien armadas", () => {
  const vistas = new Set<string>();
  for (const p of planes()) for (let i = 0; i < 60; i++) { const f = futuro(i, p), d = contarlo(f); vistas.add(comoSalio(f)); for (const s of d) assert.match(s, /^[\p{Lu}\d].*\.$/u, s); assert.ok(!/\b1 (sillas|respaldos|personas)\b|\$-|NaN/.test(d.join(" ")), d.join(" ")); }
  assert.deepEqual([...vistas].sort(), ["bien", "costo", "herida"]);
  const f = { pidieron: 1, vencidas: 1, lastimadas: 1, timbre: false, tardes: [4, 6], caja: -12_000, vuelven: 30 };
  assert.deepEqual(contarlo(f), ["Se venció un respaldo.", "Una persona salió lastimada.", "Timbre se fue con alguien más.", "Las quincenas de las semanas 4 y 6 salieron tarde.", "Regresaron una silla.", "En la semana 6 faltan $12,000.", "30 de cada 100 volverían a comprar."]);
});

// ── La sesión ────────────────────────────────────────────────────────────

test("entran de una a ocho personas, con nombres distintos y antes del debate", () => {
  let e = nueva(CABEN); assert.match(entrar(e, { nombre: "Otra" }, "h").error ?? "", /No caben más/); e = nueva(2);
  assert.match(entrar(e, { nombre: "persona 1" }, "h").error ?? "", /Ya hay alguien/); assert.match(entrar(e, { nombre: "  123 " }, "h").error ?? "", /Escribe tu nombre/); assert.match(entrar(e, { id: "p1" }, "h").error ?? "", /ocupado/);
  e = corre(2, 3, { hasta: "debate" }); assert.match(entrar(e, { nombre: "Tarde" }, "h").error ?? "", /A la mitad/); assert.equal(puerta(e).abierta, false);
  // Si se le descompone el celular, quien modera suelta su lugar y vuelve a entrar con todo lo suyo.
  e = manda(e, { a: "soltar", quien: "p1" }); assert.deepEqual(puerta(e).sueltos, [{ id: "p1", nombre: "Persona 1" }]); const r = entrar(e, { id: "p1" }, "otra"); assert.equal(r.id, "p1"); assert.equal(r.e.personas[0].llave, "otra"); assert.ok(r.e.personas[0].decide); assert.deepEqual(puerta(r.e).sueltos, []);
});

test("una sesión completa con cualquier cantidad de gente llega a la hoja de cada quien", () => {
  for (let n = 1; n <= CABEN; n++) for (let s = 1; s <= 6; s++) {
    const e = corre(n, s); assert.equal(e.momento, "cierre");
    for (const p of e.personas) { const h = vista(e, p.id, T0).hoja!; assert.ok(h.primera && h.segunda && h.plan && h.correo && h.piensa && h.nuevo && h.futuros && h.debate.oyo, `${n} ${s} ${p.id}`); assert.equal(h.futuros!.filas.filter((f) => f.mia).length, 1); assert.equal(h.llamo.length + h.noSupo.length, SILLAS.llamadas.length); }
  }
});

test("si a alguien no le alcanza el tiempo, la sesión sigue y su hoja dice lo que sí hizo", () => {
  let vacias = 0;
  for (let s = 1; s <= 60; s++) { const e = corre(1 + (s % CABEN), s, { deja: 0.12 }); assert.equal(e.momento, "cierre"); for (const p of e.personas) { const v = vista(e, p.id, T0); if (!p.decide || !p.plan) vacias++; assert.ok(v.hoja); assert.equal(!!v.hoja!.futuros, !!(p.ajustes && (p.otra ?? p.decide))); evidencias(e, p.id); } vistaModera(e, T0); }
  assert.ok(vacias > 10, String(vacias));
});

test("nadie ve lo que todavía no toca, ni lo que escribió otra persona", () => {
  const c = SILLAS, papeles = todos(c.cambio.papeles.map((p) => (p.tipo === "correo" ? p.cuerpo : []))), moderador = [...c.opciones.flatMap((o) => o.objeciones), ...Object.values(c.guion).flatMap((g) => [g.di, ...g.pregunta, g.fijate ?? ""])].filter(Boolean), privado = ["razon", "cuesta", "cambiaria", "otra", "paso 0", "paso 1", "alarma", "entonces", "porque", "lleva", "pregunta", "nuevo", "oyo"]; let miradas = 0;
  const mira = (e: Sesion) => {
    const i = MOMENTOS.indexOf(e.momento), antes = (m: (typeof MOMENTOS)[number]) => i < MOMENTOS.indexOf(m);
    for (const p of e.personas) {
      const v = JSON.stringify(vista(e, p.id, T0)); miradas++; const sin = (s: string, que: string) => assert.ok(!v.includes(JSON.stringify(s).slice(1, -1)), `${que} en ${e.momento} para ${p.id}: ${s}`);
      for (const q of e.personas) { sin(q.llave, "la llave"); if (q !== p) { for (const k of privado) sin(marca(q.id, k), "lo de otra persona"); if (antes("futuros")) sin(marca(q.id, "correo"), "el correo de otra persona"); } }
      for (const s of moderador) sin(s, "lo de quien modera");
      if (antes("cierre")) { for (const l of c.llamadas) if (!p.llamo.includes(l.id)) sin(l.contesta, "una llamada que no hizo"); for (const s of c.sabes) if (!p.sabes[s.id]) sin(s.porque, "una respuesta"); for (const s of c.nuevo.fijate) sin(s, "en qué fijarse"); }
      if (antes("cambia")) { for (const s of [...papeles, c.cambio.dice, ...c.ajustes.map((a) => a.pregunta), c.correo.dice]) sin(s, "lo que va a cambiar"); }
      if (antes("futuros")) { for (const s of [c.nuevo.titulo, ...c.nuevo.cuerpo, ...(c.cierre.tipo === "modelo" ? c.cierre.reglas : [])]) sin(s, "el final"); assert.ok(!v.includes("quincena\":"), "las cuentas"); }
      if (antes("decide")) { for (const s of [c.eres, ...todos(c.papeles.map((x) => (x.tipo === "correo" ? x.cuerpo : []))), ...c.opciones.map((o) => o.nombre)]) sin(s, "el caso"); }
      if (antes("debate")) for (const q of e.personas) if (q !== p && q.decide) assert.equal(vista(e, p.id, T0).debate, null);
    }
    const t = JSON.stringify(vistaModera(e, T0)); for (const q of e.personas) assert.ok(!t.includes(q.llave), "quien modera tampoco ve llaves");
  };
  for (const [n, s] of [[1, 1], [2, 2], [3, 3], [5, 4], [8, 5]]) corre(n, s, { mira }); assert.ok(miradas > 1_000, String(miradas));
});

test("los correos llegan sin nombre y nadie se entera de quién era", () => {
  const e = corre(5, 9, { hasta: "cambia" }), f = manda(e, { a: "momento", m: "futuros" });
  for (const p of f.personas) { const c = vista(f, p.id, T0).futuros!.correos; assert.equal(c.length, 4); assert.ok(c.every((x) => x.texto !== marca(p.id, "correo") && Object.keys(x).length === 2)); assert.ok(c.every((x) => !/p\d/.test(x.k) || x.k.length > 4)); }
  // La misma persona sale con otra clave y en otro lugar para cada quien: no se pueden comparar.
  const claves = f.personas.flatMap((p) => vista(f, p.id, T0).futuros!.correos.map((x) => x.k)); assert.equal(new Set(claves).size, claves.length);
  const g = ok(f, "p1", { a: "cree", k: vista(f, "p1", T0).futuros!.correos[0].k }); no(g, "p1", { a: "cree", k: vista(f, "p1", T0).futuros!.correos[1].k }, /Ya escogiste/); no(f, "p2", { a: "cree", k: "nada" }, /Escoge uno/);
  assert.deepEqual(vista(g, "p1", T0).futuros!.correos, []);
  // Con dos personas no hay nada que adivinar: se salta.
  const dos = corre(2, 9, { hasta: "cambia" }), h = manda(dos, { a: "momento", m: "futuros" }); assert.equal(pasoDe(h, h.personas[0]), "mil"); assert.deepEqual(vista(h, "p1", T0).futuros!.correos, []);
});

test("cada cosa cabe solo en su momento", () => {
  const az = azar(5); let e = nueva(2); no(e, "p1", { a: "sabe", id: "dos", clase: "F" }, /ya pasó/); no(e, "p9", { a: "cierra", que: "papeles" }, /Ya no estás/); noManda(e, { a: "momento", m: "debate" }, /uno en uno/); noManda(nueva(0), { a: "momento", m: "decide" }, /no entra nadie/);
  e = manda(e, { a: "momento", m: "decide" }); noManda(e, { a: "momento", m: "debate" }, /no decide nadie/); noManda(e, { a: "aporte", quien: "p1", que: "dato" }, /no empieza el debate/);
  no(e, "p1", { a: "cierra", que: "sabes" }, /Te falta alguna/); no(e, "p1", { a: "sabe", id: "dos", clase: "X" }, /No se entendió/); e = ok(e, "p1", { a: "sabe", id: "dos", clase: "T" }); no(e, "p1", { a: "sabe", id: "dos", clase: "F" }, /ya la contestaste/);
  for (const id of ["cuantas", "quitar", "uso"]) e = ok(e, "p1", { a: "llama", id }); no(e, "p1", { a: "llama", id: "caida" }, /no te da tiempo/); no(e, "p1", { a: "llama", id: "uso" }, /Ya le preguntaste/);
  const d = { a: "decide", opcion: "tornillo", pesa: [SILLAS.pesan[0]], razon: "Porque nadie sale lastimado", cuesta: "La silla no se reclina", cambiaria: "Que el tornillo falle", seguro: 3 };
  for (const [x, re] of [[{ opcion: "nada" }, /qué sale/], [{ pesa: ["El clima"] }, /qué pesó/], [{ razon: "ok" }, /por qué/], [{ cuesta: "" }, /qué se pierde/], [{ cambiaria: "   " }, /cambiar de opinión/], [{ seguro: 9 }, /confías/]] as [object, RegExp][]) no(e, "p1", { ...d, ...x }, re);
  e = ok(e, "p1", { ...d, pesa: [...SILLAS.pesan] }); assert.equal(e.personas[0].decide!.pesa.length, 2); no(e, "p1", { a: "llama", id: "caida" }, /Ya dejaste/);
  // Mientras no empiece el debate se puede corregir: nadie ha visto nada.
  e = ok(e, "p1", { ...d, opcion: "ninguna" }); assert.equal(e.personas[0].decide!.opcion, "ninguna");
  e = manda(e, { a: "momento", m: "debate" }); no(e, "p1", d, /ya pasó/); no(e, "p1", { a: "oyo", de: "p1", que: "Algo muy bueno" }, /quién lo dijo/); no(e, "p1", { a: "otra", opcion: "todas", razon: "Porque sí señor", seguro: 2 }, /ya pasó/);
  e = manda(e, { a: "momento", m: "cambia" }); no(e, "p1", { a: "ajustes", ajustes: { avisar: "todo", parar: "todo" } }, /Te falta contestar/);
  const plan = { a: "plan", pasos: [{ que: "Avisar a todos", quien: 0, cuando: 0 }, { que: "Poner el tornillo", quien: 3, cuando: 1 }], alarma: "Si se rompe uno", entonces: "Paramos todo ese día" };
  no(e, "p1", { ...plan, pasos: plan.pasos.slice(1) }, /al menos 2/); no(e, "p1", { ...plan, pasos: [plan.pasos[0], { que: "Algo sin nadie", cuando: 1 }] }, /le falta qué, quién o cuándo/); no(e, "p1", { ...plan, pasos: [plan.pasos[0], { que: "Con alguien raro", quien: 99, cuando: 1 }] }, /le falta/); no(e, "p1", { ...plan, pasos: "x" }, /al menos 2/); no(e, "p1", { ...plan, pasos: [null, 3, plan.pasos[0]] }, /al menos 2/); no(e, "p1", { ...plan, alarma: "" }, /va mal/); ok(e, "p1", plan);
  e = manda(e, { a: "momento", m: "futuros" }); no(e, "p1", plan, /ya pasó/); no(e, "p1", { a: "correo", texto: "Hola a todos" }, /ya pasó/); assert.equal(verFuturo(e, "p1", 3), null, "sin las preguntas cerradas no hay qué calcular"); for (const a of ["__proto__", "constructor", "", undefined]) no(e, "p1", { a }, /No se entendió/);
  no(e, "p1", { a: "piensa", volveria: "toString", porque: "Por esto mismo", lleva: "Preguntar más antes" }, /Di si volverías/); juega(e, "p2", az);
});

test("se debate con quien escogió distinto, y si todos escogieron igual a alguien le toca defender otra cosa", () => {
  const persona = (i: number, opcion?: string) => ({ id: `p${i}`, nombre: `P${i}`, llave: "x", cerro: {}, sabes: {}, llamo: [], ...(opcion ? { decide: { opcion } } : {}) }) as unknown as Persona, ids = SILLAS.opciones.map((o) => o.id), az = azar(11);
  for (let k = 0; k < 800; k++) {
    const n = 1 + Math.floor(az() * CABEN), personas = Array.from({ length: n }, (_, i) => persona(i + 1, az() < 0.12 ? undefined : ids[Math.floor(az() * ids.length)])), g = emparejar({ semilla: k, personas }), voto = new Map(personas.map((p) => [p.id, p.decide?.opcion]));
    assert.deepEqual(g.flat().sort(), personas.map((p) => p.id).sort(), "todos, una sola vez"); assert.ok(n === 1 ? g.length === 1 : g.every((x) => x.length === 2 || x.length === 3), JSON.stringify(g));
    const con = personas.filter((p) => p.decide), mayor = Math.max(0, ...ids.map((o) => con.filter((p) => p.decide!.opcion === o).length)), iguales = g.filter((x) => { const v = x.map((q) => voto.get(q)).filter(Boolean); return v.length > 1 && new Set(v).size === 1; });
    if (mayor * 2 <= con.length) assert.equal(iguales.length, 0, `se pudo emparejar a todos con alguien distinto: ${JSON.stringify(personas.map((p) => p.decide?.opcion))}`);
  }
  for (const o of SILLAS.opciones) { const e = corre(4, 2, { escoge: () => o.id, hasta: "debate" }); assert.equal(e.defiende?.opcion, o.contraria); assert.equal(e.personas.filter((p) => vista(e, p.id, T0).debate!.defiende!.yo).length, 1); }
  assert.equal(corre(1, 2, { hasta: "debate" }).defiende, undefined, "a solas debate con quien modera"); assert.equal(corre(3, 2, { escoge: (id) => (id === "p1" ? "todas" : "ninguna"), hasta: "debate" }).defiende, undefined);
});

test("si alguien se va a la mitad, se va con todo lo suyo y nadie se queda sin pareja", () => {
  for (let s = 1; s <= 30; s++) for (const n of [2, 3, 4, 5, 6, 7, 8]) {
    let e = corre(n, s, { hasta: "futuros" }); const q = e.personas[s % n].id; e = manda(e, { a: "quitar", quien: q });
    assert.ok(!JSON.stringify({ ...e, cuenta: 0 }).includes(`"${q}"`), "no queda rastro"); assert.ok(!JSON.stringify(e).includes(`de ${q} zz`)); assert.deepEqual(e.parejas.flat().sort(), e.personas.map((p) => p.id).sort()); assert.ok(e.personas.length === 1 || e.parejas.every((g) => g.length > 1), JSON.stringify(e.parejas));
    for (const p of e.personas) { vista(e, p.id, T0); hoja(e, p.id); } const r = entrar({ ...e, momento: "decide" }, { nombre: "Nueva" }, "h"); assert.equal(r.id, `p${n + 1}`, "los lugares no se reciclan");
  }
});

test("quien modera avisa el último minuto, se puede regresar y el número es el mismo para todos", () => {
  let e = corre(3, 4, { hasta: "debate" }); const g = e.parejas; e = manda(e, { a: "minuto" }, T0 + 5); assert.equal(vista(e, "p1", T0).ultimo, T0 + 60_005);
  e = manda(e, { a: "momento", m: "decide" }, T0 + 9); assert.equal(e.ultimo, undefined); assert.equal(e.desde, T0 + 9); e = manda(e, { a: "momento", m: "debate" }); assert.deepEqual(e.parejas, g, "las parejas no cambian"); noManda(e, { a: "numero" }, /no es momento/);
  e = corre(3, 4); const v = e.personas.map((p) => vista(e, p.id, T0).futuros!.mil!); assert.equal(new Set(v.map((x) => x.numero)).size, 1); assert.ok(v[0].numero! >= 0 && v[0].numero! < MIL); assert.deepEqual(v[0].mismos, v[2].mismos);
  for (const [i, p] of e.personas.entries()) { const f = verFuturo(e, p.id, v[0].numero!)!; assert.deepEqual(f.dice, v[0].mismos[i].dice); assert.equal(v[i].todos![v[0].numero!], f.como[0]); assert.equal(v[i].todos!.length, MIL); for (const n of [-1, 1000, 1.5, NaN]) assert.equal(verFuturo(e, p.id, n), null); }
  let a = corre(2, 4, { hasta: "debate" }); const antes = a.aportes.length; a = manda(a, { a: "aporte", quien: "p1", que: "dato" }); a = manda(a, { a: "aporte", quien: "p1", que: "dato", quita: true }); assert.equal(a.aportes.length, antes); noManda(a, { a: "aporte", quien: "p1", que: "__proto__" }, /No se entendió/); noManda(a, { a: "aporte", quien: "p9", que: "dato" }, /ya no está/);
});

// ── Cómo se evalúa ───────────────────────────────────────────────────────

const notas = (f: (i: number) => Nivel | null): Evaluacion["notas"] => Object.fromEntries(CRITERIOS.map((c, i) => [c.id, { nivel: f(i), con: [], dice: "Lo dijo así" }]));
const cerrada = (quien: string, f: (i: number) => Nivel | null): Evaluacion => ({ quien, cerrada: 1, notas: notas(f), comentario: "" });

test("la rúbrica es la del documento y lo que no se vio no baja el resultado", () => {
  assert.deepEqual(CRITERIOS.map((c) => c.peso), [20, 20, 15, 15, 10, 10, 10]); assert.equal(CRITERIOS.reduce((n, c) => n + c.peso, 0), 100); for (const c of CRITERIOS) assert.equal(c.niveles.length, NIVELES.length);
  assert.equal(juntar([]), null); assert.equal(juntar([{ ...cerrada("A", () => 3), cerrada: undefined }]), null, "sin cerrar no cuenta");
  assert.equal(juntar([cerrada("A", () => 3)])!.total, 100); assert.equal(juntar([cerrada("A", () => 0)])!.total, 0); assert.equal(juntar([cerrada("A", () => 2)])!.total, 67);
  const menos = juntar([cerrada("A", (i) => (i < 2 ? null : 3))])!; assert.equal(menos.total, 100); assert.equal(menos.vistos, 5); assert.equal(menos.vistos, MINIMO); assert.equal(juntar([cerrada("A", (i) => (i < 3 ? null : 3))])!.total, null, "con cuatro no se da un total");
  const dos = juntar([cerrada("A", () => 3), cerrada("B", (i) => (i === 0 ? 1 : i === 1 ? 2 : i === 2 ? null : 3))])!; assert.deepEqual(dos.renglones.map((r) => r.lejos), [true, false, false, false, false, false, false]); assert.equal(dos.renglones[0].nivel, 2); assert.equal(dos.renglones[2].nivel, 3, "si una persona no lo vio, cuenta la otra"); assert.equal(dos.evaluaron, 2);
});

test("evaluar: al terminar, con en qué se basa, hasta dos personas, y cerrada ya no se mueve", () => {
  noManda(corre(1, 3, { hasta: "futuros" }), { a: "evaluar", quien: "p1", evalua: "Marta" }, /al terminar/);
  let e = corre(3, 3); const n = (x: object) => ({ a: "evaluar", quien: "p1", evalua: "Marta", ...x }), ev = evidencias(e, "p1"); noManda(e, n({ evalua: " " }), /quién evalúa/); noManda(e, n({ notas: { nada: {} } }), /No se entendió/); noManda(e, n({ notas: { etica: { nivel: 4 } } }), /No se entendió/);
  e = manda(e, n({ notas: { diagnostico: { nivel: 2, con: ["razon", "inventada"], dice: "" }, etica: { nivel: null } } })); assert.deepEqual(e.evaluaciones.p1[0].notas.diagnostico!.con, ["razon"], "solo lo que de verdad existe"); assert.equal(vista(e, "p1", T0).hoja!.evaluacion, null, "un borrador no se enseña");
  noManda(e, n({ cerrar: true }), /Falta el nivel o en qué te basas: Criterio y alternativas/); noManda(e, n({ notas: Object.fromEntries(CRITERIOS.map((c) => [c.id, { nivel: 2, con: [] }])), cerrar: true }), /en qué te basas/);
  const todas = Object.fromEntries(CRITERIOS.map((c) => [c.id, { nivel: 2, con: ev[c.id].slice(0, 1).map((x) => x.id), dice: ev[c.id].length ? "" : "Se lo dijo a su pareja" }])); e = manda(e, n({ notas: todas, comentario: "Pregunta antes de contestar.", cerrar: true }));
  const h = vista(e, "p1", T0).hoja!; assert.equal(h.evaluacion!.total, 67); assert.deepEqual(h.evaluo, ["Marta"]); assert.equal(h.comentarios[0].dice, "Pregunta antes de contestar."); assert.equal(vista(e, "p2", T0).hoja!.evaluacion, null); assert.ok(!JSON.stringify(vista(e, "p2", T0)).includes("Pregunta antes de contestar."), "la de cada quien es solo suya");
  noManda(e, n({ evalua: "marta", notas: todas }), /ya está cerrada/); e = manda(e, { a: "reabrir", quien: "p1", evalua: "MARTA" }); assert.equal(vista(e, "p1", T0).hoja!.evaluacion, null); e = manda(e, n({ cerrar: true })); e = manda(e, n({ evalua: "Luis", notas: todas, cerrar: true })); noManda(e, n({ evalua: "Una tercera" }), /dos personas/); assert.equal(vista(e, "p1", T0).hoja!.evaluacion!.evaluaron, 2);
});

test("para cada criterio hay algo en qué basarse cuando alguien completó todo", () => {
  const e = corre(4, 8); for (const p of e.personas) { const ev = evidencias(e, p.id); assert.deepEqual(Object.keys(ev), CRITERIOS.map((c) => c.id)); for (const c of CRITERIOS) if (c.id !== "colabora") assert.ok(ev[c.id].length, c.id); for (const x of Object.values(ev).flat()) assert.ok(x.que && x.dice && !/undefined|null/.test(x.dice), JSON.stringify(x)); for (const l of Object.values(ev)) assert.equal(new Set(l.map((x) => x.id)).size, l.length); }
});

// ── Lo escrito, lo guardado y lo privado ─────────────────────────────────

test("lo que se escribe se limpia y se recorta", () => {
  assert.equal(texto("  hola \u200b\u0000  mundo \n\n\n fin ", 50), "hola mundo fin"); assert.equal(texto("uno\r\n\n\n\ndos", 50, true), "uno\n\ndos"); assert.equal(texto("a".repeat(5_000), LARGO.razon).length, LARGO.razon); for (const x of [null, 3, {}, undefined]) assert.equal(texto(x, 10), ""); assert.equal([...texto("🪑".repeat(30), 10)].length, 10);
  assert.ok(dice("Sí, claro")); for (const x of ["", "ok", "123 456", "¡¡ !!"]) assert.ok(!dice(x), x);
  const e = nuevaSesion({ nombre: "x".repeat(200), caso: "sillas", semilla: 1 }, T0); assert.equal(e.nombre.length, 40); assert.equal(nuevaSesion({ nombre: "", caso: "sillas", semilla: 1 }, T0).nombre, SILLAS.titulo); assert.throws(() => casoDe("nada"), /sin_caso/);
  // Con todo lleno al máximo, ocho personas siguen cabiendo en una fila razonable.
  let g = corre(CABEN, 1); const largo = "palabra ".repeat(400); g = { ...g, personas: g.personas.map((p) => ({ ...p, decide: { ...p.decide!, razon: texto(largo, LARGO.razon), cuesta: texto(largo, LARGO.cuesta), cambiaria: texto(largo, LARGO.cambiaria) }, otra: { ...p.otra!, razon: texto(largo, LARGO.razon) }, correo: texto(largo, LARGO.correo), plan: { ...p.plan!, pasos: Array(5).fill({ que: texto(largo, LARGO.paso), quien: 0, cuando: 0 }) }, piensa: { ...p.piensa!, porque: texto(largo, LARGO.piensa), lleva: texto(largo, LARGO.piensa) } })) }; assert.ok(JSON.stringify(g).length < 60_000, String(JSON.stringify(g).length));
});

test("se guarda aparte, sin políticas, y se borra sola a los 45 días", () => {
  const sql = readFileSync("supabase/migrations/0114_criterio.sql", "utf8"); assert.match(sql, /alter table public\.criterio_sesiones enable row level security/); assert.match(sql, /revoke all on public\.criterio_sesiones from anon, authenticated/); assert.ok(!/create policy/i.test(sql));
  assert.match(sql, new RegExp(`cron\\.schedule\\('criterio-sesiones-borrar'[\\s\\S]*actualizada_at < now\\(\\) - interval '${GUARDA_DIAS} days'`));
});

test("al aparato de quien participa no bajan el caso, las respuestas ni el cálculo", () => {
  // Sigue cada import hasta el final. Los `import type` se borran al compilar: ésos no cuentan.
  const carga = (f: string, vistos = new Set<string>()): Set<string> => {
    if (vistos.has(f)) return vistos; vistos.add(f);
    for (const m of readFileSync(f, "utf8").replace(/import type [^;]+;/g, "").matchAll(/from "([^"]+)"/g)) { const base = m[1].startsWith("@/") ? m[1].slice(2) : m[1].startsWith(".") ? join(dirname(f), m[1]) : ""; const real = ["", ".ts", ".tsx"].map((x) => base + x).find((x) => base && /\.tsx?$/.test(x) && existsSync(x)); if (real) carga(real, vistos); }
    return vistos;
  };
  const pantallas = (readdirSync("app/academia/criterio", { recursive: true }) as string[]).map((f) => join("app/academia/criterio", f)).filter((f) => f.endsWith(".tsx") && readFileSync(f, "utf8").startsWith('"use client"'));
  assert.ok(pantallas.length >= 10, String(pantallas.length));
  for (const f of pantallas) assert.deepEqual([...carga(f)].filter((x) => x.startsWith("lib/criterio/") && !["caso", "comun", "rubrica"].includes(x.slice(13, -3))), [], f);
  assert.ok(carga("app/academia/criterio/page.tsx").has("lib/criterio/sillas.ts"), "la prueba sí sabe seguir los imports");
  const lista = readFileSync("app/academia/criterio/page.tsx", "utf8"); assert.ok(!/casos=\{CASOS\}/.test(lista), "a la lista solo baja la portada");
  for (const f of ["app/academia/criterio/page.tsx", "app/academia/criterio/[codigo]/modera/page.tsx"]) assert.match(readFileSync(f, "utf8"), /verifyAdminToken\(token\)\)[^\n]*notFound\(\)/); assert.match(readFileSync("app/academia/criterio/[codigo]/page.tsx", "utf8"), /index: false/);
});

test("el «¿y si…?» arma la misma clave que el cálculo, y cada paso tiene su pantalla", () => {
  for (const clave of Object.keys(tabla())) { const [opcion, ...resto] = clave.split("."); assert.ok(SILLAS.opciones.some((o) => o.id === opcion)); assert.equal(resto.length, SILLAS.ajustes.length); resto.forEach((x, i) => assert.ok(SILLAS.ajustes[i].opciones.some((o) => o.id === x), clave)); }
  assert.equal(Object.keys(tabla()).length, SILLAS.opciones.length * SILLAS.ajustes.reduce((n, a) => n * a.opciones.length, 1));
  const sesion = readFileSync("app/academia/criterio/[codigo]/Sesion.tsx", "utf8"), modera = readFileSync("app/academia/criterio/[codigo]/modera/Modera.tsx", "utf8"), motor = readFileSync("lib/criterio/sesion.ts", "utf8"), pasos = [...motor.slice(motor.indexOf("export function pasoDe"), motor.indexOf("/** `id`: alguien")).matchAll(/"([a-z]+)"/g)].map((m) => m[1]).filter((x) => !(MOMENTOS as readonly string[]).includes(x) || x === "decide" || x === "debate");
  for (const p of new Set(pasos)) { if (!["espera", "listo"].includes(p)) assert.match(sesion, new RegExp(`\\b${p}: \\(\\) =>`), p); assert.match(modera, new RegExp(`\\b${p}: "`), p); }
});

test("privado: modera quien tiene sesión de admin y nadie más adivina códigos", () => {
  const lista = readFileSync("app/api/academia/criterio/route.ts", "utf8"), modera = readFileSync("app/api/academia/criterio/[codigo]/modera/route.ts", "utf8"), gente = readFileSync("app/api/academia/criterio/[codigo]/route.ts", "utf8");
  for (const t of [lista, modera]) { assert.equal(t.match(/export async function (GET|POST)[^\n]*\n  if \(!\(await isAdminRequest\(req\)\)\) return nada\(\);/g)?.length, 2, "lo primero es la sesión"); assert.match(t, /if \(!mismoOrigen\(req\)\)/); }
  assert.match(gente, /if \(!mismoOrigen\(req\)\)/); assert.equal(gente.match(/if \(!id && !\(await cabe\(req\)\)\) return muchos\(\);\n\s+if \(!f\) return noHay\(\);/g)?.length, 2, "una cookie inventada no evita el límite"); assert.match(gente, /httpOnly: true[^}]+sameSite: "lax", path: RUTA/);
  for (const t of [lista, modera, gente, readFileSync("lib/criterio/store.ts", "utf8")]) for (const l of t.match(/console\.\w+\([^\n]*/g) ?? []) assert.match(l, /err instanceof Error \? err\.message\.slice\(0, 40\) : "error"/, "en consola, solo códigos");
  assert.deepEqual(LISTA_APORTES.length, 6);
});

test("con una sola persona, quien modera le habla a ella y nadie menciona a un grupo", () => {
  const plural = /\b(cada quien|pareja|todos|demás|alguien más|nadie|léanlos|lean|llamen|decidan|quién usa|quién pregunta)\b/i;
  corre(1, 5, { mira: (e) => {
    const v = vistaModera(e, T0); assert.equal("deAUno" in v.guion, false, "lo que no toca no sale");
    if (e.momento === "sala") return;
    for (const t of [v.guion.di, v.guion.fijate ?? "", ...v.guion.pregunta]) assert.doesNotMatch(t, plural, `${e.momento}: ${t}`);
    assert.deepEqual(v.gente[0].hoja.solo, [], "solo ella participa: no hay de quién más decir que no lo supo");
  } });
  corre(3, 5, { hasta: "debate", mira: (e) => { if (e.momento === "debate") assert.match(vistaModera(e, T0).guion.di, /pareja/); } });
});
