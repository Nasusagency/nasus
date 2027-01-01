import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { CLUB } from "@/lib/academia/club";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { FACTORES, factoresDe, medir, type Dato, type Factor } from "@/lib/academia/medir";
import { CORTES, basica, cambio, estadoDe, momentos, resultado } from "@/lib/academia/resultado";
import { claveFamilia, leerClave } from "@/lib/academia/resultado-store";
import { CON_JEFE, CUANTAS, DEL_JEFE, DE_QUE, DE_TALLERES, DICE, EN_CASA, ESTADOS, LE_FUE, LIMITES, MEJOR, PASO, PESABA, PESO, QUIERE, SITUACION, VOTO, type Par, type Voz } from "@/lib/academia/resultado-textos";
import { compartir, entrar, liberar, nuevaSemana, vistaGuia, type Semana } from "@/lib/academia/semana";
import { NOMBRES, azar, inventa, semana } from "./academia-robots";

const F = Object.keys(FACTORES) as Factor[], club = { nombre: "Barrio Norte FC", color: "#00f2ff" };
const hoja = (datos: Dato[], dias = 5, voz: Voz = "tu", puesto: Puesto = "finanzas") => resultado({ apodo: NOMBRES[puesto], puesto, club, guion: CLUB }, datos, dias, voz);
const JEFE: Par[] = [CON_JEFE.pregunto(1), CON_JEFE.pregunto(6), CON_JEFE.reclamo(1), CON_JEFE.reclamo(3), ...([[0, 1], [1, 1], [0, 6], [1, 6], [2, 6], [6, 6]] as const).flatMap(([n, de]) => [CON_JEFE.faltaba(n, de), CON_JEFE.senalo(n, de), CON_JEFE.conto(n, de)])];
const PARES: Par[] = [...JEFE, ...LIMITES, SITUACION.horas, ...[SITUACION.sabia(1), SITUACION.sabia(9), SITUACION.equipo(1, 5), SITUACION.equipo(3, 5), SITUACION.equipo(4, 5), SITUACION.equipo(5, 5)], VOTO.uno("X"), VOTO.dos("X", "Y"), VOTO.firmaron("X"), ...Object.values(PESABA), ...Object.values(PESO), ...Object.values(QUIERE), LE_FUE(1, 0, 0)!, LE_FUE(4, 2, 1)!, LE_FUE(0, 1, 9)!, ...Object.values(DE_TALLERES).flatMap((x) => [x.bien, x.mal]), ...Object.values(ESTADOS), ...Object.values(MEJOR), ...Object.values(PASO), ...Object.values(DE_QUE), ...Object.values(CUANTAS).flatMap((f) => [f(1), f(7)]), ...F.flatMap((f) => [DICE[f].nombre, DICE[f].alto, DICE[f].medio, DICE[f].bajo])];
const CONSEJOS = [...EN_CASA, ...DEL_JEFE, ...F.flatMap((f) => [DICE[f].hazlo, DICE[f].casa])];

test("los textos: a cada quien en su voz, sin diagnósticos, sin masculino ni femenino y sin llamarle mentira a nada", () => {
  for (const [tu, su] of PARES) {
    assert.ok(!/(^|[^\p{L}])(tú|tu|tus|te|ti|contigo|ustedes)(?!\p{L})/iu.test(su), `le habla a la persona: ${su}`); assert.ok(!/\p{L}(aste|iste)s?(?!\p{L})/u.test(su), `le habla a la persona: ${su}`);
    assert.ok(tu.length <= 110 && su.length <= 110, `muy largo: ${su}`);
  }
  for (const x of [...PARES.flat(), ...CONSEJOS]) {
    assert.ok(!/(^|[^\p{L}])(buen[oa]s?|mal[oa]s?|list[oa]s?|flój?[oa]s?|floj[oa]s?|tímid[oa]s?|inteligente|ansios[oa]|autista|déficit|trastorno|diagnóstico|líder|personalidad|niñ[oa]s?|hij[oa]s?|él|ella)(?!\p{L})/iu.test(x.replace(/mala noticia/g, "")), x);
    assert.ok(!/minti|mentir|engañ|escond|ocult|culpable/i.test(x), x); assert.ok(!/—|\s{2}/.test(x), x);
  }
  assert.equal(new Set(CONSEJOS).size, CONSEJOS.length); assert.doesNotMatch(DEL_JEFE[1], /castig/); assert.match(DEL_JEFE[1], /No es para regañar/);
  for (const f of F) { const [m, a] = CORTES[f]; assert.ok(m >= 25 && a > m && a <= 90, f); assert.deepEqual([estadoDe(f, a), estadoDe(f, a - 1), estadoDe(f, m), estadoDe(f, m - 1)], ["alto", "medio", "medio", "bajo"]); }
});

