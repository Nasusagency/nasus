import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { CLUB } from "@/lib/academia/club";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { FACTORES, medir, type Dato, type Factor } from "@/lib/academia/medir";
import { CORTES, cambio, estadoDe, resultado } from "@/lib/academia/resultado";
import { claveFamilia, leerClave } from "@/lib/academia/resultado-store";
import { CUANTAS, DE_QUE, DICE, EN_CASA, ESTADOS, MEJOR, PASO, type Par, type Voz } from "@/lib/academia/resultado-textos";
import { compartir, entrar, liberar, nuevaSemana, vistaGuia, type Semana } from "@/lib/academia/semana";
import { NOMBRES, azar, inventa, semana } from "./academia-robots";

const F = Object.keys(FACTORES) as Factor[], club = { nombre: "Barrio Norte FC", color: "#00f2ff" };
const hoja = (datos: Dato[], dias = 5, voz: Voz = "tu", puesto: Puesto = "finanzas") => resultado({ apodo: NOMBRES[puesto], puesto, club, guion: CLUB }, datos, dias, voz);
const PARES: Par[] = [...Object.values(ESTADOS), ...Object.values(MEJOR), ...Object.values(PASO), ...Object.values(DE_QUE), ...Object.values(CUANTAS).flatMap((f) => [f(1), f(7)]), ...F.flatMap((f) => [DICE[f].nombre, DICE[f].alto, DICE[f].medio, DICE[f].bajo])];
const CONSEJOS = [...EN_CASA, ...F.flatMap((f) => [DICE[f].hazlo, DICE[f].casa])];

test("los textos: a cada quien en su voz, sin diagnósticos, sin masculino ni femenino y sin decir que alguien mintió", () => {
  for (const [tu, su] of PARES) {
    assert.ok(!/(^|[^\p{L}])(tú|tu|tus|te|ti|contigo|ustedes)(?!\p{L})/iu.test(su), `le habla a la persona: ${su}`); assert.ok(!/\p{L}(aste|iste)s?(?!\p{L})/u.test(su), `le habla a la persona: ${su}`);
    assert.ok(tu.length <= 110 && su.length <= 110, `muy largo: ${su}`);
  }
  for (const x of [...PARES.flat(), ...CONSEJOS]) {
    assert.ok(!/(^|[^\p{L}])(buen[oa]s?|mal[oa]s?|list[oa]s?|flój?[oa]s?|floj[oa]s?|tímid[oa]s?|inteligente|ansios[oa]|autista|déficit|trastorno|diagnóstico|líder|personalidad|niñ[oa]s?|hij[oa]s?|él|ella)(?!\p{L})/iu.test(x.replace(/mala noticia/g, "")), x);
    assert.ok(!/minti|mentir|engañ|escond|ocult|culpable/i.test(x), x); assert.ok(!/—|\s{2}/.test(x), x);
  }
  assert.equal(new Set(CONSEJOS).size, CONSEJOS.length); assert.deepEqual(DE_QUE.jefe, DE_QUE.reporte, "por fuera no se distingue lo que le dijo al jefe de lo que se guardó");
  for (const f of F) { const [m, a] = CORTES[f]; assert.ok(m >= 25 && a > m && a <= 90, f); assert.deepEqual([estadoDe(f, a), estadoDe(f, a - 1), estadoDe(f, m), estadoDe(f, m - 1)], ["alto", "medio", "medio", "bajo"]); }
});

test("sin datos, o todos de un día, no se le pone nombre a nada y se dice qué falta", () => {
  const nada = hoja([]); assert.deepEqual([nada.lineas, nada.fuertes, nada.practicar, nada.diario, nada.decisiones], [[], [], [], [], 0]); assert.equal(nada.faltan.length, F.length); assert.ok(nada.faltan.every((x) => x.pista === "No se dio la ocasión."));
  const lunes = inventa(1, 1, azar(3)).filter((x) => x.dia === 1), h = hoja(lunes, 1); assert.deepEqual([h.lineas, h.fuertes], [[], []]);
  assert.equal(h.faltan.find((x) => x.f === "entenderse")!.pista, "Bien en 8 de 8, pero todo el mismo lunes. Falta verlo otro día."); assert.equal(h.faltan.find((x) => x.f === "afecta")!.pista, "Va una decisión y hacen falta 4.");
});

