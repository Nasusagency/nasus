import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ANTES, CANAL, CUANDO, PUESTOS_CANAL, QUEDAN, SEMANAS, SORPRESAS, alcance, balance, despues, estrenar, ideaDe, ideasDe, mil, volvieron, type Cuando, type Estado } from "@/lib/academia/canal";
import { CORREOS, CUENTAS, DICEN, FALLAS, IDEAS, RANURAS, SE_ACUERDAN } from "@/lib/academia/canal-historia";
import { PROMPT_CORREO, mensajeCorreo, promptCorreo } from "@/lib/academia/correo-ia";
import { CLUB } from "@/lib/academia/futbol";
import { CORREOS as CORREOS_CLUB, RANURAS as RANURAS_CLUB } from "@/lib/academia/futbol-historia";
import { oficios, paraCasa, type Correo, type Nivel } from "@/lib/academia/mesa";
import { LISTA_PUESTOS } from "@/lib/academia/puestos";
import { rutaPrivada } from "@/lib/audiencia/core";

const { nueva: crear, correo, elegir, contestar, aPrevia, verCorte, siguiente, leer } = CANAL;
const nueva = (semilla = 7) => crear({ nombre: "Los de Prueba", color: "#00f2ff", semilla });
type Modo = { opcion: (id: string) => number; nivel: Nivel; cuando: Cuando; idea?: number };
function partida(semilla: number, m: Modo, mirar?: (e: Estado) => void): Estado {
  let e = nueva(semilla);
  for (let j = 1; j <= SEMANAS; j++) {
    for (const id of [...e.pendientes]) e = correo(id)!.escribe ? contestar(e, id, m.nivel) : elegir(e, id, m.opcion(id));
    e = estrenar(aPrevia(e), { idea: ideasDe(e)[m.idea ?? (semilla + j) % 3].id, cuando: m.cuando });
    mirar?.(e);
    e = siguiente(verCorte(e));
  }
  return e;
}
const SENSATA: Record<string, number> = { "video-viejo": 0, cuarto: 0, contrato: 1, moneda: 2, domingo: 0, nieta: 1, perro: 0, tendencia: 1, permiso: 0, cansancio: 0, "sin-nacho": 1, "agencia-manda": 1, cuenta: 1, mochila: 0, ubicacion: 0, reparto: 1 };
const DESCUIDADA: Record<string, number> = { "video-viejo": 2, cuarto: 2, contrato: 0, moneda: 0, domingo: 1, nieta: 0, perro: 2, tendencia: 0, permiso: 1, cansancio: 2, "sin-nacho": 0, "agencia-manda": 0, cuenta: 0, mochila: 2, ubicacion: 2, reparto: 2 };
const bien: Modo = { opcion: (id) => SENSATA[id], nivel: "bien", cuando: "fuera" }, mal: Modo = { opcion: (id) => DESCUIDADA[id], nivel: "mal", cuando: "hoy" };

test("historia: tres mensajes por semana, todos usados y bien armados", () => {
  assert.equal(RANURAS.length, SEMANAS);
  assert.deepEqual(RANURAS.flat(2).sort(), Object.keys(CORREOS).sort());
  for (const [i, ranuras] of RANURAS.entries()) {
    assert.equal(ranuras.length, 3, `semana ${i + 1}`);
    for (const r of ranuras) assert.equal(CORREOS[r.at(-1)!].si, undefined, "la última de cada ranura siempre aplica");
    assert.ok(ranuras.some((r) => CORREOS[r.at(-1)!].escribe), `la semana ${i + 1} trae algo que escribir`);
  }
  for (const c of Object.values(CORREOS)) {
    assert.ok(!!c.opciones !== !!c.escribe, c.id);
    if (c.opciones) assert.equal(c.opciones.length, 3, c.id);
    assert.ok(LISTA_PUESTOS.includes(c.para) && (c.pregunta.includes("?") || c.id === "ultimo") && c.oficio, c.id);
  }
  for (const p of LISTA_PUESTOS) { assert.ok(RANURAS.flat().filter((r) => CORREOS[r.at(-1)!].para === p).length >= 3, p); assert.ok(PUESTOS_CANAL[p].nombre); }
});