test("sin datos, o todos de un día, no se le pone nombre a nada y se dice qué falta", () => {
  const nada = hoja([]); assert.deepEqual([nada.lineas, nada.fuertes, nada.practicar, nada.diario, nada.decisiones], [[], [], [], [], 0]); assert.equal(nada.faltan.length, factoresDe(CLUB).length); assert.ok(nada.faltan.every((x) => x.pista === "No se dio la ocasión."));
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
      assert.equal(h.lineas.length + h.faltan.length, factoresDe(CLUB).length); const ya = [...h.fuertes, ...h.practicar].flatMap((x) => (x.momento ? [`${x.momento.dia}|${x.momento.en}|${x.momento.texto}`] : []));
      for (const d of h.diario) { assert.ok(d.momentos.length <= 2 && d.momentos.filter((y) => !y.bien).length <= 1, "a lo más uno que no salió bien"); for (const y of d.momentos) assert.ok(!ya.includes(`${d.dia}|${y.en}|${y.texto}`), "no se repite"); }
      // Lo que le dijo a Don Rubén sale en números y con para qué sirve; si nunca le preguntó nada, no sale.
      const suyos = datos.filter((x) => x.puesto === p), pidio = suyos.filter((x) => x.tipo === "jefe").length, delicados = suyos.some((x) => x.tipo === "reporte" && Number(x.dato.delicados) > 0);
      assert.equal(!!h.jefe, pidio > 0 || delicados); if (h.jefe) assert.ok(h.jefe.dice.length >= 1 && h.jefe.dice.length <= 5 && h.jefe.sirve === DEL_JEFE[voz === "tu" ? 0 : 1]);
      assert.equal(h.casa.length, voz === "su" ? EN_CASA.length : 0); assert.ok(h.convivio.personas <= g.length - 1 && h.convivio.llego <= h.convivio.dias && h.convivio.deFrente <= h.convivio.juntas);
    }
    // Las dos voces dicen lo mismo: cambian las palabras, no los números.
    const [a, b] = (["tu", "su"] as const).map((voz) => hoja(datos, 5, voz)); assert.deepEqual(a.lineas.map((x) => [x.f, x.valor, x.estado, x.puntos.map((y) => y.nivel)]), b.lineas.map((x) => [x.f, x.valor, x.estado, x.puntos.map((y) => y.nivel)])); assert.deepEqual([a.convivio, a.decisiones], [b.convivio, b.decisiones]);
  }
  const m = cuantos.reduce((x, y) => x + y, 0) / cuantos.length; assert.ok(m > 3.5 && m < 7, `factores que se dicen en una semana: ${m}`);
});

test("en los niveles 1 y 2, a quien juega solo le llega lo básico: lo que se le dio y una cosa para probar, sin nada que duela", () => {
  let con = 0, sin = 0;
  for (let s = 1; s <= 25; s++) for (const p of LISTA_PUESTOS) {
    // Desde quien casi todo lo hace bien hasta quien casi nada.
    const flojo = s % 5, datos = semana(LISTA_PUESTOS, s, (q) => (q === p ? { tino: 1 - flojo * 0.24, cuenta: 1 - flojo * 0.24, coopera: 1 - flojo * 0.24, cara: 0.9 - flojo * 0.22, cumple: 1 - flojo * 0.2, verdad: 1 - flojo * 0.24, claro: 1 - flojo * 0.24 } : {}));
    const q = { apodo: "X", puesto: p, club, guion: CLUB }, b = basica(q, datos, 5), t = JSON.stringify(b), h = resultado(q, datos, 5, "tu");
    assert.deepEqual(Object.keys(b).sort(), ["apodo", "cargo", "club", "convivio", "decisiones", "logros", "meta", "prueba"]); assert.deepEqual(Object.keys(b.convivio).sort(), ["juntas", "minutos", "personas"]);
    const mal = [...momentos(datos, p, CLUB).filter((x) => !x.bien).map((x) => x.dice[0]), ...F.flatMap((f) => [DICE[f].medio[0], DICE[f].bajo[0]]), ...ESTADOS.medio, ...ESTADOS.bajo, ...(h.jefe?.dice ?? []), ...h.faltan.map((x) => x.pista)];
    for (const x of mal) assert.ok(!t.includes(JSON.stringify(x).slice(1, -1)), x); assert.doesNotMatch(t, /\d de \d|"valor"|"nivel"|Bajó|practicar/);
    assert.ok(b.logros.length <= 3 && b.logros.every((x) => x.dice || x.momento)); if (b.logros.length) con++; else sin++;
    if (b.prueba) assert.ok(F.some((f) => DICE[f].hazlo === b.prueba)); assert.ok(b.prueba === (h.practicar[0]?.hazlo ?? null));
  }
  assert.ok(con > 120 && sin < 5, `con algo que contar: ${con}, sin nada: ${sin}`);
  const nada = basica({ apodo: "X", puesto: "prensa", club, guion: CLUB }, [], 5); assert.deepEqual([nada.logros, nada.prueba, nada.decisiones, nada.meta], [[], null, 0, null]);
});