test("miles de personas inventadas: casi nunca se dice lo contrario de lo que hicieron, y no se inventan mejoras", () => {
  const az = azar(20270104), N = 700, malas: string[] = [];
  for (const [semanas, tope] of [[1, 0.07], [3, 0.015]] as const) for (const [q, mal] of [[0.1, "alto"], [0.9, "bajo"]] as const) {
    const n = Object.fromEntries(F.map((f) => [f, [0, 0]])) as Record<Factor, [number, number]>;
    for (let i = 0; i < N; i++) { const m = medir(inventa(q, semanas, az), "finanzas"); for (const f of F) if (m[f].valor !== null) { n[f][1]++; if (estadoDe(f, m[f].valor!) === mal) n[f][0]++; } }
    for (const f of F) if (n[f][0] > n[f][1] * tope) malas.push(`${semanas} semanas, ${q}, ${f}: ${n[f]}`);
  }
  assert.deepEqual(malas, []);
  const dice = (q: number, q2: number) => { let alguno = 0, sube = 0; for (let i = 0; i < N; i++) { const m = medir(inventa(q, 3, az, q2), "finanzas"), c = F.map((f) => cambio(m[f].ocasiones, 15)).filter((x) => x !== null); if (c.length) alguno++; if (c.length && c.every((x) => x.sube)) sube++; } return [alguno / N, sube / N]; };
  for (const q of [0.3, 0.5, 0.8]) { const [algo] = dice(q, q); assert.ok(algo < 0.1, `quien no cambió: ${algo}`); }
  const [algo, sube] = dice(0.3, 0.8); assert.ok(algo > 0.95 && sube > 0.95, `quien sí mejoró: ${algo}, ${sube}`); const [baja, peor] = dice(0.8, 0.3); assert.ok(baja > 0.95 && peor === 0, "si bajó, también se dice");
  assert.equal(cambio(medir(inventa(0.2, 1, az, 1), "finanzas").organizarse.ocasiones, 5), null, "en una semana no alcanza para decir que cambió");
});

test("semanas completas con robots: cada quien con lo suyo, con pruebas y sin nadie más", () => {
  const cuantos: number[] = [];
  for (let s = 1; s <= 12; s++) {
    const g = LISTA_PUESTOS.slice(0, 3 + (s % 3)), datos = semana(g, s);
    for (const p of g) for (const voz of ["tu", "su"] as const) {
      const h = hoja(datos, 5, voz, p), texto = JSON.stringify({ ...h, apodo: "", casa: [] }); cuantos.push(h.lineas.length);
      for (const q of g) if (q !== p) assert.ok(!new RegExp(`(?<!\\p{L})${NOMBRES[q]}(?!\\p{L})`, "u").test(texto), `sale ${NOMBRES[q]} en lo de ${NOMBRES[p]}`);
      assert.ok(!/minti|mentir|escond|"cierto"|"opcion"|undefined|NaN/.test(texto), texto.slice(0, 200)); assert.ok(texto.length < 14_000, String(texto.length));
      assert.ok(h.fuertes.length <= 3 && h.practicar.length <= 2 && (h.lineas.length === 0 || h.fuertes.length + h.practicar.length > 0)); const arriba = [...h.fuertes, ...h.practicar].map((x) => x.f); assert.equal(new Set(arriba).size, arriba.length, "nada sale en los dos lados");
      for (const x of h.lineas) { assert.equal(x.puntos.length, x.veces); assert.equal(x.si + x.medias + x.puntos.filter((y) => y.nivel === 0).length, x.veces); assert.ok(x.dias >= 2 && x.decisiones >= 4); }
      assert.equal(h.lineas.length + h.faltan.length, F.length); const ya = [...h.fuertes, ...h.practicar].flatMap((x) => (x.momento ? [`${x.momento.dia}|${x.momento.en}|${x.momento.texto}`] : []));
      for (const d of h.diario) { assert.ok(d.momentos.length <= 2 && d.momentos.filter((y) => !y.bien).length <= 1, "a lo más uno que no salió bien"); for (const y of d.momentos) assert.ok(!ya.includes(`${d.dia}|${y.en}|${y.texto}`), "no se repite"); }
      assert.equal(h.casa.length, voz === "su" ? EN_CASA.length : 0); assert.ok(h.convivio.personas <= g.length - 1 && h.convivio.llego <= h.convivio.dias && h.convivio.deFrente <= h.convivio.juntas);
    }
    // Las dos voces dicen lo mismo: cambian las palabras, no los números.
    const [a, b] = (["tu", "su"] as const).map((voz) => hoja(datos, 5, voz)); assert.deepEqual(a.lineas.map((x) => [x.f, x.valor, x.estado, x.puntos.map((y) => y.nivel)]), b.lineas.map((x) => [x.f, x.valor, x.estado, x.puntos.map((y) => y.nivel)])); assert.deepEqual([a.convivio, a.decisiones], [b.convivio, b.decisiones]);
  }
  const m = cuantos.reduce((x, y) => x + y, 0) / cuantos.length; assert.ok(m > 3.5 && m < 7, `factores que se dicen en una semana: ${m}`);
});

