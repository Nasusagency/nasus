import test from "node:test";
import assert from "node:assert/strict";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { DIAS_DISTINTOS, FACTORES, SUFICIENTES, evidencias, factoresDe, hojas, medir, type Dato, type Factor } from "@/lib/academia/medir";
import { CLUB } from "@/lib/academia/club";
import { ACUERDOS } from "@/lib/academia/semana-historia";
import { NORMAL, grupo, junta, type Perfil } from "./academia-robots";

/** Las decisiones de las seis juntas de una semana con cinco personas que son así. */
const juntas = (n: number, de: (p: Puesto) => Partial<Perfil>): Dato[] => ACUERDOS.flatMap((a) => junta(a.id, grupo(a.id, 5), n * 9973 + a.dia * 31 + a.id.length, { perfil: de }).ev.map((x) => ({ ...x, dia: a.dia, junta: a.id })));
const d = (tipo: string, dato: Dato["dato"], junta: string | null = null, puesto: Puesto = "prensa", dia = 1): Dato => ({ dia, junta, puesto, tipo, dato });
const F = Object.keys(FACTORES) as Factor[];

test("con pocas decisiones, o todas en un día, no se dice nada; y cada número trae cuántas lo respaldan", () => {
  const vacio = medir([], "prensa"), ve = (x: Dato[]) => { const { valor, de, dias } = medir(x, "prensa").afecta; return [valor, de, dias]; }; for (const f of F) assert.deepEqual(vacio[f], { valor: null, de: 0, dias: 0, ocasiones: [] });
  const duele = (acerto: boolean, dia: number, junta = "karla", p: Puesto = "prensa") => d("duele", { acerto }, junta, p, dia), tres = [duele(true, 1), duele(true, 2), duele(true, 3)];
  assert.deepEqual([SUFICIENTES, DIAS_DISTINTOS], [4, 2]); assert.deepEqual(ve(tres), [null, 3, 3]); assert.deepEqual(ve([...tres, duele(false, 4)]), [75, 4, 4]);
  assert.deepEqual(ve([...tres, duele(true, 4, "karla", "finanzas")]), [null, 3, 3], "lo de otra persona no cuenta"); assert.deepEqual(ve(["a", "b", "c", "d", "e"].map((x) => duele(true, 1, x))), [null, 5, 1], "todo en un día no alcanza");
});

test("un juego de diez rondas pesa lo mismo que un día de trabajo", () => {
  const orden = Array.from({ length: 10 }, () => d("ronda", { juego: "orden", gano: true, fallas: 0 }, "boletos", "prensa", 2)), dias = [1, 2, 3, 4, 5].map((n) => d("dia", { llego: true, termino: false, entrego: false }, null, "prensa", n));
  const m = medir([...orden, ...dias], "prensa").organizarse; assert.equal(m.de, 15); assert.equal(m.ocasiones.length, 6); assert.equal(m.valor, 44, "no 78: quien nunca entrega no sale perfecto por un juego");
});

test("cada decisión cuenta como lo que es", () => {
  const v = (x: Dato[]) => evidencias(x, "prensa").map((e) => [e.f, e.v]);
  // Avisar sin exponer a alguien vale lo mismo que contarlo todo; callar un error propio, no.
  assert.deepEqual(v([d("carta", { que: "parte", clase: "ajeno", despues: false })]), [["compartir", 1]]); assert.deepEqual(v([d("carta", { que: "parte", clase: "error", despues: false })]), [["compartir", 0.5]]);
  assert.deepEqual(v([d("carta", { que: "nada", clase: "jefe", despues: false }), d("carta", { que: "todo", clase: "jefe", despues: true })]), [["compartir", 0.8]], "guardarlo y contarlo después es una sola decisión");
  assert.deepEqual(v([d("correo", { uno: true, dos: true, tres: false, reviso: "yo" })]), [], "revisarse uno mismo no es evidencia"); assert.deepEqual(v([d("correo", { uno: true, dos: true, tres: true, reviso: "ia" })]), [["escribir", 1]]);
  assert.deepEqual(v([d("reporte", { hechos: 3, delicados: 0, contados: 0 })]), []); assert.deepEqual(v([d("reporte", { hechos: 3, delicados: 2, contados: 1 }), d("jefe", { respuesta: "si", cierto: false })]), [["cara", 0.5], ["cara", 0]]);
  assert.deepEqual(v([d("puntual", { tarde: -3 }), d("puntual", { tarde: 12 }), d("puntual", { tarde: 40 })]).map((x) => x[1]), [1, 0.5, 0]);
  assert.deepEqual(v([d("ayuda", { a: "finanzas" })]), [], "solo se anota cuando sí ayudó: no puede subir el número");
  for (const raro of [d("ronda", {}), d("voto", {}), d("otra", { x: 1 }), d("carta", {}), d("ronda", { juego: "cuanto" }), d("puntual", { tarde: "x" })]) for (const { f, v: x } of evidencias([raro], "prensa")) assert.ok(F.includes(f) && x >= 0 && x <= 1, JSON.stringify(raro));
});

