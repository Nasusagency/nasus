import test from "node:test";
import assert from "node:assert/strict";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { FACTORES, SUFICIENTES, evidencias, hojas, medir, type Dato, type Factor } from "@/lib/academia/medir";
import { ACUERDOS } from "@/lib/academia/semana-historia";
import { NORMAL, grupo, junta, type Perfil } from "./academia-robots";

/** Las decisiones de las seis juntas de una semana con cinco personas que son así. */
const semana = (n: number, de: (p: Puesto) => Partial<Perfil>): Dato[] => ACUERDOS.flatMap((a) => junta(a.id, grupo(a.id, 5), n * 9973 + a.dia * 31 + a.id.length, { perfil: de }).ev.map((x) => ({ ...x, dia: a.dia, junta: a.id })));
const d = (tipo: string, dato: Dato["dato"], junta: string | null = null, puesto: Puesto = "prensa"): Dato => ({ dia: 1, junta, puesto, tipo, dato });
const F = Object.keys(FACTORES) as Factor[];

test("con pocas decisiones no se dice nada, y cada número trae cuántas lo respaldan", () => {
  const vacio = medir([], "prensa"); for (const f of F) assert.deepEqual(vacio[f], { valor: null, de: 0 });
  const dos = [1, 2].map(() => d("duele", { acerto: true })); assert.deepEqual(medir(dos, "prensa").afecta, { valor: null, de: 2 }); assert.deepEqual(medir([...dos, d("duele", { acerto: false })], "prensa").afecta, { valor: 67, de: 3 });
  assert.deepEqual(medir([...dos, d("duele", { acerto: true }, null, "finanzas")], "prensa").afecta, { valor: null, de: 2 }, "lo de otra persona no cuenta"); assert.equal(SUFICIENTES, 3);
});

test("cada decisión cuenta como lo que es", () => {
  const v = (x: Dato[]) => evidencias(x, "prensa");
  // Avisar sin exponer a alguien vale lo mismo que contarlo todo; callar un error propio, no.
  assert.deepEqual(v([d("carta", { que: "parte", clase: "ajeno", despues: false })]), [["compartir", 1]]); assert.deepEqual(v([d("carta", { que: "parte", clase: "error", despues: false })]), [["compartir", 0.5]]);
  assert.deepEqual(v([d("carta", { que: "nada", clase: "jefe", despues: false }), d("carta", { que: "todo", clase: "jefe", despues: true })]), [["compartir", 0.8]], "guardarlo y contarlo después es una sola decisión");
  // Ser la única voz distinta y sostenerla; o moverse con lo que oyó. Una misma votación dice las dos cosas.
  const voto = (vuelta: number, o: object, j = "karla") => d("voto", { vuelta, ...o } as Dato["dato"], j);
  assert.deepEqual(v([voto(1, { solo: true }), voto(2, { solo: false, cambio: false, sumo: false })]), [["cambiar", 0], ["sostener", 1]]); assert.deepEqual(v([voto(1, { solo: true }), voto(2, { solo: false, cambio: true, sumo: true })]), [["cambiar", 1], ["sostener", 0]]);
  assert.deepEqual(v([voto(1, { solo: true }), voto(1, { solo: false }, "ramiro"), voto(2, { cambio: false, sumo: false }, "ramiro")]), [["cambiar", 0]], "cada junta por separado");
  assert.deepEqual(v([d("correo", { uno: true, dos: true, tres: false, reviso: "yo" })]), [], "revisarse uno mismo no es evidencia"); assert.deepEqual(v([d("correo", { uno: true, dos: true, tres: true, reviso: "ia" })]), [["escribir", 1]]);
  assert.deepEqual(v([d("reporte", { hechos: 3, delicados: 0, contados: 0 })]), []); assert.deepEqual(v([d("reporte", { hechos: 3, delicados: 2, contados: 1 }), d("jefe", { respuesta: "si", cierto: false })]), [["cara", 0.5], ["cara", 0]]);
  assert.deepEqual(v([d("puntual", { tarde: -3 }), d("puntual", { tarde: 12 }), d("puntual", { tarde: 40 })]).map((x) => x[1]), [1, 0.5, 0]);
  for (const raro of [d("ronda", {}), d("voto", {}), d("otra", { x: 1 }), d("carta", {}), d("ronda", { juego: "cuanto" }), d("puntual", { tarde: "x" })]) for (const [f, x] of v([raro])) assert.ok(F.includes(f) && x >= 0 && x <= 1, JSON.stringify(raro));
});