test("si el puesto pasa a otra persona, su resultado empieza de cero y el Excel dice quién hizo qué", async () => {
  let e = entrar(nuevaSemana({ nombre: "X", color: "", semilla: 1 }), "finanzas", "Beto", "h1").e; e = { ...e, dia: 2, fase: "noche" }; Object.assign(e.jugadores.finanzas!, { jefe: 20, mintio: 3, enCasa: 2, racha: 2 });
  const mismo = entrar(liberar(e, "finanzas"), "finanzas", "Beto", "h2"); assert.deepEqual([mismo.e.jugadores.finanzas!.mintio, mismo.e.jugadores.finanzas!.racha, mismo.e.ev], [3, 2, undefined], "solo cambió de celular");
  const libre = liberar(e, "finanzas", true); assert.equal(vistaGuia(libre).puestos.find((x) => x.puesto === "finanzas")!.otra, true); const otra = entrar(libre, "finanzas", "Fer", "h3").e, j = otra.jugadores.finanzas!;
  assert.deepEqual([j.apodo, j.jefe, j.mintio, j.enCasa, j.racha, j.otra], ["Fer", 50, 0, 0, 0, undefined]); assert.deepEqual(otra.ev, [{ dia: 2, puesto: "finanzas", tipo: "relevo", dato: { antes: "Beto" } }]);
  const antes = inventa(1, 1, azar(5)).filter((x) => x.dia <= 2), datos: Dato[] = [...antes, { junta: null, ...otra.ev![0] }, ...inventa(0, 1, azar(6)).filter((x) => x.dia > 2)], h = hoja(datos);
  assert.ok(h.diario.every((x) => x.dia !== "Lunes" && x.dia !== "Martes")); assert.ok(h.lineas.every((x) => x.puntos.every((y) => y.dia > 2)));
  const { hojas } = await import("@/lib/academia/medir"), filas = hojas("X", CLUB, { finanzas: "Fer" }, datos).find((x) => x.nombre === "Decisiones")!.filas; assert.ok(!filas[0].includes("antes")); assert.deepEqual([filas[1][2], filas.at(-1)![2]], ["Beto", "Fer"]);
});