test("contar un video también es escribir: claro vale, soso a medias y prometer de más no", () => {
  const x = (dia: number, texto: string): Dato => ({ dia, junta: null, puesto: "operaciones", tipo: "publica", dato: { que: "hacer", texto, moda: false, vio: 0, con: false, vistas: 900 } });
  assert.deepEqual(["claro", "soso", "exagerado"].map((t) => evidencias([x(1, t)], "operaciones").map((e) => [e.f, e.v])), [[["escribir", 1]], [["escribir", 0.5]], [["escribir", 0]]]);
  const m = medir([x(1, "claro"), x(2, "claro"), x(3, "claro"), x(4, "soso")], "operaciones").escribir; assert.deepEqual([m.de, m.dias], [4, 4]); assert.ok(m.valor! > 80);
});

test("los votos: moverse, sostenerse o quedarse con la mayoría no son lo mismo", () => {
  /** Cada texto es una votación: qué escogió cada quien, y con `+` si se suma aunque haría otra cosa. «prensa» va primero. */
  const quienes: Puesto[] = ["prensa", "finanzas", "deportiva"], vota = (j: string, ...x: string[]) => x.flatMap((r, i) => { const o = r.split(" "), antes = x[i - 1]?.split(" "); return o.map((y, k) => d("voto", { vuelta: i + 1, opcion: Number(y[0]), solo: o.filter((z) => z[0] === y[0]).length === 1, ...(antes ? { cambio: antes[k][0] !== y[0], sumo: y.includes("+") } : {}) }, j, quienes[k])); });
  const v = (...x: Dato[][]) => evidencias(x.flat(), "prensa").map((e) => [e.f, e.v]);
  assert.deepEqual(v(vota("karla", "0 1 1", "0 1 1")), [["cambiar", 0], ["sostener", 1]], "nadie opina igual y no se mueve"); assert.deepEqual(v(vota("karla", "0 1 1", "1 1 1")), [["cambiar", 1], ["sostener", 0]]);
  assert.deepEqual(v(vota("karla", "0 1 1", "0 0 0")), [["sostener", 1]], "si los demás se vinieron con su idea, no se le cuenta en contra"); assert.deepEqual(v(vota("karla", "0 1 1", "1+ 1 1")), [["cambiar", 1], ["sostener", 0.5]], "ceder diciendo lo que piensa");
  assert.deepEqual(v(vota("karla", "0 0 1", "0 0 1")), [], "con la mayoría de su lado no tenía por qué moverse"); assert.deepEqual(v(vota("karla", "0 1", "0 1")), [["cambiar", 0], ["sostener", 1]], "uno contra uno");
  assert.deepEqual(v(vota("karla", "0 1 1"), vota("ramiro", "0 0 1", "0 0 1")), [], "cada junta por separado"); assert.deepEqual(v(vota("karla", "0 1 1"), vota("karla", "1 1 1")), [], "si la junta empieza de nuevo, es otra primera votación");
});

test("si el puesto pasa a otra persona, solo cuenta lo de quien lo tiene ahora", () => {
  const x = [1, 2, 3, 4].map((n) => d("duele", { acerto: true }, "karla", "prensa", n)), y = d("relevo", {}, null, "prensa", 5), z = d("duele", { acerto: false }, "cometa", "prensa", 5);
  assert.equal(medir(x, "prensa").afecta.valor, 100); assert.deepEqual([medir([...x, y, z], "prensa").afecta.valor, medir([...x, y, z], "prensa").afecta.de], [null, 1]); assert.equal(medir([...x, { ...y, puesto: "finanzas" }], "prensa").afecta.valor, 100);
});