test("las tarjetas de una sola persona: una por tanda, para todos los puestos, y lo que se calla regresa", () => {
  for (const [juego, correos, ranuras] of [["club", CORREOS_CLUB, RANURAS_CLUB], ["canal", CORREOS, RANURAS]] as [string, Record<string, Correo>, string[][][]][]) {
    for (const [i, r] of ranuras.entries()) assert.ok(r.some((x) => correos[x.at(-1)!].secreto), `${juego}: la tanda ${i + 1} trae al menos una que siempre sale`);
    const con = Object.values(correos).filter((c) => c.secreto);
    assert.deepEqual(new Set(con.map((c) => c.secreto!.para)), new Set(LISTA_PUESTOS), `${juego}: a cada puesto le toca alguna`);
    for (const { id, secreto: s } of con) {
      assert.ok(s!.dice.length > 40 && s!.dice.length <= 260, `${id}: ${s!.dice.length}`);
      assert.equal(!!s!.calla, !s!.luego, `${id}: o regresa después o se destapa con una pregunta`);
      if (s!.luego) assert.match(s!.luego, /\?$/, id);
      // Lo que no se destapa vuelve más adelante en un correo que siempre llega y que le toca a la misma persona.
      if (s!.calla) { const aqui = ranuras.findIndex((t) => t.flat().includes(id)); assert.ok(ranuras.slice(aqui + 1).flat().some((x) => { const y = correos[x.at(-1)!].secreto; return y?.para === s!.para && !y.calla; }), id); }
    }
  }
});

test("todo es inventado y cabe en la pantalla", () => {
  const todo = [...Object.values(CORREOS).flatMap((c) => [c.asunto, c.cuerpo, c.pregunta, c.secreto?.dice, c.secreto?.luego, ...(c.opciones ?? []).flatMap((o) => [o.texto, o.hace(nueva()).paso]), ...(c.escribe ? [c.escribe.pide, ...c.escribe.trae, ...Object.values(c.escribe.niveles).map((n) => n.paso)] : [])]),
    ...IDEAS.flat().flatMap((x) => [x.nombre, x.dice, ...x.comenta]), ...FALLAS.flatMap((f) => [f.paso, f.comenta]), ...SE_ACUERDAN.flatMap((x) => [...x.dice]), ...Object.values(DICEN).flat(), ...CUENTAS, ...SORPRESAS.map((s) => s.paso)].filter((x): x is string => !!x);
  for (const t of todo) {
    assert.doesNotMatch(t, /tik ?tok|instagram|facebook|youtube|whatsapp|twitter|google|bitcoin|coca|pepsi|netflix|kidzania|reto viral|@|https?:/i, t);
    assert.ok(t.length <= 420, `${t.length}: ${t.slice(0, 60)}`);
  }
  for (const o of Object.values(CORREOS).flatMap((c) => c.opciones ?? [])) assert.ok(o.texto.length <= 84, o.texto);
  for (const x of IDEAS.flat()) assert.ok(x.nombre.length <= 42 && x.dice.length <= 80 && x.comenta.every((c) => c.length <= 110), x.id);
  for (const t of IDEAS) assert.deepEqual(t.map((x) => x.tipo), ["seguro", "nuevo", "gente"]);
  assert.equal(new Set(IDEAS.flat().map((x) => x.id)).size, SEMANAS * 3); assert.equal(FALLAS.length, SEMANAS);
  assert.ok(CUENTAS.length >= 11, "alcanzan para todos los comentarios de un video"); assert.equal(new Set(CUENTAS).size, CUENTAS.length);
});

test("lo que se decide regresa: la agencia, la moneda, la azotea, doña Lucha y Ximena", () => {
  const ids = (jornada: number, banderas: string[]) => siguiente({ ...nueva(), jornada: jornada - 1, fase: "corte", banderas }).pendientes;
  assert.deepEqual(ids(3, ["lucha", "azotea"]), ["domingo", "perro", "jabon"]); assert.deepEqual(ids(3, []), ["nieta", "tendencia", "jabon"]);
  assert.deepEqual(ids(4, ["moneda"]), ["perdieron", "permiso", "cansancio"]); assert.deepEqual(ids(4, []), ["hater", "permiso", "cansancio"]);
  assert.deepEqual(ids(5, ["agencia"]), ["agencia-manda", "cuenta", "nacho"]); assert.deepEqual(ids(5, []), ["sin-nacho", "cuenta", "nacho"]);
  assert.deepEqual(ids(6, ["ximena"]), ["mochila", "reparto", "ultimo"]); assert.deepEqual(ids(6, []), ["ubicacion", "reparto", "ultimo"]);
  // Salirse de la agencia cuesta el nombre.
  const e = { ...nueva(), jornada: 5, pendientes: ["agencia-manda"], ingreso: 9_000, caja: 40_000 }, x = elegir(e, "agencia-manda", 1);
  assert.equal(x.club.nombre, "Los de Prueba 2"); assert.equal(x.ingreso, 0); assert.equal(x.caja, 10_000); assert.equal(e.club.nombre, "Los de Prueba", "no toca el estado anterior");
});

