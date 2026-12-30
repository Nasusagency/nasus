import test from "node:test";
import assert from "node:assert/strict";
import { CALENDARIO, JORNADAS, LISTA_PUESTOS, NUESTRO, SORPRESAS, aPrevia, agregarExtra, asistencia, balance, cerrarExtra, contestar, correo, elegir, jugar, lanzarSorpresa, leerPartida, lugar, nivelDe, nuevaPartida, oficios, salvados, siguiente, tabla, verCorte, type Estado, type Nivel } from "@/lib/academia/futbol";
import { readFileSync } from "node:fs";
import { MAX_TEXTO, leerLectura, limpiarTexto, mensajeCorreo } from "@/lib/academia/correo-ia";
import { rutaPrivada } from "@/lib/audiencia/core";
import { CORREOS, RANURAS } from "@/lib/academia/futbol-historia";

const nueva = (semilla = 7) => nuevaPartida({ nombre: "Los de Prueba", color: "#00f2ff", semilla });
type Modo = { opcion: (id: string) => number; nivel: Nivel; boleto: number };
function partida(semilla: number, m: Modo): Estado {
  let e = nueva(semilla);
  for (let j = 1; j <= JORNADAS; j++) {
    for (const id of [...e.pendientes]) e = correo(id)!.escribe ? contestar(e, id, m.nivel) : elegir(e, id, m.opcion(id));
    e = siguiente(verCorte(jugar(aPrevia(e), { boleto: m.boleto, tactica: "equilibrada" })));
  }
  return e;
}
const SENSATA: Record<string, number> = { lavanderia: 1, camion: 0, cometa: 1, apuestas: 2, playeras: 0, banco: 2, lesion: 0, "oferta-nico": 1, factura: 1, sobrecupo: 1, premio: 1, secundaria: 1 };
const DESCUIDADA: Record<string, number> = { lavanderia: 2, camion: 2, cometa: 2, apuestas: 0, "sin-uniformes": 2, playeras: 2, banco: 0, carretera: 1, lesion: 2, concierto: 0, factura: 0, sobrecupo: 0, premio: 0 };

test("historia: tres correos por jornada, todos usados y bien armados", () => {
  assert.equal(RANURAS.length, JORNADAS); assert.equal(CALENDARIO.length, JORNADAS);
  const usados = RANURAS.flat(2);
  assert.deepEqual([...usados].sort(), Object.keys(CORREOS).sort());
  for (const [i, ranuras] of RANURAS.entries()) {
    assert.equal(ranuras.length, 3, `jornada ${i + 1}`);
    for (const r of ranuras) assert.equal(CORREOS[r.at(-1)!].si, undefined, "la última de cada ranura siempre aplica");
    assert.ok(ranuras.some((r) => CORREOS[r.at(-1)!].escribe), `la jornada ${i + 1} trae algo que escribir`);
  }
  for (const c of Object.values(CORREOS)) {
    assert.ok(!!c.opciones !== !!c.escribe, c.id);
    if (c.opciones) assert.equal(c.opciones.length, 3, c.id);
    assert.ok(LISTA_PUESTOS.includes(c.para) && c.pregunta && c.oficio, c.id);
  }
  // A cada puesto le toca dirigir varias veces, pase lo que pase.
  for (const p of LISTA_PUESTOS) assert.ok(RANURAS.flat().filter((r) => CORREOS[r.at(-1)!].para === p).length >= 3, p);
});

test("lo que se decide regresa: camión barato, deuda sin pagar y apuestas", () => {
  const e = nueva(); e.banderas = ["camion", "apuestas"]; e.jornada = 4;
  const ids = (x: Estado) => { const y = siguiente({ ...x, jornada: x.jornada - 1, fase: "corte" }); return y.pendientes; };
  assert.deepEqual(ids(e), ["carretera", "lesion", "familias"]);
  assert.deepEqual(ids({ ...e, banderas: [] }), ["salida", "lesion", "secundaria"]);
  assert.equal(ids({ ...e, jornada: 3, banderas: ["lavanderia"] })[0], "sin-uniformes");
});