test("lo que se mide distingue a quien actúa distinto, y no se mueve en lo que hizo igual", () => {
  // Mismas semanas y mismos robots; solo «finanzas» es de una manera u otra.
  const p: Puesto = "finanzas", corre = (de: Partial<Perfil>) => { const e = [1, 2, 3].flatMap((n) => evidencias(semana(n, (q) => (q === p ? de : {})), p)); return (f: Factor) => { const x = e.filter(([k]) => k === f).map(([, v]) => v); return x.reduce((s, v) => s + v, 0) / x.length; }; };
  const alto = corre({ cuenta: 0.95, coopera: 0.95, cara: 0.95, terco: 0.95 }), bajo = corre({ cuenta: 0.05, coopera: 0.05, cara: 0.05, terco: 0.05 }), calla = corre({ cuenta: 0.05, coopera: 0.95, cara: 0.95, terco: 0.95 });
  for (const f of ["compartir", "cooperar", "cara", "sostener"] as Factor[]) { if (process.env.VER) console.log(f, Math.round(bajo(f) * 100), "→", Math.round(alto(f) * 100)); assert.ok(alto(f) - bajo(f) > 0.3, `${f}: ${bajo(f)} → ${alto(f)}`); }
  assert.ok(alto("compartir") - calla("compartir") > 0.3); assert.ok(Math.abs(alto("cooperar") - calla("cooperar")) < 0.12, "callarse no cambia lo que coopera");
});

test("el libro: resumen, juntas y una decisión por renglón, con apodos y sin fórmulas", () => {
  const datos = semana(3, () => NORMAL), h = hojas("=2+2 FC", Object.fromEntries(LISTA_PUESTOS.map((p) => [p, `A-${p}`])), datos.map((x) => ({ ...x, creado_at: "2027-01-05T03:30:00Z" })));
  assert.deepEqual(h.map((x) => x.nombre), ["Resumen", "Juntas", "Decisiones", "Avisos"]); assert.equal(h[0].filas.filter((x) => F.some((f) => FACTORES[f][0] === x[0])).length, F.length * 2); assert.equal(h[1].filas.length, 1 + 6); assert.equal(h[2].filas.length, 1 + datos.length);
  assert.equal(h[2].filas[1][1], "2027-01-04 21:30", "hora de México"); for (const x of h) for (const y of x.filas) for (const z of y) assert.ok(z === null || z === undefined || ["string", "number"].includes(typeof z), typeof z);
  const av = (puesto: "prensa" | "finanzas", clase: string, t: string, volvio_at: string | null) => ({ puesto, clase, dia: 2, aparatos: 1, creado_at: `2027-01-12T${t}Z`, volvio_at }), b = hojas("X", { prensa: "Ana", finanzas: "Beto" }, [], [av("prensa", "jefe", "16:00:00", "2027-01-12T16:12:30Z"), av("prensa", "sala", "18:00:00", "2027-01-12T18:02:00Z"), av("prensa", "jefe", "19:00:00", null)]).at(-1)!;
  assert.equal(b.nombre, "Avisos"); assert.deepEqual(b.filas[3], ["Avisos que le llegaron", 0, 3]); assert.deepEqual(b.filas[4].slice(1), [null, 2]); assert.deepEqual([0, 1, 2, 4, 5].map((i) => b.filas[7][i]), ["Don Rubén preguntó por su trabajo", "2027-01-12 10:00", "Ana", 2, 12.5]); assert.equal(b.filas[9][5], "no volvió");
  const solo = hojas("X", { prensa: "Ana" }, []); assert.equal(solo[1].filas.length, 1); assert.equal(solo[0].filas[4].length, 3);
});