test("el corte cuadra peso por peso y, si no alcanza, pone la familia sin cobrar intereses", () => {
  const e: Estado = { ...nueva(), pendientes: [], caja: 1_000, cuarto: 5_000, banderas: ["video"] };
  assert.equal(estrenar(e, { idea: "balsa", cuando: "fuera" }), e, "no se estrena con mensajes sin cerrar la bandeja");
  const x = estrenar(aPrevia(e), { idea: "balsa", cuando: "fuera" }), c = x.corte!;
  const suma = c.antes + c.renglones.reduce((s, [, n]) => s + n, 0);
  assert.ok(suma < 0); assert.equal(c.prestado, -suma); assert.equal(x.caja, 0); assert.equal(x.deuda, -suma, "sin intereses");
  assert.ok(c.renglones.some(([t, n]) => /broma/.test(t) && n === 4_000) && c.renglones.some(([t, n]) => /Renta/.test(t) && n === -5_000));
  assert.equal(c.renglones[0][1], Math.round(x.estreno!.vistas / 1000) * 18, "cien mil vistas son mil ochocientos pesos");
  assert.deepEqual([x.historial, x.hechos, x.fase], [[QUEDAN, x.seguidores], ["nuevo"], "partido"]);
  assert.equal(siguiente(verCorte(x)).estreno, null);
});

test("el video: las vistas caben en lo que se anunció, revisar evita errores y nadie comenta dos veces lo mismo", () => {
  let fallas = 0;
  for (let s = 1; s <= 60; s++) for (const cuando of Object.keys(CUANDO) as Cuando[]) {
    const dichos: string[] = [];
    partida(s * 7919, { ...bien, cuando }, (e) => {
      const d = e.estreno!; dichos.push(...d.comentarios.map((c) => c.dice));
      if (d.falla) fallas++;
      assert.ok(!(cuando === "fuera" && d.falla), "lo que revisó alguien de fuera no trae errores");
      assert.ok(d.comentarios.length >= 4 && d.comentarios.length <= 9 && new Set(d.comentarios.map((c) => c.de)).size === d.comentarios.length && d.comentarios.every((c) => c.de && c.dice), JSON.stringify(d.comentarios));
      assert.ok(d.vistas >= 1_000 && d.despues >= 20_000 && ideaDe(d.idea));
    });
    assert.equal(new Set(dichos).size, dichos.length);
  }
  assert.ok(fallas > 60, `${fallas}`);
  for (const tipo of ["seguro", "nuevo", "gente"] as const) {
    const e = aPrevia({ ...nueva(), pendientes: [] }), [a, b] = alcance(e, tipo), idea = ideasDe(e).find((x) => x.tipo === tipo)!.id;
    for (let s = 1; s <= 50; s++) { const v = estrenar({ ...e, semilla: s * 31 }, { idea, cuando: "fuera" }).estreno!.vistas / CUANDO.fuera.factor; assert.ok(v >= a * 0.98 && v <= b * 1.02, `${tipo} ${a} ${v} ${b}`); }
  }
  // Repetir lo de siempre cansa.
  const e = nueva(); assert.ok(alcance({ ...e, hechos: ["seguro", "seguro"] }, "seguro")[1] < alcance(e, "seguro")[1]);
});