test("si el puesto pasa a otra persona, su resultado empieza de cero y el Excel dice quién hizo qué", async () => {
  let e = entrar(nuevaSemana({ nombre: "X", color: "", semilla: 1 }), "finanzas", "Beto", "h1").e; e = { ...e, dia: 2, fase: "noche" }; Object.assign(e.jugadores.finanzas!, { jefe: 20, racha: 2 });
  const mismo = entrar(liberar(e, "finanzas"), "finanzas", "Beto", "h2"); assert.deepEqual([mismo.e.jugadores.finanzas!.jefe, mismo.e.jugadores.finanzas!.racha, mismo.e.ev], [20, 2, undefined], "solo cambió de celular");
  const libre = liberar(e, "finanzas", true); assert.equal(vistaGuia(libre).puestos.find((x) => x.puesto === "finanzas")!.otra, true); const otra = entrar(libre, "finanzas", "Fer", "h3").e, j = otra.jugadores.finanzas!;
  assert.deepEqual([j.apodo, j.jefe, j.racha, j.otra], ["Fer", 50, 0, undefined]); assert.deepEqual(otra.ev, [{ dia: 2, puesto: "finanzas", tipo: "relevo", dato: { antes: "Beto" } }]);
  const antes = inventa(1, 1, azar(5)).filter((x) => x.dia <= 2), datos: Dato[] = [...antes, { junta: null, ...otra.ev![0] }, ...inventa(0, 1, azar(6)).filter((x) => x.dia > 2)], h = hoja(datos);
  assert.ok(h.diario.every((x) => x.dia !== "Lunes" && x.dia !== "Martes")); assert.ok(h.lineas.every((x) => x.puntos.every((y) => y.dia > 2)));
  const { hojas } = await import("@/lib/academia/medir"), filas = hojas("X", CLUB, { finanzas: "Fer" }, datos).find((x) => x.nombre === "Decisiones")!.filas; assert.ok(!filas[0].includes("antes")); assert.deepEqual([filas[1][2], filas.at(-1)![2]], ["Beto", "Fer"]);
});