test("el enlace de la familia: solo al terminar, solo de esa persona, y apagarlo lo mata para siempre", () => {
  const antes = process.env.ADMIN_JWT_SECRET; process.env.ADMIN_JWT_SECRET = "secreto-de-prueba-secreto-de-prueba";
  try {
    let e: Semana = entrar(nuevaSemana({ nombre: "X", color: "", semilla: 1 }), "finanzas", "Beto", "h1").e; const c = "abcdefg";
    assert.match(compartir(e, "finanzas", true).error!, /cuando termine/); e = { ...e, fase: "final" }; assert.match(compartir(e, "prensa", true).error!, /nadie/); assert.equal(claveFamilia(c, e, "finanzas"), null); assert.equal(compartir(e, "finanzas", false).e, e);
    e = compartir(e, "finanzas", true).e; const k = claveFamilia(c, e, "finanzas")!; assert.match(k, /^abcdefg21-[0-9a-f]{40}$/); assert.deepEqual(leerClave(k), { codigo: c, p: "finanzas", vez: 1 }); assert.equal(claveFamilia(c, e, "prensa"), null); assert.equal(compartir(e, "finanzas", true).e, e, "volver a tocar no cambia el enlace");
    for (const x of ["", k.slice(1), `${k}0`, k.toUpperCase(), k.replace("abcdefg2", "abcdefg1"), k.replace("abcdefg", "abcdefh"), k.replace("21-", "22-"), k.replace("21-", "201-"), k.replace(/.$/, (y) => (y === "0" ? "1" : "0")), `${c}21-${"0".repeat(40)}`, "../../etc"]) assert.equal(leerClave(x), null, x);
    const no = compartir(e, "finanzas", false).e; assert.equal(claveFamilia(c, no, "finanzas"), null); const otra = compartir(no, "finanzas", true).e; assert.notEqual(claveFamilia(c, otra, "finanzas"), k, "el de antes ya no abre"); assert.equal(claveFamilia(c, { ...e, fase: "noche" }, "finanzas"), null);
  } finally { if (antes === undefined) delete process.env.ADMIN_JWT_SECRET; else process.env.ADMIN_JWT_SECRET = antes; }
});

test("quién lo abre: quien guía con su sesión, cada quien lo suyo y la familia con su enlace; el celular no carga las reglas", () => {
  const lee = (f: string) => readFileSync(f, "utf8"), guia = lee("app/academia/resultado/[codigo]/[puesto]/page.tsx"), fam = lee("app/academia/familia/[clave]/page.tsx"), api = lee("app/api/academia/semana/[codigo]/resultado/route.ts");
  assert.ok(guia.indexOf("verifyAdminToken(token)") < guia.indexOf("await entrega(") && /notFound\(\);\n/.test(guia)); for (const x of [guia, fam]) assert.match(x, /index: false, follow: false/);
  assert.match(fam, /referrer: "no-referrer"/); assert.ok(!/apodo/.test(fam), "ni el título ni la vista previa dicen de quién es"); assert.match(api, /e\.fase === "final" \? quienEs\(e, c\) : null/); assert.match(api, /permitirUso\("academia-codigo"/);
  // Con un `loading.tsx` la página contestaría 200 antes de saber si existe.
  for (const d of ["app/academia", "app/academia/resultado/[codigo]/[puesto]", "app/academia/familia/[clave]"]) assert.ok(!readdirSync(d).includes("loading.tsx"), d);
  for (const f of ["app/academia/_ui/Resultado.tsx", "app/academia/_ui/Imprimir.tsx", "app/academia/resultado/[codigo]/[puesto]/Compartir.tsx", "app/academia/semana/[codigo]/Semana.tsx", "app/academia/semana/Guia.tsx"]) for (const l of lee(f).split("\n").filter((x) => x.startsWith("import"))) if (/academia\/(resultado|medir|semana|junta|juegos)/.test(l)) assert.ok(l.startsWith("import type"), `${f}: ${l}`);
  const s = lee("app/academia/semana/[codigo]/Semana.tsx"); assert.equal(s.match(/a tu familia/g)?.length, 2, "se dice al entrar y al ver el resultado"); assert.ok(!s.includes("Solo tú ves esto"));
});