test("lo que se mide distingue a quien actúa distinto, y no se mueve en lo que hizo igual", () => {
  // Mismas semanas y mismos robots; solo «finanzas» es de una manera u otra.
  const p: Puesto = "finanzas", corre = (de: Partial<Perfil>) => { const e = [1, 2, 3].flatMap((n) => evidencias(juntas(n, (q) => (q === p ? de : {})), p)); return (f: Factor) => { const x = e.filter((y) => y.f === f).map((y) => y.v); return x.reduce((s, v) => s + v, 0) / x.length; }; };
  const alto = corre({ cuenta: 0.95, coopera: 0.95, cara: 0.95, terco: 0.95 }), bajo = corre({ cuenta: 0.05, coopera: 0.05, cara: 0.05, terco: 0.05 }), calla = corre({ cuenta: 0.05, coopera: 0.95, cara: 0.95, terco: 0.95 }), torpe = corre({ tino: 0.1 }), buena = corre({ tino: 0.95 });
  for (const f of ["compartir", "cooperar", "cara", "sostener"] as Factor[]) { if (process.env.VER) console.log(f, Math.round(bajo(f) * 100), "→", Math.round(alto(f) * 100)); assert.ok(alto(f) - bajo(f) > 0.3, `${f}: ${bajo(f)} → ${alto(f)}`); }
  assert.ok(alto("compartir") - calla("compartir") > 0.3); assert.ok(Math.abs(alto("cooperar") - calla("cooperar")) < 0.12, "callarse no cambia lo que coopera");
  // Ser bueno para los juegos no hace a nadie más flexible ni más generoso.
  for (const f of ["numeros", "entenderse", "afecta"] as Factor[]) assert.ok(buena(f) - torpe(f) > 0.15, `${f}: ${torpe(f)} → ${buena(f)}`); for (const f of ["cambiar", "cooperar", "compartir"] as Factor[]) assert.ok(Math.abs(buena(f) - torpe(f)) < 0.2, `${f}: ${torpe(f)} → ${buena(f)}`);
});

test("el libro: resumen, juntas y una decisión por renglón, con apodos y sin fórmulas", () => {
  const datos = juntas(3, () => NORMAL), h = hojas("=2+2 FC", CLUB, Object.fromEntries(LISTA_PUESTOS.map((p) => [p, `A-${p}`])), datos.map((x) => ({ ...x, creado_at: "2027-01-05T03:30:00Z" })));
  assert.deepEqual(h.map((x) => x.nombre), ["Resumen", "Juntas", "Decisiones", "Avisos"]); assert.equal(h[0].filas.filter((x) => F.some((f) => FACTORES[f][0] === x[0])).length, factoresDe(CLUB).length * 3); assert.equal(h[1].filas.length, 1 + 6); assert.equal(h[2].filas.length, 1 + datos.length);
  // El número de la opción no le dice nada a quien abre el libro: al lado va lo que decía.
  const que = h[2].filas[0].indexOf("Qué escogió"); for (const [i, x] of datos.entries()) assert.equal(!!h[2].filas[i + 1][que], typeof x.dato.opcion === "number", JSON.stringify(x)); const votos = new Set(datos.flatMap((x, i) => (x.tipo === "voto" ? [h[2].filas[i + 1][que]] : []))); assert.ok(votos.size > 3);
  assert.equal(h[2].filas[1][1], "2027-01-04 21:30", "hora de México"); for (const x of h) for (const y of x.filas) for (const z of y) assert.ok(z === null || z === undefined || ["string", "number"].includes(typeof z), typeof z);
  const av = (puesto: "prensa" | "finanzas", clase: string, t: string, volvio_at: string | null) => ({ puesto, clase, dia: 2, aparatos: 1, creado_at: `2027-01-12T${t}Z`, volvio_at }), b = hojas("X", CLUB, { prensa: "Ana", finanzas: "Beto" }, [], [av("prensa", "jefe", "16:00:00", "2027-01-12T16:12:30Z"), av("prensa", "sala", "18:00:00", "2027-01-12T18:02:00Z"), av("prensa", "jefe", "19:00:00", null)]).at(-1)!;
  assert.equal(b.nombre, "Avisos"); assert.deepEqual(b.filas[3], ["Avisos que le llegaron", 0, 3]); assert.deepEqual(b.filas[4].slice(1), [null, 2]); assert.deepEqual([0, 1, 2, 4, 5].map((i) => b.filas[7][i]), ["Don Rubén preguntó por su trabajo", "2027-01-12 10:00", "Ana", 2, 12.5]); assert.equal(b.filas[9][5], "no volvió");
  const solo = hojas("X", CLUB, { prensa: "Ana" }, []); assert.equal(solo[1].filas.length, 1); assert.equal(solo[0].filas[4].length, 3);
});