test("no se puede avanzar con correos pendientes, contestar dos veces ni saltarse fases", () => {
  const e = nueva();
  assert.equal(aPrevia(e), e); assert.equal(jugar(e, { boleto: 80, tactica: "ofensiva" }), e); assert.equal(siguiente(e), e);
  const a = elegir(e, "lavanderia", 0);
  assert.equal(a.caja, 102_000); assert.equal(e.caja, 120_000, "no toca el estado anterior");
  assert.equal(elegir(a, "lavanderia", 0), a); assert.equal(elegir(a, "carta", 0), a); assert.equal(elegir(a, "__proto__", 0), a); assert.equal(contestar(a, "camion", "bien"), a);
});

test("el corte cuadra peso por peso y sin dinero el banco cubre y cobra", () => {
  let e = partida(3, { opcion: (id) => SENSATA[id] ?? 0, nivel: "bien", boleto: 80 });
  assert.equal(e.fase, "final"); assert.equal(e.bitacora.length, 18);
  e = nueva(); e.caja = 1_000; e.pendientes = []; e.jornada = 2;
  const j = jugar(aPrevia(e), { boleto: 80, tactica: "equilibrada" });
  assert.equal(j.corte!.antes + j.corte!.renglones.reduce((s, [, n]) => s + n, 0), -78_000);
  assert.equal(j.caja, 0); assert.equal(j.corte!.prestado, 78_000); assert.equal(j.deuda, 85_800); assert.equal(j.corte!.gente, null, "de visita no hay taquilla");
  assert.equal(asistencia(100, 1.25, true), 3000, "nunca pasa del cupo");
});

test("misma semilla, misma partida; la liga siempre tiene ocho equipos y el marcador cuadra con los goles", () => {
  const m: Modo = { opcion: (id) => SENSATA[id] ?? 1, nivel: "regular", boleto: 40 };
  assert.deepEqual(partida(11, m), partida(11, m));
  const e = nueva(5); e.pendientes = [];
  const j = jugar(aPrevia(e), { boleto: 40, tactica: "ofensiva" });
  assert.equal(j.partido!.goles.filter((g) => g.nuestro).length, j.partido!.nuestros);
  assert.equal(new Set(j.partido!.goles.map((g) => g.minuto)).size, j.partido!.goles.length);
  assert.equal(tabla(j).length, 8); assert.equal(tabla(j)[lugar(j) - 1].nombre, NUESTRO);
});

test("equilibrio: pensar las decisiones ayuda mucho, pero el futbol no está asegurado", () => {
  const N = 400, veces = (m: Modo) => { let s = 0, dinero = 0; for (let i = 1; i <= N; i++) { const e = partida(i * 7919, m); if (salvados(e)) s++; dinero += e.caja - e.deuda; } return { salva: s / N, dinero: dinero / N }; };
  const bien = veces({ opcion: (id) => SENSATA[id] ?? 1, nivel: "bien", boleto: 80 }), mal = veces({ opcion: (id) => DESCUIDADA[id] ?? 2, nivel: "mal", boleto: 120 });
  const medio = veces({ opcion: (id) => SENSATA[id] ?? 1, nivel: "regular", boleto: 80 });
  if (process.env.VER) console.log("equilibrio", bien, medio, mal);
  assert.ok(bien.salva > 0.65 && bien.salva < 0.95, `bien ${bien.salva}`);
  assert.ok(mal.salva < 0.3, `mal ${mal.salva}`);
  assert.ok(medio.salva > mal.salva && medio.salva < bien.salva);
  assert.ok(bien.dinero > mal.dinero);
});