test("equilibrio: cuidar a la gente la trae de regreso; venderse deja dinero y deja solo", () => {
  const N = 400, veces = (m: Modo) => { let s = 0, dinero = 0; for (let i = 1; i <= N; i++) { const e = partida(i * 7919, m); if (volvieron(e)) s++; dinero += e.caja - e.deuda; } return { vuelve: s / N, dinero: dinero / N }; };
  const b = veces(bien), m = veces(mal), r = veces({ ...bien, nivel: "regular", cuando: "manana" });
  if (process.env.VER) console.log("equilibrio", b, r, m);
  assert.ok(b.vuelve > 0.8 && b.vuelve < 1, `bien ${b.vuelve}`); assert.ok(r.vuelve > 0.2 && r.vuelve < 0.7, `regular ${r.vuelve}`); assert.ok(m.vuelve < 0.05, `mal ${m.vuelve}`);
  assert.ok(m.dinero > b.dinero * 2, "lo descuidado deja más dinero: por eso hay que leer las cuatro cosas");
  const e = partida(5, mal); assert.equal(balance(e).titulo, "Quedó el dinero y se fue la gente"); assert.equal(balance(partida(5, bien)).lecturas.length, 4);
  assert.ok(despues(e).length >= 2 && despues(e).length <= 4); assert.ok(oficios(partida(21, bien)).length >= 15); assert.ok(QUEDAN < ANTES);
});

test("misma semilla, misma partida; y una partida guardada que no cuadra no se abre", () => {
  assert.deepEqual(partida(11, bien), partida(11, bien));
  let guardada: Estado | null = null;
  partida(9, mal, (e) => { guardada = e; });
  const e = guardada!; assert.deepEqual(leer(JSON.stringify(e)), e);
  for (const x of [{ ...e, estreno: null }, { ...e, estreno: { ...(e as Estado).estreno, idea: "__proto__" } }, { ...e, historial: [] }, { ...e, historial: [null] }, { ...e, seguidores: null }, { ...e, dichos: 1 }, { ...e, pendientes: ["lavanderia"] }]) assert.equal(leer(JSON.stringify(x)), null);
  assert.deepEqual([mil(128_400), mil(1_260_000)], ["128 mil", "1.3 millones"]);
});

test("para platicarlo en casa: va la pregunta, no quién jugó ni qué escogieron", () => {
  for (const [archivo, motor] of [["futbol", CLUB], ["canal", CANAL]] as const) {
    const ids = readFileSync(`app/academia/${archivo}/Juego.tsx`, "utf8").match(/casa: \[([^\]]+)\]/)![1].match(/[\w-]+/g)!;
    assert.ok(ids.length >= 3, archivo);
    for (const id of ids) { const c = motor.correo(id)!, t = paraCasa(c); assert.ok(c.opciones?.every((o) => t.includes(o.texto)) && t.includes(c.asunto) && /¿Tú qué harías\?/.test(t), id); assert.ok(t.length < 1_000, id); }
  }
  const final = readFileSync("app/academia/_mesa/Final.tsx", "utf8");
  assert.match(final, /api\.whatsapp\.com\/send\?text=/); assert.doesNotMatch(final, /wa\.me/); assert.doesNotMatch(final.slice(final.indexOf("function ParaCasa"), final.indexOf("export default")), /gente|club\.|eligio|fetch\(/);
});

test("el personaje contesta en su juego y la lista de juegos está cerrada", () => {
  assert.equal(PROMPT_CORREO, promptCorreo("dirigen un club de futbol inventado")); assert.match(promptCorreo("llevan un canal de videos inventado"), /de 14 a 18 años llevan un canal de videos inventado y escriben/);
  assert.match(mensajeCorreo(CORREOS.nacho, "hola", "X", "Canal"), /^Canal: X\n/); assert.match(mensajeCorreo(CORREOS.nacho, "hola", "X"), /^Club: X\n/);
  const api = readFileSync("app/api/academia/correo/route.ts", "utf8");
  assert.match(api, /Object\.hasOwn\(JUEGOS, b\.juego\)/); assert.match(api, /if \(!j \|\| !c\?\.escribe/);
  const pagina = readFileSync("app/academia/canal/page.tsx", "utf8");
  assert.match(pagina, /verifyAdminToken[\s\S]+notFound\(\)/); assert.match(pagina, /index: false/); assert.ok(rutaPrivada("/academia/canal"));
  assert.match(readFileSync("app/academia/_mesa/Mesa.tsx", "utf8"), /data-clarity-mask="True"/);
});