test("el enlace con el resultado completo: solo al terminar, solo de esa persona, y apagarlo o cambiar para quién es lo mata para siempre", () => {
  const antes = process.env.ADMIN_JWT_SECRET; process.env.ADMIN_JWT_SECRET = "secreto-de-prueba-secreto-de-prueba";
  try {
    let e: Semana = entrar(nuevaSemana({ nombre: "X", color: "", semilla: 1 }), "finanzas", "Beto", "h1").e; const c = "abcdefg";
    assert.match(compartir(e, "prensa", true).error!, /nadie/); assert.equal(claveFamilia(c, e, "finanzas"), null); assert.equal(compartir(e, "finanzas", false).e, e);
    e = compartir(e, "finanzas", true).e; const k = claveFamilia(c, e, "finanzas")!; assert.match(k, /^abcdefg21-[0-9a-f]{40}$/); assert.deepEqual(leerClave(k), { codigo: c, p: "finanzas", vez: 1 }); assert.equal(claveFamilia(c, e, "prensa"), null); assert.equal(compartir(e, "finanzas", true).e, e, "volver a tocar no cambia el enlace");
    for (const x of ["", k.slice(1), `${k}0`, k.toUpperCase(), k.replace("abcdefg2", "abcdefg1"), k.replace("abcdefg", "abcdefh"), k.replace("21-", "22-"), k.replace("21-", "201-"), k.replace(/.$/, (y) => (y === "0" ? "1" : "0")), `${c}21-${"0".repeat(40)}`, "../../etc"]) assert.equal(leerClave(x), null, x);
    const no = compartir(e, "finanzas", false).e; assert.equal(claveFamilia(c, no, "finanzas"), null); const otra = compartir(no, "finanzas", true).e; assert.notEqual(claveFamilia(c, otra, "finanzas"), k, "el de antes ya no abre"); assert.equal(claveFamilia(c, { ...e, fase: "final" }, "finanzas"), k, "el mismo enlace sirve mientras juegan y al terminar");
    // De la familia a la propia persona, si ya es mayor de edad: es otro enlace y el que tenía su familia deja de abrir.
    const mayor = compartir(e, "finanzas", true, true).e, m = claveFamilia(c, mayor, "finanzas"); assert.equal(mayor.adulto!.finanzas, true); assert.notEqual(m, k); assert.equal(compartir(mayor, "finanzas", true, true).e, mayor);
    const casa = compartir(mayor, "finanzas", true).e; assert.equal(casa.adulto!.finanzas, undefined); assert.notEqual(claveFamilia(c, casa, "finanzas"), m); assert.equal(compartir(mayor, "finanzas", false).e.adulto!.finanzas, undefined);
    // Si el puesto pasa a otra persona, lo que se le mandó a la familia de la anterior ya no abre.
    for (const x of [e, mayor]) { const l = liberar(x, "finanzas", true); assert.equal(claveFamilia(c, l, "finanzas"), null); assert.equal(l.adulto?.finanzas, undefined); } assert.equal(claveFamilia(c, liberar(e, "finanzas"), "finanzas"), k, "si solo cambió de celular, sigue igual");
  } finally { if (antes === undefined) delete process.env.ADMIN_JWT_SECRET; else process.env.ADMIN_JWT_SECRET = antes; }
});

test("quién lo abre: quien guía con su sesión, quien acompaña con su enlace y, en su celular, cada quien solo lo básico", () => {
  const lee = (f: string) => readFileSync(f, "utf8"), guia = lee("app/academia/resultado/[codigo]/[puesto]/page.tsx"), fam = lee("app/academia/informe/[clave]/page.tsx"), api = lee("app/api/academia/semana/[codigo]/resultado/route.ts");
  assert.ok(guia.indexOf("verifyAdminToken(token)") < guia.indexOf("await entrega(") && /notFound\(\);\n/.test(guia)); for (const x of [guia, fam]) assert.match(x, /index: false, follow: false/);
  assert.match(fam, /referrer: "no-referrer"/); assert.ok(!/apodo/.test(fam), "ni el título ni la vista previa dicen de quién es"); assert.match(api, /await entregaBasica\(codigo, \(e\) => \(e\.fase === "final" \? quienEs\(e, c\) : null\)\)/); assert.ok(!/[^a-zA-Z]entrega\(|deEnlace/.test(api), "lo completo no sale hacia su celular"); assert.match(api, /permitirUso\("academia-codigo"/);
  // Con un `loading.tsx` la página contestaría 200 antes de saber si existe.
  for (const d of ["app/academia", "app/academia/resultado/[codigo]/[puesto]", "app/academia/informe/[clave]"]) assert.ok(!readdirSync(d).includes("loading.tsx"), d);
  for (const f of ["app/academia/_ui/Resultado.tsx", "app/academia/_ui/Basica.tsx", "app/academia/_ui/Hoja.tsx", "app/academia/_ui/Imprimir.tsx", "app/academia/resultado/[codigo]/[puesto]/Compartir.tsx", "app/academia/semana/[codigo]/Semana.tsx", "app/academia/semana/Guia.tsx"]) for (const l of lee(f).split("\n").filter((x) => x.startsWith("import"))) if (/academia\/(resultado|medir|semana|junta|juegos)/.test(l)) assert.ok(l.startsWith("import type"), `${f}: ${l}`);
  const s = lee("app/academia/semana/[codigo]/Semana.tsx"), b = lee("app/academia/_ui/Basica.tsx"); assert.ok(!/_ui\/Resultado"/.test(s + b)); assert.ok(!/Solo tú ves esto|no sale en tu resultado|sin ser cierto/.test(s));
  // Se dice al entrar y otra vez al ver lo suyo: hay un resultado completo y para quién es.
  assert.match(s, /QUIEN_VE\.map/); assert.match(b, /El resultado completo es para que lo platiques con tu mamá, tu papá o tu tutor/);
});