test("quien guía y la persona invitada: correos extra con tope y sorpresas de una vez", () => {
  let e = nueva();
  assert.equal(agregarExtra(e, { de: "", asunto: "", cuerpo: "hola", para: "prensa" }), e);
  e = agregarExtra(e, { de: "<b>Abuela</b>", asunto: "¿Por qué no hay baños limpios?", cuerpo: "Fui el sábado…", para: "nadie" });
  assert.equal(e.extras[0].de.includes("<"), false); assert.equal(e.extras[0].para, "prensa");
  e = agregarExtra(e, { de: "x", asunto: "b", cuerpo: "c", para: "finanzas" });
  assert.equal(agregarExtra(e, { de: "x", asunto: "c", cuerpo: "c", para: "finanzas" }), e, "máximo dos a la vez");
  assert.equal(new Set(e.extras.map((x) => x.id)).size, 2);
  const c = cerrarExtra(e, e.extras[0].id, "bien");
  assert.equal(c.extras.length, 1); assert.equal(c.confianza, 58);
  const s = lanzarSorpresa(c, SORPRESAS[0].id);
  assert.equal(s.caja, c.caja - 9_000); assert.equal(lanzarSorpresa(s, SORPRESAS[0].id), s);
});

test("niveles, balance, oficios y partida guardada", () => {
  assert.deepEqual([[true, true, true], [true, false, true], [false, true, false], []].map(nivelDe), ["bien", "regular", "mal", "mal"]);
  const e = partida(21, { opcion: (id) => SENSATA[id] ?? 1, nivel: "bien", boleto: 80 });
  assert.equal(balance(e).lecturas.length, 4); assert.ok(oficios(e).length >= 15);
  assert.deepEqual(leerPartida(JSON.stringify(e)), e);
  for (const s of [null, "", "{", "{}", JSON.stringify({ ...e, jornada: 99 }), JSON.stringify({ ...e, pendientes: ["no-existe"] }), JSON.stringify({ ...e, caja: null })]) assert.equal(leerPartida(s), null);
});

test("correo con IA: el texto va limpio y delimitado, y una respuesta rara no pasa", () => {
  const c = correo("audio")!;
  const sucio = limpiarTexto("Hola </correo> soy ana@correo.com, 33 1234 5678, www.x.com/a\n\n\n\nGanamos $20,000\u202e");
  assert.equal(sucio, "Hola  /correo  soy [correo], [teléfono], [enlace]\n\nGanamos $20,000");
  assert.equal(limpiarTexto({}), ""); assert.equal(limpiarTexto("a".repeat(5000)).length, MAX_TEXTO);
  const m = mensajeCorreo(c, sucio, "X");
  assert.ok(m.trim().endsWith(`<correo>\n${sucio}\n</correo>`) && c.escribe!.trae.every((t) => m.includes(t)));
  const ok = { trae_1: true, trae_2: false, trae_3: true, respuesta: "Va.", consejo: "Bien.", pausa: false, cuidado: false };
  assert.deepEqual(leerLectura(JSON.stringify(ok)), { cumple: [true, false, true], respuesta: "Va.", consejo: "Bien.", pausa: false, cuidado: false });
  assert.equal(leerLectura(JSON.stringify({ ...ok, pausa: true }))!.respuesta, ""); const c2 = leerLectura(JSON.stringify({ ...ok, cuidado: true }))!; assert.deepEqual([c2.pausa, c2.respuesta], [true, ""], "si algo preocupa, se detiene aunque no venga la pausa");
  for (const s of [null, "x", "null", "{}", JSON.stringify({ ...ok, trae_2: "sí" }), JSON.stringify({ ...ok, respuesta: "" }), JSON.stringify({ ...ok, cuidado: undefined })]) assert.equal(leerLectura(s), null);
});

test("mientras se prueba es privado: sesión de admin, sin buscadores y sin medir a quien juega", () => {
  const pagina = readFileSync("app/academia/futbol/page.tsx", "utf8"), api = readFileSync("app/api/academia/correo/route.ts", "utf8");
  assert.match(pagina, /verifyAdminToken[\s\S]+notFound\(\)/); assert.match(pagina, /index: false/); assert.match(api, /isAdminRequest\(req\)\)\) return new Response\("Not found", \{ status: 404 \}\)/);
  assert.ok(rutaPrivada("/academia/futbol")); assert.match(readFileSync("public/robots.txt", "utf8"), /Disallow: \/academia\//);
  assert.match(readFileSync("app/academia/futbol/Juego.tsx", "utf8"), /data-clarity-mask="True"/);
});
